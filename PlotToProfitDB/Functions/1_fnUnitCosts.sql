-- What each unit of a project cost. This is the only place the cost formula is written;
-- the unit, report and dashboard procedures all read it from here.
--
-- Unit cost = the unit's own costs + its share of the project's common costs.
--   Common costs: the land price, purchases and expenses with no unit, and ALL wages
--   (attendance is not tagged to a unit).
--   Share (weight): the unit's AreaSqFt / the total AreaSqFt of all units in the project.
--
-- The cost is split into four groups:
--   Land      = own 'Land Charges' expenses + (LandPrice + common 'Land Charges') x weight
--   Materials = own purchases + common purchases x weight
--   Labour    = all wages of the project x weight
--   Other     = own other expenses + common other expenses x weight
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
           g.OwnCost,
           g.LandCost + g.MaterialCost + g.LabourCost + g.OtherCost - g.OwnCost AS CommonShare
    FROM (
        SELECT u.UnitId,
               CAST(ROUND(o.LandCharges + (c.LandPrice + c.LandCharges) * u.AreaSqFt / t.TotalArea, 2) AS DECIMAL(14,2)) AS LandCost,
               CAST(ROUND(o.Materials + c.Materials * u.AreaSqFt / t.TotalArea, 2) AS DECIMAL(14,2)) AS MaterialCost,
               CAST(ROUND(c.Wages * u.AreaSqFt / t.TotalArea, 2) AS DECIMAL(14,2)) AS LabourCost,
               CAST(ROUND(o.Other + c.Other * u.AreaSqFt / t.TotalArea, 2) AS DECIMAL(14,2)) AS OtherCost,
               CAST(o.LandCharges + o.Materials + o.Other AS DECIMAL(14,2)) AS OwnCost
        FROM dbo.Units u
        -- Step 1: the total size of all units, to share the common costs by
        CROSS APPLY (
            SELECT CAST(SUM(x.AreaSqFt) AS DECIMAL(14,2)) AS TotalArea
            FROM dbo.Units x
            WHERE x.ProjectId = @ProjectId
        ) t
        -- Step 2: the project's common costs (nothing tagged to a unit)
        CROSS APPLY (
            SELECT CAST(p.LandPrice AS DECIMAL(18,2)) AS LandPrice,
                   CAST(ISNULL((SELECT SUM(e.Amount) FROM dbo.Expenses e
                                WHERE e.ProjectId = @ProjectId AND e.UnitId IS NULL
                                  AND e.Category = 'Land Charges'), 0) AS DECIMAL(18,2)) AS LandCharges,
                   CAST(ISNULL((SELECT SUM(mp.Amount) FROM dbo.MaterialPurchases mp
                                WHERE mp.ProjectId = @ProjectId AND mp.UnitId IS NULL), 0) AS DECIMAL(18,2)) AS Materials,
                   CAST(ISNULL((SELECT SUM(e.Amount) FROM dbo.Expenses e
                                WHERE e.ProjectId = @ProjectId AND e.UnitId IS NULL
                                  AND e.Category <> 'Land Charges'), 0) AS DECIMAL(18,2)) AS Other,
                   CAST(ISNULL((SELECT SUM(a.WageEarned) FROM dbo.Attendance a
                                WHERE a.ProjectId = @ProjectId), 0) AS DECIMAL(18,2)) AS Wages
            FROM dbo.Projects p
            WHERE p.ProjectId = @ProjectId
        ) c
        -- Step 3: the unit's own costs (tagged with its UnitId)
        CROSS APPLY (
            SELECT ISNULL((SELECT SUM(e.Amount) FROM dbo.Expenses e
                           WHERE e.UnitId = u.UnitId AND e.Category = 'Land Charges'), 0) AS LandCharges,
                   ISNULL((SELECT SUM(mp.Amount) FROM dbo.MaterialPurchases mp
                           WHERE mp.UnitId = u.UnitId), 0) AS Materials,
                   ISNULL((SELECT SUM(e.Amount) FROM dbo.Expenses e
                           WHERE e.UnitId = u.UnitId AND e.Category <> 'Land Charges'), 0) AS Other
        ) o
        WHERE u.ProjectId = @ProjectId
    ) g;
