using Microsoft.EntityFrameworkCore;
using RestaurantPos.Api.Models;

namespace RestaurantPos.Api.Data;

public class AppDbContext : DbContext
{
    public AppDbContext(
        DbContextOptions<AppDbContext> options)
        : base(options)
    {
    }

    public DbSet<Category> Categories => Set<Category>();

    public DbSet<Product> Products => Set<Product>();

    public DbSet<Order> Orders => Set<Order>();

    public DbSet<OrderItem> OrderItems => Set<OrderItem>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Product>()
            .Property(p => p.Price)
            .HasPrecision(10, 2);

        modelBuilder.Entity<Category>()
            .HasIndex(c => c.Name)
            .IsUnique();

        modelBuilder.Entity<Product>()
            .HasOne(p => p.Category)
            .WithMany(c => c.Products)
            .HasForeignKey(p => p.CategoryId)
            .OnDelete(DeleteBehavior.Restrict);

        var order = modelBuilder.Entity<Order>();

        order.Property(o => o.Subtotal).HasPrecision(14, 2);
        order.Property(o => o.Tax).HasPrecision(14, 2);
        order.Property(o => o.Total).HasPrecision(14, 2);
        order.Property(o => o.TaxRate).HasPrecision(5, 4);

        order.Property(o => o.Status)
            .HasConversion<string>()
            .HasMaxLength(20);

        order.Property(o => o.OrderType)
            .HasConversion<string>()
            .HasMaxLength(20);

        order.Property(o => o.PaymentMethod)
            .HasConversion<string>()
            .HasMaxLength(20);

        order.HasIndex(o => o.CreatedAtUtc);

        order.HasMany(o => o.Items)
            .WithOne(i => i.Order)
            .HasForeignKey(i => i.OrderId)
            .OnDelete(DeleteBehavior.Cascade);

        var orderItem = modelBuilder.Entity<OrderItem>();

        orderItem.Property(i => i.UnitPrice)
            .HasPrecision(10, 2);

        orderItem.Property(i => i.LineTotal)
            .HasPrecision(14, 2);

        orderItem.HasOne(i => i.Product)
            .WithMany()
            .HasForeignKey(i => i.ProductId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}

