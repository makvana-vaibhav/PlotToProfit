-- The estimated costs of a quotation, one line each: Quantity x Rate.
--   Material   - cement, steel, bricks... (e.g. 4,000 Bag x 400)
--   Labour     - wages (e.g. 8,000 man-days x 750)
--   Contractor - contract jobs (e.g. 1 x 40,00,000 for the RCC work)
--   Other      - approvals, legal, electricity connection, marketing...
-- The amount is worked out (Quantity x Rate), never stored.
-- These are estimates only: they never become MaterialPurchases or Expenses.
CREATE TABLE dbo.QuotationItems (
    QuotationItemId INT IDENTITY(1,1) PRIMARY KEY,
    QuotationId INT NOT NULL REFERENCES dbo.Quotations(QuotationId),
    Category NVARCHAR(12) NOT NULL CHECK (Category IN ('Material', 'Labour', 'Contractor', 'Other')),
    Description NVARCHAR(200) NOT NULL,
    Quantity DECIMAL(10,2) NOT NULL DEFAULT (1) CHECK (Quantity > 0),
    MeasureUnit NVARCHAR(20) NULL,
    Rate DECIMAL(12,2) NOT NULL CHECK (Rate >= 0),
    CreatedAt DATETIME2 NOT NULL DEFAULT (SYSUTCDATETIME())
);
