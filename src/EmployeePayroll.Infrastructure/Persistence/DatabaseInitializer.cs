using EmployeePayroll.Domain.Employees;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace EmployeePayroll.Infrastructure.Persistence;

public static class DatabaseInitializer
{
    /// <summary>
    /// Applies pending migrations, then adds sample employees if there are none. For development only.
    /// </summary>
    public static async Task InitializeDevelopmentDatabaseAsync(
        this IServiceProvider services,
        CancellationToken cancellationToken = default)
    {
        await using var scope = services.CreateAsyncScope();
        var dbContext = scope.ServiceProvider.GetRequiredService<EmployeePayrollDbContext>();

        await dbContext.Database.MigrateAsync(cancellationToken);

        if (await dbContext.Employees.AnyAsync(cancellationToken))
        {
            return;
        }

        dbContext.Employees.AddRange(CreateSampleEmployees());
        await dbContext.SaveChangesAsync(cancellationToken);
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
