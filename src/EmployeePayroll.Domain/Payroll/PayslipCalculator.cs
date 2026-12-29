using EmployeePayroll.Domain.Employees;

namespace EmployeePayroll.Domain.Payroll;

public static class PayslipCalculator
{
    public const int MoneyDecimalPlaces = Employee.SalaryDecimalPlaces;

    public static Payslip Calculate(
        decimal baseSalary,
        IReadOnlyList<PayrollItem> allowances,
        IReadOnlyList<PayrollItem> otherDeductions,
        PayrollPolicy policy)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(baseSalary);

        var grossSalary = baseSalary + allowances.Sum(item => item.Amount);

        // Tax and insurance are the only amounts that can gain extra decimals. Each is rounded once,
        // and the net salary uses the rounded values, so the figures on the payslip always add up.
        return new Payslip(
            baseSalary,
            allowances,
            RoundMoney(CalculateIncomeTax(grossSalary, policy.TaxBrackets)),
            RoundMoney(CalculateSocialInsurance(baseSalary, policy)),
            otherDeductions);
    }

    /// <summary>Rounds to two decimal places, with midpoints away from zero: 0.125 becomes 0.13.</summary>
    public static decimal RoundMoney(decimal amount) =>
        decimal.Round(amount, MoneyDecimalPlaces, MidpointRounding.AwayFromZero);

    private static decimal CalculateIncomeTax(decimal grossSalary, IReadOnlyList<TaxBracket> brackets)
    {
        var tax = 0m;
        var bracketStart = 0m;

        foreach (var bracket in brackets)
        {
            var bracketEnd = Math.Min(grossSalary, bracket.UpTo ?? grossSalary);
            if (bracketEnd <= bracketStart)
            {
                break;
            }

            tax += (bracketEnd - bracketStart) * bracket.Rate;
            bracketStart = bracketEnd;
        }

        return tax;
    }

    private static decimal CalculateSocialInsurance(decimal baseSalary, PayrollPolicy policy) =>
        Math.Min(baseSalary, policy.MaxInsurableSalary ?? baseSalary) * policy.SocialInsuranceRate;
}
