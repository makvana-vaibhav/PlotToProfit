using System.ComponentModel.DataAnnotations;
using PlotToProfit.API.Helpers;

namespace PlotToProfit.API.Models.Requests;

public class UnitRequest
{
    [Range(1, int.MaxValue, ErrorMessage = "Select a project.")]
    public int ProjectId { get; set; }

    [Required, MaxLength(20)]
    public string UnitNumber { get; set; } = string.Empty;

    [AllowedValues("Row House", "Flat", "Shop", "Office", ErrorMessage = "Unit type must be Row House, Flat, Shop or Office.")]
    public string UnitType { get; set; } = "Row House";

    // Only for apartments and shops
    [MaxLength(20)]
    public string? Wing { get; set; }

    [Range(0, 200, ErrorMessage = "Floor must be between 0 (ground) and 200.")]
    public int? FloorNumber { get; set; }

    // Decides the unit's share of the common costs, so it must be more than 0.
    [Range(1, Limits.Area, ErrorMessage = "Enter the unit's area in sq ft.")]
    public decimal AreaSqFt { get; set; }
}
