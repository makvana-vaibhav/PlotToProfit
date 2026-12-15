-- Every unit a quotation plans, one row per unit, with its number:
-- Prefix + the number padded to at least two digits (or to the width of the group's last number),
-- the same as spUnitsManage 'BULK' gives, e.g. 'A-' from 1, 9 units -> A-01 ... A-09.
-- Used to check that no number is in two groups, and to make the units when a quotation
-- is converted into a project.
CREATE OR ALTER FUNCTION dbo.fnQuotationUnitNumbers
(
    @QuotationId INT
)
RETURNS TABLE
AS
RETURN
    WITH Numbers AS (
        -- 0 ... 499 (a group has at most 500 units)
        SELECT TOP (500) ROW_NUMBER() OVER (ORDER BY (SELECT NULL)) - 1 AS i
        FROM sys.all_objects a CROSS JOIN sys.all_objects b
    )
    SELECT q.QuotationUnitId, q.UnitType, q.AreaSqFt, q.SalePrice,
           ISNULL(q.Prefix, '') + RIGHT(REPLICATE('0', w.Width) + CAST(q.FromNumber + n.i AS NVARCHAR(10)), w.Width) AS UnitNumber
    FROM dbo.QuotationUnits q
    CROSS APPLY (SELECT CASE WHEN LEN(CAST(q.FromNumber + q.UnitCount - 1 AS NVARCHAR(10))) < 2 THEN 2
                             ELSE LEN(CAST(q.FromNumber + q.UnitCount - 1 AS NVARCHAR(10))) END AS Width) w
    JOIN Numbers n ON n.i < q.UnitCount
    WHERE q.QuotationId = @QuotationId;
