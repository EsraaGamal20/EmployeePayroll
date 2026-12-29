using EmployeePayroll.Application.Common;

namespace EmployeePayroll.Application.Payroll;

public class PayslipUnavailableException(string message) : ConflictException(message);
