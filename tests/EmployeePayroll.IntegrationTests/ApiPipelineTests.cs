using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EmployeePayroll.Application.Common;
using EmployeePayroll.Application.Employees;
using EmployeePayroll.IntegrationTests.Infrastructure;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.OpenApi;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.OpenApi;

namespace EmployeePayroll.IntegrationTests;

[Collection(ApiCollection.Name)]
public class ApiPipelineTests(ApiFactory factory)
{
    private const string EmployeesUrl = "/api/employees";

    [Theory]
    [InlineData("Production")]
    [InlineData("Testing")]
    public async Task Unexpected_error_returns_a_generic_500_and_logs_the_details(string environment)
    {
        var logs = new CapturingLoggerProvider();
        await using var failingApi = factory.WithWebHostBuilder(builder => builder
            .UseEnvironment(environment)
            .ConfigureLogging(logging => logging.AddProvider(logs))
            .ConfigureTestServices(services => services.AddScoped<IEmployeeService, FailingEmployeeService>()));

        var request = new HttpRequestMessage(HttpMethod.Get, EmployeesUrl);
        request.Headers.Add("Origin", ApiFactory.AllowedOrigin);
        var response = await failingApi.CreateClient().SendAsync(request);

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        // Exact property names, so nothing extra such as an exception message or stack trace can be included.
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(
            ["status", "title", "traceId", "type"],
            problem.EnumerateObject().Select(property => property.Name).Order());
        Assert.Equal("An error occurred while processing your request.", problem.GetProperty("title").GetString());

        // Without this header the browser would hide the error response from the React app.
        Assert.Equal([ApiFactory.AllowedOrigin], response.Headers.GetValues("Access-Control-Allow-Origin"));

        Assert.Contains(logs.Exceptions, exception => exception.Message == FailingEmployeeService.SecretMessage);
    }

    [Fact]
    public async Task Unknown_route_returns_problem_details()
    {
        var response = await factory.CreateClient().GetAsync("/api/unknown");

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
    }

    [Theory]
    [InlineData("GET")]
    [InlineData("POST")]
    [InlineData("PUT")]
    [InlineData("DELETE")]
    public async Task Preflight_from_the_allowed_origin_is_accepted(string method)
    {
        var response = await SendPreflightAsync(ApiFactory.AllowedOrigin, method);

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Equal([ApiFactory.AllowedOrigin], response.Headers.GetValues("Access-Control-Allow-Origin"));
        Assert.Contains("content-type", response.Headers.GetValues("Access-Control-Allow-Headers"));
        if (method is "PUT" or "DELETE")
        {
            Assert.Contains(method, response.Headers.GetValues("Access-Control-Allow-Methods"));
        }
    }

    [Fact]
    public async Task Other_origins_are_not_allowed()
    {
        const string otherOrigin = "http://other-origin.test";
        var request = new HttpRequestMessage(HttpMethod.Get, EmployeesUrl);
        request.Headers.Add("Origin", otherOrigin);

        var preflight = await SendPreflightAsync(otherOrigin, "POST");
        var response = await factory.CreateClient().SendAsync(request);

        Assert.False(preflight.Headers.Contains("Access-Control-Allow-Origin"));
        Assert.False(response.Headers.Contains("Access-Control-Allow-Origin"));
    }

    [Fact]
    public void Wildcard_origin_is_rejected_at_startup()
    {
        using var misconfiguredApi = factory.WithWebHostBuilder(
            builder => builder.UseSetting("Cors:AllowedOrigins:0", "*"));

        Assert.Throws<InvalidOperationException>(() => misconfiguredApi.CreateClient());
    }

