-- A forgotten password: sets a new one when the emailed code is right. For everyone who has an email on their login.
-- The API hashes the new password with BCrypt.
CREATE OR ALTER PROCEDURE dbo.spPasswordReset
    @Email NVARCHAR(254),
    @CodeHash CHAR(64),
    @PasswordHash NVARCHAR(255)
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        DECLARE @Problem NVARCHAR(200);
        EXEC dbo.spEmailCodeUse @Email = @Email, @Purpose = 'ResetPassword', @CodeHash = @CodeHash, @Problem = @Problem OUTPUT;

        IF @Problem IS NULL
        BEGIN
            UPDATE dbo.Users SET PasswordHash = @PasswordHash WHERE Email = @Email AND IsActive = 1;
            IF @@ROWCOUNT = 0 SET @Problem = 'This code no longer works. Ask for a new one.';
        END

        IF @Problem IS NULL SELECT 1 AS Success, 'Password changed.' AS Message, NULL AS Id;
        ELSE SELECT 0 AS Success, @Problem AS Message, NULL AS Id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        SELECT 0 AS Success, ERROR_MESSAGE() AS Message, NULL AS Id;
    END CATCH
END
