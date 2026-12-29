using Microsoft.Extensions.DependencyInjection;

namespace EmployeePayroll.Application;

public static class DependencyInjection
{
    public static IServiceCollection AddApplication(this IServiceCollection services)
    {
        return services;
    }
}