    [Fact]
    public async Task Health_is_200_when_the_database_is_reachable()
    {
        var response = await factory.CreateClient().GetAsync("/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("Healthy", await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Health_is_503_without_details_when_the_database_is_unreachable()
    {
        await using var disconnectedApi = factory.WithWebHostBuilder(builder => builder.UseSetting(
            "ConnectionStrings:EmployeePayroll", "Server=tcp:127.0.0.1,1;Database=none;Connect Timeout=1;"));

        var response = await disconnectedApi.CreateClient().GetAsync("/health");

        Assert.Equal(HttpStatusCode.ServiceUnavailable, response.StatusCode);
        Assert.Equal("Unhealthy", await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task OpenApi_documents_every_endpoint_and_its_status_codes()
    {
        var paths = (await GetOpenApiAsync()).GetProperty("paths");

        var documented = paths.EnumerateObject().SelectMany(path => path.Value.EnumerateObject().Select(operation =>
            $"{operation.Name.ToUpperInvariant()} {path.Name}: " +
            string.Join(' ', operation.Value.GetProperty("responses").EnumerateObject().Select(r => r.Name).Order())));

        Assert.Equal(
            [
                "DELETE /api/employees/{id}: 204 401 404 500",
                "GET /api/employees/{employeeId}/payslip: 200 400 401 404 409 500",
                "GET /api/employees/{id}: 200 401 404 500",
                "GET /api/employees: 200 400 401 500",
                "POST /api/auth/login: 200 400 401 429 500",
                "POST /api/employees: 201 400 401 409 500",
                "PUT /api/employees/{id}: 200 400 401 404 409 500"
            ],
            documented.Order(StringComparer.Ordinal));
    }

    [Fact]
    public async Task OpenApi_describes_status_as_strings_and_includes_xml_comments()
    {
        var schemas = (await GetOpenApiAsync()).GetProperty("components").GetProperty("schemas");

        var status = schemas.GetProperty("EmployeeStatus");
        Assert.Equal("string", status.GetProperty("type").GetString());
        Assert.Equal(
            ["Active", "Inactive"],
            status.GetProperty("enum").EnumerateArray().Select(v => v.GetString()));
        Assert.Equal(
            "Required. Cannot be in the future.",
            schemas.GetProperty("CreateEmployeeRequest").GetProperty("properties")
                .GetProperty("hireDate").GetProperty("description").GetString());
    }

    private Task<HttpResponseMessage> SendPreflightAsync(string origin, string method)
    {
        var request = new HttpRequestMessage(HttpMethod.Options, EmployeesUrl);
        request.Headers.Add("Origin", origin);
        request.Headers.Add("Access-Control-Request-Method", method);
        request.Headers.Add("Access-Control-Request-Headers", "content-type");
        return factory.CreateClient().SendAsync(request);
    }

    // Read from the generator because the document's URL exists only in Development.
    private async Task<JsonElement> GetOpenApiAsync()
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var provider = scope.ServiceProvider.GetRequiredKeyedService<IOpenApiDocumentProvider>("v1");
        var document = await provider.GetOpenApiDocumentAsync();
        var json = await document.SerializeAsJsonAsync(OpenApiSpecVersion.OpenApi3_1);
        return JsonSerializer.Deserialize<JsonElement>(json);
    }

    private sealed class FailingEmployeeService : IEmployeeService
    {
        public const string SecretMessage = "Secret SQL detail";

        public Task<EmployeeResponse> GetByIdAsync(Guid id, CancellationToken cancellationToken) => throw Failure();

        public Task<PagedResult<EmployeeResponse>> ListAsync(
            EmployeeListQuery query, CancellationToken cancellationToken) => throw Failure();

        public Task<EmployeeResponse> CreateAsync(
            CreateEmployeeRequest request, CancellationToken cancellationToken) => throw Failure();

        public Task<EmployeeResponse> UpdateAsync(
            Guid id, UpdateEmployeeRequest request, CancellationToken cancellationToken) => throw Failure();

        public Task DeleteAsync(Guid id, CancellationToken cancellationToken) => throw Failure();

        private static InvalidOperationException Failure() => new(SecretMessage);
    }

    private sealed class CapturingLoggerProvider : ILoggerProvider, ILogger
    {
        public List<Exception> Exceptions { get; } = [];

        public ILogger CreateLogger(string categoryName) => this;

        public IDisposable? BeginScope<TState>(TState state)
            where TState : notnull => null;

        public bool IsEnabled(LogLevel logLevel) => true;

        public void Log<TState>(
            LogLevel logLevel,
            EventId eventId,
            TState state,
            Exception? exception,
            Func<TState, Exception?, string> formatter)
        {
            if (exception is not null)
            {
                Exceptions.Add(exception);
            }
        }

        public void Dispose()
        {
        }
    }
}
