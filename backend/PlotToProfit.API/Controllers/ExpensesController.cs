using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Repositories;

namespace PlotToProfit.API.Controllers;

// Every other cost: POP work, transport, a lift... The builder and the accountant enter them; only the
// builder deletes. A supervisor never sees them.
[Authorize(Roles = "Builder,Accountant")]
[Route("api/expenses")]
public class ExpensesController(ICostRepository costs) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll(int? projectId, int? buildingId, int? unitId, string? category,
        [FromQuery(Name = "from")] DateOnly? fromDate, [FromQuery(Name = "to")] DateOnly? toDate) =>
        Ok(await costs.GetExpensesAsync(null, projectId, buildingId, unitId, category, fromDate, toDate));

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id) => OkOrNotFound((await costs.GetExpensesAsync(expenseId: id)).FirstOrDefault());

    [HttpPost]
    public async Task<IActionResult> Create(ExpenseRequest request) => FromResult(await costs.ManageExpenseAsync("INSERT", null, request));

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, ExpenseRequest request) =>
        FromResult(await costs.ManageExpenseAsync("UPDATE", id, request));

    [Authorize(Roles = "Builder")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id) => FromResult(await costs.ManageExpenseAsync("DELETE", id));
}
