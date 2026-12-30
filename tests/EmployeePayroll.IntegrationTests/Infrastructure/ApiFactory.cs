using EmployeePayroll.Infrastructure.Persistence;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Xunit.Abstractions;
using Xunit.Sdk;

namespace EmployeePayroll.IntegrationTests.Infrastructure;

/// <summary>
/// Runs the whole API in memory against its own temporary SQL Server database.
/// </summary>
public class ApiFactory(IMessageSink messageSink) : WebApplicationFactory<Program>, IAsyncLifetime
{
    public const string AllowedOrigin = "http://allowed-origin.test";

    private readonly TestDatabase _database = new();

    public async Task InitializeAsync()
    {
        foreach (var name in await _database.FindOthersAsync())
        {
            Report($"Found test database '{name}', left by an interrupted run or used by one in progress. It was not changed.");
        }

        // Reported before creation, so the name is known even if the run is interrupted.
        Report($"Using temporary test database '{_database.Name}'.");
        await _database.CreateAsync();

        try
        {
            await MigrateAsync();
        }
        catch
        {
            await _database.DropAsync();
            throw;
        }
    }

    async Task IAsyncLifetime.DisposeAsync()
    {
        try
        {
            await base.DisposeAsync();
        }
        finally
        {
            await DropDatabaseAsync();
        }
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        // Outside Development, the API does not load the development connection string, migrate or seed.
        builder.UseEnvironment("Testing");

        // Outside Development, the API only accepts HTTPS. The test server needs no certificate or port for it.
        builder.UseSetting("urls", "https://localhost");
        ClientOptions.BaseAddress = new Uri("https://localhost");

        builder.UseSetting("ConnectionStrings:EmployeePayroll", _database.ConnectionString);
        builder.UseSetting("Cors:AllowedOrigins:0", AllowedOrigin);

        foreach (var (key, value) in TestAuth.Settings)
        {
            builder.UseSetting(key, value);
        }

        builder.UseSetting("Payroll:TaxBrackets:0:UpTo", "5000");
        builder.UseSetting("Payroll:TaxBrackets:0:Rate", "0");
        builder.UseSetting("Payroll:TaxBrackets:1:Rate", "0.10");
        builder.UseSetting("Payroll:SocialInsurance:Rate", "0.05");
        builder.UseSetting("Payroll:SocialInsurance:MaxInsurableSalary", "10000");
        builder.UseSetting("Payroll:Allowances:0:Name", "Housing");
        builder.UseSetting("Payroll:Allowances:0:Amount", "1000");
        builder.UseSetting("Payroll:OtherDeductions:0:Name", "Health plan");
        builder.UseSetting("Payroll:OtherDeductions:0:Amount", "50");
    }

    /// <summary>Clients are logged in by default. For one that is not, use <see cref="TestAuth.LogOut"/>.</summary>
    protected override void ConfigureClient(HttpClient client)
    {
        base.ConfigureClient(client);
        client.UseToken(TestAuth.CreateToken());
    }

    private async Task MigrateAsync()
    {
        await using var scope = Services.CreateAsyncScope();
        var database = scope.ServiceProvider.GetRequiredService<EmployeePayrollDbContext>().Database;

        var connectedDatabase = database.GetDbConnection().Database;
        if (connectedDatabase != _database.Name)
        {
            throw new InvalidOperationException(
                $"The API is configured for database '{connectedDatabase}', not the test database. Nothing was changed.");
        }

        await database.MigrateAsync();
    }

    private async Task DropDatabaseAsync()
    {
        try
        {
            await _database.DropAsync();
        }
        catch (InvalidOperationException exception)
        {
            Report(exception.Message);
            throw;
        }
    }

    private void Report(string message) => messageSink.OnMessage(new DiagnosticMessage(message));
}
