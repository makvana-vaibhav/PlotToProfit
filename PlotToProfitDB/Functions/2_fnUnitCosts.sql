-- What each unit of a project cost. This is the only place the cost formula is written;
-- the unit, report and dashboard procedures all read it from here.
--
-- Unit cost = the unit's own costs                (tagged with its UnitId)
--           + its share of its building's costs   (tagged with the BuildingId, e.g. the lift of Block A)
--           + its share of the project's costs    (tagged with neither, the land, and ALL wages)
--   Share of the building: the unit's AreaSqFt / the total AreaSqFt of the building's units.
--   Share of the project:  the unit's AreaSqFt / the total AreaSqFt of the project's units.
--
-- The cost is split into four groups, each with those three parts:
--   Land      = 'Land Charges' expenses, and the project's land cost (dbo.fnProjectLandCost)
--   Materials = purchases (one without a rate yet has no amount, and counts as 0)
--   Labour    = wages: only the project part, because attendance is not tagged to a building or unit
--   Other     = all other expenses
-- Worker payments are not a cost; they only settle the worker's balance.
--
-- Each share is worked out as (amount x area) / total area, not amount x (area / total area),
-- so a weight like 1/3 does not lose paise to rounding before it is multiplied.
CREATE OR ALTER FUNCTION dbo.fnUnitCosts
(
    @ProjectId INT
)
RETURNS TABLE
AS
RETURN
    SELECT g.UnitId,
           g.LandCost,
           g.MaterialCost,
           g.LabourCost,
           g.OtherCost,
           g.LandCost + g.MaterialCost + g.LabourCost + g.OtherCost AS TotalCost,
           -- The same total in another way: own + share of the building + share of the project
           g.OwnCost,
           g.BuildingShare,
           g.LandCost + g.MaterialCost + g.LabourCost + g.OtherCost - g.OwnCost - g.BuildingShare AS CommonShare
    FROM (
        SELECT u.UnitId,
               CAST(ROUND(o.LandCharges + b.LandCharges * u.AreaSqFt / t.BuildingArea
                          + (c.LandCost + c.LandCharges) * u.AreaSqFt / t.ProjectArea, 2) AS DECIMAL(14,2)) AS LandCost,
               CAST(ROUND(o.Materials + b.Materials * u.AreaSqFt / t.BuildingArea
                          + c.Materials * u.AreaSqFt / t.ProjectArea, 2) AS DECIMAL(14,2)) AS MaterialCost,
               CAST(ROUND(c.Wages * u.AreaSqFt / t.ProjectArea, 2) AS DECIMAL(14,2)) AS LabourCost,
               CAST(ROUND(o.Other + b.Other * u.AreaSqFt / t.BuildingArea
                          + c.Other * u.AreaSqFt / t.ProjectArea, 2) AS DECIMAL(14,2)) AS OtherCost,
               CAST(o.LandCharges + o.Materials + o.Other AS DECIMAL(14,2)) AS OwnCost,
               CAST(ROUND((b.LandCharges + b.Materials + b.Other) * u.AreaSqFt / t.BuildingArea, 2) AS DECIMAL(14,2)) AS BuildingShare
        FROM dbo.Units u
        -- Step 1: the total sizes to share by: of all units in the project, and of the units in this building
        CROSS APPLY (
            SELECT CAST((SELECT SUM(x.AreaSqFt) FROM dbo.Units x WHERE x.ProjectId = @ProjectId) AS DECIMAL(14,2)) AS ProjectArea,
                   CAST((SELECT SUM(x.AreaSqFt) FROM dbo.Units x WHERE x.BuildingId = u.BuildingId) AS DECIMAL(14,2)) AS BuildingArea
        ) t
        -- Step 2: the project's costs (tagged to no building and no unit)
        CROSS APPLY (
            SELECT (SELECT LandCost FROM dbo.fnProjectLandCost(@ProjectId)) AS LandCost,
                   CAST(ISNULL((SELECT SUM(e.Amount) FROM dbo.Expenses e
                                WHERE e.ProjectId = @ProjectId AND e.UnitId IS NULL AND e.BuildingId IS NULL
                                  AND e.Category = 'Land Charges'), 0) AS DECIMAL(18,2)) AS LandCharges,
                   CAST(ISNULL((SELECT SUM(mp.Amount) FROM dbo.MaterialPurchases mp
                                WHERE mp.ProjectId = @ProjectId AND mp.UnitId IS NULL AND mp.BuildingId IS NULL), 0) AS DECIMAL(18,2)) AS Materials,
                   CAST(ISNULL((SELECT SUM(e.Amount) FROM dbo.Expenses e
                                WHERE e.ProjectId = @ProjectId AND e.UnitId IS NULL AND e.BuildingId IS NULL
                                  AND e.Category <> 'Land Charges'), 0) AS DECIMAL(18,2)) AS Other,
                   CAST(ISNULL((SELECT SUM(a.WageEarned) FROM dbo.Attendance a
                                WHERE a.ProjectId = @ProjectId), 0) AS DECIMAL(18,2)) AS Wages
        ) c
        -- Step 3: the costs of the unit's building (tagged with its BuildingId)
        CROSS APPLY (
            SELECT CAST(ISNULL((SELECT SUM(e.Amount) FROM dbo.Expenses e
                                WHERE e.BuildingId = u.BuildingId AND e.Category = 'Land Charges'), 0) AS DECIMAL(18,2)) AS LandCharges,
                   CAST(ISNULL((SELECT SUM(mp.Amount) FROM dbo.MaterialPurchases mp
                                WHERE mp.BuildingId = u.BuildingId), 0) AS DECIMAL(18,2)) AS Materials,
                   CAST(ISNULL((SELECT SUM(e.Amount) FROM dbo.Expenses e
                                WHERE e.BuildingId = u.BuildingId AND e.Category <> 'Land Charges'), 0) AS DECIMAL(18,2)) AS Other
        ) b
        -- Step 4: the unit's own costs (tagged with its UnitId)
        CROSS APPLY (
            SELECT CAST(ISNULL((SELECT SUM(e.Amount) FROM dbo.Expenses e
                                WHERE e.UnitId = u.UnitId AND e.Category = 'Land Charges'), 0) AS DECIMAL(18,2)) AS LandCharges,
                   CAST(ISNULL((SELECT SUM(mp.Amount) FROM dbo.MaterialPurchases mp
                                WHERE mp.UnitId = u.UnitId), 0) AS DECIMAL(18,2)) AS Materials,
                   CAST(ISNULL((SELECT SUM(e.Amount) FROM dbo.Expenses e
                                WHERE e.UnitId = u.UnitId AND e.Category <> 'Land Charges'), 0) AS DECIMAL(18,2)) AS Other
        ) o
        WHERE u.ProjectId = @ProjectId
    ) g;
