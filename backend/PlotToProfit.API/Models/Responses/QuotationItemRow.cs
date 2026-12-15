namespace PlotToProfit.API.Models.Responses;

// One estimated cost line of a quotation. Amount = Quantity x Rate.
public class QuotationItemRow
{
    public int QuotationItemId { get; set; }
    public int QuotationId { get; set; }
    public string Category { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public decimal Quantity { get; set; }
    public string? MeasureUnit { get; set; }
    public decimal Rate { get; set; }
    public decimal Amount { get; set; }
}
