using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;
using PlotToProfit.API.Configuration;

namespace PlotToProfit.API.Services;

public class TokenService(IOptions<JwtSettings> options) : ITokenService
{
    private readonly JwtSettings _settings = options.Value;

    // The token carries the builder whose data the user works with (see CurrentBuilder), and a
    // supervisor's project (nobody else has one), so every controller can keep a supervisor inside
    // their own project without asking the database first.
    public string GenerateToken(int userId, string fullName, string role, int? projectId, int builderId)
    {
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, userId.ToString()),
            new(JwtRegisteredClaimNames.Name, fullName),
            new(ClaimTypes.Role, role),
            new(ClaimNames.BuilderId, builderId.ToString()),
            new(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString())
        };
        if (projectId is not null) claims.Add(new Claim(ClaimNames.ProjectId, projectId.Value.ToString()));

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_settings.SecretKey));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: _settings.Issuer,
            audience: _settings.Audience,
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(_settings.ExpiryMinutes),
            signingCredentials: credentials);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}

// Names of our own claims in the token.
public static class ClaimNames
{
    public const string ProjectId = "projectId";
    public const string BuilderId = "builderId";
}
