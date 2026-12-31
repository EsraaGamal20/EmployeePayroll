using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using EmployeePayroll.API;
using EmployeePayroll.API.Auth;
using EmployeePayroll.API.Errors;
using EmployeePayroll.API.OpenApi;
using EmployeePayroll.Application;
using EmployeePayroll.Infrastructure;
using EmployeePayroll.Infrastructure.Persistence;

// Runs before anything else, because the API cannot start until this hash is configured.
// Only the hash goes to the standard output, so that a script can capture it.
if (args is ["hash-password"])
{
    if (OperatingSystem.IsWindows() && !Console.IsInputRedirected)
    {
        // Otherwise, Windows replaces letters outside the console's code page with question marks.
        Console.InputEncoding = Encoding.Unicode;
    }

    Console.Error.Write("Password: ");
    var password = Console.ReadLine();

    // The login endpoint rejects these passwords, so their hash would be useless.
    if (string.IsNullOrWhiteSpace(password) || password.Length > LoginRequest.PasswordMaxLength)
    {
        Console.Error.WriteLine($"The password must have 1 to {LoginRequest.PasswordMaxLength} characters.");
        Environment.ExitCode = 1;
        return;
    }

    Console.WriteLine(AdminAuthenticator.HashPassword(password));
    return;
}

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddApplication();
builder.Services.AddInfrastructure(builder.Configuration);

builder.Services
    .AddControllers(options =>
    {
        // FluentValidation reports missing values, so ASP.NET Core must not add its own "required" errors.
        options.SuppressImplicitRequiredAttributeForNonNullableReferenceTypes = true;
    })
    .ConfigureApiBehaviorOptions(options =>
        options.InvalidModelStateResponseFactory = InvalidModelStateResponse.Create)
    .AddJsonOptions(options =>
    {
        // The default messages contain .NET type names.
        options.AllowInputFormatterExceptionMessages = false;
        ConfigureJson(options.JsonSerializerOptions);
    });

// Controllers and OpenAPI read different JSON options. Both need the same settings for Swagger to be accurate.
builder.Services.ConfigureHttpJsonOptions(options => ConfigureJson(options.SerializerOptions));
builder.Services.AddConfiguredOpenApi();

builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<ApiExceptionHandler>();
builder.Services.AddConfiguredCors(builder.Configuration);
builder.Services.AddConfiguredAuthentication();
builder.Services.AddLoginRateLimit();

if (!builder.Environment.IsDevelopment())
{
    builder.Services.AddRequiredHttps(builder.Configuration);
}

var app = builder.Build();

app.UseExceptionHandler();
app.UseStatusCodePages();

if (app.Environment.IsDevelopment())
{
    await app.Services.InitializeDevelopmentDatabaseAsync();

    app.MapOpenApi();
    app.UseSwaggerUI(options => options.SwaggerEndpoint("/openapi/v1.json", "Employee Payroll API v1"));
}
else
{
    // Not used in Development because browsers reject redirected CORS preflight requests.
    app.UseRequiredHttps();
}

// CORS comes first, so preflight requests need no token and browsers can read 401 and 429 responses.
app.UseCors();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

// Every controller action needs a token unless it is marked [AllowAnonymous].
app.MapControllers().RequireAuthorization();
app.MapHealthChecks("/health").AllowAnonymous();

app.Run();

static void ConfigureJson(JsonSerializerOptions options)
{
    options.NumberHandling = JsonNumberHandling.Strict;
    options.Converters.Add(new JsonStringEnumConverter(allowIntegerValues: false));
}
