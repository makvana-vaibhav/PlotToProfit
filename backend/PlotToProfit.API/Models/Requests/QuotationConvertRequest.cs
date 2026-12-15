using System.ComponentModel.DataAnnotations;
using PlotToProfit.API.Helpers;

namespace PlotToProfit.API.Models.Requests;

// Make an approved quotation into a project. Both are optional: the project gets the quotation's
// name and land cost unless the builder changes them (e.g. the price finally paid for the land).
public class QuotationConvertRequest
{
    [MaxLength(150)]
    public string? ProjectName { get; set; }

    [Range(0, Limits.Amount, ErrorMessage = "Enter a land price between ₹0 and ₹99,99,99,999.")]
    public decimal? LandPrice { get; set; }
}
