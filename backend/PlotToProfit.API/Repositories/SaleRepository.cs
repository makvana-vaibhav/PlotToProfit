using PlotToProfit.API.Data;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Models.Responses;

namespace PlotToProfit.API.Repositories;

public class SaleRepository(PlotToProfitDbContext context) : RepositoryBase(context), ISaleRepository
{
    public Task<List<SaleRow>> GetSalesAsync(int? saleId = null, int? projectId = null, int? unitId = null, string? search = null) =>
        QueryAsync<SaleRow>($"""
            EXEC dbo.spSalesGet @SaleId = {saleId}, @ProjectId = {projectId}, @UnitId = {unitId}, @Search = {search}
            """);

    public Task<ManageResult?> ManageSaleAsync(string action, int? saleId, SaleRequest? r = null) =>
        QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spSalesManage @Action = {action}, @SaleId = {saleId}, @UnitId = {r?.UnitId},
                 @BuyerName = {r?.BuyerName}, @BuyerPhone = {r?.BuyerPhone}, @BuyerAddress = {r?.BuyerAddress},
                 @SaleDate = {r?.SaleDate}, @SalePrice = {r?.SalePrice}
            """);

    public Task<List<SalePaymentRow>> GetSalePaymentsAsync(int? salePaymentId = null, int? saleId = null) =>
        QueryAsync<SalePaymentRow>($"EXEC dbo.spSalePaymentsGet @SalePaymentId = {salePaymentId}, @SaleId = {saleId}");

    public Task<ManageResult?> ManageSalePaymentAsync(string action, int? salePaymentId, int? saleId = null, SalePaymentRequest? r = null) =>
        QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spSalePaymentsManage @Action = {action}, @SalePaymentId = {salePaymentId}, @SaleId = {saleId},
                 @PaymentDate = {r?.PaymentDate}, @Amount = {r?.Amount}, @PaymentMode = {r?.PaymentMode}, @Notes = {r?.Notes}
            """);
}
