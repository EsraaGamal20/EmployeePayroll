using EmployeePayroll.API.DesignTime;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;

namespace EmployeePayroll.IntegrationTests;

/// <summary>Checks what the <c>dotnet ef</c> tool uses. Nothing connects to a database.</summary>
public class DesignTimeDbContextTests
{
    [Fact]
    public void Context_is_created_without_any_login_settings()
    {
        using var context = Create("Server=example.test;Database=Example;Trusted_Connection=True;");

        Assert.Equal("Example", context.Database.GetDbConnection().Database);
        Assert.False(context.Database.HasPendingModelChanges());
    }

    [Theory]
    [InlineData(null)]
    [InlineData(" ")]
    public void Missing_connection_string_is_reported(string? connectionString)
    {
        var exception = Assert.Throws<InvalidOperationException>(() => Create(connectionString));

        Assert.Contains("ConnectionStrings__EmployeePayroll", exception.Message);
    }

    private static DbContext Create(string? connectionString) =>
        DbContextFactory.Create(new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["ConnectionStrings:EmployeePayroll"] = connectionString
            })
            .Build());
}
