namespace EmployeePayroll.Application.Employees.Validation;

public class UpdateEmployeeRequestValidator(TimeProvider timeProvider)
    : EmployeeDetailsValidator<UpdateEmployeeRequest>(timeProvider);
