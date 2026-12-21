-- Checks a code and uses it up. Called by spSignUp, spPasswordReset and spEmailSet, never by the API itself.
-- @Problem comes back NULL when the code is right; otherwise it says what is wrong.
-- Only the newest code for that email and purpose counts. Call it outside a transaction: a rollback
-- would also undo the count of wrong tries.
CREATE OR ALTER PROCEDURE dbo.spEmailCodeUse
    @Email NVARCHAR(254),
    @Purpose NVARCHAR(20),
    @CodeHash CHAR(64),
    @UserId INT = NULL,
    @Problem NVARCHAR(200) OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Id INT, @Right CHAR(64), @Tries INT, @ExpiresAt DATETIME2, @UsedAt DATETIME2;
    SET @Problem = NULL;

    BEGIN TRANSACTION;

    -- Locked, so many guesses sent at once are still counted one by one.
    SELECT TOP (1) @Id = EmailCodeId, @Right = CodeHash, @Tries = WrongTries, @ExpiresAt = ExpiresAt, @UsedAt = UsedAt
    FROM dbo.EmailCodes WITH (UPDLOCK, HOLDLOCK)
    WHERE Email = @Email AND Purpose = @Purpose
      AND (UserId = @UserId OR (UserId IS NULL AND @UserId IS NULL))
    ORDER BY EmailCodeId DESC;

    IF @Id IS NULL OR @UsedAt IS NOT NULL OR @ExpiresAt < SYSUTCDATETIME()
        SET @Problem = 'This code no longer works. Ask for a new one.';
    ELSE IF @Tries >= 5
        SET @Problem = 'Too many wrong tries. Ask for a new code.';
    ELSE IF @CodeHash IS NULL OR @CodeHash <> @Right
    BEGIN
        UPDATE dbo.EmailCodes SET WrongTries = WrongTries + 1 WHERE EmailCodeId = @Id;
        SET @Problem = 'That code is not right. Check the email and try again.';
    END
    ELSE
        UPDATE dbo.EmailCodes SET UsedAt = SYSUTCDATETIME() WHERE EmailCodeId = @Id;

    COMMIT TRANSACTION;
END
