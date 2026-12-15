using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Models.Responses;

namespace PlotToProfit.API.Repositories;

// Quotations: estimates made before a project starts. Kept apart from the actual costs.
public interface IQuotationRepository
{
    Task<List<QuotationRow>> GetQuotationsAsync(int? quotationId = null, string? status = null, int? projectId = null);
    Task<List<QuotationUnitRow>> GetUnitsAsync(int quotationId);
    Task<List<QuotationItemRow>> GetItemsAsync(int quotationId);
    Task<ManageResult?> SaveAsync(string action, int? quotationId, QuotationRequest r);
    Task<ManageResult?> SetStatusAsync(int quotationId, string status);
    Task<ManageResult?> ConvertAsync(int quotationId, QuotationConvertRequest r);
    Task<ManageResult?> DeleteAsync(int quotationId);
}
