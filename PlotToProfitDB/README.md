# PlotToProfit Database – PlotToProfitDB

SQL Server scripts for PlotToProfit. The API only talks to the database through stored procedures
(same approach as BuildTrack). The tables follow the real order of the work:

```
Lands -> Projects (on part of a land) -> Buildings -> Units -> Sales -> SalePayments
```

The plan for version 2, with every table and column, is `../DOCS/06_Rebuild_Plan.md`.

## Folders

| Folder | What is inside |
|---|---|
| `CreateDatabase.sql` | Creates the `PlotToProfitDB` database |
| `Tables/` | 17 `CREATE TABLE` scripts, numbered in the order they must run (foreign keys) |
| `Functions/` | `fnProjectLandCost`: a project's share of its land. `fnUnitCosts`: what each unit cost, the one place the cost formula is written. `fnFloorProblem` and `fnCostTagProblem`: two checks that several procedures need |
| `Procedures/` | 48 stored procedures, numbered |
| `Upgrades/` | Changes for a database that already has data. Not needed for a new one |
| `SampleData/` | `1_InsertMasterData.sql`: the starting materials and the first Builder login. `2_DemoProject.sql` (a land and 20 row houses) and `3_DemoResidential.sql` (two blocks of flats and shops on the same land, funds, an accountant): demo data, **local only** |
| `deploy.sh` | Runs one folder (or one file) against a database using `sqlcmd` |
| `setup-local.sh` | Builds the local Docker database in one go |
| `docker-compose.yml` | Local SQL Server for development |

## Local database (Docker)

Needs only Docker Desktop: `sqlcmd` runs inside the container, which sees this folder at `/scripts`.
On Windows, run it from Git Bash.

```bash
# from the repo root: SQL Server 2022 on localhost,1434, SA password PlotToProfit@Local1
./PlotToProfitDB/setup-local.sh

# start again from an empty database
./PlotToProfitDB/setup-local.sh --reset
```

It starts the container, waits until SQL Server accepts logins, then runs, in order:
1. `CreateDatabase.sql`
2. `Tables/`
3. `Functions/`
4. `Procedures/`
5. `SampleData/`: 1, 2 and 3

Port **1434** is used so it never clashes with BuildTrack's local SQL Server on 1433.
`backend/PlotToProfit.API/appsettings.Development.json.example` points at this database.

**Run the API** (needs the .NET 10 SDK):

```bash
cd backend/PlotToProfit.API
cp appsettings.Development.json.example appsettings.Development.json   # git-ignored
dotnet run --launch-profile http
```

The API is on `http://localhost:5041`, and Swagger is on `http://localhost:5041/swagger` (user `admin`, password `admin` locally).
In Swagger, call `POST /api/auth/login`, copy the `token`, and paste it into **Authorize**.

**Emailed codes (OTP).** Signing up, a forgotten password and changing an email send a 6-digit code.
- **Without a mail account** (`Email:Host` empty, the default locally) nothing is sent: each email is saved as a text
  file in `backend/PlotToProfit.API/dev-mail/` (git-ignored). Open the newest one to read the code. The tests do the same,
  so run them with `Email:Host` empty.
- **To send real emails**, fill in `Email` in `appsettings.Development.json` (on the server, the `EMAIL_...` lines of `.env`)
  and restart the API. For Gmail: turn on 2-Step Verification, make an App Password at
  https://myaccount.google.com/apppasswords, and use `smtp.gmail.com`, port 587, the Gmail address and that App Password.
  Never commit it.

**Uploaded papers.** The API keeps the files in the folder of `Uploads:Folder`, under random names; the database only knows
the names. Locally that is `backend/PlotToProfit.API/uploads/` (git-ignored). On the server it is the Docker volume
`plottoprofit-uploads`: **back it up together with the database**, one is no use without the other.
After `--reset` the database has forgotten the old files, so empty the local folder too.

**Test the API** (needs Python 3, nothing to install), with the API running:

```bash
./tests/api-test.sh
```

It works through buying a land, building on it, the costs, a sale and the cash report with data of its own. It checks the two
cost test cases (RH-07: cost ₹11,50,000, profit ₹4,50,000; a flat in a block with its own lift: ₹5,33,333.33), what every
role may do and see, and that builders are kept apart, then deletes what it made
(only the empty login of the second builder it signs up stays; no other builder sees it).
It prints PASS or FAIL per check and exits with 1 if any check fails.
Set `API_URL` to test an API that is not on `http://localhost:5041`. Don't change anything in the demo builder's account while it runs:
it compares the account before and after.

