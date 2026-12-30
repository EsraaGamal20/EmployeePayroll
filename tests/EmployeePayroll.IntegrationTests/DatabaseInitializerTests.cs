using EmployeePayroll.Application.Employees;
using EmployeePayroll.Application.Employees.Validation;
using EmployeePayroll.Domain.Employees;
using EmployeePayroll.Infrastructure.Persistence;
using EmployeePayroll.IntegrationTests.Infrastructure;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace EmployeePayroll.IntegrationTests;

/// <summary>Each test starts without a database, like the first start on a new computer.</summary>
public sealed class DatabaseInitializerTests : IAsyncLifetime
{
    private readonly TestDatabase _database = new();

    public Task InitializeAsync() => _database.ReserveAsync();

    public Task DisposeAsync() => _database.DropAsync();

    [Fact]
    public async Task First_start_creates_the_database_and_adds_samples_and_a_restart_adds_none()
    {
        await StartAsync();

        await using (var context = CreateContext())
        {
            Assert.NotEmpty(await context.Database.GetAppliedMigrationsAsync());
            Assert.Empty(await context.Database.GetPendingMigrationsAsync());
        }

        var samples = await ReadEmployeesAsync();
        Assert.Equal(6, samples.Count);

        await StartAsync();

        Assert.Equivalent(samples, await ReadEmployeesAsync(), strict: true);
    }

    [Fact]
    public async Task Changed_and_deleted_samples_stay_that_way()
    {
        await StartAsync();
        await using (var context = CreateContext())
        {
            await context.Employees.Where(e => e.Email != "mona.hassan@example.com").ExecuteDeleteAsync();
            await context.Employees.ExecuteUpdateAsync(set => set.SetProperty(e => e.BaseMonthlySalary, 1234.56m));
        }

        await StartAsync();

        var employee = Assert.Single(await ReadEmployeesAsync());
        Assert.Equal("mona.hassan@example.com", employee.Email);
        Assert.Equal(1234.56m, employee.BaseMonthlySalary);
    }

    [Fact]
    public async Task Samples_follow_the_rules_for_new_employees()
    {
        await StartAsync();
        var validator = new CreateEmployeeRequestValidator(TimeProvider.System);

        Assert.All(await ReadEmployeesAsync(), employee =>
        {
            var result = validator.Validate(new CreateEmployeeRequest
            {
                FullName = employee.FullName,
                Email = employee.Email,
                JobTitle = employee.JobTitle,
                Department = employee.Department,
                HireDate = employee.HireDate,
                BaseMonthlySalary = employee.BaseMonthlySalary,
                Status = employee.Status
            });
            Assert.True(result.IsValid, result.ToString());
        });
    }

    [Fact]
    public async Task Unreachable_server_is_named_without_showing_the_password()
    {
        const string server = "tcp:127.0.0.1,1"; // Nothing listens on this port.
        const string password = "Not-a-real-password-1";

        var exception = await Assert.ThrowsAsync<InvalidOperationException>(() => StartAsync(
            $"Server={server};Database=Example;User Id=example;Password={password};Connect Timeout=1;ConnectRetryCount=0"));

        Assert.Contains($"Database 'Example' on SQL Server '{server}' could not be prepared", exception.Message);
        Assert.NotNull(exception.InnerException);
        Assert.DoesNotContain(password, exception.ToString());
    }

    private async Task StartAsync(string? connectionString = null)
    {
        await using var services = new ServiceCollection()
            .AddLogging()
            .AddDbContext<EmployeePayrollDbContext>(options =>
                options.UseSqlServer(connectionString ?? _database.ConnectionString))
            .BuildServiceProvider();

        await services.InitializeDevelopmentDatabaseAsync();
    }

    private async Task<List<Employee>> ReadEmployeesAsync()
    {
        await using var context = CreateContext();
        return await context.Employees.AsNoTracking().OrderBy(e => e.Email).ToListAsync();
    }

    private EmployeePayrollDbContext CreateContext() =>
        new(new DbContextOptionsBuilder<EmployeePayrollDbContext>().UseSqlServer(_database.ConnectionString).Options);
}
