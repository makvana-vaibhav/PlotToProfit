namespace PlotToProfit.API.Models.Responses;

// A unit with its cost (from fnUnitCosts), sale and profit.
// TotalCost = OwnCost + BuildingShare + CommonShare, and also = Land + Material + Labour + Other.
// Every money and buyer field is empty for a supervisor. Profit is empty for an accountant too, and
// until the unit has a sale.
public class UnitRow
{
    public int UnitId { get; set; }
    public int ProjectId { get; set; }
    public string ProjectName { get; set; } = string.Empty;
    public int BuildingId { get; set; }
    public string BuildingName { get; set; } = string.Empty;
    public string UnitNumber { get; set; } = string.Empty;
    public string UnitType { get; set; } = string.Empty;
    public string? Configuration { get; set; }
    public int? FloorNumber { get; set; }
    public decimal AreaSqFt { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; }
    public decimal? AskingPrice { get; set; }
    public decimal? LandCost { get; set; }
    public decimal? MaterialCost { get; set; }
    public decimal? LabourCost { get; set; }
    public decimal? OtherCost { get; set; }
    public decimal? OwnCost { get; set; }
    public decimal? BuildingShare { get; set; }
    public decimal? CommonShare { get; set; }
    public decimal? TotalCost { get; set; }
    public int? SaleId { get; set; }
    public string? BuyerName { get; set; }
    public DateOnly? SaleDate { get; set; }
    public decimal? SalePrice { get; set; }
    public decimal? Received { get; set; }
    public decimal? Profit { get; set; }
}
