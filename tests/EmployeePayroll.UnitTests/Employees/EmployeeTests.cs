using EmployeePayroll.Domain.Employees;

namespace EmployeePayroll.UnitTests.Employees;

public class EmployeeTests
{
    private static readonly DateOnly HireDate = new(2024, 1, 10);

    public static TheoryData<string, string, string, string, string, int, EmployeeStatus> InvalidDetails => new()
    {
        { "fullName", "", "a@example.com", "Engineer", "IT", 100, EmployeeStatus.Active },
        { "fullName", new string('a', 101), "a@example.com", "Engineer", "IT", 100, EmployeeStatus.Active },
        { "email", "Mona", " ", "Engineer", "IT", 100, EmployeeStatus.Active },
        { "jobTitle", "Mona", "a@example.com", "", "IT", 100, EmployeeStatus.Active },
        { "jobTitle", "Mona", "a@example.com", new string('a', 101), "IT", 100, EmployeeStatus.Active },
        { "department", "Mona", "a@example.com", "Engineer", "", 100, EmployeeStatus.Active },
        { "department", "Mona", "a@example.com", "Engineer", new string('a', 101), 100, EmployeeStatus.Active },
        { "baseMonthlySalary", "Mona", "a@example.com", "Engineer", "IT", 0, EmployeeStatus.Active },
        { "baseMonthlySalary", "Mona", "a@example.com", "Engineer", "IT", -1, EmployeeStatus.Active },
        { "status", "Mona", "a@example.com", "Engineer", "IT", 100, (EmployeeStatus)99 }
    };

    [Fact]
    public void Constructor_WithValidDetails_SetsAllProperties()
    {
        var employee = new Employee(
            " Mona Hassan ", " Mona@Example.COM ", " Engineer ", " IT ", HireDate, 15000.50m, EmployeeStatus.Active);

        Assert.NotEqual(Guid.Empty, employee.Id);
        Assert.Equal("Mona Hassan", employee.FullName);
        Assert.Equal("mona@example.com", employee.Email);
        Assert.Equal("Engineer", employee.JobTitle);
        Assert.Equal("IT", employee.Department);
        Assert.Equal(HireDate, employee.HireDate);
        Assert.Equal(15000.50m, employee.BaseMonthlySalary);
        Assert.Equal(EmployeeStatus.Active, employee.Status);
    }

    [Theory]
    [MemberData(nameof(InvalidDetails))]
    public void Constructor_WithInvalidDetails_Throws(
        string parameter, string fullName, string email, string jobTitle, string department, int salary, EmployeeStatus status)
    {
        var exception = Assert.ThrowsAny<ArgumentException>(
            () => new Employee(fullName, email, jobTitle, department, HireDate, salary, status));

        Assert.Equal(parameter, exception.ParamName);
    }

    [Theory]
    [MemberData(nameof(InvalidDetails))]
    public void Update_WithInvalidDetails_ThrowsAndLeavesEmployeeUnchanged(
        string parameter, string fullName, string email, string jobTitle, string department, int salary, EmployeeStatus status)
    {
        var employee = EmployeeTestData.CreateEmployee();

        var exception = Assert.ThrowsAny<ArgumentException>(
            () => employee.Update(fullName, email, jobTitle, department, HireDate, salary, status));

        Assert.Equal(parameter, exception.ParamName);
        Assert.Equivalent(new
        {
            FullName = "Mona Hassan",
            Email = "mona@example.com",
            JobTitle = "Engineer",
            Department = "IT",
            BaseMonthlySalary = 15000.50m,
            Status = EmployeeStatus.Active
        }, employee);
    }

    [Fact]
    public void Update_WithValidDetails_ChangesDetailsAndKeepsId()
    {
        var employee = EmployeeTestData.CreateEmployee();
        var id = employee.Id;

        employee.Update(
            "Mona Ali", " NEW@Example.com ", "Lead", "Platform", new DateOnly(2025, 5, 1), 20000m, EmployeeStatus.Inactive);

        Assert.Equal(id, employee.Id);
        Assert.Equal("Mona Ali", employee.FullName);
        Assert.Equal("new@example.com", employee.Email);
        Assert.Equal("Lead", employee.JobTitle);
        Assert.Equal("Platform", employee.Department);
        Assert.Equal(new DateOnly(2025, 5, 1), employee.HireDate);
        Assert.Equal(20000m, employee.BaseMonthlySalary);
        Assert.Equal(EmployeeStatus.Inactive, employee.Status);
    }

    [Theory]
    [InlineData("1000.55")]
    [InlineData("1000.500")]
    public void Salary_WithUpToTwoDecimalPlaces_IsAccepted(string salary)
    {
        var value = decimal.Parse(salary, System.Globalization.CultureInfo.InvariantCulture);
        var employee = EmployeeTestData.CreateEmployee();

        employee.Update("Mona", "a@example.com", "Engineer", "IT", HireDate, value, EmployeeStatus.Active);
        var created = new Employee("Mona", "a@example.com", "Engineer", "IT", HireDate, value, EmployeeStatus.Active);

        Assert.Equal(value, employee.BaseMonthlySalary);
        Assert.Equal(value, created.BaseMonthlySalary);
    }

    [Theory]
    [InlineData("1000.555")]
    [InlineData("0.001")]
    public void Salary_WithMoreThanTwoDecimalPlaces_IsRejected(string salary)
    {
        var value = decimal.Parse(salary, System.Globalization.CultureInfo.InvariantCulture);
        var employee = EmployeeTestData.CreateEmployee();

        Assert.Throws<ArgumentException>("baseMonthlySalary", () => employee.Update(
            "Mona", "a@example.com", "Engineer", "IT", HireDate, value, EmployeeStatus.Active));
        Assert.Throws<ArgumentException>("baseMonthlySalary", () => new Employee(
            "Mona", "a@example.com", "Engineer", "IT", HireDate, value, EmployeeStatus.Active));
        Assert.Equal(15000.50m, employee.BaseMonthlySalary);
    }
}
