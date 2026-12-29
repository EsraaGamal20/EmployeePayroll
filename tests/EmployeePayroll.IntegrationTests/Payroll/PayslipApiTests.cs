using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EmployeePayroll.IntegrationTests.Infrastructure;
using Microsoft.AspNetCore.Hosting;

namespace EmployeePayroll.IntegrationTests.Payroll;

/// <summary>Uses the payroll values set in <see cref="ApiFactory"/>.</summary>
[Collection(ApiCollection.Name)]
public class PayslipApiTests(ApiFactory factory)
{
    private readonly HttpClient _client = factory.CreateClient();

    [Fact]
    public async Task Payslip_returns_the_full_calculation()
    {
        var id = await CreateEmployeeAsync(salary: 18000.55m);

        var response = await _client.GetAsync($"/api/employees/{id}/payslip?month=2026-03");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var payslip = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(id, payslip.GetProperty("employeeId").GetGuid());
        Assert.Equal("Test Person", payslip.GetProperty("employeeName").GetString());
        Assert.Equal("2026-03", payslip.GetProperty("month").GetString());

        var allowance = Assert.Single(payslip.GetProperty("allowances").EnumerateArray());
        Assert.Equal("Housing", allowance.GetProperty("name").GetString());
        Assert.Equal(1000m, allowance.GetProperty("amount").GetDecimal());
        var deduction = Assert.Single(payslip.GetProperty("otherDeductions").EnumerateArray());
        Assert.Equal("Health plan", deduction.GetProperty("name").GetString());
        Assert.Equal(50m, deduction.GetProperty("amount").GetDecimal());

        AssertAmount("baseSalary", 18000.55m);
        AssertAmount("totalAllowances", 1000m);
        AssertAmount("grossSalary", 19000.55m);
        AssertAmount("incomeTax", 1400.06m); // 10% of 14,000.55 is 1,400.055
        AssertAmount("socialInsurance", 500m); // 5% of the 10,000 cap
        AssertAmount("totalOtherDeductions", 50m);
        AssertAmount("netSalary", 17050.49m);

        void AssertAmount(string name, decimal expected) =>
            Assert.Equal(expected, payslip.GetProperty(name).GetDecimal());
    }

    [Theory]
    [InlineData("")]
    [InlineData("?month=")]
    [InlineData("?month=2026-13")]
    [InlineData("?month=2026-03-01")]
    [InlineData("?month=9999-12")]
    public async Task Invalid_month_returns_400(string query)
    {
        var id = await CreateEmployeeAsync();

        var problem = await GetProblemAsync($"/api/employees/{id}/payslip{query}", HttpStatusCode.BadRequest);

        Assert.Equal("month", Assert.Single(problem.GetProperty("errors").EnumerateObject()).Name);
    }

    [Fact]
    public async Task Unknown_employee_returns_404()
    {
        await GetProblemAsync($"/api/employees/{Guid.NewGuid()}/payslip?month=2026-03", HttpStatusCode.NotFound);
    }

    [Theory]
    [InlineData("Inactive", "2024-02-29", 5000, "inactive employee")]
    [InlineData("Active", "2026-04-01", 5000, "before the employee was hired")]
    [InlineData("Active", "2024-02-29", 1, "deductions are larger", "2000")]
    public async Task Employee_who_cannot_be_paid_returns_409(
        string status, string hireDate, int salary, string expectedDetail, string deduction = "50")
    {
        var id = await CreateEmployeeAsync(salary, hireDate, status);
        await using var api = factory.WithWebHostBuilder(
            builder => builder.UseSetting("Payroll:OtherDeductions:0:Amount", deduction));

        var problem = await GetProblemAsync(
            $"/api/employees/{id}/payslip?month=2026-03", HttpStatusCode.Conflict, api.CreateClient());

        Assert.Contains(expectedDetail, problem.GetProperty("detail").GetString());
    }

    [Theory]
    [InlineData("Payroll:TaxBrackets:0:Rate", "10", "Tax bracket 1: the rate must be a fraction")]
    [InlineData("Payroll:TaxBrakets:0:Rate", "0.1", "TaxBrakets")]
    public void Invalid_payroll_settings_stop_the_api_from_starting(string key, string value, string expectedMessage)
    {
        using var misconfiguredApi = factory.WithWebHostBuilder(builder => builder.UseSetting(key, value));

        var exception = Assert.Throws<InvalidOperationException>(() => misconfiguredApi.CreateClient());

        Assert.Contains(expectedMessage, exception.Message);
    }

    private async Task<Guid> CreateEmployeeAsync(
        decimal salary = 5000m, string hireDate = "2024-02-29", string status = "Active")
    {
        var response = await _client.PostAsJsonAsync("/api/employees", new
        {
            fullName = "Test Person",
            email = $"{Guid.NewGuid():N}@example.com",
            jobTitle = "Tester",
            department = "Testing",
            hireDate,
            baseMonthlySalary = salary,
            status
        });

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    private async Task<JsonElement> GetProblemAsync(string url, HttpStatusCode status, HttpClient? client = null)
    {
        var response = await (client ?? _client).GetAsync(url);

        Assert.Equal(status, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }
}
