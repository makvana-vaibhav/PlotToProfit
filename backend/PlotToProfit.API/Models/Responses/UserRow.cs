namespace PlotToProfit.API.Models.Responses;

// Never carries the password hash.
public class UserRow
{
    public int UserId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;
    public string? Email { get; set; }
    public string Role { get; set; } = string.Empty;
    public int? ProjectId { get; set; }
    public string? ProjectName { get; set; }
    public int BuilderId { get; set; }   // whose data they work with
    public bool IsActive { get; set; }
    public DateTime CreatedAt { get; set; }
}
