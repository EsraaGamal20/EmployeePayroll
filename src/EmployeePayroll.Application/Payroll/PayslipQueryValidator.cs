using FluentValidation;

namespace EmployeePayroll.Application.Payroll;

public class PayslipQueryValidator : AbstractValidator<PayslipQuery>
{
    public PayslipQueryValidator(TimeProvider timeProvider)
    {
        RuleFor(x => x.Month)
            .Cascade(CascadeMode.Stop)
            .NotEmpty()
            .Must((query, _) => query.TryGetMonth(out DateOnly _))
            .WithMessage($"'{{PropertyName}}' must be a month in the format {PayslipQuery.MonthFormat}, such as 2026-03.")
            .Must((query, _) => query.TryGetMonth(out var month) && month <= Today(timeProvider))
            .WithMessage("'{PropertyName}' cannot be in the future.");
    }

    private static DateOnly Today(TimeProvider timeProvider) =>
        DateOnly.FromDateTime(timeProvider.GetLocalNow().DateTime);
}
