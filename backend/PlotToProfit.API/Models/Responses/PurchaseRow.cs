namespace PlotToProfit.API.Models.Responses;

// UnitId is empty when the purchase was for the whole project.
public class PurchaseRow
{
    public int PurchaseId { get; set; }
    public int ProjectId { get; set; }
    public string ProjectName { get; set; } = string.Empty;
    public int? UnitId { get; set; }
    public string? UnitNumber { get; set; }
    public int MaterialId { get; set; }
    public string MaterialName { get; set; } = string.Empty;
    public string MeasureUnit { get; set; } = string.Empty;
    public DateOnly PurchaseDate { get; set; }
    public decimal Quantity { get; set; }
    public decimal Rate { get; set; }
    public decimal Amount { get; set; }
    public string? SupplierName { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }
}
