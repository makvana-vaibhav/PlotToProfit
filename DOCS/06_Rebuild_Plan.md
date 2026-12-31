# PlotToProfit v2: rebuild plan

*Draft 2, 31 December 2026. Approved by the developer, with 3D and blueprint views added. This file is the contract for the build: the database, the API and the screens all follow the names written here.*

## 1. What changes and why

Version 1 starts at a **project**, and the land is a few columns on it. That can't answer what a builder really asks:

- "I bought 4,000 sq yd and I'm building on 1,500. How much is left for later?"
- "Are the land papers complete?"
- "Which government approvals do I have, and which are still waiting?"
- "Block A has 2BHK flats and Block B has 3BHK. Floor 3 has 2 flats and floor 4 has 4."
- "My accountant should enter the money, not me."
- "Show me what it will look like."

So version 2 follows the real order: **land, then projects on part of it, then buildings, then units.**

```
Land  (seller, price, size, papers)
 └─ Project  (uses part of the land; another project can use the rest later)
     ├─ Approvals  (government permissions, with their papers)
     ├─ Papers     (drawings, plans)
     └─ Building   (Block A, Block B…: planned, under construction or completed)
         └─ Unit   (flat, shop, office or row house; any size, any mix on a floor)
             └─ Sale → payments received
```

**What stays:** worker payments are not a cost; balances, cost and profit are always worked out and never stored; each builder's data is private; no quotations; no machines.

## 2. Roles

| Role | Can do |
|---|---|
| **Builder** | Everything. Only the builder sees profit, deletes things, manages users, land, projects, buildings and units, and makes or changes a sale. |
| **Accountant** (new) | Works on all of the builder's projects. Adds and edits purchases, expenses, worker payments, buyer payments and funds; fills in the rate of material the supervisor received; updates approvals and their papers. Sees costs, sales and balances. **Never sees profit**, and deletes nothing. |
| **Supervisor** | One project. Marks attendance and records **material received** (what, how much, from whom: no rate). Sees the units, the 3D view and the drawings. **Never sees any money.** |

The builder adds accountants and supervisors under Users.

Changed from version 1: a supervisor no longer enters rates, expenses or advances. The accountant or builder does.

## 3. Modules

### M1. Land
- Name, seller and phone, location, survey number, area (sq yd), price, other charges (stamp duty, registration, brokerage), purchase date, notes.
- **Papers checklist**, filled in when the land is added: Sale deed, 7/12 and 8A extract, Title clearance report, NA order, Property tax receipt, Seller's ID proof. Each can hold a file and be ticked "checked". Papers can be added or removed. The app keeps the papers; it gives no legal advice.
- **Used and left** are worked out from the projects on the land.

### M2. Project
- Picks a land and how much of it to use. It can't use more than what is left.
- **Land cost of the project** = (price + other charges) × area used ÷ land area.

### M3. Buildings and units
- A project is `Row Houses`, a `Residential Complex`, a `Commercial Building` or `Commercial + Residential`.
- It has one or more buildings: `Residential Block`, `Commercial Block`, `Commercial + Residential` (shops or offices below, flats above) or `Row Houses`.
- When a project has both shops or offices and flats or houses, its overview and the unit cost report compare the two parts: area, cost, sales value, price per sq ft and profit.
- `FloorCount` counts the ground floor: G+4 is 5, and its floors are 0 to 4. For row houses it is the storeys of each house, and the units have no floor.
- `FloorsBuilt` and `Status` (Planned, Under Construction, Completed) show progress. In 3D, what isn't built yet is drawn as a blueprint outline.
- **Layout builder:** every floor has its own rows of *how many × kind × configuration × area × asking price*, for example "2 × Flat, 3BHK, 1,400 sq ft". A floor can be copied to others. The numbers and a 3D preview show while typing. Saving makes the building and its units together, or nothing.
- Numbers: `A-203` = Block A, floor 2, flat 3. Row houses: `RH-01`. All can be changed.

### M4. Government approvals
- A checklist is filled in when a project or land is added, and can be changed. It uses the names common in Gujarat:
  - **Land:** NA permission.
  - **Every project:** Development permission (plan approval), RERA registration, Electricity connection, Water and drainage connection, BU permission.
  - **Every type except row houses also:** Fire NOC, Lift licence, Environment clearance.
- Status: Not Applied, Applied, Approved or Rejected, with authority, dates, number, valid till, notes and papers.
- The fee is an ordinary expense in the category `Approvals`, so it is never counted twice.

### M5. Money
- A purchase or expense belongs to a project and, optionally, to **one building or one unit**.
- **Funds:** own money put in or taken out, loans received, repaid, and interest. These are cash, **not unit costs**.
- **Cash in hand** = own money in − out + loans received − repaid − interest + received from buyers − land − purchases − expenses − worker payments. It assumes that what was bought has been paid for.

