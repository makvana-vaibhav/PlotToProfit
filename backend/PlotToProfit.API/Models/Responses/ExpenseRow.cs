namespace PlotToProfit.API.Models.Responses;

// UnitId is empty when the expense was for the whole project.
public class ExpenseRow
{
    public int ExpenseId { get; set; }
    public int ProjectId { get; set; }
    public string ProjectName { get; set; } = string.Empty;
    public int? UnitId { get; set; }
    public string? UnitNumber { get; set; }
    public DateOnly ExpenseDate { get; set; }
    public string Category { get; set; } = string.Empty;
    public string Description { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public string? PaidTo { get; set; }
    public DateTime CreatedAt { get; set; }
}
