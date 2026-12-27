using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using RestaurantPos.Api.Data;
using RestaurantPos.Api.Models;
using RestaurantPos.Api.DTOs;
using Npgsql;
using Microsoft.AspNetCore.Authorization;

namespace RestaurantPos.Api.Controllers;

[Authorize(Roles = "Cashier,Manager")]
[ApiController]
[Route("api/categories")]
public class CategoriesController : ControllerBase
{
    private readonly AppDbContext _context;

    public CategoriesController(AppDbContext context)
    {
        _context = context;
    }

    //Retrieve a specific category.
    [HttpGet]
    public async Task<IActionResult> GetCategories()
    {
        var categories = await _context.Categories
            .AsNoTracking()
            .OrderBy(c => c.Name)
            .Select(c => new
            {
                c.Id,
                c.Name
            })
            .ToListAsync();

        return Ok(categories);
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetCategory(int id)
    {
        var category = await _context.Categories
            .AsNoTracking()
            .Where(c => c.Id == id)
            .Select(c => new
            {
                c.Id,
                c.Name
            })
            .FirstOrDefaultAsync();

        if (category == null)
            return NotFound();

        return Ok(category);
    }

    //Create a new Category.

    [HttpPost]
    [Authorize(Roles = "Manager")]
public async Task<IActionResult> CreateCategory(
    CreateCategoryRequest request)
    {
        var category = new Category
        {
            Name = request.Name.Trim()
        };

        _context.Categories.Add(category);

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when
            (ex.InnerException is PostgresException
            {
                SqlState: PostgresErrorCodes.UniqueViolation
            })
        {
            return Conflict("Category already exists.");
        }

        return CreatedAtAction(
            nameof(GetCategory),
            new { id = category.Id },
            new { category.Id, category.Name });
    }

    //update the existing record.
    [HttpPut("{id:int}")]
    [Authorize(Roles = "Manager")]
public async Task<IActionResult> UpdateCategory(
    int id, CreateCategoryRequest request)
    {
        var category = await _context.Categories.FindAsync(id);

        if (category == null)
            return NotFound();

        category.Name = request.Name.Trim();

        try
        {
            await _context.SaveChangesAsync();
        }
        catch (DbUpdateException ex) when
            (ex.InnerException is PostgresException
            {
                SqlState: PostgresErrorCodes.UniqueViolation
            })
        {
            return Conflict("Category already exists.");
        }

        return NoContent();
    }

    //Delete the Record
    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Manager")]
public async Task<IActionResult> DeleteCategory(int id)
    {
        var category = await _context.Categories.FindAsync(id);

        if (category == null)
            return NotFound();

        _context.Categories.Remove(category);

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
                "Cannot delete a category containing products.");
        }

        return NoContent();
    }
}

