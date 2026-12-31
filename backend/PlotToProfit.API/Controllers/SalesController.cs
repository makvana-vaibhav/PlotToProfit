using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Repositories;

namespace PlotToProfit.API.Controllers;

// Selling units and the money received from buyers. Only the builder makes, changes or deletes a sale. The
// accountant sees sales and adds the payments. Supervisors never see sales.
//   New sale    -> the unit becomes Booked (only an Available unit can be sold)
//   Delete sale -> the unit is Available again (only when no money has been received)
//   Mark as sold is PUT /api/units/{id}/status.
[Authorize(Roles = "Builder,Accountant")]
[Route("api/sales")]
public class SalesController(ISaleRepository sales) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll(int? projectId, int? unitId, string? search) =>
        Ok(await sales.GetSalesAsync(null, projectId, unitId, search));

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id) => OkOrNotFound((await sales.GetSalesAsync(id)).FirstOrDefault());

    [Authorize(Roles = "Builder")]
    [HttpPost]
    public async Task<IActionResult> Create(SaleRequest request) =>
        FromResult(await sales.ManageSaleAsync("INSERT", null, request));

    [Authorize(Roles = "Builder")]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, SaleRequest request) =>
        FromResult(await sales.ManageSaleAsync("UPDATE", id, request));

    [Authorize(Roles = "Builder")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id) => FromResult(await sales.ManageSaleAsync("DELETE", id));

    [HttpGet("{id:int}/payments")]
    public async Task<IActionResult> Payments(int id) => Ok(await sales.GetSalePaymentsAsync(saleId: id));

    // The procedure refuses a payment above what the buyer still owes, or dated before the sale.
    [HttpPost("{id:int}/payments")]
    public async Task<IActionResult> AddPayment(int id, SalePaymentRequest request) =>
        FromResult(await sales.ManageSalePaymentAsync("INSERT", null, id, request));

    // A payment is deleted by its own id, so it has its own address.
    [Authorize(Roles = "Builder")]
    [HttpDelete("~/api/sale-payments/{id:int}")]
    public async Task<IActionResult> DeletePayment(int id) => FromResult(await sales.ManageSalePaymentAsync("DELETE", id));
}
