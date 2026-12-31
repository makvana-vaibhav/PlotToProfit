using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Repositories;
using PlotToProfit.API.Services;

namespace PlotToProfit.API.Controllers;

// Projects, each on part of a land. Only the builder adds, edits or deletes them.
[Authorize(Roles = "Builder,Accountant,Supervisor")]
[Route("api/projects")]
public class ProjectsController(IProjectRepository projects, IFileStore files) : ApiControllerBase
{
    // A supervisor only gets their own project, without the land cost.
    [HttpGet]
    public async Task<IActionResult> GetAll(string? status) =>
        Ok(await projects.GetProjectsAsync(ProjectFor(null), status, showMoney: SeesMoney));

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id)
    {
        if (OutsideMyProject(id)) return NotAllowed();
        return OkOrNotFound((await projects.GetProjectsAsync(id, showMoney: SeesMoney)).FirstOrDefault());
    }

    // A new project gets its checklist of approvals straight away.
    [Authorize(Roles = "Builder")]
    [HttpPost]
    public async Task<IActionResult> Create(ProjectRequest request) =>
        FromResult(await projects.ManageProjectAsync("INSERT", null, request));

    [Authorize(Roles = "Builder")]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, ProjectRequest request) =>
        FromResult(await projects.ManageProjectAsync("UPDATE", id, request));

    // Its approvals and papers go with it. Refused when it has units, costs or users.
    [Authorize(Roles = "Builder")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id) => FromResult(files.DeleteOld(await projects.ManageProjectAsync("DELETE", id)));
}
