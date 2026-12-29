using System.Globalization;
using EmployeePayroll.Domain.Payroll;

namespace EmployeePayroll.UnitTests.Payroll;

public class PayslipCalculatorTests
{
    private static readonly PayrollPolicy Policy = CreatePolicy(
        new TaxBracket(1000m, 0m),
        new TaxBracket(3000m, 0.10m),
        new TaxBracket(10000m, 0.20m),
        new TaxBracket(null, 0.30m));

    // The tax at each limit is 0, 200 and 1600. Beyond it, only the extra income gets the next rate.
    [Theory]
    [InlineData("500", "0")]
    [InlineData("999.99", "0")]
    [InlineData("1000", "0")]
    [InlineData("1000.01", "0")]
    [InlineData("1001", "0.10")]
    [InlineData("2000", "100")]
    [InlineData("2999", "199.90")]
    [InlineData("2999.99", "200")]
    [InlineData("3000", "200")]
    [InlineData("3000.01", "200")]
    [InlineData("3001", "200.20")]
    [InlineData("9999", "1599.80")]
    [InlineData("9999.99", "1600")]
    [InlineData("10000", "1600")]
    [InlineData("10000.01", "1600")]
    [InlineData("10001", "1600.30")]
    [InlineData("20000", "4600")]
    public void IncomeTax_AppliesEachRateOnlyToItsOwnBracket(string gross, string expectedTax)
    {
        var payslip = Calculate(decimal.Parse(gross, CultureInfo.InvariantCulture), Policy);

        Assert.Equal(decimal.Parse(expectedTax, CultureInfo.InvariantCulture), payslip.IncomeTax);
    }

    // At normal rates, rounding hides a difference of 0.01. Rates of 100% and 0% make it visible.
    [Theory]
    [InlineData("999.99", "999.99")]
    [InlineData("1000", "1000")]
    [InlineData("1000.01", "1000")]
    [InlineData("2999.99", "1000")]
    [InlineData("3000", "1000")]
    [InlineData("3000.01", "1000.01")]
    public void IncomeTax_ChangesRateExactlyAtTheLimit(string gross, string expectedTax)
    {
        var policy = CreatePolicy(new TaxBracket(1000m, 1m), new TaxBracket(3000m, 0m), new TaxBracket(null, 1m));

        var payslip = Calculate(decimal.Parse(gross, CultureInfo.InvariantCulture), policy);

        Assert.Equal(decimal.Parse(expectedTax, CultureInfo.InvariantCulture), payslip.IncomeTax);
    }

    [Fact]
    public void IncomeTax_WithOneBracket_TaxesTheWholeIncome()
    {
        var payslip = Calculate(5000m, CreatePolicy(new TaxBracket(null, 0.15m)));

        Assert.Equal(750m, payslip.IncomeTax);
    }

    [Fact]
    public void IncomeTax_IncludesAllowances()
    {
        var payslip = PayslipCalculator.Calculate(3000m, [new PayrollItem("Housing", 1000m)], [], Policy);

        Assert.Equal(4000m, payslip.GrossSalary);
        Assert.Equal(400m, payslip.IncomeTax);
    }

    [Theory]
    [InlineData(null, "50000", "5000")]
    [InlineData("20000", "19999.90", "1999.99")]
    [InlineData("20000", "20000", "2000")]
    [InlineData("20000", "20000.10", "2000")]
    [InlineData("20000", "50000", "2000")]
    public void SocialInsurance_AppliesToBaseSalaryUpToTheCap(string? cap, string baseSalary, string expected)
    {
        var policy = new PayrollPolicy(
            [new TaxBracket(null, 0m)], 0.10m, cap is null ? null : decimal.Parse(cap, CultureInfo.InvariantCulture));

        var payslip = PayslipCalculator.Calculate(
            decimal.Parse(baseSalary, CultureInfo.InvariantCulture), [new PayrollItem("Housing", 5000m)], [], policy);

        Assert.Equal(decimal.Parse(expected, CultureInfo.InvariantCulture), payslip.SocialInsurance);
    }

