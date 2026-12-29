namespace EmployeePayroll.Domain.Payroll;

/// <summary>
/// A named fixed monthly amount, such as an allowance or a deduction.
/// </summary>
public record PayrollItem
{
    public PayrollItem(string name, decimal amount)
    {
        if (string.IsNullOrWhiteSpace(name))
        {
            throw new ArgumentException("An allowance or deduction must have a name.");
        }

        if (amount < 0)
        {
            throw new ArgumentException($"The amount of '{name}' cannot be negative.");
        }

        if (PayslipCalculator.RoundMoney(amount) != amount)
        {
            throw new ArgumentException(
                $"The amount of '{name}' must have at most {PayslipCalculator.MoneyDecimalPlaces} decimal places.");
        }

        Name = name.Trim();
        Amount = amount;
    }

    public string Name { get; }
    public decimal Amount { get; }
}
