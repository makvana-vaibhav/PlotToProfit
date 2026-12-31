namespace PlotToProfit.API.Models.Responses;

// Own money or a loan entry.
public class FundRow
{
    public int FundId { get; set; }
    public DateOnly EntryDate { get; set; }
    public string EntryType { get; set; } = string.Empty;
    public string? PartyName { get; set; }
    public decimal Amount { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }
}
