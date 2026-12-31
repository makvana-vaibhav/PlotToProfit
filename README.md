# PlotToProfit

**From an empty plot to the profit on every unit.**

PlotToProfit is for builders who buy land, build row houses, flats and shops, and sell them. It records
everything from the land purchase to the final sale, and works out **what each unit cost and how much profit
it made**. Many builders still keep this on paper or in Excel.

This is a college project.

## What it does

- **Land:** what was bought, from whom and for how much, with a checklist of its papers, and how much of it is still free to build on.
- **Projects:** row houses, a residential complex, a commercial building, or commercial and residential in one, on all of a land or part of it. The next project can use the rest later.
- **Buildings, floor by floor:** 2 flats on one floor and 4 on the next, 2BHK in one block and 3BHK in another, shops on the ground floor. A live 3D preview grows as you type.
- **3D, blueprint and floor plans** of every project, with each unit shown as available, booked or sold. They are drawn from the unit list, for illustration.
- **Government approvals:** what is needed, applied for, approved or running out, with the papers.
- **Costs:** material purchases and other expenses, for a whole project, one building or one unit.
- **Workers:** daily attendance, wages, advances and what each worker is still owed.
- **Sales:** buyers, their payments and what is still due.
- **Unit cost and profit:** worked out for every unit, never typed in.
- **Funds:** the builder's own money and loans, and the cash in hand.
- **Reports:** project cost, unit cost, materials, worker dues, buyer dues and cash.
- **Accounts:** builders sign up with a code sent to their email, and can reset a forgotten password the same way.

### How a unit's cost is worked out

> **Unit cost** = its own costs + its share of its building's costs + its share of the project's costs

The project's costs are its share of the land, everything bought for the whole project, and all wages. Costs are shared by size,
so a unit with twice the area carries twice the share. **Profit** is the sale price minus the unit cost.

### Who can do what

| Role | What they do |
|---|---|
| **Builder** | Everything in their own projects. Each builder's data is private: no other builder can see it. |
| **Accountant** | Enters the money for all of the builder's projects: purchases, expenses, wages, buyer payments and loans. Never sees profit. |
| **Supervisor** | Works on site, on a phone, for one project: marks attendance and records the material that arrives. Never sees any money. |

The builder makes the logins of their accountants and supervisors.

## Built with

| Part | Technology |
|---|---|
| Frontend | React 19, Vite, plain CSS, three.js for the 3D views |
| Backend | ASP.NET Core Web API (.NET 10), JWT login, BCrypt passwords |
| Database | SQL Server; all data access goes through stored procedures |
| Hosting | Docker, nginx |

## Run it on your computer

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/), the
[.NET 10 SDK](https://dotnet.microsoft.com/download) and [Node.js 22](https://nodejs.org/) or newer.
On Windows, run these commands in **Git Bash**. Start each step from the project folder.

**1. Database.** Starts SQL Server in Docker and adds two demo projects:

```bash
./PlotToProfitDB/setup-local.sh
```

**2. API**, on http://localhost:5041. Leave it running:

```bash
cd backend/PlotToProfit.API
cp appsettings.Development.json.example appsettings.Development.json
dotnet run --launch-profile http
```

**3. Website**, in a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Open **http://localhost:5174** and log in with a demo account, or create your own:

| Role | Mobile number | Password |
|---|---|---|
| Builder | 9999999999 | Builder@123 |
| Accountant | 7777777777 | Accountant@123 |
| Supervisor | 8888888888 | Supervisor@123 |

These accounts are for local testing. On a server, change the builder's password after the first login.

### Emailed codes

Signing up and resetting a password send a 6-digit code by email. Until you set up a mail account, nothing is sent:
each email is saved as a text file in `backend/PlotToProfit.API/dev-mail/`. Open the newest one to read the code.

To send real emails, see **Emailed codes** in the [database README](PlotToProfitDB/README.md).

### Already have an older database?

After pulling new changes, your database may need an upgrade. See **Upgrading a database that already has data** in the
[database README](PlotToProfitDB/README.md). If it holds only demo data, you can build it again instead.
**This deletes everything in your local database:**

```bash
./PlotToProfitDB/setup-local.sh --reset
```

## Tests

With the database, API and website running, and no mail account set up:

```bash
./tests/api-test.sh
```

```bash
cd tests
npm install
node ui-smoke.mjs
```

- `api-test.sh` checks the API: the cost calculation, the security rules, and that builders can't see each other's data.
  It needs Python 3.8 or newer.
- `ui-smoke.mjs` opens every screen as each role at computer and phone sizes, and works through the main tasks, from
  buying a land to the profit on a flat. It uses Google Chrome, or Microsoft Edge on Windows; `BROWSER=chrome` or
  `BROWSER=msedge` picks one.

Run them one after the other, not at the same time: both use the demo builder's account.

## Put it on a server

1. Set up the database: see [the steps in the database README](PlotToProfitDB/README.md). Don't add the demo data there.
2. Copy `.env.example` to `.env` and fill it in: the database, the secret key, the Swagger login and the mail account.
3. Start the app, which is then on port 8081. Uploaded papers are kept in the Docker volume `plottoprofit-uploads`: back it up together with the database.

```bash
docker compose up -d --build
```

**Never commit `.env` or `appsettings*.json`.** They hold passwords, and git already ignores them.
Only the `.example` files belong in the repository.

## Folders

| Folder | What is inside |
|---|---|
| [`frontend/`](frontend) | The React website |
| [`backend/PlotToProfit.API/`](backend/PlotToProfit.API) | The API |
| [`PlotToProfitDB/`](PlotToProfitDB) | Tables, stored procedures, demo data and upgrade scripts |
| [`tests/`](tests) | The API and screen tests |
| [`DOCS/`](DOCS) | Requirements, database dictionary and build plan |

## More to read

- [Version 2 plan](DOCS/06_Rebuild_Plan.md): how land, projects, buildings, approvals and 3D fit together, and the API
- [Requirements](DOCS/02_Requirements.md)
- [Database dictionary](DOCS/03_Database_Dictionary.md): every table and column
- [Build plan](DOCS/04_Build_Plan.md): screens, flows and business rules
- [Database README](PlotToProfitDB/README.md): setup, upgrades and procedures
