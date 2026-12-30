using Microsoft.Data.SqlClient;

namespace EmployeePayroll.IntegrationTests.Infrastructure;

/// <summary>
/// A temporary SQL Server database. It is only ever dropped by the instance that created or reserved it.
/// </summary>
public sealed class TestDatabase
{
    public const string NamePrefix = "EmployeePayrollDb_Tests_";

    private const string ServerVariable = "INTEGRATION_TESTS_CONNECTION_STRING";
    private const string DefaultServer =
        @"Server=.\SQLEXPRESS;Trusted_Connection=True;TrustServerCertificate=True;";

    private readonly string _masterConnectionString;
    private bool _isOwned;

    public TestDatabase()
        : this(NamePrefix + Guid.NewGuid().ToString("N"))
    {
    }

    public TestDatabase(string name)
    {
        // The name goes into SQL commands that cannot take parameters, and the prefix rules out other databases.
        if (!name.StartsWith(NamePrefix, StringComparison.Ordinal) || !name.All(c => char.IsAsciiLetterOrDigit(c) || c == '_'))
        {
            throw new ArgumentException($"'{name}' is not a test database name.", nameof(name));
        }

        Name = name;

        var server = Environment.GetEnvironmentVariable(ServerVariable) ?? DefaultServer;
        ConnectionString = WithDatabase(server, name);
        _masterConnectionString = WithDatabase(server, "master");
    }

    public string Name { get; }

    public string ConnectionString { get; }

    public async Task CreateAsync()
    {
        if (await ExistsAsync())
        {
            throw new InvalidOperationException($"Database '{Name}' already exists. It was not changed.");
        }

        // SQL Server also rejects CREATE DATABASE for an existing name, so the flag is only set for a new database.
        await ExecuteAsync($"CREATE DATABASE [{Name}]");
        _isOwned = true;
    }

    /// <summary>For a test of code that creates the database itself. It must not exist yet.</summary>
    public async Task ReserveAsync()
    {
        if (await ExistsAsync())
        {
            throw new InvalidOperationException($"Database '{Name}' already exists. It was not changed.");
        }

        _isOwned = true;
    }

    /// <summary>Drops the database if this instance created or reserved it. Otherwise does nothing.</summary>
    public async Task DropAsync()
    {
        if (!_isOwned || !await ExistsAsync())
        {
            return;
        }

        try
        {
            await ExecuteAsync($"ALTER DATABASE [{Name}] SET SINGLE_USER WITH ROLLBACK IMMEDIATE; DROP DATABASE [{Name}]");
            _isOwned = false;
        }
        catch (SqlException exception)
        {
            throw new InvalidOperationException(
                $"Could not drop test database '{Name}'. Remove it by hand as described in the README.", exception);
        }
    }

    public async Task<bool> ExistsAsync()
    {
        await using var connection = new SqlConnection(_masterConnectionString);
        await using var command = new SqlCommand("SELECT DB_ID(@name)", connection);
        command.Parameters.AddWithValue("@name", Name);

        await connection.OpenAsync();
        return await command.ExecuteScalarAsync() is not DBNull;
    }

    /// <summary>Finds test databases already on the server, for example from an interrupted run.</summary>
    public async Task<IReadOnlyList<string>> FindOthersAsync()
    {
        await using var connection = new SqlConnection(_masterConnectionString);
        await using var command = new SqlCommand(
            "SELECT name FROM sys.databases WHERE LEFT(name, LEN(@prefix)) = @prefix AND name <> @name ORDER BY name",
            connection);
        command.Parameters.AddWithValue("@prefix", NamePrefix);
        command.Parameters.AddWithValue("@name", Name);

        await connection.OpenAsync();
        await using var reader = await command.ExecuteReaderAsync();

        var names = new List<string>();
        while (await reader.ReadAsync())
        {
            names.Add(reader.GetString(0));
        }

        return names;
    }

    private async Task ExecuteAsync(string sql)
    {
        await using var connection = new SqlConnection(_masterConnectionString);
        await using var command = new SqlCommand(sql, connection);

        await connection.OpenAsync();
        await command.ExecuteNonQueryAsync();
    }

    private static string WithDatabase(string connectionString, string database) =>
        new SqlConnectionStringBuilder(connectionString) { InitialCatalog = database }.ConnectionString;
}
