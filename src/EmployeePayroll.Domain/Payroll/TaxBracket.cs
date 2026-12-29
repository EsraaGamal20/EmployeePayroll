namespace EmployeePayroll.Domain.Payroll;

/// <summary>
/// One step of progressive tax. It starts where the previous bracket ends, or at zero if it is the first.
/// </summary>
/// <param name="UpTo">The highest income in the bracket, inclusive. Null means no limit.</param>
/// <param name="Rate">A fraction, such as 0.10 for 10%.</param>
public record TaxBracket(decimal? UpTo, decimal Rate);
