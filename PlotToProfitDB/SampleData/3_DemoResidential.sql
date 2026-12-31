-- A second demo project for LOCAL testing only. Never run this on the server.
-- It shows what the row houses can't: blocks, floors that are not alike, costs of one building, and money.
--   * Shivam Heights: 1,000 sq yd of the same land (2_DemoProject.sql), so 600 sq yd is still left
--   * Block A: ground floor + 5, three floors built. Shops below, and a different mix of flats on every floor.
--     Some are booked or sold. It has costs of its own, such as its lift
--   * Block B: ground floor (parking) + 4, all 3BHK, only planned
--   * cement that arrived on site and still waits for its rate
--   * approvals in every state, one of them running out 20 days from today
--   * the builder's own money and a bank loan, for the cash report
--   * an accountant login: 7777777777 / Accountant@123
-- Run it once, after 2_DemoProject.sql. It checks its own numbers at the end.
SET NOCOUNT ON;

IF EXISTS (SELECT 1 FROM dbo.Projects WHERE ProjectName = 'Shivam Heights')
    THROW 50000, 'The demo flats are already loaded.', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.Lands WHERE LandName = 'Kalawad Road land')
    THROW 50000, 'Run 2_DemoProject.sql first.', 1;

BEGIN TRANSACTION;

DECLARE @B INT = (SELECT UserId FROM dbo.Users WHERE PhoneNumber = '9999999999');
DECLARE @L INT = (SELECT LandId FROM dbo.Lands WHERE BuilderId = @B AND LandName = 'Kalawad Road land');

-- The accountant works on all of the builder's projects, so there is no ProjectId
INSERT INTO dbo.Users (BuilderId, FullName, PhoneNumber, PasswordHash, Role)
VALUES (@B, 'Kavita Mehta', '7777777777', '$2a$11$g2ttuIi/LJVwQP585mgq8ePjPO3GV4ILV3S/ZCpQyj4z.VIWG2LdC', 'Accountant');

-- The project: 1,000 of the 4,000 sq yd, so 50,00,000 of the 2,00,00,000
INSERT INTO dbo.Projects (BuilderId, LandId, LandAreaUsedSqYd, ProjectName, ProjectType, Location, StartDate, Status)
VALUES (@B, @L, 1000, 'Shivam Heights', 'Commercial + Residential', 'Kalawad Road, Rajkot', '2026-08-10', 'Under Construction');
DECLARE @P INT = CAST(SCOPE_IDENTITY() AS INT);

-- Approvals, in every state
EXEC dbo.spChecklistAdd @ProjectId = @P;
UPDATE a
SET Status = v.Status, Authority = v.Authority, AppliedDate = v.AppliedDate, ApprovedDate = v.ApprovedDate,
    ApprovalNumber = v.ApprovalNumber, ValidTill = v.ValidTill, Notes = v.Notes
FROM dbo.Approvals a
JOIN (VALUES
    ('Development permission (plan approval)', 'Approved', 'Rajkot Municipal Corporation', '2026-06-01', '2026-07-18', 'RMC/DP/2026/1184', CAST('2029-07-17' AS DATE), NULL),
    ('RERA registration', 'Approved', 'GujRERA', '2026-07-20', '2026-08-29', 'DEMO/SH/0002', '2029-12-31', NULL),
    ('Environment clearance', 'Rejected', 'SEIAA Gujarat', '2026-07-22', NULL, NULL, NULL, 'Sent back: the rain water plan is missing. Apply again.'),
    -- Runs out soon, whenever the demo is loaded
    ('Fire NOC', 'Approved', 'Rajkot Fire and Emergency Services', '2026-07-25', '2026-08-20', 'FIRE/PROV/2026/77', DATEADD(DAY, 20, CAST(GETDATE() AS DATE)), 'Provisional. Renew it before it runs out.'),
    ('Electricity connection', 'Applied', 'PGVCL', '2026-12-10', NULL, NULL, NULL, NULL)
) v (ApprovalName, Status, Authority, AppliedDate, ApprovedDate, ApprovalNumber, ValidTill, Notes) ON v.ApprovalName = a.ApprovalName
WHERE a.ProjectId = @P;

