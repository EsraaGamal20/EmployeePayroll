using System.Collections.Concurrent;
using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using EmployeePayroll.API.Auth;
using EmployeePayroll.IntegrationTests.Infrastructure;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.OpenApi;
using Microsoft.AspNetCore.Routing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;

namespace EmployeePayroll.IntegrationTests.Auth;

/// <summary>
/// Each test starts its own copy of the API, because login attempts are counted per running API.
/// </summary>
[Collection(ApiCollection.Name)]
public sealed class AuthApiTests(ApiFactory factory) : IDisposable
{
    private const string LoginUrl = "/api/auth/login";
    private const string EmployeesUrl = "/api/employees";

    private readonly WebApplicationFactory<Program> _api = factory.WithWebHostBuilder(_ => { });

    public static TheoryData<string, string> ProtectedEndpoints => new()
    {
        { "GET", EmployeesUrl },
        { "GET", $"{EmployeesUrl}/{Guid.Empty}" },
        { "POST", EmployeesUrl },
        { "PUT", $"{EmployeesUrl}/{Guid.Empty}" },
        { "DELETE", $"{EmployeesUrl}/{Guid.Empty}" },
        { "GET", $"{EmployeesUrl}/{Guid.Empty}/payslip?month=2026-03" }
    };

    public void Dispose() => _api.Dispose();

    [Theory]
    [InlineData(TestAuth.AdminEmail)]
    [InlineData(" ADMIN@Example.Test ")]
    public async Task Login_returns_a_60_minute_token_that_opens_protected_endpoints(string email)
    {
        var client = _api.CreateClient().LogOut();
        var before = DateTimeOffset.UtcNow;

        var response = await LoginAsync(client, email);

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.True(response.Headers.CacheControl?.NoStore);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(["accessToken", "expiresAt"], body.EnumerateObject().Select(property => property.Name).Order());

        var expiresAt = body.GetProperty("expiresAt").GetDateTimeOffset();
        Assert.InRange(expiresAt - before, TimeSpan.FromMinutes(59.9), TimeSpan.FromMinutes(60.5));

        var token = body.GetProperty("accessToken").GetString()!;
        Assert.Equal(expiresAt.UtcDateTime, new JsonWebToken(token).ValidTo);

        var employees = await client.UseToken(token).GetAsync(EmployeesUrl);
        Assert.Equal(HttpStatusCode.OK, employees.StatusCode);
    }

    [Fact]
    public async Task Wrong_email_and_wrong_password_get_the_same_401()
    {
        var client = _api.CreateClient().LogOut();

        var wrongEmail = await GetProblemAsync(
            await LoginAsync(client, "other@example.test"), HttpStatusCode.Unauthorized);
        var wrongPassword = await GetProblemAsync(
            await LoginAsync(client, password: "wrong password"), HttpStatusCode.Unauthorized);

        Assert.Equal("The email or password is incorrect.", wrongEmail.GetProperty("detail").GetString());
        Assert.Equal(WithoutTraceId(wrongEmail), WithoutTraceId(wrongPassword));
    }

    [Fact]
    public async Task Missing_login_fields_return_400_with_field_errors()
    {
        var response = await _api.CreateClient().LogOut().PostAsJsonAsync(LoginUrl, new { email = " " });

        var problem = await GetProblemAsync(response, HttpStatusCode.BadRequest);
        Assert.Equal(
            ["email", "password"],
            problem.GetProperty("errors").EnumerateObject().Select(error => error.Name).Order());
    }

    [Theory]
    [MemberData(nameof(ProtectedEndpoints))]
    public async Task Protected_endpoint_without_a_token_returns_401(string method, string url)
    {
        var request = new HttpRequestMessage(new HttpMethod(method), url);
        request.Headers.Add("Origin", ApiFactory.AllowedOrigin);

        var response = await factory.CreateClient().LogOut().SendAsync(request);

        await GetProblemAsync(response, HttpStatusCode.Unauthorized);
        Assert.Equal("Bearer", response.Headers.WwwAuthenticate.ToString());

        // Without this header the browser would hide the 401 from the React app.
        Assert.Equal([ApiFactory.AllowedOrigin], response.Headers.GetValues("Access-Control-Allow-Origin"));
    }

