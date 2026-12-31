# PlotToProfit: build plan

*Version 1, 14 December 2026; brought up to date for version 2 on 31 December. The database, API and phases of version 2 are in [06_Rebuild_Plan.md](06_Rebuild_Plan.md), and where the two differ, 06 is right. Sections 6 and 13 are kept as they were for version 1.*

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
| **Builder** (owner) | Mostly computer, sometimes phone | Everything: land, projects, buildings, approvals, costs, workers, sales, reports, users |
| **Accountant** | Computer | The money of all the builder's projects: purchases, expenses, wages, buyer payments, funds, and the approvals. **Never sees profit**, and deletes nothing. |
| **Supervisor** | Phone, on site | Only the one project assigned to them: marks attendance, records material received, sees the units, the 3D view and the drawings. **Never sees any money.** |

**One account is seeded at setup:** a Builder login for local testing. Its password is changed on the server.

**Other builders sign up** (S29) with their name, mobile number, email and a password, and type the code we email them. Each one starts with an empty account and sees only their own projects, workers, materials and supervisors. **Accountants and supervisors don't sign up:** their builder adds them under Users.

---

## 2. Screens

`B` is under `/builder` and `A` under `/accountant`: the accountant uses the same pages, without the parts that role may not see.

| # | Screen | Route | Role | What it does |
|---|---|---|---|---|
| S1 | Landing page | `/` | Public | Explains the product with a 3D model, and links to sign up and login (section 9) |
| S2 | Login | `/login` | Public | Phone number and password; goes to the home page of that role |
| S29 | Sign up | `/signup` | Public | Name, mobile number, email, password, then the 6-digit code from the email |
| S30 | Forgot password | `/forgot-password` | Public | Email, code, new password. It never says whether an email has an account |
| S3 | Dashboard | `/builder` | B | Money across projects, one card per project, and "Needs attention": rates missing, approvals waiting or running out, land left |
| S31 | Lands | `/lands` | B, A | Every land with how much is used and left |
| S32 | Land details | `/lands/:id` | B, A | The plot drawn to scale, papers checklist, NA permission, projects on it, "Start a project here" |
| S4 | Projects | `/projects` | B, A | Project list. The form picks a land and how much of it to use |
| S5 | Project details | `/projects/:id` | B, A | Overview, Buildings and units, 3D view, Approvals and papers, Costs, Sales. A new project shows its next step |
| S33 | Layout builder | `/projects/:id/buildings/new` | B | A building floor by floor, every floor with its own units, with a live 3D preview |
| S34 | Add units | `/projects/:id/buildings/:buildingId/units` | B | The same, for a building that is already there |
| S6 | 3D view | `/projects/:id?tab=3d` | B, A | Model, blueprint and floor plans |
| S7 | Unit details | `/units/:id` | B, A | Own costs, share of the building, share of the project, the sale, and profit (builder) |
| S35 | Approvals | `/approvals` | B, A | Every approval of every project, with what is waiting or running out |
| S8 | Materials | `/materials` | B, A | The list of materials |
| S9 | Purchases | `/purchases` | B, A | With filters, and those still waiting for a rate |
| S10 | Expenses | `/expenses` | B, A | With filters |
| S11, S12 | Workers, worker details | `/workers`, `/workers/:id` | B, A | |
| S13 | Attendance | `/attendance` | B, A | Pick a project and date (the accountant only reads) |
| S14 | Wages | `/wages` | B, A | Earned, paid and balance, and **Pay** |
| S15, S16 | Sales, sale details | `/sales`, `/sales/:id` | B, A | The builder sells; both record payments |
| S36 | Funds | `/funds` | B, A | Own money and loans, and how the cash in hand is worked out |
| S17 | Reports | `/reports` | B, A | Section 5.4. The accountant doesn't get the cost and profit reports |
| S18 | Users | `/builder/users` | B | Accountants and supervisors: add, activate, reset password |
| S37 | Accountant home | `/accountant` | A | What needs doing, and cash in hand |
| S19 | Supervisor home | `/supervisor` | Supervisor | Their project, today's attendance and the two jobs below |
| S20 | Mark attendance | `/supervisor/attendance` | Supervisor | Present, Half Day or Absent for every worker |
| S21 | Material received | `/supervisor/material` | Supervisor | What came, how much, from whom. No rate |
| S24 | My project | `/supervisor/project` | Supervisor | Units, 3D view, drawings, workers. No prices |
| S25 | Profile | `/profile` | Everyone | Name, phone, email, password |

