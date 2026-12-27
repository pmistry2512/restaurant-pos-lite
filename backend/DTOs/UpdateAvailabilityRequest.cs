using System.ComponentModel.DataAnnotations;

namespace RestaurantPos.Api.DTOs;

public class UpdateAvailabilityRequest
{
    [Required]
    public bool? IsAvailable { get; set; }
}