using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Repositories;

namespace PlotToProfit.API.Controllers;

// Every other cost: POP work, transport, stamp duty... Same rules as purchases:
// a supervisor adds and sees their own project's expenses, only the builder edits or deletes.
[Authorize(Roles = "Builder,Supervisor")]
[Route("api/expenses")]
public class ExpensesController(ICostRepository costs) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll(int? projectId, int? unitId, string? category,
        [FromQuery(Name = "from")] DateOnly? fromDate, [FromQuery(Name = "to")] DateOnly? toDate)
    {
        if (OutsideMyProject(projectId)) return NotAllowed();
        return Ok(await costs.GetExpensesAsync(null, ProjectFor(projectId), unitId, category, fromDate, toDate));
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id)
    {
        var expense = (await costs.GetExpensesAsync(expenseId: id)).FirstOrDefault();
        if (expense is not null && OutsideMyProject(expense.ProjectId)) return NotAllowed();
        return OkOrNotFound(expense);
    }

    [HttpPost]
    public async Task<IActionResult> Create(ExpenseRequest request)
    {
        if (OutsideMyProject(request.ProjectId)) return NotAllowed();
        return FromResult(await costs.ManageExpenseAsync("INSERT", null, request));
    }

    [Authorize(Roles = "Builder")]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, ExpenseRequest request) =>
        FromResult(await costs.ManageExpenseAsync("UPDATE", id, request));

    [Authorize(Roles = "Builder")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id) => FromResult(await costs.ManageExpenseAsync("DELETE", id));
}
