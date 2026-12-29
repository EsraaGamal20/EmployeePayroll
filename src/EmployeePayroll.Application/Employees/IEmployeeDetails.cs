using EmployeePayroll.Domain.Employees;

namespace EmployeePayroll.Application.Employees;

/// <summary>
/// Fields shared by the create and update requests, so both use the same validation rules.
/// Values are nullable so that a missing field is reported instead of becoming a default value.
/// </summary>
public interface IEmployeeDetails
{
    string? FullName { get; }
    string? Email { get; }
    string? JobTitle { get; }
    string? Department { get; }
    DateOnly? HireDate { get; }
    decimal? BaseMonthlySalary { get; }
    EmployeeStatus? Status { get; }
}
