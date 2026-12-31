namespace PlotToProfit.API.Helpers;

// Largest values the database columns can hold (see PlotToProfitDB/Tables).
// Used in [Range] checks, so a huge number gets a clear message instead of a database error.
public static class Limits
{
    public const double Amount = 999_999_999;      // DECIMAL(12,2): land price, expenses, sale price, payments
    public const double Wage = 9_999_999;          // DECIMAL(10,2): daily wage, worker payments
    public const double Quantity = 9_999_999;      // DECIMAL(10,2): purchase quantity and rate
    public const double Area = 9_999_999;          // DECIMAL(10,2): unit area in sq ft
    public const double LandArea = 99_999_999;     // DECIMAL(12,2): land area in sq yd
}
