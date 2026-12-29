using EmployeePayroll.Domain.Employees;
using Microsoft.EntityFrameworkCore;

namespace EmployeePayroll.Infrastructure.Persistence;

public class EmployeePayrollDbContext(DbContextOptions<EmployeePayrollDbContext> options) : DbContext(options)
{
    public DbSet<Employee> Employees => Set<Employee>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.ApplyConfigurationsFromAssembly(typeof(EmployeePayrollDbContext).Assembly);
    }
}
