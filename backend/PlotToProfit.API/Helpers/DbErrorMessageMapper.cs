namespace PlotToProfit.API.Helpers;

// Turns a SQL Server error into a sentence the person using the app can act on.
// Our own procedure messages ("Only an available unit can be sold.") pass through unchanged.
public static class DbErrorMessageMapper
{
    private static readonly string[] SqlErrorIndicators =
    {
        "constraint",
        "conflicted",
        "cannot insert",
        "violation of",
        "cannot be null",
        "syntax error",
        "invalid column",
        "invalid object name",
        "arithmetic overflow",
        "string or binary data would be truncated",
        "was deadlocked",
        "permission was denied",
        "cannot open database",
        "login failed",
        "conversion failed",
        "error converting",
        "sqlexception"
    };

    public static string Friendly(string? message)
    {
        if (string.IsNullOrEmpty(message))
            return "A database error occurred. Please try again.";

        // SQL Server names the table in the message, e.g. "... duplicate key in object 'dbo.Users'".
        if (message.Contains("duplicate key", StringComparison.OrdinalIgnoreCase))
        {
            if (Has(message, "UQ_Users_Email")) return "This email is already used by another account.";
            if (Has(message, "dbo.Users'")) return "This mobile number is already used by another user.";
            if (Has(message, "dbo.Lands'")) return "A land with this name already exists.";
            if (Has(message, "dbo.Projects'")) return "A project with this name already exists.";
            if (Has(message, "dbo.Buildings'")) return "A building with this name already exists in the project.";
            if (Has(message, "dbo.Units'")) return "This unit number already exists in the project.";
            if (Has(message, "dbo.Materials'")) return "A material with this name already exists.";
            if (Has(message, "dbo.Sales'")) return "This unit has already been sold.";
            if (Has(message, "dbo.Attendance'")) return "This worker is already marked for that day.";
            return "A record with the same name already exists.";
        }

        // Delete-side violation: a row can't be deleted because other rows still use it.
        // SQL Server names the table that still points at it, e.g. "table "dbo.Attendance", column 'WorkerId'".
        if (message.Contains("REFERENCE constraint", StringComparison.OrdinalIgnoreCase))
        {
            if (Has(message, "column 'WorkerId'"))
                return "This worker has attendance or payments, so they can't be deleted. Mark them inactive instead.";
            if (Has(message, "column 'ProjectId'"))
                return "This project has units, costs or users, so it can't be deleted.";
            if (Has(message, "column 'LandId'"))
                return "This land has projects on it, so it can't be deleted.";
            if (Has(message, "column 'BuildingId'"))
                return "This building has units or costs, so it can't be deleted.";
            if (Has(message, "column 'UnitId'"))
                return "This unit has costs or a sale, so it can't be deleted.";
            if (Has(message, "column 'MaterialId'"))
                return "This material has been bought, so it can't be deleted.";
            return "This can't be deleted because other entries still use it.";
        }

        if (Has(message, "FOREIGN KEY constraint"))
            return "The selected item does not exist any more. Please refresh and try again.";

        if (Has(message, "CK_Users_SupervisorProject"))
            return "Choose the project this supervisor works on.";

        if (Has(message, "CK_Buildings_FloorsBuilt"))
            return "Floors built can't be more than the number of floors.";

        // "MaterialPurchases" or "Expenses"
        if (Has(message, "_OneTag"))
            return "A cost is for one building or one unit, not both.";

        // "Approvals" or "Documents"
        if (Has(message, "_OneOwner"))
            return "Say which land, project or approval this is for.";

        if (Has(message, "Timeout") || Has(message, "connection"))
            return "Service is temporarily busy. Please try again in a few moments.";

        if (LooksLikeSqlError(message))
            return "Unable to complete the request. Please check your inputs and try again.";

        return message;
    }

    private static bool Has(string message, string text) => message.Contains(text, StringComparison.OrdinalIgnoreCase);

    private static bool LooksLikeSqlError(string message) =>
        SqlErrorIndicators.Any(indicator => Has(message, indicator));
}
