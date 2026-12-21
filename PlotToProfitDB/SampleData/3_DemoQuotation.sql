-- Demo quotation for LOCAL testing only. Never run this on the server.
-- Shivam Heights: an apartment block planned before construction, approved and ready to be
-- made into a project. Its numbers are round, so the summary can be checked by hand:
--   Land 50,00,000
--   Construction 1,52,00,000 = material 52,00,000 + labour 60,00,000 + contractor 40,00,000
--   Other 8,00,000;  contingency 5% of 1,60,00,000 = 8,00,000
--   Total investment 2,18,00,000
--   Units: A-01 ... A-09 flats of 1,000 sq ft at 30,00,000 and S-01, S-02 shops of 500 sq ft at
--          25,00,000: 10,000 sq ft, expected revenue 3,20,00,000
--   Expected profit 1,02,00,000; each flat costs 21,80,000 (profit 8,20,000), each shop 10,90,000
-- Run it once, after 2_DemoProject.sql. It checks its own numbers at the end.
SET NOCOUNT ON;

IF EXISTS (SELECT 1 FROM dbo.Quotations WHERE QuotationName = 'Shivam Heights')
    THROW 50000, 'The demo quotation is already loaded.', 1;

BEGIN TRANSACTION;

-- It belongs to the first builder (9999999999)
DECLARE @B INT = (SELECT UserId FROM dbo.Users WHERE PhoneNumber = '9999999999');

INSERT INTO dbo.Quotations (BuilderId, QuotationName, ProjectType, Location, LandAreaSqYd, LandPrice, ContingencyPercent, Notes, Status)
VALUES (@B, 'Shivam Heights', 'Apartments', '150 Ft Ring Road, Rajkot', 2000, 5000000, 5,
        'Ground floor shops, nine flats above. Rates as of December 2026.', 'Approved');
DECLARE @Q INT = CAST(SCOPE_IDENTITY() AS INT);

INSERT INTO dbo.QuotationUnits (QuotationId, UnitType, Prefix, FromNumber, UnitCount, AreaSqFt, SalePrice)
VALUES (@Q, 'Flat', 'A-', 1, 9, 1000, 3000000),
       (@Q, 'Shop', 'S-', 1, 2, 500, 2500000);

INSERT INTO dbo.QuotationItems (QuotationId, Category, Description, Quantity, MeasureUnit, Rate)
VALUES (@Q, 'Material', 'Cement', 4000, 'Bag', 400),
       (@Q, 'Material', 'Steel (TMT bars)', 60, 'Ton', 60000),
       (@Q, 'Labour', 'Masons and helpers', 8000, 'Man-day', 750),
       (@Q, 'Contractor', 'RCC frame contract', 1, 'Job', 4000000),
       (@Q, 'Other', 'Approvals, legal and electricity connection', 1, NULL, 800000);

DECLARE @Total DECIMAL(14,2), @Profit DECIMAL(14,2);
SELECT @Total = TotalInvestment, @Profit = ExpectedProfit FROM dbo.fnQuotationTotals(@Q);
IF @Total <> 21800000 OR @Profit <> 10200000
BEGIN
    ROLLBACK TRANSACTION;
    DECLARE @Msg NVARCHAR(200) = CONCAT('Demo quotation numbers are wrong: investment ', @Total, ', profit ', @Profit, '. Nothing was saved.');
    THROW 50001, @Msg, 1;
END

COMMIT TRANSACTION;
PRINT 'Demo quotation loaded: investment 2,18,00,000; expected profit 1,02,00,000.';
