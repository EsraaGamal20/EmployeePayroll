using System.ComponentModel.DataAnnotations;
using Microsoft.IdentityModel.Tokens;

namespace EmployeePayroll.API.Auth;

// Classes and not records, because a record's ToString would include the secrets.
public class JwtOptions
{
    [Required]
    public string Issuer { get; init; } = "";

    [Required]
    public string Audience { get; init; } = "";

    [Range(1, 60)]
    public int ExpirationMinutes { get; init; }

    /// <summary>At least 32 random bytes as Base64. <see cref="AuthConfiguration"/> checks it at startup.</summary>
    // A string and not a byte[], because the error for a byte[] that cannot be read includes the value.
    public string SigningKey { get; init; } = "";

    public SymmetricSecurityKey GetSecurityKey() => new(Convert.FromBase64String(SigningKey));
}

public class AdminOptions
{
    [Required, EmailAddress]
    public string Email { get; init; } = "";

    /// <summary>The output of the "hash-password" command.</summary>
    [Required, Base64String]
    public string PasswordHash { get; init; } = "";
}
