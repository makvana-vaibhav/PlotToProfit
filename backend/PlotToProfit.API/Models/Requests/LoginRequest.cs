using System.ComponentModel.DataAnnotations;

namespace PlotToProfit.API.Models.Requests;

public class LoginRequest
{
    [Required, MaxLength(15)]
    public string PhoneNumber { get; set; } = string.Empty;

    [Required]
    public string Password { get; set; } = string.Empty;
}
