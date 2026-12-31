using System.ComponentModel.DataAnnotations;
using PlotToProfit.API.Helpers;

namespace PlotToProfit.API.Models.Requests;

public class ExpenseRequest
{
    [Range(1, int.MaxValue, ErrorMessage = "Select a project.")]
    public int ProjectId { get; set; }

    // Only when it was for one building or for one unit; both empty = for the whole project.
    public int? BuildingId { get; set; }
    public int? UnitId { get; set; }

    [Required, NotInFuture]
    public DateOnly? ExpenseDate { get; set; }

    [AllowedValues("Land Charges", "Finishing Work", "Labour Contract", "Transport", "Electricity & Water", "Approvals", "Other",
        ErrorMessage = "Choose a category from the list.")]
    public string Category { get; set; } = "Other";

    [Required, MaxLength(255)]
    public string Description { get; set; } = string.Empty;

    [Range(1, Limits.Amount, ErrorMessage = "Enter an amount between ₹1 and ₹99,99,99,999.")]
    public decimal Amount { get; set; }

    [MaxLength(150)]
    public string? PaidTo { get; set; }
}
