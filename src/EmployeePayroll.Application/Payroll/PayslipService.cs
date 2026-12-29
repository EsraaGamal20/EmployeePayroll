using EmployeePayroll.Application.Common;
using EmployeePayroll.Application.Employees;
using EmployeePayroll.Domain.Employees;
using EmployeePayroll.Domain.Payroll;
using FluentValidation;

namespace EmployeePayroll.Application.Payroll;

public class PayslipService(
    IEmployeeRepository repository,
    IValidator<PayslipQuery> queryValidator,
    PayrollSettings settings) : IPayslipService
{
    public async Task<PayslipResponse> GetPayslipAsync(
        Guid employeeId,
        PayslipQuery query,
        CancellationToken cancellationToken)
    {
        await queryValidator.ValidateAndThrowAsync(query, cancellationToken);
        query.TryGetMonth(out var month);

        var employee = await repository.GetByIdAsync(employeeId, cancellationToken)
            ?? throw new NotFoundException($"Employee '{employeeId}' was not found.");
        EnsureCanBePaid(employee, month);

        var payslip = PayslipCalculator.Calculate(
            employee.BaseMonthlySalary, settings.Allowances, settings.OtherDeductions, settings.Policy);

        if (payslip.NetSalary < 0)
        {
            throw new PayslipUnavailableException(
                "A payslip cannot be issued because the deductions are larger than the gross salary.");
        }

        return PayslipResponse.FromPayslip(employee, month, payslip);
    }

    private static void EnsureCanBePaid(Employee employee, DateOnly month)
    {
        // The date an employee became inactive is not stored, so this applies to past months too.
        if (employee.Status != EmployeeStatus.Active)
        {
            throw new PayslipUnavailableException("A payslip cannot be issued for an inactive employee.");
        }

        var hireMonth = new DateOnly(employee.HireDate.Year, employee.HireDate.Month, 1);
        if (month < hireMonth)
        {
            throw new PayslipUnavailableException("A payslip cannot be issued for a month before the employee was hired.");
        }
    }
}
