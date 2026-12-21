namespace PlotToProfit.API.Configuration;

// The mail account the codes are sent from ("Email" in appsettings, Email__... on the server).
// With no Host on a developer's computer, emails are saved as text files in dev-mail/ instead.
public class EmailSettings
{
    public string Host { get; set; } = string.Empty;       // for Gmail: smtp.gmail.com

    public int Port { get; set; } = 587;                   // 587 = STARTTLS, always encrypted

    public string Username { get; set; } = string.Empty;

    public string Password { get; set; } = string.Empty;   // for Gmail: an App Password, not the account's own

    public string FromAddress { get; set; } = string.Empty;   // empty = the Username

    public string FromName { get; set; } = "PlotToProfit";
}
