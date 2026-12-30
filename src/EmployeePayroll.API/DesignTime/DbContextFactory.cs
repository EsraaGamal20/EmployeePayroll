using EmployeePayroll.Infrastructure.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Design;

namespace EmployeePayroll.API.DesignTime;

/// <summary>
/// Used only by the <c>dotnet ef</c> tool. Migrations need a connection string but no login settings, so this
/// reads only that and never the secrets. The running API does not use this class.
/// </summary>
public class DbContextFactory : IDesignTimeDbContextFactory<EmployeePayrollDbContext>
{
    private const string ConnectionStringName = "EmployeePayroll";

    public EmployeePayrollDbContext CreateDbContext(string[] args)
    {
        var environment = Environment.GetEnvironmentVariable("ASPNETCORE_ENVIRONMENT") ?? Environments.Development;

        return Create(new ConfigurationBuilder()
            .SetBasePath(Path.GetDirectoryName(typeof(DbContextFactory).Assembly.Location)!)
            .AddJsonFile("appsettings.json")
            .AddJsonFile($"appsettings.{environment}.json", optional: true)
            .AddEnvironmentVariables()
            .Build());
    }

    public static EmployeePayrollDbContext Create(IConfiguration configuration)
    {
        var connectionString = configuration.GetConnectionString(ConnectionStringName);
        if (string.IsNullOrWhiteSpace(connectionString))
        {
            throw new InvalidOperationException(
                $"Set the ConnectionStrings__{ConnectionStringName} environment variable to the database to use.");
        }

        return new EmployeePayrollDbContext(
            new DbContextOptionsBuilder<EmployeePayrollDbContext>().UseSqlServer(connectionString).Options);
    }
}
