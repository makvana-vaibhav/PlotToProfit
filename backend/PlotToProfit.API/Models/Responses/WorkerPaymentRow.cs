namespace PlotToProfit.API.Models.Responses;

// An advance or a wage payment.
public class WorkerPaymentRow
{
    public int PaymentId { get; set; }
    public int WorkerId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Skill { get; set; } = string.Empty;
    public DateOnly PaymentDate { get; set; }
    public string PaymentType { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }
}
