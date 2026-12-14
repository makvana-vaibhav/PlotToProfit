namespace PlotToProfit.API.Models.Responses;

// One project card on the builder's dashboard.
public class DashboardRow
{
    public int ProjectId { get; set; }
    public string ProjectName { get; set; } = string.Empty;
    public string ProjectType { get; set; } = string.Empty;
    public string? Location { get; set; }
    public string Status { get; set; } = string.Empty;
    public int UnitCount { get; set; }
    public int AvailableCount { get; set; }
    public int BookedCount { get; set; }
    public int SoldCount { get; set; }
    public decimal Spent { get; set; }
    public decimal SalesValue { get; set; }
    public decimal Received { get; set; }
    public decimal BuyerDues { get; set; }
    public decimal Profit { get; set; }
}
