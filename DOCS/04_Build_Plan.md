# PlotToProfit: build plan

*Version 1, 14 December 2026. Based on [03_Database_Dictionary.md](03_Database_Dictionary.md) draft 2: 11 tables.*

This plan builds PlotToProfit **the same way BuildTrack was built**, and keeps it simple, as a college project.

**Reference code.** BuildTrack is the reference. Whenever this plan says "like BuildTrack", open that file in `../BuildTrack` and follow its pattern:
- folder names;
- comments;
- stored procedure shape;
- controller and repository style.

## The steps, in order
1. Functionality, screens and flows (this document).
2. Database: create the tables, then the stored procedures.
3. Local SQL Server in Docker: set it up and run all the scripts.
4. Backend API, written like BuildTrack's.
5. Test the API.
6. Frontend with a good, simple UI, using the design skills.
7. Landing page.
8. Test everything locally.
9. Docker files for hosting.
10. Hosting on the BuildTrack server. This is done later, from the developer's Mac; see section 12.

Each phase ends with a checkpoint: run its checks, commit, push, then stop and wait for the developer to say go (section 13).

---

## 1. Roles

| Role | Device | What they do |
|---|---|---|
| **Builder** (owner) | Mostly computer, sometimes phone | Everything: projects, land, units, materials, workers, wages, sales, reports, users |
| **Supervisor** | Phone, on site | Only for the one project assigned to them: marks attendance, enters material purchases and expenses, gives advances, sees the project's units and workers. **Never sees sales, prices or profit.** |

**One account is seeded at setup:** a Builder login for local testing. Its password is changed on the server.

**Other builders sign up** (S29) with their name, mobile number, email and a password, and type the code we email them. Each one starts with an empty account and sees only their own projects, workers, materials, quotations and supervisors. **Supervisors don't sign up:** their builder adds them under Users.

---

## 2. Screens (30)

| # | Screen | Route | Role | What it does |
|---|---|---|---|---|
| S1 | Landing page | `/` | Public | Explains the product and links to sign up and login (section 9) |
| S2 | Login | `/login` | Public | Phone number and password; goes to the dashboard for that role |
| S3 | Dashboard | `/builder` | Builder | Totals across projects: amount spent, sales value, received, buyer dues, worker dues, profit on sold units. One card per project. |
| S4 | Projects | `/builder/projects` | Builder | Project list. Add or edit a project **with its land details** in one form. |
| S5 | Project details | `/builder/projects/:id` | Builder | The hub for one project, with these tabs: **Overview** (cost by Land, Materials, Labour, Other; sales; profit), **Units**, **Purchases**, **Expenses**, **Attendance**, **Sales** |
| S6 | Units (tab in S5) | `/builder/projects/:id?tab=units` | Builder | A grid of unit tiles coloured by status (Available, Booked, Sold). Add one unit, or many at once ("RH-01 to RH-20, 1,000 sq ft") |
| S7 | Unit details | `/builder/units/:id` | Builder | Its own costs (list), its share of the common costs, total cost, the sale and payments, and profit |
| S8 | Materials | `/builder/materials` | Builder | The list of materials and how each is measured |
| S9 | Purchases | `/builder/purchases` | Builder | All purchases, filtered by project, material and dates. Add or edit; the amount updates live as quantity and rate are typed. |
| S10 | Expenses | `/builder/expenses` | Builder | All expenses with filters, plus add and edit |
| S11 | Workers | `/builder/workers` | Builder | List, add, edit, deactivate |
| S12 | Worker details | `/builder/workers/:id` | Builder | Attendance history, payments, earned − paid = balance |
| S13 | Attendance | `/builder/attendance` | Builder | Pick a project and date, then mark everyone (the same component as S20) |
| S14 | Wages | `/builder/wages` | Builder | Each worker's earned, paid and balance for a date range. **Pay** opens a small form that adds a WorkerPayment. |
| S15 | Sales | `/builder/sales` | Builder | All sales with buyer balance. **New sale**: pick an available unit, then enter the buyer details and price. |
| S16 | Sale details | `/builder/sales/:id` | Builder | Buyer, price, payments received and balance. **Add payment** and **Mark as sold** buttons. |
| S17 | Reports | `/builder/reports` | Builder | Five reports (section 5.4). Each one prints and exports to CSV. |
| S18 | Users | `/builder/users` | Builder | Supervisor accounts: add, assign a project, activate or deactivate, reset password |
| S19 | Supervisor home | `/supervisor` | Supervisor | Their project, today's attendance count, and big buttons for the four jobs below |
| S20 | Mark attendance | `/supervisor/attendance` | Supervisor | Today's sheet: every active worker with Present, Half Day or Absent |
| S21 | Add purchase | `/supervisor/purchase` | Supervisor | Material, quantity, rate (live amount), supplier, and the unit if it was for one unit. Shows today's entries below. |
| S22 | Add expense | `/supervisor/expense` | Supervisor | Category, description, amount, paid to, and optionally the unit |
| S23 | Give advance | `/supervisor/advance` | Supervisor | Pick a worker (shows their balance), enter the amount |
| S24 | My project | `/supervisor/project` | Supervisor | Read-only: the project's units (number, type, size, status) and workers. No prices. |
| S25 | Profile | `/profile` | Both | Name, phone and email; add or change the email (with a code); change password |
| S26 | Quotations | `/builder/quotations` | Builder | Estimates made before a project starts: search, filter by status (Draft, Approved, Converted), expected investment and profit |
| S27 | Quotation form | `/builder/quotations/new`, `/builder/quotations/:id/edit` | Builder | Land, unit groups (type, prefix, count, size, expected price), estimated costs by Material, Labour, Contractor and Other, contingency %. The estimate works itself out while typing. |
| S28 | Quotation details | `/builder/quotations/:id` | Builder | The full summary: investment, sales, profit or loss, where the money goes, unit-wise cost and profit, every cost line. **Print / PDF**, Approve, **Make it a project**, Edit, Delete |
| S29 | Sign up | `/signup` | Public | A new builder makes their own account: name, mobile number, email, password; then the 6-digit code from the email. They go straight to their empty dashboard. |
| S30 | Forgot password | `/forgot-password` | Public | Type your email, then the code sent to it and a new password. It never says whether an email has an account. |

