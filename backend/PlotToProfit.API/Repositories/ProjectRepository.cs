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

    public Task<ManageFilesResult?> ManageProjectAsync(string action, int? projectId, ProjectRequest? r = null) =>
        QueryFirstAsync<ManageFilesResult>($"""
            EXEC dbo.spProjectsManage @BuilderId = {BuilderId}, @Action = {action}, @ProjectId = {projectId}, @ProjectName = {r?.ProjectName},
                 @ProjectType = {r?.ProjectType}, @Location = {r?.Location}, @LandId = {r?.LandId},
                 @LandAreaUsedSqYd = {r?.LandAreaUsedSqYd}, @StartDate = {r?.StartDate}, @Status = {r?.Status}
            """);

    public Task<List<BuildingRow>> GetBuildingsAsync(int? buildingId = null, int? projectId = null) =>
        QueryAsync<BuildingRow>($"EXEC dbo.spBuildingsGet @BuilderId = {BuilderId}, @BuildingId = {buildingId}, @ProjectId = {projectId}");

    public Task<ManageResult?> ManageBuildingAsync(string action, int? buildingId, BuildingRequest? r = null, List<NewUnit>? units = null)
    {
        var unitsJson = units is null ? null : JsonSerializer.Serialize(units);
        return QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spBuildingsManage @BuilderId = {BuilderId}, @Action = {action}, @BuildingId = {buildingId}, @ProjectId = {r?.ProjectId},
                 @BuildingName = {r?.BuildingName}, @BuildingType = {r?.BuildingType}, @FloorCount = {r?.FloorCount},
                 @FloorsBuilt = {r?.FloorsBuilt}, @Status = {r?.Status}, @UnitsJson = {unitsJson}
            """);
    }

    public Task<List<UnitRow>> GetUnitsAsync(int? unitId = null, int? projectId = null, int? buildingId = null, string? status = null,
        bool showMoney = true, bool showProfit = true) =>
        QueryAsync<UnitRow>($"""
            EXEC dbo.spUnitsGet @BuilderId = {BuilderId}, @UnitId = {unitId}, @ProjectId = {projectId}, @BuildingId = {buildingId},
                 @Status = {status}, @ShowMoney = {showMoney}, @ShowProfit = {showProfit}
            """);

    public Task<ManageResult?> ManageUnitAsync(string action, int? unitId, UnitRequest? r = null) =>
        QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spUnitsManage @BuilderId = {BuilderId}, @Action = {action}, @UnitId = {unitId}, @BuildingId = {r?.BuildingId},
                 @UnitNumber = {r?.UnitNumber}, @UnitType = {r?.UnitType}, @Configuration = {r?.Configuration},
                 @FloorNumber = {r?.FloorNumber}, @AreaSqFt = {r?.AreaSqFt}, @AskingPrice = {r?.AskingPrice}
            """);

    public Task<ManageResult?> AddUnitListAsync(UnitManyRequest r)
    {
        var units = JsonSerializer.Serialize(r.Units);
        return QueryFirstAsync<ManageResult>($"EXEC dbo.spUnitsManage @BuilderId = {BuilderId}, @Action = {"MANY"}, @BuildingId = {r.BuildingId}, @UnitsJson = {units}");
    }

    public Task<ManageResult?> EditUnitsAsync(UnitEditManyRequest r)
    {
        var ids = JsonSerializer.Serialize(r.UnitIds);
        return QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spUnitsManage @BuilderId = {BuilderId}, @Action = {"EDITMANY"}, @ProjectId = {r.ProjectId}, @UnitIds = {ids},
                 @UnitType = {r.UnitType}, @Configuration = {r.Configuration}, @FloorNumber = {r.FloorNumber},
                 @AreaSqFt = {r.AreaSqFt}, @AskingPrice = {r.AskingPrice}
            """);
    }

    public Task<ManageResult?> SetUnitStatusAsync(int unitId, string status) =>
        QueryFirstAsync<ManageResult>($"EXEC dbo.spUnitsManage @BuilderId = {BuilderId}, @Action = {"STATUS"}, @UnitId = {unitId}, @Status = {status}");
}
