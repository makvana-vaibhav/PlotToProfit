using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Repositories;
using PlotToProfit.API.Services;

namespace PlotToProfit.API.Controllers;

// Government approvals of a land or a project. The accountant keeps them up to date; only the builder deletes.
[Authorize(Roles = "Builder,Accountant")]
[Route("api/approvals")]
public class ApprovalsController(ILandRepository lands, IFileStore files) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll(int? projectId, int? landId, string? status) =>
        Ok(await lands.GetApprovalsAsync(null, projectId, landId, status));

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id) => OkOrNotFound((await lands.GetApprovalsAsync(id)).FirstOrDefault());

    [HttpPost]
    public async Task<IActionResult> Create(ApprovalRequest request)
    {
        if ((request.LandId is null) == (request.ProjectId is null)) return Refuse("Say which land or project this approval is for.");
        return FromResult(await lands.ManageApprovalAsync("INSERT", null, request));
    }

    // It stays with its land or project, whatever the request says.
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, ApprovalRequest request) =>
        FromResult(await lands.ManageApprovalAsync("UPDATE", id, request));

    // Its papers go with it.
    [Authorize(Roles = "Builder")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id) => FromResult(files.DeleteOld(await lands.ManageApprovalAsync("DELETE", id)));
}
