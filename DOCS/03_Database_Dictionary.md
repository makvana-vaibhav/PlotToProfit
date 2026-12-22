# PlotToProfit: database dictionary

*Draft 2, simplified for a college project. 14 December 2026.*

The database has **11 tables** for the project itself, plus **1 for emailed codes** (section 9), 12 in all.
(Quotations, with 3 tables, were added after draft 2 and later taken out again: see section 8.)
The 11 follow the client's story in the recording:

> buy the land → plan the units → spend on materials, workers and other work → sell the units → see the cost and profit of each unit.

## 1. The 11 tables

| # | Table | What it holds |
|---|---|---|
| 1 | Projects | One row per project, **including the land details** |
| 2 | Users | People who log in: the builder and supervisors |
| 3 | Units | Each row house, flat or shop |
| 4 | Materials | The list of materials: cement, bricks, sand, tiles… |
| 5 | MaterialPurchases | Each material bought |
| 6 | Expenses | Every other cost: POP work, transport, stamp duty… |
| 7 | Workers | Daily-wage workers |
| 8 | Attendance | One row per worker per day |
| 9 | WorkerPayments | Advances and wages paid to workers |
| 10 | Sales | A unit sold to a buyer, **including the buyer details** |
| 11 | SalePayments | Money received from the buyer |

```mermaid
erDiagram
    Projects ||--o{ Units : has
    Projects ||--o{ Users : "supervisor of"
    Projects ||--o{ MaterialPurchases : "cost of"
    Projects ||--o{ Expenses : "cost of"
    Projects ||--o{ Attendance : "worked on"
    Materials ||--o{ MaterialPurchases : "bought as"
    Units |o--o{ MaterialPurchases : "for (optional)"
    Units |o--o{ Expenses : "for (optional)"
    Workers ||--o{ Attendance : marks
    Workers ||--o{ WorkerPayments : receives
    Units ||--o| Sales : "sold in"
    Sales ||--o{ SalePayments : "paid by"
```

## 2. Common rules

**Each builder's data is their own** (added with sign-up). Any builder can sign up, and never sees another builder's data.
- `Projects`, `Materials` and `Workers` have a `BuilderId`.
- Everything else belongs to a builder through one of those: units, purchases, expenses, attendance, sales and supervisors through the project; worker payments through the worker.
- A name only has to be unique for one builder: two builders can both have a "Shivam Row Houses".

These match BuildTrack:
- Every table has an `<Name>Id INT IDENTITY` primary key and a `CreatedAt DATETIME2` column (default: now).
- Money is `DECIMAL(12,2)` and text is `NVARCHAR`.
- A fixed list of values, like a status, is enforced with a `CHECK` constraint.

**Column headings**
- **Null**: "No" means the column must have a value.
- **PK**: primary key.
- **FK**: foreign key; it points to another table.

`CreatedAt` is left out of the tables below to keep them short.

---

## 3. Tables and columns

### 1. Projects
One project, with the land it is built on (V 00:15: "whose land, how much it was bought for").

| Column | Type | Null | Notes |
|---|---|---|---|
| ProjectId | INT | No | PK |
| BuilderId | INT | No | FK → Users. Whose it is: each builder sees only their own |
| ProjectName | NVARCHAR(150) | No | Unique for one builder. For example "Shivam Row Houses" |
| ProjectType | NVARCHAR(20) | No | `Row Houses`, `Apartments` or `Commercial Building` (shops and offices) |
| Location | NVARCHAR(300) | Yes | |
| LandOwnerName | NVARCHAR(150) | Yes | Who the land was bought from |
| LandAreaSqYd | DECIMAL(12,2) | Yes | Land size in square yards (*vaar*) |
| LandPrice | DECIMAL(12,2) | No | What the land cost. Default 0 |
| LandPurchaseDate | DATE | Yes | |
| StartDate | DATE | Yes | When construction started |
| Status | NVARCHAR(20) | No | `Planning`, `Under Construction` or `Completed` |

