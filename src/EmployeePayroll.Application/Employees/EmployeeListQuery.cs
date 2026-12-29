using EmployeePayroll.Domain.Employees;

namespace EmployeePayroll.Application.Employees;

public record EmployeeListQuery
{
    public const int DefaultPageSize = 10;
    public const int MaxPageSize = 100;

    // Keeps the number of skipped rows within the range of an int.
    public const int MaxPage = int.MaxValue / MaxPageSize;

    /// <summary>Matches any part of the employee's full name.</summary>
    public string? Search { get; init; }

    /// <summary>Matches the whole department name.</summary>
    public string? Department { get; init; }

    /// <summary>Only employees with this status.</summary>
    public EmployeeStatus? Status { get; init; }

    /// <summary>Page number, starting at 1.</summary>
    public int Page { get; init; } = 1;

    /// <summary>Employees per page, from 1 to 100.</summary>
    public int PageSize { get; init; } = DefaultPageSize;
}
