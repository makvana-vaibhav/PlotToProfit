using System.ComponentModel.DataAnnotations;
using PlotToProfit.API.Helpers;

namespace PlotToProfit.API.Models.Requests;

// The amount is not sent: the database works it out as Quantity x Rate.
public class PurchaseRequest : IValidatableObject
{
    [Range(1, int.MaxValue, ErrorMessage = "Select a project.")]
    public int ProjectId { get; set; }

    // Only when it was bought for one unit; empty = for the whole project.
    public int? UnitId { get; set; }

    [Range(1, int.MaxValue, ErrorMessage = "Select a material.")]
    public int MaterialId { get; set; }

    [Required, NotInFuture]
    public DateOnly? PurchaseDate { get; set; }

    [Range(0.01, Limits.Quantity, ErrorMessage = "Enter the quantity.")]
    public decimal Quantity { get; set; }

    [Range(0.01, Limits.Quantity, ErrorMessage = "Enter the rate.")]
    public decimal Rate { get; set; }

    [MaxLength(150)]
    public string? SupplierName { get; set; }

    [MaxLength(255)]
    public string? Notes { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (Quantity * Rate > (decimal)Limits.Amount)
            yield return new ValidationResult("The amount is too large. Check the quantity and rate.", [nameof(Rate)]);
    }
}
