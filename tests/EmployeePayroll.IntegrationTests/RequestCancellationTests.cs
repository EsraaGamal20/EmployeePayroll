using System.Collections;
using System.Data.Common;
using System.Net;
using System.Net.Http.Json;
using System.Reflection;
using EmployeePayroll.API.Errors;
using EmployeePayroll.Application.Common;
using EmployeePayroll.Application.Employees;
using EmployeePayroll.Infrastructure.Persistence;
using EmployeePayroll.IntegrationTests.Infrastructure;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;

namespace EmployeePayroll.IntegrationTests;

/// <summary>A client that cancels its request is normal and not an error. Real errors must still be logged.</summary>
[Collection(ApiCollection.Name)]
public class RequestCancellationTests(ApiFactory factory)
{
    private const string Url = "/api/employees";
    private const string DatabaseCancellation = "The client cancelled the request while the database was working on it.";
    private const string OtherCancellation = "The request was aborted by the client.";

    private readonly CapturingLoggerProvider _logs = new();

    [Theory]
    [InlineData("GET", "SELECT")]
    [InlineData("POST", "INSERT")]
    public async Task Cancelling_while_the_database_works_is_not_logged_as_an_error(string method, string sqlCommand)
    {
        var slowCommand = new SlowCommandInterceptor(sqlCommand);
        await using var api = CreateApi(services => services.ConfigureDbContext<EmployeePayrollDbContext>(
            options => options.AddInterceptors(slowCommand)));

        await CancelAsync(api, method, slowCommand.Started);

        await WaitForMessageAsync(DatabaseCancellation);
        Assert.Empty(_logs.Errors);
    }

    [Fact]
    public async Task Cancelling_other_work_is_not_logged_as_an_error()
    {
        var service = new ListService(cancellationToken => Task.Delay(Timeout.Infinite, cancellationToken));
        await using var api = CreateApi(services => services.AddSingleton<IEmployeeService>(service));

        await CancelAsync(api, "GET", service.Started);

        await WaitForMessageAsync(OtherCancellation);
        Assert.Empty(_logs.Errors);
    }

    [Fact]
    public async Task Other_error_after_the_client_cancelled_is_logged()
    {
        var service = new ListService(async cancellationToken =>
        {
            await Task.Delay(Timeout.Infinite, cancellationToken).ConfigureAwait(ConfigureAwaitOptions.SuppressThrowing);
            throw new InvalidOperationException("Real problem");
        });
        await using var api = CreateApi(services => services.AddSingleton<IEmployeeService>(service));

        await CancelAsync(api, "GET", service.Started);

        await WaitForMessageAsync("Real problem");
        Assert.Contains(_logs.Errors, message => message.Contains("Real problem"));
    }

    [Theory]
    [InlineData(DatabaseFailure.InvalidCalculation)]
    [InlineData(DatabaseFailure.Timeout)]
    [InlineData(DatabaseFailure.Deadlock)]
    [InlineData(DatabaseFailure.NoConnection)]
    [InlineData(DatabaseFailure.FailedAndCancelled)]
    [InlineData(DatabaseFailure.UnclearSevereError)]
    public async Task Database_failure_after_the_client_cancelled_is_logged(DatabaseFailure failure)
    {
        var exception = await ProvokeAsync(failure);

        // Reading reports the error itself, and saving reports it inside a DbUpdateException.
        foreach (var reported in new Exception[] { exception, new DbUpdateException("Saving failed", exception) })
        {
            _logs.Errors.Clear();
            _logs.Messages.Clear();
            var service = new ListService(async cancellationToken =>
            {
                await Task.Delay(Timeout.Infinite, cancellationToken).ConfigureAwait(ConfigureAwaitOptions.SuppressThrowing);
                throw reported;
            });
            await using var api = CreateApi(services => services.AddSingleton<IEmployeeService>(service));

            await CancelAsync(api, "GET", service.Started);

            await WaitForMessageAsync("An unhandled exception has occurred");
            Assert.Contains(_logs.Errors, message => message.Contains(exception.Message));
        }
    }

