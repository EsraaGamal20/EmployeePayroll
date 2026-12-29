using System.Text.Json;
using System.Text.Json.Serialization;
using EmployeePayroll.API;
using EmployeePayroll.API.Errors;
using EmployeePayroll.Application;
using EmployeePayroll.Infrastructure;
using EmployeePayroll.Infrastructure.Persistence;
using Microsoft.OpenApi;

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
builder.Services.AddOpenApi(options => options.AddSchemaTransformer((schema, context, _) =>
{
    // The generator lists an enum's string values but leaves out the type.
    if (context.JsonTypeInfo.Type.IsEnum)
    {
        schema.Type = JsonSchemaType.String;
    }

    return Task.CompletedTask;
}));

builder.Services.AddProblemDetails();
builder.Services.AddExceptionHandler<ApiExceptionHandler>();
builder.Services.AddConfiguredCors(builder.Configuration);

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
    app.UseHttpsRedirection();
}

app.UseCors();

app.MapControllers();
app.MapHealthChecks("/health");

app.Run();

static void ConfigureJson(JsonSerializerOptions options)
{
    options.NumberHandling = JsonNumberHandling.Strict;
    options.Converters.Add(new JsonStringEnumConverter(allowIntegerValues: false));
}
