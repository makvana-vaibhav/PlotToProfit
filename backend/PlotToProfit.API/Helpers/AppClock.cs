namespace PlotToProfit.API.Helpers;

// "Today" for the business, which works in India. The server itself may run on UTC,
// where the date changes five and a half hours later.
public static class AppClock
{
    private static readonly TimeZoneInfo India = TimeZoneInfo.FindSystemTimeZoneById("Asia/Kolkata");

    public static DateOnly Today => DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(DateTime.UtcNow, India));
}