**Also included:**
- a "page not found" screen;
- a check on every route that sends a wrong role to its own home page, like BuildTrack's `RequireRole`.

**Menus**
- **Builder:** Dashboard · Projects · Quotations · Purchases · Expenses · Workers · Attendance · Wages · Sales · Reports · More (Materials, Users, Profile)
- **Supervisor:** Home · Attendance · Purchase · Expense · Advance. On phones this is a bottom tab bar, like BuildTrack's driver and supervisor menu.

---

## 3. Main flows

**F1. Setting up a project (builder, once)**
1. Log in.
2. **Projects → Add**: name, type, location, and the land (owner, area in sq yd, price, purchase date).
3. Open the project → **Units → Add many**: prefix "RH-", from 1 to 20, type Row House, 1,000 sq ft.
4. **Materials**: check the seeded list (cement, bricks, sand…) and add any that are missing.
5. **Workers → Add**: name, skill, daily wage.
6. **Users → Add supervisor**: name, phone, password, project.

**F2. A day on site (supervisor, daily)**
1. Log in on the phone. Home shows the project.
2. **Attendance**: tap Present, Half Day or Absent for each worker, then Save. Each day's wage is worked out by the database.
3. **Purchase**: a cement delivery, 200 bags at ₹380, for the whole project (no unit).
4. **Expense**: POP work for RH-07, ₹45,000, paid to Ramesh, unit RH-07.
5. **Advance**: ₹500 to a worker. Their new balance shows straight away.

**F3. Paying workers (builder, weekly)**
1. **Wages**: pick the week. Each row shows earned (from attendance), paid (advances and wages) and balance.
2. **Pay** on a row: the amount starts at the balance. Save. The balance becomes 0.