-- The drawings: rows waiting for their files
INSERT INTO dbo.Documents (ProjectId, Title) VALUES (@P, 'Site plan'), (@P, 'Block A floor plans');

-- Block A: G+5 is 6 floors, 0 to 5
INSERT INTO dbo.Buildings (ProjectId, BuildingName, BuildingType, FloorCount, FloorsBuilt, Status)
VALUES (@P, 'Block A', 'Commercial + Residential', 6, 3, 'Under Construction');
DECLARE @A INT = CAST(SCOPE_IDENTITY() AS INT);

-- One line for each group of units that are alike: floor, first and last place on it, kind, size, price.
-- The number is made from the floor and the place: floor 2, place 3 = A-203.
WITH Places AS (SELECT * FROM (VALUES (1), (2), (3), (4)) v (Place))
INSERT INTO dbo.Units (ProjectId, BuildingId, UnitNumber, UnitType, Configuration, FloorNumber, AreaSqFt, AskingPrice)
SELECT @P, @A, 'A-' + CAST(g.FloorNumber AS NVARCHAR(3)) + '0' + CAST(p.Place AS NVARCHAR(1)),
       g.UnitType, g.Configuration, g.FloorNumber, g.AreaSqFt, g.AskingPrice
FROM (VALUES
    (0, 1, 4, 'Shop', NULL,    600, 3000000),
    (1, 1, 2, 'Flat', '1BHK',  650, 2200000),
    (1, 3, 4, 'Flat', '2BHK',  950, 3300000),
    (2, 1, 4, 'Flat', '2BHK',  800, 2800000),
    (3, 1, 2, 'Flat', '3BHK', 1600, 5600000),
    (4, 1, 2, 'Flat', '2BHK', 1000, 3500000),
    (4, 3, 4, 'Flat', '1BHK',  600, 2100000),
    (5, 1, 2, 'Flat', '3BHK', 1600, 5800000)
) g (FloorNumber, FirstPlace, LastPlace, UnitType, Configuration, AreaSqFt, AskingPrice)
JOIN Places p ON p.Place BETWEEN g.FirstPlace AND g.LastPlace
ORDER BY g.FloorNumber, p.Place;

-- Block B: G+4 is 5 floors. The ground floor is parking, so it has no units.
INSERT INTO dbo.Buildings (ProjectId, BuildingName, BuildingType, FloorCount, FloorsBuilt, Status)
VALUES (@P, 'Block B', 'Residential Block', 5, 0, 'Planned');
DECLARE @BB INT = CAST(SCOPE_IDENTITY() AS INT);
INSERT INTO dbo.Units (ProjectId, BuildingId, UnitNumber, UnitType, Configuration, FloorNumber, AreaSqFt, AskingPrice)
SELECT @P, @BB, 'B-' + CAST(f.FloorNumber AS NVARCHAR(3)) + '0' + CAST(p.Place AS NVARCHAR(1)), 'Flat', '3BHK', f.FloorNumber, 1400, 4900000
FROM (VALUES (1), (2), (3), (4)) f (FloorNumber)
CROSS JOIN (VALUES (1), (2)) p (Place)
ORDER BY f.FloorNumber, p.Place;

DECLARE @A001 INT = (SELECT UnitId FROM dbo.Units WHERE ProjectId = @P AND UnitNumber = 'A-001');
DECLARE @A101 INT = (SELECT UnitId FROM dbo.Units WHERE ProjectId = @P AND UnitNumber = 'A-101');
DECLARE @A201 INT = (SELECT UnitId FROM dbo.Units WHERE ProjectId = @P AND UnitNumber = 'A-201');
DECLARE @A302 INT = (SELECT UnitId FROM dbo.Units WHERE ProjectId = @P AND UnitNumber = 'A-302');

