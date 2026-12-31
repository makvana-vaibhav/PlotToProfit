using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Repositories;

namespace PlotToProfit.API.Controllers;

// The logins of accountants and supervisors, managed by the builder. The builder's own account can't be changed here
// (the procedure refuses), so nobody can lock the builder out.
[Authorize(Roles = "Builder")]
[Route("api/users")]
public class UsersController(IUserRepository users) : ApiControllerBase
{
    [HttpGet]
    public async Task<IActionResult> GetAll(string? role, int? projectId) =>
        Ok(await users.GetUsersAsync(role: role, projectId: projectId));

    [HttpGet("{id:int}")]
    public async Task<IActionResult> Get(int id) => OkOrNotFound((await users.GetUsersAsync(userId: id)).FirstOrDefault());

    [HttpPost]
    public async Task<IActionResult> Create(UserRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Password)) return Refuse("Password is required.");

        var hash = BCrypt.Net.BCrypt.HashPassword(request.Password);
        return FromResult(await users.ManageUserAsync("INSERT", null, request, hash));
    }

    [HttpPut("{id:int}")]
    public async Task<IActionResult> Update(int id, UserRequest request) =>
        FromResult(await users.ManageUserAsync("UPDATE", id, request));

    [HttpDelete("{id:int}")]
    public async Task<IActionResult> Delete(int id) => FromResult(await users.ManageUserAsync("DELETE", id));

    // Give someone a new password when they forget theirs.
    [HttpPut("{id:int}/password")]
    public async Task<IActionResult> ResetPassword(int id, ResetPasswordRequest request) =>
        FromResult(await users.SetPasswordAsync(id, BCrypt.Net.BCrypt.HashPassword(request.NewPassword)));
}
