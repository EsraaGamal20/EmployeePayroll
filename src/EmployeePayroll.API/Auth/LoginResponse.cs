namespace EmployeePayroll.API.Auth;

// A class and not a record, so that logging the response cannot print the token.
public class LoginResponse
{
    /// <summary>The JWT to send in the header "Authorization: Bearer {accessToken}".</summary>
    public required string AccessToken { get; init; }

    /// <summary>When the token stops working, in UTC.</summary>
    public required DateTimeOffset ExpiresAt { get; init; }
}