-- Purchases: for the whole project 5,84,000; for Block A 17,28,000; tiles for A-302 54,000.
-- The last one came on site without its bill, so it has no rate yet and counts as 0.
INSERT INTO dbo.MaterialPurchases (ProjectId, BuildingId, UnitId, MaterialId, PurchaseDate, Quantity, Rate, SupplierName, Notes)
SELECT @P, v.BuildingId, v.UnitId, m.MaterialId, v.PurchaseDate, v.Quantity, v.Rate, v.SupplierName, v.Notes
FROM (VALUES
    ('Cement', NULL, NULL,  '2026-08-18', 800, 385, 'Shree Cement Depot', 'Bill 1301'),
    ('Sand',   NULL, NULL,  '2026-08-19', 60, 4600, 'Bhadar River Sand', NULL),
    ('Steel',  @A,   NULL,  '2026-08-24', 18000, 66, 'Rajkot Steel Traders', 'Bill S-305'),
    ('Bricks', @A,   NULL,  '2026-10-05', 60000, 9, 'Om Brick Works', NULL),
    ('Tiles',  NULL, @A302, '2026-12-16', 120, 450, 'Kajaria Gallery', 'Chosen by the buyer'),
    ('Cement', @A,   NULL,  '2026-12-19', 300, NULL, 'Shree Cement Depot', 'Challan 771, bill to come')
) v (MaterialName, BuildingId, UnitId, PurchaseDate, Quantity, Rate, SupplierName, Notes)
JOIN dbo.Materials m ON m.MaterialName = v.MaterialName AND m.BuilderId = @B;

-- Expenses: for the whole project 4,51,250; for Block A 14,00,000
INSERT INTO dbo.Expenses (ProjectId, BuildingId, ExpenseDate, Category, Description, Amount, PaidTo) VALUES
    (@P, NULL, '2026-07-18', 'Approvals', 'Development permission fee', 350000, 'Rajkot Municipal Corporation'),
    (@P, NULL, '2026-07-20', 'Approvals', 'RERA registration fee', 60000, 'GujRERA'),
    (@P, NULL, '2026-08-12', 'Electricity & Water', 'Temporary light connection', 41250, 'PGVCL'),
    (@P, @A, '2026-11-30', 'Labour Contract', 'RCC frame of Block A, first three floors', 900000, 'Mahadev Construction'),
    (@P, @A, '2026-12-15', 'Other', 'Lift for Block A, booking amount', 500000, 'Saurashtra Elevators');

-- Two workers of this site, 14-19 Dec 2026, present every day: wages 8,700
INSERT INTO dbo.Workers (BuilderId, FullName, PhoneNumber, Skill, DailyWage) VALUES
    (@B, 'Vijay Zala', '9824000009', 'Mason', 900),
    (@B, 'Ashok Dodiya', NULL, 'Labourer', 550);
INSERT INTO dbo.Attendance (WorkerId, ProjectId, AttendanceDate, Status, DailyWage)
SELECT w.WorkerId, @P, d.D, 'Present', w.DailyWage
FROM (VALUES ('2026-12-14'), ('2026-12-15'), ('2026-12-16'), ('2026-12-17'), ('2026-12-18'), ('2026-12-19')) d (D)
CROSS JOIN dbo.Workers w
WHERE w.BuilderId = @B AND w.FullName IN ('Vijay Zala', 'Ashok Dodiya');
INSERT INTO dbo.WorkerPayments (WorkerId, PaymentDate, PaymentType, Amount, Notes)
SELECT WorkerId, '2026-12-19', 'Wage', 3000, 'Part of the week, cash' FROM dbo.Workers WHERE BuilderId = @B AND FullName = 'Vijay Zala';

