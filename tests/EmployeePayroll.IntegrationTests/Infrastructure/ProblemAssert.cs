using System.Net;
using System.Net.Http.Json;
using System.Text.Json;

namespace EmployeePayroll.IntegrationTests.Infrastructure;

public static class ProblemAssert
{
    /// <summary>Checks the status and the Problem Details fields that every error has, and returns the body.</summary>
    public static async Task<JsonElement> HasStatusAsync(HttpResponseMessage response, HttpStatusCode status)
    {
        Assert.Equal(status, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal((int)status, problem.GetProperty("status").GetInt32());
        Assert.False(string.IsNullOrEmpty(problem.GetProperty("title").GetString()));
        Assert.False(string.IsNullOrEmpty(problem.GetProperty("type").GetString()));
        Assert.False(string.IsNullOrEmpty(problem.GetProperty("traceId").GetString()));
        return problem;
    }
}
