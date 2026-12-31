using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Repositories;

namespace PlotToProfit.API.Controllers;

// The builder's own money and loans. Cash, not unit costs: they only count in the cash report.
[Authorize(Roles = "Builder,Accountant")]
[Route("api/funds")]
public class FundsController(IFundRepository funds) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll([FromQuery(Name = "from")] DateOnly? fromDate, [FromQuery(Name = "to")] DateOnly? toDate, string? entryType) =>
        Ok(await funds.GetFundsAsync(null, entryType, fromDate, toDate));

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id) => OkOrNotFound((await funds.GetFundsAsync(id)).FirstOrDefault());

    [HttpPost]
    public async Task<IActionResult> Create(FundRequest request) => FromResult(await funds.ManageFundAsync("INSERT", null, request));

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, FundRequest request) => FromResult(await funds.ManageFundAsync("UPDATE", id, request));

    [Authorize(Roles = "Builder")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id) => FromResult(await funds.ManageFundAsync("DELETE", id));
}
