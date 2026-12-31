using PlotToProfit.API.Models.Responses;

namespace PlotToProfit.API.Repositories;

// The builder's dashboard and the six reports (R1 to R6).
public interface IReportRepository
{
    Task<List<DashboardRow>> GetDashboardAsync();
    Task<List<ProjectCostRow>> GetProjectCostAsync(int? projectId);
    Task<List<UnitCostRow>> GetUnitCostAsync(int projectId);
    Task<List<MaterialReportRow>> GetMaterialsAsync(int? projectId, DateOnly? fromDate, DateOnly? toDate);
    Task<List<WorkerDuesRow>> GetWorkerDuesAsync(DateOnly? fromDate, DateOnly? toDate, int? workerId = null);
    Task<List<BuyerDuesRow>> GetBuyerDuesAsync(int? projectId, bool onlyDue);
    Task<CashRow?> GetCashAsync();
}
