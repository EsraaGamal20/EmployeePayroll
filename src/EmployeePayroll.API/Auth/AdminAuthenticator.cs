using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.Options;

namespace EmployeePayroll.API.Auth;

/// <summary>Checks login details against the one configured admin account.</summary>
public class AdminAuthenticator(IOptions<AdminOptions> options)
{
    // OWASP's recommendation for PBKDF2 with HMAC-SHA512. The framework's default is 100,000.
    private static readonly PasswordHasher<object> Hasher = new(
        Options.Create(new PasswordHasherOptions { IterationCount = 210_000 }));

    // The hasher requires a user but does not use it.
    private static readonly object NoUser = new();

    public static string HashPassword(string password) => Hasher.HashPassword(NoUser, password);

    public bool IsValid(string email, string password)
    {
        var admin = options.Value;

        // The slow password check always runs, so the response time does not reveal whether the email is right.
        var isPasswordValid = Hasher.VerifyHashedPassword(NoUser, admin.PasswordHash, password)
            != PasswordVerificationResult.Failed;

        return isPasswordValid && string.Equals(email.Trim(), admin.Email, StringComparison.OrdinalIgnoreCase);
    }
}
