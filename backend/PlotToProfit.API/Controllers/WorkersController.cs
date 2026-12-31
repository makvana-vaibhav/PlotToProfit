using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Repositories;

namespace PlotToProfit.API.Controllers;

// Daily-wage workers with their balance (earned - paid).
// Workers are not tied to one project, so a supervisor sees all of their builder's workers: they need the list to
// mark attendance. They don't see wages or balances. Only the builder adds or changes workers.
[Authorize(Roles = "Builder,Accountant,Supervisor")]
[Route("api/workers")]
public class WorkersController(IWorkerRepository workers) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll(bool? isActive, string? search) =>
        Ok(await workers.GetWorkersAsync(isActive: isActive, search: search, showMoney: SeesMoney));

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id) => OkOrNotFound((await workers.GetWorkersAsync(id, showMoney: SeesMoney)).FirstOrDefault());

    [Authorize(Roles = "Builder")]
    [HttpPost]
    public async Task<IActionResult> Create(WorkerRequest request) =>
        FromResult(await workers.ManageWorkerAsync("INSERT", null, request));

    [Authorize(Roles = "Builder")]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, WorkerRequest request) =>
        FromResult(await workers.ManageWorkerAsync("UPDATE", id, request));

    // Refused once the worker has attendance or payments: deactivate them instead.
    [Authorize(Roles = "Builder")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id) => FromResult(await workers.ManageWorkerAsync("DELETE", id));
}
