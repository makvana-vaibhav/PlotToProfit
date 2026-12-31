namespace PlotToProfit.API.Models.Responses;

// A building with a count of its units. No money, so every role sees the same.
public class BuildingRow
{
    public int BuildingId { get; set; }
    public int ProjectId { get; set; }
    public string ProjectName { get; set; } = string.Empty;
    public string BuildingName { get; set; } = string.Empty;
    public string BuildingType { get; set; } = string.Empty;
    public int FloorCount { get; set; }    // counts the ground floor
    public int FloorsBuilt { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public int UnitCount { get; set; }
    public int AvailableCount { get; set; }
    public int BookedCount { get; set; }
    public int SoldCount { get; set; }
    public decimal TotalAreaSqFt { get; set; }
}
