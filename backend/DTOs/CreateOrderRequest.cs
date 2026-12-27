using System.ComponentModel.DataAnnotations;

namespace RestaurantPos.Api.DTOs;

public class CreateOrderRequest
{
    [Required]
    public string OrderType { get; set; } = string.Empty;

    [Required]
    public string PaymentMethod { get; set; } = string.Empty;

    [Required]
    [MinLength(1)]
    [MaxLength(50)]
    public List<CreateOrderItemRequest> Items { get; set; }
        = new List<CreateOrderItemRequest>();
}

public class CreateOrderItemRequest
{
    [Range(1, int.MaxValue)]
    public int ProductId { get; set; }

    [Range(1, 100)]
    public int Quantity { get; set; }
}