### M6. Selling and M7. Reports
As in version 1. The sale price starts at the unit's asking price. New: a **cash** report.

## 4. Unit cost

```
Unit cost = its own costs
          + its share of its building's costs   (area ÷ total area of the building's units)
          + its share of the project's costs    (area ÷ total area of the project's units)
```

The project's costs are its land cost, purchases and expenses tagged to no building and no unit, and all wages. The four groups (Land, Materials, Labour, Other) stay.

**Test case.** Project land cost ₹30,00,000, common expenses ₹2,00,000, wages ₹8,00,000: ₹40,00,000 over 10,000 sq ft. Block A has 6,000 sq ft and its own lift, ₹5,00,000. A 1,000 sq ft flat in Block A with ₹50,000 of its own tiles costs 50,000 + 83,333.33 + 4,00,000 = **₹5,33,333.33**. The version 1 case (RH-07: cost ₹11,50,000, profit ₹4,50,000) must still hold.

## 5. Database: 17 tables

`CreatedAt` is on every table. Names are unique per owner, as shown.

**New**

| Table | Columns |
|---|---|
| **Lands** | LandId, BuilderId, LandName (150, unique per builder), SellerName (150)?, SellerPhone (15)?, Location (300)?, SurveyNumber (50)?, AreaSqYd > 0, Price ≥ 0, OtherCharges ≥ 0, PurchaseDate?, Notes (500)? |
| **Buildings** | BuildingId, ProjectId, BuildingName (50, unique per project), BuildingType, FloorCount 1–200, FloorsBuilt 0–FloorCount, Status |
| **Approvals** | ApprovalId, LandId? or ProjectId? (exactly one), ApprovalName (100), Authority (150)?, Status, AppliedDate?, ApprovedDate?, ApprovalNumber (50)?, ValidTill?, Notes (255)? |
| **Documents** | DocumentId, LandId? or ProjectId? or ApprovalId? (exactly one), Title (100), IsVerified, FileName (200)?, StoredName (100)?, ContentType (100)?, FileSize? |
| **Funds** | FundId, BuilderId, EntryDate, EntryType (`Own Money In`, `Own Money Out`, `Loan Received`, `Loan Repaid`, `Loan Interest`), PartyName (150)?, Amount > 0, Notes (255)? |

**Changed**

| Table | Change |
|---|---|
| **Projects** | Out: the four land columns. In: LandId, LandAreaUsedSqYd > 0 |
| **Units** | Out: Wing. In: BuildingId, Configuration (30)?, AskingPrice? |
| **MaterialPurchases** | In: BuildingId?. Rate may be empty until the bill comes; Amount is then empty and counts as 0 |
| **Expenses** | In: BuildingId? |
| **Users** | Role gains `Accountant`. In: BuilderId? (empty for a builder, filled for the others) |

- A purchase or expense has a BuildingId **or** a UnitId, never both. Reads return the unit's building.
- Every procedure keeps the required `@BuilderId`, and every new one gets a check in `run_second_builder`.
- `Upgrades/4_LandAndBuildings.sql` moves an existing database over with nothing lost: each project gets a land of its own, each wing becomes a building, and unit costs stay the same to the paisa.
- Files are kept in a folder outside the web root (`Uploads:Folder`; a Docker volume on the server) under a random name. Only PDF, JPG, PNG and WebP, up to 5 MB, checked by content.

## 6. API

JSON is camelCase of the names above. Every write returns `{ success, message, id }`. B = Builder, A = Accountant, S = Supervisor (own project only).

