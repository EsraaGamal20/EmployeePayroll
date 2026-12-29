using EmployeePayroll.Domain.Employees;

namespace EmployeePayroll.Application.Employees;

public record UpdateEmployeeRequest : IEmployeeDetails
{
    public string? FullName { get; init; }
    public string? Email { get; init; }
    public string? JobTitle { get; init; }
    public string? Department { get; init; }
    public DateOnly? HireDate { get; init; }
    public decimal? BaseMonthlySalary { get; init; }
    public EmployeeStatus? Status { get; init; }
}
