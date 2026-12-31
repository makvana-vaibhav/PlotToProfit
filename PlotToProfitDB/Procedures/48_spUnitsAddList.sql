-- Adds the units listed in @UnitsJson to one building, each with its own number, kind, floor, size and price:
--   [{"UnitNumber":"A-101","UnitType":"Flat","Configuration":"2BHK","FloorNumber":1,"AreaSqFt":1050,"AskingPrice":3500000}, ...]
-- @Problem comes back NULL when they were added; otherwise it says what is wrong, and nothing was added.
-- Called by spUnitsManage ('MANY') and spBuildingsManage (a building with its units), never by the API
-- itself. The caller opens the transaction, so a building and its units are saved together or not at all.
CREATE OR ALTER PROCEDURE dbo.spUnitsAddList
    @BuildingId INT,
    @UnitsJson NVARCHAR(MAX),
    @Added INT OUTPUT,
    @Problem NVARCHAR(200) OUTPUT
AS
BEGIN
    SET NOCOUNT ON;
    SET @Problem = NULL;
    SET @Added = 0;

    -- Locked until the caller is done, so the building can't be made lower while flats are added on top.
    DECLARE @ProjectId INT = (SELECT ProjectId FROM dbo.Buildings WITH (UPDLOCK, HOLDLOCK) WHERE BuildingId = @BuildingId);

    DECLARE @List TABLE (UnitNumber NVARCHAR(20), UnitType NVARCHAR(10), Configuration NVARCHAR(30), FloorNumber INT,
                         AreaSqFt DECIMAL(10,2), AskingPrice DECIMAL(12,2));
    INSERT INTO @List
    SELECT LTRIM(RTRIM(UnitNumber)), UnitType, NULLIF(LTRIM(RTRIM(Configuration)), ''), FloorNumber, AreaSqFt, AskingPrice
    FROM OPENJSON(ISNULL(@UnitsJson, '[]')) WITH (
        UnitNumber NVARCHAR(20) '$.UnitNumber', UnitType NVARCHAR(10) '$.UnitType', Configuration NVARCHAR(30) '$.Configuration',
        FloorNumber INT '$.FloorNumber', AreaSqFt DECIMAL(10,2) '$.AreaSqFt', AskingPrice DECIMAL(12,2) '$.AskingPrice');

    DECLARE @Count INT = (SELECT COUNT(*) FROM @List);
    IF @Count = 0 OR @Count > 500
        SET @Problem = 'Add between 1 and 500 units at a time.';

    IF @Problem IS NULL
        SELECT TOP 1 @Problem = 'Unit ' + UnitNumber + ' is in the list twice.'
        FROM @List GROUP BY UnitNumber HAVING COUNT(*) > 1 ORDER BY UnitNumber;

    IF @Problem IS NULL
        SELECT TOP 1 @Problem = 'Unit ' + u.UnitNumber + ' already exists in this project.'
        FROM dbo.Units u JOIN @List l ON l.UnitNumber = u.UnitNumber
        WHERE u.ProjectId = @ProjectId ORDER BY u.UnitNumber;

    IF @Problem IS NULL
        SELECT TOP 1 @Problem = 'Unit ' + UnitNumber + ': ' + dbo.fnFloorProblem(@BuildingId, FloorNumber)
        FROM @List WHERE dbo.fnFloorProblem(@BuildingId, FloorNumber) IS NOT NULL ORDER BY UnitNumber;

    IF @Problem IS NOT NULL RETURN;

    -- One INSERT: if any row breaks a rule of the table, none are added.
    INSERT INTO dbo.Units (ProjectId, BuildingId, UnitNumber, UnitType, Configuration, FloorNumber, AreaSqFt, AskingPrice)
    SELECT @ProjectId, @BuildingId, UnitNumber, UnitType, Configuration, FloorNumber, AreaSqFt, AskingPrice FROM @List;
    SET @Added = @Count;
END
