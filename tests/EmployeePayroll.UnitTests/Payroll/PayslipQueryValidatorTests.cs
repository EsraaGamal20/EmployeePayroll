using EmployeePayroll.Application.Payroll;
using EmployeePayroll.UnitTests.TestDoubles;

namespace EmployeePayroll.UnitTests.Payroll;

public class PayslipQueryValidatorTests
{
    private static readonly DateTimeOffset Now = new(2026, 3, 15, 10, 0, 0, TimeSpan.Zero);

    [Theory]
    [InlineData("2026-03")]
    [InlineData("2026-02")]
    [InlineData("2020-12")]
    public void CurrentAndPastMonths_AreValid(string month)
    {
        Assert.Empty(Validate(month, Now));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData(" ")]
    [InlineData("2026-13")]
    [InlineData("2026-00")]
    [InlineData("2026-3")]
    [InlineData("03-2026")]
    [InlineData("2026-03-01")]
    [InlineData(" 2026-03")]
    [InlineData("March")]
    public void MissingOrMalformedMonth_IsRejectedOnce(string? month)
    {
        Assert.Single(Validate(month, Now));
    }

    [Theory]
    [InlineData("2026-04")]
    [InlineData("2027-01")]
    [InlineData("9999-12")]
    public void FutureMonth_IsRejected(string month)
    {
        Assert.Equal("'Month' cannot be in the future.", Assert.Single(Validate(month, Now)));
    }

    [Fact]
    public void Month_StartsAtMidnightLocalTime()
    {
        var offset = TimeSpan.FromHours(2);

        // The second time is still 31 March in UTC.
        Assert.Single(Validate("2026-04", new DateTimeOffset(2026, 3, 31, 23, 59, 59, offset)));
        Assert.Empty(Validate("2026-04", new DateTimeOffset(2026, 4, 1, 0, 0, 0, offset)));
    }

    private static List<string> Validate(string? month, DateTimeOffset now) =>
        new PayslipQueryValidator(new FixedTimeProvider(now))
            .Validate(new PayslipQuery { Month = month })
            .Errors.Select(error => error.ErrorMessage).ToList();
}
