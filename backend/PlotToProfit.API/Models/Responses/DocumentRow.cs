using System.Text.Json.Serialization;

namespace PlotToProfit.API.Models.Responses;

// A paper of a land, a project or an approval. The file fields are empty until a file is added.
public class DocumentRow
{
    public int DocumentId { get; set; }
    public int? LandId { get; set; }
    public int? ProjectId { get; set; }
    public int? ApprovalId { get; set; }
    public string Title { get; set; } = string.Empty;
    public bool IsVerified { get; set; }
    public string? FileName { get; set; }

    // The name of the file in the uploads folder. Only for the API itself.
    [JsonIgnore]
    public string? StoredName { get; set; }

    public string? ContentType { get; set; }
    public int? FileSize { get; set; }
    public DateTime CreatedAt { get; set; }
}
