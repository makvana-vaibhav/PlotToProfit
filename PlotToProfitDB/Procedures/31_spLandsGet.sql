-- Lands with how much of each is used by projects, how much is left, and how many papers are checked.
CREATE OR ALTER PROCEDURE dbo.spLandsGet
    @BuilderId INT,
    @LandId INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SELECT l.LandId, l.LandName, l.SellerName, l.SellerPhone, l.Location, l.SurveyNumber, l.AreaSqYd,
           l.Price, l.OtherCharges, l.PurchaseDate, l.Notes, l.CreatedAt,
           l.Price + l.OtherCharges AS TotalCost,
           ISNULL(p.UsedSqYd, 0) AS UsedSqYd,
           l.AreaSqYd - ISNULL(p.UsedSqYd, 0) AS LeftSqYd,
           ISNULL(p.ProjectCount, 0) AS ProjectCount,
           ISNULL(d.PapersTotal, 0) AS PapersTotal,
           ISNULL(d.PapersVerified, 0) AS PapersVerified
    FROM dbo.Lands l
    LEFT JOIN (SELECT LandId, COUNT(*) AS ProjectCount, SUM(LandAreaUsedSqYd) AS UsedSqYd
               FROM dbo.Projects GROUP BY LandId) p ON p.LandId = l.LandId
    LEFT JOIN (SELECT LandId, COUNT(*) AS PapersTotal, SUM(CASE WHEN IsVerified = 1 THEN 1 ELSE 0 END) AS PapersVerified
               FROM dbo.Documents WHERE LandId IS NOT NULL GROUP BY LandId) d ON d.LandId = l.LandId
    WHERE l.BuilderId = @BuilderId
      AND (@LandId IS NULL OR l.LandId = @LandId)
    ORDER BY l.LandName;
END