    [Fact]
    public void NetSalary_SubtractsTaxInsuranceAndOtherDeductions()
    {
        var policy = new PayrollPolicy(Policy.TaxBrackets, 0.10m, null);

        var payslip = PayslipCalculator.Calculate(
            10000m,
            [new PayrollItem("Transport", 500m), new PayrollItem("Housing", 1500m)],
            [new PayrollItem("Health plan", 200m), new PayrollItem("Loan", 300.50m)],
            policy);

        Assert.Equal(2000m, payslip.TotalAllowances);
        Assert.Equal(12000m, payslip.GrossSalary);
        Assert.Equal(2200m, payslip.IncomeTax);
        Assert.Equal(1000m, payslip.SocialInsurance);
        Assert.Equal(500.50m, payslip.TotalOtherDeductions);
        Assert.Equal(8299.50m, payslip.NetSalary);
    }

    [Fact]
    public void NoAllowancesOrDeductions_LeavesGrossEqualToBaseSalary()
    {
        var payslip = Calculate(2000m, Policy);

        Assert.Equal(0m, payslip.TotalAllowances);
        Assert.Equal(2000m, payslip.GrossSalary);
        Assert.Equal(0m, payslip.TotalOtherDeductions);
        Assert.Equal(1900m, payslip.NetSalary);
    }

    [Fact]
    public void NetSalary_IsNegativeWhenDeductionsExceedGross()
    {
        var payslip = PayslipCalculator.Calculate(100m, [], [new PayrollItem("Loan", 150m)], Policy);

        Assert.Equal(-50m, payslip.NetSalary);
    }

    [Theory]
    [InlineData("0.124", "0.12")]
    [InlineData("0.125", "0.13")]
    [InlineData("0.135", "0.14")]
    [InlineData("-0.125", "-0.13")]
    public void RoundMoney_RoundsMidpointsAwayFromZero(string amount, string expected)
    {
        Assert.Equal(
            decimal.Parse(expected, CultureInfo.InvariantCulture),
            PayslipCalculator.RoundMoney(decimal.Parse(amount, CultureInfo.InvariantCulture)));
    }

    [Fact]
    public void TaxAndInsurance_AreRoundedAwayFromZero()
    {
        // 10% of 1.25 is 0.125. Banker's rounding would give 0.12.
        var policy = new PayrollPolicy([new TaxBracket(null, 0.10m)], 0.10m, null);

        var payslip = Calculate(1.25m, policy);

        Assert.Equal(0.13m, payslip.IncomeTax);
        Assert.Equal(0.13m, payslip.SocialInsurance);
        Assert.Equal(0.99m, payslip.NetSalary);
    }

    [Fact]
    public void IncomeTax_IsRoundedOnceAndNotPerBracket()
    {
        // Each bracket contributes 0.005. Rounding each one would give 0.02.
        var policy = CreatePolicy(new TaxBracket(1m, 0.005m), new TaxBracket(null, 0.005m));

        Assert.Equal(0.01m, Calculate(2m, policy).IncomeTax);
    }

    [Theory]
    [InlineData("0.01")]
    [InlineData("1234.56")]
    [InlineData("7777.77")]
    [InlineData("99999.99")]
    [InlineData("9999999999999999.99")]
    public void Totals_ReconcileToTheCent(string baseSalary)
    {
        var policy = new PayrollPolicy(
            [new TaxBracket(1000m, 0.0333m), new TaxBracket(null, 0.1777m)], 0.0725m, 15000m);

        var payslip = PayslipCalculator.Calculate(
            decimal.Parse(baseSalary, CultureInfo.InvariantCulture),
            [new PayrollItem("Housing", 0.33m)],
            [new PayrollItem("Loan", 0.07m)],
            policy);

        Assert.Equal(
            payslip.BaseSalary + payslip.TotalAllowances,
            payslip.NetSalary + payslip.IncomeTax + payslip.SocialInsurance + payslip.TotalOtherDeductions);
        Assert.All(
            [payslip.IncomeTax, payslip.SocialInsurance, payslip.NetSalary],
            amount => Assert.Equal(decimal.Round(amount, 2), amount));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(-1)]
    public void Calculate_WithoutPositiveBaseSalary_Throws(int baseSalary)
    {
        Assert.Throws<ArgumentOutOfRangeException>(() => Calculate(baseSalary, Policy));
    }

    private static Payslip Calculate(decimal baseSalary, PayrollPolicy policy) =>
        PayslipCalculator.Calculate(baseSalary, [], [], policy);

    private static PayrollPolicy CreatePolicy(params TaxBracket[] brackets) => new(brackets, 0m, null);
}
