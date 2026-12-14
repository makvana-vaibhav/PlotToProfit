namespace PlotToProfit.API.Models.Responses;

// Report R5: what one buyer has paid and still owes.
public class BuyerDuesRow
{
    public int SaleId { get; set; }
    public int ProjectId { get; set; }
    public string ProjectName { get; set; } = string.Empty;
    public int UnitId { get; set; }
    public string UnitNumber { get; set; } = string.Empty;
    public string UnitStatus { get; set; } = string.Empty;
    public string BuyerName { get; set; } = string.Empty;
    public string BuyerPhone { get; set; } = string.Empty;
    public DateOnly SaleDate { get; set; }
    public decimal SalePrice { get; set; }
    public decimal Received { get; set; }
    public decimal Balance { get; set; }
    public DateOnly? LastPaymentDate { get; set; }
}