-- Sales: two units sold (the sale deed is done) and two booked. Received: 77,50,000
INSERT INTO dbo.Sales (UnitId, BuyerName, BuyerPhone, BuyerAddress, SaleDate, SalePrice) VALUES
    (@A001, 'Nirav Textiles (Nirav Kotak)', '9876500001', 'Yagnik Road, Rajkot', '2026-10-12', 3000000),
    (@A101, 'Pooja Trivedi', '9876500002', 'Raiya Road, Rajkot', '2026-12-05', 2150000),
    (@A201, 'Imran Shaikh', '9876500003', 'Jamnagar', '2026-10-28', 2750000),
    (@A302, 'Dr. Hardik Vora', '9876500004', 'University Road, Rajkot', '2026-11-18', 5500000);
UPDATE dbo.Units SET Status = 'Sold' WHERE UnitId IN (@A001, @A201);
UPDATE dbo.Units SET Status = 'Booked' WHERE UnitId IN (@A101, @A302);
INSERT INTO dbo.SalePayments (SaleId, PaymentDate, Amount, PaymentMode, Notes)
SELECT s.SaleId, v.PaymentDate, v.Amount, v.PaymentMode, v.Notes
FROM (VALUES
    (@A001, '2026-10-12', 1000000, 'Cheque', 'Token, cheque 118204'),
    (@A001, '2026-11-10', 2000000, 'Bank', 'Full and final'),
    (@A101, '2026-12-05', 500000, 'UPI', 'Token'),
    (@A201, '2026-10-28', 750000, 'Cheque', 'Token, cheque 009771'),
    (@A201, '2026-12-02', 2000000, 'Loan', 'Home loan paid out by the bank'),
    (@A302, '2026-11-18', 1100000, 'Bank', 'Token'),
    (@A302, '2026-12-18', 400000, 'UPI', 'Second instalment')
) v (UnitId, PaymentDate, Amount, PaymentMode, Notes)
JOIN dbo.Sales s ON s.UnitId = v.UnitId;

-- Where the money came from: own money and a bank loan, for the whole business
INSERT INTO dbo.Funds (BuilderId, EntryDate, EntryType, PartyName, Amount, Notes) VALUES
    (@B, '2026-03-10', 'Own Money In', NULL, 15000000, 'To buy the land'),
    (@B, '2026-04-25', 'Loan Received', 'State Bank of India, Rajkot', 10000000, 'Construction loan'),
    (@B, '2026-08-05', 'Own Money In', NULL, 2500000, 'To start Shivam Heights'),
    (@B, '2026-10-31', 'Loan Repaid', 'State Bank of India, Rajkot', 1000000, 'First instalment'),
    (@B, '2026-10-31', 'Loan Interest', 'State Bank of India, Rajkot', 250000, 'April to October'),
    (@B, '2026-11-15', 'Own Money Out', NULL, 300000, 'Diwali, taken home');

-- Check the numbers before keeping anything. A-302 is 1,600 sq ft:
--   its own tiles                                                                          54,000
--   Block A: 17,28,000 + 14,00,000 = 31,28,000 over 18,400 sq ft                         2,72,000
--   project: 50,00,000 land + 5,84,000 + 4,51,250 + 8,700 wages = 60,43,950 over 29,600  3,26,700
--   together                                                                             6,52,700
DECLARE @Own DECIMAL(14,2), @Block DECIMAL(14,2), @Common DECIMAL(14,2), @Cost DECIMAL(14,2);
SELECT @Own = OwnCost, @Block = BuildingShare, @Common = CommonShare, @Cost = TotalCost
FROM dbo.fnUnitCosts(@P) WHERE UnitId = @A302;

IF @Own <> 54000 OR @Block <> 272000 OR @Common <> 326700 OR @Cost <> 652700
BEGIN
    ROLLBACK TRANSACTION;
    DECLARE @Msg NVARCHAR(200) = CONCAT('Demo numbers are wrong: A-302 cost ', @Cost, ' = ', @Own, ' + ', @Block, ' + ', @Common, '. Nothing was saved.');
    THROW 50001, @Msg, 1;
END

COMMIT TRANSACTION;
PRINT 'Demo flats loaded: A-302 cost 6,52,700. 600 sq yd of the land is still left.';
