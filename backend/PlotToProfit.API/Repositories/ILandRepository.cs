using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Models.Responses;

namespace PlotToProfit.API.Repositories;

// Lands, government approvals, and the papers of both and of projects.
public interface ILandRepository
{
    Task<List<LandRow>> GetLandsAsync(int? landId = null);
    Task<ManageFilesResult?> ManageLandAsync(string action, int? landId, LandRequest? r = null);

    Task<List<ApprovalRow>> GetApprovalsAsync(int? approvalId = null, int? projectId = null, int? landId = null, string? status = null);
    Task<ManageFilesResult?> ManageApprovalAsync(string action, int? approvalId, ApprovalRequest? r = null);

    Task<List<DocumentRow>> GetDocumentsAsync(int? documentId = null, int? landId = null, int? projectId = null, int? approvalId = null);
    Task<ManageFilesResult?> AddDocumentAsync(NewDocumentRequest r);
    Task<ManageFilesResult?> UpdateDocumentAsync(int documentId, DocumentRequest r);
    // Remembers the file that was just stored for a paper. The answer lists the file it replaced.
    Task<ManageFilesResult?> SetFileAsync(int documentId, string fileName, string storedName, string contentType, int fileSize);
    Task<ManageFilesResult?> DeleteDocumentAsync(int documentId);
}
