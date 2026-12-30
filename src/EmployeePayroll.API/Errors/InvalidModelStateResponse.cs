using System.Net.Mime;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Infrastructure;

namespace EmployeePayroll.API.Errors;

/// <summary>
/// Builds the 400 response for requests ASP.NET Core cannot read, such as malformed JSON.
/// It matches the response <see cref="ApiExceptionHandler"/> returns for validation errors.
/// </summary>
public static class InvalidModelStateResponse
{
    public static IActionResult Create(ActionContext context)
    {
        var problemDetailsFactory = context.HttpContext.RequestServices.GetRequiredService<ProblemDetailsFactory>();
        var problemDetails = problemDetailsFactory.CreateValidationProblemDetails(
            context.HttpContext, context.ModelState);

        problemDetails.Errors = problemDetails.Errors
            .GroupBy(error => ToFieldName(error.Key))
            .ToDictionary(group => group.Key, group => group.SelectMany(error => error.Value).ToArray());

        return new BadRequestObjectResult(problemDetails)
        {
            ContentTypes = { MediaTypeNames.Application.ProblemJson }
        };
    }

    // JSON errors use paths such as "$.hireDate", and query string errors use property names such as "Page".
    // An error in the body as a whole ("$") gets an empty name.
    private static string ToFieldName(string key) =>
        JsonNamingPolicy.CamelCase.ConvertName(key.TrimStart('$').TrimStart('.'));
}
