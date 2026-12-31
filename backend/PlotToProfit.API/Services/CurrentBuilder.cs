using System.Security.Claims;

namespace PlotToProfit.API.Services;

// Whose data this request works with: the builder who is logged in, or the builder an accountant or
// supervisor works for. The repositories send it to every procedure as @BuilderId, so one builder can never
// see or change another builder's data.
public interface ICurrentBuilder
{
    int Id { get; }
}

public class CurrentBuilder(IHttpContextAccessor http) : ICurrentBuilder
{
    // From the login token (see TokenService). Without it, fail: never fall back to everyone's data.
    public int Id =>
        int.TryParse(http.HttpContext?.User.FindFirstValue(ClaimNames.BuilderId), out var id)
            ? id
            : throw new InvalidOperationException("The login token has no builder.");
}
