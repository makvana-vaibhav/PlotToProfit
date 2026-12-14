using PlotToProfit.API.Data;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Models.Responses;

namespace PlotToProfit.API.Repositories;

public class UserRepository(PlotToProfitDbContext context) : RepositoryBase(context), IUserRepository
{
    public Task<LoginRow?> LoginAsync(string phoneNumber) =>
        QueryFirstAsync<LoginRow>($"EXEC dbo.spLogin @PhoneNumber = {phoneNumber}");

    public Task<List<UserRow>> GetUsersAsync(int? userId = null, string? role = null, int? projectId = null) =>
        QueryAsync<UserRow>($"EXEC dbo.spUsersGet @UserId = {userId}, @Role = {role}, @ProjectId = {projectId}");

    // Users added through the API are always supervisors (see UsersController).
    public Task<ManageResult?> ManageUserAsync(string action, int? userId, UserRequest? r = null, string? passwordHash = null) =>
        QueryFirstAsync<ManageResult>($"""
            EXEC dbo.spUsersManage @Action = {action}, @UserId = {userId}, @FullName = {r?.FullName},
                 @PhoneNumber = {r?.PhoneNumber}, @PasswordHash = {passwordHash}, @Role = {"Supervisor"},
                 @ProjectId = {r?.ProjectId}, @IsActive = {r?.IsActive}
            """);

    public Task<ManageResult?> SetPasswordAsync(int userId, string passwordHash) =>
        QueryFirstAsync<ManageResult>($"EXEC dbo.spUsersManage @Action = {"PASSWORD"}, @UserId = {userId}, @PasswordHash = {passwordHash}");
}