**F4. Selling a unit (builder)**
1. **Sales → New sale**: pick RH-07 (only Available units are listed). Enter the buyer's name, phone and address, the sale date and the price. The unit becomes **Booked**.
2. **Sale details → Add payment** each time money comes in: date, amount, mode, reference. The balance updates.
3. When the sale deed is registered: **Mark as sold**. The unit becomes **Sold**.

**F5. Seeing the result (builder)**
- **Unit details** or **Reports → Unit cost & profit**:
  - RH-07's own costs, its share of the common costs, total cost, sale price and **profit**.
- **Dashboard** and **Reports → Project cost**:
  - the whole project: Land, Materials, Labour and Other costs, sales, money received, and profit on the units sold.

**F6. A quotation before the project (builder, added after draft 2)**
1. **Quotations → New quotation**: name, type, location, the land area and its expected cost.
2. **Units to build**: one group per kind of unit, e.g. Flat, prefix "A-", 9 flats of 1,000 sq ft at ₹30,00,000 each.
3. **Estimated costs**: lines under Materials, Labour, Contractor charges and Other expenses (quantity × rate), and the contingency %.
   The estimate beside the form updates while typing: construction cost, other expenses, contingency, total investment, expected sales and profit or loss, and each unit group's cost and profit.
4. **Save**. The quotation page shows the full summary. **Print / PDF** prints it with a letterhead, or saves it as a PDF.
5. Edit it as often as needed, then **Approve**.
6. **Make it a project**: confirm the name and the land price actually paid. The project and its units are created; the estimated costs are **not** copied.
   The project page then shows the estimate beside what has really been spent. The quotation is **Converted** and can no longer be edited.

---

## 4. Business rules

| Rule | How |
|---|---|
| Purchase amount | `Amount = Quantity × Rate`, a computed column in the table |
| Wage for a day | `WageEarned` is a computed column: Present = DailyWage, Half Day = DailyWage ÷ 2, Absent = 0. DailyWage is copied from the worker when the day is marked, so a later pay rise doesn't change old days. |
| One attendance per worker per day | Unique (WorkerId, AttendanceDate). Saving the sheet again updates the day (upsert). |
| Unit numbers | Unique within a project |
| Selling | Only an `Available` unit can be sold. Saving a sale sets the unit to `Booked`. **Mark as sold** sets it to `Sold`. Deleting a sale (only allowed with no payments) sets the unit back to `Available`. |
| A unit can be sold once | Unique UnitId in Sales |
| Dates | No date in the future: purchases, expenses, attendance, payments, sales. Like BuildTrack's `NotInFuture`. |
| Amounts | Greater than 0 |
| Deleting | A record that is used elsewhere can't be deleted. Example: a worker with attendance. The database refuses, and the API turns the error into a friendly message (BuildTrack's `DbErrorMessageMapper`). Workers and users are **deactivated** instead. |
| Supervisor scope | The login token carries the supervisor's `projectId`. Every controller forces that project for a supervisor, whatever the request says. Supervisors can **add** and **view**; only the builder edits and deletes. |
| Indian format | ₹12,50,000 with Indian grouping; dates shown as dd-mm-yyyy. The server works in India time, like BuildTrack's `AppClock`. |

### 4.1 Cost and profit (the key calculation)

For a project P:
- **Common cost of P**:
  - `LandPrice`;
  - plus the purchases with no unit;
  - plus the expenses with no unit;
  - plus all `WageEarned` in P.
- **Weight of unit U**: `U.AreaSqFt ÷ the total AreaSqFt of all units in P`. If the total is 0, use NULLIF so nothing divides by zero.

For a unit U, split into four groups (requirement K-3):

| Group | What it adds up |
|---|---|
| Land | (LandPrice + common expenses in category `Land Charges`) × weight |
| Materials | U's own purchases + common purchases × weight |
| Labour | all wages of P × weight |
| Other | U's own expenses that are not `Land Charges` + common expenses that are not `Land Charges` × weight. U's own `Land Charges` expenses (rare) go to Land. |

**Total cost** = Land + Materials + Labour + Other.

**Profit** = SalePrice − total cost, only for units that are Booked or Sold.

