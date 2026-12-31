namespace PlotToProfit.API.Models.Responses;

// A land with how much of it the projects use, and how many of its papers are checked.
public class LandRow
{
    public int LandId { get; set; }
    public string LandName { get; set; } = string.Empty;
    public string? SellerName { get; set; }
    public string? SellerPhone { get; set; }
    public string? Location { get; set; }
    public string? SurveyNumber { get; set; }
    public decimal AreaSqYd { get; set; }
    public decimal Price { get; set; }
    public decimal OtherCharges { get; set; }
    public DateOnly? PurchaseDate { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }
    public decimal TotalCost { get; set; }     // Price + OtherCharges
    public decimal UsedSqYd { get; set; }
    public decimal LeftSqYd { get; set; }
    public int ProjectCount { get; set; }
    public int PapersTotal { get; set; }
    public int PapersVerified { get; set; }
}
