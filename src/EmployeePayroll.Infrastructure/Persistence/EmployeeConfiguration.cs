using EmployeePayroll.Domain.Employees;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;

namespace EmployeePayroll.Infrastructure.Persistence;

public class EmployeeConfiguration : IEntityTypeConfiguration<Employee>
{
    public const string EmailIndexName = "IX_Employees_Email";

    private const int StatusMaxLength = 20;

    public void Configure(EntityTypeBuilder<Employee> builder)
    {
        builder.HasKey(e => e.Id);
        builder.Property(e => e.Id).ValueGeneratedNever();

        builder.Property(e => e.FullName).HasMaxLength(Employee.FullNameMaxLength);
        builder.Property(e => e.Email).HasMaxLength(Employee.EmailMaxLength);
        builder.Property(e => e.JobTitle).HasMaxLength(Employee.JobTitleMaxLength);
        builder.Property(e => e.Department).HasMaxLength(Employee.DepartmentMaxLength);
        builder.Property(e => e.BaseMonthlySalary)
            .HasPrecision(Employee.SalaryPrecision, Employee.SalaryDecimalPlaces);
        builder.Property(e => e.Status).HasConversion<string>().HasMaxLength(StatusMaxLength);

        builder.HasIndex(e => e.Email).IsUnique().HasDatabaseName(EmailIndexName);
    }
}
