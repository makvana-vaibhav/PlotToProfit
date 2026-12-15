namespace PlotToProfit.API.Models.Responses;

// A quotation with its totals (dbo.fnQuotationTotals). ProjectId and ProjectName are set once it
// was made into a project. ExpectedProfit is negative for an expected loss.
public class QuotationRow
{
    public int QuotationId { get; set; }
    public string QuotationName { get; set; } = string.Empty;
    public string ProjectType { get; set; } = string.Empty;
    public string? Location { get; set; }
    public decimal? LandAreaSqYd { get; set; }
    public decimal LandPrice { get; set; }
    public decimal ContingencyPercent { get; set; }
    public string? Notes { get; set; }
    public string Status { get; set; } = string.Empty;
    public int? ProjectId { get; set; }
    public string? ProjectName { get; set; }
    public DateTime CreatedAt { get; set; }
    public DateTime? UpdatedAt { get; set; }
    public decimal MaterialCost { get; set; }
    public decimal LabourCost { get; set; }
    public decimal ContractorCost { get; set; }
    public decimal OtherCost { get; set; }
    public decimal ConstructionCost { get; set; }
    public decimal Contingency { get; set; }
    public decimal TotalInvestment { get; set; }
    public int UnitCount { get; set; }
    public decimal TotalAreaSqFt { get; set; }
    public decimal ExpectedRevenue { get; set; }
    public decimal ExpectedProfit { get; set; }
}
