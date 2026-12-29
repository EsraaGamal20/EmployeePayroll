using System.Text;
using EmployeePayroll.Application.Payroll;
using EmployeePayroll.Infrastructure.Payroll;
using Microsoft.Extensions.Configuration;

namespace EmployeePayroll.IntegrationTests.Payroll;

/// <summary>Reads real JSON through .NET configuration. No database is used.</summary>
public class PayrollConfigurationTests
{
    private const string Brackets = """[ { "UpTo": 1000, "Rate": 0 }, { "Rate": 0.1 } ]""";

    [Fact]
    public void Valid_settings_are_loaded()
    {
        var settings = Load("""
            {
              "TaxBrackets": [ { "UpTo": 1000.50, "Rate": 0 }, { "Rate": 0.1 } ],
              "SocialInsurance": { "Rate": 0.05, "MaxInsurableSalary": 2000 },
              "Allowances": [ { "Name": "Housing", "Amount": 10.25 } ],
              "OtherDeductions": [ { "Name": "Loan", "Amount": 5 } ]
            }
            """);

        Assert.Equal([1000.50m, null], settings.Policy.TaxBrackets.Select(bracket => bracket.UpTo));
        Assert.Equal([0m, 0.1m], settings.Policy.TaxBrackets.Select(bracket => bracket.Rate));
        Assert.Equal(0.05m, settings.Policy.SocialInsuranceRate);
        Assert.Equal(2000m, settings.Policy.MaxInsurableSalary);
        Assert.Equal(10.25m, Assert.Single(settings.Allowances).Amount);
        Assert.Equal("Loan", Assert.Single(settings.OtherDeductions).Name);
    }

    [Theory]
    [InlineData("")]
    [InlineData(""", "Allowances": [], "OtherDeductions": []""")]
    public void Cap_allowances_and_deductions_are_optional(string lists)
    {
        var settings = Load($$"""{ "TaxBrackets": {{Brackets}}, "SocialInsurance": { "Rate": 0.05 } {{lists}} }""");

        Assert.Null(settings.Policy.MaxInsurableSalary);
        Assert.Empty(settings.Allowances);
        Assert.Empty(settings.OtherDeductions);
    }

    [Theory]
    [InlineData("""{ "SocialInsurance": { "Rate": 0.05 } }""", "At least one tax bracket")]
    [InlineData($$"""{ "TaxBrackets": {{Brackets}} }""", "'Payroll:SocialInsurance:Rate' is missing")]
    [InlineData("""{ "TaxBrackets": [ { "UpTo": 1000 }, { "Rate": 0.1 } ], "SocialInsurance": { "Rate": 0 } }""",
        "'Payroll:TaxBrackets:0:Rate' is missing")]
    [InlineData("""{ "TaxBrackets": [ { "UpTo": 5, "Rate": 0 }, { "UpTo": 5, "Rate": 0 }, { "Rate": 0.1 } ], "SocialInsurance": { "Rate": 0 } }""",
        "Tax bracket 2 ends at 5")]
    [InlineData("""{ "TaxBrackets": [ { "UpTo": null, "Rate": 0 }, { "Rate": 0.1 } ], "SocialInsurance": { "Rate": 0 } }""",
        "Tax bracket 1 needs an upper limit")]
    [InlineData("""{ "TaxBrackets": [ { "UpTo": 5, "Rate": 0 }, { "UpTo": null, "Rate": 0 }, { "Rate": 0.1 } ], "SocialInsurance": { "Rate": 0 } }""",
        "Tax bracket 2 needs an upper limit")]
    [InlineData("""{ "TaxBrackets": [ { "UpTo": "abc", "Rate": 0 } ], "SocialInsurance": { "Rate": 0 } }""",
        "Payroll:TaxBrackets:0:UpTo")]
    [InlineData($$"""{ "TaxBrackets": {{Brackets}}, "SocialInsurance": { "Rate": 0 }, "Allowances": [ { "Name": "Housing" } ] }""",
        "'Payroll:Allowances:0:Amount' is missing")]
    [InlineData($$"""{ "TaxBrackets": {{Brackets}}, "SocialInsurance": { "Rate": 0 }, "OtherDeductions": [ { "Amount": 1 } ] }""",
        "'Payroll:OtherDeductions:0:Name' is missing")]
    [InlineData($$"""{ "TaxBrackets": {{Brackets}}, "SocialInsurance": { "Rate": 0 }, "Alowances": [] }""", "Alowances")]
    [InlineData($$"""{ "TaxBrackets": {{Brackets}}, "SocialInsurance": { "Rate": 0, "MaxInsurableSalry": 1 } }""", "MaxInsurableSalry")]
    [InlineData("""{ "TaxBrackets": [ { "Upto2": 5, "Rate": 0 } ], "SocialInsurance": { "Rate": 0 } }""", "Upto2")]
    [InlineData($$"""{ "TaxBrackets": {{Brackets}}, "SocialInsurance": { "Rate": 0 }, "Allowances": "none" }""", "Payroll:Allowances")]
    public void Invalid_settings_are_rejected_with_the_reason(string payroll, string expectedMessage)
    {
        var exception = Assert.Throws<InvalidOperationException>(() => Load(payroll));

        Assert.StartsWith("The 'Payroll' configuration section is invalid.", exception.Message);
        Assert.Contains(expectedMessage, exception.Message);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void Blank_insurance_cap_is_rejected(string cap)
    {
        var exception = Assert.Throws<InvalidOperationException>(() => Load(
            $$"""{ "TaxBrackets": {{Brackets}}, "SocialInsurance": { "Rate": 0.05, "MaxInsurableSalary": "{{cap}}" } }"""));

        Assert.Contains("'Payroll:SocialInsurance:MaxInsurableSalary' is blank", exception.Message);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void Blank_limit_on_the_last_bracket_is_rejected(string limit)
    {
        var exception = Assert.Throws<InvalidOperationException>(() => Load(
            $$"""
            {
              "TaxBrackets": [ { "UpTo": 1000, "Rate": 0 }, { "UpTo": "{{limit}}", "Rate": 0.1 } ],
              "SocialInsurance": { "Rate": 0.05 }
            }
            """));

        Assert.Contains("'Payroll:TaxBrackets:1:UpTo' is blank", exception.Message);
    }

    [Fact]
    public void Omitted_cap_and_last_bracket_limit_mean_unlimited()
    {
        var settings = Load("""
            {
              "TaxBrackets": [ { "UpTo": 1000, "Rate": 0 }, { "Rate": 0.1 } ],
              "SocialInsurance": { "Rate": 0.05 }
            }
            """);

        Assert.Null(settings.Policy.MaxInsurableSalary);
        Assert.Equal([1000m, null], settings.Policy.TaxBrackets.Select(bracket => bracket.UpTo));
    }

    [Fact]
    public void Missing_section_is_rejected()
    {
        var exception = Assert.Throws<InvalidOperationException>(
            () => PayrollSettingsLoader.Load(new ConfigurationBuilder().Build()));

        Assert.Contains("The section is missing.", exception.Message);
    }

    private static PayrollSettings Load(string payroll)
    {
        using var json = new MemoryStream(Encoding.UTF8.GetBytes($$"""{ "Payroll": {{payroll}} }"""));
        return PayrollSettingsLoader.Load(new ConfigurationBuilder().AddJsonStream(json).Build());
    }
}
