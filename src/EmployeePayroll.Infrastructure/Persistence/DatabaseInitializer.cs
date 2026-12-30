using EmployeePayroll.Domain.Employees;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace EmployeePayroll.Infrastructure.Persistence;

public static class DatabaseInitializer
{
    /// <summary>
    /// Creates the database if it does not exist, applies pending migrations, then adds sample employees if there
    /// are none. Existing employees are never changed. For development only.
    /// </summary>
    /// <exception cref="InvalidOperationException">The database could not be reached or prepared.</exception>
    public static async Task InitializeDevelopmentDatabaseAsync(
        this IServiceProvider services,
        CancellationToken cancellationToken = default)
    {
        await using var scope = services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<EmployeePayrollDbContext>();
        var logger = scope.ServiceProvider.GetRequiredService<ILoggerFactory>().CreateLogger(typeof(DatabaseInitializer));

        // Only the names, because the rest of the connection string can contain a password.
        var connection = dbContext.Database.GetDbConnection();
        var (server, database) = (connection.DataSource, connection.Database);

        try
        {
            await dbContext.Database.MigrateAsync(cancellationToken);
            logger.LogInformation("Database '{Database}' on SQL Server '{Server}' is up to date.", database, server);

            var addedCount = await AddSampleEmployeesAsync(dbContext, cancellationToken);
            if (addedCount > 0)
            {
                logger.LogInformation("Added {Count} sample employees, because there were none.", addedCount);
            }
        }
        catch (Exception exception) when (exception is SqlException or DbUpdateException)
        {
            throw new InvalidOperationException(
                $"Database '{database}' on SQL Server '{server}' could not be prepared, so the API did not start. " +
                "Check that the server is running, that the connection string 'EmployeePayroll' is correct, " +
                "and that its login may create and change the database.",
                exception);
        }
    }

    private static async Task<int> AddSampleEmployeesAsync(
        EmployeePayrollDbContext dbContext,
        CancellationToken cancellationToken)
    {
        if (await dbContext.Employees.AnyAsync(cancellationToken))
        {
            return 0;
        }

        // One save is one transaction, so an interrupted start never leaves only some of them.
        dbContext.Employees.AddRange(CreateSampleEmployees());
        return await dbContext.SaveChangesAsync(cancellationToken);
    }

    private static Employee[] CreateSampleEmployees() =>
    [
        new("Mona Hassan", "mona.hassan@example.com", "Software Engineer", "Engineering",
            new DateOnly(2022, 3, 1), 18000m, EmployeeStatus.Active),
        new("Omar Khaled", "omar.khaled@example.com", "Engineering Manager", "Engineering",
            new DateOnly(2019, 9, 15), 42000m, EmployeeStatus.Active),
        new("Salma Adel", "salma.adel@example.com", "HR Specialist", "Human Resources",
            new DateOnly(2023, 6, 11), 12500.50m, EmployeeStatus.Active),
        new("Youssef Nabil", "youssef.nabil@example.com", "Accountant", "Finance",
            new DateOnly(2021, 1, 10), 15000m, EmployeeStatus.Active),
        new("Laila Samir", "laila.samir@example.com", "Office Assistant", "Administration",
            new DateOnly(2024, 2, 4), 4500m, EmployeeStatus.Active),
        new("Karim Fathy", "karim.fathy@example.com", "Sales Representative", "Sales",
            new DateOnly(2020, 11, 22), 10000m, EmployeeStatus.Inactive)
    ];
}
