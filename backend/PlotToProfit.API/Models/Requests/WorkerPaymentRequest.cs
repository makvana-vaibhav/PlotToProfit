using System.ComponentModel.DataAnnotations;
using PlotToProfit.API.Helpers;

namespace PlotToProfit.API.Models.Requests;

public class WorkerPaymentRequest
{
    [Range(1, int.MaxValue, ErrorMessage = "Select a worker.")]
    public int WorkerId { get; set; }

    [Required, NotInFuture]
    public DateOnly? PaymentDate { get; set; }

    // Advance = money given during the week, Wage = paying what was earned
    [AllowedValues("Advance", "Wage", ErrorMessage = "Payment type must be Advance or Wage.")]
    public string PaymentType { get; set; } = "Advance";

    [Range(1, Limits.Wage, ErrorMessage = "Enter an amount between ₹1 and ₹99,99,999.")]
    public decimal Amount { get; set; }

    [MaxLength(255)]
    public string? Notes { get; set; }
}
