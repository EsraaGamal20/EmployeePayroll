using EmployeePayroll.Application.Employees;
using EmployeePayroll.Domain.Employees;
using EmployeePayroll.UnitTests.TestDoubles;

namespace EmployeePayroll.UnitTests.Employees;

public static class EmployeeTestData
{
    public static readonly DateOnly Today = new(2026, 3, 15);

    public static readonly TimeProvider Clock =
        new FixedTimeProvider(new DateTimeOffset(2026, 3, 15, 10, 0, 0, TimeSpan.Zero));

    public static CreateEmployeeRequest ValidCreateRequest() => new()
    {
        FullName = "Mona Hassan",
        Email = "mona@example.com",
        JobTitle = "Engineer",
        Department = "IT",
        HireDate = new DateOnly(2024, 1, 10),
        BaseMonthlySalary = 15000.50m,
        Status = EmployeeStatus.Active
    };

    public static UpdateEmployeeRequest ValidUpdateRequest() => new()
    {
        FullName = "Mona Ali",
        Email = "mona@example.com",
        JobTitle = "Senior Engineer",
        Department = "Platform",
        HireDate = new DateOnly(2024, 2, 1),
        BaseMonthlySalary = 20000m,
        Status = EmployeeStatus.Inactive
    };

    public static Employee CreateEmployee(string email = "mona@example.com") => new(
        "Mona Hassan", email, "Engineer", "IT", new DateOnly(2024, 1, 10), 15000.50m, EmployeeStatus.Active);
}
