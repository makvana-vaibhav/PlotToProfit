using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Models.Responses;

namespace PlotToProfit.API.Repositories;

// The builder's own money and loans.
public interface IFundRepository
{
    Task<List<FundRow>> GetFundsAsync(int? fundId = null, string? entryType = null, DateOnly? fromDate = null, DateOnly? toDate = null);
    Task<ManageResult?> ManageFundAsync(string action, int? fundId, FundRequest? r = null);
}
