using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Repositories;

namespace PlotToProfit.API.Controllers;

// The list of materials. Everyone needs it to enter purchases; only the builder changes it.
[Authorize(Roles = "Builder,Accountant,Supervisor")]
[Route("api/materials")]
public class MaterialsController(ICostRepository costs) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll() => Ok(await costs.GetMaterialsAsync());

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id) => OkOrNotFound((await costs.GetMaterialsAsync(id)).FirstOrDefault());

    [Authorize(Roles = "Builder")]
    [HttpPost]
    public async Task<IActionResult> Create(MaterialRequest request) =>
        FromResult(await costs.ManageMaterialAsync("INSERT", null, request));

    [Authorize(Roles = "Builder")]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, MaterialRequest request) =>
        FromResult(await costs.ManageMaterialAsync("UPDATE", id, request));

    [Authorize(Roles = "Builder")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id) => FromResult(await costs.ManageMaterialAsync("DELETE", id));
}
