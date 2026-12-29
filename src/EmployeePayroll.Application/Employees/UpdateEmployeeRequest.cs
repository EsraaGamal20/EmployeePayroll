using EmployeePayroll.Domain.Employees;

namespace EmployeePayroll.Application.Employees;

public record UpdateEmployeeRequest : IEmployeeDetails
{
    /// <summary>Required. At most 100 characters.</summary>
    public string? FullName { get; init; }

    /// <summary>Required and unique, ignoring case. At most 254 characters.</summary>
    public string? Email { get; init; }

    /// <summary>Required. At most 100 characters.</summary>
    public string? JobTitle { get; init; }

    /// <summary>Required. At most 100 characters.</summary>
    public string? Department { get; init; }

    /// <summary>Required. Cannot be in the future.</summary>
    public DateOnly? HireDate { get; init; }

    /// <summary>Required. Greater than zero, with at most two decimal places.</summary>
    public decimal? BaseMonthlySalary { get; init; }

    /// <summary>Required.</summary>
    public EmployeeStatus? Status { get; init; }
}
