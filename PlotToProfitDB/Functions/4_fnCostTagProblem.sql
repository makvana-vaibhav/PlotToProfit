-- A purchase or expense can be for one building or one unit. Checks that they belong to its project,
-- otherwise the cost would be counted in the wrong place. Returns NULL when all is well; otherwise a
-- sentence saying what is wrong. Used by dbo.spMaterialPurchasesManage and dbo.spExpensesManage.
CREATE OR ALTER FUNCTION dbo.fnCostTagProblem
(
    @ProjectId INT,
    @BuildingId INT,
    @UnitId INT
)
RETURNS NVARCHAR(200)
AS
BEGIN
    IF @UnitId IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.Units WHERE UnitId = @UnitId AND ProjectId = @ProjectId)
        RETURN 'That unit is not in this project.';
    IF @BuildingId IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.Buildings WHERE BuildingId = @BuildingId AND ProjectId = @ProjectId)
        RETURN 'That building is not in this project.';
    -- A form can send the unit together with the building it is in, but not with another building.
    IF @UnitId IS NOT NULL AND @BuildingId IS NOT NULL
       AND NOT EXISTS (SELECT 1 FROM dbo.Units WHERE UnitId = @UnitId AND BuildingId = @BuildingId)
        RETURN 'That unit is not in this building.';
    RETURN NULL;
END
