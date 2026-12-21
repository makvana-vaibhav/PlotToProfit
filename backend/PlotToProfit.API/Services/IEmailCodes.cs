namespace PlotToProfit.API.Services;

// The 6-digit codes (OTP) sent by email. The database keeps only the hash.
public interface IEmailCodes
{
    string NewCode();
    string Hash(string purpose, string email, string code);
    Task SendAsync(string purpose, string email, string code);
}

// The same names as the CHECK on dbo.EmailCodes.
public static class CodePurpose
{
    public const string SignUp = "SignUp";
    public const string ResetPassword = "ResetPassword";
    public const string ChangeEmail = "ChangeEmail";
}
