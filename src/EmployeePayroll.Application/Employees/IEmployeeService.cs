using EmployeePayroll.Application.Common;

namespace EmployeePayroll.Application.Employees;

public interface IEmployeeService
{
    Task<EmployeeResponse> GetByIdAsync(Guid id, CancellationToken cancellationToken);

    Task<PagedResult<EmployeeResponse>> ListAsync(EmployeeListQuery query, CancellationToken cancellationToken);

    Task<EmployeeResponse> CreateAsync(CreateEmployeeRequest request, CancellationToken cancellationToken);

    Task<EmployeeResponse> UpdateAsync(Guid id, UpdateEmployeeRequest request, CancellationToken cancellationToken);

    Task DeleteAsync(Guid id, CancellationToken cancellationToken);
}
