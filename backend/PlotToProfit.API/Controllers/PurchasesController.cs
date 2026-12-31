using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Repositories;

namespace PlotToProfit.API.Controllers;

// Materials bought.
//   A supervisor records what arrived at their own project (what, how much, from whom) and never sees or
//   enters a rate. The accountant or the builder fills the rate in when the bill comes.
//   Only the builder deletes.
[Authorize(Roles = "Builder,Accountant,Supervisor")]
[Route("api/purchases")]
public class PurchasesController(ICostRepository costs) : ApiControllerBase
{
    // needsRate=true gives only the purchases still waiting for their rate.
    [HttpGet]
    public async Task<IActionResult> GetAll(int? projectId, int? buildingId, int? unitId, int? materialId,
        [FromQuery(Name = "from")] DateOnly? fromDate, [FromQuery(Name = "to")] DateOnly? toDate, bool needsRate = false)
    {
        if (OutsideMyProject(projectId)) return NotAllowed();
        return Ok(await costs.GetPurchasesAsync(null, ProjectFor(projectId), buildingId, unitId, materialId, fromDate, toDate, needsRate, SeesMoney));
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id)
    {
        var purchase = (await costs.GetPurchasesAsync(purchaseId: id, showMoney: SeesMoney)).FirstOrDefault();
        if (purchase is not null && OutsideMyProject(purchase.ProjectId)) return NotAllowed();
        return OkOrNotFound(purchase);
    }

    [HttpPost]
    public async Task<IActionResult> Create(PurchaseRequest request)
    {
        if (OutsideMyProject(request.ProjectId)) return NotAllowed();
        if (IsSupervisor && request.Rate is not null) return Refuse("Leave the rate empty: the accountant or the builder fills it in.");
        return FromResult(await costs.ManagePurchaseAsync("INSERT", null, request));
    }

    [Authorize(Roles = "Builder,Accountant")]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, PurchaseRequest request) =>
        FromResult(await costs.ManagePurchaseAsync("UPDATE", id, request));

    [Authorize(Roles = "Builder")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id) => FromResult(await costs.ManagePurchaseAsync("DELETE", id));
}
