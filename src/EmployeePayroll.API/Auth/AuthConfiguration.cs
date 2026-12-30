using System.Globalization;
using System.Net;
using System.Net.Sockets;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.IdentityModel.Tokens;

namespace EmployeePayroll.API.Auth;

public static class AuthConfiguration
{
    public const string LoginRateLimitPolicy = "login";

    private const int LoginAttemptsPerWindow = 5;

    private static readonly TimeSpan LoginWindow = TimeSpan.FromMinutes(1);

    /// <exception cref="InvalidOperationException">An authentication setting is missing or invalid.</exception>
    public static IServiceCollection AddConfiguredAuthentication(
        this IServiceCollection services, IConfiguration configuration)
    {
        var settings = AuthSettings.Load(configuration);

        services.AddSingleton(settings);
        services.AddSingleton<AdminAuthenticator>();
        services.AddSingleton<JwtTokenIssuer>();

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(options =>
        {
            options.MapInboundClaims = false;

            // Callers get a plain 401. The reason a token was rejected is only logged on the server.
            options.IncludeErrorDetails = false;

            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidIssuer = settings.Issuer,
                ValidateAudience = true,
                ValidAudience = settings.Audience,
                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(settings.SigningKey),
                ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
                RequireSignedTokens = true,
                ValidateLifetime = true,
                RequireExpirationTime = true,

                // The default of five minutes would extend every token noticeably.
                ClockSkew = TimeSpan.FromSeconds(30)
            };
        });

        return services.AddAuthorization();
    }

    /// <summary>Limits login attempts per IPv4 address or IPv6 network. Other endpoints are not limited.</summary>
    public static IServiceCollection AddLoginRateLimit(this IServiceCollection services) =>
        services.AddRateLimiter(options =>
        {
            options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
            options.OnRejected = WriteTooManyAttemptsAsync;

            options.AddPolicy(LoginRateLimitPolicy, context => RateLimitPartition.GetFixedWindowLimiter(
                GetClientKey(context.Connection.RemoteIpAddress),
                _ => new FixedWindowRateLimiterOptions
                {
                    PermitLimit = LoginAttemptsPerWindow,
                    Window = LoginWindow,
                    QueueLimit = 0
                }));
        });

    // One IPv6 customer usually gets a whole /64 network, so counting single addresses would allow endless attempts.
    private static string GetClientKey(IPAddress? address)
    {
        if (address is null)
        {
            return "unknown";
        }

        if (address.IsIPv4MappedToIPv6)
        {
            address = address.MapToIPv4();
        }

        if (address.AddressFamily != AddressFamily.InterNetworkV6)
        {
            return address.ToString();
        }

        var network = address.GetAddressBytes();
        network.AsSpan(8).Clear();
        return new IPAddress(network).ToString();
    }

    private static async ValueTask WriteTooManyAttemptsAsync(OnRejectedContext context, CancellationToken _)
    {
        var response = context.HttpContext.Response;

        if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
        {
            response.Headers.RetryAfter =
                Math.Ceiling(retryAfter.TotalSeconds).ToString(CultureInfo.InvariantCulture);
        }

        var problemDetailsService = context.HttpContext.RequestServices.GetRequiredService<IProblemDetailsService>();
        await problemDetailsService.TryWriteAsync(new ProblemDetailsContext
        {
            HttpContext = context.HttpContext,
            ProblemDetails = new ProblemDetails
            {
                Status = response.StatusCode,

                // ASP.NET Core has no default title and type for this status in controllers.
                Title = "Too Many Requests",
                Type = "https://tools.ietf.org/html/rfc6585#section-4",
                Detail = "Too many login attempts. Wait a minute and try again."
            }
        });
    }
}
