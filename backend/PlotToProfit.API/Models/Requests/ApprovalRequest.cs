using System.ComponentModel.DataAnnotations;
using PlotToProfit.API.Helpers;

namespace PlotToProfit.API.Models.Requests;

// A government approval. LandId or ProjectId is only used for a new one: it can't be moved afterwards.
public class ApprovalRequest : IValidatableObject
{
    public int? LandId { get; set; }
    public int? ProjectId { get; set; }

    [Required, MaxLength(100)]
    public string ApprovalName { get; set; } = string.Empty;

    [MaxLength(150)]
    public string? Authority { get; set; }

    [AllowedValues("Not Applied", "Applied", "Approved", "Rejected", ErrorMessage = "Status must be Not Applied, Applied, Approved or Rejected.")]
    public string Status { get; set; } = "Not Applied";

    [NotInFuture]
    public DateOnly? AppliedDate { get; set; }

    [NotInFuture]
    public DateOnly? ApprovedDate { get; set; }

    [MaxLength(50)]
    public string? ApprovalNumber { get; set; }

    public DateOnly? ValidTill { get; set; }

    [MaxLength(255)]
    public string? Notes { get; set; }

    public IEnumerable<ValidationResult> Validate(ValidationContext context)
    {
        if (ApprovedDate < AppliedDate)
            yield return new ValidationResult("The approved date can't be before the applied date.", [nameof(ApprovedDate)]);
    }
}
