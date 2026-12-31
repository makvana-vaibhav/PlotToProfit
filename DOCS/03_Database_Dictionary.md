# PlotToProfit: database dictionary

*Version 2, 31 December 2026. It matches the scripts in `PlotToProfitDB/Tables`. Why it changed: [06_Rebuild_Plan.md](06_Rebuild_Plan.md).*

The database has **17 tables**. They follow the builder's own order:

> buy the land → use part of it for a project → get the approvals → plan the buildings and their units → spend on materials, workers and other work → sell the units → see the cost and profit of each unit.

## 1. The 17 tables

| # | Table | What it holds |
|---|---|---|
| 1 | Users | People who log in: builders, accountants and supervisors |
| 2 | Lands | Each piece of land bought |
| 3 | Projects | What is built on a land, or on part of it |
| 4 | Buildings | The buildings of a project: Block A, Block B, a row of houses |
| 5 | Units | Each flat, shop, office or row house |
| 6 | Approvals | Government permissions of a land or project |
| 7 | Documents | Papers and drawings of a land, project or approval |
| 8 | Materials | The list of materials: cement, bricks, sand, tiles… |
| 9 | MaterialPurchases | Each material bought |
| 10 | Expenses | Every other cost: POP work, transport, fees… |
| 11 | Workers | Daily-wage workers |
| 12 | Attendance | One row per worker per day |
| 13 | WorkerPayments | Advances and wages paid to workers |
| 14 | Sales | A unit sold to a buyer, **including the buyer's details** |
| 15 | SalePayments | Money received from the buyer |
| 16 | Funds | The builder's own money and loans, in and out |
| 17 | EmailCodes | The 6-digit codes sent by email |

```mermaid
erDiagram
    Users ||--o{ Lands : owns
    Lands ||--o{ Projects : "part used by"
    Projects ||--o{ Buildings : has
    Buildings ||--o{ Units : has
    Lands |o--o{ Approvals : needs
    Projects |o--o{ Approvals : needs
    Lands |o--o{ Documents : "papers of"
    Projects |o--o{ Documents : "drawings of"
    Approvals |o--o{ Documents : "papers of"
    Projects ||--o{ MaterialPurchases : "cost of"
    Projects ||--o{ Expenses : "cost of"
    Buildings |o--o{ MaterialPurchases : "for (optional)"
    Buildings |o--o{ Expenses : "for (optional)"
    Units |o--o{ MaterialPurchases : "for (optional)"
    Units |o--o{ Expenses : "for (optional)"
    Materials ||--o{ MaterialPurchases : "bought as"
    Projects ||--o{ Attendance : "worked on"
    Workers ||--o{ Attendance : marks
    Workers ||--o{ WorkerPayments : receives
    Units ||--o| Sales : "sold in"
    Sales ||--o{ SalePayments : "paid by"
    Users ||--o{ Funds : "money of"
```

## 2. Common rules

**Each builder's data is their own.** A builder never sees another builder's data.
- `Lands`, `Projects`, `Materials`, `Workers`, `Funds`, and the logins of accountants and supervisors have a `BuilderId`.
- Everything else belongs to a builder through one of those.
- A name only has to be unique for one builder: two builders can both have a "Shivam Row Houses".

**Every table** has an `<Name>Id INT IDENTITY` primary key and a `CreatedAt DATETIME2` column (default: now), left out below to keep the tables short. Money is `DECIMAL(12,2)`, text is `NVARCHAR`, and a fixed list of values is enforced with a `CHECK` constraint.

**Column headings:** *Null* "No" means the column must have a value. PK is the primary key. FK is a foreign key: it points to another table.

---

## 3. Tables and columns

### 1. Users

| Column | Type | Null | Notes |
|---|---|---|---|
| UserId | INT | No | PK |
| FullName | NVARCHAR(100) | No | |
| PhoneNumber | NVARCHAR(15) | No | Unique. Used to log in |
| Email | NVARCHAR(254) | Yes | Unique when filled in. Saved only after the person types the code sent to it. Needed to reset a forgotten password |
| PasswordHash | NVARCHAR(255) | No | Never the plain password |
| Role | NVARCHAR(20) | No | `Builder` (signs up, sees everything of their own), `Accountant` (enters the money on all projects, never sees profit) or `Supervisor` (one project, never sees money) |
| BuilderId | INT | Yes | FK → Users. The builder they work for. Empty for a builder, filled for the others |
| ProjectId | INT | Yes | FK → Projects. The supervisor's project; empty for the others |
| IsActive | BIT | No | Default 1. Set to 0 to stop someone logging in |

