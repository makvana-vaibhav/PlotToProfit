-- Demo project for LOCAL testing only. Never run this on the server.
-- It is the example from the database dictionary, so every screen has something to show:
--   * the Kalawad Road land: 4,000 sq yd for 2,00,00,000 with its other charges. This project uses
--     2,400 sq yd, so its share is 1,20,00,000. 3_DemoResidential.sql uses some of the rest.
--   * Shivam Row Houses: 20 row houses of 1,000 sq ft each
--   * common costs of exactly 2,00,00,000 (land share, land charges, materials, wages, other work),
--     so each house's share is 10,00,000
--   * RH-07 has 1,50,000 of its own costs (tiles, bathroom fittings, POP) and is sold for
--     16,00,000: cost 11,50,000, profit 4,50,000 (the same case the API tests check)
--   * eight workers, attendance for 1-12 Dec 2026, a few advances and wage payments
--   * a supervisor login for the project: 8888888888 / Supervisor@123
-- Run it once, after 1_InsertMasterData.sql. It checks its own numbers at the end.
SET NOCOUNT ON;

IF EXISTS (SELECT 1 FROM dbo.Projects WHERE ProjectName = 'Shivam Row Houses')
    THROW 50000, 'The demo project is already loaded.', 1;

BEGIN TRANSACTION;

-- It belongs to the first builder (9999999999)
DECLARE @B INT = (SELECT UserId FROM dbo.Users WHERE PhoneNumber = '9999999999');

-- The land, with its checklist of papers and its NA permission
INSERT INTO dbo.Lands (BuilderId, LandName, SellerName, SellerPhone, Location, SurveyNumber, AreaSqYd, Price, OtherCharges, PurchaseDate, Notes)
VALUES (@B, 'Kalawad Road land', 'Ramnikbhai Patel', '9825012345', 'Kalawad Road, Rajkot', '118/2', 4000, 19200000, 800000,
        '2026-03-15', 'Other charges: stamp duty and registration 6,80,000, brokerage 1,20,000.');
DECLARE @L INT = CAST(SCOPE_IDENTITY() AS INT);
EXEC dbo.spChecklistAdd @LandId = @L;
UPDATE dbo.Documents SET IsVerified = 1
WHERE LandId = @L AND Title IN ('Sale deed', '7/12 and 8A extract', 'Title clearance report', 'NA order');
UPDATE dbo.Approvals
SET Status = 'Approved', Authority = 'Collector Office, Rajkot', AppliedDate = '2026-01-12', ApprovedDate = '2026-02-26', ApprovalNumber = 'NA/118-2/2026'
WHERE LandId = @L AND ApprovalName = 'NA permission';

-- The project: 2,400 of the 4,000 sq yd, so 1,20,00,000 of the 2,00,00,000
INSERT INTO dbo.Projects (BuilderId, LandId, LandAreaUsedSqYd, ProjectName, ProjectType, Location, StartDate, Status)
VALUES (@B, @L, 2400, 'Shivam Row Houses', 'Row Houses', 'Kalawad Road, Rajkot', '2026-05-01', 'Under Construction');
DECLARE @P INT = CAST(SCOPE_IDENTITY() AS INT);
EXEC dbo.spChecklistAdd @ProjectId = @P;
UPDATE dbo.Approvals
SET Status = 'Approved', Authority = 'Rajkot Municipal Corporation', AppliedDate = '2026-03-20', ApprovedDate = '2026-04-20',
    ApprovalNumber = 'RMC/DP/2026/0412', ValidTill = '2029-04-19'
WHERE ProjectId = @P AND ApprovalName = 'Development permission (plan approval)';
UPDATE dbo.Approvals
SET Status = 'Approved', Authority = 'GujRERA', AppliedDate = '2026-04-22', ApprovedDate = '2026-05-28', ApprovalNumber = 'DEMO/RH/0001', ValidTill = '2028-12-31'
WHERE ProjectId = @P AND ApprovalName = 'RERA registration';
UPDATE dbo.Approvals SET Status = 'Applied', Authority = 'PGVCL', AppliedDate = '2026-12-01'
WHERE ProjectId = @P AND ApprovalName = 'Electricity connection';

-- The houses stand in one line. FloorCount is the storeys of each house: ground + 1.
INSERT INTO dbo.Buildings (ProjectId, BuildingName, BuildingType, FloorCount, FloorsBuilt, Status)
VALUES (@P, 'Row Houses', 'Row Houses', 2, 1, 'Under Construction');
DECLARE @H INT = CAST(SCOPE_IDENTITY() AS INT);

-- RH-01 ... RH-20, 1,000 sq ft each
DECLARE @n INT = 1;
WHILE @n <= 20
BEGIN
    INSERT INTO dbo.Units (ProjectId, BuildingId, UnitNumber, UnitType, Configuration, AreaSqFt, AskingPrice)
    VALUES (@P, @H, 'RH-' + RIGHT('0' + CAST(@n AS NVARCHAR(2)), 2), 'Row House', '2BHK', 1000, 1650000);
    SET @n = @n + 1;
