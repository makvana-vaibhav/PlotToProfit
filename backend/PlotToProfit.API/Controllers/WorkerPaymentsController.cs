using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Repositories;

namespace PlotToProfit.API.Controllers;

// Advances and wage payments. They settle a worker's balance; they are not a project cost.
// The builder and the accountant enter them; only the builder deletes. A supervisor never sees them.
[Authorize(Roles = "Builder,Accountant")]
[Route("api/worker-payments")]
public class WorkerPaymentsController(IWorkerRepository workers) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll(int? workerId, string? paymentType,
        [FromQuery(Name = "from")] DateOnly? fromDate, [FromQuery(Name = "to")] DateOnly? toDate) =>
        Ok(await workers.GetPaymentsAsync(null, workerId, paymentType, fromDate, toDate));

    [HttpPost]
    public async Task<IActionResult> Create(WorkerPaymentRequest request) =>
        FromResult(await workers.ManagePaymentAsync("INSERT", null, request));

    [Authorize(Roles = "Builder")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id) => FromResult(await workers.ManagePaymentAsync("DELETE", id));
}
