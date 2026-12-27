
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.EntityFrameworkCore;
using RestaurantPos.Api.Data;
using RestaurantPos.Api.DTOs;
using RestaurantPos.Api.Models;
using RestaurantPos.Api.Services;

namespace RestaurantPos.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly AppDbContext _db;
    private readonly IPasswordHasher<AppUser> _hasher;
    private readonly JwtTokenService _tokens;

    public AuthController(
        AppDbContext db,
        IPasswordHasher<AppUser> hasher,
        JwtTokenService tokens)
    {
        _db = db;
        _hasher = hasher;
        _tokens = tokens;
    }

    [AllowAnonymous]
    [EnableRateLimiting("login")]
    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginRequest request)
    {
        var username = request.Username
            .Trim()
            .ToLowerInvariant();

        var user = await _db.Users
            .SingleOrDefaultAsync(u => u.Username == username);

        if (user == null || !user.IsActive)
        {
            return Unauthorized(new
            {
                message = "Invalid username or password."
            });
        }

        var result = _hasher.VerifyHashedPassword(
            user,
            user.PasswordHash,
            request.Password
        );

        if (result == PasswordVerificationResult.Failed)
        {
            return Unauthorized(new
            {
                message = "Invalid username or password."
            });
        }

        if (result ==
            PasswordVerificationResult.SuccessRehashNeeded)
        {
            user.PasswordHash = _hasher.HashPassword(
                user,
                request.Password
            );

            await _db.SaveChangesAsync();
        }

        var (token, expiresAtUtc) = _tokens.CreateToken(user);

        return Ok(new
        {
            token,
            username = user.Username,
            role = user.Role.ToString(),
            expiresAtUtc
        });
    }

    [Authorize]
    [HttpGet("me")]
    public IActionResult Me()
    {
        return Ok(new
        {
            id = User.FindFirst("sub")?.Value,
            username = User.Identity?.Name,
            role = User.FindFirst("role")?.Value
        });
    }
}
