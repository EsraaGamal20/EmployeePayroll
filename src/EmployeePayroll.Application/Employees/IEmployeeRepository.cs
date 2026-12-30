using EmployeePayroll.Application.Common;
using EmployeePayroll.Domain.Employees;

namespace EmployeePayroll.Application.Employees;

public interface IEmployeeRepository
{
    Task<Employee?> GetByIdAsync(Guid id, CancellationToken cancellationToken);

    Task<PagedResult<Employee>> ListAsync(EmployeeListQuery query, CancellationToken cancellationToken);

    /// <param name="normalizedEmail">An email normalized with <see cref="Employee.NormalizeEmail"/>.</param>
    /// <param name="excludedEmployeeId">An employee to ignore, such as the one being updated.</param>
    Task<bool> EmailExistsAsync(string normalizedEmail, Guid? excludedEmployeeId, CancellationToken cancellationToken);

    void Add(Employee employee);

    void Remove(Employee employee);

    /// <exception cref="DuplicateEmailException">Another employee already has the same email.</exception>
    /// <exception cref="NotFoundException">Another request deleted the changed employee in the meantime.</exception>
    Task SaveChangesAsync(CancellationToken cancellationToken);
}
