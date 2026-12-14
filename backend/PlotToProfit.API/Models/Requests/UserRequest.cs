using System.ComponentModel.DataAnnotations;

namespace PlotToProfit.API.Models.Requests;

// A supervisor login. The builder account is created by the setup script, not here.
public class UserRequest
{
    [Required, MaxLength(100)]
    public string FullName { get; set; } = string.Empty;

    [Required, RegularExpression("^[0-9]{10}$", ErrorMessage = "Enter a 10-digit mobile number.")]
    public string PhoneNumber { get; set; } = string.Empty;

    // Only used when creating a user. To change it later use PUT /api/users/{id}/password.
    [MinLength(6)]
    public string? Password { get; set; }

    [Range(1, int.MaxValue, ErrorMessage = "Choose the project this supervisor works on.")]
    public int ProjectId { get; set; }

    public bool IsActive { get; set; } = true;
}
