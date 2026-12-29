using System.Globalization;
using EmployeePayroll.Domain.Employees;
using EmployeePayroll.Domain.Payroll;

namespace EmployeePayroll.Application.Payroll;

public record PayslipResponse(
    Guid EmployeeId,
    string EmployeeName,
    string Month,
    decimal BaseSalary,
    IReadOnlyList<PayslipItemResponse> Allowances,
    decimal TotalAllowances,
    decimal GrossSalary,
    decimal IncomeTax,
    decimal SocialInsurance,
    IReadOnlyList<PayslipItemResponse> OtherDeductions,
    decimal TotalOtherDeductions,
    decimal NetSalary)
{
    public static PayslipResponse FromPayslip(Employee employee, DateOnly month, Payslip payslip) => new(
        employee.Id,
        employee.FullName,
        month.ToString(PayslipQuery.MonthFormat, CultureInfo.InvariantCulture),
        payslip.BaseSalary,
        ToResponses(payslip.Allowances),
        payslip.TotalAllowances,
        payslip.GrossSalary,
        payslip.IncomeTax,
        payslip.SocialInsurance,
        ToResponses(payslip.OtherDeductions),
        payslip.TotalOtherDeductions,
        payslip.NetSalary);

    private static List<PayslipItemResponse> ToResponses(IReadOnlyList<PayrollItem> items) =>
        items.Select(item => new PayslipItemResponse(item.Name, item.Amount)).ToList();
}

public record PayslipItemResponse(string Name, decimal Amount);