### 2. Users

| Column | Type | Null | Notes |
|---|---|---|---|
| UserId | INT | No | PK |
| FullName | NVARCHAR(100) | No | |
| PhoneNumber | NVARCHAR(15) | No | Unique. Used to log in |
| Email | NVARCHAR(254) | Yes | Unique when filled in. Saved only after the person types the code sent to it. Needed to reset a forgotten password. Builders give it when they sign up; supervisors and older logins can add it on their Profile |
| PasswordHash | NVARCHAR(255) | No | Never the plain password |
| Role | NVARCHAR(20) | No | `Builder` (signs up; sees everything of their own) or `Supervisor` (marks attendance, enters purchases and expenses) |
| ProjectId | INT | Yes | FK → Projects. The supervisor's project; empty for the builder |
| IsActive | BIT | No | Default 1. Set to 0 to stop someone logging in |

### 3. Units
Each row house, flat or shop: the thing that is sold (V 00:19–00:25, 00:50).

| Column | Type | Null | Notes |
|---|---|---|---|
| UnitId | INT | No | PK |
| ProjectId | INT | No | FK → Projects |
| UnitNumber | NVARCHAR(20) | No | Unique within a project. For example RH-07, A-101, Shop-3 |
| UnitType | NVARCHAR(10) | No | `Row House`, `Flat`, `Shop` or `Office` |
| Wing | NVARCHAR(20) | Yes | For apartments, such as "A". Empty for row houses |
| FloorNumber | INT | Yes | 0 = ground floor. Empty for row houses |
| AreaSqFt | DECIMAL(10,2) | No | Size of the unit. The screen also shows it in square yards (÷ 9) |
| Status | NVARCHAR(10) | No | `Available`, `Booked` or `Sold`. Default `Available` |

### 4. Materials

| Column | Type | Null | Notes |
|---|---|---|---|
| MaterialId | INT | No | PK |
| BuilderId | INT | No | FK → Users. Whose it is: each builder sees only their own |
| MaterialName | NVARCHAR(100) | No | Unique for one builder. A new builder starts with: cement, bricks, sand, *kapchi*, steel, tiles, POP, bathroom fittings, paint |
| MeasureUnit | NVARCHAR(15) | No | How it is counted: Bag, Piece, Brass, Kg, Box, Sq Ft, Litre |

### 5. MaterialPurchases
Each material bought (V 00:28: "how much cement, how many bricks, how much material").

| Column | Type | Null | Notes |
|---|---|---|---|
| PurchaseId | INT | No | PK |
| ProjectId | INT | No | FK → Projects |
| UnitId | INT | Yes | FK → Units. **Fill in only if it was bought for one unit**, such as tiles for RH-07. Empty means it was for the whole project |
| MaterialId | INT | No | FK → Materials |
| PurchaseDate | DATE | No | |
| Quantity | DECIMAL(10,2) | No | |
| Rate | DECIMAL(10,2) | No | Price per bag, piece, brass… |
| Amount | DECIMAL(12,2) | No | **Worked out by the database**: Quantity × Rate |
| SupplierName | NVARCHAR(150) | Yes | Who it was bought from |
| Notes | NVARCHAR(255) | Yes | Bill number or anything else |

### 6. Expenses
Every cost that is not a material or a daily wage (V 00:35: "POP, bathroom accessories, tiles").

| Column | Type | Null | Notes |
|---|---|---|---|
| ExpenseId | INT | No | PK |
| ProjectId | INT | No | FK → Projects |
| UnitId | INT | Yes | FK → Units. Same rule as in MaterialPurchases |
| ExpenseDate | DATE | No | |
| Category | NVARCHAR(30) | No | `Land Charges`, `Finishing Work`, `Labour Contract`, `Transport`, `Electricity & Water`, `Approvals`, `Other` |
| Description | NVARCHAR(255) | No | For example "POP work for RH-01, Ramesh" or "Stamp duty" |
| Amount | DECIMAL(12,2) | No | |
| PaidTo | NVARCHAR(150) | Yes | |

