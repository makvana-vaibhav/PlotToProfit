namespace PlotToProfit.API.Models.Responses;

// Balance = everything earned - everything paid. Below 0 means the worker has been paid ahead.
// The wage and the balance are empty for a supervisor.
public class WorkerRow
{
    public int WorkerId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string? PhoneNumber { get; set; }
    public string Skill { get; set; } = string.Empty;
    public decimal? DailyWage { get; set; }
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }
    public decimal? Earned { get; set; }
    public decimal? Paid { get; set; }
    public decimal? Balance { get; set; }
    public DateOnly? LastWorkedOn { get; set; }
}
