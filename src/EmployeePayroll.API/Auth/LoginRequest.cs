using System.ComponentModel.DataAnnotations;

namespace EmployeePayroll.API.Auth;

// A class and not a record: ASP.NET Core can log action arguments, and a record would print the password.
public class LoginRequest
{
    public const int EmailMaxLength = 254;
    public const int PasswordMaxLength = 128;

    /// <summary>Required. The admin's email, ignoring case.</summary>
    [Required(ErrorMessage = "'Email' must not be empty.")]
    [MaxLength(EmailMaxLength, ErrorMessage = "'Email' must be {1} characters or fewer.")]
    public string? Email { get; init; }

    /// <summary>Required.</summary>
    [Required(ErrorMessage = "'Password' must not be empty.")]
    [MaxLength(PasswordMaxLength, ErrorMessage = "'Password' must be {1} characters or fewer.")]
    public string? Password { get; init; }
}
