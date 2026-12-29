using EmployeePayroll.Application.Common;
using EmployeePayroll.Application.Employees;
using EmployeePayroll.Application.Employees.Validation;
using EmployeePayroll.Domain.Employees;
using EmployeePayroll.UnitTests.TestDoubles;
using FluentValidation;

namespace EmployeePayroll.UnitTests.Employees;

public class EmployeeServiceTests
{
    private readonly FakeEmployeeRepository _repository = new();
    private readonly EmployeeService _service;

    public EmployeeServiceTests()
    {
        _service = new EmployeeService(
            _repository,
            new CreateEmployeeRequestValidator(EmployeeTestData.Clock),
            new UpdateEmployeeRequestValidator(EmployeeTestData.Clock),
            new EmployeeListQueryValidator());
    }

    [Fact]
    public async Task Create_WithValidRequest_SavesEmployee()
    {
        var response = await _service.CreateAsync(EmployeeTestData.ValidCreateRequest(), CancellationToken.None);

        var saved = Assert.Single(_repository.Employees);
        Assert.Equal(EmployeeResponse.FromEmployee(saved), response);
        Assert.Equal("Mona Hassan", response.FullName);
        Assert.Equal(15000.50m, response.BaseMonthlySalary);
        Assert.Equal(1, _repository.SaveCount);
    }

    [Fact]
    public async Task Create_WithInvalidRequest_ThrowsAndSavesNothing()
    {
        await Assert.ThrowsAsync<ValidationException>(
            () => _service.CreateAsync(new CreateEmployeeRequest(), CancellationToken.None));

        AssertNothingSaved(expectedEmployees: 0);
    }

    [Theory]
    [InlineData("mona@example.com")]
    [InlineData(" MONA@Example.com ")]
    public async Task Create_WithDuplicateEmail_ThrowsConflict(string email)
    {
        AddEmployee("mona@example.com");
        var request = EmployeeTestData.ValidCreateRequest() with { Email = email };

        await Assert.ThrowsAsync<DuplicateEmailException>(() => _service.CreateAsync(request, CancellationToken.None));

        AssertNothingSaved(expectedEmployees: 1);
    }

    [Theory]
    [InlineData("mona@example.com")]
    [InlineData(" MONA@Example.com ")]
    public async Task Update_KeepingOwnEmail_Succeeds(string email)
    {
        var employee = AddEmployee("mona@example.com");
        var request = EmployeeTestData.ValidUpdateRequest() with { Email = email };

        var response = await _service.UpdateAsync(employee.Id, request, CancellationToken.None);

        Assert.Equal(employee.Id, response.Id);
        Assert.Equal("mona@example.com", response.Email);
        Assert.Equal("Mona Ali", employee.FullName);
        Assert.Equal(EmployeeStatus.Inactive, employee.Status);
        Assert.Equal(1, _repository.SaveCount);
    }

    [Theory]
    [InlineData("omar@example.com")]
    [InlineData(" OMAR@Example.com ")]
    public async Task Update_WithAnotherEmployeesEmail_ThrowsConflict(string email)
    {
        var employee = AddEmployee("mona@example.com");
        AddEmployee("omar@example.com");
        var request = EmployeeTestData.ValidUpdateRequest() with { Email = email };

        await Assert.ThrowsAsync<DuplicateEmailException>(
            () => _service.UpdateAsync(employee.Id, request, CancellationToken.None));

        Assert.Equal("mona@example.com", employee.Email);
        AssertNothingSaved(expectedEmployees: 2);
    }

    [Fact]
    public async Task Update_WithInvalidRequest_ThrowsAndSavesNothing()
    {
        var employee = AddEmployee("mona@example.com");

        await Assert.ThrowsAsync<ValidationException>(
            () => _service.UpdateAsync(employee.Id, new UpdateEmployeeRequest(), CancellationToken.None));

        AssertNothingSaved(expectedEmployees: 1);
    }

    [Fact]
    public async Task UnknownId_ThrowsNotFound()
    {
        var id = Guid.NewGuid();

        await Assert.ThrowsAsync<NotFoundException>(() => _service.GetByIdAsync(id, CancellationToken.None));
        await Assert.ThrowsAsync<NotFoundException>(() => _service.DeleteAsync(id, CancellationToken.None));
        await Assert.ThrowsAsync<NotFoundException>(
            () => _service.UpdateAsync(id, EmployeeTestData.ValidUpdateRequest(), CancellationToken.None));
    }

    [Fact]
    public async Task GetById_ReturnsEmployee()
    {
        var employee = AddEmployee("mona@example.com");

        var response = await _service.GetByIdAsync(employee.Id, CancellationToken.None);

        Assert.Equal(EmployeeResponse.FromEmployee(employee), response);
    }

    [Fact]
    public async Task Delete_RemovesEmployee()
    {
        var employee = AddEmployee("mona@example.com");

        await _service.DeleteAsync(employee.Id, CancellationToken.None);

        Assert.Empty(_repository.Employees);
        Assert.Equal(1, _repository.SaveCount);
    }

    [Fact]
    public async Task List_ReturnsRequestedPageWithTotals()
    {
        AddEmployee("a@example.com");
        AddEmployee("b@example.com");
        AddEmployee("c@example.com");

        var result = await _service.ListAsync(
            new EmployeeListQuery { Page = 2, PageSize = 2 }, CancellationToken.None);

        Assert.Equal("c@example.com", Assert.Single(result.Items).Email);
        Assert.Equal(3, result.TotalCount);
        Assert.Equal(2, result.TotalPages);
    }

    [Fact]
    public async Task List_WithNoEmployees_ReturnsZeroPages()
    {
        var result = await _service.ListAsync(new EmployeeListQuery(), CancellationToken.None);

        Assert.Empty(result.Items);
        Assert.Equal(0, result.TotalPages);
    }

    [Fact]
    public async Task List_WithInvalidQuery_Throws()
    {
        await Assert.ThrowsAsync<ValidationException>(
            () => _service.ListAsync(new EmployeeListQuery { Page = 0 }, CancellationToken.None));
    }

    private Employee AddEmployee(string email)
    {
        var employee = EmployeeTestData.CreateEmployee(email);
        _repository.Employees.Add(employee);
        return employee;
    }

    private void AssertNothingSaved(int expectedEmployees)
    {
        Assert.Equal(expectedEmployees, _repository.Employees.Count);
        Assert.Equal(0, _repository.SaveCount);
    }
}
