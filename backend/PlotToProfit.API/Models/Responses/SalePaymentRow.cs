namespace PlotToProfit.API.Models.Responses;

// Money received from a buyer.
public class SalePaymentRow
{
    public int SalePaymentId { get; set; }
    public int SaleId { get; set; }
    public string BuyerName { get; set; } = string.Empty;
    public string UnitNumber { get; set; } = string.Empty;
    public string ProjectName { get; set; } = string.Empty;
    public DateOnly PaymentDate { get; set; }
    public decimal Amount { get; set; }
    public string PaymentMode { get; set; } = string.Empty;
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }
}
