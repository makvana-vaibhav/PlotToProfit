namespace PlotToProfit.API.Models.Responses;

// Report R2: one unit with its cost groups, sale and profit.
public class UnitCostRow
{
    public int UnitId { get; set; }
    public int BuildingId { get; set; }
    public string BuildingName { get; set; } = string.Empty;
    public string UnitNumber { get; set; } = string.Empty;
    public string UnitType { get; set; } = string.Empty;
    public string? Configuration { get; set; }
    public int? FloorNumber { get; set; }
    public decimal AreaSqFt { get; set; }
    public string Status { get; set; } = string.Empty;
    public decimal LandCost { get; set; }
    public decimal MaterialCost { get; set; }
    public decimal LabourCost { get; set; }
    public decimal OtherCost { get; set; }
    public decimal OwnCost { get; set; }
    public decimal BuildingShare { get; set; }
    public decimal CommonShare { get; set; }
    public decimal TotalCost { get; set; }
    public decimal CostPerSqFt { get; set; }
    public int? SaleId { get; set; }
    public string? BuyerName { get; set; }
    public decimal? SalePrice { get; set; }
    public decimal? Received { get; set; }
    public decimal? Profit { get; set; }
}
