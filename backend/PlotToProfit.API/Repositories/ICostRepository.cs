using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Models.Responses;

namespace PlotToProfit.API.Repositories;

// What the project spends on: the list of materials, purchases and other expenses.
public interface ICostRepository
{
    Task<List<MaterialRow>> GetMaterialsAsync(int? materialId = null);
    Task<ManageResult?> ManageMaterialAsync(string action, int? materialId, MaterialRequest? r = null);

    Task<List<PurchaseRow>> GetPurchasesAsync(int? purchaseId = null, int? projectId = null, int? unitId = null,
        int? materialId = null, DateOnly? fromDate = null, DateOnly? toDate = null);
    Task<ManageResult?> ManagePurchaseAsync(string action, int? purchaseId, PurchaseRequest? r = null);

    Task<List<ExpenseRow>> GetExpensesAsync(int? expenseId = null, int? projectId = null, int? unitId = null,
        string? category = null, DateOnly? fromDate = null, DateOnly? toDate = null);
    Task<ManageResult?> ManageExpenseAsync(string action, int? expenseId, ExpenseRequest? r = null);
}
