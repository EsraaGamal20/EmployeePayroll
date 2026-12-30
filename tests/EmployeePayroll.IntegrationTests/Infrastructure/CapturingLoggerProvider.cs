using System.Collections.Concurrent;
using Microsoft.Extensions.Logging;

namespace EmployeePayroll.IntegrationTests.Infrastructure;

/// <summary>Keeps everything the API logs, so that a test can check it.</summary>
public sealed class CapturingLoggerProvider : ILoggerProvider, ILogger
{
    /// <summary>Each message, followed by the details of its exception if there is one.</summary>
    public ConcurrentQueue<string> Messages { get; } = [];

    public ConcurrentQueue<Exception> Exceptions { get; } = [];

    /// <summary>Only the messages logged as Error or Critical.</summary>
    public ConcurrentQueue<string> Errors { get; } = [];

    public ILogger CreateLogger(string categoryName) => this;

    public IDisposable? BeginScope<TState>(TState state)
        where TState : notnull => null;

    public bool IsEnabled(LogLevel logLevel) => true;

    public void Log<TState>(
        LogLevel logLevel,
        EventId eventId,
        TState state,
        Exception? exception,
        Func<TState, Exception?, string> formatter)
    {
        var message = $"{formatter(state, exception)} {exception}";
        if (logLevel >= LogLevel.Error)
        {
            Errors.Enqueue(message);
        }

        Messages.Enqueue(message);
        if (exception is not null)
        {
            Exceptions.Enqueue(exception);
        }
    }

    public void Dispose()
    {
    }
}
