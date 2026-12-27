using System.ComponentModel.DataAnnotations;

namespace RestaurantPos.Api.DTOs;

public class CreateCategoryRequest
{
    [Required]
    [StringLength(100)]
    public string Name { get; set; } = string.Empty;
}