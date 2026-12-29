using EmployeePayroll.Domain.Payroll;

namespace EmployeePayroll.Application.Payroll;

/// <summary>The payroll rules, and the fixed amounts that apply to every employee.</summary>
public record PayrollSettings(
    PayrollPolicy Policy,
    IReadOnlyList<PayrollItem> Allowances,
    IReadOnlyList<PayrollItem> OtherDeductions);
