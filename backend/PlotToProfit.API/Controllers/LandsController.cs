using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Repositories;
using PlotToProfit.API.Services;

namespace PlotToProfit.API.Controllers;

// The lands the builder bought. Everything starts here: a project uses part of a land.
// A supervisor never sees them, because a land is all about its price and papers.
[Authorize(Roles = "Builder,Accountant")]
[Route("api/lands")]
public class LandsController(ILandRepository lands, IFileStore files) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll() => Ok(await lands.GetLandsAsync());

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id) => OkOrNotFound((await lands.GetLandsAsync(id)).FirstOrDefault());

    // A new land gets its checklist of papers and its NA permission straight away.
    [Authorize(Roles = "Builder")]
    [HttpPost]
    public async Task<IActionResult> Create(LandRequest request) =>
        FromResult(await lands.ManageLandAsync("INSERT", null, request));

    [Authorize(Roles = "Builder")]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, LandRequest request) =>
        FromResult(await lands.ManageLandAsync("UPDATE", id, request));

    // Its papers go with it. Refused when a project is built on it.
    [Authorize(Roles = "Builder")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id) => FromResult(files.DeleteOld(await lands.ManageLandAsync("DELETE", id)));
}
