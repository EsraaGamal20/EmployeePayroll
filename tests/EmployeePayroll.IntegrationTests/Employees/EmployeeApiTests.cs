using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using EmployeePayroll.Application.Employees;
using EmployeePayroll.Domain.Employees;
using EmployeePayroll.IntegrationTests.Infrastructure;
using Microsoft.Extensions.DependencyInjection;

namespace EmployeePayroll.IntegrationTests.Employees;

[Collection(ApiCollection.Name)]
public class EmployeeApiTests(ApiFactory factory)
{
    private const string Url = "/api/employees";

    private readonly HttpClient _client = factory.CreateClient();

    [Fact]
    public async Task Create_returns_201_with_the_location_of_the_new_employee()
    {
        var email = UniqueEmail();

        var response = await _client.PostAsJsonAsync(Url, Request(email: $" {email.ToUpperInvariant()} "));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        var created = await ReadJsonAsync(response);
        Assert.Equal(email, created.GetProperty("email").GetString());
        Assert.Equal("2024-02-29", created.GetProperty("hireDate").GetString());
        Assert.Equal(12500.55m, created.GetProperty("baseMonthlySalary").GetDecimal());
        Assert.Equal("Active", created.GetProperty("status").GetString());

        var location = response.Headers.Location!;
        Assert.Equal($"{Url}/{created.GetProperty("id").GetGuid()}", location.AbsolutePath);

        var fetched = await _client.GetAsync(location);
        Assert.Equal(HttpStatusCode.OK, fetched.StatusCode);
        Assert.Equal(created.GetRawText(), (await ReadJsonAsync(fetched)).GetRawText());
    }

    [Fact]
    public async Task Update_returns_200_and_saves_every_field()
    {
        var id = await CreateAsync();
        var email = UniqueEmail();

        var response = await _client.PutAsJsonAsync($"{Url}/{id}", new
        {
            fullName = "New Name",
            email,
            jobTitle = "New Title",
            department = "New Department",
            hireDate = "2020-01-02",
            baseMonthlySalary = 999.99m,
            status = "Inactive"
        });

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var saved = await ReadJsonAsync(await _client.GetAsync($"{Url}/{id}"));
        Assert.Equal("New Name", saved.GetProperty("fullName").GetString());
        Assert.Equal(email, saved.GetProperty("email").GetString());
        Assert.Equal("New Title", saved.GetProperty("jobTitle").GetString());
        Assert.Equal("New Department", saved.GetProperty("department").GetString());
        Assert.Equal("2020-01-02", saved.GetProperty("hireDate").GetString());
        Assert.Equal(999.99m, saved.GetProperty("baseMonthlySalary").GetDecimal());
        Assert.Equal("Inactive", saved.GetProperty("status").GetString());
    }

    [Fact]
    public async Task Update_can_keep_the_same_email()
    {
        var email = UniqueEmail();
        var id = await CreateAsync(email: email);

        var response = await _client.PutAsJsonAsync($"{Url}/{id}", Request(email: email));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
    }

    [Fact]
    public async Task Delete_returns_204_and_removes_the_employee()
    {
        var id = await CreateAsync();

        var response = await _client.DeleteAsync($"{Url}/{id}");

        Assert.Equal(HttpStatusCode.NoContent, response.StatusCode);
        Assert.Empty(await response.Content.ReadAsStringAsync());
        Assert.Equal(HttpStatusCode.NotFound, (await _client.GetAsync($"{Url}/{id}")).StatusCode);
    }

    [Fact]
    public async Task List_combines_filters_and_pages_by_name()
    {
        // A department used by no other test keeps this list independent of their data.
        var department = $"Dept {Guid.NewGuid():N}";
        await CreateAsync("Sara Zaki", department);
        await CreateAsync("Sara Amin", department);
        await CreateAsync("Sara Mounir", department);
        await CreateAsync("Sara Gone", department, status: "Inactive");
        await CreateAsync("Ali Other", department);

        var response = await _client.GetAsync(
            $"{Url}?search=sara&department={department}&status=Active&page=2&pageSize=2");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var page = await ReadJsonAsync(response);
        var employee = Assert.Single(page.GetProperty("items").EnumerateArray());
        Assert.Equal("Sara Zaki", employee.GetProperty("fullName").GetString());
        Assert.Equal(2, page.GetProperty("page").GetInt32());
        Assert.Equal(2, page.GetProperty("pageSize").GetInt32());
        Assert.Equal(3, page.GetProperty("totalCount").GetInt32());
        Assert.Equal(2, page.GetProperty("totalPages").GetInt32());
    }

    [Theory]
    [InlineData("page=0", "page")]
    [InlineData("pageSize=101", "pageSize")]
    [InlineData("page=abc", "page")]
    [InlineData("status=Unknown", "status")]
    public async Task Invalid_list_query_returns_400(string query, string field)
    {
        var response = await _client.GetAsync($"{Url}?{query}");

        await AssertInvalidFieldsAsync(response, field);
    }

    [Fact]
    public async Task Missing_fields_are_all_reported()
    {
        var response = await _client.PostAsync(Url, JsonBody("{}"));

        await AssertInvalidFieldsAsync(
            response, "fullName", "email", "jobTitle", "department", "hireDate", "baseMonthlySalary", "status");
    }

