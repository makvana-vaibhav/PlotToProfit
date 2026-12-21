-- The logins a builder manages: their supervisors. (A builder's own login is made by dbo.spSignUp.)
-- INSERT needs a ready-made PasswordHash (the API hashes it with BCrypt).
-- UPDATE never touches the password; 'PASSWORD' sets a new hash (change or reset password).
-- The builder account can't be deleted, deactivated or turned into a supervisor,
-- otherwise nobody could log in to manage their projects.
CREATE OR ALTER PROCEDURE dbo.spUsersManage
    @Action NVARCHAR(10),
    @BuilderId INT,
    @UserId INT = NULL,
    @FullName NVARCHAR(100) = NULL,
    @PhoneNumber NVARCHAR(15) = NULL,
    @PasswordHash NVARCHAR(255) = NULL,
    @Role NVARCHAR(20) = NULL,
    @ProjectId INT = NULL,
    @IsActive BIT = 1
AS
BEGIN
    SET NOCOUNT ON;

    -- Only a supervisor has a project.
    IF @Role = 'Builder' SET @ProjectId = NULL;

    BEGIN TRY
        -- Only the builder themselves and the supervisors of their own projects.
        IF @Action <> 'INSERT'
           AND NOT EXISTS (SELECT 1 FROM dbo.Users u LEFT JOIN dbo.Projects p ON p.ProjectId = u.ProjectId
                           WHERE u.UserId = @UserId AND (u.UserId = @BuilderId OR p.BuilderId = @BuilderId))
        BEGIN
            SELECT 0 AS Success, 'User not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action IN ('INSERT', 'UPDATE') AND @ProjectId IS NOT NULL
           AND NOT EXISTS (SELECT 1 FROM dbo.Projects WHERE ProjectId = @ProjectId AND BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Choose one of your own projects.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action IN ('UPDATE', 'DELETE')
           AND EXISTS (SELECT 1 FROM dbo.Users WHERE UserId = @UserId AND Role = 'Builder')
           AND (@Action = 'DELETE' OR @Role <> 'Builder' OR @IsActive = 0)
        BEGIN
            SELECT 0 AS Success, 'The builder account can''t be deleted, deactivated or changed to a supervisor.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action = 'INSERT'
        BEGIN
            INSERT INTO dbo.Users (FullName, PhoneNumber, PasswordHash, Role, ProjectId, IsActive)
            VALUES (@FullName, @PhoneNumber, @PasswordHash, @Role, @ProjectId, ISNULL(@IsActive, 1));
            SELECT 1 AS Success, 'Created.' AS Message, CAST(SCOPE_IDENTITY() AS INT) AS Id;
        END
        ELSE IF @Action = 'UPDATE'
        BEGIN
            UPDATE dbo.Users
            SET FullName = @FullName, PhoneNumber = @PhoneNumber, Role = @Role,
                ProjectId = @ProjectId, IsActive = ISNULL(@IsActive, 1)
            WHERE UserId = @UserId;

            IF @@ROWCOUNT = 0
                SELECT 0 AS Success, 'User not found.' AS Message, NULL AS Id;
            ELSE
                SELECT 1 AS Success, 'Updated.' AS Message, @UserId AS Id;
        END
        ELSE IF @Action = 'PASSWORD'
        BEGIN
            UPDATE dbo.Users SET PasswordHash = @PasswordHash WHERE UserId = @UserId;

            IF @@ROWCOUNT = 0
                SELECT 0 AS Success, 'User not found.' AS Message, NULL AS Id;
            ELSE
                SELECT 1 AS Success, 'Password updated.' AS Message, @UserId AS Id;
        END
        ELSE IF @Action = 'DELETE'
        BEGIN
            DELETE FROM dbo.Users WHERE UserId = @UserId;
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
