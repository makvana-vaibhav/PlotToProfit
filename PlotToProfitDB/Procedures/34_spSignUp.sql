-- A new builder signs up: makes their login and gives them the usual materials to start with.
-- They start with nothing else, and see only what they add themselves (every table belongs to a
-- builder, see dbo.Projects). The API hashes the password with BCrypt.
-- Also used by SampleData/1_InsertMasterData.sql for the first builder.
CREATE OR ALTER PROCEDURE dbo.spSignUp
    @FullName NVARCHAR(100),
    @PhoneNumber NVARCHAR(15),
    @PasswordHash NVARCHAR(255)
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF EXISTS (SELECT 1 FROM dbo.Users WHERE PhoneNumber = @PhoneNumber)
        BEGIN
            SELECT 0 AS Success, 'This mobile number already has an account. Log in instead.' AS Message, NULL AS Id;
            RETURN;
        END

        BEGIN TRANSACTION;

        INSERT INTO dbo.Users (FullName, PhoneNumber, PasswordHash, Role, ProjectId)
        VALUES (@FullName, @PhoneNumber, @PasswordHash, 'Builder', NULL);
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
