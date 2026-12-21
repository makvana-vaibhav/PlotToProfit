-- Adds or changes the logged-in person's own email, when the code sent to the new address is right.
-- @UserId comes from the login token, so nobody can set someone else's email.
CREATE OR ALTER PROCEDURE dbo.spEmailSet
    @UserId INT,
    @Email NVARCHAR(254),
    @CodeHash CHAR(64)
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        DECLARE @Problem NVARCHAR(200);
        EXEC dbo.spEmailCodeUse @Email = @Email, @Purpose = 'ChangeEmail', @CodeHash = @CodeHash, @UserId = @UserId, @Problem = @Problem OUTPUT;

        IF @Problem IS NULL
        BEGIN
            UPDATE dbo.Users SET Email = @Email WHERE UserId = @UserId;
            SELECT 1 AS Success, 'Email saved.' AS Message, @UserId AS Id;
        END
        ELSE SELECT 0 AS Success, @Problem AS Message, NULL AS Id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        SELECT 0 AS Success, ERROR_MESSAGE() AS Message, NULL AS Id;
    END CATCH
END
