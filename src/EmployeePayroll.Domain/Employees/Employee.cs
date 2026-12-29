using System.Diagnostics.CodeAnalysis;
using System.Runtime.CompilerServices;

namespace EmployeePayroll.Domain.Employees;

public class Employee
{
    public const int FullNameMaxLength = 100;
    public const int EmailMaxLength = 254;
    public const int JobTitleMaxLength = 100;
    public const int DepartmentMaxLength = 100;
    public const int SalaryPrecision = 18;
    public const int SalaryDecimalPlaces = 2;

    public Employee(
        string fullName,
        string email,
        string jobTitle,
        string department,
        DateOnly hireDate,
        decimal baseMonthlySalary,
        EmployeeStatus status)
    {
        Id = Guid.CreateVersion7();
        Update(fullName, email, jobTitle, department, hireDate, baseMonthlySalary, status);
    }

    public Guid Id { get; private set; }
    public string FullName { get; private set; }
    public string Email { get; private set; }
    public string JobTitle { get; private set; }
    public string Department { get; private set; }
    public DateOnly HireDate { get; private set; }
    public decimal BaseMonthlySalary { get; private set; }
    public EmployeeStatus Status { get; private set; }

    [MemberNotNull(nameof(FullName), nameof(Email), nameof(JobTitle), nameof(Department))]
    public void Update(
        string fullName,
        string email,
        string jobTitle,
        string department,
        DateOnly hireDate,
        decimal baseMonthlySalary,
        EmployeeStatus status)
    {
        // Check everything before assigning, so a rejected update leaves the employee unchanged.
        var validFullName = RequireText(fullName, FullNameMaxLength);
        var validEmail = NormalizeEmail(RequireText(email, EmailMaxLength));
        var validJobTitle = RequireText(jobTitle, JobTitleMaxLength);
        var validDepartment = RequireText(department, DepartmentMaxLength);
        RequireValidSalary(baseMonthlySalary);
        RequireDefined(status);

        FullName = validFullName;
        Email = validEmail;
        JobTitle = validJobTitle;
        Department = validDepartment;
        HireDate = hireDate;
        BaseMonthlySalary = baseMonthlySalary;
        Status = status;
    }

    /// <summary>
    /// The single definition of how emails are stored and compared.
    /// </summary>
    public static string NormalizeEmail(string email) => email.Trim().ToLowerInvariant();

    private static string RequireText(
        string value,
        int maxLength,
        [CallerArgumentExpression(nameof(value))] string? parameterName = null)
    {
        ArgumentException.ThrowIfNullOrWhiteSpace(value, parameterName);

        var trimmed = value.Trim();
        if (trimmed.Length > maxLength)
        {
            throw new ArgumentException($"Must be {maxLength} characters or fewer.", parameterName);
        }

        return trimmed;
    }

    private static void RequireValidSalary(decimal baseMonthlySalary)
    {
        ArgumentOutOfRangeException.ThrowIfNegativeOrZero(baseMonthlySalary);

        // Compares by value, so trailing zeros such as 1000.500 are accepted.
        if (decimal.Round(baseMonthlySalary, SalaryDecimalPlaces) != baseMonthlySalary)
        {
            throw new ArgumentException(
                $"Must have at most {SalaryDecimalPlaces} decimal places.", nameof(baseMonthlySalary));
        }
    }

    private static void RequireDefined(EmployeeStatus status)
    {
        if (!Enum.IsDefined(status))
        {
            throw new ArgumentOutOfRangeException(nameof(status), status, "Unknown employee status.");
        }
    }
}