**The categories cover work that would otherwise need its own tables:**
- **`Land Charges`** covers stamp duty, registration and brokerage on the land.
- **`Finishing Work`** covers POP, tiling, plumbing and painting jobs given to someone for a fixed price.
- **`Labour Contract`** covers labour paid as one lump sum instead of daily wages.

### 7. Workers

| Column | Type | Null | Notes |
|---|---|---|---|
| WorkerId | INT | No | PK |
| BuilderId | INT | No | FK → Users. Whose it is: each builder sees only their own |
| FullName | NVARCHAR(100) | No | |
| PhoneNumber | NVARCHAR(15) | Yes | |
| Skill | NVARCHAR(30) | No | Mason (*karigar*), Labourer, Carpenter, Plumber, Electrician, Tile Fitter, POP Worker, Painter |
| DailyWage | DECIMAL(10,2) | No | |
| IsActive | BIT | No | Default 1. Set to 0 when the worker leaves |

### 8. Attendance
One row per worker per day (V 01:02: "the workers' comings and goings").

| Column | Type | Null | Notes |
|---|---|---|---|
| AttendanceId | INT | No | PK |
| WorkerId | INT | No | FK → Workers |
| ProjectId | INT | No | FK → Projects. Where they worked that day |
| AttendanceDate | DATE | No | A worker can be marked only once a day (unique WorkerId + AttendanceDate) |
| Status | NVARCHAR(10) | No | `Present`, `Half Day` or `Absent` |
| DailyWage | DECIMAL(10,2) | No | Copied from Workers when marked, so a later pay rise doesn't change old days |
| WageEarned | DECIMAL(10,2) | No | **Worked out by the database**: Present = DailyWage, Half Day = half, Absent = 0 |

### 9. WorkerPayments
Money given to a worker (V 01:02: "how much they have been paid").

| Column | Type | Null | Notes |
|---|---|---|---|
| PaymentId | INT | No | PK |
| WorkerId | INT | No | FK → Workers |
| PaymentDate | DATE | No | |
| PaymentType | NVARCHAR(10) | No | `Advance` or `Wage` |
| Amount | DECIMAL(10,2) | No | |
| Notes | NVARCHAR(255) | Yes | |

### 10. Sales
A unit sold to a buyer (V 00:45: "who you sell to, what you sell").

| Column | Type | Null | Notes |
|---|---|---|---|
| SaleId | INT | No | PK |
| UnitId | INT | No | FK → Units. Unique: a unit can be sold only once |
| BuyerName | NVARCHAR(150) | No | |
| BuyerPhone | NVARCHAR(15) | No | |
| BuyerAddress | NVARCHAR(300) | Yes | |
| SaleDate | DATE | No | |
| SalePrice | DECIMAL(12,2) | No | What it was sold for (V 00:56) |

Saving a sale changes the unit's status to `Booked`. The builder changes it to `Sold` once the sale deed is registered.

### 11. SalePayments
Money received from the buyer.

| Column | Type | Null | Notes |
|---|---|---|---|
| SalePaymentId | INT | No | PK |
| SaleId | INT | No | FK → Sales |
| PaymentDate | DATE | No | |
| Amount | DECIMAL(12,2) | No | |
| PaymentMode | NVARCHAR(10) | No | `Cash`, `UPI`, `Bank`, `Cheque` or `Loan` |
| Notes | NVARCHAR(255) | Yes | Cheque number or UPI reference |

---

## 4. Worked out by queries, never stored