Write this **once**, as an inline table-valued function `dbo.fnUnitCosts(@ProjectId)`. It returns one row per unit: UnitId, LandCost, MaterialCost, LabourCost, OtherCost, TotalCost. The unit, report and dashboard procedures all use it, like BuildTrack's single `fnDayWage`.

**Test case.** The API tests (section 7) must reproduce the example in the dictionary:
- 20 units of 1,000 sq ft;
- ₹2,00,00,000 of common cost;
- RH-07 with ₹1,50,000 of its own costs, sold for ₹16,00,000.

The expected result is a total cost of ₹11,50,000 and a profit of ₹4,50,000.

---

## 5. Database

### 5.1 Folder layout (same as `BuildTrackDB/`)

```
PlotToProfitDB/
├── README.md              how to set up, like BuildTrackDB/README.md
├── docker-compose.yml     local SQL Server (section 6)
├── CreateDatabase.sql     creates PlotToProfitDB
├── deploy.sh              runs one folder of scripts in number order (copy BuildTrack's)
├── Tables/                01_Projects.sql … 11_SalePayments.sql
├── Functions/             1_fnUnitCosts.sql
├── Procedures/            1_spProjectsManage.sql … 29_spReportBuyerDues.sql
└── SampleData/            1_InsertMasterData.sql: the starting materials and the first Builder user
```

### 5.2 Tables
These are exactly the 11 tables and columns in `03_Database_Dictionary.md`, created in this order:

Projects → Users → Units → Materials → MaterialPurchases → Expenses → Workers → Attendance → WorkerPayments → Sales → SalePayments

**Script style.** Write each one like BuildTrack's `Tables/08_Workers.sql`:
- one `CREATE TABLE dbo.X` per file;
- `IDENTITY` primary keys;
- `CHECK` constraints for fixed lists;
- `DEFAULT (SYSUTCDATETIME())` for `CreatedAt`;
- a short comment above any table with a rule that needs explaining.

**Computed columns:**
- `MaterialPurchases.Amount AS (Quantity * Rate) PERSISTED`;
- `Attendance.WageEarned AS (CASE Status WHEN 'Present' THEN DailyWage WHEN 'Half Day' THEN DailyWage / 2 ELSE 0 END) PERSISTED`.

### 5.3 Stored procedures: two per table
This is the same pattern as BuildTrack. See `BuildTrackDB/Procedures/16_spWorkersManage.sql` and `17_spWorkersGet.sql`.

- **`spXManage`** has an `@Action` parameter of `'INSERT'`, `'UPDATE'` or `'DELETE'`, plus one parameter per column.
  - It runs inside `BEGIN TRY … BEGIN CATCH`.
  - It always returns one row: `Success` (1 or 0), `Message` and `Id`.
- **`spXGet`** takes optional filter parameters (`@XId = NULL` and so on).
  - It returns rows with the names of linked records joined in, such as ProjectName and MaterialName.

