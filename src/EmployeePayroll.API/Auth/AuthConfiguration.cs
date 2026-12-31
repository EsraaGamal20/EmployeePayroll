using System.Globalization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace EmployeePayroll.API.Auth;

public static class AuthConfiguration
{
    public const string LoginRateLimitPolicy = "login";

    public static IServiceCollection AddConfiguredAuthentication(this IServiceCollection services)
    {
        // Invalid settings stop the application at startup, not at the first login.
        services.AddOptions<JwtOptions>().BindConfiguration("Jwt").ValidateDataAnnotations()
            .Validate(
                jwt => Convert.TryFromBase64String(jwt.SigningKey, new byte[jwt.SigningKey.Length], out var length)
                    && length >= 32,
                "'Jwt:SigningKey' must be at least 32 random bytes, encoded as Base64.")
            .ValidateOnStart();
        services.AddOptions<AdminOptions>().BindConfiguration("Admin").ValidateDataAnnotations().ValidateOnStart();

        services.AddSingleton<AdminAuthenticator>();
        services.AddSingleton<JwtTokenIssuer>();

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer();
        services.AddOptions<JwtBearerOptions>(JwtBearerDefaults.AuthenticationScheme)
            .Configure<IOptions<JwtOptions>>((bearer, jwt) =>
            {
                bearer.MapInboundClaims = false;

                // Callers get a plain 401. The reason a token was rejected is only logged on the server.
                bearer.IncludeErrorDetails = false;

                // Signature, issuer, audience and expiration are all checked by default.
                bearer.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidIssuer = jwt.Value.Issuer,
                    ValidAudience = jwt.Value.Audience,
                    IssuerSigningKey = jwt.Value.GetSecurityKey(),
                    ValidAlgorithms = [SecurityAlgorithms.HmacSha256],

                    // The default of five minutes would extend every token noticeably.
                    ClockSkew = TimeSpan.FromSeconds(30)
                };
            });

        return services.AddAuthorization();
    }

    /// <summary>Allows five login attempts per minute from one IP address. Other endpoints are not limited.</summary>
    public static IServiceCollection AddLoginRateLimit(this IServiceCollection services)
    {
        // Controllers have no default title and type for this status, unlike for the other errors.
        services.Configure<ApiBehaviorOptions>(options =>
            options.ClientErrorMapping[StatusCodes.Status429TooManyRequests] = new ClientErrorData
            {
                Title = "Too Many Requests",
                Link = "https://tools.ietf.org/html/rfc6585#section-4"
            });

        return services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

            // Only adds the header. UseStatusCodePages writes the body.
            options.OnRejected = (context, _) =>
            {
                if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
                {
                    context.HttpContext.Response.Headers.RetryAfter =
                        Math.Ceiling(retryAfter.TotalSeconds).ToString(CultureInfo.InvariantCulture);
                }

                return ValueTask.CompletedTask;
            };

            options.AddPolicy(LoginRateLimitPolicy, context => RateLimitPartition.GetFixedWindowLimiter(
                context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = 5, Window = TimeSpan.FromMinutes(1) }));
        });
    }
}
