using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Helpers;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Repositories;

namespace PlotToProfit.API.Controllers;

// The supervisor marks attendance, and the builder corrects it. The accountant only reads it.
[Authorize(Roles = "Builder,Accountant,Supervisor")]
[Route("api/attendance")]
public class AttendanceController(IWorkerRepository workers) : ApiControllerBase
{
    // The "mark attendance" screen: every active worker with their status at this project for one day.
    // A supervisor gets their own project's sheet; leaving the date out means today.
    [HttpGet("sheet")]
    public async Task<IActionResult> Sheet(int? projectId, DateOnly? date)
    {
        if (OutsideMyProject(projectId)) return NotAllowed();
        var project = ProjectFor(projectId);
        if (project is null) return Refuse("Select a project.");
        return Ok(await workers.GetAttendanceSheetAsync(project.Value, date ?? AppClock.Today, SeesMoney));
    }

    // Saves the whole sheet in one call. Each row is "add or update the day", so pressing Save
    // again is safe. A supervisor marks only today, at their own project; the builder can
    // correct any past day.
    [Authorize(Roles = "Builder,Supervisor")]
    [HttpPost("sheet")]
    public async Task<IActionResult> SaveSheet(AttendanceSheetRequest request)
    {
        if (OutsideMyProject(request.ProjectId)) return NotAllowed();
        if (IsSupervisor && request.AttendanceDate != AppClock.Today)
            return Refuse("You can mark attendance for today only. Ask the builder to correct an older day.");

        var failed = new List<string>();
        foreach (var row in request.Rows)
        {
            var result = await workers.SaveAttendanceAsync(row.WorkerId, request.ProjectId, request.AttendanceDate!.Value, row.Status);
            if (result?.Success != 1) failed.Add(DbErrorMessageMapper.Friendly(result?.Message));
        }

        // Keep the rows that could be saved, and say which could not (e.g. marked at another project).
        if (failed.Count > 0)
            return Refuse($"Saved {request.Rows.Count - failed.Count} of {request.Rows.Count}. {failed[0]}");
        return Ok(new { success = 1, message = "Attendance saved.", id = (int?)null });
    }

    // Saved days, e.g. one worker's history or one project's week.
    // A supervisor sees only the days marked at their own project.
    [HttpGet]
    public async Task<IActionResult> History(int? workerId, int? projectId,
        [FromQuery(Name = "from")] DateOnly? fromDate, [FromQuery(Name = "to")] DateOnly? toDate)
    {
        if (OutsideMyProject(projectId)) return NotAllowed();
        return Ok(await workers.GetAttendanceAsync(workerId, ProjectFor(projectId), fromDate, toDate, SeesMoney));
    }

    [Authorize(Roles = "Builder")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id) => FromResult(await workers.DeleteAttendanceAsync(id));
}
