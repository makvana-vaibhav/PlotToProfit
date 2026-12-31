using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Models.Responses;

namespace PlotToProfit.API.Repositories;

// Projects, their buildings and their units.
// showMoney = false leaves out every price, cost and buyer: used for supervisors.
// showProfit = false leaves out only the profit: used for accountants.
public interface IProjectRepository
{
    Task<List<ProjectRow>> GetProjectsAsync(int? projectId = null, string? status = null, bool showMoney = true);
    Task<ManageFilesResult?> ManageProjectAsync(string action, int? projectId, ProjectRequest? r = null);

    Task<List<BuildingRow>> GetBuildingsAsync(int? buildingId = null, int? projectId = null);
    // units: only for a new building. Saved together with it, or nothing is saved.
    Task<ManageResult?> ManageBuildingAsync(string action, int? buildingId, BuildingRequest? r = null, List<NewUnit>? units = null);

    Task<List<UnitRow>> GetUnitsAsync(int? unitId = null, int? projectId = null, int? buildingId = null, string? status = null,
        bool showMoney = true, bool showProfit = true);
    Task<ManageResult?> ManageUnitAsync(string action, int? unitId, UnitRequest? r = null);
    Task<ManageResult?> AddUnitListAsync(UnitManyRequest r);
    Task<ManageResult?> EditUnitsAsync(UnitEditManyRequest r);
    Task<ManageResult?> SetUnitStatusAsync(int unitId, string status);
}
