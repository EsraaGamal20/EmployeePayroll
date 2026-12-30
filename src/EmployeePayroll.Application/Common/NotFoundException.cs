namespace EmployeePayroll.Application.Common;

public class NotFoundException(string message, Exception? innerException = null)
    : Exception(message, innerException);