| # | Procedure | Notes |
|---|---|---|
| 1, 2 | spProjectsManage, spProjectsGet | |
| 3, 4 | spUsersManage, spUsersGet | Extra action `'PASSWORD'` sets a new hash. Get **never** returns PasswordHash. |
| 5 | spLogin | Returns the user, hash, role and builder for one phone number. Used only by AuthController. |
| 34 | spSignUp | Makes a new builder's login and gives them the starting materials. |
| 35 | spAccountGet | One login by id, to check the login token on every request. |
| 36 | spEmailCodeCreate | Saves a new emailed code (its hash) and keeps to the limits: one a minute, 5 an hour. |
| 37 | spEmailCodeUse | Checks a code and uses it up. Called by 34, 38 and 39. |
| 38 | spPasswordReset | Sets a new password with a code. |
| 39 | spEmailSet | Adds or changes your own email with a code. |
| 6, 7 | spUnitsManage, spUnitsGet | Extra actions: `'BULK'` (@Prefix, @FromNumber, @ToNumber, a WHILE loop), `'MANY'` (a JSON list of units, each with its own number, wing, floor and area: a whole building), `'EDITMANY'` (a JSON list of unit ids; only the values sent change) and `'STATUS'`. Get joins `fnUnitCosts` and Sales so it can show cost, price and profit. |
| 8, 9 | spMaterialsManage, spMaterialsGet | |
| 10, 11 | spMaterialPurchasesManage, spMaterialPurchasesGet | Filters: project, unit, material, from and to dates |
| 12, 13 | spExpensesManage, spExpensesGet | Filters: project, unit, category, dates |
| 14, 15 | spWorkersManage, spWorkersGet | |
| 16, 17 | spAttendanceManage, spAttendanceGet | Manage `'SAVE'` = upsert one worker's day. Get with project + date returns **the sheet**: every active worker, today's status, and "marked at another project" when it applies. |
| 18, 19 | spWorkerPaymentsManage, spWorkerPaymentsGet | |
| 20, 21 | spSalesManage, spSalesGet | INSERT checks the unit is Available, then sets it Booked. DELETE refuses if payments exist, otherwise sets the unit back to Available. Get returns the price, received and balance. |
| 22, 23 | spSalePaymentsManage, spSalePaymentsGet | |
| 24 | spDashboardGet | One row per project with the totals for S3 |
| 25 | spReportProjectCost | Land, Materials, Labour, Other, Total; units by status; sales; received; profit |
| 26 | spReportUnitCost | Every unit of a project with its cost groups, price and profit (uses fnUnitCosts) |
| 27 | spReportMaterials | Per material for a project and date range: total quantity, total amount |
| 28 | spReportWorkerDues | Per worker: earned, paid, balance (optional dates) |
| 29 | spReportBuyerDues | Per sale: buyer, unit, price, received, balance |

### 5.4 Reports (S17)
- **R1** Project cost summary (spReportProjectCost).
- **R2** Unit cost and profit (spReportUnitCost).
- **R3** Materials bought (spReportMaterials).
- **R4** Worker dues (spReportWorkerDues).
- **R5** Buyer dues (spReportBuyerDues).

### 5.5 Sample data
`SampleData/1_InsertMasterData.sql` adds two things:
- **The starting materials:** cement (Bag), bricks (Piece), sand (Brass), *kapchi* (Brass), steel (Kg), tiles (Box), POP (Bag), bathroom fittings (Piece), paint (Litre).
- **One Builder user:** phone `9999999999`, password `Builder@123`. Store it as a **BCrypt hash** made with the same BCrypt.Net library the API uses. Never store it as plain text.

Write a **separate demo-data script**, `SampleData/2_DemoProject.sql`. It creates the dictionary's example project (20 row houses plus some purchases, wages and one sale) so every screen has something to show. It is for local use only, never the server.

---

## 6. Local setup (Docker)