### 2. Lands
A piece of land bought (V 00:15: "whose land, how much it was bought for").

| Column | Type | Null | Notes |
|---|---|---|---|
| LandId | INT | No | PK |
| BuilderId | INT | No | FK → Users |
| LandName | NVARCHAR(150) | No | Unique for one builder. For example "Kalawad Road land" |
| SellerName | NVARCHAR(150) | Yes | Who it was bought from |
| SellerPhone | NVARCHAR(15) | Yes | |
| Location | NVARCHAR(300) | Yes | |
| SurveyNumber | NVARCHAR(50) | Yes | |
| AreaSqYd | DECIMAL(12,2) | No | Size in square yards (*vaar*), more than 0 |
| Price | DECIMAL(12,2) | No | Default 0 |
| OtherCharges | DECIMAL(12,2) | No | Stamp duty, registration, brokerage. Default 0 |
| PurchaseDate | DATE | Yes | |
| Notes | NVARCHAR(500) | Yes | |

### 3. Projects
Built on one land, using all of it or a part. The rest can be used by another project later.

| Column | Type | Null | Notes |
|---|---|---|---|
| ProjectId | INT | No | PK |
| BuilderId | INT | No | FK → Users |
| LandId | INT | No | FK → Lands |
| LandAreaUsedSqYd | DECIMAL(12,2) | No | More than 0. The projects on a land can't use more than its area |
| ProjectName | NVARCHAR(150) | No | Unique for one builder |
| ProjectType | NVARCHAR(30) | No | `Row Houses`, `Residential Complex`, `Commercial Building` or `Commercial + Residential` |
| Location | NVARCHAR(300) | Yes | |
| StartDate | DATE | Yes | |
| Status | NVARCHAR(20) | No | `Planning`, `Under Construction` or `Completed` |

### 4. Buildings

| Column | Type | Null | Notes |
|---|---|---|---|
| BuildingId | INT | No | PK |
| ProjectId | INT | No | FK → Projects |
| BuildingName | NVARCHAR(50) | No | Unique within a project. For example "Block A" |
| BuildingType | NVARCHAR(30) | No | `Residential Block`, `Commercial Block`, `Commercial + Residential` (shops or offices below, flats above) or `Row Houses` |
| FloorCount | INT | No | 1 to 200, counting the ground floor: G+4 is 5. For row houses, the storeys of each house |
| FloorsBuilt | INT | No | 0 to FloorCount. What isn't built yet is an outline in the 3D view |
| Status | NVARCHAR(20) | No | `Planned`, `Under Construction` or `Completed` |

### 5. Units
Each flat, shop, office or row house: the thing that is sold (V 00:19–00:25, 00:50). Every floor can have a different mix.

| Column | Type | Null | Notes |
|---|---|---|---|
| UnitId | INT | No | PK |
| ProjectId | INT | No | FK → Projects |
| BuildingId | INT | No | FK → Buildings |
| UnitNumber | NVARCHAR(20) | No | Unique within a project. For example A-203 or RH-07 |
| UnitType | NVARCHAR(10) | No | `Row House`, `Flat`, `Shop` or `Office` |
| Configuration | NVARCHAR(30) | Yes | 1BHK, 2BHK, 3BHK, or anything else such as "Showroom" |
| FloorNumber | INT | Yes | 0 = ground floor, up to FloorCount − 1. Empty for row houses |
| AreaSqFt | DECIMAL(10,2) | No | More than 0. The screen also shows square yards (÷ 9) |
| AskingPrice | DECIMAL(12,2) | Yes | What the builder hopes to get |
| Status | NVARCHAR(10) | No | `Available`, `Booked` or `Sold`. Default `Available` |

### 6. Approvals
Government permissions. The usual ones are added with every new land and project; the builder changes the list as needed.

| Column | Type | Null | Notes |
|---|---|---|---|
| ApprovalId | INT | No | PK |
| LandId | INT | Yes | FK → Lands. Filled in, or ProjectId is: exactly one of the two |
| ProjectId | INT | Yes | FK → Projects |
| ApprovalName | NVARCHAR(100) | No | For example "Fire NOC" or "BU permission" |
| Authority | NVARCHAR(150) | Yes | Who gives it |
| Status | NVARCHAR(20) | No | `Not Applied`, `Applied`, `Approved` or `Rejected` |
| AppliedDate, ApprovedDate | DATE | Yes | |
| ApprovalNumber | NVARCHAR(50) | Yes | |
| ValidTill | DATE | Yes | The app warns before it runs out |
| Notes | NVARCHAR(255) | Yes | |

