using System.ComponentModel.DataAnnotations;
using PlotToProfit.API.Helpers;

namespace PlotToProfit.API.Models.Requests;

public class LandRequest
{
    [Required, MaxLength(150)]
    public string LandName { get; set; } = string.Empty;

    [MaxLength(150)]
    public string? SellerName { get; set; }

    [MaxLength(15)]
    [RegularExpression(@"^\+?(?:[0-9][ -]?){9,14}[0-9]$", ErrorMessage = "Enter a valid phone number for the seller.")]
    public string? SellerPhone { get; set; }

    [MaxLength(300)]
    public string? Location { get; set; }

    [MaxLength(50)]
    public string? SurveyNumber { get; set; }

    [Range(0.01, Limits.LandArea, ErrorMessage = "Enter the land area in square yards.")]
    public decimal AreaSqYd { get; set; }

    [Range(0, Limits.Amount, ErrorMessage = "Enter a land price between ₹0 and ₹99,99,99,999.")]
    public decimal Price { get; set; }

    // Stamp duty, registration, brokerage
    [Range(0, Limits.Amount, ErrorMessage = "Enter other charges between ₹0 and ₹99,99,99,999.")]
    public decimal OtherCharges { get; set; }

    [NotInFuture]
    public DateOnly? PurchaseDate { get; set; }

    [MaxLength(500)]
    public string? Notes { get; set; }
}
