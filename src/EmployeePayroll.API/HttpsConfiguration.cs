using System.Net;
using System.Net.Sockets;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.AspNetCore.Mvc;

namespace EmployeePayroll.API;

/// <summary>
/// Makes sure that passwords and tokens are only accepted over HTTPS, in every environment except Development.
/// </summary>
public static class HttpsConfiguration
{
    public const string TrustedProxiesKey = "ReverseProxy:TrustedProxies";

    // The widest networks that can be trusted. Anything wider is almost certainly a mistake, such as 0.0.0.0/0.
    private const int MinIPv4PrefixLength = 8;
    private const int MinIPv6PrefixLength = 32;

    private const int DefaultHttpsPort = 443;

    /// <exception cref="InvalidOperationException">
    /// The configuration has neither an HTTPS address nor a trusted proxy, or it trusts proxies unsafely.
    /// </exception>
    public static IServiceCollection AddRequiredHttps(this IServiceCollection services, IConfiguration configuration)
    {
        // This ASP.NET Core switch accepts forwarded headers from everyone, so any client could claim to use HTTPS.
        if (string.Equals(configuration["ForwardedHeaders_Enabled"], "true", StringComparison.OrdinalIgnoreCase))
        {
            throw Invalid(
                $"Remove 'ASPNETCORE_FORWARDEDHEADERS_ENABLED', which trusts every client, and set '{TrustedProxiesKey}'.");
        }

        var trustedProxies = GetTrustedProxies(configuration);
        if (trustedProxies.Count > 0)
        {
            services.Configure<ForwardedHeadersOptions>(options =>
            {
                options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;

                // The defaults trust this computer. Only the configured addresses should count.
                options.KnownProxies.Clear();
                options.KnownIPNetworks.Clear();
                trustedProxies.ForEach(options.KnownIPNetworks.Add);
            });
        }

        if (!HasHttpsAddress(configuration))
        {
            if (trustedProxies.Count == 0)
            {
                throw Invalid(
                    "Outside Development, set an HTTPS address, for example with ASPNETCORE_URLS, " +
                    $"or list the reverse proxy that handles HTTPS in '{TrustedProxiesKey}'.");
            }

            // The proxy's HTTPS port cannot be detected. ASPNETCORE_HTTPS_PORT still overrides this.
            if (string.IsNullOrWhiteSpace(configuration["https_port"]))
            {
                services.AddHttpsRedirection(options => options.HttpsPort = DefaultHttpsPort);
            }
        }

        return services;
    }

    public static IApplicationBuilder UseRequiredHttps(this WebApplication app)
    {
        // Without configured proxies, ASP.NET Core's defaults apply to this middleware, so it is left out.
        if (GetTrustedProxies(app.Configuration).Count > 0)
        {
            app.UseForwardedHeaders();
        }

        app.UseHsts();
        app.UseHttpsRedirection();

        // Redirection lets a request through if it cannot determine the HTTPS port. This never does.
        return app.Use(async (context, next) =>
        {
            if (context.Request.IsHttps)
            {
                await next(context);
                return;
            }

            context.Response.StatusCode = StatusCodes.Status400BadRequest;
            await context.RequestServices.GetRequiredService<IProblemDetailsService>().TryWriteAsync(
                new ProblemDetailsContext
                {
                    HttpContext = context,
                    ProblemDetails = new ProblemDetails
                    {
                        Status = StatusCodes.Status400BadRequest,
                        Detail = "This API only accepts HTTPS requests."
                    }
                });
        });
    }

    /// <summary>Follows Kestrel's own order: its endpoints replace the URLs, and the URLs replace the ports.</summary>
    private static bool HasHttpsAddress(IConfiguration configuration)
    {
        var endpoints = configuration.GetSection("Kestrel:Endpoints").GetChildren().ToList();
        if (endpoints.Count > 0)
        {
            return endpoints.Any(endpoint => IsHttps(endpoint["Url"]));
        }

        var urls = configuration[WebHostDefaults.ServerUrlsKey];
        return string.IsNullOrWhiteSpace(urls)
            ? !string.IsNullOrWhiteSpace(configuration[WebHostDefaults.HttpsPortsKey])
            : urls.Split(';', StringSplitOptions.TrimEntries).Any(IsHttps);
    }

    private static bool IsHttps(string? url) => url?.StartsWith("https://", StringComparison.OrdinalIgnoreCase) == true;

    private static List<System.Net.IPNetwork> GetTrustedProxies(IConfiguration configuration) =>
        configuration.GetSection(TrustedProxiesKey).GetChildren().Select(entry => ParseProxy(entry.Value)).ToList();

    private static System.Net.IPNetwork ParseProxy(string? value)
    {
        if (IPAddress.TryParse(value, out var address))
        {
            return new System.Net.IPNetwork(address, address.GetAddressBytes().Length * 8);
        }

        if (!System.Net.IPNetwork.TryParse(value, out var network))
        {
            throw Invalid($"'{TrustedProxiesKey}' must list IP addresses or networks such as 10.0.0.0/24, not '{value}'.");
        }

        var minPrefixLength = network.BaseAddress.AddressFamily == AddressFamily.InterNetwork
            ? MinIPv4PrefixLength
            : MinIPv6PrefixLength;

        return network.PrefixLength >= minPrefixLength
            ? network
            : throw Invalid($"'{value}' in '{TrustedProxiesKey}' is too wide. List only your own proxies.");
    }

    private static InvalidOperationException Invalid(string reason) =>
        new($"The HTTPS configuration is not safe. See 'HTTPS in production' in the README. {reason}");
}
