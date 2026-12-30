using System.Net.Mime;
using EmployeePayroll.API.Auth;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace EmployeePayroll.API.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController(
    AdminAuthenticator authenticator,
    JwtTokenIssuer tokenIssuer,
    ILogger<AuthController> logger) : ControllerBase
{
    /// <summary>Logs the admin in.</summary>
    /// <response code="200">A token for the other endpoints.</response>
    /// <response code="400">The request is malformed, or the email or password is missing.</response>
    /// <response code="401">The email or password is incorrect.</response>
    /// <response code="429">Too many attempts from this IP address or IPv6 network in the last minute.</response>
    [HttpPost("login")]
    [AllowAnonymous]
    [EnableRateLimiting(AuthConfiguration.LoginRateLimitPolicy)]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    [ProducesResponseType<LoginResponse>(StatusCodes.Status200OK, MediaTypeNames.Application.Json)]
    [ProducesResponseType<ValidationProblemDetails>(StatusCodes.Status400BadRequest, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status401Unauthorized, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status429TooManyRequests, MediaTypeNames.Application.ProblemJson)]
    [ProducesResponseType<ProblemDetails>(StatusCodes.Status500InternalServerError, MediaTypeNames.Application.ProblemJson)]
    public ActionResult<LoginResponse> Login(LoginRequest request)
    {
        // Model validation has already rejected missing values.
        if (!authenticator.IsValid(request.Email!, request.Password!))
        {
            // The submitted email is left out, because people sometimes type a password there.
            logger.LogWarning("Failed login from {IpAddress}.", HttpContext.Connection.RemoteIpAddress);
            return Problem(
                detail: "The email or password is incorrect.",
                statusCode: StatusCodes.Status401Unauthorized);
        }

        logger.LogInformation("Admin logged in from {IpAddress}.", HttpContext.Connection.RemoteIpAddress);
        return Ok(tokenIssuer.Issue());
    }
}
