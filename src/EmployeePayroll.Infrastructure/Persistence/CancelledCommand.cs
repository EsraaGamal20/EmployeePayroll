using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace EmployeePayroll.Infrastructure.Persistence;

public static class CancelledCommand
{
    // SqlClient adds this to every command it cancelled. If the text is ever translated or changed, cancellations
    // are logged as errors again, which is safer than the opposite.
    private const string CancelledMessage = "Operation cancelled by user.";

    // What SqlClient's own entries for a cancelled command have. Errors from SQL Server have a number, and lost
    // connections a higher class.
    private const int NoErrorNumber = 0;
    private const byte CommandErrorClass = 11;

    /// <summary>
    /// True if SqlClient says that a command was cancelled, and reports nothing else. It does so with a
    /// <see cref="SqlException"/> if SQL Server was already running the command. That exception also contains
    /// "A severe error occurred on the current command", which proves nothing by itself.
    /// </summary>
    public static bool IsReportedBy(Exception exception)
    {
        // EF Core wraps errors that happen while saving.
        var databaseException = exception is DbUpdateException ? exception.InnerException : exception;
        if (databaseException is not SqlException sqlException)
        {
            return false;
        }

        var errors = sqlException.Errors.Cast<SqlError>().ToList();
        return errors.Exists(error => error.Message == CancelledMessage)
            && errors.TrueForAll(error => error.Number == NoErrorNumber && error.Class == CommandErrorClass);
    }
}
