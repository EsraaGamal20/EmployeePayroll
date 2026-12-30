using System.Globalization;
using System.Net.Mail;

namespace EmployeePayroll.API.Auth;

/// <summary>
/// The validated admin account and JWT settings. This is a class and not a record,
/// because a record's ToString would include the secrets.
/// </summary>
public sealed class AuthSettings
{
    public const string IssuerKey = "Jwt:Issuer";
    public const string AudienceKey = "Jwt:Audience";
    public const string ExpirationMinutesKey = "Jwt:ExpirationMinutes";
    public const string SigningKeyKey = "Jwt:SigningKey";
    public const string AdminEmailKey = "Admin:Email";
    public const string AdminPasswordHashKey = "Admin:PasswordHash";

    private const int MinSigningKeyBytes = 32;

    // 32 random bytes have about 30 different values, and fewer than 16 practically never.
    private const int MinDifferentSigningKeyBytes = 16;

    // The longest email the login endpoint accepts.
    private const int MaxEmailLength = 254;
    private const int MaxExpirationMinutes = 60;

    private AuthSettings()
    {
    }

    public required string Issuer { get; init; }

    public required string Audience { get; init; }

    public required TimeSpan TokenLifetime { get; init; }

    public required byte[] SigningKey { get; init; }

    public required string AdminEmail { get; init; }

    public required string AdminPasswordHash { get; init; }

    /// <summary>Reads the settings. The error lists every problem, but never a configured value.</summary>
    /// <exception cref="InvalidOperationException">A setting is missing or invalid.</exception>
    public static AuthSettings Load(IConfiguration configuration)
    {
        var problems = new List<string>();

        var issuer = Read(IssuerKey);
        var audience = Read(AudienceKey);
        var expiration = Read(ExpirationMinutesKey);
        var signingKeyText = Read(SigningKeyKey);
        var adminEmail = Read(AdminEmailKey);
        var adminPasswordHash = Read(AdminPasswordHashKey);

        var isWholeNumber = int.TryParse(
            expiration, NumberStyles.None, CultureInfo.InvariantCulture, out var expirationMinutes);
        if (expiration is not null && (!isWholeNumber || expirationMinutes is < 1 or > MaxExpirationMinutes))
        {
            problems.Add($"'{ExpirationMinutesKey}' must be a whole number from 1 to {MaxExpirationMinutes}.");
        }

        var signingKey = DecodeBase64(signingKeyText);
        if (signingKeyText is not null && signingKey is not { Length: >= MinSigningKeyBytes })
        {
            problems.Add($"'{SigningKeyKey}' must be at least {MinSigningKeyBytes} random bytes, encoded as Base64.");
        }
        else if (signingKey is not null && signingKey.Distinct().Count() < MinDifferentSigningKeyBytes)
        {
            // This catches placeholders such as all zeros. It cannot prove that a key is random.
            problems.Add($"'{SigningKeyKey}' repeats the same few bytes, so it is easy to guess. Generate a random key.");
        }

        if (adminEmail is not null && !IsPlainEmail(adminEmail))
        {
            problems.Add($"'{AdminEmailKey}' is not a valid email address. Enter only the address, such as admin@example.com.");
        }

        if (adminPasswordHash is not null && !AdminPassword.IsValidHash(adminPasswordHash))
        {
            problems.Add($"'{AdminPasswordHashKey}' is not a hash created by the '{HashPasswordCommand.Name}' command.");
        }

        if (problems.Count > 0)
        {
            throw new InvalidOperationException(
                "The authentication configuration is invalid. See 'Authentication configuration' in the README. " +
                string.Join(' ', problems));
        }

        return new AuthSettings
        {
            Issuer = issuer!,
            Audience = audience!,
            TokenLifetime = TimeSpan.FromMinutes(expirationMinutes),
            SigningKey = signingKey!,
            AdminEmail = adminEmail!,
            AdminPasswordHash = adminPasswordHash!
        };

        string? Read(string key)
        {
            var value = configuration[key];
            if (!string.IsNullOrWhiteSpace(value))
            {
                return value.Trim();
            }

            problems.Add($"'{key}' is missing.");
            return null;
        }
    }

    // MailAddress also accepts forms such as "Admin <admin@example.com>", which nobody would type to log in.
    private static bool IsPlainEmail(string value) =>
        value.Length <= MaxEmailLength
        && MailAddress.TryCreate(value, out var address)
        && address.Address == value;

    private static byte[]? DecodeBase64(string? value)
    {
        if (value is null)
        {
            return null;
        }

        var buffer = new byte[value.Length];
        return Convert.TryFromBase64String(value, buffer, out var length) ? buffer[..length] : null;
    }
}
