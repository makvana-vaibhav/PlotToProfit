-- What the land under one project cost: the project's share of its land. This is the only place the
-- land share is written; the unit costs, the project list, the dashboard and the reports read it from here.
--
--   Land cost of the project = (land price + other charges) x area used / area of the whole land
--
-- Multiplied first and divided last, so a share like 1/3 does not lose paise on the way.
CREATE OR ALTER FUNCTION dbo.fnProjectLandCost
(
    @ProjectId INT
)
RETURNS TABLE
AS
RETURN
    SELECT CAST(ROUND((l.Price + l.OtherCharges) * p.LandAreaUsedSqYd / l.AreaSqYd, 2) AS DECIMAL(14,2)) AS LandCost
    FROM dbo.Projects p
    JOIN dbo.Lands l ON l.LandId = p.LandId
    WHERE p.ProjectId = @ProjectId;
