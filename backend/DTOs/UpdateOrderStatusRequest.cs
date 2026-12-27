using System.ComponentModel.DataAnnotations;

namespace RestaurantPos.Api.DTOs;

public class UpdateOrderStatusRequest
{
    [Required]
    public string Status { get; set; } = string.Empty;
}