S22, S23 (supervisor's expense and advance) and S26 to S28 (quotations) were removed.

**Also included:**
- a "page not found" screen;
- a check on every route that sends a wrong role to its own home page, like BuildTrack's `RequireRole`.

**Menus** are in `frontend/src/lib/menus.js`: down the side on a computer, tabs at the bottom on a phone.

---

## 3. Main flows

**F1. From land to units (builder)**
1. **Land → Add**: name, seller, area, price, charges. Its papers checklist and NA permission are there straight away: upload and tick them.
2. **Start a project here**: name, type, and how much of the land to use. The rest stays free for later.
3. The project shows its approvals. Fill them in as they come.
4. **Add building**: number of floors, then what is on each floor. The 3D preview grows as you type. Save.
5. **Workers → Add**, and **Users → Add** a supervisor and an accountant.
6. When it is time for the next block, add another building, or another project on the land that is left.

**F2. A day on site**
1. The supervisor marks **attendance**. The database works out each day's wage.
2. A cement delivery comes: **Material received**, 200 bags, for the whole project.
3. The bill comes: the accountant sees "1 purchase needs a rate" and fills in ₹380.
4. The accountant enters POP work for RH-07, ₹45,000, tagged to that unit, and the lift of Block A, tagged to that building.

**F3. Paying workers (accountant or builder, weekly)**
1. **Wages**: pick the week. Each row shows earned (from attendance), paid (advances and wages) and balance.
2. **Pay** on a row: the amount starts at the balance. Save. The balance becomes 0.

**F4. Selling a unit (builder)**
1. **Sales → New sale**: pick RH-07 (only Available units are listed). Enter the buyer's name, phone and address and the sale date. The price starts at the asking price. The unit becomes **Booked**.
2. **Sale details → Add payment** each time money comes in: date, amount, mode, reference. The balance updates.
3. When the sale deed is registered: **Mark as sold**. The unit becomes **Sold**.

**F5. Seeing the result (builder)**
- **Unit details** or **Reports → Unit cost & profit**:
  - RH-07's own costs, its share of the common costs, total cost, sale price and **profit**.
- **Dashboard** and **Reports → Project cost**:
  - the whole project: Land, Materials, Labour and Other costs, sales, money received, and profit on the units sold.

**F6. A quotation before the project:** removed (quotations were taken out).

## 4. Business rules

| Rule | How |
|---|---|
| Land | The projects on a land can't use more than its area, even when two are saved at the same moment. |
| Floors | A unit in a block is on a floor from 0 to FloorCount − 1. Row houses have no floor. |
| Purchase amount | `Amount = Quantity × Rate`, a computed column in the table. A purchase without a rate yet counts as 0. |
| Wage for a day | `WageEarned` is a computed column: Present = DailyWage, Half Day = DailyWage ÷ 2, Absent = 0. DailyWage is copied from the worker when the day is marked, so a later pay rise doesn't change old days. |
| One attendance per worker per day | Unique (WorkerId, AttendanceDate). Saving the sheet again updates the day (upsert). |
| Unit numbers | Unique within a project |
| Selling | Only an `Available` unit can be sold. Saving a sale sets the unit to `Booked`. **Mark as sold** sets it to `Sold`. Deleting a sale (only allowed with no payments) sets the unit back to `Available`. |
| A unit can be sold once | Unique UnitId in Sales |
| Dates | No date in the future: purchases, expenses, attendance, payments, sales. Like BuildTrack's `NotInFuture`. |
| Amounts | Greater than 0 |
| Deleting | A record that is used elsewhere can't be deleted. Example: a worker with attendance. The database refuses, and the API turns the error into a friendly message (BuildTrack's `DbErrorMessageMapper`). Workers and users are **deactivated** instead. |
| Supervisor scope | The login token carries the supervisor's `projectId`. Every controller forces that project for a supervisor, whatever the request says. |
| Hidden amounts | The API leaves money empty for a supervisor, and profit empty for an accountant. The screens never have to hide it. Only the builder deletes. |
| Papers | PDF, JPG, PNG or WebP up to 5 MB, checked by content. Stored under a random name, and only sent to someone who may see it. |
| Indian format | ₹12,50,000 with Indian grouping; dates shown as dd-mm-yyyy. The server works in India time, like BuildTrack's `AppClock`. |

### 4.1 Cost and profit (the key calculation)

**Unit cost = its own costs + its share of its building's costs + its share of the project's costs.**

- **Own costs:** purchases and expenses tagged to the unit.
- **The building's costs:** those tagged to the building, × `U.AreaSqFt ÷ the total AreaSqFt of the building's units`.
- **The project's costs:** its land cost, purchases and expenses with no building and no unit, and all `WageEarned`, × `U.AreaSqFt ÷ the total AreaSqFt of the project's units`.
- **The project's land cost** = (Price + OtherCharges) × LandAreaUsedSqYd ÷ AreaSqYd, in `dbo.fnProjectLandCost`.