| Endpoint | Who | Notes |
|---|---|---|
| `GET /lands`, `GET /lands/{id}` | B, A | + totalCost, usedSqYd, leftSqYd, projectCount, papersTotal, papersVerified |
| `POST, PUT, DELETE /lands` | B | |
| `GET /projects`, `/{id}` | B, A, S | projectId, projectName, projectType, location, landId, landName, landAreaSqYd, landAreaUsedSqYd, landCost, startDate, status, buildingCount, unitCount, availableCount, bookedCount, soldCount, totalAreaSqFt, approvalsTotal, approvalsApproved. landCost is empty for S |
| `POST, PUT, DELETE /projects` | B | projectName, projectType, location, landId, landAreaUsedSqYd, startDate, status |
| `GET /buildings?projectId=`, `/{id}` | B, A, S | the columns + projectName, unitCount, availableCount, bookedCount, soldCount, totalAreaSqFt |
| `POST /buildings` | B | the columns + `units: [{ unitNumber, unitType, configuration, floorNumber, areaSqFt, askingPrice }]` (0 to 500): all or nothing |
| `PUT, DELETE /buildings/{id}` | B | Delete also removes its units, unless one has costs or a sale |
| `GET /units?projectId=&buildingId=&status=`, `/{id}` | B, A, S | + buildingId, buildingName, configuration, askingPrice, buildingShare. S: no money. A: no profit |
| `POST /units`, `PUT /units/{id}` | B | buildingId, unitNumber, unitType, configuration, floorNumber, areaSqFt, askingPrice |
| `POST /units/many` | B | `{ buildingId, units: [...] }`. Replaces `/units/bulk`, which is removed |
| `PUT /units/many` | B | `{ projectId, unitIds, unitType, configuration, floorNumber, areaSqFt, askingPrice }`; empty = keep |
| `PUT /units/{id}/status`, `DELETE /units/{id}` | B | |
| `GET /approvals?projectId=&landId=&status=`, `/{id}` | B, A | + projectName, landName, documentCount |
| `POST, PUT /approvals` | B, A | |
| `DELETE /approvals/{id}` | B | |
| `GET /documents?landId=` or `projectId=` or `approvalId=` | B, A; S for the papers of own project | documentId, landId, projectId, approvalId, title, isVerified, fileName, contentType, fileSize, createdAt |
| `POST /documents`, `PUT /documents/{id}` | B, A | `{ landId or projectId or approvalId, title }`; `{ title, isVerified }` |
| `POST /documents/{id}/file` (multipart `file`), `GET /documents/{id}/file` | B, A; S may GET own project's | |
| `DELETE /documents/{id}` | B | the row and its file |
| `/purchases` | GET B, A, S; POST B, A, S; PUT B, A; DELETE B | + buildingId, buildingName; filters `buildingId`, `needsRate=true`. S sends no rate, and gets rate and amount empty |
| `/expenses` | GET, POST, PUT B, A; DELETE B | + buildingId, buildingName, filter `buildingId` |
| `/materials`, `/workers` | GET B, A, S; the rest B | dailyWage is empty for S |
| `/attendance` | as before; A may read | S gets no wages |
| `/worker-payments` | GET, POST B, A; DELETE B | |
| `/sales` | GET B, A; the rest B | |
| `/sales/{id}/payments` | GET, POST B, A; delete B | |
| `/funds?from=&to=&entryType=` | GET, POST, PUT B, A; DELETE B | |
| `GET /reports/cash` | B, A | one object: ownMoneyIn, ownMoneyOut, loansReceived, loansRepaid, loanInterest, buyerReceipts, landPaid, purchases, expenses, workerPayments, cashInHand, loanBalance |
| `/reports/materials`, `/worker-dues`, `/buyer-dues` | B, A | |
| `/reports/dashboard`, `/project-cost`, `/unit-cost` | B | |
| `/users` | B | `role`: Accountant or Supervisor; projectId only for a supervisor |

## 7. 3D and blueprint views

**The idea: an architect's scale model on a drafting table.** It fits the "brick and ledger" look: a paper-white model whose units fill in with ochre (booked) and brick (sold). One switch turns the same model into a **blueprint**: white lines on deep blue.

| View | Where | What it does |
|---|---|---|
| **Site model** | Project → 3D view | All the buildings on their plot. Orbit, zoom, tap a unit to see and open it. Floors rise one by one when it opens. A slider lifts the floors apart, and one floor can be shown alone. Floors not built yet are outlines. |
| **Blueprint** | the same, switched | The model in white line on blue. |
| **Floor plan** | the same, "Floor plan" | A 2D blueprint of one floor: every unit to scale with the rooms its configuration implies, its number and area, a corridor, stairs and lift, dimensions and a title block. |
| **Live preview** | the layout builder | The model grows while the floors are being typed. |
| **Land plan** | Land details | The plot, with each project's share and what is left. |
| **Landing page** | `/` | The plot-to-profit story told with the 3D model. |

- The drawings are **worked out from the unit data, for illustration**. They are not approved plans, and the screen says so. The real drawings are uploaded as papers.
- One library is added, `three`, loaded only when a 3D view opens.
- It works by touch, stops moving with "reduce motion", and falls back to the flat drawing where there is no WebGL. The unit wall and tables stay, so nothing can be reached only through 3D.

## 8. Phases

| Phase | Build |
|---|---|
| 1 | Database, upgrade script, API and API tests |
| 2 | 3D, blueprint and floor plan components |
| 3 | Screens: land, projects, layout builder, approvals, funds, users, the accountant's screens, the supervisor's changes |
| 4 | Landing page, UI tests, documents, review |

**Later, if there is time:** work plan with dates, daily notes with photos, quality checks, contacts, handover and complaints, rent.

## 9. Decisions taken

The developer approved the plan without answering these, so the recommended answers were used:

1. Existing data is moved over, not deleted.
2. Flats are numbered `A-203`; every number can be changed.
3. An accountant sees all of the builder's projects.
4. The approvals list uses Gujarat's names.
5. Work plan, daily photos and handover come later.