END
DECLARE @RH01 INT = (SELECT UnitId FROM dbo.Units WHERE ProjectId = @P AND UnitNumber = 'RH-01');
DECLARE @RH02 INT = (SELECT UnitId FROM dbo.Units WHERE ProjectId = @P AND UnitNumber = 'RH-02');
DECLARE @RH07 INT = (SELECT UnitId FROM dbo.Units WHERE ProjectId = @P AND UnitNumber = 'RH-07');

-- The supervisor of this project
INSERT INTO dbo.Users (BuilderId, FullName, PhoneNumber, PasswordHash, Role, ProjectId)
VALUES (@B, 'Hitesh Joshi', '8888888888', '$2a$11$J1Vd8BZXXYdZE8JOvGs4eezqWn0sfqHahl.csZHHGgfihD6SdmLaW', 'Supervisor', @P);

-- Common purchases (no unit): 57,82,000
INSERT INTO dbo.MaterialPurchases (ProjectId, UnitId, MaterialId, PurchaseDate, Quantity, Rate, SupplierName, Notes)
SELECT @P, NULL, m.MaterialId, v.PurchaseDate, v.Quantity, v.Rate, v.SupplierName, v.Notes
FROM (VALUES
    ('Cement', '2026-05-10', 1200, 380, 'Shree Cement Depot', 'Bill 1182'),
    ('Steel',  '2026-05-12', 40000, 65, 'Rajkot Steel Traders', 'Bill S-221'),
    ('Bricks', '2026-06-02', 150000, 9, 'Om Brick Works', NULL),
    ('Sand',   '2026-06-03', 120, 4500, 'Bhadar River Sand', NULL),
    ('Kapchi', '2026-06-03', 100, 3800, 'Bhadar River Sand', NULL),
    ('Cement', '2026-12-02', 1200, 380, 'Shree Cement Depot', 'Bill 1420')
) v (MaterialName, PurchaseDate, Quantity, Rate, SupplierName, Notes)
JOIN dbo.Materials m ON m.MaterialName = v.MaterialName AND m.BuilderId = @B;

-- Purchases for single units
-- RH-07: tiles 150 x 400 = 60,000 and bathroom fittings 30 x 1,500 = 45,000; RH-01: tiles 60,000
INSERT INTO dbo.MaterialPurchases (ProjectId, UnitId, MaterialId, PurchaseDate, Quantity, Rate, SupplierName)
SELECT @P, v.UnitId, m.MaterialId, v.PurchaseDate, v.Quantity, v.Rate, v.SupplierName
FROM (VALUES
    (@RH07, 'Tiles', '2026-12-03', 150, 400, 'Kajaria Gallery'),
    (@RH07, 'Bathroom Fittings', '2026-12-03', 30, 1500, 'Jaquar Point'),
    (@RH01, 'Tiles', '2026-12-04', 150, 400, 'Kajaria Gallery')
) v (UnitId, MaterialName, PurchaseDate, Quantity, Rate, SupplierName)
JOIN dbo.Materials m ON m.MaterialName = v.MaterialName AND m.BuilderId = @B;

-- Common expenses: land charges 8,40,000; other 13,30,625 (approvals, light and water,
-- transport and the RCC contract)
INSERT INTO dbo.Expenses (ProjectId, UnitId, ExpenseDate, Category, Description, Amount, PaidTo) VALUES
    (@P, NULL, '2026-04-02', 'Land Charges', 'Levelling and filling the land', 720000, 'Khodiyar Earth Movers'),
    (@P, NULL, '2026-04-10', 'Land Charges', 'Plot marking and boundary wall', 120000, 'Mahadev Construction'),
    (@P, NULL, '2026-04-20', 'Approvals', 'Building plan approval', 250000, 'Rajkot Municipal Corporation'),
    (@P, NULL, '2026-05-02', 'Electricity & Water', 'Temporary light and water connection', 45000, 'PGVCL'),
    (@P, NULL, '2026-06-10', 'Transport', 'Material transport, 14 trips', 35625, 'Jay Ambe Transport'),
    (@P, NULL, '2026-09-30', 'Labour Contract', 'RCC frame for all 20 houses', 1000000, 'Mahadev Construction');

-- Expenses for single units: POP work for RH-07 (45,000) and RH-02
INSERT INTO dbo.Expenses (ProjectId, UnitId, ExpenseDate, Category, Description, Amount, PaidTo) VALUES
    (@P, @RH07, '2026-12-05', 'Finishing Work', 'POP work for RH-07', 45000, 'Ramesh POP Works'),
    (@P, @RH02, '2026-12-07', 'Finishing Work', 'POP work for RH-02', 45000, 'Ramesh POP Works');

-- Workers
INSERT INTO dbo.Workers (BuilderId, FullName, PhoneNumber, Skill, DailyWage) VALUES
    (@B, 'Mahesh Solanki', '9824000001', 'Mason', 900),
    (@B, 'Dinesh Parmar', '9824000002', 'Mason', 900),
    (@B, 'Ravi Vaghela', '9824000003', 'Labourer', 550),
    (@B, 'Suresh Makwana', NULL, 'Labourer', 550),
    (@B, 'Kiran Rathod', NULL, 'Labourer', 550),
    (@B, 'Jagdish Chauhan', '9824000006', 'Carpenter', 800),
    (@B, 'Bharat Gohil', '9824000007', 'Electrician', 850),
    (@B, 'Nilesh Dabhi', '9824000008', 'Tile Fitter', 750);

