namespace PlotToProfit.API.Models.Responses;

// A project with its land and unit counts. LandPrice is empty for a supervisor.
public class ProjectRow
{
    public int ProjectId { get; set; }
    public string ProjectName { get; set; } = string.Empty;
    public string ProjectType { get; set; } = string.Empty;
    public string? Location { get; set; }
    public string? LandOwnerName { get; set; }
    public decimal? LandAreaSqYd { get; set; }
    public decimal? LandPrice { get; set; }
    public DateOnly? LandPurchaseDate { get; set; }
    public DateOnly? StartDate { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public int UnitCount { get; set; }
    public int AvailableCount { get; set; }
    public int BookedCount { get; set; }
    public int SoldCount { get; set; }
    public decimal TotalAreaSqFt { get; set; }
}
