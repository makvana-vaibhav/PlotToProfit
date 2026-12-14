using System.ComponentModel.DataAnnotations;
using PlotToProfit.API.Helpers;

namespace PlotToProfit.API.Models.Requests;

// UnitId is only used for a new sale; it can't be changed afterwards.
public class SaleRequest
{
    [Range(1, int.MaxValue, ErrorMessage = "Select a unit.")]
    public int UnitId { get; set; }

    [Required, MaxLength(150)]
    public string BuyerName { get; set; } = string.Empty;

    [Required, RegularExpression("^[0-9]{10}$", ErrorMessage = "Enter the buyer's 10-digit mobile number.")]
    public string BuyerPhone { get; set; } = string.Empty;

    [MaxLength(300)]
    public string? BuyerAddress { get; set; }

    [Required, NotInFuture]
    public DateOnly? SaleDate { get; set; }

    [Range(1, Limits.Amount, ErrorMessage = "Enter a sale price between ₹1 and ₹99,99,99,999.")]
    public decimal SalePrice { get; set; }
}
