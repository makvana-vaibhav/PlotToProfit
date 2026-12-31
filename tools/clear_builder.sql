-- Deletes ALL data of ONE builder: lands, projects, buildings, units, approvals, papers, materials, costs, workers,
-- attendance, payments, sales, funds, email codes, and the logins of their accountants and supervisors.
-- The builder's own login stays, unless DeleteBuilder is 1. Other builders are not touched.
--
-- There is no way back except a backup, so make one first.
--
--   sqlcmd -S <server> -d <database> -U <user> -P <password> -C -I -b \
--          -v BuilderPhone=<10 digits> DeleteBuilder=0 -i clear_builder.sql
--
-- Both variables are needed. Everything is one transaction: with any error nothing is deleted.
-- It prints the number of rows deleted from each table, then the names of the uploaded files that nobody needs any
-- more. Delete those from the uploads folder by hand (see README.md): SQL Server can't reach that folder.

SET QUOTED_IDENTIFIER ON;   -- the index on Users.Email needs it
SET ANSI_NULLS ON;
GO

SET NOCOUNT ON;
SET XACT_ABORT ON;

BEGIN TRY
    DECLARE @Phone NVARCHAR(100) = N'$(BuilderPhone)', @DeleteBuilder NVARCHAR(100) = N'$(DeleteBuilder)';

    IF @DeleteBuilder NOT IN (N'0', N'1')
        THROW 50000, 'DeleteBuilder must be 0 (keep the builder''s login) or 1 (delete it too). Nothing was deleted.', 1;
    -- An accountant's or a supervisor's number doesn't count: it must be the builder's own
    IF (SELECT COUNT(*) FROM dbo.Users WHERE PhoneNumber = @Phone AND Role = 'Builder') <> 1
        THROW 50000, 'BuilderPhone is not the phone number of exactly one builder. Nothing was deleted.', 1;

    DECLARE @Deleted TABLE (StepNo INT IDENTITY(1,1), TableName NVARCHAR(50), RowsDeleted INT);
    DECLARE @Files TABLE (StoredName NVARCHAR(100));
    DECLARE @Lands TABLE (LandId INT PRIMARY KEY);
    DECLARE @Projects TABLE (ProjectId INT PRIMARY KEY);
    DECLARE @Approvals TABLE (ApprovalId INT PRIMARY KEY);
    DECLARE @People TABLE (UserId INT PRIMARY KEY, Email NVARCHAR(254) NULL);

    BEGIN TRANSACTION;

    -- Step 1: what belongs to this builder
    DECLARE @BuilderId INT, @BuilderName NVARCHAR(100);
    SELECT @BuilderId = UserId, @BuilderName = FullName FROM dbo.Users WITH (UPDLOCK, HOLDLOCK)
    WHERE PhoneNumber = @Phone AND Role = 'Builder';

    INSERT INTO @Lands SELECT LandId FROM dbo.Lands WHERE BuilderId = @BuilderId;
    INSERT INTO @Projects SELECT ProjectId FROM dbo.Projects WHERE BuilderId = @BuilderId;
    INSERT INTO @Approvals SELECT ApprovalId FROM dbo.Approvals
    WHERE LandId IN (SELECT LandId FROM @Lands) OR ProjectId IN (SELECT ProjectId FROM @Projects);
    INSERT INTO @People SELECT UserId, Email FROM dbo.Users WHERE UserId = @BuilderId OR BuilderId = @BuilderId;

    -- Step 2: delete, the tables that point at others first
    DELETE sp FROM dbo.SalePayments sp JOIN dbo.Sales s ON s.SaleId = sp.SaleId JOIN dbo.Units u ON u.UnitId = s.UnitId
    WHERE u.ProjectId IN (SELECT ProjectId FROM @Projects);
    INSERT INTO @Deleted VALUES ('SalePayments', @@ROWCOUNT);

    DELETE s FROM dbo.Sales s JOIN dbo.Units u ON u.UnitId = s.UnitId WHERE u.ProjectId IN (SELECT ProjectId FROM @Projects);
    INSERT INTO @Deleted VALUES ('Sales', @@ROWCOUNT);

    DELETE FROM dbo.WorkerPayments WHERE WorkerId IN (SELECT WorkerId FROM dbo.Workers WHERE BuilderId = @BuilderId);
    INSERT INTO @Deleted VALUES ('WorkerPayments', @@ROWCOUNT);

    DELETE FROM dbo.Attendance WHERE ProjectId IN (SELECT ProjectId FROM @Projects);
    INSERT INTO @Deleted VALUES ('Attendance', @@ROWCOUNT);

    DELETE FROM dbo.Workers WHERE BuilderId = @BuilderId;
    INSERT INTO @Deleted VALUES ('Workers', @@ROWCOUNT);

    DELETE FROM dbo.MaterialPurchases WHERE ProjectId IN (SELECT ProjectId FROM @Projects);
    INSERT INTO @Deleted VALUES ('MaterialPurchases', @@ROWCOUNT);

    DELETE FROM dbo.Expenses WHERE ProjectId IN (SELECT ProjectId FROM @Projects);
    INSERT INTO @Deleted VALUES ('Expenses', @@ROWCOUNT);

    DELETE FROM dbo.Materials WHERE BuilderId = @BuilderId;
    INSERT INTO @Deleted VALUES ('Materials', @@ROWCOUNT);

    DELETE FROM dbo.Documents
    OUTPUT deleted.StoredName INTO @Files
    WHERE LandId IN (SELECT LandId FROM @Lands) OR ProjectId IN (SELECT ProjectId FROM @Projects)
       OR ApprovalId IN (SELECT ApprovalId FROM @Approvals);
    INSERT INTO @Deleted VALUES ('Documents', @@ROWCOUNT);

    DELETE FROM dbo.Approvals WHERE ApprovalId IN (SELECT ApprovalId FROM @Approvals);
    INSERT INTO @Deleted VALUES ('Approvals', @@ROWCOUNT);

    DELETE FROM dbo.Units WHERE ProjectId IN (SELECT ProjectId FROM @Projects);
    INSERT INTO @Deleted VALUES ('Units', @@ROWCOUNT);

    DELETE FROM dbo.Buildings WHERE ProjectId IN (SELECT ProjectId FROM @Projects);
    INSERT INTO @Deleted VALUES ('Buildings', @@ROWCOUNT);

    DELETE FROM dbo.Funds WHERE BuilderId = @BuilderId;
    INSERT INTO @Deleted VALUES ('Funds', @@ROWCOUNT);

    -- A code with a UserId is that person's, whatever address it went to. One without is found by the address.
    DELETE FROM dbo.EmailCodes
    WHERE UserId IN (SELECT UserId FROM @People)
       OR (UserId IS NULL AND Email IN (SELECT Email FROM @People WHERE Email IS NOT NULL));
    INSERT INTO @Deleted VALUES ('EmailCodes', @@ROWCOUNT);

    -- Before the projects: a supervisor points at one
    DELETE FROM dbo.Users WHERE BuilderId = @BuilderId;
    INSERT INTO @Deleted VALUES ('Users (accountants, supervisors)', @@ROWCOUNT);

    DELETE FROM dbo.Projects WHERE BuilderId = @BuilderId;
    INSERT INTO @Deleted VALUES ('Projects', @@ROWCOUNT);

    DELETE FROM dbo.Lands WHERE BuilderId = @BuilderId;
    INSERT INTO @Deleted VALUES ('Lands', @@ROWCOUNT);

    IF @DeleteBuilder = N'1'
    BEGIN
        DELETE FROM dbo.Users WHERE UserId = @BuilderId;
        INSERT INTO @Deleted VALUES ('Users (the builder)', @@ROWCOUNT);
    END

    COMMIT TRANSACTION;

    -- Step 3: say what was done
    PRINT CONCAT('Cleared the data of ', @BuilderName, ' (', @Phone, '). ',
                 CASE @DeleteBuilder WHEN N'1' THEN 'The login is deleted too.' ELSE 'The login is kept.' END);
    SELECT TableName, RowsDeleted FROM @Deleted ORDER BY StepNo;
    SELECT StoredName AS FilesToDeleteFromTheUploadsFolder FROM @Files WHERE StoredName IS NOT NULL ORDER BY StoredName;
END TRY
BEGIN CATCH
    IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH
