-- The builder's own login and the accountants and supervisors who work for them. Never returns PasswordHash.
-- Filter by user, by role (all supervisors) or by project.
CREATE OR ALTER PROCEDURE dbo.spUsersGet
    @BuilderId INT,
    @UserId INT = NULL,
    @Role NVARCHAR(20) = NULL,
    @ProjectId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT u.UserId, u.FullName, u.PhoneNumber, u.Email, u.Role, u.ProjectId, p.ProjectName,
           u.IsActive, u.CreatedAt, @BuilderId AS BuilderId
    FROM dbo.Users u
    LEFT JOIN dbo.Projects p ON p.ProjectId = u.ProjectId
    WHERE (u.UserId = @BuilderId OR u.BuilderId = @BuilderId)
      AND (@UserId IS NULL OR u.UserId = @UserId)
      AND (@Role IS NULL OR u.Role = @Role)
      AND (@ProjectId IS NULL OR u.ProjectId = @ProjectId)
    ORDER BY u.Role, u.FullName;
END
