-- Money given to a worker. This is NOT a project cost: the cost is the wage earned in Attendance.
-- Payments only settle the worker's balance, so labour is never counted twice.
CREATE TABLE dbo.WorkerPayments (
    PaymentId INT IDENTITY(1,1) PRIMARY KEY,
    WorkerId INT NOT NULL REFERENCES dbo.Workers(WorkerId),
    PaymentDate DATE NOT NULL,
    PaymentType NVARCHAR(10) NOT NULL CHECK (PaymentType IN ('Advance', 'Wage')),
    Amount DECIMAL(10,2) NOT NULL CHECK (Amount > 0),
    Notes NVARCHAR(255) NULL,
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME())
);