    [Theory]
    [MemberData(nameof(ProtectedEndpoints))]
    public async Task Protected_endpoint_with_a_valid_token_is_reached(string method, string url)
    {
        var request = new HttpRequestMessage(new HttpMethod(method), url);
        if (method is "POST" or "PUT")
        {
            request.Content = JsonContent.Create(new { });
        }

        var response = await factory.CreateClient().LogOut().UseToken(TestAuth.CreateToken()).SendAsync(request);

        // The list succeeds. The others get past authentication and fail on the empty body or unknown ID.
        var expected = method is "POST" or "PUT" ? HttpStatusCode.BadRequest
            : url == EmployeesUrl ? HttpStatusCode.OK
            : HttpStatusCode.NotFound;
        Assert.Equal(expected, response.StatusCode);
    }

    [Theory]
    [InlineData("expired")]
    [InlineData("other issuer")]
    [InlineData("other audience")]
    [InlineData("other signing key")]
    [InlineData("other algorithm")]
    [InlineData("unsigned")]
    [InlineData("changed payload")]
    [InlineData("malformed")]
    public async Task Invalid_token_returns_401_without_the_reason(string problem)
    {
        var token = problem switch
        {
            "expired" => TestAuth.CreateToken(expiresIn: TimeSpan.FromMinutes(-1)),
            "other issuer" => TestAuth.CreateToken(issuer: "other"),
            "other audience" => TestAuth.CreateToken(audience: "other"),
            "other signing key" => TestAuth.CreateToken(signingKey: RandomNumberGenerator.GetBytes(64)),
            "other algorithm" => TestAuth.CreateToken(algorithm: SecurityAlgorithms.HmacSha384),
            "unsigned" => CreateUnsignedToken(),
            "changed payload" => ChangePayload(TestAuth.CreateToken()),
            "malformed" => "abc",
            _ => throw new ArgumentOutOfRangeException(nameof(problem))
        };

        var response = await factory.CreateClient().UseToken(token).GetAsync(EmployeesUrl);

        await GetProblemAsync(response, HttpStatusCode.Unauthorized);
        Assert.Equal("Bearer", response.Headers.WwwAuthenticate.ToString());
    }

