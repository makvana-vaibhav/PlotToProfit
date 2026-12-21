using System.Text.Json;
using PlotToProfit.API.Data;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Models.Responses;
using PlotToProfit.API.Services;

namespace PlotToProfit.API.Repositories;

public class QuotationRepository(PlotToProfitDbContext context, ICurrentBuilder builder)
    : RepositoryBase(context, builder), IQuotationRepository
{
    public Task<List<QuotationRow>> GetQuotationsAsync(int? quotationId = null, string? status = null, int? projectId = null) =>
        QueryAsync<QuotationRow>($"EXEC dbo.spQuotationsGet @BuilderId = {BuilderId}, @QuotationId = {quotationId}, @Status = {status}, @ProjectId = {projectId}");

    public Task<List<QuotationUnitRow>> GetUnitsAsync(int quotationId) =>
        QueryAsync<QuotationUnitRow>($"EXEC dbo.spQuotationUnitsGet @BuilderId = {BuilderId}, @QuotationId = {quotationId}");

    public Task<List<QuotationItemRow>> GetItemsAsync(int quotationId) =>
        QueryAsync<QuotationItemRow>($"EXEC dbo.spQuotationItemsGet @BuilderId = {BuilderId}, @QuotationId = {quotationId}");

    // The unit groups and cost lines go to the procedure as two JSON arrays, so the whole
    // quotation is saved in one call (and one transaction). Property names stay as they are
    // (UnitType, AreaSqFt...), which is what the procedure's OPENJSON reads.
    public Task<ManageResult?> SaveAsync(string action, int? quotationId, QuotationRequest r)
    {
        var units = JsonSerializer.Serialize(r.Units);
        var items = JsonSerializer.Serialize(r.Items);
        return QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spQuotationsManage @BuilderId = {BuilderId}, @Action = {action}, @QuotationId = {quotationId},
                 @QuotationName = {r.QuotationName}, @ProjectType = {r.ProjectType}, @Location = {r.Location},
                 @LandAreaSqYd = {r.LandAreaSqYd}, @LandPrice = {r.LandPrice},
                 @ContingencyPercent = {r.ContingencyPercent}, @Notes = {r.Notes}, @Status = {r.Status},
                 @Units = {units}, @Items = {items}
            """);
    }

    public Task<ManageResult?> SetStatusAsync(int quotationId, string status) =>
        QueryFirstAsync<ManageResult>($"EXEC dbo.spQuotationsManage @BuilderId = {BuilderId}, @Action = {"STATUS"}, @QuotationId = {quotationId}, @Status = {status}");

    public Task<ManageResult?> ConvertAsync(int quotationId, QuotationConvertRequest r) =>
        QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spQuotationsManage @BuilderId = {BuilderId}, @Action = {"CONVERT"}, @QuotationId = {quotationId},
                 @ProjectName = {r.ProjectName}, @LandPrice = {r.LandPrice}
            """);

    public Task<ManageResult?> DeleteAsync(int quotationId) =>
        QueryFirstAsync<ManageResult>($"EXEC dbo.spQuotationsManage @BuilderId = {BuilderId}, @Action = {"DELETE"}, @QuotationId = {quotationId}");
}
