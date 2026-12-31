namespace PlotToProfit.API.Models.Responses;

// A project with its land and its counts. LandCost is its share of what the land cost, and is
// empty for a supervisor.
public class ProjectRow
{
    public int ProjectId { get; set; }
    public string ProjectName { get; set; } = string.Empty;
    public string ProjectType { get; set; } = string.Empty;
    public string? Location { get; set; }
    public int LandId { get; set; }
    public string LandName { get; set; } = string.Empty;
    public decimal LandAreaSqYd { get; set; }       // the whole land
    public decimal LandAreaUsedSqYd { get; set; }   // what this project uses of it
    public decimal? LandCost { get; set; }
    public DateOnly? StartDate { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public int BuildingCount { get; set; }
    public int UnitCount { get; set; }
    public int AvailableCount { get; set; }
    public int BookedCount { get; set; }
    public int SoldCount { get; set; }
    public decimal TotalAreaSqFt { get; set; }
    public int ApprovalsTotal { get; set; }
    public int ApprovalsApproved { get; set; }
}
