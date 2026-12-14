# PlotToProfit Database – PlotToProfitDB

SQL Server scripts for PlotToProfit. The API only talks to the database through stored procedures
(same approach as BuildTrack). Every table and column is described in `../DOCS/03_Database_Dictionary.md`.

## Folders

| Folder | What is inside |
|---|---|
| `CreateDatabase.sql` | Creates the `PlotToProfitDB` database |
| `Tables/` | 11 `CREATE TABLE` scripts, numbered in the order they must run (foreign keys) |
| `Functions/` | `fnUnitCosts` – what each unit cost, the one place the cost formula is written |
| `Procedures/` | 29 stored procedures, numbered |
| `SampleData/` | `1_InsertMasterData.sql`: the starting materials and the first Builder login. `2_DemoProject.sql`: a demo project, **local only** |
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
5. `SampleData/1_InsertMasterData.sql`, then `SampleData/2_DemoProject.sql`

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

**Test the API** (needs Python 3, nothing to install), with the API running:

```bash
./tests/api-test.sh
```

It works through flows F1 to F5 on a new project of its own, checks the cost test case
(RH-07: cost ₹11,50,000, profit ₹4,50,000) and the security rules, then deletes what it made.
It prints PASS or FAIL per check and exits with 1 if any check fails.
Set `API_URL` to test an API that is not on `http://localhost:5041`.

**Logins after setup**

| Role | Phone | Password |
|---|---|---|
| Builder | 9999999999 | Builder@123 |
| Supervisor (demo project) | 8888888888 | Supervisor@123 |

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

**On the server, never run `SampleData/2_DemoProject.sql`**: it adds a demo project and a demo supervisor.
Change the Builder password after the first login.

Functions and Procedures use `CREATE OR ALTER`, so they can be re-run any time after a change.
Tables and SampleData are meant to run once on an empty database.

**Always run `sqlcmd` with `-I`** (`deploy.sh` and `setup-local.sh` already do). Without it, sqlcmd turns
`QUOTED_IDENTIFIER` off, and SQL Server then refuses to create the tables with computed columns, or to
save a purchase or an attendance day through a procedure created that way.

## Stored procedure types

Every table has the same two kinds of procedure, as in BuildTrack:

- **`spXxxManage`** – `@Action` is `'INSERT'`, `'UPDATE'` or `'DELETE'`.
  Returns one row: `Success` (1/0), `Message`, and `Id` (the new id on INSERT).
- **`spXxxGet`** – select. Optional filters; send `NULL` (or leave out) for "all".

A few Manage procedures have one extra action:

| Procedure | Extra action |
|---|---|
| `spUsersManage` | `'PASSWORD'` sets a new hash (change or reset password) |
| `spUnitsManage` | `'BULK'` adds RH-01 … RH-20 in one go; `'STATUS'` moves a sold unit between Booked and Sold |
| `spAttendanceManage` | `'SAVE'` (instead of INSERT/UPDATE) saves one worker's day: it adds the day or updates it |

| Area | Procedures |
|---|---|
| Projects and users | `spProjectsManage/Get`, `spUsersManage/Get`, `spLogin` |
| Units and costs | `spUnitsManage/Get`, `spMaterialsManage/Get`, `spMaterialPurchasesManage/Get`, `spExpensesManage/Get` |
| Workers | `spWorkersManage/Get`, `spAttendanceManage/Get`, `spWorkerPaymentsManage/Get` |
| Sales | `spSalesManage/Get`, `spSalePaymentsManage/Get` |
| Dashboard and reports | `spDashboardGet`, `spReportProjectCost`, `spReportUnitCost`, `spReportMaterials`, `spReportWorkerDues`, `spReportBuyerDues` |

## Role-based filtering

Role checks happen in the API (`ApiControllerBase`); the procedures just accept filters:

- A supervisor works only on their own project: the API always sends the `ProjectId` from their login.
- A supervisor never sees prices: `spProjectsGet` and `spUnitsGet` take `@ShowMoney = 0`, which leaves
  every land price, cost, sale price, buyer and profit column empty.

## How the main calculations work

- **Purchase amount:** `MaterialPurchases.Amount = Quantity x Rate`, a computed column.
- **Wage for a day:** `Attendance.WageEarned` is a computed column: Present = DailyWage, Half Day = half, Absent = 0.
  DailyWage is copied from the worker when the day is first saved, so a later pay rise doesn't change old days.
- **Worker balance:** everything earned − everything paid (advances and wages). Worker payments are **not** a
  cost; they only settle the balance, so labour is never counted twice.
- **Unit cost** (`fnUnitCosts`): the unit's own costs + its share of the common costs. The common costs are the
  land price, purchases and expenses with no unit, and all wages. They are shared by size: the unit's
  AreaSqFt ÷ the total AreaSqFt of all units in the project. The cost is shown in four groups:
  Land, Materials, Labour and Other.
- **Profit:** sale price − unit cost, for every unit with a sale (Booked or Sold).
- **Buyer balance:** sale price − payments received.

Balances, costs and profit are always worked out when they are read, never stored.

**Check with the demo data:** 20 row houses of 1,000 sq ft, ₹2,00,00,000 of common costs, and RH-07 with
₹1,50,000 of its own costs, sold for ₹16,00,000. RH-07 costs ₹11,50,000 and makes ₹4,50,000 profit.
