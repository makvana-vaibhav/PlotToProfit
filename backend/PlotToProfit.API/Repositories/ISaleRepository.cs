using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Models.Responses;

namespace PlotToProfit.API.Repositories;

// Sales of units and the money received from buyers.
public interface ISaleRepository
{
    Task<List<SaleRow>> GetSalesAsync(int? saleId = null, int? projectId = null, int? unitId = null, string? search = null);
    Task<ManageResult?> ManageSaleAsync(string action, int? saleId, SaleRequest? r = null);

    Task<List<SalePaymentRow>> GetSalePaymentsAsync(int? salePaymentId = null, int? saleId = null);
    Task<ManageResult?> ManageSalePaymentAsync(string action, int? salePaymentId, int? saleId = null, SalePaymentRequest? r = null);
}
