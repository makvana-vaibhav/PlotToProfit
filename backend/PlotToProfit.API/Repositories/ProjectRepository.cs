using System.Text.Json;
using PlotToProfit.API.Data;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Models.Responses;
using PlotToProfit.API.Services;

namespace PlotToProfit.API.Repositories;

public class ProjectRepository(PlotToProfitDbContext context, ICurrentBuilder builder)
    : RepositoryBase(context, builder), IProjectRepository
{
    public Task<List<ProjectRow>> GetProjectsAsync(int? projectId = null, string? status = null, bool showMoney = true) =>
        QueryAsync<ProjectRow>($"EXEC dbo.spProjectsGet @BuilderId = {BuilderId}, @ProjectId = {projectId}, @Status = {status}, @ShowMoney = {showMoney}");

    public Task<ManageResult?> ManageProjectAsync(string action, int? projectId, ProjectRequest? r = null) =>
        QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spProjectsManage @BuilderId = {BuilderId}, @Action = {action}, @ProjectId = {projectId}, @ProjectName = {r?.ProjectName},
                 @ProjectType = {r?.ProjectType}, @Location = {r?.Location}, @LandOwnerName = {r?.LandOwnerName},
                 @LandAreaSqYd = {r?.LandAreaSqYd}, @LandPrice = {r?.LandPrice}, @LandPurchaseDate = {r?.LandPurchaseDate},
                 @StartDate = {r?.StartDate}, @Status = {r?.Status}
            """);

    public Task<List<UnitRow>> GetUnitsAsync(int? unitId = null, int? projectId = null, string? status = null, bool showMoney = true) =>
        QueryAsync<UnitRow>($"""
            EXEC dbo.spUnitsGet @BuilderId = {BuilderId}, @UnitId = {unitId}, @ProjectId = {projectId}, @Status = {status}, @ShowMoney = {showMoney}
            """);

    public Task<ManageResult?> ManageUnitAsync(string action, int? unitId, UnitRequest? r = null) =>
        QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spUnitsManage @BuilderId = {BuilderId}, @Action = {action}, @UnitId = {unitId}, @ProjectId = {r?.ProjectId},
                 @UnitNumber = {r?.UnitNumber}, @UnitType = {r?.UnitType}, @Wing = {r?.Wing},
                 @FloorNumber = {r?.FloorNumber}, @AreaSqFt = {r?.AreaSqFt}
            """);

    public Task<ManageResult?> AddUnitsAsync(UnitBulkRequest r) =>
        QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spUnitsManage @BuilderId = {BuilderId}, @Action = {"BULK"}, @ProjectId = {r.ProjectId}, @Prefix = {r.Prefix},
                 @FromNumber = {r.FromNumber}, @ToNumber = {r.ToNumber}, @UnitType = {r.UnitType},
                 @Wing = {r.Wing}, @FloorNumber = {r.FloorNumber}, @AreaSqFt = {r.AreaSqFt}
            """);

    public Task<ManageResult?> AddUnitListAsync(UnitManyRequest r)
    {
        var units = JsonSerializer.Serialize(r.Units);
        return QueryFirstAsync<ManageResult>($"EXEC dbo.spUnitsManage @BuilderId = {BuilderId}, @Action = {"MANY"}, @ProjectId = {r.ProjectId}, @UnitsJson = {units}");
    }

    public Task<ManageResult?> EditUnitsAsync(UnitEditManyRequest r)
    {
        var ids = JsonSerializer.Serialize(r.UnitIds);
        return QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spUnitsManage @BuilderId = {BuilderId}, @Action = {"EDITMANY"}, @ProjectId = {r.ProjectId}, @UnitIds = {ids},
                 @UnitType = {r.UnitType}, @Wing = {r.Wing}, @FloorNumber = {r.FloorNumber}, @AreaSqFt = {r.AreaSqFt}
            """);
    }

    public Task<ManageResult?> SetUnitStatusAsync(int unitId, string status) =>
        QueryFirstAsync<ManageResult>($"EXEC dbo.spUnitsManage @BuilderId = {BuilderId}, @Action = {"STATUS"}, @UnitId = {unitId}, @Status = {status}");
}
