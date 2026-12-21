using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Models.Responses;
using PlotToProfit.API.Repositories;
using PlotToProfit.API.Services;

namespace PlotToProfit.API.Controllers;

[Route("api/auth")]
public class AuthController(IUserRepository users, ITokenService tokens) : ApiControllerBase
{
    [AllowAnonymous]
    [HttpPost("login")]
    public async Task<IActionResult> Login(LoginRequest request)
    {
        var user = await users.LoginAsync(request.PhoneNumber);

        // Same message for an unknown number and a wrong password, so nobody can find out which numbers exist.
        if (user is null || !BCrypt.Net.BCrypt.Verify(request.Password, user.PasswordHash))
            return Unauthorized(new { success = 0, message = "Wrong mobile number or password." });

        return LoggedIn(user);
    }

    // A new builder makes their own login and is logged in straight away. They start with an empty
    // account of their own and never see another builder's data.
    [AllowAnonymous]
    [HttpPost("signup")]
    public async Task<IActionResult> SignUp(SignUpRequest request)
    {
        var name = request.FullName.Trim();
        var result = await users.SignUpAsync(name, request.PhoneNumber, BCrypt.Net.BCrypt.HashPassword(request.Password));
        if (result?.Success != 1) return FromResult(result);

        return LoggedIn((await users.LoginAsync(request.PhoneNumber))!);
    }

    [HttpGet("me")]
    public async Task<IActionResult> Me() =>
        OkOrNotFound(await users.GetAccountAsync(CurrentUserId));

    [HttpPost("change-password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest request)
    {
        // Only spLogin returns the password hash, and it finds the user by phone number.
        var me = await users.GetAccountAsync(CurrentUserId);
        var user = me is null ? null : await users.LoginAsync(me.PhoneNumber);

        if (user is null || !BCrypt.Net.BCrypt.Verify(request.CurrentPassword, user.PasswordHash))
            return BadRequest(new { success = 0, message = "Current password is wrong." });

        return FromResult(await users.SetPasswordAsync(CurrentUserId, BCrypt.Net.BCrypt.HashPassword(request.NewPassword)));
    }

    // The answer to a login or a sign-up: the token, and who is logged in.
    private OkObjectResult LoggedIn(LoginRow user) => Ok(new
    {
        success = 1,
        token = tokens.GenerateToken(user.UserId, user.FullName, user.Role, user.ProjectId, user.BuilderId),
        user.UserId,
        user.FullName,
        user.PhoneNumber,
        user.Role,
        user.ProjectId,
        user.ProjectName
    });
}
