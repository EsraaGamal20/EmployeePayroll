using EmployeePayroll.Application.Employees;
using EmployeePayroll.Application.Employees.Validation;
using EmployeePayroll.Domain.Employees;
using EmployeePayroll.UnitTests.TestDoubles;
using FluentValidation.TestHelper;

namespace EmployeePayroll.UnitTests.Employees;

public class EmployeeRequestValidatorTests
{
    private readonly CreateEmployeeRequestValidator _createValidator = new(EmployeeTestData.Clock);
    private readonly UpdateEmployeeRequestValidator _updateValidator = new(EmployeeTestData.Clock);

    [Fact]
    public void ValidRequests_HaveNoErrors()
    {
        _createValidator.TestValidate(EmployeeTestData.ValidCreateRequest()).ShouldNotHaveAnyValidationErrors();
        _updateValidator.TestValidate(EmployeeTestData.ValidUpdateRequest()).ShouldNotHaveAnyValidationErrors();
    }

    [Fact]
    public void EmptyRequests_ReportEveryFieldOnce()
    {
        string[] expected =
        [
            "BaseMonthlySalary", "Department", "Email", "FullName", "HireDate", "JobTitle", "Status"
        ];

        var createErrors = _createValidator.Validate(new CreateEmployeeRequest()).Errors;
        var updateErrors = _updateValidator.Validate(new UpdateEmployeeRequest()).Errors;

        Assert.Equal(expected, createErrors.Select(e => e.PropertyName).Order());
        Assert.Equal(expected, updateErrors.Select(e => e.PropertyName).Order());
    }

    [Fact]
    public void WhitespaceText_IsTreatedAsMissing()
    {
        var request = EmployeeTestData.ValidCreateRequest() with
        {
            FullName = " ",
            Email = " ",
            JobTitle = " ",
            Department = " "
        };

        var result = _createValidator.TestValidate(request);

        result.ShouldHaveValidationErrorFor(x => x.FullName);
        result.ShouldHaveValidationErrorFor(x => x.Email);
        result.ShouldHaveValidationErrorFor(x => x.JobTitle);
        result.ShouldHaveValidationErrorFor(x => x.Department);
    }

    [Fact]
    public void TextAtMaximumLength_IsValid()
    {
        var request = EmployeeTestData.ValidCreateRequest() with
        {
            FullName = new string('a', 100),
            Email = new string('a', 242) + "@example.com",
            JobTitle = new string('a', 100),
            Department = new string('a', 100)
        };

        _createValidator.TestValidate(request).ShouldNotHaveAnyValidationErrors();
    }

    [Fact]
    public void TextOverMaximumLength_IsInvalid()
    {
        var request = EmployeeTestData.ValidCreateRequest() with
        {
            FullName = new string('a', 101),
            Email = new string('a', 243) + "@example.com",
            JobTitle = new string('a', 101),
            Department = new string('a', 101)
        };

        var result = _createValidator.TestValidate(request);

        result.ShouldHaveValidationErrorFor(x => x.FullName);
        result.ShouldHaveValidationErrorFor(x => x.Email);
        result.ShouldHaveValidationErrorFor(x => x.JobTitle);
        result.ShouldHaveValidationErrorFor(x => x.Department);
    }

    [Theory]
    [InlineData("mona")]
    [InlineData("mona@")]
    [InlineData("@example.com")]
    [InlineData("mona@example")]
    [InlineData("mona@@example.com")]
    [InlineData("mona hassan@example.com")]
    public void MalformedEmail_IsInvalid(string email)
    {
        var request = EmployeeTestData.ValidCreateRequest() with { Email = email };

        _createValidator.TestValidate(request).ShouldHaveValidationErrorFor(x => x.Email);
    }

    [Theory]
    [InlineData("mona.hassan+payroll@mail.example.co.uk")]
    [InlineData("o'brien@example.com")]
    [InlineData("  Mona@Example.com  ")]
    public void PracticalEmailVariations_AreValid(string email)
    {
        var request = EmployeeTestData.ValidCreateRequest() with { Email = email };

        _createValidator.TestValidate(request).ShouldNotHaveValidationErrorFor(x => x.Email);
    }

    [Fact]
    public void HireDate_CanBeTodayButNotTomorrow()
    {
        var today = EmployeeTestData.ValidCreateRequest() with { HireDate = EmployeeTestData.Today };
        var tomorrow = today with { HireDate = EmployeeTestData.Today.AddDays(1) };

        _createValidator.TestValidate(today).ShouldNotHaveValidationErrorFor(x => x.HireDate);
        _createValidator.TestValidate(tomorrow).ShouldHaveValidationErrorFor(x => x.HireDate)
            .WithErrorMessage("'Hire Date' cannot be in the future.");
    }

    [Fact]
    public void HireDate_IsComparedWithTheLocalDate()
    {
        // 00:30 on 16 March locally is still 15 March in UTC.
        var clock = new FixedTimeProvider(new DateTimeOffset(2026, 3, 16, 0, 30, 0, TimeSpan.FromHours(2)));
        var request = EmployeeTestData.ValidCreateRequest() with { HireDate = new DateOnly(2026, 3, 16) };

        new CreateEmployeeRequestValidator(clock).TestValidate(request)
            .ShouldNotHaveValidationErrorFor(x => x.HireDate);
    }

    [Theory]
    [InlineData("0")]
    [InlineData("-0.01")]
    public void SalaryNotAboveZero_IsInvalid(string salary)
    {
        var request = EmployeeTestData.ValidCreateRequest() with
        {
            BaseMonthlySalary = decimal.Parse(salary, System.Globalization.CultureInfo.InvariantCulture)
        };

        _createValidator.TestValidate(request).ShouldHaveValidationErrorFor(x => x.BaseMonthlySalary);
    }

    [Fact]
    public void SmallestPositiveSalary_IsValid()
    {
        var request = EmployeeTestData.ValidCreateRequest() with { BaseMonthlySalary = 0.01m };

        _createValidator.TestValidate(request).ShouldNotHaveValidationErrorFor(x => x.BaseMonthlySalary);
    }

    [Theory]
    [InlineData("1000", true)]
    [InlineData("1000.5", true)]
    [InlineData("1000.55", true)]
    [InlineData("1000.500", true)]
    [InlineData("1000.555", false)]
    [InlineData("0.001", false)]
    [InlineData("9999999999999999.99", true)]
    [InlineData("10000000000000000", false)]
    public void Salary_AllowsTwoDecimalPlacesAndEighteenDigits(string salary, bool expected)
    {
        var value = decimal.Parse(salary, System.Globalization.CultureInfo.InvariantCulture);

        var createResult = _createValidator.Validate(
            EmployeeTestData.ValidCreateRequest() with { BaseMonthlySalary = value });
        var updateResult = _updateValidator.Validate(
            EmployeeTestData.ValidUpdateRequest() with { BaseMonthlySalary = value });

        Assert.Equal(expected, createResult.IsValid);
        Assert.Equal(expected, updateResult.IsValid);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(99)]
    public void UndefinedStatus_IsInvalid(int status)
    {
        var request = EmployeeTestData.ValidCreateRequest() with { Status = (EmployeeStatus)status };

        _createValidator.TestValidate(request).ShouldHaveValidationErrorFor(x => x.Status);
    }
}
