-- Money received from the buyer. The buyer's balance is SalePrice - these payments (never stored).
CREATE TABLE dbo.SalePayments (
    SalePaymentId INT IDENTITY(1,1) PRIMARY KEY,
    SaleId INT NOT NULL REFERENCES dbo.Sales(SaleId),
    PaymentDate DATE NOT NULL,
    Amount DECIMAL(12,2) NOT NULL CHECK (Amount > 0),
    PaymentMode NVARCHAR(10) NOT NULL CHECK (PaymentMode IN ('Cash', 'UPI', 'Bank', 'Cheque', 'Loan')),
    Notes NVARCHAR(255) NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME())
);
