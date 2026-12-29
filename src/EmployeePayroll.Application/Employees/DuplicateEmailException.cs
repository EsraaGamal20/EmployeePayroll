using EmployeePayroll.Application.Common;

namespace EmployeePayroll.Application.Employees;

public class DuplicateEmailException(Exception? innerException = null)
    : ConflictException("An employee with this email already exists.", innerException);
