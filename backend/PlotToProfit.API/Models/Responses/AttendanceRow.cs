namespace PlotToProfit.API.Models.Responses;

// One saved attendance day. The wages are empty for a supervisor.
public class AttendanceRow
{
    public int AttendanceId { get; set; }
    public int WorkerId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Skill { get; set; } = string.Empty;
    public int ProjectId { get; set; }
    public string ProjectName { get; set; } = string.Empty;
    public DateOnly AttendanceDate { get; set; }
    public string Status { get; set; } = string.Empty;
    public decimal? DailyWage { get; set; }
    public decimal? WageEarned { get; set; }
    public DateTime CreatedAt { get; set; }
}