    [Fact]
    public async Task Health_is_public()
    {
        var response = await factory.CreateClient().LogOut().GetAsync("/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public void Only_login_and_health_are_public()
    {
        var endpoints = factory.Services.GetRequiredService<EndpointDataSource>().Endpoints.OfType<RouteEndpoint>();

        var publicRoutes = endpoints
            .Where(endpoint => endpoint.Metadata.GetMetadata<IAllowAnonymous>() is not null
                || endpoint.Metadata.GetMetadata<IAuthorizeData>() is null)
            .Select(endpoint => endpoint.RoutePattern.RawText!.TrimStart('/'));

        Assert.Equal(["api/auth/login", "health"], publicRoutes.Order());
    }

    [Fact]
    public async Task Sixth_login_attempt_in_a_minute_returns_429_even_with_the_right_password()
    {
        var client = _api.CreateClient().LogOut();
        client.DefaultRequestHeaders.Add("Origin", ApiFactory.AllowedOrigin);

        for (var attempt = 1; attempt <= 5; attempt++)
        {
            var allowed = await LoginAsync(client, password: "wrong password");
            Assert.Equal(HttpStatusCode.Unauthorized, allowed.StatusCode);
        }

        var response = await LoginAsync(client);

        var problem = await GetProblemAsync(response, HttpStatusCode.TooManyRequests);
        Assert.Equal(
            "Too many login attempts. Wait a minute and try again.", problem.GetProperty("detail").GetString());
        Assert.InRange(response.Headers.RetryAfter!.Delta!.Value.TotalSeconds, 1, 60);
        Assert.Equal([ApiFactory.AllowedOrigin], response.Headers.GetValues("Access-Control-Allow-Origin"));

        // Only login is limited.
        var employees = await _api.CreateClient().GetAsync(EmployeesUrl);
        Assert.Equal(HttpStatusCode.OK, employees.StatusCode);
    }

    [Fact]
    public async Task Login_attempts_are_counted_separately_for_each_ip_address()
    {
        for (var attempt = 1; attempt <= 5; attempt++)
        {
            Assert.Equal(StatusCodes.Status401Unauthorized, await LoginFromAsync("192.0.2.1"));
        }

        Assert.Equal(StatusCodes.Status429TooManyRequests, await LoginFromAsync("192.0.2.1"));
        Assert.Equal(StatusCodes.Status401Unauthorized, await LoginFromAsync("192.0.2.2"));

        // The same IPv4 address, written the way a server that also listens on IPv6 sees it.
        Assert.Equal(StatusCodes.Status429TooManyRequests, await LoginFromAsync("::ffff:192.0.2.1"));
        Assert.Equal(StatusCodes.Status401Unauthorized, await LoginFromAsync("::ffff:192.0.2.3"));
    }

    [Fact]
    public async Task Login_attempts_are_counted_together_for_each_ipv6_64_network()
    {
        for (var attempt = 1; attempt <= 5; attempt++)
        {
            Assert.Equal(StatusCodes.Status401Unauthorized, await LoginFromAsync($"2001:db8:0:1:{attempt}::{attempt}"));
        }

        Assert.Equal(
            StatusCodes.Status429TooManyRequests, await LoginFromAsync("2001:db8:0:1:ffff:ffff:ffff:ffff"));
        Assert.Equal(StatusCodes.Status401Unauthorized, await LoginFromAsync("2001:db8:0:2::1"));
    }

    [Theory]
    [InlineData(AuthSettings.SigningKeyKey, "")]
    [InlineData(AuthSettings.SigningKeyKey, "dG9vIHNob3J0")]
    [InlineData(AuthSettings.AdminEmailKey, "")]
    [InlineData(AuthSettings.AdminPasswordHashKey, "")]
    [InlineData(AuthSettings.ExpirationMinutesKey, "600")]
    public void Invalid_authentication_settings_stop_the_api_from_starting(string key, string value)
    {
        using var misconfiguredApi = factory.WithWebHostBuilder(builder => builder.UseSetting(key, value));

        var exception = Assert.Throws<InvalidOperationException>(() => misconfiguredApi.CreateClient());

        Assert.Contains($"'{key}'", exception.Message);
    }

    [Fact]
    public async Task Passwords_hashes_and_tokens_are_never_logged()
    {
        const string wrongPassword = "a wrong password";
        var logs = new CapturingLoggerProvider();
        await using var api = factory.WithWebHostBuilder(builder => builder
            .ConfigureLogging(logging => logging.AddProvider(logs))
            .ConfigureTestServices(services => services.PostConfigure<LoggerFilterOptions>(options =>
            {
                // Replaces the levels in appsettings.json, to include even the most detailed messages.
                options.Rules.Clear();
                options.MinLevel = LogLevel.Trace;
            })));
        var client = api.CreateClient().LogOut();
        var expiredToken = TestAuth.CreateToken(expiresIn: TimeSpan.FromMinutes(-1));

        await LoginAsync(client, password: wrongPassword);
        var login = await (await LoginAsync(client)).Content.ReadFromJsonAsync<JsonElement>();
        var token = login.GetProperty("accessToken").GetString()!;
        await client.UseToken(token).GetAsync(EmployeesUrl);
        await client.UseToken(expiredToken).GetAsync(EmployeesUrl);

        var text = string.Join('\n', logs.Messages);
        Assert.Contains("Failed login", text);
        Assert.Contains("Executing action method", text); // Trace messages are included.
        Assert.DoesNotContain(wrongPassword, text);
        Assert.DoesNotContain(TestAuth.AdminPassword, text);
        Assert.DoesNotContain(TestAuth.Settings[AuthSettings.AdminPasswordHashKey], text);
        Assert.DoesNotContain(TestAuth.Settings[AuthSettings.SigningKeyKey], text);
        Assert.DoesNotContain(token, text);
        Assert.DoesNotContain(expiredToken, text);
    }

    [Fact]
    public async Task OpenApi_requires_the_bearer_token_everywhere_except_login()
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var provider = scope.ServiceProvider.GetRequiredKeyedService<IOpenApiDocumentProvider>("v1");
        var json = await (await provider.GetOpenApiDocumentAsync()).SerializeAsJsonAsync(OpenApiSpecVersion.OpenApi3_1);
        var document = JsonSerializer.Deserialize<JsonElement>(json);

        var scheme = document.GetProperty("components").GetProperty("securitySchemes").GetProperty("Bearer");
        Assert.Equal("http", scheme.GetProperty("type").GetString());
        Assert.Equal("bearer", scheme.GetProperty("scheme").GetString());

        foreach (var path in document.GetProperty("paths").EnumerateObject())
        {
            foreach (var operation in path.Value.EnumerateObject())
            {
                var requiresToken = operation.Value.TryGetProperty("security", out var security)
                    && security[0].TryGetProperty("Bearer", out _);

                Assert.True(requiresToken == (path.Name != LoginUrl), $"{operation.Name} {path.Name}");
            }
        }
    }

    private static Task<HttpResponseMessage> LoginAsync(
        HttpClient client, string email = TestAuth.AdminEmail, string password = TestAuth.AdminPassword) =>
        client.PostAsJsonAsync(LoginUrl, new { email, password });

    private async Task<int> LoginFromAsync(string ipAddress)
    {
        var body = JsonSerializer.SerializeToUtf8Bytes(new { email = "other@example.test", password = "wrong" });

        var context = await _api.Server.SendAsync(context =>
        {
            context.Connection.RemoteIpAddress = IPAddress.Parse(ipAddress);
            context.Request.Scheme = "https";
            context.Request.Method = HttpMethods.Post;
            context.Request.Path = LoginUrl;
            context.Request.ContentType = "application/json";
            context.Request.ContentLength = body.Length;
            context.Request.Body = new MemoryStream(body);
        });

        return context.Response.StatusCode;
    }

    private static async Task<JsonElement> GetProblemAsync(HttpResponseMessage response, HttpStatusCode status)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal((int)status, problem.GetProperty("status").GetInt32());
        Assert.False(string.IsNullOrEmpty(problem.GetProperty("title").GetString()));
        Assert.False(string.IsNullOrEmpty(problem.GetProperty("traceId").GetString()));
        return problem;
    }

