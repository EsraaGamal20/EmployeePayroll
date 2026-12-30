using System.Security.Cryptography;
using EmployeePayroll.API.Auth;
using EmployeePayroll.IntegrationTests.Infrastructure;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.Options;

namespace EmployeePayroll.IntegrationTests.Auth;

/// <summary>Checks the startup validation. No database is used.</summary>
public class AuthSettingsTests
{
    public static TheoryData<string> AllKeys => [.. TestAuth.Settings.Keys];

    [Fact]
    public void Valid_settings_are_loaded()
    {
        var signingKey = RandomNumberGenerator.GetBytes(32);

        var settings = Load((AuthSettings.SigningKeyKey, Convert.ToBase64String(signingKey)));

        Assert.Equal(TimeSpan.FromMinutes(60), settings.TokenLifetime);
        Assert.Equal(TestAuth.AdminEmail, settings.AdminEmail);
        Assert.Equal(signingKey, settings.SigningKey);
    }

    [Theory]
    [MemberData(nameof(AllKeys))]
    public void Every_setting_is_required(string key)
    {
        Assert.Contains($"'{key}' is missing.", LoadError((key, null)));
        Assert.Contains($"'{key}' is missing.", LoadError((key, " ")));
    }

    [Theory]
    [InlineData(AuthSettings.ExpirationMinutesKey, "0")]
    [InlineData(AuthSettings.ExpirationMinutesKey, "-5")]
    [InlineData(AuthSettings.ExpirationMinutesKey, "61")]
    [InlineData(AuthSettings.ExpirationMinutesKey, "1.5")]
    [InlineData(AuthSettings.ExpirationMinutesKey, "an hour")]
    [InlineData(AuthSettings.SigningKeyKey, "not base64 at all, but longer than 32 characters")]
    [InlineData(AuthSettings.SigningKeyKey, "MDEyMzQ1Njc4OTAxMjM0NTY3ODkwMTIzNDU2Nzg5MA==")] // 31 bytes
    [InlineData(AuthSettings.SigningKeyKey, "MDEyMzQ1Njc4OTAxMjM0NTY3ODkwMTIzNDU2Nzg5MDE")] // 32 bytes, "=" missing
    [InlineData(AuthSettings.AdminEmailKey, "admin")]
    [InlineData(AuthSettings.AdminEmailKey, "@example.test")]
    [InlineData(AuthSettings.AdminEmailKey, "Admin <admin@example.test>")]
    [InlineData(AuthSettings.AdminEmailKey, "<admin@example.test>")]
    [InlineData(AuthSettings.AdminEmailKey, "admin@example.test, other@example.test")]
    [InlineData(AuthSettings.AdminEmailKey, "admin@example.test;other@example.test")]
    [InlineData(AuthSettings.AdminPasswordHashKey, "a plain-text password")]
    [InlineData(AuthSettings.AdminPasswordHashKey, "MDEyMzQ1Njc4OTAxMjM0NTY3ODkwMTIzNDU2Nzg5MA==")]
    public void Invalid_value_is_reported_without_repeating_it(string key, string value)
    {
        var error = LoadError((key, value));

        Assert.Contains($"'{key}'", error);
        if (key is AuthSettings.SigningKeyKey or AuthSettings.AdminPasswordHashKey)
        {
            Assert.DoesNotContain(value, error);
        }
        else if (key == AuthSettings.AdminEmailKey)
        {
            Assert.DoesNotContain($"{value}'", error);
        }
    }

    [Fact]
    public void Email_that_is_too_long_for_the_login_endpoint_is_rejected()
    {
        var email = $"{new string('a', 243)}@example.com"; // 255 characters

        Assert.Contains($"'{AuthSettings.AdminEmailKey}'", LoadError((AuthSettings.AdminEmailKey, email)));
    }

    [Theory]
    [InlineData(32, 1)] // One repeated byte
    [InlineData(64, 1)]
    [InlineData(32, 2)] // Two alternating bytes
    [InlineData(64, 15)]
    public void Signing_key_that_repeats_a_few_bytes_is_rejected(int length, int differentBytes)
    {
        foreach (var firstByte in new[] { 0, 0x41 })
        {
            var key = Enumerable.Range(0, length).Select(i => (byte)(firstByte + (i % differentBytes))).ToArray();
            var encoded = Convert.ToBase64String(key);

            var error = LoadError((AuthSettings.SigningKeyKey, encoded));

            Assert.Contains($"'{AuthSettings.SigningKeyKey}' repeats the same few bytes", error);
            Assert.DoesNotContain(encoded, error);
        }
    }

    [Theory]
    [InlineData(32)]
    [InlineData(48)]
    [InlineData(64)]
    public void Random_signing_key_is_accepted(int length)
    {
        var key = RandomNumberGenerator.GetBytes(length);

        Assert.Equal(key, Load((AuthSettings.SigningKeyKey, Convert.ToBase64String(key))).SigningKey);
    }

    [Theory]
    [InlineData(0, 0x02)] // Unknown format
    [InlineData(4, 0x01)] // Weaker algorithm
    [InlineData(5, 0xFF)] // Billions of iterations
    [InlineData(12, 0xC8)] // Salt longer than the hash itself
    [InlineData(12, 0x08)] // Salt shorter than the hasher creates
    public void Hash_with_a_damaged_header_is_rejected(int position, byte value)
    {
        var hash = Convert.FromBase64String(AdminPassword.Hash("a test password"));
        hash[position] = value;
        var damaged = Convert.ToBase64String(hash);

        var error = LoadError((AuthSettings.AdminPasswordHashKey, damaged));

        Assert.Contains($"'{AuthSettings.AdminPasswordHashKey}'", error);
        Assert.DoesNotContain(damaged, error);
    }

    [Fact]
    public void Shortened_hash_is_rejected()
    {
        var shortened = AdminPassword.Hash("a test password")[..^4];

        Assert.Contains($"'{AuthSettings.AdminPasswordHashKey}'", LoadError((AuthSettings.AdminPasswordHashKey, shortened)));
    }

    [Fact]
    public void Hash_with_too_few_iterations_is_rejected()
    {
        var weakHasher = new PasswordHasher<object>(
            Options.Create(new PasswordHasherOptions { IterationCount = 1000 }));

        var error = LoadError((AuthSettings.AdminPasswordHashKey, weakHasher.HashPassword(new object(), "password")));

        Assert.Contains($"'{AuthSettings.AdminPasswordHashKey}'", error);
    }

    [Fact]
    public void All_problems_are_reported_together()
    {
        var error = LoadError((AuthSettings.SigningKeyKey, null), (AuthSettings.AdminEmailKey, "admin"));

        Assert.Contains($"'{AuthSettings.SigningKeyKey}' is missing.", error);
        Assert.Contains($"'{AuthSettings.AdminEmailKey}' is not a valid email address.", error);
    }

    private static string LoadError(params (string Key, string? Value)[] changes) =>
        Assert.Throws<InvalidOperationException>(() => Load(changes)).Message;

    private static AuthSettings Load(params (string Key, string? Value)[] changes)
    {
        var values = TestAuth.Settings.ToDictionary(setting => setting.Key, setting => (string?)setting.Value);
        foreach (var (key, value) in changes)
        {
            values[key] = value;
        }

        return AuthSettings.Load(new ConfigurationBuilder().AddInMemoryCollection(values).Build());
    }
}
