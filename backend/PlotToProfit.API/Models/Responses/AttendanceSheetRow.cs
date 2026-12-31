namespace PlotToProfit.API.Models.Responses;

// One worker on the attendance sheet for a project and day. Status is empty until marked here;
// MarkedAtProjectName is filled when the worker was marked at another project that day.
// The wages are empty for a supervisor.
public class AttendanceSheetRow
{
    public int WorkerId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string Skill { get; set; } = string.Empty;
    public bool IsActive { get; set; }
    public int? AttendanceId { get; set; }
    public string? Status { get; set; }
    public decimal? DailyWage { get; set; }
    public decimal? WageEarned { get; set; }
    public int? MarkedAtProjectId { get; set; }
    public string? MarkedAtProjectName { get; set; }
}