    [Theory]
    [InlineData("""{ "hireDate": "not a date" }""", "hireDate")]
    [InlineData("""{ "status": "Unknown" }""", "status")]
    [InlineData("""{ "status": 1 }""", "status")]
    [InlineData("""{ "baseMonthlySalary": "1000" }""", "baseMonthlySalary")]
    [InlineData("""{ "FullName": 5 }""", "fullName")]
    [InlineData("""{ "fullName": """, "fullName")]
    [InlineData("not json", "")]
    [InlineData("null", "")]
    [InlineData("", "")]
    public async Task Unreadable_body_uses_the_validation_error_format(string body, string field)
    {
        var response = await _client.PostAsync(Url, JsonBody(body));

        await AssertInvalidFieldsAsync(response, field);
        Assert.DoesNotContain("System.", await response.Content.ReadAsStringAsync());
    }

    [Fact]
    public async Task Invalid_update_returns_400()
    {
        var id = await CreateAsync();

        var response = await _client.PutAsJsonAsync($"{Url}/{id}", Request(email: "not-an-email"));

        await AssertInvalidFieldsAsync(response, "email");
    }

    [Fact]
    public async Task Unknown_employee_returns_404()
    {
        var url = $"{Url}/{Guid.NewGuid()}";

        await AssertProblemAsync(await _client.GetAsync(url), HttpStatusCode.NotFound);
        await AssertProblemAsync(await _client.PutAsJsonAsync(url, Request()), HttpStatusCode.NotFound);
        await AssertProblemAsync(await _client.DeleteAsync(url), HttpStatusCode.NotFound);
    }

    [Fact]
    public async Task Duplicate_email_returns_409_on_create_and_update()
    {
        var email = UniqueEmail();
        await CreateAsync(email: email);
        var otherId = await CreateAsync();
        var duplicate = Request(email: email.ToUpperInvariant());

        await AssertProblemAsync(await _client.PostAsJsonAsync(Url, duplicate), HttpStatusCode.Conflict);
        await AssertProblemAsync(
            await _client.PutAsJsonAsync($"{Url}/{otherId}", duplicate), HttpStatusCode.Conflict);
    }

    // The service check normally catches duplicates first, so this test skips it and saves directly.
    [Fact]
    public async Task Unique_index_rejects_a_duplicate_email_the_service_check_missed()
    {
        var email = UniqueEmail();
        await CreateAsync(email: email);

        await using var scope = factory.Services.CreateAsyncScope();
        var repository = scope.ServiceProvider.GetRequiredService<IEmployeeRepository>();
        repository.Add(new Employee(
            "Second Person", email, "Title", "Department", new DateOnly(2024, 1, 1), 1000m, EmployeeStatus.Active));

        await Assert.ThrowsAsync<DuplicateEmailException>(() => repository.SaveChangesAsync(CancellationToken.None));
    }

    private async Task<Guid> CreateAsync(
        string fullName = "Test Person",
        string department = "Testing",
        string? email = null,
        string status = "Active")
    {
        var response = await _client.PostAsJsonAsync(Url, Request(fullName, department, email, status));

        Assert.Equal(HttpStatusCode.Created, response.StatusCode);
        return (await ReadJsonAsync(response)).GetProperty("id").GetGuid();
    }

    // Anonymous JSON instead of the API's own types, so a change to the public contract breaks these tests.
    private static object Request(
        string fullName = "Test Person",
        string department = "Testing",
        string? email = null,
        string status = "Active") => new
    {
        fullName,
        email = email ?? UniqueEmail(),
        jobTitle = "Tester",
        department,
        hireDate = "2024-02-29",
        baseMonthlySalary = 12500.55m,
        status
    };

    private static string UniqueEmail() => $"{Guid.NewGuid():N}@example.com";

    private static StringContent JsonBody(string json) => new(json, Encoding.UTF8, "application/json");

    private static async Task<JsonElement> ReadJsonAsync(HttpResponseMessage response) =>
        await response.Content.ReadFromJsonAsync<JsonElement>();

    private static async Task<JsonElement> AssertProblemAsync(HttpResponseMessage response, HttpStatusCode status)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        var problem = await ReadJsonAsync(response);
        Assert.Equal((int)status, problem.GetProperty("status").GetInt32());
        Assert.False(string.IsNullOrEmpty(problem.GetProperty("title").GetString()));
        Assert.False(string.IsNullOrEmpty(problem.GetProperty("type").GetString()));
        Assert.False(string.IsNullOrEmpty(problem.GetProperty("traceId").GetString()));
        return problem;
    }

    private static async Task AssertInvalidFieldsAsync(HttpResponseMessage response, params string[] fields)
    {
        var problem = await AssertProblemAsync(response, HttpStatusCode.BadRequest);

        Assert.Equal("One or more validation errors occurred.", problem.GetProperty("title").GetString());
        Assert.Equal(
            fields.Order(),
            problem.GetProperty("errors").EnumerateObject().Select(error => error.Name).Order());
    }
}
