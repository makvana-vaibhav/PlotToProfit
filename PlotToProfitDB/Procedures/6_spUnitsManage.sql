-- Units of a project.
--   'BULK'   adds many at once: @Prefix 'RH-', @FromNumber 1, @ToNumber 20 gives RH-01 ... RH-20
--            (numbers padded to at least two digits). If any of them already exists, none are added.
--   'STATUS' only moves a unit between Booked and Sold, and only when it has a sale.
--            A unit goes back to Available only when its sale is deleted (see spSalesManage).
-- UPDATE does not change the status, so a unit can't be marked sold without a sale.
-- A unit with costs or a sale cannot be deleted: the database refuses.
CREATE OR ALTER PROCEDURE dbo.spUnitsManage
    @Action NVARCHAR(10),
    @BuilderId INT,
    @UnitId INT = NULL,
    @ProjectId INT = NULL,
    @UnitNumber NVARCHAR(20) = NULL,
    @UnitType NVARCHAR(10) = NULL,
    @Wing NVARCHAR(20) = NULL,
    @FloorNumber INT = NULL,
    @AreaSqFt DECIMAL(10,2) = NULL,
    @Status NVARCHAR(10) = NULL,
    @Prefix NVARCHAR(15) = NULL,
    @FromNumber INT = NULL,
    @ToNumber INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF @Action IN ('INSERT', 'BULK') AND NOT EXISTS (SELECT 1 FROM dbo.Projects WHERE ProjectId = @ProjectId AND BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Project not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action NOT IN ('INSERT', 'BULK')
           AND NOT EXISTS (SELECT 1 FROM dbo.Units x JOIN dbo.Projects p ON p.ProjectId = x.ProjectId
                           WHERE x.UnitId = @UnitId AND p.BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Unit not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action = 'INSERT'
        BEGIN
            INSERT INTO dbo.Units (ProjectId, UnitNumber, UnitType, Wing, FloorNumber, AreaSqFt)
            VALUES (@ProjectId, @UnitNumber, @UnitType, @Wing, @FloorNumber, @AreaSqFt);
            SELECT 1 AS Success, 'Created.' AS Message, CAST(SCOPE_IDENTITY() AS INT) AS Id;
        END
        ELSE IF @Action = 'UPDATE'
        BEGIN
            UPDATE dbo.Units
            SET UnitNumber = @UnitNumber, UnitType = @UnitType, Wing = @Wing,
                FloorNumber = @FloorNumber, AreaSqFt = @AreaSqFt
            WHERE UnitId = @UnitId;

            IF @@ROWCOUNT = 0
                SELECT 0 AS Success, 'Unit not found.' AS Message, NULL AS Id;
            ELSE
                SELECT 1 AS Success, 'Updated.' AS Message, @UnitId AS Id;
        END
        ELSE IF @Action = 'BULK'
        BEGIN
            IF @FromNumber IS NULL OR @ToNumber IS NULL OR @FromNumber < 0 OR @ToNumber < @FromNumber
            BEGIN
                SELECT 0 AS Success, 'Enter a valid number range.' AS Message, NULL AS Id;
                RETURN;
            END
            IF @ToNumber - @FromNumber + 1 > 500
            BEGIN
                SELECT 0 AS Success, 'You can add up to 500 units at a time.' AS Message, NULL AS Id;
                RETURN;
            END

            -- Pad so the numbers sort properly: RH-01 ... RH-20, or A-001 ... A-120.
            DECLARE @Width INT = CASE WHEN LEN(CAST(@ToNumber AS NVARCHAR(10))) < 2 THEN 2
                                      ELSE LEN(CAST(@ToNumber AS NVARCHAR(10))) END;
            DECLARE @New TABLE (UnitNumber NVARCHAR(20) PRIMARY KEY);
            DECLARE @n INT = @FromNumber;
            WHILE @n <= @ToNumber
            BEGIN
                INSERT INTO @New (UnitNumber)
                VALUES (ISNULL(@Prefix, '') + RIGHT(REPLICATE('0', @Width) + CAST(@n AS NVARCHAR(10)), @Width));
                SET @n = @n + 1;
            END

            DECLARE @Taken NVARCHAR(20) = (SELECT TOP 1 u.UnitNumber FROM dbo.Units u
                                           JOIN @New n ON n.UnitNumber = u.UnitNumber
                                           WHERE u.ProjectId = @ProjectId ORDER BY u.UnitNumber);
            IF @Taken IS NOT NULL
            BEGIN
                SELECT 0 AS Success, 'Unit ' + @Taken + ' already exists in this project. No units were added.' AS Message, NULL AS Id;
                RETURN;
            END

            INSERT INTO dbo.Units (ProjectId, UnitNumber, UnitType, Wing, FloorNumber, AreaSqFt)
            SELECT @ProjectId, UnitNumber, @UnitType, @Wing, @FloorNumber, @AreaSqFt FROM @New;
            DECLARE @Added INT = @@ROWCOUNT;

            SELECT 1 AS Success, CAST(@Added AS NVARCHAR(10)) + ' units added.' AS Message, NULL AS Id;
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
        SELECT 0 AS Success, ERROR_MESSAGE() AS Message, NULL AS Id;
    END CATCH
END
