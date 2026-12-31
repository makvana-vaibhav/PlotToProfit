-- The builder's own money put in or taken out, and loans received, repaid and their interest.
-- These are cash, not unit costs: they only count in the cash report (dbo.spReportCash).
CREATE OR ALTER PROCEDURE dbo.spFundsManage
    @Action NVARCHAR(10),
    @BuilderId INT,
    @FundId INT = NULL,
    @EntryDate DATE = NULL,
    @EntryType NVARCHAR(20) = NULL,
    @PartyName NVARCHAR(150) = NULL,
    @Amount DECIMAL(12,2) = NULL,
    @Notes NVARCHAR(255) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    BEGIN TRY
        IF @Action <> 'INSERT' AND NOT EXISTS (SELECT 1 FROM dbo.Funds WHERE FundId = @FundId AND BuilderId = @BuilderId)
        BEGIN
            SELECT 0 AS Success, 'Entry not found.' AS Message, NULL AS Id;
            RETURN;
        END

        IF @Action = 'INSERT'
        BEGIN
            INSERT INTO dbo.Funds (BuilderId, EntryDate, EntryType, PartyName, Amount, Notes)
            VALUES (@BuilderId, @EntryDate, @EntryType, @PartyName, @Amount, @Notes);
            SELECT 1 AS Success, 'Created.' AS Message, CAST(SCOPE_IDENTITY() AS INT) AS Id;
        END
        ELSE IF @Action = 'UPDATE'
        BEGIN
            UPDATE dbo.Funds
            SET EntryDate = @EntryDate, EntryType = @EntryType, PartyName = @PartyName, Amount = @Amount, Notes = @Notes
            WHERE FundId = @FundId;
            SELECT 1 AS Success, 'Updated.' AS Message, @FundId AS Id;
        END
        ELSE IF @Action = 'DELETE'
        BEGIN
            DELETE FROM dbo.Funds WHERE FundId = @FundId;
            SELECT 1 AS Success, 'Deleted.' AS Message, NULL AS Id;
        END
        ELSE
        BEGIN
            SELECT 0 AS Success, 'Invalid action.' AS Message, NULL AS Id;
        END
    END TRY
    BEGIN CATCH
        SELECT 0 AS Success, ERROR_MESSAGE() AS Message, NULL AS Id;
    END CATCH
END
