-- Units of a building. The project always comes from the building, so the two can't disagree.
--   'MANY'     adds the units listed in @UnitsJson to one building (see spUnitsAddList). Up to 500; all or none.
--   'EDITMANY' changes the units in @UnitIds (a JSON list of ids, all of @ProjectId) in one go. Only the
--              values sent change: an empty one keeps what each unit has.
--   'STATUS'   only moves a unit between Booked and Sold, and only when it has a sale.
--              A unit goes back to Available only when its sale is deleted (see spSalesManage).
-- UPDATE does not change the status, so a unit can't be marked sold without a sale.
-- The floor must exist in the building (dbo.fnFloorProblem).
-- A unit with costs or a sale cannot be deleted: the database refuses.
CREATE OR ALTER PROCEDURE dbo.spUnitsManage
    @Action NVARCHAR(10),
    @BuilderId INT,
    @UnitId INT = NULL,
    @ProjectId INT = NULL,
    @BuildingId INT = NULL,
    @UnitNumber NVARCHAR(20) = NULL,
    @UnitType NVARCHAR(10) = NULL,
    @Configuration NVARCHAR(30) = NULL,
    @FloorNumber INT = NULL,
    @AreaSqFt DECIMAL(10,2) = NULL,
    @AskingPrice DECIMAL(12,2) = NULL,
    @Status NVARCHAR(10) = NULL,
    @UnitsJson NVARCHAR(MAX) = NULL,
    @UnitIds NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Problem NVARCHAR(200) = NULL;
    SET @Configuration = NULLIF(LTRIM(RTRIM(@Configuration)), '');
    BEGIN TRY
        IF @Action IN ('UPDATE', 'STATUS', 'DELETE')
           AND NOT EXISTS (SELECT 1 FROM dbo.Units x JOIN dbo.Projects p ON p.ProjectId = x.ProjectId
                           WHERE x.UnitId = @UnitId AND p.BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Unit not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action IN ('INSERT', 'MANY', 'UPDATE')
           AND NOT EXISTS (SELECT 1 FROM dbo.Buildings b JOIN dbo.Projects p ON p.ProjectId = b.ProjectId
                           WHERE b.BuildingId = @BuildingId AND p.BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Building not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action = 'EDITMANY' AND NOT EXISTS (SELECT 1 FROM dbo.Projects WHERE ProjectId = @ProjectId AND BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Project not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action = 'INSERT'
        BEGIN
            BEGIN TRANSACTION;
            -- The building is locked until the end, so it can't lose this floor at the same moment.
            SET @ProjectId = (SELECT ProjectId FROM dbo.Buildings WITH (UPDLOCK, HOLDLOCK) WHERE BuildingId = @BuildingId);
            SET @Problem = dbo.fnFloorProblem(@BuildingId, @FloorNumber);
            IF @Problem IS NOT NULL
            BEGIN
                ROLLBACK TRANSACTION;
                SELECT 0 AS Success, @Problem AS Message, NULL AS Id;
                RETURN;
            END

            INSERT INTO dbo.Units (ProjectId, BuildingId, UnitNumber, UnitType, Configuration, FloorNumber, AreaSqFt, AskingPrice)
            VALUES (@ProjectId, @BuildingId, LTRIM(RTRIM(@UnitNumber)), @UnitType, @Configuration, @FloorNumber, @AreaSqFt, @AskingPrice);
            DECLARE @NewId INT = CAST(SCOPE_IDENTITY() AS INT);
            COMMIT TRANSACTION;
            SELECT 1 AS Success, 'Created.' AS Message, @NewId AS Id;
        END
        ELSE IF @Action = 'UPDATE'
        BEGIN
            -- Another building is fine, but only in the same project: the unit's costs belong to that project.
            IF NOT EXISTS (SELECT 1 FROM dbo.Units u JOIN dbo.Buildings b ON b.ProjectId = u.ProjectId
                           WHERE u.UnitId = @UnitId AND b.BuildingId = @BuildingId)
            BEGIN
                SELECT 0 AS Success, 'That building is not in this project.' AS Message, NULL AS Id;
                RETURN;
            END

            BEGIN TRANSACTION;
            DECLARE @Locked INT = (SELECT BuildingId FROM dbo.Buildings WITH (UPDLOCK, HOLDLOCK) WHERE BuildingId = @BuildingId);
            SET @Problem = dbo.fnFloorProblem(@BuildingId, @FloorNumber);
            IF @Problem IS NOT NULL
            BEGIN
                ROLLBACK TRANSACTION;
                SELECT 0 AS Success, @Problem AS Message, NULL AS Id;
                RETURN;
            END

            UPDATE dbo.Units
            SET BuildingId = @BuildingId, UnitNumber = LTRIM(RTRIM(@UnitNumber)), UnitType = @UnitType, Configuration = @Configuration,
                FloorNumber = @FloorNumber, AreaSqFt = @AreaSqFt, AskingPrice = @AskingPrice
            WHERE UnitId = @UnitId;
            COMMIT TRANSACTION;
            SELECT 1 AS Success, 'Updated.' AS Message, @UnitId AS Id;
        END
        ELSE IF @Action = 'MANY'
        BEGIN
            DECLARE @Added INT;
            BEGIN TRANSACTION;
            EXEC dbo.spUnitsAddList @BuildingId = @BuildingId, @UnitsJson = @UnitsJson, @Added = @Added OUTPUT, @Problem = @Problem OUTPUT;
            IF @Problem IS NOT NULL
            BEGIN
                ROLLBACK TRANSACTION;
                SELECT 0 AS Success, @Problem + ' No units were added.' AS Message, NULL AS Id;
                RETURN;
            END
            COMMIT TRANSACTION;
            SELECT 1 AS Success, CAST(@Added AS NVARCHAR(10)) + CASE @Added WHEN 1 THEN ' unit added.' ELSE ' units added.' END AS Message, NULL AS Id;
        END
        ELSE IF @Action = 'EDITMANY'
        BEGIN
            DECLARE @Ids TABLE (UnitId INT PRIMARY KEY);
            INSERT INTO @Ids SELECT DISTINCT CAST(value AS INT) FROM OPENJSON(ISNULL(@UnitIds, '[]'));

            -- Every unit must belong to this project (and so to this builder).
            IF NOT EXISTS (SELECT 1 FROM @Ids)
               OR EXISTS (SELECT 1 FROM @Ids i LEFT JOIN dbo.Units u ON u.UnitId = i.UnitId AND u.ProjectId = @ProjectId
                          WHERE u.UnitId IS NULL)
            BEGIN
                SELECT 0 AS Success, 'Unit not found.' AS Message, NULL AS Id;
                RETURN;
            END

            BEGIN TRANSACTION;
            IF @FloorNumber IS NOT NULL
            BEGIN
                -- The new floor must exist in every building these units are in.
                DECLARE @In TABLE (BuildingId INT PRIMARY KEY);
                INSERT INTO @In
                SELECT b.BuildingId FROM dbo.Buildings b WITH (UPDLOCK, HOLDLOCK)
                WHERE b.BuildingId IN (SELECT u.BuildingId FROM dbo.Units u JOIN @Ids i ON i.UnitId = u.UnitId);
                SELECT TOP 1 @Problem = dbo.fnFloorProblem(BuildingId, @FloorNumber)
                FROM @In WHERE dbo.fnFloorProblem(BuildingId, @FloorNumber) IS NOT NULL;
            END
            IF @Problem IS NOT NULL
            BEGIN
                ROLLBACK TRANSACTION;
                SELECT 0 AS Success, @Problem + ' Nothing was changed.' AS Message, NULL AS Id;
                RETURN;
            END

            UPDATE u
            SET UnitType = ISNULL(@UnitType, u.UnitType),
                Configuration = ISNULL(@Configuration, u.Configuration),
                FloorNumber = ISNULL(@FloorNumber, u.FloorNumber),
                AreaSqFt = ISNULL(@AreaSqFt, u.AreaSqFt),
                AskingPrice = ISNULL(@AskingPrice, u.AskingPrice)
            FROM dbo.Units u JOIN @Ids i ON i.UnitId = u.UnitId;
            DECLARE @Changed INT = @@ROWCOUNT;
            COMMIT TRANSACTION;

            SELECT 1 AS Success, CAST(@Changed AS NVARCHAR(10)) + CASE @Changed WHEN 1 THEN ' unit updated.' ELSE ' units updated.' END AS Message, NULL AS Id;
        END
        ELSE IF @Action = 'STATUS'
        BEGIN
            IF @Status NOT IN ('Booked', 'Sold')
            BEGIN
                SELECT 0 AS Success, 'A unit becomes Available only by deleting its sale.' AS Message, NULL AS Id;
                RETURN;
            END
            IF NOT EXISTS (SELECT 1 FROM dbo.Sales WHERE UnitId = @UnitId)
            BEGIN
                SELECT 0 AS Success, 'This unit has no sale yet. Add the sale first.' AS Message, NULL AS Id;
                RETURN;
            END

            UPDATE dbo.Units SET Status = @Status WHERE UnitId = @UnitId;
            SELECT 1 AS Success, 'Unit marked as ' + @Status + '.' AS Message, @UnitId AS Id;
        END
        ELSE IF @Action = 'DELETE'
        BEGIN
            DELETE FROM dbo.Units WHERE UnitId = @UnitId;
            SELECT 1 AS Success, 'Deleted.' AS Message, NULL AS Id;
        END
        ELSE
        BEGIN
            SELECT 0 AS Success, 'Invalid action.' AS Message, NULL AS Id;
        END
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        SELECT 0 AS Success, ERROR_MESSAGE() AS Message, NULL AS Id;
    END CATCH
END
