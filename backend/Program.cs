using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using RestaurantPos.Api.Data;
using Microsoft.AspNetCore.Identity;
using RestaurantPos.Api.Models;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.IdentityModel.Tokens;
using System.IdentityModel.Tokens.Jwt;
using System.Threading.RateLimiting;
using RestaurantPos.Api.Services;


var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDbContext<AppDbContext>(options =>
    options.UseNpgsql(
        builder.Configuration.GetConnectionString("DefaultConnection")
        ?? throw new InvalidOperationException(
            "Database connection string not found.")));

// Add services to the container.

builder.Services.AddControllers();
// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi();

builder.Services.AddScoped<
    IPasswordHasher<AppUser>,
    PasswordHasher<AppUser>>();

var jwtSecret = builder.Configuration["Jwt:SigningKey"]
    ?? throw new InvalidOperationException(
        "JWT signing key is missing."
    );

var signingKey = new SymmetricSecurityKey(
    Convert.FromBase64String(jwtSecret)
);

builder.Services.AddSingleton(
    new JwtTokenService(signingKey)
);

builder.Services
    .AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.MapInboundClaims = false;

        options.TokenValidationParameters =
            new TokenValidationParameters
            {
                ValidateIssuer = true,
                ValidIssuer = JwtTokenService.Issuer,

                ValidateAudience = true,
                ValidAudience = JwtTokenService.Audience,

                ValidateIssuerSigningKey = true,
                IssuerSigningKey = signingKey,

                ValidateLifetime = true,
                ClockSkew = TimeSpan.Zero,

                ValidAlgorithms = new[]
                {
                    SecurityAlgorithms.HmacSha256
                },

                NameClaimType =
                    JwtRegisteredClaimNames.UniqueName,

                RoleClaimType = "role"
            };
    });

builder.Services.AddAuthorization();

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = 429;

    options.AddFixedWindowLimiter("login", limiter =>
    {
        limiter.PermitLimit = 10;
        limiter.Window = TimeSpan.FromMinutes(1);
        limiter.QueueLimit = 0;
    });
});
    

var app = builder.Build();
var resetUsername = app.Configuration["ResetDemoUser"];

if (!string.IsNullOrWhiteSpace(resetUsername))
{
    if (!app.Environment.IsDevelopment())
    {
        throw new InvalidOperationException(
            "Password reset is only allowed in Development."
        );
    }

    var resetPassword = app.Configuration["DemoUsers:ResetPassword"]
        ?? throw new InvalidOperationException(
            "New password is missing."
        );

    await DemoUserSeeder.ResetPasswordAsync(
        app.Services,
        resetUsername,
        resetPassword
    );

    return;
}

if (app.Configuration.GetValue<bool>("SeedDemoUsers"))
{
    if (!app.Environment.IsDevelopment())
    {
        throw new InvalidOperationException(
            "Demo user seeding is only allowed in Development."
        );
    }

    await DemoUserSeeder.SeedAsync(
        app.Services,
        app.Configuration
    );

    return;
}

// Configure the HTTP request pipeline.
if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseHttpsRedirection();

//app.UseAuthorization();

app.UseRouting();
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();

//app.MapControllers();
app.MapControllers().RequireAuthorization();

app.Run();
