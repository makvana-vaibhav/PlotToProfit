using System.ComponentModel.DataAnnotations;

namespace PlotToProfit.API.Models.Requests;

// Sign up, step 2 (step 1 is SignUpCodeRequest). A new builder makes their own login. (Accountants and supervisors don't sign up: their builder adds them.)
public class SignUpRequest
{
    [Required, MaxLength(100)]
    public string FullName { get; set; } = string.Empty;

    [Required, RegularExpression("^[0-9]{10}$", ErrorMessage = "Enter a 10-digit mobile number.")]
    public string PhoneNumber { get; set; } = string.Empty;

    [Required, MaxLength(254), EmailBox]
    public string Email { get; set; } = string.Empty;

    [Required, CodeBox]
    public string Code { get; set; } = string.Empty;

    [Required, MinLength(6)]
    public string Password { get; set; } = string.Empty;
}
