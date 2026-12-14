using Microsoft.EntityFrameworkCore;

namespace PlotToProfit.API.Data;

// Only used to open the database connection. There are no DbSets: every read and write goes
// through a stored procedure (see Repositories/RepositoryBase.cs), and the rows are mapped
// straight onto the classes in Models/Responses.
public class PlotToProfitDbContext(DbContextOptions<PlotToProfitDbContext> options) : DbContext(options)
{
}
