using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using RestaurantPos.Api.Models;

namespace RestaurantPos.Api.Data;

public static class DemoUserSeeder
{

    public static async Task ResetPasswordAsync(
    IServiceProvider services,
    string username,
    string password)
{
    if (string.IsNullOrWhiteSpace(password)
        || password.Length < 12
        || password.Length > 256)
    {
        throw new InvalidOperationException(
            "Password must contain 12 to 256 characters."
        );
    }

    using var scope = services.CreateScope();

    var db = scope.ServiceProvider
        .GetRequiredService<AppDbContext>();

    var hasher = scope.ServiceProvider
        .GetRequiredService<IPasswordHasher<AppUser>>();

    var user = await db.Users.SingleOrDefaultAsync(
        u => u.Username == username
    );

    if (user == null)
    {
        throw new InvalidOperationException(
            "User not found."
        );
    }

    user.PasswordHash = hasher.HashPassword(user, password);

    await db.SaveChangesAsync();

    Console.WriteLine(
        $"Password reset successfully for {username}."
    );
}

    public static async Task SeedAsync(
        IServiceProvider services,
        IConfiguration configuration)
    {
        using var scope = services.CreateScope();

        var db = scope.ServiceProvider
            .GetRequiredService<AppDbContext>();

        var hasher = scope.ServiceProvider
            .GetRequiredService<IPasswordHasher<AppUser>>();

        var accounts = new[]
        {
            (Username: "cashier", Role: UserRole.Cashier),
            (Username: "kitchen", Role: UserRole.Kitchen),
            (Username: "manager", Role: UserRole.Manager)
        };

        foreach (var account in accounts)
        {
            var exists = await db.Users.AnyAsync(
                u => u.Username == account.Username
            );

            if (exists)
                continue;

            var password = configuration[
                $"DemoUsers:{account.Role}Password"
            ];

            if (string.IsNullOrWhiteSpace(password)
                || password.Length < 12)
            {
                throw new InvalidOperationException(
                    $"A password of at least 12 characters " +
                    $"is required for {account.Username}."
                );
            }

            var user = new AppUser
            {
                Username = account.Username,
                Role = account.Role,
                IsActive = true
            };

            user.PasswordHash = hasher.HashPassword(
                user, password
            );

            db.Users.Add(user);
        }

        await db.SaveChangesAsync();

        Console.WriteLine("Demo user accounts are ready.");
    }
}