using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using PlotToProfit.API.Models.Requests;
using PlotToProfit.API.Models.Responses;
using PlotToProfit.API.Repositories;
using PlotToProfit.API.Services;

namespace PlotToProfit.API.Controllers;

[Route("api/auth")]
public class AuthController(IUserRepository users, ITokenService tokens, IEmailCodes codes, ILogger<AuthController> logger)
    : ApiControllerBase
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

    // ---- Sign up: first a code to the email, then the account ----

    [AllowAnonymous]
    [HttpPost("signup/code")]
    public Task<IActionResult> SignUpCode(SignUpCodeRequest request) =>
        SendCode(CodePurpose.SignUp, request.Email, phoneNumber: request.PhoneNumber);

    // A new builder makes their own login and is logged in straight away. They start with an empty
    // account of their own and never see another builder's data.
    [AllowAnonymous]
    [HttpPost("signup")]
    public async Task<IActionResult> SignUp(SignUpRequest request)
    {
        var email = Clean(request.Email);
        var result = await users.SignUpAsync(request.FullName.Trim(), request.PhoneNumber, email,
            codes.Hash(CodePurpose.SignUp, email, request.Code), BCrypt.Net.BCrypt.HashPassword(request.Password));
        if (result?.Success != 1) return FromResult(result);

        return LoggedIn((await users.LoginAsync(request.PhoneNumber))!);
    }

    // ---- Forgot password: a code to the account's email, then a new password ----

    // The answer is the same whether or not the email has an account.
    [AllowAnonymous]
    [HttpPost("forgot-password/code")]
    public Task<IActionResult> ForgotPasswordCode(ForgotPasswordRequest request) =>
        SendCode(CodePurpose.ResetPassword, request.Email);

    [AllowAnonymous]
    [HttpPost("forgot-password")]
    public async Task<IActionResult> ForgotPassword(ForgotPasswordResetRequest request)
    {
        var email = Clean(request.Email);
        return FromResult(await users.ResetPasswordAsync(email,
            codes.Hash(CodePurpose.ResetPassword, email, request.Code), BCrypt.Net.BCrypt.HashPassword(request.NewPassword)));
    }

    // ---- The logged-in person ----

    [HttpGet("me")]
    public async Task<IActionResult> Me() =>
        OkOrNotFound(await users.GetAccountAsync(CurrentUserId));

    [HttpPost("change-password")]
    public async Task<IActionResult> ChangePassword(ChangePasswordRequest request)
    {
        if (!await IsMyPassword(request.CurrentPassword)) return Refuse("Current password is wrong.");
        return FromResult(await users.SetPasswordAsync(CurrentUserId, BCrypt.Net.BCrypt.HashPassword(request.NewPassword)));
    }

    // Add or change your own email: a code to the new address, then the code back.
    [HttpPost("my-email/code")]
    public async Task<IActionResult> MyEmailCode(MyEmailCodeRequest request)
    {
        if (!await IsMyPassword(request.CurrentPassword)) return Refuse("Current password is wrong.");
        return await SendCode(CodePurpose.ChangeEmail, request.Email, userId: CurrentUserId);
    }

    [HttpPost("my-email")]
    public async Task<IActionResult> MyEmail(MyEmailRequest request)
    {
        var email = Clean(request.Email);
        return FromResult(await users.SetEmailAsync(CurrentUserId, email, codes.Hash(CodePurpose.ChangeEmail, email, request.Code)));
    }

    // Capital letters make no difference in an email address.
    private static string Clean(string email) => email.Trim().ToLowerInvariant();

    // Makes a code, saves its hash and emails it. The code itself is never in the answer.
    private async Task<IActionResult> SendCode(string purpose, string emailTyped, string? phoneNumber = null, int? userId = null)
    {
        var email = Clean(emailTyped);
        var code = codes.NewCode();
        var result = await users.CreateEmailCodeAsync(email, purpose, codes.Hash(purpose, email, code), phoneNumber, userId);
        if (result?.Success != 1) return FromResult(result is null ? null : new ManageResult { Message = result.Message });

        if (result.Send)
        {
            try
            {
                await codes.SendAsync(purpose, email, code);
            }
            catch (Exception ex)
            {
                logger.LogError(ex, "The {Purpose} code could not be emailed", purpose);
                return StatusCode(StatusCodes.Status503ServiceUnavailable,
                    new { success = 0, message = "We couldn't send the email. Check the address and try again in a minute." });
            }
        }
        return Ok(new { success = 1, message = "Code sent." });
    }

    private async Task<bool> IsMyPassword(string password)
    {
        // Only spLogin returns the password hash, and it finds the user by phone number.
        var me = await users.GetAccountAsync(CurrentUserId);
        var user = me is null ? null : await users.LoginAsync(me.PhoneNumber);
        return user is not null && BCrypt.Net.BCrypt.Verify(password, user.PasswordHash);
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
