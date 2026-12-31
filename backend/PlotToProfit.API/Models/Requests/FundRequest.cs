using System.ComponentModel.DataAnnotations;
using PlotToProfit.API.Helpers;

namespace PlotToProfit.API.Models.Requests;

// Own money put in or taken out, or a loan. Cash, not a unit cost.
public class FundRequest
{
    [Required, NotInFuture]
    public DateOnly? EntryDate { get; set; }

    [AllowedValues("Own Money In", "Own Money Out", "Loan Received", "Loan Repaid", "Loan Interest", ErrorMessage = "Choose a type from the list.")]
    public string EntryType { get; set; } = "Own Money In";

    // The bank or person
    [MaxLength(150)]
    public string? PartyName { get; set; }

    [Range(1, Limits.Amount, ErrorMessage = "Enter an amount between ₹1 and ₹99,99,99,999.")]
    public decimal Amount { get; set; }

    [MaxLength(255)]
    public string? Notes { get; set; }
}
