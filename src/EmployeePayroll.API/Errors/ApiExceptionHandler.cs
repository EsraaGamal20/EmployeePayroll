using System.Text.Json;
using EmployeePayroll.Application.Common;
using EmployeePayroll.Infrastructure.Persistence;
using FluentValidation;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;

namespace EmployeePayroll.API.Errors;

/// <summary>
/// Turns the exceptions the Application layer throws on purpose into 400, 404 and 409 responses.
/// Any other exception is left to ASP.NET Core, which logs it and returns a generic 500 response.
/// </summary>
public class ApiExceptionHandler(
    IProblemDetailsService problemDetailsService,
    ILogger<ApiExceptionHandler> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(
        HttpContext httpContext,
        Exception exception,
        CancellationToken cancellationToken)
    {
        // ASP.NET Core does the same for an OperationCanceledException, but does not know the database's error.
        if (httpContext.RequestAborted.IsCancellationRequested && CancelledCommand.IsReportedBy(exception))
        {
            logger.LogDebug(exception, "The client cancelled the request while the database was working on it.");
            httpContext.Response.StatusCode = StatusCodes.Status499ClientClosedRequest;
            return true;
        }

        ProblemDetails? problemDetails = exception switch
        {
            ValidationException validationException => new ValidationProblemDetails(GetErrors(validationException))
            {
                Status = StatusCodes.Status400BadRequest
            },
            NotFoundException => new ProblemDetails
            {
                Status = StatusCodes.Status404NotFound,
                Detail = exception.Message
            },
            ConflictException => new ProblemDetails
            {
                Status = StatusCodes.Status409Conflict,
                Detail = exception.Message
            },
            _ => null
        };

        if (problemDetails is null)
        {
            return false;
        }

        httpContext.Response.StatusCode = problemDetails.Status!.Value;

        // Writing fails if the client does not accept JSON. The status code is still correct then,
        // so the exception counts as handled either way.
        await problemDetailsService.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = httpContext,
            ProblemDetails = problemDetails
        });

        return true;
    }

    private static Dictionary<string, string[]> GetErrors(ValidationException exception) =>
        exception.Errors
            .GroupBy(error => JsonNamingPolicy.CamelCase.ConvertName(error.PropertyName))
            .ToDictionary(group => group.Key, group => group.Select(error => error.ErrorMessage).ToArray());
}
