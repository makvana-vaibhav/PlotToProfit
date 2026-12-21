using System.ComponentModel.DataAnnotations;

namespace PlotToProfit.API.Models.Requests;

// A new builder makes their own login. (Supervisors don't sign up: their builder adds them.)
public class SignUpRequest
{
    [Required, MaxLength(100)]
    public string FullName { get; set; } = string.Empty;

    [Required, RegularExpression("^[0-9]{10}$", ErrorMessage = "Enter a 10-digit mobile number.")]
    public string PhoneNumber { get; set; } = string.Empty;

    [Required, MinLength(6)]
    public string Password { get; set; } = string.Empty;
}
