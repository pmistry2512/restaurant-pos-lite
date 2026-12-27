using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RestaurantPos.Api.Data;
using RestaurantPos.Api.Models;
using RestaurantPos.Api.DTOs;
using Npgsql;
using Microsoft.AspNetCore.Authorization;

namespace RestaurantPos.Api.Controllers;

[ApiController]
[Route("api/products")]
[Authorize(Roles = "Cashier,Manager")]
public class ProductsController : ControllerBase
{
    private readonly AppDbContext _context;

    public ProductsController(AppDbContext context)
    {
        _context = context;
    }

    [HttpGet]
    public async Task<IActionResult> GetProducts(
        int? categoryId, bool availableOnly = false)
    {
        IQueryable<Product> query =
            _context.Products.AsNoTracking();

        if (categoryId.HasValue)
            query = query.Where(
                p => p.CategoryId == categoryId.Value);

        if (availableOnly)
            query = query.Where(p => p.IsAvailable);

        var products = await query
            .OrderBy(p => p.Name)
            .Select(p => new
            {
                p.Id,
                p.Name,
                p.Price,
                p.IsAvailable,
                p.CategoryId,
                CategoryName = p.Category.Name
            })
            .ToListAsync();

        return Ok(products);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetProduct(int id)
    {
        var product = await _context.Products
            .AsNoTracking()
            .Where(p => p.Id == id)
            .Select(p => new
            {
                p.Id,
                p.Name,
                p.Price,
                p.IsAvailable,
                p.CategoryId,
                CategoryName = p.Category.Name
            })
            .FirstOrDefaultAsync();

        if (product == null)
            return NotFound();

        return Ok(product);
    }

    [HttpPost]
    [Authorize(Roles = "Manager")]
    public async Task<IActionResult> CreateProduct(
        ProductRequest request)
    {
        var category = await _context.Categories
            .FindAsync(request.CategoryId);

        if (category == null)
            return BadRequest("Invalid category ID.");

        if (decimal.Round(request.Price, 2) != request.Price)
            return BadRequest(
                "Price must have at most two decimal places.");

        var product = new Product
        {
            Name = request.Name.Trim(),
            Price = request.Price,
            CategoryId = request.CategoryId,
            IsAvailable = request.IsAvailable
        };

        _context.Products.Add(product);
        await _context.SaveChangesAsync();

        return CreatedAtAction(
            nameof(GetProduct),
            new { id = product.Id },
            new
            {
                product.Id,
                product.Name,
                product.Price,
                product.IsAvailable,
                product.CategoryId,
                CategoryName = category.Name
            });
    }

    //update the existing product 
    [HttpPut("{id:int}")]
    [Authorize(Roles = "Manager")]
    public async Task<IActionResult> UpdateProduct(
        int id, ProductRequest request)
    {
        var product = await _context.Products.FindAsync(id);

        if (product == null)
            return NotFound();

        var category = await _context.Categories
            .FindAsync(request.CategoryId);

        if (category == null)
            return BadRequest("Invalid category ID.");

        if (decimal.Round(request.Price, 2) != request.Price)
            return BadRequest(
                "Price must have at most two decimal places.");

        product.Name = request.Name.Trim();
        product.Price = request.Price;
        product.CategoryId = request.CategoryId;
        product.IsAvailable = request.IsAvailable;

        await _context.SaveChangesAsync();

        return NoContent();
    }

        [HttpPatch("{id:int}/availability")]
        [Authorize(Roles = "Manager")]
    public async Task<IActionResult> UpdateAvailability(
    int id, UpdateAvailabilityRequest request)
    {
        var product = await _context.Products.FindAsync(id);

        if (product == null)
            return NotFound();

        if (request.IsAvailable is not bool availability)
            return BadRequest("Availability is required.");

        product.IsAvailable = availability;

        await _context.SaveChangesAsync();

        return NoContent();
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Manager")]
public async Task<IActionResult> DeleteProduct(int id)
    {
        var product = await _context.Products.FindAsync(id);

        if (product == null)
            return NotFound();

        _context.Products.Remove(product);

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when
            (ex.InnerException is PostgresException
            {
                SqlState: PostgresErrorCodes.ForeignKeyViolation
            })
        {
            return Conflict(
                "This product is referenced by other records.");
        }

        return NoContent();
    }
}
