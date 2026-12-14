using PlotToProfit.API.Data;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Models.Responses;

namespace PlotToProfit.API.Repositories;

public class ProjectRepository(PlotToProfitDbContext context) : RepositoryBase(context), IProjectRepository
{
    public Task<List<ProjectRow>> GetProjectsAsync(int? projectId = null, string? status = null, bool showMoney = true) =>
        QueryAsync<ProjectRow>($"EXEC dbo.spProjectsGet @ProjectId = {projectId}, @Status = {status}, @ShowMoney = {showMoney}");

    public Task<ManageResult?> ManageProjectAsync(string action, int? projectId, ProjectRequest? r = null) =>
        QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spProjectsManage @Action = {action}, @ProjectId = {projectId}, @ProjectName = {r?.ProjectName},
                 @ProjectType = {r?.ProjectType}, @Location = {r?.Location}, @LandOwnerName = {r?.LandOwnerName},
                 @LandAreaSqYd = {r?.LandAreaSqYd}, @LandPrice = {r?.LandPrice}, @LandPurchaseDate = {r?.LandPurchaseDate},
                 @StartDate = {r?.StartDate}, @Status = {r?.Status}
            """);

    public Task<List<UnitRow>> GetUnitsAsync(int? unitId = null, int? projectId = null, string? status = null, bool showMoney = true) =>
        QueryAsync<UnitRow>($"""
            EXEC dbo.spUnitsGet @UnitId = {unitId}, @ProjectId = {projectId}, @Status = {status}, @ShowMoney = {showMoney}
            """);

    public Task<ManageResult?> ManageUnitAsync(string action, int? unitId, UnitRequest? r = null) =>
        QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spUnitsManage @Action = {action}, @UnitId = {unitId}, @ProjectId = {r?.ProjectId},
                 @UnitNumber = {r?.UnitNumber}, @UnitType = {r?.UnitType}, @Wing = {r?.Wing},
                 @FloorNumber = {r?.FloorNumber}, @AreaSqFt = {r?.AreaSqFt}
            """);

    public Task<ManageResult?> AddUnitsAsync(UnitBulkRequest r) =>
        QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spUnitsManage @Action = {"BULK"}, @ProjectId = {r.ProjectId}, @Prefix = {r.Prefix},
                 @FromNumber = {r.FromNumber}, @ToNumber = {r.ToNumber}, @UnitType = {r.UnitType},
                 @Wing = {r.Wing}, @FloorNumber = {r.FloorNumber}, @AreaSqFt = {r.AreaSqFt}
            """);

    public Task<ManageResult?> SetUnitStatusAsync(int unitId, string status) =>
        QueryFirstAsync<ManageResult>($"EXEC dbo.spUnitsManage @Action = {"STATUS"}, @UnitId = {unitId}, @Status = {status}");
}
