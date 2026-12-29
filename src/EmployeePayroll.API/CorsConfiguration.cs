namespace EmployeePayroll.API;

public static class CorsConfiguration
{
    private const string AllowedOriginsKey = "Cors:AllowedOrigins";

    /// <summary>
    /// Lets browser apps on the configured origins call the API. With no origins configured, none can.
    /// </summary>
    public static IServiceCollection AddConfiguredCors(this IServiceCollection services, IConfiguration configuration)
    {
        var allowedOrigins = configuration.GetSection(AllowedOriginsKey).Get<string[]>() ?? [];

        // ASP.NET Core treats "*" as "any origin", so a configuration mistake could open the API to every site.
        if (allowedOrigins.Contains("*"))
        {
            throw new InvalidOperationException($"'{AllowedOriginsKey}' must list exact origins, not '*'.");
        }

        return services.AddCors(options => options.AddDefaultPolicy(policy => policy
            .WithOrigins(allowedOrigins)
            .AllowAnyHeader()
            .AllowAnyMethod()));
    }
}
