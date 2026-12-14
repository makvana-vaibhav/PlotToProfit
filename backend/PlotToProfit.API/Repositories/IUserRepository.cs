using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Models.Responses;

namespace PlotToProfit.API.Repositories;

// Logins: the builder and the supervisors.
public interface IUserRepository
{
    Task<LoginRow?> LoginAsync(string phoneNumber);
    Task<List<UserRow>> GetUsersAsync(int? userId = null, string? role = null, int? projectId = null);
    Task<ManageResult?> ManageUserAsync(string action, int? userId, UserRequest? r = null, string? passwordHash = null);
    Task<ManageResult?> SetPasswordAsync(int userId, string passwordHash);
}
