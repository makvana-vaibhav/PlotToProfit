using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Repositories;

namespace PlotToProfit.API.Controllers;

// Quotations: the estimate a builder makes before a project starts (land, units, estimated costs,
// expected sales). Builder only: supervisors never see prices.
// Estimates never mix with the actual costs; converting copies only the project and its units.
[Authorize(Roles = "Builder")]
[Route("api/quotations")]
public class QuotationsController(IQuotationRepository quotations) : ApiControllerBase
{
    // All quotations with their totals, newest first. ?status=Draft|Approved|Converted;
    // ?projectId= gives the quotation that project was made from.
    [HttpGet]
    public async Task<IActionResult> GetAll(string? status, int? projectId) =>
        Ok(await quotations.GetQuotationsAsync(status: status, projectId: projectId));

    // One quotation with its unit groups (and the estimate per unit) and its cost lines.
    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id)
    {
        var quotation = (await quotations.GetQuotationsAsync(id)).FirstOrDefault();
        if (quotation is null) return OkOrNotFound(null);
        return Ok(new
        {
            quotation,
            units = await quotations.GetUnitsAsync(id),
            items = await quotations.GetItemsAsync(id)
        });
    }

    [HttpPost]
    public async Task<IActionResult> Create(QuotationRequest request) =>
        FromResult(await quotations.SaveAsync("INSERT", null, request));

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, QuotationRequest request) =>
        FromResult(await quotations.SaveAsync("UPDATE", id, request));

    // Approve it, or take it back to Draft.
    [HttpPut("{id:int}/status")]
    public async Task<IActionResult> SetStatus(int id, QuotationStatusRequest request) =>
        FromResult(await quotations.SetStatusAsync(id, request.Status));

    // Makes an approved quotation into a project with all its units. The new project's id is in "id".
    [HttpPost("{id:int}/convert")]
    public async Task<IActionResult> Convert(int id, QuotationConvertRequest request) =>
        FromResult(await quotations.ConvertAsync(id, request));

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id) => FromResult(await quotations.DeleteAsync(id));
}
