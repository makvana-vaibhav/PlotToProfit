using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Repositories;

namespace PlotToProfit.API.Controllers;

// Projects with their land. Only the builder adds, edits or deletes them.
[Authorize(Roles = "Builder,Supervisor")]
[Route("api/projects")]
public class ProjectsController(IProjectRepository projects) : ApiControllerBase
{
    // A supervisor only gets their own project, without the land price.
    [HttpGet]
    public async Task<IActionResult> GetAll(string? status) =>
        Ok(await projects.GetProjectsAsync(ProjectFor(null), status, showMoney: IsBuilder));

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id)
    {
        if (OutsideMyProject(id)) return NotAllowed();
        return OkOrNotFound((await projects.GetProjectsAsync(id, showMoney: IsBuilder)).FirstOrDefault());
    }

    [Authorize(Roles = "Builder")]
    [HttpPost]
    public async Task<IActionResult> Create(ProjectRequest request) =>
        FromResult(await projects.ManageProjectAsync("INSERT", null, request));

    [Authorize(Roles = "Builder")]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, ProjectRequest request) =>
        FromResult(await projects.ManageProjectAsync("UPDATE", id, request));

    [Authorize(Roles = "Builder")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id) => FromResult(await projects.ManageProjectAsync("DELETE", id));
}
