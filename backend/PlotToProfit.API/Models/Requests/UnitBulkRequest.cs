using System.ComponentModel.DataAnnotations;
using PlotToProfit.API.Helpers;

namespace PlotToProfit.API.Models.Requests;

// "RH-01 to RH-20, Row House, 1,000 sq ft": Prefix "RH-", FromNumber 1, ToNumber 20.
public class UnitBulkRequest : IValidatableObject
{
    [Range(1, int.MaxValue, ErrorMessage = "Select a project.")]
    public int ProjectId { get; set; }

    [MaxLength(15)]
    public string? Prefix { get; set; }

    [Range(0, 99999, ErrorMessage = "Enter the first number.")]
    public int FromNumber { get; set; } = 1;

    [Range(0, 99999, ErrorMessage = "Enter the last number.")]
    public int ToNumber { get; set; }

    [AllowedValues("Row House", "Flat", "Shop", "Office", ErrorMessage = "Unit type must be Row House, Flat, Shop or Office.")]
    public string UnitType { get; set; } = "Row House";

    [MaxLength(20)]
    public string? Wing { get; set; }

    [Range(0, 200, ErrorMessage = "Floor must be between 0 (ground) and 200.")]
    public int? FloorNumber { get; set; }

    [Range(1, Limits.Area, ErrorMessage = "Enter the unit's area in sq ft.")]
    public decimal AreaSqFt { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (ToNumber < FromNumber)
            yield return new ValidationResult("The last number must not be less than the first.", [nameof(ToNumber)]);
    }
}
