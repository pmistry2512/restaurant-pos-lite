using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RestaurantPos.Api.Data;
using RestaurantPos.Api.Models;
using RestaurantPos.Api.DTOs;
using Microsoft.AspNetCore.Authorization;

namespace RestaurantPos.Api.Controllers;

[ApiController]
[Route("api/orders")]
[Authorize(Roles = "Cashier,Kitchen,Manager")]
public class OrdersController : ControllerBase
{
    private readonly AppDbContext _context;
    private const decimal DemoTaxRate = 0.13m;

    public OrdersController(AppDbContext context)
    {
        _context = context;
    }

    [HttpGet("{id:int}")]
    [Authorize(Roles = "Cashier,Manager")]
    public async Task<IActionResult> GetOrder(int id)
    {
        var order = await _context.Orders
            .AsNoTracking()
            .Include(o => o.Items)
            .FirstOrDefaultAsync(o => o.Id == id);

        if (order == null)
            return NotFound();

        return Ok(FormatOrder(order));
    }

    [HttpPost]
    [Authorize(Roles = "Cashier,Manager")]
    public async Task<IActionResult> CreateOrder(
        CreateOrderRequest request)
    {
        // Validate order type
        if (!Enum.TryParse<OrderType>(
                request.OrderType, true, out var orderType)
            || !Enum.IsDefined(orderType))
        {
            return BadRequest("Invalid order type.");
        }

        // Validate payment method
        if (!Enum.TryParse<PaymentMethod>(
                request.PaymentMethod, true, out var paymentMethod)
            || !Enum.IsDefined(paymentMethod))
        {
            return BadRequest("Invalid payment method.");
        }

        if (request.Items.Any(item => item == null))
            return BadRequest("Invalid order item.");

        var productIds = request.Items
            .Select(i => i.ProductId)
            .ToArray();

        if (productIds.Distinct().Count() != productIds.Length)
            return BadRequest("Duplicate products in the order.");

        // Retrieve products from the database
        var products = await _context.Products
            .AsNoTracking()
            .Where(p => productIds.Contains(p.Id))
            .ToDictionaryAsync(p => p.Id);

        if (products.Count != productIds.Length
            || products.Values.Any(p => !p.IsAvailable))
        {
            return BadRequest(
                "One or more products are unavailable or invalid.");
        }

        // Create the order
        var order = new Order
        {
            OrderType = orderType,
            PaymentMethod = paymentMethod,
            Status = OrderStatus.Pending,
            TaxRate = DemoTaxRate
        };

        // Create individual order items
        foreach (var item in request.Items)
        {
            var product = products[item.ProductId];

            order.Items.Add(new OrderItem
            {
                ProductId = product.Id,
                ProductName = product.Name,
                UnitPrice = product.Price,
                Quantity = item.Quantity,
                LineTotal = product.Price * item.Quantity
            });
        }

        // Calculate transaction totals
        order.Subtotal = order.Items.Sum(i => i.LineTotal);

        order.Tax = Math.Round(
            order.Subtotal * order.TaxRate,
            2,
            MidpointRounding.AwayFromZero);

        order.Total = order.Subtotal + order.Tax;

        // Save the order and its items
        _context.Orders.Add(order);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetOrder),
            new { id = order.Id },
            FormatOrder(order));
    }

    private static object FormatOrder(Order order)
    {
        return new
        {
            order.Id,
            order.CreatedAtUtc,
            Status = order.Status.ToString(),
            OrderType = order.OrderType.ToString(),
            PaymentMethod = order.PaymentMethod.ToString(),
            order.Subtotal,
            order.TaxRate,
            order.Tax,
            order.Total,
            Items = order.Items.Select(i => new
            {
                i.ProductId,
                i.ProductName,
                i.Quantity,
                i.UnitPrice,
                i.LineTotal
            }).ToList()
        };
    }

    [HttpGet]
    public async Task<IActionResult> GetOrders(
        string? status = null,
        bool activeOnly = false,
        int limit = 50)
    {
        if (limit < 1 || limit > 100)
            return BadRequest("Limit must be between 1 and 100.");

        if (User.IsInRole("Kitchen") &&
             (activeOnly != true || !string.IsNullOrWhiteSpace(status)))
{
        return Forbid();
}

        IQueryable<Order> query =
            _context.Orders.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(status))
        {
            if (!Enum.TryParse<OrderStatus>(
                    status, true, out var orderStatus)
                || !Enum.IsDefined(orderStatus))
            {
                return BadRequest("Invalid order status.");
            }

            query = query.Where(o => o.Status == orderStatus);
        }

        if (activeOnly)
        {
            query = query.Where(o =>
                o.Status == OrderStatus.Pending ||
                o.Status == OrderStatus.Preparing ||
                o.Status == OrderStatus.Ready);
        }

        var sortedQuery = activeOnly
            ? query.OrderBy(o => o.CreatedAtUtc)
                .ThenBy(o => o.Id)
            : query.OrderByDescending(o => o.CreatedAtUtc)
                .ThenByDescending(o => o.Id);

        var orders = await sortedQuery
            .Include(o => o.Items)
            .Take(limit)
            .ToListAsync();

        return Ok(orders.Select(FormatOrder).ToList());
    }

    [HttpPatch("{id:int}/status")]
    [Authorize(Roles = "Kitchen,Manager")]
    public async Task<IActionResult> UpdateOrderStatus(
        int id, UpdateOrderStatusRequest request)
    {
        var order = await _context.Orders.FindAsync(id);

        if (order == null)
            return NotFound();

        if (!Enum.TryParse<OrderStatus>(
                request.Status, true, out var nextStatus)
            || !Enum.IsDefined(nextStatus))
        {
            return BadRequest("Invalid order status.");
        }

        if (order.Status == nextStatus)
            return NoContent();

        bool allowed = (order.Status, nextStatus) switch
        {
            (OrderStatus.Pending, OrderStatus.Preparing) => true,
            (OrderStatus.Preparing, OrderStatus.Ready) => true,
            (OrderStatus.Ready, OrderStatus.Completed) => true,
            (OrderStatus.Pending, OrderStatus.Cancelled) => true,
            (OrderStatus.Preparing, OrderStatus.Cancelled) => true,
            _ => false
        };

        if (!allowed)
        {
            return Conflict(
                $"Cannot change order status from " +
                $"{order.Status} to {nextStatus}.");
        }

        order.Status = nextStatus;

        await _context.SaveChangesAsync();

        return NoContent();
    }
}