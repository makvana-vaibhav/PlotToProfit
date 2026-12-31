using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Helpers;
using PlotToProfit.API.Models.Responses;
using PlotToProfit.API.Services;

namespace PlotToProfit.API.Controllers;

// Base for every controller: all endpoints need a logged-in user unless marked [AllowAnonymous].
[ApiController]
[Authorize]
public abstract class ApiControllerBase : ControllerBase
{
    // Id of the logged-in user, taken from the "sub" claim of the JWT (see TokenService).
    protected int CurrentUserId => int.Parse(User.FindFirstValue(JwtRegisteredClaimNames.Sub)!);

    protected bool IsBuilder => User.IsInRole("Builder");
    protected bool IsSupervisor => User.IsInRole("Supervisor");

    // What a list may contain. The procedures leave the hidden columns empty, so the money never
    // leaves the database for someone who may not see it.
    protected bool SeesMoney => !IsSupervisor;    // the builder and the accountant
    protected bool SeesProfit => IsBuilder;       // only the builder

    // The supervisor's project, from the login token. Empty for the builder and the accountant.
    protected int? MyProjectId =>
        int.TryParse(User.FindFirstValue(ClaimNames.ProjectId), out var id) ? id : null;

    // Turns the result of a ...Manage procedure into 200 OK or 400 Bad Request.
    protected IActionResult FromResult(ManageResult? result)
    {
        if (result?.Success == 1) return Ok(result);

        result ??= new ManageResult { Message = "Something went wrong. Please try again." };
        result.Message = DbErrorMessageMapper.Friendly(result.Message);
        return BadRequest(result);
    }

    protected IActionResult OkOrNotFound(object? row) =>
        row is null ? NotFound(new { success = 0, message = "Record not found." }) : Ok(row);

    protected IActionResult Refuse(string message) => BadRequest(new { success = 0, message });

    protected IActionResult NotAllowed(string message = "You can only work on your own project.") =>
        StatusCode(StatusCodes.Status403Forbidden, new { success = 0, message });

    // ---- Who may touch what ------------------------------------------------------------
    // A builder sees everything of their own and nothing of another builder: the repositories send
    // the builder's id with every call (see CurrentBuilder). An accountant works on all projects of their
    // builder, and never sees profit. A supervisor works only on the one project in their token, whatever
    // the request says, and never sees money.

    // True when a supervisor asks for a project that is not theirs.
    protected bool OutsideMyProject(int? projectId) =>
        IsSupervisor && projectId is not null && projectId != MyProjectId;

    // The project to use for a list: always the supervisor's own; for the others, what was asked
    // (null = every project).
    protected int? ProjectFor(int? projectId) => IsSupervisor ? MyProjectId : projectId;
}
