using EmployeePayroll.Application.Employees;
using EmployeePayroll.Infrastructure.Payroll;
using EmployeePayroll.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace EmployeePayroll.Infrastructure;

public static class DependencyInjection
{
    private const string ConnectionStringName = "EmployeePayroll";

    public static IServiceCollection AddInfrastructure(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString(ConnectionStringName);
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException(
                $"Connection string '{ConnectionStringName}' is missing. " +
                $"Set it with the ConnectionStrings__{ConnectionStringName} environment variable.");
        }

        services.AddDbContext<EmployeePayrollDbContext>(options => options.UseSqlServer(connectionString));
        services.AddScoped<IEmployeeRepository, EmployeeRepository>();
        services.AddSingleton(PayrollSettingsLoader.Load(configuration));
        services.AddHealthChecks().AddDbContextCheck<EmployeePayrollDbContext>();

        return services;
    }
}
