-- A new builder signs up: makes their login and gives them the usual materials to start with.
-- They start with nothing else, and see only what they add themselves (every table belongs to a
-- builder, see dbo.Projects). The API hashes the password with BCrypt.
-- The code sent to their email must be right. The API always sends an email and a code; only
-- SampleData/1_InsertMasterData.sql (the first builder) leaves them out.
CREATE OR ALTER PROCEDURE dbo.spSignUp
    @FullName NVARCHAR(100),
    @PhoneNumber NVARCHAR(15),
    @PasswordHash NVARCHAR(255),
    @Email NVARCHAR(254) = NULL,
    @CodeHash CHAR(64) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF EXISTS (SELECT 1 FROM dbo.Users WHERE PhoneNumber = @PhoneNumber)
        BEGIN
            SELECT 0 AS Success, 'This mobile number already has an account. Log in instead.' AS Message, NULL AS Id;
            RETURN;
        END
        IF EXISTS (SELECT 1 FROM dbo.Users WHERE Email = @Email)
        BEGIN
            SELECT 0 AS Success, 'This email already has an account. Log in instead.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Email IS NOT NULL
        BEGIN
            DECLARE @Problem NVARCHAR(200);
            EXEC dbo.spEmailCodeUse @Email = @Email, @Purpose = 'SignUp', @CodeHash = @CodeHash, @Problem = @Problem OUTPUT;
            IF @Problem IS NOT NULL
            BEGIN
                SELECT 0 AS Success, @Problem AS Message, NULL AS Id;
                RETURN;
            END
        END

        BEGIN TRANSACTION;

        INSERT INTO dbo.Users (FullName, PhoneNumber, Email, PasswordHash, Role, ProjectId)
        VALUES (@FullName, @PhoneNumber, @Email, @PasswordHash, 'Builder', NULL);
        DECLARE @BuilderId INT = CAST(SCOPE_IDENTITY() AS INT);

        -- The starting materials. The builder can add, rename or delete them under Materials.
        INSERT INTO dbo.Materials (BuilderId, MaterialName, MeasureUnit)
        SELECT @BuilderId, v.MaterialName, v.MeasureUnit
        FROM (VALUES
            ('Cement', 'Bag'),
            ('Bricks', 'Piece'),
            ('Sand', 'Brass'),
            ('Kapchi', 'Brass'),
            ('Steel', 'Kg'),
            ('Tiles', 'Box'),
            ('POP', 'Bag'),
            ('Bathroom Fittings', 'Piece'),
            ('Paint', 'Litre')
        ) v (MaterialName, MeasureUnit);

        COMMIT TRANSACTION;
        SELECT 1 AS Success, 'Account created.' AS Message, @BuilderId AS Id;
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        SELECT 0 AS Success, ERROR_MESSAGE() AS Message, NULL AS Id;
    END CATCH
END
