namespace PlotToProfit.API.Models.Responses;

// Report R4 and the Wages screen. Earned and paid are for the dates asked; Balance is all-time.
public class WorkerDuesRow
{
    public int WorkerId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Skill { get; set; } = string.Empty;
    public decimal DailyWage { get; set; }
    public bool IsActive { get; set; }
    public int PresentDays { get; set; }
    public int HalfDays { get; set; }
    public int AbsentDays { get; set; }
    public decimal Earned { get; set; }
    public decimal Advances { get; set; }
    public decimal WagesPaid { get; set; }
    public decimal Paid { get; set; }
    public decimal Balance { get; set; }
}
