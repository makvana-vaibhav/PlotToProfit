using PlotToProfit.API.Data;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Models.Responses;
using PlotToProfit.API.Services;

namespace PlotToProfit.API.Repositories;

public class FundRepository(PlotToProfitDbContext context, ICurrentBuilder builder)
    : RepositoryBase(context, builder), IFundRepository
{
    public Task<List<FundRow>> GetFundsAsync(int? fundId = null, string? entryType = null, DateOnly? fromDate = null, DateOnly? toDate = null) =>
        QueryAsync<FundRow>($"""
            EXEC dbo.spFundsGet @BuilderId = {BuilderId}, @FundId = {fundId}, @EntryType = {entryType}, @FromDate = {fromDate}, @ToDate = {toDate}
            """);

    public Task<ManageResult?> ManageFundAsync(string action, int? fundId, FundRequest? r = null) =>
        QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spFundsManage @BuilderId = {BuilderId}, @Action = {action}, @FundId = {fundId}, @EntryDate = {r?.EntryDate},
                 @EntryType = {r?.EntryType}, @PartyName = {r?.PartyName}, @Amount = {r?.Amount}, @Notes = {r?.Notes}
            """);
}
