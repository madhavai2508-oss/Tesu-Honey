using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace Tesu.Infrastructure.Security;

public sealed record IssuedTokens(string AccessToken, string RefreshToken, DateTime AccessExpiresUtc);

/// <summary>
/// Issues the short-lived access tokens. Refresh tokens are opaque random strings
/// stored hashed in SQL, not JWTs — that is what makes "sign this person out
/// everywhere" possible, which a self-contained token cannot offer.
/// </summary>
public sealed class JwtTokenService(IOptions<SecurityOptions> options)
{
    private readonly SecurityOptions _options = options.Value;

    public const string CustomerAudience = "tesu-customer";
    public const string AdminAudience = "tesu-admin";

    public IssuedTokens IssueForCustomer(long customerId, Guid publicId, TimeProvider clock)
    {
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, publicId.ToString()),
            new("cid", customerId.ToString()),
            new(ClaimTypes.Role, "Customer")
        };

        return Issue(claims, CustomerAudience, clock);
    }

    public IssuedTokens IssueForAdmin(int adminUserId, Guid publicId, string email, string role, TimeProvider clock)
    {
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, publicId.ToString()),
            new("aid", adminUserId.ToString()),
            new(JwtRegisteredClaimNames.Email, email),
            new(ClaimTypes.Role, role)
        };

        return Issue(claims, AdminAudience, clock);
    }

    private IssuedTokens Issue(List<Claim> claims, string audience, TimeProvider clock)
    {
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(SigningKey));
        var creds = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var now = clock.GetUtcNow().UtcDateTime;
        var expires = now.AddMinutes(_options.AccessTokenMinutes);

        claims.Add(new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()));

        var token = new JwtSecurityToken(
            issuer: _options.JwtIssuer,
            audience: audience,
            claims: claims,
            notBefore: now,
            expires: expires,
            signingCredentials: creds);

        return new IssuedTokens(
            new JwtSecurityTokenHandler().WriteToken(token),
            TokenHasher.NewRefreshToken(),
            expires);
    }

    private string SigningKey => _options.JwtSigningKey is { Length: >= 32 } key
        ? key
        : throw new InvalidOperationException(
            "Security:JwtSigningKey must be at least 32 characters. Generate a random value and keep it " +
            "in AWS Secrets Manager.");
}
