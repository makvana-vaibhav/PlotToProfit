-- Can a unit of this building be on this floor? Returns NULL when it can; otherwise a sentence saying what
-- is wrong. This is the only place the floor rule is written, for one unit, many units or a whole building.
--   Blocks:     the floor is needed, from 0 (ground) to FloorCount - 1.
--   Row Houses: a house stands on the ground by itself, so the floor stays empty.
CREATE OR ALTER FUNCTION dbo.fnFloorProblem
(
    @BuildingId INT,
    @FloorNumber INT
)
RETURNS NVARCHAR(200)
AS
BEGIN
    DECLARE @Name NVARCHAR(50), @Type NVARCHAR(30), @FloorCount INT;
    SELECT @Name = BuildingName, @Type = BuildingType, @FloorCount = FloorCount
    FROM dbo.Buildings WHERE BuildingId = @BuildingId;

    RETURN CASE
        WHEN @Type = 'Row Houses' AND @FloorNumber IS NOT NULL THEN 'Row houses have no floor number. Leave the floor empty.'
        WHEN @Type = 'Row Houses' THEN NULL
        WHEN @FloorNumber IS NULL THEN 'Enter the floor (0 is the ground floor).'
        WHEN @FloorNumber < 0 OR @FloorNumber >= @FloorCount
            THEN @Name + CASE WHEN @FloorCount = 1 THEN ' has only the ground floor (0).'
                              ELSE ' has floors 0 to ' + CAST(@FloorCount - 1 AS NVARCHAR(10)) + '.' END
    END;
END
