using System.ComponentModel.DataAnnotations;
using PlotToProfit.API.Helpers;

namespace PlotToProfit.API.Models.Requests;

public class SalePaymentRequest
{
    [Required, NotInFuture]
    public DateOnly? PaymentDate { get; set; }

    [Range(1, Limits.Amount, ErrorMessage = "Enter an amount between ₹1 and ₹99,99,99,999.")]
    public decimal Amount { get; set; }

    [AllowedValues("Cash", "UPI", "Bank", "Cheque", "Loan", ErrorMessage = "Mode must be Cash, UPI, Bank, Cheque or Loan.")]
    public string PaymentMode { get; set; } = "Cash";

    // Cheque number or UPI reference
    [MaxLength(255)]
    public string? Notes { get; set; }
}
