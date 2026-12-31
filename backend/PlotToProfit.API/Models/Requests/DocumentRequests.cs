using System.ComponentModel.DataAnnotations;

namespace PlotToProfit.API.Models.Requests;

// A new paper of a land, a project or an approval. Its file is sent afterwards (POST /documents/{id}/file).
public class NewDocumentRequest : IValidatableObject
{
    public int? LandId { get; set; }
    public int? ProjectId { get; set; }
    public int? ApprovalId { get; set; }

    [Required, MaxLength(100)]
    public string Title { get; set; } = string.Empty;

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (new[] { LandId, ProjectId, ApprovalId }.Count(id => id is not null) != 1)
            yield return new ValidationResult("Say which land, project or approval this paper is for.");
    }
}

// Rename a paper, or tick it "checked".
public class DocumentRequest
{
    [Required, MaxLength(100)]
    public string Title { get; set; } = string.Empty;

    public bool IsVerified { get; set; }
}
