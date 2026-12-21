-- Saves a new code before the API emails it. The API makes the code and sends only its hash here.
-- Send = 0 with Success = 1 means: tell the person a code is on its way, but don't send one. That is
-- a forgotten password for an email without an account, so nobody can find out which emails have one.
-- Limits, so nobody can fill an inbox: one code a minute and 5 an hour for each email address.
CREATE OR ALTER PROCEDURE dbo.spEmailCodeCreate
    @Email NVARCHAR(254),
    @Purpose NVARCHAR(20),
    @CodeHash CHAR(64),
    @PhoneNumber NVARCHAR(15) = NULL,   -- SignUp: checked now, so they don't find out after typing the code
    @UserId INT = NULL                  -- ChangeEmail: who is asking
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Now DATETIME2 = SYSUTCDATETIME(), @Problem NVARCHAR(200) = NULL, @Send BIT = 1;

    BEGIN TRY
        IF @Purpose = 'SignUp' AND EXISTS (SELECT 1 FROM dbo.Users WHERE PhoneNumber = @PhoneNumber)
            SET @Problem = 'This mobile number already has an account. Log in instead.';
        ELSE IF @Purpose = 'SignUp' AND EXISTS (SELECT 1 FROM dbo.Users WHERE Email = @Email)
            SET @Problem = 'This email already has an account. Log in instead.';
        ELSE IF @Purpose = 'ChangeEmail' AND EXISTS (SELECT 1 FROM dbo.Users WHERE Email = @Email AND UserId = @UserId)
            SET @Problem = 'This is already your email.';
        ELSE IF @Purpose = 'ChangeEmail' AND EXISTS (SELECT 1 FROM dbo.Users WHERE Email = @Email)
            SET @Problem = 'This email is already used by another account.';

        IF @Problem IS NOT NULL
        BEGIN
            SELECT 0 AS Success, @Problem AS Message, @Send AS Send;
            RETURN;
        END

        IF @Purpose = 'ResetPassword' AND NOT EXISTS (SELECT 1 FROM dbo.Users WHERE Email = @Email AND IsActive = 1)
            SET @Send = 0;

        BEGIN TRANSACTION;

        -- Locked until the end, so two requests at the same moment can't both get past the limits.
        DECLARE @Last DATETIME2, @LastHour INT;
        SELECT @Last = MAX(CreatedAt), @LastHour = COUNT(*)
        FROM dbo.EmailCodes WITH (UPDLOCK, HOLDLOCK)
        WHERE Email = @Email AND CreatedAt > DATEADD(HOUR, -1, @Now);

        IF @Last > DATEADD(MINUTE, -1, @Now)
            SET @Problem = 'A code was just asked for. Wait a minute before asking for another one.';
        ELSE IF @LastHour >= 5
            SET @Problem = 'Too many codes were asked for. Try again in an hour.';

        IF @Problem IS NULL
        BEGIN
            DELETE FROM dbo.EmailCodes WHERE CreatedAt < DATEADD(DAY, -1, @Now);
            INSERT INTO dbo.EmailCodes (Email, Purpose, UserId, CodeHash, ExpiresAt, CreatedAt)
            VALUES (@Email, @Purpose, @UserId, @CodeHash, DATEADD(MINUTE, 10, @Now), @Now);
        END

        COMMIT TRANSACTION;

        IF @Problem IS NULL SELECT 1 AS Success, 'Code sent.' AS Message, @Send AS Send;
        ELSE SELECT 0 AS Success, @Problem AS Message, CAST(0 AS BIT) AS Send;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        SELECT 0 AS Success, ERROR_MESSAGE() AS Message, CAST(0 AS BIT) AS Send;
    END CATCH
END