**Logins after setup**

| Role | Phone | Password |
|---|---|---|
| Builder | 9999999999 | Builder@123 |
| Accountant (demo) | 7777777777 | Accountant@123 |
| Supervisor (demo project Shivam Row Houses) | 8888888888 | Supervisor@123 |

To stop SQL Server: `docker compose -f PlotToProfitDB/docker-compose.yml down` (the data is kept in a volume).

## Order to set up a database by hand (or on the server)

```bash
# 1. create the database (once)
sqlcmd -S <server> -U <user> -P '<password>' -C -I -i CreateDatabase.sql

# 2. then, one folder at a time
./deploy.sh Tables      -S <server> -d PlotToProfitDB -U <user> -P '<password>'
./deploy.sh Functions   -S <server> -d PlotToProfitDB -U <user> -P '<password>'
./deploy.sh Procedures  -S <server> -d PlotToProfitDB -U <user> -P '<password>'
./deploy.sh SampleData/1_InsertMasterData.sql -S <server> -d PlotToProfitDB -U <user> -P '<password>'
```

**On the server, never run `SampleData/2_DemoProject.sql` or `3_DemoResidential.sql`**: they add demo projects, and logins
whose passwords are written above.
Change the Builder password after the first login.

Functions and Procedures use `CREATE OR ALTER`, so they can be re-run any time after a change (Functions first: the procedures use them).
While the procedures run, SQL Server may say that one "depends on the missing object" of a later one. That is fine.
Tables and SampleData are meant to run once on an empty database.

**Always run `sqlcmd` with `-I`** (`deploy.sh` and `setup-local.sh` already do). Without it, sqlcmd turns
`QUOTED_IDENTIFIER` off, and SQL Server then refuses to create the tables with computed columns, or to
save a purchase or an attendance day through a procedure created that way.

## Upgrading a database that already has data

Each script runs once and refuses to run again, so skip the ones you already ran:
- `1_BuildersOwnData.sql` adds the `BuilderId` columns and gives everything already there to the first builder.
- `2_EmailCodes.sql` adds emails and the emailed codes. Old logins keep working, and can add an email on their Profile.
- `3_NoQuotations_CommercialBuilding.sql` **deletes** the quotation tables and everything in them (projects made
  from a quotation stay), turns every Mixed project into a Commercial Building, and lets a unit be an Office.
