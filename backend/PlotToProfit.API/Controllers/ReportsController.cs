using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Repositories;

namespace PlotToProfit.API.Controllers;

// The builder's dashboard and the six reports. Dates are optional: leave them out for all time.
// The ones that show profit (dashboard, R1 and R2) are for the builder only; the accountant gets the rest.
[Authorize(Roles = "Builder,Accountant")]
[Route("api/reports")]
public class ReportsController(IReportRepository reports) : ApiControllerBase
{
    // One card per project, plus what is still owed to workers. Worker dues are not per project
    // (a worker is paid as a person, not per site), so they come from the worker-dues report.
    // Only positive balances count as dues: a worker paid ahead doesn't reduce what others are owed.
    [Authorize(Roles = "Builder")]
    [HttpGet("dashboard")]
    public async Task<IActionResult> Dashboard()
    {
        var projects = await reports.GetDashboardAsync();
        var workerDues = (await reports.GetWorkerDuesAsync(null, null)).Where(w => w.Balance > 0).Sum(w => w.Balance);
        return Ok(new { projects, workerDues });
    }

    // R1: Land, Materials, Labour and Other costs, sales, money received and profit.
    [Authorize(Roles = "Builder")]
    [HttpGet("project-cost")]
    public async Task<IActionResult> ProjectCost(int? projectId) => Ok(await reports.GetProjectCostAsync(projectId));

    // R2: every unit of one project with its cost groups, price and profit.
    [Authorize(Roles = "Builder")]
    [HttpGet("unit-cost")]
    public async Task<IActionResult> UnitCost(int projectId) => Ok(await reports.GetUnitCostAsync(projectId));

    // R3: quantity and amount of each material bought.
    [HttpGet("materials")]
    public async Task<IActionResult> Materials(int? projectId,
        [FromQuery(Name = "from")] DateOnly? fromDate, [FromQuery(Name = "to")] DateOnly? toDate) =>
        Ok(await reports.GetMaterialsAsync(projectId, fromDate, toDate));

    // R4 and the Wages screen: earned and paid in the range, and the all-time balance to pay.
    [HttpGet("worker-dues")]
    public async Task<IActionResult> WorkerDues([FromQuery(Name = "from")] DateOnly? fromDate,
        [FromQuery(Name = "to")] DateOnly? toDate, int? workerId) =>
        Ok(await reports.GetWorkerDuesAsync(fromDate, toDate, workerId));

    // R5: what each buyer has paid and still owes. onlyDue=true leaves out buyers who paid in full.
    [HttpGet("buyer-dues")]
    public async Task<IActionResult> BuyerDues(int? projectId, bool onlyDue = false) =>
        Ok(await reports.GetBuyerDuesAsync(projectId, onlyDue));

    // R6: cash in hand and what it is made of, for the whole business. One object, not a list.
    [HttpGet("cash")]
    public async Task<IActionResult> Cash() => Ok(await reports.GetCashAsync());
}