    [Fact]
    public async Task Cancellation_that_the_client_did_not_ask_for_is_logged_and_returns_500()
    {
        var service = new ListService(_ => throw new OperationCanceledException("Unexpected cancellation"));
        await using var api = CreateApi(services => services.AddSingleton<IEmployeeService>(service));

        var response = await api.CreateClient().GetAsync(Url);

        await ProblemAssert.HasStatusAsync(response, HttpStatusCode.InternalServerError);
        Assert.Contains(_logs.Errors, message => message.Contains("Unexpected cancellation"));
    }

    [Theory]
    [InlineData("SELECT 1 / 0", true, false)] // A real error that happens to meet a cancellation
    [InlineData("WAITFOR DELAY '00:00:30'", true, true)]
    [InlineData("WAITFOR DELAY '00:00:30'", false, false)] // The same exception, but the client is still waiting
    public async Task Only_a_cancelled_command_of_a_cancelled_request_is_expected(
        string sql, bool isRequestCancelled, bool isExpected)
    {
        var exception = await Assert.ThrowsAsync<SqlException>(() => RunSqlAsync(sql));
        await using var scope = factory.Services.CreateAsyncScope();
        var handler = scope.ServiceProvider.GetServices<IExceptionHandler>().OfType<ApiExceptionHandler>().Single();
        var context = new DefaultHttpContext { RequestAborted = new CancellationToken(isRequestCancelled) };

        Assert.Equal(isExpected, await handler.TryHandleAsync(context, exception, CancellationToken.None));
    }

    private WebApplicationFactory<Program> CreateApi(Action<IServiceCollection> configureServices) =>
        factory.WithWebHostBuilder(builder => builder
            .ConfigureLogging(logging => logging
                .AddProvider(_logs)
                .AddFilter<CapturingLoggerProvider>(null, LogLevel.Debug))
            .ConfigureTestServices(configureServices));

    private static async Task CancelAsync(WebApplicationFactory<Program> api, string method, Task started)
    {
        using var cancellation = new CancellationTokenSource();
        var request = new HttpRequestMessage(new HttpMethod(method), Url);
        if (method == "POST")
        {
            request.Content = JsonContent.Create(new
            {
                fullName = "Cancelled",
                email = $"{Guid.NewGuid():N}@example.com",
                jobTitle = "Tester",
                department = "Tests",
                hireDate = "2024-01-01",
                baseMonthlySalary = 1000,
                status = "Active"
            });
        }

        var response = api.CreateClient().SendAsync(request, cancellation.Token);
        await started.WaitAsync(TimeSpan.FromSeconds(30));
        await cancellation.CancelAsync();

        await Assert.ThrowsAnyAsync<OperationCanceledException>(() => response);
    }

    /// <summary>The API finishes after the client has left, so its log has to be waited for.</summary>
    private async Task WaitForMessageAsync(string text)
    {
        for (var attempt = 0; attempt < 100; attempt++)
        {
            if (_logs.Messages.Any(message => message.Contains(text)))
            {
                return;
            }

            await Task.Delay(100);
        }

        Assert.Fail($"'{text}' was not logged. Errors: {string.Join(Environment.NewLine, _logs.Errors)}");
    }

    /// <summary>Real errors from SQL Server and SqlClient, except for the unclear one.</summary>
    private async Task<SqlException> ProvokeAsync(DatabaseFailure failure)
    {
        const string wait = "WAITFOR DELAY '00:00:30'";
        var exception = await Assert.ThrowsAsync<SqlException>(() => failure switch
        {
            DatabaseFailure.InvalidCalculation => RunSqlAsync("SELECT 1 / 0"),
            DatabaseFailure.Timeout => RunSqlAsync(wait, cancelAfterMs: Timeout.Infinite, timeoutSeconds: 1),
            DatabaseFailure.Deadlock => DeadlockAsync(),
            DatabaseFailure.NoConnection => RunSqlAsync(
                "SELECT 1", connectionString: "Server=tcp:127.0.0.1,1;Connect Timeout=1;ConnectRetryCount=0"),
            DatabaseFailure.FailedAndCancelled => RunSqlAsync($"RAISERROR('Real failure', 16, 1); {wait}"),
            DatabaseFailure.UnclearSevereError => RunSqlAsync(wait),
            _ => throw new ArgumentOutOfRangeException(nameof(failure))
        });

        if (failure == DatabaseFailure.UnclearSevereError)
        {
            // Leaves only "A severe error occurred". SQL Server cannot be made to report just that, and SqlClient
            // has no public way to create an exception.
            var errors = (IList)typeof(SqlErrorCollection)
                .GetField("_errors", BindingFlags.Instance | BindingFlags.NonPublic)!.GetValue(exception.Errors)!;
            errors.Remove(errors.Cast<SqlError>().Single(error => error.Message == "Operation cancelled by user."));
            Assert.StartsWith("A severe error occurred", Assert.Single(exception.Errors.Cast<SqlError>()).Message);
        }

        return exception;
    }

