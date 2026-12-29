namespace EmployeePayroll.Domain.Payroll;

public record Payslip(
    decimal BaseSalary,
    IReadOnlyList<PayrollItem> Allowances,
    decimal IncomeTax,
    decimal SocialInsurance,
    IReadOnlyList<PayrollItem> OtherDeductions)
{
    public decimal TotalAllowances => Allowances.Sum(item => item.Amount);
    public decimal GrossSalary => BaseSalary + TotalAllowances;
    public decimal TotalOtherDeductions => OtherDeductions.Sum(item => item.Amount);

    /// <summary>Negative if the deductions are larger than the gross salary.</summary>
    public decimal NetSalary => GrossSalary - IncomeTax - SocialInsurance - TotalOtherDeductions;
}
