namespace PlotToProfit.API.Models.Responses;

// One unit group of a quotation, with the estimate for EACH unit in it.
public class QuotationUnitRow
{
    public int QuotationUnitId { get; set; }
    public int QuotationId { get; set; }
    public string UnitType { get; set; } = string.Empty;
    public string? Prefix { get; set; }
    public int FromNumber { get; set; }
    public int UnitCount { get; set; }
    public decimal AreaSqFt { get; set; }
    public decimal SalePrice { get; set; }
    public string? FirstNumber { get; set; }
    public string? LastNumber { get; set; }
    public decimal GroupAreaSqFt { get; set; }
    public decimal GroupRevenue { get; set; }
    public decimal EstimatedCost { get; set; }
    public decimal EstimatedProfit { get; set; }
}