The fee is an expense in the category `Approvals`, so it is counted once.

### 7. Documents
One paper on a checklist, with or without its file.

| Column | Type | Null | Notes |
|---|---|---|---|
| DocumentId | INT | No | PK |
| LandId, ProjectId, ApprovalId | INT | Yes | FKs. Exactly one is filled in: what the paper belongs to |
| Title | NVARCHAR(100) | No | For example "Sale deed" |
| IsVerified | BIT | No | Ticked once someone has checked it. Default 0 |
| FileName | NVARCHAR(200) | Yes | The name it was uploaded with. Empty until there is a file |
| StoredName | NVARCHAR(100) | Yes | Its random name in the uploads folder. Never sent to the browser |
| ContentType | NVARCHAR(100) | Yes | PDF, JPG, PNG or WebP |
| FileSize | INT | Yes | In bytes, up to 5 MB |

### 8. Materials

| Column | Type | Null | Notes |
|---|---|---|---|
| MaterialId | INT | No | PK |
| BuilderId | INT | No | FK → Users. Whose it is: each builder sees only their own |
| MaterialName | NVARCHAR(100) | No | Unique for one builder. A new builder starts with: cement, bricks, sand, *kapchi*, steel, tiles, POP, bathroom fittings, paint |
| MeasureUnit | NVARCHAR(15) | No | How it is counted: Bag, Piece, Brass, Kg, Box, Sq Ft, Litre |

### 9. MaterialPurchases
Each material bought (V 00:28: "how much cement, how many bricks, how much material").

| Column | Type | Null | Notes |
|---|---|---|---|
| PurchaseId | INT | No | PK |
| ProjectId | INT | No | FK → Projects |
| BuildingId | INT | Yes | FK → Buildings. Only if it was for one building |
| UnitId | INT | Yes | FK → Units. Only if it was for one unit, such as tiles for RH-07 |
| MaterialId | INT | No | FK → Materials |
| PurchaseDate | DATE | No | |
| Quantity | DECIMAL(10,2) | No | |
| Rate | DECIMAL(10,2) | Yes | Price per bag, piece, brass… Empty when a supervisor recorded the delivery and the bill hasn't come |
| Amount | DECIMAL(12,2) | Yes | **Worked out by the database**: Quantity × Rate. Counts as 0 while there is no rate |
| SupplierName | NVARCHAR(150) | Yes | |
| Notes | NVARCHAR(255) | Yes | Bill number or anything else |

BuildingId and UnitId are never both filled in. Both empty means the cost was for the whole project.

### 10. Expenses
Every cost that is not a material or a daily wage (V 00:35: "POP, bathroom accessories, tiles").

| Column | Type | Null | Notes |
|---|---|---|---|
| ExpenseId | INT | No | PK |
| ProjectId | INT | No | FK → Projects |
| BuildingId, UnitId | INT | Yes | FKs. The same rule as in MaterialPurchases |
| ExpenseDate | DATE | No | |
| Category | NVARCHAR(30) | No | `Land Charges`, `Finishing Work`, `Labour Contract`, `Transport`, `Electricity & Water`, `Approvals`, `Other` |
| Description | NVARCHAR(255) | No | For example "POP work for RH-01, Ramesh" |
| Amount | DECIMAL(12,2) | No | |
| PaidTo | NVARCHAR(150) | Yes | |

`Finishing Work` covers POP, tiling, plumbing and painting jobs given out for a fixed price. `Labour Contract` covers labour paid as one lump sum.

### 11. Workers

| Column | Type | Null | Notes |
|---|---|---|---|
| WorkerId | INT | No | PK |
| BuilderId | INT | No | FK → Users. Whose it is: each builder sees only their own |
| FullName | NVARCHAR(100) | No | |
| PhoneNumber | NVARCHAR(15) | Yes | |
| Skill | NVARCHAR(30) | No | Mason (*karigar*), Labourer, Carpenter, Plumber, Electrician, Tile Fitter, POP Worker, Painter |
| DailyWage | DECIMAL(10,2) | No | |
| IsActive | BIT | No | Default 1. Set to 0 when the worker leaves |

### 12. Attendance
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

### 13. WorkerPayments
Money given to a worker (V 01:02: "how much they have been paid").

