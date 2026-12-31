using EmployeePayroll.Application.Common;
using EmployeePayroll.Application.Employees;
using EmployeePayroll.Domain.Employees;
using Microsoft.Data.SqlClient;
using Microsoft.EntityFrameworkCore;

namespace EmployeePayroll.Infrastructure.Persistence;

public class EmployeeRepository(EmployeePayrollDbContext dbContext) : IEmployeeRepository
{
    private const int DuplicateIndexKeyError = 2601;
    private const int DuplicateConstraintKeyError = 2627;

    public Task<Employee?> GetByIdAsync(Guid id, CancellationToken cancellationToken) =>
        dbContext.Employees.SingleOrDefaultAsync(e => e.Id == id, cancellationToken);

    public async Task<PagedResult<Employee>> ListAsync(
        EmployeeListQuery query,
        CancellationToken cancellationToken)
    {
        var employees = ApplyFilters(dbContext.Employees.AsNoTracking(), query);

        var totalCount = await employees.CountAsync(cancellationToken);
        var items = await employees
            .OrderBy(e => e.FullName)
            .ThenBy(e => e.Id)
            .Skip((query.Page - 1) * query.PageSize)
            .Take(query.PageSize)
            .ToListAsync(cancellationToken);

        return new PagedResult<Employee>(items, query.Page, query.PageSize, totalCount);
    }

    public Task<bool> EmailExistsAsync(
        string normalizedEmail,
        Guid? excludedEmployeeId,
        CancellationToken cancellationToken) =>
        dbContext.Employees.AnyAsync(
            e => e.Email == normalizedEmail && e.Id != excludedEmployeeId, cancellationToken);

    public void Add(Employee employee) => dbContext.Employees.Add(employee);

    public void Remove(Employee employee) => dbContext.Employees.Remove(employee);

    public async Task SaveChangesAsync(CancellationToken cancellationToken)
    {
        try
        {
            await dbContext.SaveChangesAsync(cancellationToken);
        }
        // EF Core reports this if no row matched. Rows are matched only by ID, so the employee no longer exists.
        catch (DbUpdateConcurrencyException exception) when (exception.Entries is [{ Entity: Employee employee }])
        {
            throw new NotFoundException($"Employee '{employee.Id}' was not found.", exception);
        }
        catch (DbUpdateException exception) when (IsDuplicateEmail(exception))
        {
            throw new DuplicateEmailException(exception);
        }
    }

    private static IQueryable<Employee> ApplyFilters(IQueryable<Employee> employees, EmployeeListQuery query)
    {
        if (!string.IsNullOrWhiteSpace(query.Search))
        {
            var search = query.Search.Trim();
            employees = employees.Where(e => e.FullName.Contains(search));
        }

        if (!string.IsNullOrWhiteSpace(query.Department))
        {
            var department = query.Department.Trim();
            employees = employees.Where(e => e.Department == department);
        }

        if (query.Status != null)
        {
            employees = employees.Where(e => e.Status == query.Status);
        }

        return employees;
    }

    private static bool IsDuplicateEmail(DbUpdateException exception) =>
        exception.InnerException is SqlException
        {
            Number: DuplicateIndexKeyError or DuplicateConstraintKeyError
        } sqlException
        && sqlException.Message.Contains(EmployeeConfiguration.EmailIndexName, StringComparison.Ordinal);
}
