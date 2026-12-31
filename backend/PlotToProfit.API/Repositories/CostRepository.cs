using PlotToProfit.API.Data;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Models.Responses;
using PlotToProfit.API.Services;

namespace PlotToProfit.API.Repositories;

public class CostRepository(PlotToProfitDbContext context, ICurrentBuilder builder)
    : RepositoryBase(context, builder), ICostRepository
{
    public Task<List<MaterialRow>> GetMaterialsAsync(int? materialId = null) =>
        QueryAsync<MaterialRow>($"EXEC dbo.spMaterialsGet @BuilderId = {BuilderId}, @MaterialId = {materialId}");

    public Task<ManageResult?> ManageMaterialAsync(string action, int? materialId, MaterialRequest? r = null) =>
        QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spMaterialsManage @BuilderId = {BuilderId}, @Action = {action}, @MaterialId = {materialId},
                 @MaterialName = {r?.MaterialName}, @MeasureUnit = {r?.MeasureUnit}
            """);

    public Task<List<PurchaseRow>> GetPurchasesAsync(int? purchaseId = null, int? projectId = null, int? buildingId = null, int? unitId = null,
        int? materialId = null, DateOnly? fromDate = null, DateOnly? toDate = null, bool needsRate = false, bool showMoney = true) =>
        QueryAsync<PurchaseRow>($"""
            EXEC dbo.spMaterialPurchasesGet @BuilderId = {BuilderId}, @PurchaseId = {purchaseId}, @ProjectId = {projectId},
                 @BuildingId = {buildingId}, @UnitId = {unitId}, @MaterialId = {materialId}, @FromDate = {fromDate}, @ToDate = {toDate},
                 @NeedsRate = {needsRate}, @ShowMoney = {showMoney}
            """);

    public Task<ManageResult?> ManagePurchaseAsync(string action, int? purchaseId, PurchaseRequest? r = null) =>
        QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spMaterialPurchasesManage @BuilderId = {BuilderId}, @Action = {action}, @PurchaseId = {purchaseId}, @ProjectId = {r?.ProjectId},
                 @BuildingId = {r?.BuildingId}, @UnitId = {r?.UnitId}, @MaterialId = {r?.MaterialId}, @PurchaseDate = {r?.PurchaseDate},
                 @Quantity = {r?.Quantity}, @Rate = {r?.Rate}, @SupplierName = {r?.SupplierName}, @Notes = {r?.Notes}
            """);

    public Task<List<ExpenseRow>> GetExpensesAsync(int? expenseId = null, int? projectId = null, int? buildingId = null, int? unitId = null,
        string? category = null, DateOnly? fromDate = null, DateOnly? toDate = null) =>
        QueryAsync<ExpenseRow>($"""
            EXEC dbo.spExpensesGet @BuilderId = {BuilderId}, @ExpenseId = {expenseId}, @ProjectId = {projectId},
                 @BuildingId = {buildingId}, @UnitId = {unitId}, @Category = {category}, @FromDate = {fromDate}, @ToDate = {toDate}
            """);

    public Task<ManageResult?> ManageExpenseAsync(string action, int? expenseId, ExpenseRequest? r = null) =>
        QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spExpensesManage @BuilderId = {BuilderId}, @Action = {action}, @ExpenseId = {expenseId}, @ProjectId = {r?.ProjectId},
                 @BuildingId = {r?.BuildingId}, @UnitId = {r?.UnitId}, @ExpenseDate = {r?.ExpenseDate}, @Category = {r?.Category},
                 @Description = {r?.Description}, @Amount = {r?.Amount}, @PaidTo = {r?.PaidTo}
            """);
}
