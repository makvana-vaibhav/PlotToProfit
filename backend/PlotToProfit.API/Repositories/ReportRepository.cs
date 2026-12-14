using PlotToProfit.API.Data;
using PlotToProfit.API.Models.Responses;

namespace PlotToProfit.API.Repositories;

public class ReportRepository(PlotToProfitDbContext context) : RepositoryBase(context), IReportRepository
{
    public Task<List<DashboardRow>> GetDashboardAsync() =>
        QueryAsync<DashboardRow>($"EXEC dbo.spDashboardGet");

    public Task<List<ProjectCostRow>> GetProjectCostAsync(int? projectId) =>
        QueryAsync<ProjectCostRow>($"EXEC dbo.spReportProjectCost @ProjectId = {projectId}");

    public Task<List<UnitCostRow>> GetUnitCostAsync(int projectId) =>
        QueryAsync<UnitCostRow>($"EXEC dbo.spReportUnitCost @ProjectId = {projectId}");

    public Task<List<MaterialReportRow>> GetMaterialsAsync(int? projectId, DateOnly? fromDate, DateOnly? toDate) =>
        QueryAsync<MaterialReportRow>($"""
            EXEC dbo.spReportMaterials @ProjectId = {projectId}, @FromDate = {fromDate}, @ToDate = {toDate}
            """);

    public Task<List<WorkerDuesRow>> GetWorkerDuesAsync(DateOnly? fromDate, DateOnly? toDate, int? workerId = null) =>
        QueryAsync<WorkerDuesRow>($"""
            EXEC dbo.spReportWorkerDues @FromDate = {fromDate}, @ToDate = {toDate}, @WorkerId = {workerId}
            """);

    public Task<List<BuyerDuesRow>> GetBuyerDuesAsync(int? projectId, bool onlyDue) =>
        QueryAsync<BuyerDuesRow>($"EXEC dbo.spReportBuyerDues @ProjectId = {projectId}, @OnlyDue = {onlyDue}");
}
