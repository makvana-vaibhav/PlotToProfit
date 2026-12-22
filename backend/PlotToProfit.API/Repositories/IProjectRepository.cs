using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Models.Responses;

namespace PlotToProfit.API.Repositories;

// Projects (with their land) and their units.
// showMoney = false leaves out every price, cost and buyer: used for supervisors.
public interface IProjectRepository
{
    Task<List<ProjectRow>> GetProjectsAsync(int? projectId = null, string? status = null, bool showMoney = true);
    Task<ManageResult?> ManageProjectAsync(string action, int? projectId, ProjectRequest? r = null);

    Task<List<UnitRow>> GetUnitsAsync(int? unitId = null, int? projectId = null, string? status = null, bool showMoney = true);
    Task<ManageResult?> ManageUnitAsync(string action, int? unitId, UnitRequest? r = null);
    Task<ManageResult?> AddUnitsAsync(UnitBulkRequest r);
    Task<ManageResult?> AddUnitListAsync(UnitManyRequest r);
    Task<ManageResult?> EditUnitsAsync(UnitEditManyRequest r);
    Task<ManageResult?> SetUnitStatusAsync(int unitId, string status);
}