    private static IEnumerable<string> WithoutTraceId(JsonElement problem) =>
        problem.EnumerateObject().Where(property => property.Name != "traceId").Select(property => property.ToString());

    // The header claims that no signature is needed, a classic attack on JWT validation.
    private static string CreateUnsignedToken()
    {
        var payload = TestAuth.CreateToken().Split('.')[1];
        return $"{Base64UrlEncoder.Encode("""{"alg":"none","typ":"JWT"}""")}.{payload}.";
    }

    private static string ChangePayload(string token)
    {
        var parts = token.Split('.');
        var claims = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(Base64UrlEncoder.DecodeBytes(parts[1]))!;
        claims["exp"] = JsonSerializer.SerializeToElement(DateTimeOffset.UtcNow.AddYears(1).ToUnixTimeSeconds());
        parts[1] = Base64UrlEncoder.Encode(JsonSerializer.SerializeToUtf8Bytes(claims));
        return string.Join('.', parts);
    }

    private sealed class CapturingLoggerProvider : ILoggerProvider, ILogger
    {
        public ConcurrentQueue<string> Messages { get; } = [];

        public ILogger CreateLogger(string categoryName) => this;

        public IDisposable? BeginScope<TState>(TState state)
            where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel,
            EventId eventId,
            TState state,
            Exception? exception,
            Func<TState, Exception?, string> formatter) =>
            Messages.Enqueue($"{formatter(state, exception)} {exception}");

        public void Dispose()
        {
        }
    }
}