- `4_LandAndBuildings.sql` moves version 1 to version 2 with nothing lost: every project gets a land of its own, every wing
  becomes a building, and every unit costs exactly what it did. The top of the file says what to check afterwards (for example
  how many floors of each building are built, which version 1 didn't know).
- `5_ProjectTypes.sql` adds the type Commercial + Residential, and renames Apartments to Residential Complex and Apartment Block to
  Residential Block, also in the projects already saved. No cost changes. Start the new API and the new website together afterwards.

Back up the database and stop the API first, then:

```bash
./deploy.sh Upgrades/1_BuildersOwnData.sql -S <server> -d PlotToProfitDB -U <user> -P '<password>'
./deploy.sh Upgrades/2_EmailCodes.sql      -S <server> -d PlotToProfitDB -U <user> -P '<password>'
./deploy.sh Upgrades/3_NoQuotations_CommercialBuilding.sql -S <server> -d PlotToProfitDB -U <user> -P '<password>'
./deploy.sh Upgrades/4_LandAndBuildings.sql -S <server> -d PlotToProfitDB -U <user> -P '<password>'
./deploy.sh Upgrades/5_ProjectTypes.sql     -S <server> -d PlotToProfitDB -U <user> -P '<password>'
./deploy.sh Functions                      -S <server> -d PlotToProfitDB -U <user> -P '<password>'
./deploy.sh Procedures                     -S <server> -d PlotToProfitDB -U <user> -P '<password>'
```

Functions and Procedures are both needed after scripts 4 and 5, in that order. Start the new API. After script 1 everyone has to log in again.

## Stored procedure types

Every table has the same two kinds of procedure, as in BuildTrack:

- **`spXxxManage`** – `@Action` is `'INSERT'`, `'UPDATE'` or `'DELETE'`.
  Returns one row: `Success` (1/0), `Message`, and `Id` (the new id on INSERT).
- **`spXxxGet`** – select. Optional filters; send `NULL` (or leave out) for "all".

A few Manage procedures have one extra action:

| Procedure | Extra action |
|---|---|
| `spUsersManage` | `'PASSWORD'` sets a new hash (change or reset password) |
| `spBuildingsManage` | `'INSERT'` can add the building's units with it (up to 500): everything is saved, or nothing |
| `spUnitsManage` | `'MANY'` adds a list of units to a building (up to 500, all or none); `'EDITMANY'` changes the type, configuration, floor, area or asking price of many units of a project at once; `'STATUS'` moves a sold unit between Booked and Sold |
| `spDocumentsManage` | `'FILE'` sets the file of a paper. It also returns `OldFiles`: the stored files nobody needs any more, which the API then deletes (so do the Manage procedures of lands, projects and approvals) |
| `spAttendanceManage` | `'SAVE'` (instead of INSERT/UPDATE) saves one worker's day: it adds the day or updates it |

| Area | Procedures |
|---|---|
| Land and papers | `spLandsManage/Get`, `spApprovalsManage/Get`, `spDocumentsManage/Get`, `spChecklistAdd` (the papers and approvals a new land or project starts with) |
| Projects and buildings | `spProjectsManage/Get`, `spBuildingsManage/Get`, `spUnitsManage/Get`, `spUnitsAddList` (adds a list of units, for the two before it) |
| Users and logins | `spUsersManage/Get`, `spLogin`, `spSignUp`, `spAccountGet`, `spEmailCodeCreate/Use`, `spPasswordReset`, `spEmailSet` |
| Costs | `spMaterialsManage/Get`, `spMaterialPurchasesManage/Get`, `spExpensesManage/Get` |
| Workers | `spWorkersManage/Get`, `spAttendanceManage/Get`, `spWorkerPaymentsManage/Get` |
| Sales and funds | `spSalesManage/Get`, `spSalePaymentsManage/Get`, `spFundsManage/Get` |
| Dashboard and reports | `spDashboardGet`, `spReportProjectCost`, `spReportUnitCost`, `spReportMaterials`, `spReportWorkerDues`, `spReportBuyerDues`, `spReportCash` |

## Each builder's own data

Any builder can sign up, so every procedure takes `@BuilderId` and works only on that builder's rows. Another
builder's record is "not found". `@BuilderId` has no default: a call that forgets it fails instead of returning
everyone's data. (The login, sign-up and emailed-code procedures run before the builder is known or work on one person's own login, so they don't take it.)

## Role-based filtering

Role checks happen in the API (`ApiControllerBase` and the `[Authorize]` lines); the procedures just accept filters:

- A supervisor works only on their own project: the API always sends the `ProjectId` from their login.
- A supervisor never sees money: the API sends `@ShowMoney = 0`, and the procedure leaves every price, cost, rate, wage,
  buyer and profit column empty. So the money never leaves the database, whatever a screen does.
- An accountant works on all projects of their builder (`Users.BuilderId`) and never sees profit: `@ShowProfit = 0`.

## How the main calculations work

- **Land left:** the land's area − what its projects use. `spProjectsManage` and `spLandsManage` lock the land while they check it, so
  two people saving at the same moment can't use the same piece twice.
- **Land cost of a project** (`fnProjectLandCost`): (price + other charges) × area used ÷ land area.
- **Purchase amount:** `MaterialPurchases.Amount = Quantity x Rate`, a computed column. Without a rate (the bill hasn't come) it
  is empty and counts as 0.
- **Wage for a day:** `Attendance.WageEarned` is a computed column: Present = DailyWage, Half Day = half, Absent = 0.
  DailyWage is copied from the worker when the day is first saved, so a later pay rise doesn't change old days.
- **Worker balance:** everything earned − everything paid (advances and wages). Worker payments are **not** a
  cost; they only settle the balance, so labour is never counted twice.
- **Unit cost** (`fnUnitCosts`): the unit's own costs + its share of its building's costs (a lift for Block A) + its share of the
  project's costs. The project's costs are its land cost, purchases and expenses with no building and no unit, and all wages.
  Everything is shared by size: the unit's AreaSqFt ÷ the total AreaSqFt of the building, or of the project. The cost is shown
  in four groups: Land, Materials, Labour and Other.
- **Profit:** sale price − unit cost, for every unit with a sale (Booked or Sold).
- **Buyer balance:** sale price − payments received.
- **Cash in hand** (`spReportCash`): own money in − out + loans received − repaid − interest + received from buyers − land −
  purchases − expenses − worker payments. Funds are cash, never a unit cost.

Balances, costs and profit are always worked out when they are read, never stored.

**Check with the demo data:** 20 row houses of 1,000 sq ft, ₹2,00,00,000 of common costs, and RH-07 with
₹1,50,000 of its own costs, sold for ₹16,00,000. RH-07 costs ₹11,50,000 and makes ₹4,50,000 profit.
