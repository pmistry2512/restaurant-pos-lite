using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RestaurantPos.Api.Data;
using RestaurantPos.Api.Models;
using Microsoft.AspNetCore.Authorization;

namespace RestaurantPos.Api.Controllers;

[Authorize(Roles = "Manager")]
[ApiController]
[Route("api/reports")]
public class ReportsController : ControllerBase
{
    private readonly AppDbContext _context;

    private static readonly TimeZoneInfo RestaurantTimeZone =
        TimeZoneInfo.FindSystemTimeZoneById(
            OperatingSystem.IsWindows()
                ? "Eastern Standard Time"
                : "America/Toronto");

    public ReportsController(AppDbContext context)
    {
        _context = context;
    }

    [HttpGet("summary")]
    public async Task<IActionResult> GetSummary(DateOnly? date = null)
    {
        var reportDate = date ?? DateOnly.FromDateTime(
            TimeZoneInfo.ConvertTime(
                DateTimeOffset.UtcNow,
                RestaurantTimeZone).DateTime);

        // Convert restaurant business day into UTC
        var localStart = reportDate.ToDateTime(TimeOnly.MinValue);
        var localEnd = localStart.AddDays(1);

        var startUtc = new DateTimeOffset(
            TimeZoneInfo.ConvertTimeToUtc(
                localStart, RestaurantTimeZone));

        var endUtc = new DateTimeOffset(
            TimeZoneInfo.ConvertTimeToUtc(
                localEnd, RestaurantTimeZone));

        // Retrieve and aggregate daily orders
        var summaryByStatus = await _context.Orders
            .AsNoTracking()
            .Where(o =>
                o.CreatedAtUtc >= startUtc &&
                o.CreatedAtUtc < endUtc)
            .GroupBy(o => o.Status)
            .Select(g => new
            {
                Status = g.Key,
                Count = g.Count(),
                NetSales = g.Sum(o => o.Subtotal),
                Tax = g.Sum(o => o.Tax),
                GrossSales = g.Sum(o => o.Total)
            })
            .ToListAsync();

        var completed = summaryByStatus.FirstOrDefault(
            s => s.Status == OrderStatus.Completed);

        var totalOrders = summaryByStatus.Sum(s => s.Count);
        var completedOrders = completed?.Count ?? 0;

        var cancelledOrders = summaryByStatus
            .Where(s => s.Status == OrderStatus.Cancelled)
            .Sum(s => s.Count);

        var activeOrders =
            totalOrders - completedOrders - cancelledOrders;

        var netSales = completed?.NetSales ?? 0m;
        var tax = completed?.Tax ?? 0m;
        var grossSales = completed?.GrossSales ?? 0m;

        var averageOrderValue = completedOrders > 0
            ? Math.Round(netSales / completedOrders, 2)
            : 0m;

        // Calculate best-selling products
        var topProducts = await _context.OrderItems
            .AsNoTracking()
            .Where(i =>
                i.Order.CreatedAtUtc >= startUtc &&
                i.Order.CreatedAtUtc < endUtc &&
                i.Order.Status == OrderStatus.Completed)
            .GroupBy(i => new
            {
                i.ProductId,
                i.ProductName
            })
            .Select(g => new
            {
                g.Key.ProductId,
                Name = g.Key.ProductName,
                Quantity = g.Sum(i => i.Quantity),
                Revenue = g.Sum(i => i.LineTotal)
            })
            .OrderByDescending(p => p.Quantity)
            .ThenByDescending(p => p.Revenue)
            .Take(5)
            .ToListAsync();

        return Ok(new
        {
            Date = reportDate,
            TotalOrders = totalOrders,
            CompletedOrders = completedOrders,
            ActiveOrders = activeOrders,
            CancelledOrders = cancelledOrders,
            NetSales = netSales,
            Tax = tax,
            GrossSales = grossSales,
            AverageOrderValue = averageOrderValue,
            TopProducts = topProducts
        });
    }
}