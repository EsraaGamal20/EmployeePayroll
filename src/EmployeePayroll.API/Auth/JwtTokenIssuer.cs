using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace EmployeePayroll.API.Auth;

/// <summary>Creates the signed tokens that <see cref="AuthConfiguration"/> configures the API to accept.</summary>
public class JwtTokenIssuer(IOptions<JwtOptions> jwtOptions, IOptions<AdminOptions> admin, TimeProvider timeProvider)
{
    public LoginResponse Issue()
    {
        var jwt = jwtOptions.Value;

        // JWT times are whole seconds. Rounding first keeps the response equal to the token.
        var issuedAt = DateTimeOffset.FromUnixTimeSeconds(timeProvider.GetUtcNow().ToUnixTimeSeconds());
        var expiresAt = issuedAt.AddMinutes(jwt.ExpirationMinutes);

        var token = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
        {
            Issuer = jwt.Issuer,
            Audience = jwt.Audience,
            IssuedAt = issuedAt.UtcDateTime,
            NotBefore = issuedAt.UtcDateTime,
            Expires = expiresAt.UtcDateTime,
            Claims = new Dictionary<string, object> { [JwtRegisteredClaimNames.Sub] = admin.Value.Email },
            SigningCredentials = new SigningCredentials(jwt.GetSecurityKey(), SecurityAlgorithms.HmacSha256)
        });

        return new LoginResponse { AccessToken = token, ExpiresAt = expiresAt };
    }
}
