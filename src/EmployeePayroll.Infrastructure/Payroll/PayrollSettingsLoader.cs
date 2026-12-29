using EmployeePayroll.Application.Payroll;
using EmployeePayroll.Domain.Payroll;
using Microsoft.Extensions.Configuration;

namespace EmployeePayroll.Infrastructure.Payroll;

public static class PayrollSettingsLoader
{
    private const string SectionName = "Payroll";

    /// <exception cref="InvalidOperationException">The section is missing or invalid.</exception>
    public static PayrollSettings Load(IConfiguration configuration)
    {
        try
        {
            var section = configuration.GetSection(SectionName);
            RejectBlankLimits(section);

            // An unknown key is an error, because a misspelled setting would otherwise be ignored.
            var options = section
                .Get<PayrollOptions>(binder => binder.ErrorOnUnknownConfiguration = true)
                ?? throw new ArgumentException("The section is missing.");

            return CreateSettings(options);
        }
        catch (Exception exception) when (exception is ArgumentException or InvalidOperationException)
        {
            throw new InvalidOperationException(
                $"The '{SectionName}' configuration section is invalid. See 'Payroll configuration' in the README. " +
                $"Reason: {DescribeError(exception)}",
                exception);
        }
    }

    // .NET reads a blank number as missing, which for these optional limits would mean "unlimited".
    private static void RejectBlankLimits(IConfigurationSection section)
    {
        var limits = section.GetSection("TaxBrackets").GetChildren()
            .Select(bracket => bracket.GetSection("UpTo"))
            .Append(section.GetSection("SocialInsurance:MaxInsurableSalary"));

        foreach (var limit in limits)
        {
            if (limit.Value is not null && string.IsNullOrWhiteSpace(limit.Value))
            {
                throw new ArgumentException($"'{limit.Path}' is blank. Enter a number, or remove the setting for no limit.");
            }
        }
    }

    // For an error inside a list, only an inner exception names the setting.
    private static string DescribeError(Exception exception) =>
        exception.InnerException is null
            ? exception.Message
            : $"{exception.Message} {DescribeError(exception.InnerException)}";

    private static PayrollSettings CreateSettings(PayrollOptions options)
    {
        var taxBrackets = options.TaxBrackets
            .Select((bracket, index) => new TaxBracket(
                bracket?.UpTo, Require(bracket?.Rate, $"TaxBrackets:{index}:Rate")))
            .ToList();

        var policy = new PayrollPolicy(
            taxBrackets,
            Require(options.SocialInsurance?.Rate, "SocialInsurance:Rate"),
            options.SocialInsurance?.MaxInsurableSalary);

        return new PayrollSettings(
            policy,
            CreateItems(options.Allowances, nameof(options.Allowances)),
            CreateItems(options.OtherDeductions, nameof(options.OtherDeductions)));
    }

    private static List<PayrollItem> CreateItems(List<PayrollItemOptions?> items, string listName) =>
        items.Select((item, index) => new PayrollItem(
            Require(item?.Name, $"{listName}:{index}:Name"),
            Require(item?.Amount, $"{listName}:{index}:Amount"))).ToList();

    private static decimal Require(decimal? value, string key) => value ?? throw Missing(key);

    private static string Require(string? value, string key) =>
        string.IsNullOrWhiteSpace(value) ? throw Missing(key) : value;

    private static ArgumentException Missing(string key) => new($"'{SectionName}:{key}' is missing.");
}
