using PlotToProfit.API.Data;
using PlotToProfit.API.Models.Responses;
using PlotToProfit.API.Services;

namespace PlotToProfit.API.Repositories;

public class ReportRepository(PlotToProfitDbContext context, ICurrentBuilder builder)
    : RepositoryBase(context, builder), IReportRepository
{
    public Task<List<DashboardRow>> GetDashboardAsync() =>
        QueryAsync<DashboardRow>($"EXEC dbo.spDashboardGet @BuilderId = {BuilderId}");

    public Task<List<ProjectCostRow>> GetProjectCostAsync(int? projectId) =>
        QueryAsync<ProjectCostRow>($"EXEC dbo.spReportProjectCost @BuilderId = {BuilderId}, @ProjectId = {projectId}");

    public Task<List<UnitCostRow>> GetUnitCostAsync(int projectId) =>
        QueryAsync<UnitCostRow>($"EXEC dbo.spReportUnitCost @BuilderId = {BuilderId}, @ProjectId = {projectId}");

    public Task<List<MaterialReportRow>> GetMaterialsAsync(int? projectId, DateOnly? fromDate, DateOnly? toDate) =>
        QueryAsync<MaterialReportRow>($"""
            EXEC dbo.spReportMaterials @BuilderId = {BuilderId}, @ProjectId = {projectId}, @FromDate = {fromDate}, @ToDate = {toDate}
            """);

    public Task<List<WorkerDuesRow>> GetWorkerDuesAsync(DateOnly? fromDate, DateOnly? toDate, int? workerId = null) =>
        QueryAsync<WorkerDuesRow>($"""
            EXEC dbo.spReportWorkerDues @BuilderId = {BuilderId}, @FromDate = {fromDate}, @ToDate = {toDate}, @WorkerId = {workerId}
            """);

    public Task<List<BuyerDuesRow>> GetBuyerDuesAsync(int? projectId, bool onlyDue) =>
        QueryAsync<BuyerDuesRow>($"EXEC dbo.spReportBuyerDues @BuilderId = {BuilderId}, @ProjectId = {projectId}, @OnlyDue = {onlyDue}");

    public Task<CashRow?> GetCashAsync() =>
        QueryFirstAsync<CashRow>($"EXEC dbo.spReportCash @BuilderId = {BuilderId}");
}
