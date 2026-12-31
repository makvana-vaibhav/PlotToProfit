using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Helpers;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Repositories;
using PlotToProfit.API.Services;

namespace PlotToProfit.API.Controllers;

// Papers: the checklist of a land, the drawings of a project, the certificate of an approval.
// First a paper is added (its title), then its file is sent. A file is only ever read through here, so
// who may see it is checked every time.
// A supervisor only sees the papers of their own project, not those of its land or approvals.
[Authorize(Roles = "Builder,Accountant,Supervisor")]
[Route("api/documents")]
public class DocumentsController(ILandRepository lands, IFileStore files) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll(int? landId, int? projectId, int? approvalId)
    {
        if (IsSupervisor)
        {
            if (landId is not null || approvalId is not null || OutsideMyProject(projectId)) return NotAllowed();
            projectId = MyProjectId;
        }
        if (landId is null && projectId is null && approvalId is null) return Refuse("Say which land, project or approval.");
        return Ok(await lands.GetDocumentsAsync(null, landId, projectId, approvalId));
    }

    [Authorize(Roles = "Builder,Accountant")]
    [HttpPost]
    public async Task<IActionResult> Create(NewDocumentRequest request) => FromResult(await lands.AddDocumentAsync(request));

    [Authorize(Roles = "Builder,Accountant")]
    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, DocumentRequest request) =>
        FromResult(await lands.UpdateDocumentAsync(id, request));

    // Adds the file of a paper, or replaces the one it has.
    [Authorize(Roles = "Builder,Accountant")]
    [HttpPost("{id:int}/file")]
    [RequestSizeLimit(FileTypes.MaxRequestBytes)]
    public async Task<IActionResult> Upload(int id, IFormFile? file)
    {
        // Is it this builder's paper? Checked before anything is written to the disk.
        if ((await lands.GetDocumentsAsync(id)).Count == 0) return Refuse("Paper not found.");
        if (file is null || file.Length == 0) return Refuse("Choose a file. An empty file can't be added.");
        if (file.Length > FileTypes.MaxBytes) return Refuse(FileTypes.TooLarge);

        await using var content = file.OpenReadStream();
        var type = await FileTypes.DetectAsync(content);
        if (type is null) return Refuse("Only PDF, JPG, PNG and WebP files can be added.");

        var storedName = await files.SaveAsync(content, type.Extensions[0]);
        try
        {
            var result = await lands.SetFileAsync(id, FileTypes.CleanName(file.FileName, type), storedName, type.ContentType, (int)file.Length);
            if (result?.Success != 1) files.Delete(storedName);
            return FromResult(files.DeleteOld(result));   // the file this one replaced
        }
        catch
        {
            files.Delete(storedName);   // the database doesn't know about it, so don't leave it behind
            throw;
        }
    }

    [HttpGet("{id:int}/file")]
    [ResponseCache(NoStore = true, Location = ResponseCacheLocation.None)]
    public async Task<IActionResult> Download(int id)
    {
        var paper = (await lands.GetDocumentsAsync(id)).FirstOrDefault();
        if (paper is not null && IsSupervisor && paper.ProjectId != MyProjectId) return NotAllowed();
        if (paper is null) return OkOrNotFound(null);

        var content = paper.StoredName is null ? null : files.Open(paper.StoredName);
        if (content is null) return NotFound(new { success = 0, message = "This paper has no file yet." });

        // nosniff: the browser must believe the type we send, and not guess another one from the content.
        Response.Headers.XContentTypeOptions = "nosniff";
        return File(content, paper.ContentType!, paper.FileName);
    }

    // The paper and its file.
    [Authorize(Roles = "Builder")]
    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id) => FromResult(files.DeleteOld(await lands.DeleteDocumentAsync(id)));
}
