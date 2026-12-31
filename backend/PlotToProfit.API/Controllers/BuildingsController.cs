using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Repositories;

namespace PlotToProfit.API.Controllers;

// The buildings of a project. There is no money here, so a supervisor sees the same as the others.
[Authorize(Roles = "Builder,Accountant,Supervisor")]
[Route("api/buildings")]
public class BuildingsController(IProjectRepository projects) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll(int? projectId)
    {
        if (OutsideMyProject(projectId)) return NotAllowed();
        return Ok(await projects.GetBuildingsAsync(projectId: ProjectFor(projectId)));
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id)
    {
        var building = (await projects.GetBuildingsAsync(buildingId: id)).FirstOrDefault();
        if (building is not null && OutsideMyProject(building.ProjectId)) return NotAllowed();
        return OkOrNotFound(building);
    }

    // The building and all its units in one go: everything is saved, or nothing.
    [Authorize(Roles = "Builder")]
    [HttpPost]
    public async Task<IActionResult> Create(NewBuildingRequest request)
    {
        if (request.ProjectId is null) return Refuse("Select a project.");
        return FromResult(await projects.ManageBuildingAsync("INSERT", null, request, request.Units));
    }

    // Name, type, floors and progress. The units are changed under /api/units.
    [Authorize(Roles = "Builder")]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, BuildingRequest request) =>
        FromResult(await projects.ManageBuildingAsync("UPDATE", id, request));

    // Its units go with it. Refused when the building or one of its units has costs or a sale.
    [Authorize(Roles = "Builder")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id) => FromResult(await projects.ManageBuildingAsync("DELETE", id));
}
