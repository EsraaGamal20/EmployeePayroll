using System.Security.Cryptography;
using EmployeePayroll.API.Auth;
using EmployeePayroll.IntegrationTests.Infrastructure;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;

namespace EmployeePayroll.IntegrationTests.Auth;

/// <summary>Runs the validation that the API runs at startup. No database is used.</summary>
public class AuthOptionsTests
{
    public static TheoryData<string> AllKeys => [.. TestAuth.Settings.Keys];

    [Theory]
    [InlineData(32)]
    [InlineData(48)]
    [InlineData(64)]
    public void Valid_settings_with_a_random_signing_key_are_accepted(int length)
    {
        Validate(("Jwt:SigningKey", Convert.ToBase64String(RandomNumberGenerator.GetBytes(length))));
    }

    [Theory]
    [MemberData(nameof(AllKeys))]
    public void Every_setting_is_required(string key)
    {
        Assert.Contains(NameOf(key), GetError((key, null)));
        Assert.Contains(NameOf(key), GetError((key, " ")));
    }

    [Theory]
    [InlineData(null)]
    [InlineData("")]
    [InlineData("not base64 at all, but longer than 32 characters")]
    [InlineData("MDEyMzQ1Njc4OTAxMjM0NTY3ODkwMTIzNDU2Nzg5MA==")] // 31 bytes
    [InlineData("MDEyMzQ1Njc4OTAxMjM0NTY3ODkwMTIzNDU2Nzg5MDE")] // 32 bytes, "=" missing
    public void Invalid_signing_key_is_reported_without_repeating_it(string? value)
    {
        var error = GetError(("Jwt:SigningKey", value));

        Assert.Contains("'Jwt:SigningKey' must be at least 32 random bytes, encoded as Base64.", error);
        if (!string.IsNullOrEmpty(value))
        {
            Assert.DoesNotContain(value, error);
        }
    }

    [Theory]
    [InlineData("Jwt:ExpirationMinutes", "0")]
    [InlineData("Jwt:ExpirationMinutes", "-5")]
    [InlineData("Jwt:ExpirationMinutes", "61")]
    [InlineData("Jwt:ExpirationMinutes", "1.5")]
    [InlineData("Jwt:ExpirationMinutes", "an hour")]
    [InlineData("Admin:Email", "admin")]
    [InlineData("Admin:Email", "@example.test")]
    [InlineData("Admin:Email", "admin@example.test, other@example.test")]
    [InlineData("Admin:Email", "admin@example.test;other@example.test")]
    [InlineData("Admin:PasswordHash", "a plain-text password")]
    public void Invalid_value_is_reported_without_repeating_a_secret(string key, string value)
    {
        var error = GetError((key, value));

        Assert.Contains(NameOf(key), error);
        if (key.StartsWith("Admin:", StringComparison.Ordinal))
        {
            Assert.DoesNotContain($"'{value}'", error);
        }

        if (key == "Admin:PasswordHash")
        {
            Assert.DoesNotContain(value, error);
        }
    }

    [Fact]
    public void All_problems_are_reported_together()
    {
        var error = GetError(("Jwt:SigningKey", null), ("Jwt:Issuer", null), ("Admin:Email", "admin"));

        Assert.Contains("'Jwt:SigningKey'", error);
        Assert.Contains("'Issuer'", error);
        Assert.Contains("'Email'", error);
    }

    private static string NameOf(string key) => key.Split(':')[1];

    /// <summary>The whole exception, as the API prints it when it stops.</summary>
    private static string GetError(params (string Key, string? Value)[] changes)
    {
        var exception = Record.Exception(() => Validate(changes));

        Assert.NotNull(exception);
        return exception.ToString();
    }

    private static void Validate(params (string Key, string? Value)[] changes)
    {
        var values = TestAuth.Settings.ToDictionary(setting => setting.Key, setting => (string?)setting.Value);
        foreach (var (key, value) in changes)
        {
            if (value is null)
            {
                values.Remove(key);
            }
            else
            {
                values[key] = value;
            }
        }

        using var services = new ServiceCollection()
            .AddSingleton<IConfiguration>(new ConfigurationBuilder().AddInMemoryCollection(values).Build())
            .AddConfiguredAuthentication()
            .BuildServiceProvider();

        services.GetRequiredService<IStartupValidator>().Validate();
    }
}
