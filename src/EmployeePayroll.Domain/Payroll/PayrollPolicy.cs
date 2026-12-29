namespace EmployeePayroll.Domain.Payroll;

/// <summary>
/// The tax and social insurance rules. An instance is always complete and consistent.
/// </summary>
public class PayrollPolicy
{
    public PayrollPolicy(
        IReadOnlyList<TaxBracket> taxBrackets,
        decimal socialInsuranceRate,
        decimal? maxInsurableSalary)
    {
        RequireValidBrackets(taxBrackets);
        RequireRate(socialInsuranceRate, "The social insurance rate");

        if (maxInsurableSalary <= 0)
        {
            throw new ArgumentException("The maximum insurable salary must be greater than zero. Leave it out for no cap.");
        }

        TaxBrackets = [.. taxBrackets];
        SocialInsuranceRate = socialInsuranceRate;
        MaxInsurableSalary = maxInsurableSalary;
    }

    public IReadOnlyList<TaxBracket> TaxBrackets { get; }
    public decimal SocialInsuranceRate { get; }

    /// <summary>The highest base salary that insurance is charged on. Null means no cap.</summary>
    public decimal? MaxInsurableSalary { get; }

    private static void RequireValidBrackets(IReadOnlyList<TaxBracket> brackets)
    {
        if (brackets.Count == 0)
        {
            throw new ArgumentException("At least one tax bracket is required.");
        }

        var previousLimit = 0m;
        for (var i = 0; i < brackets.Count; i++)
        {
            var bracket = brackets[i];
            var name = $"Tax bracket {i + 1}";
            RequireRate(bracket.Rate, $"{name}: the rate");

            var isLast = i == brackets.Count - 1;
            if (isLast)
            {
                if (bracket.UpTo is not null)
                {
                    throw new ArgumentException($"{name} is the last one, so it must not have an upper limit.");
                }
            }
            else if (bracket.UpTo is not { } limit)
            {
                throw new ArgumentException($"{name} needs an upper limit. Only the last bracket can be unlimited.");
            }
            else if (limit <= previousLimit)
            {
                throw new ArgumentException(
                    $"{name} ends at {limit}, but it starts at {previousLimit}. Limits must increase from zero.");
            }
            else
            {
                previousLimit = limit;
            }
        }
    }

    private static void RequireRate(decimal rate, string description)
    {
        if (rate is < 0 or > 1)
        {
            throw new ArgumentException($"{description} must be a fraction from 0 to 1, such as 0.10 for 10%, not {rate}.");
        }
    }
}
