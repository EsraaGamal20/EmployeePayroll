using EmployeePayroll.Application.Employees;
using EmployeePayroll.Application.Employees.Validation;
using FluentValidation;
using Microsoft.Extensions.DependencyInjection;

namespace EmployeePayroll.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        services.AddSingleton(TimeProvider.System);

        services.AddSingleton<IValidator<CreateEmployeeRequest>, CreateEmployeeRequestValidator>();
        services.AddSingleton<IValidator<UpdateEmployeeRequest>, UpdateEmployeeRequestValidator>();
        services.AddSingleton<IValidator<EmployeeListQuery>, EmployeeListQueryValidator>();

        services.AddScoped<IEmployeeService, EmployeeService>();

        return services;
    }
}
