using System.ComponentModel.DataAnnotations;
using PlotToProfit.API.Helpers;

namespace PlotToProfit.API.Models.Requests;

// A project, and how much of which land it uses. The procedure refuses more than what is left.
public class ProjectRequest
{
    [Required, MaxLength(150)]
    public string ProjectName { get; set; } = string.Empty;

    [AllowedValues("Row Houses", "Residential Complex", "Commercial Building", "Commercial + Residential",
        ErrorMessage = "Project type must be Row Houses, Residential Complex, Commercial Building or Commercial + Residential.")]
    public string ProjectType { get; set; } = "Row Houses";

    [MaxLength(300)]
    public string? Location { get; set; }

    [Range(1, int.MaxValue, ErrorMessage = "Select a land.")]
    public int LandId { get; set; }

    [Range(0.01, Limits.LandArea, ErrorMessage = "Enter how much of the land it uses, in square yards.")]
    public decimal LandAreaUsedSqYd { get; set; }

    // Can be in the future: the date construction is planned to start.
    public DateOnly? StartDate { get; set; }

    [AllowedValues("Planning", "Under Construction", "Completed", ErrorMessage = "Status must be Planning, Under Construction or Completed.")]
    public string Status { get; set; } = "Planning";
}
