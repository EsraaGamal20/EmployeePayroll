using FluentValidation;

namespace EmployeePayroll.Application.Employees.Validation;

public class EmployeeListQueryValidator : AbstractValidator<EmployeeListQuery>
{
    public EmployeeListQueryValidator()
    {
        RuleFor(x => x.Page).InclusiveBetween(1, EmployeeListQuery.MaxPage);
        RuleFor(x => x.PageSize).InclusiveBetween(1, EmployeeListQuery.MaxPageSize);
        RuleFor(x => x.Status).IsInEnum();
    }
}
