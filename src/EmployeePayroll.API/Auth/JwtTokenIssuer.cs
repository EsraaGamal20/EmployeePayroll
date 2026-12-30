using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace EmployeePayroll.API.Auth;

/// <summary>Creates the signed tokens that <see cref="AuthConfiguration"/> configures the API to accept.</summary>
public class JwtTokenIssuer(AuthSettings settings, TimeProvider timeProvider)
{
    public LoginResponse Issue()
    {
        // JWT times are whole seconds. Rounding first keeps the response equal to the token.
        var issuedAt = DateTimeOffset.FromUnixTimeSeconds(timeProvider.GetUtcNow().ToUnixTimeSeconds());
        var expiresAt = issuedAt + settings.TokenLifetime;

        var token = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = settings.Issuer,
            Audience = settings.Audience,
            IssuedAt = issuedAt.UtcDateTime,
            NotBefore = issuedAt.UtcDateTime,
            Expires = expiresAt.UtcDateTime,
            Claims = new Dictionary<string, object> { [JwtRegisteredClaimNames.Sub] = settings.AdminEmail },
            SigningCredentials = new SigningCredentials(
                new SymmetricSecurityKey(settings.SigningKey), SecurityAlgorithms.HmacSha256)
        });

        return new LoginResponse { AccessToken = token, ExpiresAt = expiresAt };
    }
}
