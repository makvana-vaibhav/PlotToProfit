-- Returns the user row so the API can check the password with BCrypt.
-- Returns no rows when the phone number is unknown or the account is inactive.
-- BuilderId is whose data they work with: the builder an accountant or supervisor works for, or a builder's own id.
-- Used only by AuthController; it is the one place PasswordHash is read.
CREATE OR ALTER PROCEDURE dbo.spLogin
    @PhoneNumber NVARCHAR(15)
AS
BEGIN
    SET NOCOUNT ON;
    SELECT u.UserId, u.FullName, u.PhoneNumber, u.PasswordHash, u.Role, u.ProjectId, p.ProjectName,
           ISNULL(u.BuilderId, u.UserId) AS BuilderId
    FROM dbo.Users u
    LEFT JOIN dbo.Projects p ON p.ProjectId = u.ProjectId
    WHERE u.PhoneNumber = @PhoneNumber AND u.IsActive = 1;
END
