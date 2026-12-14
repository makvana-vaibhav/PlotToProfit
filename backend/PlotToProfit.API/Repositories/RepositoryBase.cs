using Microsoft.EntityFrameworkCore;
using PlotToProfit.API.Data;

namespace PlotToProfit.API.Repositories;

// All repositories only call stored procedures, so they share these two helpers.
public abstract class RepositoryBase(PlotToProfitDbContext context)
{
    // Runs the SQL and fills one T per returned row, matching columns to properties by name.
    // Every {value} inside the string is sent as a SQL parameter, not pasted into the SQL,
    // so this is safe from SQL injection.
    protected Task<List<T>> QueryAsync<T>(FormattableString sql) =>
        context.Database.SqlQuery<T>(sql).ToListAsync();

    // EF can't add "TOP 1" around an EXEC, so read the rows first and then take the first one.
    protected async Task<T?> QueryFirstAsync<T>(FormattableString sql) =>
        (await QueryAsync<T>(sql)).FirstOrDefault();
}
