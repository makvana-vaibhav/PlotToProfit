-- A worker with attendance or payments cannot be deleted (the database refuses);
-- set IsActive = 0 instead, so their history and balance are kept.
-- A new DailyWage only applies to days marked from now on (Attendance keeps its own copy).
CREATE OR ALTER PROCEDURE dbo.spWorkersManage
    @Action NVARCHAR(10),
    @BuilderId INT,
    @WorkerId INT = NULL,
    @FullName NVARCHAR(100) = NULL,
    @PhoneNumber NVARCHAR(15) = NULL,
    @Skill NVARCHAR(30) = NULL,
    @DailyWage DECIMAL(10,2) = NULL,
    @IsActive BIT = 1
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF @Action <> 'INSERT' AND NOT EXISTS (SELECT 1 FROM dbo.Workers WHERE WorkerId = @WorkerId AND BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Worker not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action = 'INSERT'
        BEGIN
            INSERT INTO dbo.Workers (BuilderId, FullName, PhoneNumber, Skill, DailyWage, IsActive)
            VALUES (@BuilderId, @FullName, @PhoneNumber, @Skill, @DailyWage, ISNULL(@IsActive, 1));
            SELECT 1 AS Success, 'Created.' AS Message, CAST(SCOPE_IDENTITY() AS INT) AS Id;
        END
        ELSE IF @Action = 'UPDATE'
        BEGIN
            UPDATE dbo.Workers
            SET FullName = @FullName, PhoneNumber = @PhoneNumber, Skill = @Skill,
                DailyWage = @DailyWage, IsActive = ISNULL(@IsActive, 1)
            WHERE WorkerId = @WorkerId;

            IF @@ROWCOUNT = 0
                SELECT 0 AS Success, 'Worker not found.' AS Message, NULL AS Id;
            ELSE
                SELECT 1 AS Success, 'Updated.' AS Message, @WorkerId AS Id;
        END
        ELSE IF @Action = 'DELETE'
        BEGIN
            DELETE FROM dbo.Workers WHERE WorkerId = @WorkerId;
            SELECT 1 AS Success, 'Deleted.' AS Message, NULL AS Id;
        END
        ELSE
        BEGIN
            SELECT 0 AS Success, 'Invalid action.' AS Message, NULL AS Id;
        END
    END TRY
    BEGIN CATCH
        SELECT 0 AS Success, ERROR_MESSAGE() AS Message, NULL AS Id;
    END CATCH
END
