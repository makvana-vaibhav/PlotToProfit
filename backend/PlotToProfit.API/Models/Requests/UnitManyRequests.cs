using System.ComponentModel.DataAnnotations;
using PlotToProfit.API.Helpers;

namespace PlotToProfit.API.Models.Requests;

// Units listed one by one for one building, each with its own number, kind, floor and size.
// All are added, or none.
public class UnitManyRequest
{
    [Range(1, int.MaxValue, ErrorMessage = "Select a building.")]
    public int BuildingId { get; set; }

    [Required, MinLength(1, ErrorMessage = "Add at least one unit."), MaxLength(500, ErrorMessage = "You can add up to 500 units at a time.")]
    public List<NewUnit> Units { get; set; } = [];
}

// One unit. UnitRequest adds the building; in a list the building is the same for all.
// Whether the floor exists in that building is checked by the procedure (dbo.fnFloorProblem).
public class NewUnit
{
    [Required, MaxLength(20)]
    public string UnitNumber { get; set; } = string.Empty;

    [AllowedValues("Row House", "Flat", "Shop", "Office", ErrorMessage = "Unit type must be Row House, Flat, Shop or Office.")]
    public string UnitType { get; set; } = "Flat";

    // 2BHK, 3BHK, Corner shop...
    [MaxLength(30)]
    public string? Configuration { get; set; }

    // 0 is the ground floor. Empty for row houses.
    [Range(0, 199, ErrorMessage = "Floor must be between 0 (ground) and 199.")]
    public int? FloorNumber { get; set; }

    // Decides the unit's share of the building's and the project's costs, so it must be more than 0.
    [Range(1, Limits.Area, ErrorMessage = "Enter the unit's area in sq ft.")]
    public decimal AreaSqFt { get; set; }

    [Range(0, Limits.Amount, ErrorMessage = "Enter an asking price between ₹0 and ₹99,99,99,999.")]
    public decimal? AskingPrice { get; set; }
}

// Change many units of one project at once, e.g. the price of 40 flats. Only what is filled in changes.
public class UnitEditManyRequest : IValidatableObject
{
    [Range(1, int.MaxValue, ErrorMessage = "Select a project.")]
    public int ProjectId { get; set; }

    [Required, MinLength(1, ErrorMessage = "Choose the units to change."), MaxLength(5000, ErrorMessage = "Choose fewer units.")]
    public List<int> UnitIds { get; set; } = [];

    [AllowedValues(null, "Row House", "Flat", "Shop", "Office", ErrorMessage = "Unit type must be Row House, Flat, Shop or Office.")]
    public string? UnitType { get; set; }

    [MaxLength(30)]
    public string? Configuration { get; set; }

    [Range(0, 199, ErrorMessage = "Floor must be between 0 (ground) and 199.")]
    public int? FloorNumber { get; set; }

    [Range(1, Limits.Area, ErrorMessage = "Enter the unit's area in sq ft.")]
    public decimal? AreaSqFt { get; set; }

    [Range(0, Limits.Amount, ErrorMessage = "Enter an asking price between ₹0 and ₹99,99,99,999.")]
    public decimal? AskingPrice { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (UnitType is null && string.IsNullOrWhiteSpace(Configuration) && FloorNumber is null && AreaSqFt is null && AskingPrice is null)
            yield return new ValidationResult("Fill in what to change: the type, configuration, floor, area or asking price.");
    }
}
