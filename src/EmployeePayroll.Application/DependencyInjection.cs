using EmployeePayroll.Application.Employees;
using EmployeePayroll.Application.Employees.Validation;
using EmployeePayroll.Application.Payroll;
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
        services.AddSingleton<IValidator<PayslipQuery>, PayslipQueryValidator>();

        services.AddScoped<IEmployeeService, EmployeeService>();
        services.AddScoped<IPayslipService, PayslipService>();

        return services;
    }
}
