using System.ComponentModel.DataAnnotations;

namespace PlotToProfit.API.Models.Requests;

// Checks that a text looks like one email address, and nothing else ("a@b.com, c@d.com" is refused).
public class EmailBoxAttribute : RegularExpressionAttribute
{
    public EmailBoxAttribute() : base(@"^[^@\s,;:<>()""\\]+@[^@\s,;:<>()""\\]+\.[^@\s,;:<>()""\\.]+$") =>
        ErrorMessage = "Enter a valid email address.";
}

// The 6-digit code from the email.
public class CodeBoxAttribute : RegularExpressionAttribute
{
    public CodeBoxAttribute() : base("^[0-9]{6}$") => ErrorMessage = "Enter the 6-digit code from the email.";
}

// Sign up, step 1: send a code to the email.
public class SignUpCodeRequest
{
    [Required, MaxLength(254), EmailBox]
    public string Email { get; set; } = string.Empty;

    [Required, RegularExpression("^[0-9]{10}$", ErrorMessage = "Enter a 10-digit mobile number.")]
    public string PhoneNumber { get; set; } = string.Empty;
}

// Forgot password, step 1: send a code to the email.
public class ForgotPasswordRequest
{
    [Required, MaxLength(254), EmailBox]
    public string Email { get; set; } = string.Empty;
}

// Forgot password, step 2: the code and the new password.
public class ForgotPasswordResetRequest : ForgotPasswordRequest
{
    [Required, CodeBox]
    public string Code { get; set; } = string.Empty;

    [Required, MinLength(6)]
    public string NewPassword { get; set; } = string.Empty;
}

// Profile, step 1: send a code to the new email. The password is asked for because whoever
// controls the email can reset the password.
public class MyEmailCodeRequest
{
    [Required, MaxLength(254), EmailBox]
    public string Email { get; set; } = string.Empty;

    [Required]
    public string CurrentPassword { get; set; } = string.Empty;
}

// Profile, step 2: the code.
public class MyEmailRequest
{
    [Required, MaxLength(254), EmailBox]
    public string Email { get; set; } = string.Empty;

    [Required, CodeBox]
    public string Code { get; set; } = string.Empty;
}