    private async Task DeadlockAsync()
    {
        var (first, second) = ($"dbo.[{Guid.NewGuid():N}]", $"dbo.[{Guid.NewGuid():N}]");
        await RunSqlAsync($"SELECT 1 AS Id INTO {first}; SELECT 1 AS Id INTO {second}");

        await Task.WhenAll(LockAsync(first, second), LockAsync(second, first));

        // One of the two is chosen to fail.
        Task LockAsync(string own, string other) => RunSqlAsync(
            $"BEGIN TRANSACTION; UPDATE {own} SET Id = 2; WAITFOR DELAY '00:00:01'; UPDATE {other} SET Id = 2; COMMIT",
            cancelAfterMs: Timeout.Infinite);
    }

    private async Task RunSqlAsync(
        string sql, int cancelAfterMs = 500, int timeoutSeconds = 30, string? connectionString = null)
    {
        await using var scope = factory.Services.CreateAsyncScope();
        var database = scope.ServiceProvider.GetRequiredService<EmployeePayrollDbContext>().Database;
        await using var connection = new SqlConnection(connectionString ?? database.GetConnectionString());
        await connection.OpenAsync();
        await using var command = new SqlCommand(sql, connection) { CommandTimeout = timeoutSeconds };

        using var cancellation = new CancellationTokenSource(cancelAfterMs);
        await command.ExecuteScalarAsync(cancellation.Token);
    }

    public enum DatabaseFailure
    {
        InvalidCalculation,
        Timeout,
        Deadlock,
        NoConnection,
        FailedAndCancelled,
        UnclearSevereError
    }

    /// <summary>Keeps SQL Server busy before the chosen command, long enough to cancel it.</summary>
    private sealed class SlowCommandInterceptor(string sqlCommand) : DbCommandInterceptor
    {
        private readonly TaskCompletionSource _started = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public Task Started => _started.Task;

        public override ValueTask<InterceptionResult<DbDataReader>> ReaderExecutingAsync(
            DbCommand command,
            CommandEventData eventData,
            InterceptionResult<DbDataReader> result,
            CancellationToken cancellationToken = default)
        {
            if (command.CommandText.Contains(sqlCommand))
            {
                command.CommandText = $"WAITFOR DELAY '00:00:20'; {command.CommandText}";
                // The command is only sent after this method, so give it time to arrive.
                _ = Task.Delay(500, CancellationToken.None).ContinueWith(_ => _started.TrySetResult(), TaskScheduler.Default);
            }

            return ValueTask.FromResult(result);
        }
    }

    /// <summary>Only lists employees, and does so by running <paramref name="work"/>.</summary>
    private sealed class ListService(Func<CancellationToken, Task> work) : IEmployeeService
    {
        private readonly TaskCompletionSource _started = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public Task Started => _started.Task;

        public async Task<PagedResult<EmployeeResponse>> ListAsync(
            EmployeeListQuery query, CancellationToken cancellationToken)
        {
            _started.TrySetResult();
            await work(cancellationToken);
            throw new NotSupportedException();
        }

        public Task<EmployeeResponse> GetByIdAsync(Guid id, CancellationToken cancellationToken) =>
            throw new NotSupportedException();

        public Task<EmployeeResponse> CreateAsync(CreateEmployeeRequest request, CancellationToken cancellationToken) =>
            throw new NotSupportedException();

        public Task<EmployeeResponse> UpdateAsync(
            Guid id, UpdateEmployeeRequest request, CancellationToken cancellationToken) =>
            throw new NotSupportedException();

        public Task DeleteAsync(Guid id, CancellationToken cancellationToken) => throw new NotSupportedException();
    }
}
