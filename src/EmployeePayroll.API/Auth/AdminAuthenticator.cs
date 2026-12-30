namespace EmployeePayroll.API.Auth;

/// <summary>Checks login details against the one configured admin account.</summary>
public class AdminAuthenticator(AuthSettings settings)
{
    public bool IsValid(string email, string password)
    {
        // The slow password check always runs, so the response time does not reveal whether the email is right.
        var isPasswordValid = AdminPassword.Verify(settings.AdminPasswordHash, password);
        var isEmailValid = string.Equals(email.Trim(), settings.AdminEmail, StringComparison.OrdinalIgnoreCase);

        return isEmailValid && isPasswordValid;
    }
}
