-- 'SAVE' is an upsert of one worker's day, so pressing Save on the sheet again
-- updates the day instead of adding a second row.
--   * A new day copies the worker's current DailyWage. Saving the day again only changes
--     the status and keeps that wage, so a later pay rise never changes an old day.
--   * A worker can be marked at only one project a day: if they are already marked at
--     another project, the save is refused.
-- 'DELETE' removes one day (builder only, checked in the API).
CREATE OR ALTER PROCEDURE dbo.spAttendanceManage
    @Action NVARCHAR(10),
    @BuilderId INT,
    @AttendanceId INT = NULL,
    @WorkerId INT = NULL,
    @ProjectId INT = NULL,
    @AttendanceDate DATE = NULL,
    @Status NVARCHAR(10) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF @Action = 'SAVE' AND NOT EXISTS (SELECT 1 FROM dbo.Projects WHERE ProjectId = @ProjectId AND BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Project not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action = 'SAVE' AND NOT EXISTS (SELECT 1 FROM dbo.Workers WHERE WorkerId = @WorkerId AND BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Worker not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action = 'DELETE'
           AND NOT EXISTS (SELECT 1 FROM dbo.Attendance x JOIN dbo.Projects p ON p.ProjectId = x.ProjectId
                           WHERE x.AttendanceId = @AttendanceId AND p.BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Attendance not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action = 'SAVE'
        BEGIN
            DECLARE @MarkedAt NVARCHAR(150) = (
                SELECT p.ProjectName FROM dbo.Attendance a
                JOIN dbo.Projects p ON p.ProjectId = a.ProjectId
                WHERE a.WorkerId = @WorkerId AND a.AttendanceDate = @AttendanceDate AND a.ProjectId <> @ProjectId);
            IF @MarkedAt IS NOT NULL
            BEGIN
                SELECT 0 AS Success, 'Already marked at ' + @MarkedAt + ' on this day.' AS Message, NULL AS Id;
                RETURN;
            END

            DECLARE @ExistingId INT = (SELECT AttendanceId FROM dbo.Attendance
                                       WHERE WorkerId = @WorkerId AND AttendanceDate = @AttendanceDate);
            IF @ExistingId IS NOT NULL
            BEGIN
                UPDATE dbo.Attendance SET Status = @Status WHERE AttendanceId = @ExistingId;
                SELECT 1 AS Success, 'Updated.' AS Message, @ExistingId AS Id;
                RETURN;
            END

            IF NOT EXISTS (SELECT 1 FROM dbo.Workers WHERE WorkerId = @WorkerId AND IsActive = 1)
            BEGIN
                SELECT 0 AS Success, 'This worker is not active.' AS Message, NULL AS Id;
                RETURN;
            END

            INSERT INTO dbo.Attendance (WorkerId, ProjectId, AttendanceDate, Status, DailyWage)
            SELECT @WorkerId, @ProjectId, @AttendanceDate, @Status, w.DailyWage
            FROM dbo.Workers w WHERE w.WorkerId = @WorkerId;
            SELECT 1 AS Success, 'Created.' AS Message, CAST(SCOPE_IDENTITY() AS INT) AS Id;
        END
        ELSE IF @Action = 'DELETE'
        BEGIN
            DELETE FROM dbo.Attendance WHERE AttendanceId = @AttendanceId;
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
