using EmployeePayroll.Application.Common;
using EmployeePayroll.Application.Employees;
using EmployeePayroll.Domain.Employees;

namespace EmployeePayroll.UnitTests.TestDoubles;

public class FakeEmployeeRepository : IEmployeeRepository
{
    public List<Employee> Employees { get; } = [];
    public int SaveCount { get; private set; }

    public Task<Employee?> GetByIdAsync(Guid id, CancellationToken cancellationToken) =>
        Task.FromResult(Employees.SingleOrDefault(e => e.Id == id));

    // Filtering belongs to the real repository, so this fake only pages.
    public Task<PagedResult<Employee>> ListAsync(EmployeeListQuery query, CancellationToken cancellationToken)
    {
        var items = Employees.Skip((query.Page - 1) * query.PageSize).Take(query.PageSize).ToList();
        return Task.FromResult(new PagedResult<Employee>(items, query.Page, query.PageSize, Employees.Count));
    }

    // An exact comparison, so tests fail if the service forgets to normalize.
    public Task<bool> EmailExistsAsync(
        string normalizedEmail,
        Guid? excludedEmployeeId,
        CancellationToken cancellationToken) =>
        Task.FromResult(Employees.Any(e => e.Email == normalizedEmail && e.Id != excludedEmployeeId));

    public void Add(Employee employee) => Employees.Add(employee);

    public void Remove(Employee employee) => Employees.Remove(employee);

    public Task SaveChangesAsync(CancellationToken cancellationToken)
    {
        SaveCount++;
        return Task.CompletedTask;
    }
}
