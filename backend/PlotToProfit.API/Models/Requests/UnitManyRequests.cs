using System.ComponentModel.DataAnnotations;
using PlotToProfit.API.Helpers;

namespace PlotToProfit.API.Models.Requests;

// Units listed one by one, each with its own number, wing and floor: a whole building (A-101 ... D-1502).
// All are added, or none.
public class UnitManyRequest
{
    [Range(1, int.MaxValue, ErrorMessage = "Select a project.")]
    public int ProjectId { get; set; }

    [Required, MinLength(1, ErrorMessage = "Add at least one unit."), MaxLength(500, ErrorMessage = "You can add up to 500 units at a time.")]
    public List<NewUnit> Units { get; set; } = [];
}

// One unit of a UnitManyRequest. The same rules as UnitRequest.
public class NewUnit
{
    [Required, MaxLength(20)]
    public string UnitNumber { get; set; } = string.Empty;

    [AllowedValues("Row House", "Flat", "Shop", "Office", ErrorMessage = "Unit type must be Row House, Flat, Shop or Office.")]
    public string UnitType { get; set; } = "Flat";

    [MaxLength(20)]
    public string? Wing { get; set; }

    [Range(0, 200, ErrorMessage = "Floor must be between 0 (ground) and 200.")]
    public int? FloorNumber { get; set; }

    [Range(1, Limits.Area, ErrorMessage = "Enter the unit's area in sq ft.")]
    public decimal AreaSqFt { get; set; }
}

// Change many units of one project at once, e.g. the area of 40 flats. Only what is filled in changes.
public class UnitEditManyRequest : IValidatableObject
{
    [Range(1, int.MaxValue, ErrorMessage = "Select a project.")]
    public int ProjectId { get; set; }

    [Required, MinLength(1, ErrorMessage = "Choose the units to change."), MaxLength(5000, ErrorMessage = "Choose fewer units.")]
    public List<int> UnitIds { get; set; } = [];

    [AllowedValues(null, "Row House", "Flat", "Shop", "Office", ErrorMessage = "Unit type must be Row House, Flat, Shop or Office.")]
    public string? UnitType { get; set; }

    [MaxLength(20)]
    public string? Wing { get; set; }

    [Range(0, 200, ErrorMessage = "Floor must be between 0 (ground) and 200.")]
    public int? FloorNumber { get; set; }

    [Range(1, Limits.Area, ErrorMessage = "Enter the unit's area in sq ft.")]
    public decimal? AreaSqFt { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (UnitType is null && string.IsNullOrWhiteSpace(Wing) && FloorNumber is null && AreaSqFt is null)
            yield return new ValidationResult("Fill in what to change: the type, wing, floor or area.");
    }
}
