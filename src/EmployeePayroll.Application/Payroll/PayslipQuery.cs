using System.Globalization;

namespace EmployeePayroll.Application.Payroll;

public record PayslipQuery
{
    public const string MonthFormat = "yyyy-MM";

    /// <summary>Required. The payslip month as yyyy-MM, such as 2026-03. Cannot be in the future.</summary>
    public string? Month { get; init; }

    /// <summary>Reads <see cref="Month"/> as the first day of that month.</summary>
    public bool TryGetMonth(out DateOnly month) =>
        DateOnly.TryParseExact(Month, MonthFormat, CultureInfo.InvariantCulture, DateTimeStyles.None, out month);
}
