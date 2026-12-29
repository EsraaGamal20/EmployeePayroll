namespace EmployeePayroll.IntegrationTests.Infrastructure;

public class TestDatabaseTests
{
    [Fact]
    public async Task A_database_is_dropped_only_by_the_instance_that_created_it()
    {
        var owner = new TestDatabase();
        await owner.CreateAsync();

        try
        {
            var other = new TestDatabase(owner.Name);

            await Assert.ThrowsAsync<InvalidOperationException>(other.CreateAsync);
            await other.DropAsync();

            Assert.True(await owner.ExistsAsync());
        }
        finally
        {
            await owner.DropAsync();
        }

        Assert.False(await owner.ExistsAsync());
    }

    [Theory]
    [InlineData("EmployeePayrollDb")]
    [InlineData("master")]
    [InlineData("EmployeePayrollDb_Tests_x]; DROP DATABASE [EmployeePayrollDb")]
    public void Names_of_other_databases_are_rejected(string name)
    {
        Assert.Throws<ArgumentException>(() => new TestDatabase(name));
    }
}
