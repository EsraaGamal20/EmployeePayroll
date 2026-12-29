using EmployeePayroll.Domain.Employees;

namespace EmployeePayroll.Application.Employees;

public record EmployeeResponse(
    Guid Id,
    string FullName,
    string Email,
    string JobTitle,
    string Department,
    DateOnly HireDate,
    decimal BaseMonthlySalary,
    EmployeeStatus Status)
{
    public static EmployeeResponse FromEmployee(Employee employee) => new(
        employee.Id,
        employee.FullName,
        employee.Email,
        employee.JobTitle,
        employee.Department,
        employee.HireDate,
        employee.BaseMonthlySalary,
        employee.Status);
}
