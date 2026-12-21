-- Quotations (estimates made before a project starts), saved with their unit groups and cost lines
-- in one call: @Units and @Items are JSON arrays (the API sends them), e.g.
--   @Units = '[{"UnitType":"Flat","Prefix":"A-","FromNumber":1,"UnitCount":9,"AreaSqFt":1000,"SalePrice":3000000}]'
--   @Items = '[{"Category":"Material","Description":"Cement","Quantity":4000,"MeasureUnit":"Bag","Rate":400}]'
--
--   'INSERT' / 'UPDATE' save the whole quotation; the old lines are replaced. A converted one can't change.
--   'STATUS'  moves it between Draft and Approved.
--   'CONVERT' makes an approved quotation into a real project with its units, in one go:
--             the name (@ProjectName, or the quotation's), type, location, land area and land price
--             (@LandPrice: what was actually paid, or the estimate). The estimated costs are NOT copied:
--             actual purchases and expenses are entered on the project as they happen.
--   'DELETE'  removes it with its lines. A project made from it stays.
CREATE OR ALTER PROCEDURE dbo.spQuotationsManage
    @Action NVARCHAR(10),
    @BuilderId INT,
    @QuotationId INT = NULL,
    @QuotationName NVARCHAR(150) = NULL,
    @ProjectType NVARCHAR(20) = NULL,
    @Location NVARCHAR(300) = NULL,
    @LandAreaSqYd DECIMAL(12,2) = NULL,
    @LandPrice DECIMAL(12,2) = NULL,
    @ContingencyPercent DECIMAL(5,2) = NULL,
    @Notes NVARCHAR(500) = NULL,
    @Status NVARCHAR(10) = NULL,
    @Units NVARCHAR(MAX) = NULL,
    @Items NVARCHAR(MAX) = NULL,
    @ProjectName NVARCHAR(150) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    -- Empty when there is no such quotation, or it is another builder's: every action below then says "not found".
    DECLARE @Current NVARCHAR(10) = (SELECT Status FROM dbo.Quotations WHERE QuotationId = @QuotationId AND BuilderId = @BuilderId);
    BEGIN TRY
        IF @Action IN ('INSERT', 'UPDATE')
        BEGIN
            IF @Action = 'UPDATE' AND @Current IS NULL
            BEGIN
                SELECT 0 AS Success, 'Quotation not found.' AS Message, NULL AS Id;
                RETURN;
            END
            IF @Current = 'Converted'
            BEGIN
                SELECT 0 AS Success, 'This quotation was made into a project, so it can''t be changed.' AS Message, NULL AS Id;
                RETURN;
            END
            IF ISNULL(@Status, 'Draft') NOT IN ('Draft', 'Approved')
            BEGIN
                SELECT 0 AS Success, 'Status must be Draft or Approved.' AS Message, NULL AS Id;
                RETURN;
            END

            BEGIN TRANSACTION;

            IF @Action = 'INSERT'
            BEGIN
                INSERT INTO dbo.Quotations (BuilderId, QuotationName, ProjectType, Location, LandAreaSqYd, LandPrice,
                                            ContingencyPercent, Notes, Status)
                VALUES (@BuilderId, @QuotationName, @ProjectType, @Location, @LandAreaSqYd, ISNULL(@LandPrice, 0),
                        ISNULL(@ContingencyPercent, 5), @Notes, ISNULL(@Status, 'Draft'));
                SET @QuotationId = CAST(SCOPE_IDENTITY() AS INT);
            END
            ELSE
            BEGIN
                UPDATE dbo.Quotations
                SET QuotationName = @QuotationName, ProjectType = @ProjectType, Location = @Location,
                    LandAreaSqYd = @LandAreaSqYd, LandPrice = ISNULL(@LandPrice, 0),
                    ContingencyPercent = ISNULL(@ContingencyPercent, 5), Notes = @Notes,
                    Status = ISNULL(@Status, 'Draft'), UpdatedAt = SYSUTCDATETIME()
                WHERE QuotationId = @QuotationId;
                DELETE FROM dbo.QuotationUnits WHERE QuotationId = @QuotationId;
                DELETE FROM dbo.QuotationItems WHERE QuotationId = @QuotationId;
            END

            INSERT INTO dbo.QuotationUnits (QuotationId, UnitType, Prefix, FromNumber, UnitCount, AreaSqFt, SalePrice)
            SELECT @QuotationId, UnitType, NULLIF(LTRIM(RTRIM(Prefix)), ''), ISNULL(FromNumber, 1), UnitCount, AreaSqFt, ISNULL(SalePrice, 0)
            FROM OPENJSON(ISNULL(@Units, '[]')) WITH (
                UnitType NVARCHAR(10) '$.UnitType', Prefix NVARCHAR(15) '$.Prefix', FromNumber INT '$.FromNumber',
                UnitCount INT '$.UnitCount', AreaSqFt DECIMAL(10,2) '$.AreaSqFt', SalePrice DECIMAL(12,2) '$.SalePrice');

            IF @@ROWCOUNT = 0
            BEGIN
                ROLLBACK TRANSACTION;
                SELECT 0 AS Success, 'Add at least one group of units.' AS Message, NULL AS Id;
                RETURN;
            END

            INSERT INTO dbo.QuotationItems (QuotationId, Category, Description, Quantity, MeasureUnit, Rate)
            SELECT @QuotationId, Category, Description, ISNULL(Quantity, 1), NULLIF(LTRIM(RTRIM(MeasureUnit)), ''), Rate
            FROM OPENJSON(ISNULL(@Items, '[]')) WITH (
                Category NVARCHAR(12) '$.Category', Description NVARCHAR(200) '$.Description',
                Quantity DECIMAL(10,2) '$.Quantity', MeasureUnit NVARCHAR(20) '$.MeasureUnit', Rate DECIMAL(12,2) '$.Rate');

            -- Converting makes every number a real unit, so no number may be in two groups.
            DECLARE @Twice NVARCHAR(30) = (SELECT TOP 1 UnitNumber FROM dbo.fnQuotationUnitNumbers(@QuotationId)
                                           GROUP BY UnitNumber HAVING COUNT(*) > 1 ORDER BY UnitNumber);
            IF @Twice IS NOT NULL
            BEGIN
                ROLLBACK TRANSACTION;
                SELECT 0 AS Success, 'Unit ' + @Twice + ' is in two unit groups. Change the prefix or the numbers.' AS Message, NULL AS Id;
                RETURN;
            END

            COMMIT TRANSACTION;
            SELECT 1 AS Success, CASE WHEN @Action = 'INSERT' THEN 'Created.' ELSE 'Updated.' END AS Message, @QuotationId AS Id;
        END
        ELSE IF @Action = 'STATUS'
        BEGIN
            IF @Current IS NULL
                SELECT 0 AS Success, 'Quotation not found.' AS Message, NULL AS Id;
            ELSE IF @Current = 'Converted'
                SELECT 0 AS Success, 'This quotation was already made into a project.' AS Message, NULL AS Id;
            ELSE IF ISNULL(@Status, '') NOT IN ('Draft', 'Approved')
                SELECT 0 AS Success, 'Status must be Draft or Approved.' AS Message, NULL AS Id;
            ELSE
            BEGIN
                UPDATE dbo.Quotations SET Status = @Status, UpdatedAt = SYSUTCDATETIME() WHERE QuotationId = @QuotationId;
                SELECT 1 AS Success, 'Quotation marked as ' + @Status + '.' AS Message, @QuotationId AS Id;
            END
        END
        ELSE IF @Action = 'CONVERT'
        BEGIN
            IF @Current IS NULL
            BEGIN
                SELECT 0 AS Success, 'Quotation not found.' AS Message, NULL AS Id;
                RETURN;
            END
            IF @Current = 'Converted'
            BEGIN
                SELECT 0 AS Success, 'This quotation was already made into a project.' AS Message, NULL AS Id;
                RETURN;
            END
            IF @Current <> 'Approved'
            BEGIN
                SELECT 0 AS Success, 'Approve the quotation before making it a project.' AS Message, NULL AS Id;
                RETURN;
            END

            BEGIN TRANSACTION;

            INSERT INTO dbo.Projects (BuilderId, ProjectName, ProjectType, Location, LandAreaSqYd, LandPrice, Status)
            SELECT BuilderId, ISNULL(NULLIF(LTRIM(RTRIM(@ProjectName)), ''), QuotationName), ProjectType, Location, LandAreaSqYd,
                   ISNULL(@LandPrice, LandPrice), 'Planning'
            FROM dbo.Quotations WHERE QuotationId = @QuotationId;
            DECLARE @NewProjectId INT = CAST(SCOPE_IDENTITY() AS INT);

            INSERT INTO dbo.Units (ProjectId, UnitNumber, UnitType, AreaSqFt)
            SELECT @NewProjectId, UnitNumber, UnitType, AreaSqFt
            FROM dbo.fnQuotationUnitNumbers(@QuotationId);
            DECLARE @UnitsMade INT = @@ROWCOUNT;

            UPDATE dbo.Quotations SET Status = 'Converted', ProjectId = @NewProjectId, UpdatedAt = SYSUTCDATETIME()
            WHERE QuotationId = @QuotationId;

            COMMIT TRANSACTION;
            SELECT 1 AS Success, 'Project created with ' + CAST(@UnitsMade AS NVARCHAR(10)) + ' units.' AS Message, @NewProjectId AS Id;
        END
        ELSE IF @Action = 'DELETE'
        BEGIN
            IF @Current IS NULL
            BEGIN
                SELECT 0 AS Success, 'Quotation not found.' AS Message, NULL AS Id;
                RETURN;
            END

            BEGIN TRANSACTION;
            DELETE FROM dbo.QuotationItems WHERE QuotationId = @QuotationId;
            DELETE FROM dbo.QuotationUnits WHERE QuotationId = @QuotationId;
            DELETE FROM dbo.Quotations WHERE QuotationId = @QuotationId;
            COMMIT TRANSACTION;
            SELECT 1 AS Success, 'Deleted.' AS Message, NULL AS Id;
        END
        ELSE
        BEGIN
            SELECT 0 AS Success, 'Invalid action.' AS Message, NULL AS Id;
        END
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK TRANSACTION;
        SELECT 0 AS Success, ERROR_MESSAGE() AS Message, NULL AS Id;
    END CATCH
END
