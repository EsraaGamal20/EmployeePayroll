namespace EmployeePayroll.Application.Payroll;

public interface IPayslipService
{
    Task<PayslipResponse> GetPayslipAsync(Guid employeeId, PayslipQuery query, CancellationToken cancellationToken);
}
