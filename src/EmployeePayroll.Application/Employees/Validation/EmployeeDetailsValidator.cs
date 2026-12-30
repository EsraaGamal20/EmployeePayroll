using System.Text.RegularExpressions;
using EmployeePayroll.Application.Common;
using EmployeePayroll.Domain.Employees;
using FluentValidation;

namespace EmployeePayroll.Application.Employees.Validation;

public abstract partial class EmployeeDetailsValidator<T> : AbstractValidator<T>
    where T : IEmployeeDetails
{
    protected EmployeeDetailsValidator(TimeProvider timeProvider)
    {
        // Report one problem per field, for example "required" without also "invalid format".
        RuleLevelCascadeMode = CascadeMode.Stop;

        RuleFor(x => x.FullName).NotEmpty().MaximumLength(Employee.FullNameMaxLength);

        RuleFor(x => x.Email)
            .NotEmpty()
            .MaximumLength(Employee.EmailMaxLength)
            .Matches(EmailPattern()).WithMessage("'{PropertyName}' is not a valid email address.");

        RuleFor(x => x.JobTitle).NotEmpty().MaximumLength(Employee.JobTitleMaxLength);

        RuleFor(x => x.Department).NotEmpty().MaximumLength(Employee.DepartmentMaxLength);

        RuleFor(x => x.HireDate)
            .NotNull()
            .Must(hireDate => hireDate <= timeProvider.GetLocalToday())
            .WithMessage("'{PropertyName}' cannot be in the future.");

        RuleFor(x => x.BaseMonthlySalary)
            .NotNull()
            .GreaterThan(0)
            .PrecisionScale(Employee.SalaryPrecision, Employee.SalaryDecimalPlaces, ignoreTrailingZeros: true);

        RuleFor(x => x.Status).NotNull().IsInEnum();
    }

    // Deliberately simple: one @, no inner spaces and a dot in the domain.
    // Surrounding spaces are allowed because normalization trims them.
    [GeneratedRegex(@"^\s*[^@\s]+@[^@\s]+\.[^@\s]+\s*$")]
    private static partial Regex EmailPattern();
}
