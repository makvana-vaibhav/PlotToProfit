namespace PlotToProfit.API.Models.Responses;

// A sale with money received and the buyer's balance.
public class SaleRow
{
    public int SaleId { get; set; }
    public int UnitId { get; set; }
    public string UnitNumber { get; set; } = string.Empty;
    public string UnitType { get; set; } = string.Empty;
    public decimal AreaSqFt { get; set; }
    public string UnitStatus { get; set; } = string.Empty;
    public int ProjectId { get; set; }
    public string ProjectName { get; set; } = string.Empty;
    public string BuyerName { get; set; } = string.Empty;
    public string BuyerPhone { get; set; } = string.Empty;
    public string? BuyerAddress { get; set; }
    public DateOnly SaleDate { get; set; }
    public decimal SalePrice { get; set; }
    public decimal Received { get; set; }
    public decimal Balance { get; set; }
    public DateOnly? LastPaymentDate { get; set; }
    public DateTime CreatedAt { get; set; }
}
