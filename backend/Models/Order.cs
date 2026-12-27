namespace RestaurantPos.Api.Models;

public enum OrderStatus
{
    Pending,
    Preparing,
    Ready,
    Completed,
    Cancelled
}

public enum OrderType
{
    DineIn,
    Takeaway,
    DriveThru
}

public enum PaymentMethod
{
    Cash,
    Card
}

public class Order
{
    public int Id { get; set; }

    public DateTimeOffset CreatedAtUtc { get; set; }
        = DateTimeOffset.UtcNow;

    public OrderStatus Status { get; set; }
        = OrderStatus.Pending;

    public OrderType OrderType { get; set; }

    public PaymentMethod PaymentMethod { get; set; }

    public decimal Subtotal { get; set; }

    public decimal TaxRate { get; set; }

    public decimal Tax { get; set; }

    public decimal Total { get; set; }

    public ICollection<OrderItem> Items { get; set; }
        = new List<OrderItem>();
}