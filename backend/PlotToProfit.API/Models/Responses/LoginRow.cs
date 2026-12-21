namespace PlotToProfit.API.Models.Responses;

// Returned by spLogin. Only used inside the API, never sent to the client.
public class LoginRow
{
    public int UserId { get; set; }
    public string FullName { get; set; } = string.Empty;
    public string PhoneNumber { get; set; } = string.Empty;
    public string PasswordHash { get; set; } = string.Empty;
    public string Role { get; set; } = string.Empty;
    public int? ProjectId { get; set; }
    public string? ProjectName { get; set; }
    public int BuilderId { get; set; }   // whose data they work with
}
