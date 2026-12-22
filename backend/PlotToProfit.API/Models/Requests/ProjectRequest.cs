using System.ComponentModel.DataAnnotations;
using PlotToProfit.API.Helpers;

namespace PlotToProfit.API.Models.Requests;

// A project and its land, saved from one form.
public class ProjectRequest
{
    [Required, MaxLength(150)]
    public string ProjectName { get; set; } = string.Empty;

    [AllowedValues("Row Houses", "Apartments", "Commercial Building", ErrorMessage = "Project type must be Row Houses, Apartments or Commercial Building.")]
    public string ProjectType { get; set; } = "Row Houses";

    [MaxLength(300)]
    public string? Location { get; set; }

    [MaxLength(150)]
    public string? LandOwnerName { get; set; }

    [Range(0.01, Limits.Amount, ErrorMessage = "Enter the land area in square yards.")]
    public decimal? LandAreaSqYd { get; set; }

    [Range(0, Limits.Amount, ErrorMessage = "Enter a land price between ₹0 and ₹99,99,99,999.")]
    public decimal LandPrice { get; set; }

    [NotInFuture]
    public DateOnly? LandPurchaseDate { get; set; }

    // Can be in the future: the date construction is planned to start.
    public DateOnly? StartDate { get; set; }

    [AllowedValues("Planning", "Under Construction", "Completed", ErrorMessage = "Status must be Planning, Under Construction or Completed.")]
    public string Status { get; set; } = "Planning";
}
