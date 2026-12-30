using System.ComponentModel.DataAnnotations;

namespace EmployeePayroll.API.Auth;

// A class and not a record: ASP.NET Core can log action arguments, and a record would print the password.
public class LoginRequest
{
    /// <summary>Required. The admin's email, ignoring case.</summary>
    [Required(ErrorMessage = "'Email' must not be empty.")]
    [MaxLength(254, ErrorMessage = "'Email' must be 254 characters or fewer.")]
    public string? Email { get; init; }

    /// <summary>Required.</summary>
    [Required(ErrorMessage = "'Password' must not be empty.")]
    [MaxLength(AdminPassword.MaxLength, ErrorMessage = "'Password' must be 128 characters or fewer.")]
    public string? Password { get; init; }
}
