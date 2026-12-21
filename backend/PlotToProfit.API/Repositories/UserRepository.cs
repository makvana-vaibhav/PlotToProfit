using PlotToProfit.API.Data;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Models.Responses;
using PlotToProfit.API.Services;

namespace PlotToProfit.API.Repositories;

public class UserRepository(PlotToProfitDbContext context, ICurrentBuilder builder)
    : RepositoryBase(context, builder), IUserRepository
{
    public Task<LoginRow?> LoginAsync(string phoneNumber) =>
        QueryFirstAsync<LoginRow>($"EXEC dbo.spLogin @PhoneNumber = {phoneNumber}");

    public Task<ManageResult?> SignUpAsync(string fullName, string phoneNumber, string email, string codeHash, string passwordHash) =>
        QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spSignUp @FullName = {fullName}, @PhoneNumber = {phoneNumber}, @Email = {email},
                 @CodeHash = {codeHash}, @PasswordHash = {passwordHash}
            """);

    public Task<EmailCodeResult?> CreateEmailCodeAsync(string email, string purpose, string codeHash, string? phoneNumber, int? userId) =>
        QueryFirstAsync<EmailCodeResult>($"""
            EXEC dbo.spEmailCodeCreate @Email = {email}, @Purpose = {purpose}, @CodeHash = {codeHash},
                 @PhoneNumber = {phoneNumber}, @UserId = {userId}
            """);

    public Task<ManageResult?> ResetPasswordAsync(string email, string codeHash, string passwordHash) =>
        QueryFirstAsync<ManageResult>($"EXEC dbo.spPasswordReset @Email = {email}, @CodeHash = {codeHash}, @PasswordHash = {passwordHash}");

    public Task<ManageResult?> SetEmailAsync(int userId, string email, string codeHash) =>
        QueryFirstAsync<ManageResult>($"EXEC dbo.spEmailSet @UserId = {userId}, @Email = {email}, @CodeHash = {codeHash}");

    public Task<UserRow?> GetAccountAsync(int userId) =>
        QueryFirstAsync<UserRow>($"EXEC dbo.spAccountGet @UserId = {userId}");

    public Task<List<UserRow>> GetUsersAsync(int? userId = null, string? role = null, int? projectId = null) =>
        QueryAsync<UserRow>($"EXEC dbo.spUsersGet @BuilderId = {BuilderId}, @UserId = {userId}, @Role = {role}, @ProjectId = {projectId}");

    // Users added through the API are always supervisors (see UsersController).
    public Task<ManageResult?> ManageUserAsync(string action, int? userId, UserRequest? r = null, string? passwordHash = null) =>
        QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spUsersManage @BuilderId = {BuilderId}, @Action = {action}, @UserId = {userId}, @FullName = {r?.FullName},
                 @PhoneNumber = {r?.PhoneNumber}, @PasswordHash = {passwordHash}, @Role = {"Supervisor"},
                 @ProjectId = {r?.ProjectId}, @IsActive = {r?.IsActive}
            """);

    public Task<ManageResult?> SetPasswordAsync(int userId, string passwordHash) =>
        QueryFirstAsync<ManageResult>($"EXEC dbo.spUsersManage @BuilderId = {BuilderId}, @Action = {"PASSWORD"}, @UserId = {userId}, @PasswordHash = {passwordHash}");
}
