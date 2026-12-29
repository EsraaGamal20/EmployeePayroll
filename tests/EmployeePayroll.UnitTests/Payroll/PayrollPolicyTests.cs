using System.Globalization;
using EmployeePayroll.Domain.Payroll;

namespace EmployeePayroll.UnitTests.Payroll;

public class PayrollPolicyTests
{
    private static readonly TaxBracket[] ValidBrackets = [new(1000m, 0m), new(3000m, 0.10m), new(null, 0.20m)];

    [Fact]
    public void ValidValues_AreKept()
    {
        var policy = new PayrollPolicy(ValidBrackets, 0.10m, 20000m);

        Assert.Equal(ValidBrackets, policy.TaxBrackets);
        Assert.Equal(0.10m, policy.SocialInsuranceRate);
        Assert.Equal(20000m, policy.MaxInsurableSalary);
    }

    public static TheoryData<TaxBracket[], string> InvalidBrackets => new()
    {
        { [], "At least one tax bracket" },
        { [new(0m, 0m), new(null, 0.10m)], "Tax bracket 1 ends at 0" },
        { [new(-1m, 0m), new(null, 0.10m)], "Tax bracket 1 ends at -1" },
        { [new(3000m, 0m), new(1000m, 0.10m), new(null, 0.20m)], "Tax bracket 2 ends at 1000, but it starts at 3000" },
        { [new(1000m, 0m), new(1000m, 0.10m), new(null, 0.20m)], "Tax bracket 2 ends at 1000, but it starts at 1000" },
        { [new(null, 0m), new(null, 0.10m)], "Tax bracket 1 needs an upper limit" },
        { [new(1000m, 0m), new(3000m, 0.10m)], "Tax bracket 2 is the last one" },
        { [new(1000m, -0.01m), new(null, 0.10m)], "Tax bracket 1: the rate must be a fraction" },
        { [new(1000m, 0m), new(null, 10m)], "Tax bracket 2: the rate must be a fraction" }
    };

    [Theory]
    [MemberData(nameof(InvalidBrackets))]
    public void InvalidBrackets_AreRejectedWithTheReason(TaxBracket[] brackets, string expectedMessage)
    {
        var exception = Assert.Throws<ArgumentException>(() => new PayrollPolicy(brackets, 0.10m, null));

        Assert.Contains(expectedMessage, exception.Message);
    }

    [Theory]
    [InlineData("-0.01")]
    [InlineData("1.01")]
    public void InvalidInsuranceRate_IsRejected(string rate)
    {
        Assert.Throws<ArgumentException>(
            () => new PayrollPolicy(ValidBrackets, decimal.Parse(rate, CultureInfo.InvariantCulture), null));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void InvalidInsuranceCap_IsRejected(int cap)
    {
        Assert.Throws<ArgumentException>(() => new PayrollPolicy(ValidBrackets, 0.10m, cap));
    }

    [Theory]
    [InlineData("", "100")]
    [InlineData(" ", "100")]
    [InlineData("Housing", "-0.01")]
    [InlineData("Housing", "100.001")]
    public void InvalidItem_IsRejected(string name, string amount)
    {
        Assert.Throws<ArgumentException>(() => new PayrollItem(name, decimal.Parse(amount, CultureInfo.InvariantCulture)));
    }

    [Fact]
    public void ZeroItem_IsAccepted()
    {
        Assert.Equal(0m, new PayrollItem("Housing", 0m).Amount);
    }
}
