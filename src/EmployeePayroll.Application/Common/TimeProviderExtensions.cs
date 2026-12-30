namespace EmployeePayroll.Application.Common;

internal static class TimeProviderExtensions
{
    /// <summary>Today's date in the server's time zone.</summary>
    public static DateOnly GetLocalToday(this TimeProvider timeProvider) =>
        DateOnly.FromDateTime(timeProvider.GetLocalNow().DateTime);
}
