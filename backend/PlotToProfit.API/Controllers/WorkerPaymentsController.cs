using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Repositories;

namespace PlotToProfit.API.Controllers;

// Advances and wage payments. They settle a worker's balance; they are not a project cost.
[Authorize(Roles = "Builder,Supervisor")]
[Route("api/worker-payments")]
public class WorkerPaymentsController(IWorkerRepository workers) : ApiControllerBase
{
    [Authorize(Roles = "Builder")]
    [HttpGet]
    public async Task<IActionResult> GetAll(int? workerId, string? paymentType,
        [FromQuery(Name = "from")] DateOnly? fromDate, [FromQuery(Name = "to")] DateOnly? toDate) =>
        Ok(await workers.GetPaymentsAsync(null, workerId, paymentType, fromDate, toDate));

    // A supervisor can give an advance on site; only the builder pays wages.
    [HttpPost]
    public async Task<IActionResult> Create(WorkerPaymentRequest request)
    {
        if (IsSupervisor && request.PaymentType != "Advance") return Refuse("Supervisors can only give advances.");
        return FromResult(await workers.ManagePaymentAsync("INSERT", null, request));
    }

    [Authorize(Roles = "Builder")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id) => FromResult(await workers.ManagePaymentAsync("DELETE", id));
}
