namespace EmployeePayroll.UnitTests.TestDoubles;

public class FixedTimeProvider(DateTimeOffset now) : TimeProvider
{
    public override TimeZoneInfo LocalTimeZone { get; } =
        TimeZoneInfo.CreateCustomTimeZone("Test", now.Offset, "Test", "Test");

    public override DateTimeOffset GetUtcNow() => now.ToUniversalTime();
}
