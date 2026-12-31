using System.Text.Json.Serialization;

namespace PlotToProfit.API.Models.Responses;

// One row returned by every ...Manage procedure. Id is the new id after an INSERT.
public class ManageResult
{
    public int Success { get; set; }
    public string Message { get; set; } = string.Empty;
    public int? Id { get; set; }
}

// For lands, projects, approvals and papers, which can have files. OldFiles lists the stored files that
// nobody needs any more, separated by |. FileStore deletes them; the client never sees the names.
public class ManageFilesResult : ManageResult
{
    [JsonIgnore]
    public string? OldFiles { get; set; }
}
