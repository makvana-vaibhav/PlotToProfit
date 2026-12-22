using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Repositories;

namespace PlotToProfit.API.Controllers;

// Units of a project, with what each one cost, its sale and its profit (for the builder).
[Authorize(Roles = "Builder,Supervisor")]
[Route("api/units")]
public class UnitsController(IProjectRepository projects) : ApiControllerBase
{
    // A supervisor sees the units of their own project: number, type, size and status, no prices.
    [HttpGet]
    public async Task<IActionResult> GetAll(int? projectId, string? status)
    {
        if (OutsideMyProject(projectId)) return NotAllowed();
        return Ok(await projects.GetUnitsAsync(projectId: ProjectFor(projectId), status: status, showMoney: IsBuilder));
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id)
    {
        var unit = (await projects.GetUnitsAsync(unitId: id, showMoney: IsBuilder)).FirstOrDefault();
        if (unit is not null && OutsideMyProject(unit.ProjectId)) return NotAllowed();
        return OkOrNotFound(unit);
    }

    [Authorize(Roles = "Builder")]
    [HttpPost]
    public async Task<IActionResult> Create(UnitRequest request) =>
        FromResult(await projects.ManageUnitAsync("INSERT", null, request));

    // "RH-01 to RH-20" in one go. If any of those numbers exists, none are added.
    [Authorize(Roles = "Builder")]
    [HttpPost("bulk")]
    public async Task<IActionResult> CreateMany(UnitBulkRequest request) =>
        FromResult(await projects.AddUnitsAsync(request));

    // Units listed one by one, such as a whole building: A-101 ... D-1502. All are added, or none.
    [Authorize(Roles = "Builder")]
    [HttpPost("many")]
    public async Task<IActionResult> CreateList(UnitManyRequest request) =>
        FromResult(await projects.AddUnitListAsync(request));

    // Change many units of one project at once; only what is filled in changes.
    [Authorize(Roles = "Builder")]
    [HttpPut("many")]
    public async Task<IActionResult> UpdateMany(UnitEditManyRequest request) =>
        FromResult(await projects.EditUnitsAsync(request));

    [Authorize(Roles = "Builder")]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, UnitRequest request) =>
        FromResult(await projects.ManageUnitAsync("UPDATE", id, request));

    // "Mark as sold". Booked and Available are set by saving or deleting the sale.
    [Authorize(Roles = "Builder")]
    [HttpPut("{id:int}/status")]
    public async Task<IActionResult> SetStatus(int id, UnitStatusRequest request) =>
        FromResult(await projects.SetUnitStatusAsync(id, request.Status));

    [Authorize(Roles = "Builder")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id) => FromResult(await projects.ManageUnitAsync("DELETE", id));
}
