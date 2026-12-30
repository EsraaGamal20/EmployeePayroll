using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EmployeePayroll.API;
using EmployeePayroll.IntegrationTests.Infrastructure;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace EmployeePayroll.IntegrationTests;

[Collection(ApiCollection.Name)]
public class HttpsTests(ApiFactory factory)
{
    private const string LoginUrl = "/api/auth/login";
    private const string FirstProxy = $"{HttpsConfiguration.TrustedProxiesKey}:0";
    private const string ProxyAddress = "10.0.0.5";
    private const string ClientAddress = "203.0.113.7";

    [Theory]
    [InlineData("urls=https://+:443")]
    [InlineData("urls=http://+:80; HTTPS://+:443")]
    [InlineData("https_ports=8443")]
    [InlineData("Kestrel:Endpoints:Main:Url=https://*:443")]
    [InlineData("urls=http://+:8080", $"{FirstProxy}=10.0.0.5")]
    [InlineData("urls=http://+:8080", $"{FirstProxy}=10.0.0.0/24", $"{HttpsConfiguration.TrustedProxiesKey}:1=fd00::/48")]
    public void Configuration_that_provides_https_is_accepted(params string[] settings)
    {
        Assert.Null(Record.Exception(() => AddRequiredHttps(settings)));
    }

    [Theory]
    [InlineData("set an HTTPS address")]
    [InlineData("set an HTTPS address", "urls=http://+:80")]
    [InlineData("set an HTTPS address", "http_ports=8080")]
    [InlineData("set an HTTPS address", "urls=http://+:80", "https_port=443")] // Only a redirect target
    [InlineData("set an HTTPS address", "urls=http://+:80", "https_ports=443")] // Ignored by Kestrel
    [InlineData("set an HTTPS address", "urls=https://+:443", "Kestrel:Endpoints:Main:Url=http://*:80")] // URLs ignored
    [InlineData("must list IP addresses", "urls=https://+:443", $"{FirstProxy}=my-proxy")]
    [InlineData("must list IP addresses", $"{FirstProxy}=")]
    [InlineData("too wide", $"{FirstProxy}=0.0.0.0/0")]
    [InlineData("too wide", $"{FirstProxy}=0.0.0.0/1")]
    [InlineData("too wide", $"{FirstProxy}=::/0")]
    [InlineData("ASPNETCORE_FORWARDEDHEADERS_ENABLED", "urls=https://+:443", "FORWARDEDHEADERS_ENABLED=true")]
    public void Configuration_that_allows_plain_http_is_rejected(string expectedMessage, params string[] settings)
    {
        var exception = Assert.Throws<InvalidOperationException>(() => AddRequiredHttps(settings));

        Assert.Contains(expectedMessage, exception.Message);
    }

    [Theory]
    [InlineData("Production")]
    [InlineData("Staging")]
    public void Api_with_only_an_http_address_does_not_start(string environment)
    {
        using var api = factory.WithWebHostBuilder(
            builder => builder.UseEnvironment(environment).UseSetting("urls", "http://localhost:8080"));

        var exception = Assert.Throws<InvalidOperationException>(() => api.CreateClient());

        Assert.Contains("set an HTTPS address", exception.Message);
    }

    [Fact]
    public async Task Production_accepts_a_login_over_https()
    {
        await using var api = CreateProductionApi();

        var response = await LoginAsync(api, "https", ClientAddress);

        Assert.Equal(StatusCodes.Status200OK, response.StatusCode);
        Assert.Contains("accessToken", response.Body);
    }

    [Fact]
    public async Task Production_redirects_a_login_over_http_without_processing_it()
    {
        await using var api = CreateProductionApi(("https_port", "8443"));

        var response = await LoginAsync(api, "http", ClientAddress);

        Assert.Equal(StatusCodes.Status307TemporaryRedirect, response.StatusCode);
        Assert.Equal($"https://localhost:8443{LoginUrl}", response.Location);
        Assert.Empty(response.Body);
    }

    [Theory]
    [InlineData("POST", LoginUrl)]
    [InlineData("GET", "/api/employees")]
    public async Task Production_refuses_http_even_if_redirection_is_switched_off(string method, string url)
    {
        // ASP.NET Core's redirection lets HTTP requests through with this port.
        await using var api = CreateProductionApi(("https_port", "-1"));
        var client = api.CreateClient(new WebApplicationFactoryClientOptions
        {
            BaseAddress = new Uri("http://localhost"),
            AllowAutoRedirect = false
        });

        var response = await client.SendAsync(new HttpRequestMessage(new HttpMethod(method), url)
        {
            Content = method == "POST" ? JsonContent.Create(Credentials) : null
        });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("This API only accepts HTTPS requests.", problem.GetProperty("detail").GetString());
    }

    [Theory]
    [InlineData(ProxyAddress)]
    [InlineData("::ffff:10.0.0.5")] // The same address, as seen by a server that also listens on IPv6
    public async Task Login_through_the_trusted_proxy_over_https_is_accepted(string proxy)
    {
        await using var api = CreateApiBehindProxy();

        var response = await LoginAsync(api, "http", proxy, forwardedProto: "https", forwardedFor: ClientAddress);

        Assert.Equal(StatusCodes.Status200OK, response.StatusCode);
    }

