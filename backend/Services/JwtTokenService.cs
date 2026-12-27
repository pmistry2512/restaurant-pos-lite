using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.IdentityModel.Tokens;
using RestaurantPos.Api.Models;

namespace RestaurantPos.Api.Services;

public class JwtTokenService
{
    public const string Issuer = "RestaurantPos.Api";
    public const string Audience = "RestaurantPos.Frontend";

    private readonly SymmetricSecurityKey _signingKey;

    public JwtTokenService(SymmetricSecurityKey signingKey)
    {
        _signingKey = signingKey;
    }

    public (string Token, DateTime ExpiresAtUtc) CreateToken(
        AppUser user)
    {
        var expiresAt = DateTime.UtcNow.AddMinutes(30);

        var claims = new[]
        {
            new Claim(
                JwtRegisteredClaimNames.Sub,
                user.Id.ToString()
            ),

            new Claim(
                JwtRegisteredClaimNames.UniqueName,
                user.Username
            ),

            new Claim("role", user.Role.ToString()),

            new Claim(
                JwtRegisteredClaimNames.Jti,
                Guid.NewGuid().ToString()
            )
        };

        var credentials = new SigningCredentials(
            _signingKey,
            SecurityAlgorithms.HmacSha256
        );

        var token = new JwtSecurityToken(
            issuer: Issuer,
            audience: Audience,
            claims: claims,
            notBefore: DateTime.UtcNow,
            expires: expiresAt,
            signingCredentials: credentials
        );

        return (
            new JwtSecurityTokenHandler().WriteToken(token),
            expiresAt
        );
    }
}