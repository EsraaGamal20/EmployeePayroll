using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using EmployeePayroll.Application.Employees;
using EmployeePayroll.Domain.Employees;
using EmployeePayroll.Infrastructure.Persistence;
using EmployeePayroll.IntegrationTests.Infrastructure;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;
using Microsoft.Extensions.DependencyInjection;

namespace EmployeePayroll.IntegrationTests.Employees;

/// <summary>
/// Requests for the same employee that overlap. Except for the last test, nothing depends on timing: the other
/// change is made at a fixed point, after the request has loaded the employee and just before it saves.
/// </summary>
[Collection(ApiCollection.Name)]
public class EmployeeConcurrencyTests(ApiFactory factory)
{
    private const string Url = "/api/employees";

    private readonly HttpClient _client = factory.CreateClient();

    [Theory]
    [InlineData("DELETE")]
    [InlineData("PUT")]
    public async Task Employee_deleted_by_another_request_before_saving_returns_404(string method)
    {
        var id = await CreateAsync();
        await using var api = CreateApi(beforeSave: employees => employees.Where(e => e.Id == id).ExecuteDeleteAsync());
        var request = new HttpRequestMessage(new HttpMethod(method), $"{Url}/{id}")
        {
            Content = method == "PUT" ? JsonContent.Create(Request("New Name")) : null
        };

        var response = await api.CreateClient().SendAsync(request);

        Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(404, problem.GetProperty("status").GetInt32());
        Assert.Equal($"Employee '{id}' was not found.", problem.GetProperty("detail").GetString());
        Assert.False(string.IsNullOrEmpty(problem.GetProperty("traceId").GetString()));

        // The late update must not bring the employee back.
        Assert.Equal(HttpStatusCode.NotFound, (await _client.GetAsync($"{Url}/{id}")).StatusCode);
    }

    // There is no conflict check: see "Known limitations" in the README.
    [Fact]
    public async Task Overlapping_updates_both_succeed_and_the_last_save_wins_for_each_changed_field()
    {
        var id = await CreateAsync();
        await using var api = CreateApi(beforeSave: employees => employees
            .Where(e => e.Id == id)
            .ExecuteUpdateAsync(setters => setters
                .SetProperty(e => e.FullName, "Other Name")
                .SetProperty(e => e.JobTitle, "Other Title")));

        var response = await api.CreateClient().PutAsJsonAsync($"{Url}/{id}", Request("New Name"));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var saved = await _client.GetFromJsonAsync<JsonElement>($"{Url}/{id}");
        Assert.Equal("New Name", saved.GetProperty("fullName").GetString());
        Assert.Equal("Other Title", saved.GetProperty("jobTitle").GetString());
    }

    [Fact]
    public async Task Other_database_errors_are_not_translated()
    {
        var id = await CreateAsync();
        await using var scope = factory.Services.CreateAsyncScope();
        var repository = scope.ServiceProvider.GetRequiredService<IEmployeeRepository>();
        var employee = new Employee(
            "Same Id", $"{Guid.NewGuid():N}@example.com", "Title", "Department", new DateOnly(2024, 1, 1), 1000m,
            EmployeeStatus.Active);
        repository.Add(employee);
        scope.ServiceProvider.GetRequiredService<EmployeePayrollDbContext>().Entry(employee)
            .Property(e => e.Id).CurrentValue = id;

        // The exact type, so neither "not found" nor "duplicate email" would pass.
        await Assert.ThrowsAsync<DbUpdateException>(() => repository.SaveChangesAsync(CancellationToken.None));
    }

    // Real parallel requests. The timing varies, so a run may not hit the overlap, but the result must always be the same.
    [Fact]
    public async Task Parallel_deletes_succeed_once_and_otherwise_return_404()
    {
        for (var round = 0; round < 5; round++)
        {
            var id = await CreateAsync();

            var responses = await Task.WhenAll(
                Enumerable.Range(0, 4).Select(_ => _client.DeleteAsync($"{Url}/{id}")));

            Assert.Equal(
                [HttpStatusCode.NoContent, HttpStatusCode.NotFound, HttpStatusCode.NotFound, HttpStatusCode.NotFound],
                responses.Select(response => response.StatusCode).Order());
        }
    }

    /// <summary>An API that runs <paramref name="beforeSave"/> on a separate connection just before each save.</summary>
    private WebApplicationFactory<Program> CreateApi(Func<IQueryable<Employee>, Task> beforeSave)
    {
        var interceptor = new BeforeSaveInterceptor(async () =>
        {
            await using var scope = factory.Services.CreateAsyncScope();
            await beforeSave(scope.ServiceProvider.GetRequiredService<EmployeePayrollDbContext>().Employees);
        });

        return factory.WithWebHostBuilder(builder => builder.ConfigureTestServices(services =>
            services.ConfigureDbContext<EmployeePayrollDbContext>(options => options.AddInterceptors(interceptor))));
    }

    private async Task<Guid> CreateAsync()
    {
        var response = await _client.PostAsJsonAsync(Url, Request("Test Person"));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    private static object Request(string fullName) => new
    {
        fullName,
        email = $"{Guid.NewGuid():N}@example.com",
        jobTitle = "Tester",
        department = "Testing",
        hireDate = "2024-02-29",
        baseMonthlySalary = 12500.55m,
        status = "Active"
    };

    private sealed class BeforeSaveInterceptor(Func<Task> action) : SaveChangesInterceptor
    {
        public override async ValueTask<InterceptionResult<int>> SavingChangesAsync(
            DbContextEventData eventData,
            InterceptionResult<int> result,
            CancellationToken cancellationToken = default)
        {
            await action();
            return result;
        }
    }
}