Each cost is also in one of four groups (requirement K-3): **Land** (the land cost and `Land Charges` expenses), **Materials** (purchases), **Labour** (wages) and **Other** (all other expenses).

**Total cost** = Land + Materials + Labour + Other.

**Profit** = SalePrice − total cost, only for units that are Booked or Sold.

Write this **once**, as an inline table-valued function `dbo.fnUnitCosts(@ProjectId)`. It returns one row per unit: UnitId, LandCost, MaterialCost, LabourCost, OtherCost, TotalCost, OwnCost, BuildingShare, CommonShare. The unit, report and dashboard procedures all use it, like BuildTrack's single `fnDayWage`.

**Test cases.** The API tests (section 7) must reproduce the example in section 4 of `06_Rebuild_Plan.md` (₹5,33,333.33) and this one:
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
├── Tables/                01_Users.sql … 17_EmailCodes.sql
├── Functions/             the land share, the unit cost, and two checks
├── Procedures/            1_spProjectsManage.sql … 48_spUnitsAddList.sql
├── SampleData/            1: the first Builder user and the starting materials; 2 and 3: demo projects, local only
└── Upgrades/              move an older database over, in order
```

### 5.2 Tables
These are the 17 tables in `03_Database_Dictionary.md`, created in the order of their numbers.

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
| 6, 7 | spUnitsManage, spUnitsGet | Extra actions: `'MANY'` (a JSON list of units, each with its own number, floor, configuration and area), `'EDITMANY'` (a JSON list of unit ids; only the values sent change) and `'STATUS'`. Get joins `fnUnitCosts` and Sales so it can show cost, price and profit. |
| 8, 9 | spMaterialsManage, spMaterialsGet | |
| 10, 11 | spMaterialPurchasesManage, spMaterialPurchasesGet | Filters: project, unit, material, from and to dates |
| 12, 13 | spExpensesManage, spExpensesGet | Filters: project, unit, category, dates |
| 14, 15 | spWorkersManage, spWorkersGet | |
| 16, 17 | spAttendanceManage, spAttendanceGet | Manage `'SAVE'` = upsert one worker's day. Get with project + date returns **the sheet**: every active worker, today's status, and "marked at another project" when it applies. |
| 18, 19 | spWorkerPaymentsManage, spWorkerPaymentsGet | |
| 20, 21 | spSalesManage, spSalesGet | INSERT checks the unit is Available, then sets it Booked. DELETE refuses if payments exist, otherwise sets the unit back to Available. Get returns the price, received and balance. |
| 22, 23 | spSalePaymentsManage, spSalePaymentsGet | |
| 30, 31 | spLandsManage, spLandsGet | Refuses to make a land smaller than its projects use. Get works out used and left |
| 32, 33 | spBuildingsManage, spBuildingsGet | INSERT also takes the units as JSON: the building and its units are saved together, or not at all |
| 40, 41 | spApprovalsManage, spApprovalsGet | |
| 42, 43 | spDocumentsManage, spDocumentsGet | Keeps where a file is; the API keeps the file itself |
| 44, 45 | spFundsManage, spFundsGet | |
| 46 | spReportCash | What came in, what went out, cash in hand, loan balance |
| 47 | spChecklistAdd | The usual papers and approvals of a new land or project |
| 48 | spUnitsAddList | Adds a list of units to a building. Used by 6 and 32 |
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
- **R6** Cash (spReportCash).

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

Every endpoint, who may use it and what it returns is in section 6 of [06_Rebuild_Plan.md](06_Rebuild_Plan.md). `Auth` and `Health` are as in version 1:

- `POST /api/auth/login`, `/signup/code` then `/signup`, `/forgot-password/code` then `/forgot-password`, `/my-email/code` then `/my-email`, `/change-password`, and `GET /api/auth/me`;
- `GET /api/health`.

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
    ├── main.jsx, App.jsx, AppPages.jsx (routes), styles.css
    ├── components/   AppLayout, RequireRole, Field, Modal, Tabs, Badge, Toast, Status, AttendanceSheet, UnitGrid, Money, StatTile, EmptyState
    ├── lib/          api.js, session.js, format.js (₹ and dates), useLoad.js (with BuildTrack's latest-call guard), menus.js, csv.js
    ├── pages/        Landing.jsx, Login.jsx, SignUp.jsx, ForgotPassword.jsx, Profile.jsx, builder/…, supervisor/…
    └── landing/      landing-page parts and landing.css
```

**Libraries.** Use the same as BuildTrack: React 19, Vite, react-router-dom and lucide-react, plus `three` for the 3D views (loaded only when one opens; the code is in `src/three/`). Fonts come from `@fontsource`. **Add no UI framework**: write plain CSS with variables, like BuildTrack.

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
- Both tests also add a whole building of flats (F7) and change many units at once.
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
