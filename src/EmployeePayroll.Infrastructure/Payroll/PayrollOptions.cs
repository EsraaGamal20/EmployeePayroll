namespace EmployeePayroll.Infrastructure.Payroll;

/// <summary>
/// The shape of the "Payroll" configuration section.
/// Values are nullable so that a missing one is reported instead of becoming zero.
/// </summary>
internal class PayrollOptions
{
    public List<TaxBracketOptions?> TaxBrackets { get; init; } = [];
    public SocialInsuranceOptions? SocialInsurance { get; init; }
    public List<PayrollItemOptions?> Allowances { get; init; } = [];
    public List<PayrollItemOptions?> OtherDeductions { get; init; } = [];
}

internal class TaxBracketOptions
{
    public decimal? UpTo { get; init; }
    public decimal? Rate { get; init; }
}

internal class SocialInsuranceOptions
{
    public decimal? Rate { get; init; }
    public decimal? MaxInsurableSalary { get; init; }
}

internal class PayrollItemOptions
{
    public string? Name { get; init; }
    public decimal? Amount { get; init; }
}
