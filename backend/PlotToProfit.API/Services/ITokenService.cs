namespace PlotToProfit.API.Services;

public interface ITokenService
{
    string GenerateToken(int userId, string fullName, string role, int? projectId, int builderId);
}
