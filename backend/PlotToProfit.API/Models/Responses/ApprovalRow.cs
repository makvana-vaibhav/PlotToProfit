namespace PlotToProfit.API.Models.Responses;

// A government approval of a land or of a project: one of the two is filled in.
public class ApprovalRow
{
    public int ApprovalId { get; set; }
    public int? LandId { get; set; }
    public string? LandName { get; set; }
    public int? ProjectId { get; set; }
    public string? ProjectName { get; set; }
    public string ApprovalName { get; set; } = string.Empty;
    public string? Authority { get; set; }
    public string Status { get; set; } = string.Empty;
    public DateOnly? AppliedDate { get; set; }
    public DateOnly? ApprovedDate { get; set; }
    public string? ApprovalNumber { get; set; }
    public DateOnly? ValidTill { get; set; }
    public string? Notes { get; set; }
    public DateTime CreatedAt { get; set; }
    public int DocumentCount { get; set; }
}