| What | How |
|---|---|
| **Worker balance** | Total WageEarned − total WorkerPayments |
| **Buyer balance** | SalePrice − total SalePayments |
| **Project cost** | LandPrice + all MaterialPurchases + all Expenses + all WageEarned |
| **Unit cost** | The unit's own costs + its share of the common costs (see below) |
| **Unit profit** | SalePrice − unit cost (V 00:56: "what it cost and what it was sold for") |

**Unit cost in two steps**
1. **Own costs:** the purchases and expenses that have this unit's `UnitId`.
2. **Share of common costs:**
   - The common costs are the land price, the purchases and expenses with no `UnitId`, and all the wages.
   - They are shared by size: a unit gets **its AreaSqFt ÷ the total AreaSqFt of all units in the project**.

**Example.**
- **The project:** 20 row houses of 1,000 sq ft each.
- **Common costs:** ₹2,00,00,000, so each house's share is 1,000 ÷ 20,000 = 1/20 = ₹10,00,000.
- **RH-07's own costs:** ₹1,50,000 (its tiles and POP).
- **RH-07's total cost:** ₹11,50,000.
- **The sale:** it sold for ₹16,00,000, so the profit is **₹4,50,000**.

## 5. Order to create the tables

Projects → Users → Units → Materials → MaterialPurchases → Expenses → Workers → Attendance → WorkerPayments → Sales → SalePayments → EmailCodes

## 6. What was simplified from draft 1

Draft 1 had 30 tables. This is where each removed part went:

| Draft 1 had | Now |
|---|---|
| Separate Lands table | Land columns in Projects |
| Buildings table | `Wing` and `FloorNumber` columns in Units |
| Roles table and a supervisor–project table | A `Role` column and a `ProjectId` column in Users |
| Buyers table | Buyer columns in Sales |
| Suppliers and supplier payments | A `SupplierName` column in MaterialPurchases. Supplier dues are not tracked |
| Expense category, skill and work type tables | Fixed lists in the `Category` and `Skill` columns |
| Contractors, contract jobs and their payments | An expense in `Finishing Work` or `Labour Contract` |
| Unit types and estimates (plan against actual) | Removed. Quotations (estimates) were added later and then removed too (section 8) |
| Land documents, payment plans, company settings | Removed |
| Overtime, and tagging a worker's day to a unit | Removed. All wages are shared across units by size |
| `CreatedByUserId` on every table | Removed. `CreatedAt` is kept |

## 7. Points to confirm

1. **Area:** is it fine to store every unit's size in sq ft, with sq yd shown on screen?
2. **Sharing common costs by size:** is that fair for this client? Shops may be priced differently.
3. **`Booked`:** does he need a separate `Booked` step, or does a unit go straight to `Sold`?

## 8. Quotations (removed)

Quotations (an estimate made before a project starts, in the tables Quotations, QuotationUnits and
QuotationItems) were added after draft 2 and taken out again at the developer's request.
`PlotToProfitDB/Upgrades/3_NoQuotations_CommercialBuilding.sql` drops them from an older database.
The section number is kept so that references to section 9 stay right.

## 9. Emailed codes (OTP)

### 15. EmailCodes
The 6-digit codes sent by email to sign up, to reset a forgotten password, and to add or change an email.

| Column | Type | Null | Notes |
|---|---|---|---|
| EmailCodeId | INT | No | PK |
| Email | NVARCHAR(254) | No | Where the code was sent |
| Purpose | NVARCHAR(20) | No | `SignUp`, `ResetPassword` or `ChangeEmail`. A code works only for its own purpose |
| UserId | INT | Yes | FK → Users. Only for `ChangeEmail`: whose email it will be |
| CodeHash | CHAR(64) | No | A keyed hash; the code itself is never stored |
| WrongTries | INT | No | Default 0. After 5 the code stops working |
| ExpiresAt | DATETIME2 | No | 10 minutes after it was made |
| UsedAt | DATETIME2 | Yes | A code works once |

Only the newest code for an email and purpose works. An address gets at most one code a minute and 5 an hour.
Codes older than a day are deleted when the next one is made.
