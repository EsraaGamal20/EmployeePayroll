using System.Globalization;
using EmployeePayroll.Application.Common;
using EmployeePayroll.Application.Payroll;
using EmployeePayroll.Domain.Employees;
using EmployeePayroll.Domain.Payroll;
using EmployeePayroll.UnitTests.Employees;
using EmployeePayroll.UnitTests.TestDoubles;
using FluentValidation;

namespace EmployeePayroll.UnitTests.Payroll;

public class PayslipServiceTests
{
    private static readonly PayrollSettings Settings = new(
        new PayrollPolicy([new TaxBracket(1000m, 0m), new TaxBracket(null, 0.10m)], 0.05m, null),
        [new PayrollItem("Transport", 200m)],
        [new PayrollItem("Loan", 100m)]);

    private readonly FakeEmployeeRepository _repository = new();

    [Fact]
    public async Task ActiveEmployee_GetsPayslip()
    {
        var employee = AddEmployee();

        var payslip = await GetPayslipAsync(employee.Id);

        Assert.Equal(employee.Id, payslip.EmployeeId);
        Assert.Equal("Mona Hassan", payslip.EmployeeName);
        Assert.Equal("2026-03", payslip.Month);
        Assert.Equal(2000m, payslip.BaseSalary);
        Assert.Equal([new PayslipItemResponse("Transport", 200m)], payslip.Allowances);
        Assert.Equal(200m, payslip.TotalAllowances);
        Assert.Equal(2200m, payslip.GrossSalary);
        Assert.Equal(120m, payslip.IncomeTax);
        Assert.Equal(100m, payslip.SocialInsurance);
        Assert.Equal([new PayslipItemResponse("Loan", 100m)], payslip.OtherDeductions);
        Assert.Equal(100m, payslip.TotalOtherDeductions);
        Assert.Equal(1880m, payslip.NetSalary);
        Assert.Equal(0, _repository.SaveCount);
    }

    [Theory]
    [InlineData("2026-03")]
    [InlineData("2025-01")]
    public async Task InactiveEmployee_IsRejectedForEveryMonth(string month)
    {
        var employee = AddEmployee(status: EmployeeStatus.Inactive);

        await Assert.ThrowsAsync<PayslipUnavailableException>(() => GetPayslipAsync(employee.Id, month));
    }

    [Theory]
    [InlineData("2026-02-01")]
    [InlineData("2026-02-28")]
    public async Task HireMonth_IsPaidInFullAndEarlierMonthsAreRejected(string hireDate)
    {
        var employee = AddEmployee(hireDate: DateOnly.Parse(hireDate, CultureInfo.InvariantCulture));

        Assert.Equal(2000m, (await GetPayslipAsync(employee.Id, "2026-02")).BaseSalary);
        await Assert.ThrowsAsync<PayslipUnavailableException>(() => GetPayslipAsync(employee.Id, "2026-01"));
    }

    [Fact]
    public async Task DeductionsEqualToGross_GiveZeroNet()
    {
        var employee = AddEmployee(salary: 100m);

        // Gross 300, no tax, insurance 5.
        var payslip = await GetPayslipAsync(employee.Id, deduction: 295m);

        Assert.Equal(0m, payslip.NetSalary);
    }

    [Fact]
    public async Task DeductionsAboveGross_AreRejected()
    {
        var employee = AddEmployee(salary: 100m);

        await Assert.ThrowsAsync<PayslipUnavailableException>(
            () => GetPayslipAsync(employee.Id, deduction: 295.01m));
    }

    [Fact]
    public async Task UnknownEmployee_ThrowsNotFound()
    {
        await Assert.ThrowsAsync<NotFoundException>(() => GetPayslipAsync(Guid.NewGuid()));
    }

    [Fact]
    public async Task InvalidMonth_Throws()
    {
        var employee = AddEmployee();

        await Assert.ThrowsAsync<ValidationException>(() => GetPayslipAsync(employee.Id, "2026-04"));
    }

    private Task<PayslipResponse> GetPayslipAsync(Guid employeeId, string month = "2026-03", decimal deduction = 100m)
    {
        var settings = Settings with { OtherDeductions = [new PayrollItem("Loan", deduction)] };
        var service = new PayslipService(_repository, new PayslipQueryValidator(EmployeeTestData.Clock), settings);

        return service.GetPayslipAsync(employeeId, new PayslipQuery { Month = month }, CancellationToken.None);
    }

    private Employee AddEmployee(
        decimal salary = 2000m,
        DateOnly? hireDate = null,
        EmployeeStatus status = EmployeeStatus.Active)
    {
        var employee = new Employee(
            "Mona Hassan", "mona@example.com", "Engineer", "IT", hireDate ?? new DateOnly(2024, 1, 10), salary, status);
        _repository.Employees.Add(employee);
        return employee;
    }
}
