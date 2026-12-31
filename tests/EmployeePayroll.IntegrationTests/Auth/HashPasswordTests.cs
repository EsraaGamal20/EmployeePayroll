using System.Diagnostics;
using EmployeePayroll.API.Auth;
using EmployeePayroll.IntegrationTests.Infrastructure;
using Microsoft.Extensions.Options;

namespace EmployeePayroll.IntegrationTests.Auth;

public class HashPasswordTests
{
    // Created before the authentication code was simplified. Hashes that are already configured must keep working.
    private const string ExistingHash =
        "AQAAAAIAAzRQAAAAEGt3a+hrx/PB6AtRNEQ05tBYnCzpXpwxREY90n7YwKxMdT0Bjoh1AQTYGRMN2NN6nA==";

    [Fact]
    public void Existing_hash_still_works()
    {
        AssertMatchesOnlyTheTestPassword(ExistingHash);
    }

    [Fact]
    public async Task Command_writes_only_the_hash_to_the_output()
    {
        var (exitCode, output, messages) = await RunCommandAsync(TestAuth.AdminPassword);

        Assert.Equal(0, exitCode);
        AssertMatchesOnlyTheTestPassword(output.TrimEnd());
        Assert.Equal("Password: ", messages);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(129)]
    public async Task Command_rejects_a_password_that_cannot_be_used_to_log_in(int length)
    {
        var (exitCode, output, messages) = await RunCommandAsync(new string('a', length));

        Assert.Equal(1, exitCode);
        Assert.Empty(output);
        Assert.Contains("1 to 128 characters", messages);
    }

    private static void AssertMatchesOnlyTheTestPassword(string hash)
    {
        var authenticator = new AdminAuthenticator(
            Options.Create(new AdminOptions { Email = TestAuth.AdminEmail, PasswordHash = hash }));

        Assert.True(authenticator.IsValid(TestAuth.AdminEmail, TestAuth.AdminPassword));
        Assert.False(authenticator.IsValid(TestAuth.AdminEmail, TestAuth.AdminPassword + "x"));
    }

    private static async Task<(int ExitCode, string Output, string Messages)> RunCommandAsync(string password)
    {
        using var process = Process.Start(new ProcessStartInfo("dotnet", [typeof(Program).Assembly.Location, "hash-password"])
        {
            RedirectStandardInput = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true
        })!;

        await process.StandardInput.WriteLineAsync(password);
        process.StandardInput.Close();
        var output = process.StandardOutput.ReadToEndAsync();
        var messages = process.StandardError.ReadToEndAsync();
        await process.WaitForExitAsync();

        return (process.ExitCode, await output, await messages);
    }
}
