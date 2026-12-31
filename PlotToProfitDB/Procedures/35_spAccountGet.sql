-- One login by its id, with the builder whose data it works with. The API calls this on every request
-- to check that the login token is still right, so it is the one Get that takes no @BuilderId.
-- Never returns PasswordHash.
CREATE OR ALTER PROCEDURE dbo.spAccountGet
    @UserId INT
AS
BEGIN
    SET NOCOUNT ON;
    SELECT u.UserId, u.FullName, u.PhoneNumber, u.Email, u.Role, u.ProjectId, p.ProjectName,
           u.IsActive, u.CreatedAt,
           ISNULL(u.BuilderId, u.UserId) AS BuilderId   -- empty for a builder: they work with their own data
    FROM dbo.Users u
    LEFT JOIN dbo.Projects p ON p.ProjectId = u.ProjectId
    WHERE u.UserId = @UserId;
END
