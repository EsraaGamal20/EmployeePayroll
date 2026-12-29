using EmployeePayroll.Application.Common;
using EmployeePayroll.Domain.Employees;
using FluentValidation;

namespace EmployeePayroll.Application.Employees;

public class EmployeeService(
    IEmployeeRepository repository,
    IValidator<CreateEmployeeRequest> createValidator,
    IValidator<UpdateEmployeeRequest> updateValidator,
    IValidator<EmployeeListQuery> listQueryValidator) : IEmployeeService
{
    public async Task<EmployeeResponse> GetByIdAsync(Guid id, CancellationToken cancellationToken)
    {
        var employee = await GetEmployeeAsync(id, cancellationToken);
        return EmployeeResponse.FromEmployee(employee);
    }

    public async Task<PagedResult<EmployeeResponse>> ListAsync(
        EmployeeListQuery query,
        CancellationToken cancellationToken)
    {
        await listQueryValidator.ValidateAndThrowAsync(query, cancellationToken);

        var employees = await repository.ListAsync(query, cancellationToken);
        var responses = employees.Items.Select(EmployeeResponse.FromEmployee).ToList();

        return new PagedResult<EmployeeResponse>(
            responses, employees.Page, employees.PageSize, employees.TotalCount);
    }

    public async Task<EmployeeResponse> CreateAsync(
        CreateEmployeeRequest request,
        CancellationToken cancellationToken)
    {
        await createValidator.ValidateAndThrowAsync(request, cancellationToken);
        await EnsureEmailIsUniqueAsync(request.Email!, excludedEmployeeId: null, cancellationToken);

        var employee = new Employee(
            request.FullName!,
            request.Email!,
            request.JobTitle!,
            request.Department!,
            request.HireDate!.Value,
            request.BaseMonthlySalary!.Value,
            request.Status!.Value);

        repository.Add(employee);
        await repository.SaveChangesAsync(cancellationToken);

        return EmployeeResponse.FromEmployee(employee);
    }

    public async Task<EmployeeResponse> UpdateAsync(
        Guid id,
        UpdateEmployeeRequest request,
        CancellationToken cancellationToken)
    {
        await updateValidator.ValidateAndThrowAsync(request, cancellationToken);

        var employee = await GetEmployeeAsync(id, cancellationToken);
        await EnsureEmailIsUniqueAsync(request.Email!, excludedEmployeeId: id, cancellationToken);

        employee.Update(
            request.FullName!,
            request.Email!,
            request.JobTitle!,
            request.Department!,
            request.HireDate!.Value,
            request.BaseMonthlySalary!.Value,
            request.Status!.Value);

        await repository.SaveChangesAsync(cancellationToken);

        return EmployeeResponse.FromEmployee(employee);
    }

    public async Task DeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        var employee = await GetEmployeeAsync(id, cancellationToken);

        repository.Remove(employee);
        await repository.SaveChangesAsync(cancellationToken);
    }

    private async Task<Employee> GetEmployeeAsync(Guid id, CancellationToken cancellationToken)
    {
        return await repository.GetByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException($"Employee '{id}' was not found.");
    }

    private async Task EnsureEmailIsUniqueAsync(
        string email,
        Guid? excludedEmployeeId,
        CancellationToken cancellationToken)
    {
        var normalizedEmail = Employee.NormalizeEmail(email);

        if (await repository.EmailExistsAsync(normalizedEmail, excludedEmployeeId, cancellationToken))
        {
            throw new ConflictException($"An employee with email '{normalizedEmail}' already exists.");
        }
    }
}
