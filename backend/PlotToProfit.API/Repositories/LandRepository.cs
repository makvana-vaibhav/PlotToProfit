using PlotToProfit.API.Data;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Models.Responses;
using PlotToProfit.API.Services;

namespace PlotToProfit.API.Repositories;

public class LandRepository(PlotToProfitDbContext context, ICurrentBuilder builder)
    : RepositoryBase(context, builder), ILandRepository
{
    public Task<List<LandRow>> GetLandsAsync(int? landId = null) =>
        QueryAsync<LandRow>($"EXEC dbo.spLandsGet @BuilderId = {BuilderId}, @LandId = {landId}");

    public Task<ManageFilesResult?> ManageLandAsync(string action, int? landId, LandRequest? r = null) =>
        QueryFirstAsync<ManageFilesResult>($"""
            EXEC dbo.spLandsManage @BuilderId = {BuilderId}, @Action = {action}, @LandId = {landId}, @LandName = {r?.LandName},
                 @SellerName = {r?.SellerName}, @SellerPhone = {r?.SellerPhone}, @Location = {r?.Location},
                 @SurveyNumber = {r?.SurveyNumber}, @AreaSqYd = {r?.AreaSqYd}, @Price = {r?.Price},
                 @OtherCharges = {r?.OtherCharges}, @PurchaseDate = {r?.PurchaseDate}, @Notes = {r?.Notes}
            """);

    public Task<List<ApprovalRow>> GetApprovalsAsync(int? approvalId = null, int? projectId = null, int? landId = null, string? status = null) =>
        QueryAsync<ApprovalRow>($"""
            EXEC dbo.spApprovalsGet @BuilderId = {BuilderId}, @ApprovalId = {approvalId}, @ProjectId = {projectId},
                 @LandId = {landId}, @Status = {status}
            """);

    public Task<ManageFilesResult?> ManageApprovalAsync(string action, int? approvalId, ApprovalRequest? r = null) =>
        QueryFirstAsync<ManageFilesResult>($"""
            EXEC dbo.spApprovalsManage @BuilderId = {BuilderId}, @Action = {action}, @ApprovalId = {approvalId}, @LandId = {r?.LandId},
                 @ProjectId = {r?.ProjectId}, @ApprovalName = {r?.ApprovalName}, @Authority = {r?.Authority}, @Status = {r?.Status},
                 @AppliedDate = {r?.AppliedDate}, @ApprovedDate = {r?.ApprovedDate}, @ApprovalNumber = {r?.ApprovalNumber},
                 @ValidTill = {r?.ValidTill}, @Notes = {r?.Notes}
            """);

    public Task<List<DocumentRow>> GetDocumentsAsync(int? documentId = null, int? landId = null, int? projectId = null, int? approvalId = null) =>
        QueryAsync<DocumentRow>($"""
            EXEC dbo.spDocumentsGet @BuilderId = {BuilderId}, @DocumentId = {documentId}, @LandId = {landId},
                 @ProjectId = {projectId}, @ApprovalId = {approvalId}
            """);

    public Task<ManageFilesResult?> AddDocumentAsync(NewDocumentRequest r) =>
        QueryFirstAsync<ManageFilesResult>($"""
            EXEC dbo.spDocumentsManage @BuilderId = {BuilderId}, @Action = {"INSERT"}, @LandId = {r.LandId}, @ProjectId = {r.ProjectId},
                 @ApprovalId = {r.ApprovalId}, @Title = {r.Title}
            """);

    public Task<ManageFilesResult?> UpdateDocumentAsync(int documentId, DocumentRequest r) =>
        QueryFirstAsync<ManageFilesResult>($"""
            EXEC dbo.spDocumentsManage @BuilderId = {BuilderId}, @Action = {"UPDATE"}, @DocumentId = {documentId},
                 @Title = {r.Title}, @IsVerified = {r.IsVerified}
            """);

    public Task<ManageFilesResult?> SetFileAsync(int documentId, string fileName, string storedName, string contentType, int fileSize) =>
        QueryFirstAsync<ManageFilesResult>($"""
            EXEC dbo.spDocumentsManage @BuilderId = {BuilderId}, @Action = {"FILE"}, @DocumentId = {documentId}, @FileName = {fileName},
                 @StoredName = {storedName}, @ContentType = {contentType}, @FileSize = {fileSize}
            """);

    public Task<ManageFilesResult?> DeleteDocumentAsync(int documentId) =>
        QueryFirstAsync<ManageFilesResult>($"EXEC dbo.spDocumentsManage @BuilderId = {BuilderId}, @Action = {"DELETE"}, @DocumentId = {documentId}");
}
