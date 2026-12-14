namespace PlotToProfit.API.Models.Responses;

// Report R1: project cost summary.
public class ProjectCostRow
{
    public int ProjectId { get; set; }
    public string ProjectName { get; set; } = string.Empty;
    public string ProjectType { get; set; } = string.Empty;
    public string Status { get; set; } = string.Empty;
    public decimal LandCost { get; set; }
    public decimal MaterialCost { get; set; }
    public decimal LabourCost { get; set; }
    public decimal OtherCost { get; set; }
    public decimal TotalCost { get; set; }
    public decimal TotalAreaSqFt { get; set; }
    public decimal? CostPerSqFt { get; set; }
    public int UnitCount { get; set; }
    public int AvailableCount { get; set; }
    public int BookedCount { get; set; }
    public int SoldCount { get; set; }
    public decimal SalesValue { get; set; }
    public decimal Received { get; set; }
    public decimal BuyerDues { get; set; }
    public decimal CostOfUnitsSold { get; set; }
    public decimal Profit { get; set; }
}
