using System.ComponentModel.DataAnnotations;
using PlotToProfit.API.Helpers;

namespace PlotToProfit.API.Models.Requests;

// The whole sheet for one project and day, saved in one call.
public class AttendanceSheetRequest
{
    [Range(1, int.MaxValue, ErrorMessage = "Select a project.")]
    public int ProjectId { get; set; }

    [Required, NotInFuture]
    public DateOnly? AttendanceDate { get; set; }

    [Required, MinLength(1, ErrorMessage = "Mark at least one worker.")]
    public List<AttendanceMark> Rows { get; set; } = [];
}

public class AttendanceMark
{
    [Range(1, int.MaxValue, ErrorMessage = "Select a worker.")]
    public int WorkerId { get; set; }

    [AllowedValues("Present", "Half Day", "Absent", ErrorMessage = "Status must be Present, Half Day or Absent.")]
    public string Status { get; set; } = "Present";
}
