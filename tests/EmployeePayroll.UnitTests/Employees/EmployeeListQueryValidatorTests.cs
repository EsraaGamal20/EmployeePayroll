using EmployeePayroll.Application.Employees;
using EmployeePayroll.Application.Employees.Validation;

namespace EmployeePayroll.UnitTests.Employees;

public class EmployeeListQueryValidatorTests
{
    private readonly EmployeeListQueryValidator _validator = new();

    [Fact]
    public void DefaultQuery_IsValid()
    {
        Assert.True(_validator.Validate(new EmployeeListQuery()).IsValid);
    }

    [Theory]
    [InlineData(1, 1, true)]
    [InlineData(1, 100, true)]
    [InlineData(EmployeeListQuery.MaxPage, 100, true)]
    [InlineData(EmployeeListQuery.MaxPage + 1, 100, false)]
    [InlineData(0, 10, false)]
    [InlineData(1, 0, false)]
    [InlineData(1, 101, false)]
    public void Paging_IsLimited(int page, int pageSize, bool expected)
    {
        var query = new EmployeeListQuery { Page = page, PageSize = pageSize };

        Assert.Equal(expected, _validator.Validate(query).IsValid);
    }
}
