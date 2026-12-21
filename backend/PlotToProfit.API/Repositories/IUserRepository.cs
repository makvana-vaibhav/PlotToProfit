using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Models.Responses;

namespace PlotToProfit.API.Repositories;

// Logins: builders and their supervisors.
public interface IUserRepository
{
    Task<LoginRow?> LoginAsync(string phoneNumber);
    // Makes a new builder's login, with the starting materials.
    Task<ManageResult?> SignUpAsync(string fullName, string phoneNumber, string passwordHash);
    // One login by id, whoever it works for: only for checking the login token and for "me".
    Task<UserRow?> GetAccountAsync(int userId);
    // The logged-in builder's own users.
    Task<List<UserRow>> GetUsersAsync(int? userId = null, string? role = null, int? projectId = null);
    Task<ManageResult?> ManageUserAsync(string action, int? userId, UserRequest? r = null, string? passwordHash = null);
    Task<ManageResult?> SetPasswordAsync(int userId, string passwordHash);
}
