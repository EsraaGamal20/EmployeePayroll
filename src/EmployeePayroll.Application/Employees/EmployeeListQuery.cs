using EmployeePayroll.Domain.Employees;

namespace EmployeePayroll.Application.Employees;

public record EmployeeListQuery
{
    public const int DefaultPageSize = 10;
    public const int MaxPageSize = 100;

    /// <summary>Matches any part of the employee's full name.</summary>
    public string? Search { get; init; }

    public string? Department { get; init; }
    public EmployeeStatus? Status { get; init; }
    public int Page { get; init; } = 1;
    public int PageSize { get; init; } = DefaultPageSize;
}