-- Attendance, 1-12 Dec 2026 except Sunday the 6th (11 days). Wages earned come to 47,375:
-- everyone Present, except Ravi (Half Day on the 3rd, Absent on the 9th), Kiran (Absent on
-- the 4th and 5th) and Bharat (only the 10th to the 12th). Nilesh has not started yet.
WITH Days AS (
    SELECT CAST('2026-12-01' AS DATE) AS D
    UNION ALL
    SELECT DATEADD(DAY, 1, D) FROM Days WHERE D < '2026-12-12'
)
INSERT INTO dbo.Attendance (WorkerId, ProjectId, AttendanceDate, Status, DailyWage)
SELECT w.WorkerId, @P, d.D,
       CASE WHEN w.FullName = 'Ravi Vaghela' AND d.D = '2026-12-03' THEN 'Half Day'
            WHEN w.FullName = 'Ravi Vaghela' AND d.D = '2026-12-09' THEN 'Absent'
            WHEN w.FullName = 'Kiran Rathod' AND d.D IN ('2026-12-04', '2026-12-05') THEN 'Absent'
            ELSE 'Present' END,
       w.DailyWage
FROM Days d
CROSS JOIN dbo.Workers w
WHERE w.BuilderId = @B
  AND d.D <> '2026-12-06'
  AND w.FullName <> 'Nilesh Dabhi'
  AND (w.FullName <> 'Bharat Gohil' OR d.D >= '2026-12-10');

-- Advances in the week and wages for the first week (these settle balances; they are not costs)
INSERT INTO dbo.WorkerPayments (WorkerId, PaymentDate, PaymentType, Amount, Notes)
SELECT w.WorkerId, v.PaymentDate, v.PaymentType, v.Amount, v.Notes
FROM (VALUES
    ('Ravi Vaghela', '2026-12-03', 'Advance', 500, 'Cash'),
    ('Mahesh Solanki', '2026-12-04', 'Advance', 2000, 'UPI'),
    ('Dinesh Parmar', '2026-12-05', 'Wage', 4500, 'Week 1, cash'),
    ('Suresh Makwana', '2026-12-05', 'Wage', 2750, 'Week 1, cash'),
    ('Jagdish Chauhan', '2026-12-05', 'Wage', 4000, 'Week 1, UPI'),
    ('Kiran Rathod', '2026-12-10', 'Advance', 1000, 'Cash')
) v (FullName, PaymentDate, PaymentType, Amount, Notes)
JOIN dbo.Workers w ON w.FullName = v.FullName AND w.BuilderId = @B;

-- The sale of RH-07 for 16,00,000. It stays Booked, so "Mark as sold" can be tried.
INSERT INTO dbo.Sales (UnitId, BuyerName, BuyerPhone, BuyerAddress, SaleDate, SalePrice)
VALUES (@RH07, 'Jayesh Shah', '9876543210', '14, Amin Marg, Rajkot', '2026-12-08', 1600000);
DECLARE @Sale INT = CAST(SCOPE_IDENTITY() AS INT);
UPDATE dbo.Units SET Status = 'Booked' WHERE UnitId = @RH07;

INSERT INTO dbo.SalePayments (SaleId, PaymentDate, Amount, PaymentMode, Notes) VALUES
    (@Sale, '2026-12-08', 500000, 'Cheque', 'Token, cheque 004512'),
    (@Sale, '2026-12-11', 300000, 'UPI', 'UPI ref 6342 1180 9921');

-- Check the numbers before keeping anything
DECLARE @Common DECIMAL(14,2) =
      (SELECT LandCost FROM dbo.fnProjectLandCost(@P))
    + (SELECT SUM(Amount) FROM dbo.MaterialPurchases WHERE ProjectId = @P AND UnitId IS NULL)
    + (SELECT SUM(Amount) FROM dbo.Expenses WHERE ProjectId = @P AND UnitId IS NULL)
    + (SELECT SUM(WageEarned) FROM dbo.Attendance WHERE ProjectId = @P);
DECLARE @Cost DECIMAL(14,2) = (SELECT TotalCost FROM dbo.fnUnitCosts(@P) WHERE UnitId = @RH07);

IF @Common <> 20000000 OR @Cost <> 1150000 OR 1600000 - @Cost <> 450000
BEGIN
    ROLLBACK TRANSACTION;
    DECLARE @Msg NVARCHAR(200) = CONCAT('Demo numbers are wrong: common ', @Common, ', RH-07 cost ', @Cost, '. Nothing was saved.');
    THROW 50001, @Msg, 1;
END

COMMIT TRANSACTION;
PRINT 'Demo project loaded: common costs 2,00,00,000; RH-07 cost 11,50,000, profit 4,50,000.';
