using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Repositories;

namespace PlotToProfit.API.Controllers;

// Materials bought. A supervisor can add and see purchases for their own project;
// only the builder edits or deletes them.
[Authorize(Roles = "Builder,Supervisor")]
[Route("api/purchases")]
public class PurchasesController(ICostRepository costs) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll(int? projectId, int? unitId, int? materialId,
        [FromQuery(Name = "from")] DateOnly? fromDate, [FromQuery(Name = "to")] DateOnly? toDate)
    {
        if (OutsideMyProject(projectId)) return NotAllowed();
        return Ok(await costs.GetPurchasesAsync(null, ProjectFor(projectId), unitId, materialId, fromDate, toDate));
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id)
    {
        var purchase = (await costs.GetPurchasesAsync(purchaseId: id)).FirstOrDefault();
        if (purchase is not null && OutsideMyProject(purchase.ProjectId)) return NotAllowed();
        return OkOrNotFound(purchase);
    }

    [HttpPost]
    public async Task<IActionResult> Create(PurchaseRequest request)
    {
        if (OutsideMyProject(request.ProjectId)) return NotAllowed();
        return FromResult(await costs.ManagePurchaseAsync("INSERT", null, request));
    }

    [Authorize(Roles = "Builder")]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, PurchaseRequest request) =>
        FromResult(await costs.ManagePurchaseAsync("UPDATE", id, request));

    [Authorize(Roles = "Builder")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id) => FromResult(await costs.ManagePurchaseAsync("DELETE", id));
}