| What | Value |
|---|---|
| SQL Server | `PlotToProfitDB/docker-compose.yml`: `mcr.microsoft.com/mssql/server:2022-latest`. Container `plottoprofit-sqlserver`. Host port **1434** (so it never clashes with BuildTrack's 1433). SA password `PlotToProfit@Local1`. `TZ: Asia/Kolkata`. A named volume for data. On Apple Silicon add `platform: linux/amd64`, like BuildTrack's file. |
| Running scripts | Use `sqlcmd` **inside the container** (`docker exec plottoprofit-sqlserver /opt/mssql-tools18/bin/sqlcmd … -C`), with the PlotToProfitDB folder mounted read-only at `/scripts`. Then nothing needs installing on the computer. On Windows, run the steps from Git Bash, or also write a `setup.ps1`. |
| API | `http://localhost:5041`, with Swagger at `/swagger` |
| Frontend | Vite on `http://localhost:5174`. The `/api` proxy goes to 5041, like BuildTrack's `vite.config.js`. |
| Config | `appsettings.json.example` and `appsettings.Development.json.example` are committed. The real `appsettings*.json` files are git-ignored, exactly like BuildTrack. |

**Setup order** (write it into `PlotToProfitDB/README.md`):
1. `docker compose up -d`
2. Run `CreateDatabase.sql`
3. Run the Tables folder
4. Run the Functions folder
5. Run the Procedures folder
6. Run SampleData 1, then 2

---

## 7. Backend (same shape as `backend/BuildTrack.API`)

```
backend/
├── PlotToProfit.slnx
└── PlotToProfit.API/
    ├── Program.cs                 JWT, Swagger (password-protected in production), CORS, error middleware: copy BuildTrack's and rename
    ├── Configuration/             JwtSettings, SwaggerSettings
    ├── Controllers/               ApiControllerBase + one controller per area (below)
    ├── Data/                      PlotToProfitDbContext: only used to call procedures
    ├── Helpers/                   AppClock, DbErrorMessageMapper, NotInFutureAttribute, ValidationMessages
    ├── Middleware/                ErrorHandlingMiddleware, SwaggerBasicAuthMiddleware
    ├── Models/Requests/           one request class per form, with [Required], [Range] and so on
    ├── Models/Responses/          one row class per procedure result, plus ManageResult
    ├── Repositories/              RepositoryBase (QueryAsync and QueryFirstAsync) + I…Repository and …Repository pairs
    ├── Services/                  TokenService (JWT with sub, role, name, projectId)
    ├── Dockerfile
    └── appsettings*.json.example
```

**Packages.** Use the same ones as BuildTrack: EF Core SqlServer (SqlQuery only), JwtBearer, BCrypt.Net-Next and Swashbuckle, on .NET 10.

### Controllers and endpoints

| Controller | Endpoints | Who |
|---|---|---|
| Auth | `POST /api/auth/login`, `POST /api/auth/signup/code` then `POST /api/auth/signup` (a new builder; logs them in), `POST /api/auth/forgot-password/code` then `POST /api/auth/forgot-password`, `POST /api/auth/my-email/code` then `POST /api/auth/my-email`, `GET /api/auth/me`, `POST /api/auth/change-password` | Everyone |
| Health | `GET /api/health` | Public |
| Users | `GET/POST/PUT/DELETE /api/users`, `PUT /api/users/{id}/password` | Builder |
| Projects | `GET /api/projects`, `GET /api/projects/{id}`, `POST`, `PUT`, `DELETE` | Builder. A supervisor can GET their own project only. |
| Units | `GET /api/units?projectId=`, `GET /api/units/{id}`, `POST`, `POST /api/units/bulk`, `POST /api/units/many`, `PUT /api/units/many`, `PUT`, `PUT /api/units/{id}/status`, `DELETE` | Builder. A supervisor can GET without prices. |
| Materials | `GET/POST/PUT/DELETE /api/materials` | Builder; a supervisor can GET |
| Purchases | `GET /api/purchases?projectId=&unitId=&materialId=&from=&to=`, `POST`, `PUT`, `DELETE` | A supervisor can GET and POST for their own project only |
| Expenses | same shape as Purchases | same |
| Workers | `GET/POST/PUT/DELETE /api/workers`, `GET /api/workers/{id}` | Builder; a supervisor can GET |
| Attendance | `GET /api/attendance/sheet?projectId=&date=`, `POST /api/attendance/sheet`, `GET /api/attendance?workerId=&from=&to=` | A supervisor uses their own project |
| WorkerPayments | `GET /api/worker-payments?workerId=&from=&to=`, `POST`, `DELETE` | A supervisor can POST an `Advance` only |
| Sales | `GET /api/sales`, `GET /api/sales/{id}`, `POST`, `PUT`, `DELETE`, `GET/POST /api/sales/{id}/payments`, `DELETE /api/sale-payments/{id}` | Builder |
| Quotations | `GET /api/quotations?status=&projectId=`, `GET /api/quotations/{id}` (with its units and cost lines), `POST`, `PUT`, `PUT /api/quotations/{id}/status`, `POST /api/quotations/{id}/convert`, `DELETE` | Builder |
| Reports | `GET /api/reports/dashboard`, `/project-cost?projectId=`, `/unit-cost?projectId=`, `/materials?projectId=&from=&to=`, `/worker-dues?from=&to=`, `/buyer-dues?projectId=` | Builder |

**Code style.** Copy it from BuildTrack:
- primary constructors;
- one-line endpoints that call the repository and return `FromResult(...)`;
- `[Authorize(Roles = "...")]` on the class and on each action;
- short comments that explain *why*, not *what*. For example: "A supervisor only gets the workers of their own project."

### API testing (phase 5)
- Write `tests/api-test.sh` (bash + curl + jq), or a small Python script, that works through **F1 to F5** against the local API.
- It must check the numbers, including the cost test case in section 4.1, and the security rules:
  - a supervisor can't see sales;
  - a supervisor can't post to another project;
  - a future date is refused.
- It prints PASS or FAIL per check and exits non-zero on any FAIL.
- Also check every endpoint once in Swagger.

---

## 8. Frontend (same shape as `frontend/` in BuildTrack)

```
frontend/
├── index.html, vite.config.js, package.json, Dockerfile, nginx.conf
└── src/
    ├── main.jsx, App.jsx (routes), styles.css
    ├── components/   AppLayout, RequireRole, Field, Modal, Tabs, Badge, Toast, Status, AttendanceSheet, UnitGrid, Money, StatTile, EmptyState
    ├── lib/          api.js, session.js, format.js (₹ and dates), useLoad.js (with BuildTrack's latest-call guard), menus.js, csv.js
    ├── pages/        Landing.jsx, Login.jsx, SignUp.jsx, ForgotPassword.jsx, Profile.jsx, builder/…, supervisor/…
    └── landing/      landing-page parts and landing.css
```

**Libraries.** Use the same as BuildTrack: React 19, Vite, react-router-dom and lucide-react. Fonts come from `@fontsource`. **Add no UI framework**: write plain CSS with variables, like BuildTrack.

### Look and feel
- **Simple, calm and very clear.** The builder needs to read money at a glance; a supervisor fills a form with one thumb in the sun.
- **Different from BuildTrack.** BuildTrack is grey and safety-yellow "site signage". A suggested direction for PlotToProfit is **"brick and ledger"**:
  - warm off-white paper background and deep ink text;
  - one brick or terracotta accent;
  - green for profit and received money, red for dues and loss;
  - numbers in a tabular figure style so columns line up.
- **Design approval first.** Before building every screen, make the design system and show the developer screenshots of three screens: Dashboard, Project details, Supervisor home. Then write it down as a project skill, `.claude/skills/plottoprofit-ui/SKILL.md`, the same way BuildTrack has `buildtrack-ui`.

**Skills to use.** They are already in `.claude/skills/`:
- `frontend-design`: the visual direction;
- `emil-design-eng`: the small interaction details;
- `choreograph`: groups of elements that move together;
- `animation-performance`: smooth motion;
- `web-interface-guidelines`: a review of every page at the end.

### "Live" feel (simple, not flashy)
- Amounts work out as you type: quantity × rate, the balance after a payment, the new worker balance after an advance.
- Dashboard figures count up once when the page opens.
- Unit tiles change colour smoothly when a unit is booked or sold.
- Search boxes filter lists as you type.
- Saved entries slide into the list straight away, with a toast.
- Loading shows skeleton rows, not spinners.
- Everything respects "reduce motion", like BuildTrack's landing page.

### Phone and computer
- Every screen works on a phone, a tablet and a computer.
- Supervisor screens are designed for phones first: big tap targets and inputs of at least 16px.
- Builder tables scroll sideways on phones, or turn into cards.

---

## 9. Landing page (S1)

Build it **like BuildTrack's landing page** (`frontend/src/landing/` and `pages/Landing.jsx`), with its own story: **plot → building → sold → profit.**

1. **Hero.** An empty plot. As the page scrolls, row houses rise one by one, "SOLD" tags appear, and a profit counter climbs.
2. **The problem.** Paper registers and Excel sheets: what did RH-07 really cost?
3. **How it works.** Five steps, following the client's own words: land → units → materials and workers → sale → profit.
4. **For the builder and the supervisor.** What each one does, with real screens.
5. **Screens.** A few real screenshots or live-looking mock-ups.
6. **Call to action.** Log in.

Load it lazily at `/`. It must be fast on phones, respect "reduce motion", and use only animations of `transform` and `opacity`.

**Optional, after everything else works:** make it installable (PWA), with the manifest, service worker and install pop-up copied from BuildTrack.

---

## 10. Testing locally (phase 8)

- `tests/api-test.sh` passes.
- `tests/ui-smoke.mjs` (Playwright, like BuildTrack's smoke test) logs in as Builder and as Supervisor, opens every screen at phone and computer widths, runs F1 to F5 through the UI, and checks there are no console errors and no "Something went wrong".
- Both tests also run the quotation flow (F6): make a quotation, check the estimate, approve it, make it a project, and check that the project's real costs hold none of the estimate.
- Review every page against the `web-interface-guidelines` skill, and fix what it finds.
- `npm run build` and `dotnet build` both finish with no warnings that matter.

---

## 11. Docker files for hosting (phase 9; create them, don't deploy)

Mirror BuildTrack:
- `backend/PlotToProfit.API/Dockerfile` and `.dockerignore`;
- `frontend/Dockerfile`, `.dockerignore` and `nginx.conf`. nginx serves the app and passes `/api` on to the API; give `/assets` a long cache time.
- A root `docker-compose.yml` with two services:
  - `api`, joined to the external SQL Server network;
  - `frontend` on host port **8081**. BuildTrack uses 8080.
- `.env.example` with `DB_CONNECTION_STRING`, `JWT_SECRET_KEY`, `SWAGGER_USERNAME`, `SWAGGER_PASSWORD`, `SQLSERVER_NETWORK_NAME` and the mail account that sends the codes (`EMAIL_HOST`, `EMAIL_PORT`, `EMAIL_USERNAME`, `EMAIL_PASSWORD`, `EMAIL_FROM`).

Check that `docker compose build` works locally. **Do not** set up a GitHub Actions deploy; hosting is done by hand from the developer's Mac.

## 12. Hosting (done later from the developer's Mac, not on the build device)

On the same server as BuildTrack:
1. **Database.** Create `PlotToProfitDB` in the existing SQL Server container, with its own login `plottoprofit_app` that is db_owner of that database only.
2. **Files.** Copy the code to `~/plottoprofit` and build the two images on the server. Back up the database, then run Tables, Functions, Procedures and SampleData 1 (not 2). Then `docker compose up -d`.
3. **Domain.** Add a public hostname to the existing Cloudflare tunnel, for example `plottoprofit.vaibhavmakvana.in → http://localhost:8081`.
4. **Login.** Change the seeded Builder password on first login.

---

## 13. Phases, checkpoints and commits

| Phase | Done when | Commit message (example) |
|---|---|---|
| 0. Start | Repo cloned, hooks path set, plan read | — |
| 1. Functionality | This plan agreed; questions answered or defaults chosen | "Agree screens, flows and rules" (only if docs change) |
| 2a. Tables | 11 table scripts + CreateDatabase.sql | "Add the database tables" |
| 2b. Function + procedures | fnUnitCosts + 29 procedures | "Add the stored procedures" |
| 3. Local DB | Docker SQL Server running; every script runs clean on a fresh database; sample and demo data loaded | "Add local SQL Server setup and sample data" |
| 4. Backend | Every controller and endpoint in section 7; builds with no errors | Several commits, one per area: "Add projects and units API", … |
| 5. API tested | `tests/api-test.sh` all PASS, including the cost test case | "Add API tests" |
| 6a. Design | Design system + three sample screens approved; `plottoprofit-ui` skill written | "Add the PlotToProfit design system" |
| 6b. Screens | All 25 screens | One commit per group of screens |
| 7. Landing | Landing page done, fast on a phone | "Add the landing page" |
| 8. Local test | Section 10 all green | "Fix issues from local testing" |
| 9. Docker | Docker files + compose; `docker compose build` works | "Add Docker files for hosting" |

**After each phase:**
1. Run its checks.
2. Commit, and **push to `origin main`**.
3. Give a short report: what was built, what was tested, anything skipped.
4. **Stop and wait for the developer to say go.**

**Commits never carry Claude attribution:** no `Co-Authored-By: Claude` line and no "Generated with Claude Code". The repo's `.githooks/commit-msg` hook removes such lines as a safety net.
