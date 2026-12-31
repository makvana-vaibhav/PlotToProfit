namespace PlotToProfit.API.Models.Responses;

// Report R3: one material's purchases in the range.
public class MaterialReportRow
{
    public int MaterialId { get; set; }
    public string MaterialName { get; set; } = string.Empty;
    public string MeasureUnit { get; set; } = string.Empty;
    public int PurchaseCount { get; set; }
    public decimal TotalQuantity { get; set; }
    public decimal TotalAmount { get; set; }
    public decimal? AverageRate { get; set; }   // empty when no purchase has a rate yet
    public DateOnly FirstPurchase { get; set; }
    public DateOnly LastPurchase { get; set; }
}
