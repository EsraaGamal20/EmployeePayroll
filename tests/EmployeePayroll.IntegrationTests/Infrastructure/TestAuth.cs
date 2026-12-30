using System.Net.Http.Headers;
using System.Security.Cryptography;
using EmployeePayroll.API.Auth;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace EmployeePayroll.IntegrationTests.Infrastructure;

/// <summary>
/// The admin account and signing key used only by the tests. The key and the hash are new in every run,
/// and User Secrets are never read, because the test API does not run in Development.
/// </summary>
public static class TestAuth
{
    public const string AdminEmail = "admin@example.test";
    public const string AdminPassword = "Only for tests 1!";

    private const string Issuer = "test-issuer";
    private const string Audience = "test-audience";

    // Longer than the required 32 bytes, because the test of another algorithm (HS384) needs at least 48.
    private static readonly byte[] SigningKey = RandomNumberGenerator.GetBytes(64);

    public static IReadOnlyDictionary<string, string> Settings { get; } = new Dictionary<string, string>
    {
        [AuthSettings.IssuerKey] = Issuer,
        [AuthSettings.AudienceKey] = Audience,
        [AuthSettings.ExpirationMinutesKey] = "60",
        [AuthSettings.SigningKeyKey] = Convert.ToBase64String(SigningKey),
        [AuthSettings.AdminEmailKey] = AdminEmail,
        [AuthSettings.AdminPasswordHashKey] = API.Auth.AdminPassword.Hash(AdminPassword)
    };

    /// <summary>
    /// Creates a token without the API's own code. It is valid unless an argument makes it invalid.
    /// </summary>
    public static string CreateToken(
        string issuer = Issuer,
        string audience = Audience,
        TimeSpan? expiresIn = null,
        byte[]? signingKey = null,
        string algorithm = SecurityAlgorithms.HmacSha256)
    {
        var expires = DateTime.UtcNow + (expiresIn ?? TimeSpan.FromMinutes(10));

        return new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = issuer,
            Audience = audience,
            NotBefore = expires.AddHours(-1),
            IssuedAt = expires.AddHours(-1),
            Expires = expires,
            SigningCredentials = new SigningCredentials(new SymmetricSecurityKey(signingKey ?? SigningKey), algorithm)
        });
    }

    public static HttpClient UseToken(this HttpClient client, string token)
    {
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    public static HttpClient LogOut(this HttpClient client)
    {
        client.DefaultRequestHeaders.Authorization = null;
        return client;
    }
}
