namespace EmployeePayroll.IntegrationTests.Infrastructure;

/// <summary>Shares one API and one temporary database between all tests in a run.</summary>
[CollectionDefinition(Name)]
public class ApiCollection : ICollectionFixture<ApiFactory>
{
    public const string Name = "API";
}
