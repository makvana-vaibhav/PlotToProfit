using System.ComponentModel.DataAnnotations;

namespace PlotToProfit.API.Models.Requests;

// Approve a quotation (or take it back to Draft).
public class QuotationStatusRequest
{
    [AllowedValues("Draft", "Approved", ErrorMessage = "Status must be Draft or Approved.")]
    public string Status { get; set; } = "Approved";
}