| Column | Type | Null | Notes |
|---|---|---|---|
| PaymentId | INT | No | PK |
| WorkerId | INT | No | FK → Workers |
| PaymentDate | DATE | No | |
| PaymentType | NVARCHAR(10) | No | `Advance` or `Wage` |
| Amount | DECIMAL(10,2) | No | |
| Notes | NVARCHAR(255) | Yes | |

### 14. Sales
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

### 15. SalePayments
Money received from the buyer.

| Column | Type | Null | Notes |
|---|---|---|---|
| SalePaymentId | INT | No | PK |
| SaleId | INT | No | FK → Sales |
| PaymentDate | DATE | No | |
| Amount | DECIMAL(12,2) | No | |
| PaymentMode | NVARCHAR(10) | No | `Cash`, `UPI`, `Bank`, `Cheque` or `Loan` |
| Notes | NVARCHAR(255) | Yes | Cheque number or UPI reference |

### 16. Funds
The builder's own money and loans. These are cash, **not a cost of any unit**.

| Column | Type | Null | Notes |
|---|---|---|---|
| FundId | INT | No | PK |
| BuilderId | INT | No | FK → Users |
| EntryDate | DATE | No | |
| EntryType | NVARCHAR(20) | No | `Own Money In`, `Own Money Out`, `Loan Received`, `Loan Repaid` or `Loan Interest` |
| PartyName | NVARCHAR(150) | Yes | The bank or person |
| Amount | DECIMAL(12,2) | No | |
| Notes | NVARCHAR(255) | Yes | |

### 17. EmailCodes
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

---

## 4. Worked out by queries, never stored

| What | How |
|---|---|
| **Land left** | AreaSqYd − the area used by its projects |
| **Land cost of a project** | (Price + OtherCharges) × LandAreaUsedSqYd ÷ AreaSqYd |
| **Project cost** | Its land cost + all its MaterialPurchases + all its Expenses + all its WageEarned |
| **Unit cost** | Its own costs + its share of its building's costs + its share of the project's costs |
| **Unit profit** | SalePrice − unit cost (V 00:56: "what it cost and what it was sold for") |
| **Worker balance** | Total WageEarned − total WorkerPayments |
| **Buyer balance** | SalePrice − total SalePayments |
| **Cash in hand** | Own money in − out + loans received − repaid − interest + received from buyers − land − purchases − expenses − worker payments |

**Unit cost in three steps**
1. **Own costs:** the purchases and expenses with this unit's `UnitId`.
2. **Share of the building's costs:** those with its `BuildingId`, × the unit's AreaSqFt ÷ the total AreaSqFt of the building.
3. **Share of the project's costs:** its land cost, the purchases and expenses with no building and no unit, and all the wages, × the unit's AreaSqFt ÷ the total AreaSqFt of the project.

**Example.** A project of 10,000 sq ft has ₹40,00,000 of project costs (land ₹30,00,000, expenses ₹2,00,000, wages ₹8,00,000). Block A has 6,000 sq ft and its own lift, ₹5,00,000. Flat A-101 is 1,000 sq ft and has ₹50,000 of its own tiles:

| | |
|---|---|
| Own costs | ₹50,000 |
| Share of Block A: 5,00,000 × 1,000 ÷ 6,000 | ₹83,333.33 |
| Share of the project: 40,00,000 × 1,000 ÷ 10,000 | ₹4,00,000 |
| **Cost of A-101** | **₹5,33,333.33** |

While a project is being built, only the costs entered so far are counted, so a unit's cost still goes up and its profit still comes down.

## 5. Order to create the tables

The order of the numbers above. Users and Projects point at each other, so the key from Users to Projects is added in `03_Projects.sql`.

## 6. How it got here

| Version | Tables | What changed |
|---|---|---|
| Draft 1 | 30 | Everything had its own table |
| Draft 2 | 11 | Made simple for a college project: land was part of the project, wings were a column |
| Later | 12 | EmailCodes added. Quotations (3 tables) were added and then removed on request |
| **Version 2** | **17** | Lands, Buildings, Approvals, Documents and Funds added, because a land can hold several projects and a building can have a different mix on every floor |

An older database is moved over with `PlotToProfitDB/Upgrades`, with nothing lost.

## 7. Points to confirm with the client

1. **Area:** is it fine to store every unit's size in sq ft, with sq yd shown on screen?
2. **Sharing costs by size:** is that fair for this client? Shops may be priced differently.
3. **Wages** are shared over the whole project. If two blocks are built at different times, should attendance say which block?
4. **`Booked`:** does he need a separate `Booked` step, or does a unit go straight to `Sold`?