    [Theory]
    [InlineData(ProxyAddress, "http")] // The client used HTTP
    [InlineData(ProxyAddress, null)] // The proxy does not say what the client used
    [InlineData("10.0.0.6", "https")] // Not the configured proxy
    [InlineData(ClientAddress, "https")] // A client that claims to use HTTPS
    [InlineData("127.0.0.1", "https")] // Trusted by ASP.NET Core's defaults, but not configured
    public async Task Other_requests_to_an_api_behind_a_proxy_are_redirected(string sender, string? forwardedProto)
    {
        await using var api = CreateApiBehindProxy();

        var response = await LoginAsync(api, "http", sender, forwardedProto, ClientAddress);

        Assert.Equal(StatusCodes.Status307TemporaryRedirect, response.StatusCode);
        Assert.Equal($"https://localhost{LoginUrl}", response.Location);
        Assert.Empty(response.Body);
    }

    [Fact]
    public async Task Forwarded_https_header_is_ignored_without_a_configured_proxy()
    {
        await using var api = CreateProductionApi();

        var response = await LoginAsync(api, "http", "127.0.0.1", forwardedProto: "https");

        Assert.Equal(StatusCodes.Status307TemporaryRedirect, response.StatusCode);
        Assert.Empty(response.Body);
    }

    [Fact]
    public async Task Login_limit_uses_the_client_address_reported_by_the_trusted_proxy()
    {
        await using var api = CreateApiBehindProxy();

        for (var attempt = 1; attempt <= 5; attempt++)
        {
            // The client's own claim comes first, and the proxy adds the real address after it.
            var allowed = await LoginAsync(api, "http", ProxyAddress, "https", $"198.51.100.{attempt}, {ClientAddress}");
            Assert.Equal(StatusCodes.Status200OK, allowed.StatusCode);
        }

        var sameClient = await LoginAsync(api, "http", ProxyAddress, "https", ClientAddress);
        var otherClient = await LoginAsync(api, "http", ProxyAddress, "https", "203.0.113.8");

        Assert.Equal(StatusCodes.Status429TooManyRequests, sameClient.StatusCode);
        Assert.Equal(StatusCodes.Status200OK, otherClient.StatusCode);
    }

    [Fact]
    public async Task Development_still_accepts_http()
    {
        // Development migrates and seeds its database, so it gets its own temporary one.
        var database = new TestDatabase();
        await database.CreateAsync();
        try
        {
            await using var api = factory.WithWebHostBuilder(builder => builder
                .UseEnvironment("Development")
                .UseSetting("ConnectionStrings:EmployeePayroll", database.ConnectionString)
                .UseSetting("urls", "http://localhost:5085"));

            var response = await LoginAsync(api, "http", "127.0.0.1");

            Assert.Equal(StatusCodes.Status200OK, response.StatusCode);
        }
        finally
        {
            await database.DropAsync();
        }
    }

    private static object Credentials => new { email = TestAuth.AdminEmail, password = TestAuth.AdminPassword };

    private WebApplicationFactory<Program> CreateProductionApi(params (string Key, string Value)[] settings) =>
        factory.WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Production");
            foreach (var (key, value) in settings)
            {
                builder.UseSetting(key, value);
            }
        });

    private WebApplicationFactory<Program> CreateApiBehindProxy() =>
        CreateProductionApi(("urls", "http://localhost:8080"), (FirstProxy, ProxyAddress));

    private static void AddRequiredHttps(string[] settings) =>
        new ServiceCollection().AddRequiredHttps(new ConfigurationBuilder()
            .AddInMemoryCollection(settings.Select(setting => setting.Split('=', 2))
                .Select(parts => KeyValuePair.Create(parts[0], (string?)parts[1])))
            .Build());

    private static async Task<(int StatusCode, string? Location, string Body)> LoginAsync(
        WebApplicationFactory<Program> api,
        string scheme,
        string sender,
        string? forwardedProto = null,
        string? forwardedFor = null)
    {
        var body = JsonSerializer.SerializeToUtf8Bytes(Credentials);

        var context = await api.Server.SendAsync(context =>
        {
            context.Connection.RemoteIpAddress = IPAddress.Parse(sender);
            context.Request.Scheme = scheme;
            context.Request.Host = new HostString("localhost");
            context.Request.Method = HttpMethods.Post;
            context.Request.Path = LoginUrl;
            context.Request.ContentType = "application/json";
            context.Request.ContentLength = body.Length;
            context.Request.Body = new MemoryStream(body);

            if (forwardedProto is not null)
            {
                context.Request.Headers["X-Forwarded-Proto"] = forwardedProto;
            }

            if (forwardedFor is not null)
            {
                context.Request.Headers["X-Forwarded-For"] = forwardedFor;
            }
        });

        using var reader = new StreamReader(context.Response.Body);
        return (context.Response.StatusCode, context.Response.Headers.Location, await reader.ReadToEndAsync());
    }
}
