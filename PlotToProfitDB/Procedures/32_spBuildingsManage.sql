-- Buildings of a project.
--   INSERT: the building and its units (@UnitsJson, see spUnitsAddList) are saved together, or nothing is.
--           The list can be empty: units can be added later.
--   UPDATE: it can't lose a floor that has units. A building stays in its project.
--   DELETE: its units go with it, but it is refused when the building or a unit of it has costs, or a unit
--           has a sale.
CREATE OR ALTER PROCEDURE dbo.spBuildingsManage
    @Action NVARCHAR(10),
    @BuilderId INT,
    @BuildingId INT = NULL,
    @ProjectId INT = NULL,
    @BuildingName NVARCHAR(50) = NULL,
    @BuildingType NVARCHAR(20) = NULL,
    @FloorCount INT = NULL,
    @FloorsBuilt INT = 0,
    @Status NVARCHAR(20) = 'Planned',
    @UnitsJson NVARCHAR(MAX) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @Problem NVARCHAR(200) = NULL;
    BEGIN TRY
        IF @Action = 'INSERT' AND NOT EXISTS (SELECT 1 FROM dbo.Projects WHERE ProjectId = @ProjectId AND BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Project not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action <> 'INSERT'
           AND NOT EXISTS (SELECT 1 FROM dbo.Buildings b JOIN dbo.Projects p ON p.ProjectId = b.ProjectId
                           WHERE b.BuildingId = @BuildingId AND p.BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Building not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action = 'INSERT'
        BEGIN
            BEGIN TRANSACTION;
            INSERT INTO dbo.Buildings (ProjectId, BuildingName, BuildingType, FloorCount, FloorsBuilt, Status)
            VALUES (@ProjectId, @BuildingName, @BuildingType, @FloorCount, ISNULL(@FloorsBuilt, 0), ISNULL(@Status, 'Planned'));
            SET @BuildingId = CAST(SCOPE_IDENTITY() AS INT);

            DECLARE @Added INT = 0;
            IF ISNULL(@UnitsJson, '[]') <> '[]'
                EXEC dbo.spUnitsAddList @BuildingId = @BuildingId, @UnitsJson = @UnitsJson, @Added = @Added OUTPUT, @Problem = @Problem OUTPUT;

            IF @Problem IS NOT NULL
            BEGIN
                ROLLBACK TRANSACTION;
                SELECT 0 AS Success, @Problem + ' The building was not saved.' AS Message, NULL AS Id;
                RETURN;
            END
            COMMIT TRANSACTION;
            SELECT 1 AS Success, CASE WHEN @Added = 0 THEN 'Created.'
                                      ELSE @BuildingName + ' added with ' + CAST(@Added AS NVARCHAR(10)) + CASE @Added WHEN 1 THEN ' unit.' ELSE ' units.' END END AS Message,
                   @BuildingId AS Id;
        END
        ELSE IF @Action = 'UPDATE'
        BEGIN
            BEGIN TRANSACTION;

            -- Locked until the end, so no flat is added on a floor that is being taken away (see spUnitsAddList).
            DECLARE @OldType NVARCHAR(20), @OldProjectId INT;
            SELECT @OldType = BuildingType, @OldProjectId = ProjectId
            FROM dbo.Buildings WITH (UPDLOCK, HOLDLOCK) WHERE BuildingId = @BuildingId;
            DECLARE @HasUnits BIT = CASE WHEN EXISTS (SELECT 1 FROM dbo.Units WHERE BuildingId = @BuildingId) THEN 1 ELSE 0 END;
            DECLARE @TopFloor INT = (SELECT MAX(FloorNumber) FROM dbo.Units WHERE BuildingId = @BuildingId);

            IF @ProjectId <> @OldProjectId
                SET @Problem = 'A building can''t be moved to another project.';
            -- Units of a block have a floor and row houses don't, so with units in it one can't become the other.
            ELSE IF @HasUnits = 1 AND @OldType <> @BuildingType AND 'Row Houses' IN (@OldType, @BuildingType)
                SET @Problem = 'This building has units, so it can''t change between row houses and a block.';
            ELSE IF @BuildingType <> 'Row Houses' AND @FloorCount <= @TopFloor
                SET @Problem = 'There are units on floor ' + CAST(@TopFloor AS NVARCHAR(10)) + ', so this building needs at least '
                             + CAST(@TopFloor + 1 AS NVARCHAR(10)) + ' floors, counting the ground floor.';

            IF @Problem IS NOT NULL
            BEGIN
                ROLLBACK TRANSACTION;
                SELECT 0 AS Success, @Problem AS Message, NULL AS Id;
                RETURN;
            END

            UPDATE dbo.Buildings
            SET BuildingName = @BuildingName, BuildingType = @BuildingType, FloorCount = @FloorCount,
                FloorsBuilt = ISNULL(@FloorsBuilt, 0), Status = ISNULL(@Status, 'Planned')
            WHERE BuildingId = @BuildingId;
            COMMIT TRANSACTION;
            SELECT 1 AS Success, 'Updated.' AS Message, @BuildingId AS Id;
        END
        ELSE IF @Action = 'DELETE'
        BEGIN
            IF EXISTS (SELECT 1 FROM dbo.MaterialPurchases WHERE BuildingId = @BuildingId)
               OR EXISTS (SELECT 1 FROM dbo.Expenses WHERE BuildingId = @BuildingId)
                SET @Problem = 'This building has costs, so it can''t be deleted.';
            ELSE
                SELECT TOP 1 @Problem = 'Unit ' + u.UnitNumber + ' has costs or a sale, so this building can''t be deleted.'
                FROM dbo.Units u
                WHERE u.BuildingId = @BuildingId
                  AND (EXISTS (SELECT 1 FROM dbo.MaterialPurchases mp WHERE mp.UnitId = u.UnitId)
                       OR EXISTS (SELECT 1 FROM dbo.Expenses e WHERE e.UnitId = u.UnitId)
                       OR EXISTS (SELECT 1 FROM dbo.Sales s WHERE s.UnitId = u.UnitId))
                ORDER BY u.UnitNumber;

            IF @Problem IS NOT NULL
            BEGIN
                SELECT 0 AS Success, @Problem AS Message, NULL AS Id;
                RETURN;
            END

            BEGIN TRANSACTION;
            DELETE FROM dbo.Units WHERE BuildingId = @BuildingId;
            DELETE FROM dbo.Buildings WHERE BuildingId = @BuildingId;
            COMMIT TRANSACTION;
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
