namespace EmployeePayroll.Application.Employees.Validation;

public class CreateEmployeeRequestValidator(TimeProvider timeProvider)
    : EmployeeDetailsValidator<CreateEmployeeRequest>(timeProvider);
