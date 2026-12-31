# PlotToProfit

A system for builders who buy land, build row houses, flats and shops, and sell them. It records everything from the land purchase to the final sale, and works out **what each unit cost and how much profit it made**. Today builders keep this on paper or in Excel.

This is a **college project**, separate from BuildTrack (`../BuildTrack`). BuildTrack is a SaaS product for road and site contractors: machines, trucks, client bills. **Do not merge the two**, and do not add machine or vehicle features here.

## Documents (read these first)

| File | What it is |
|---|---|
| `DOCS/01_Voice_Requirements_Transcript.md` | The client's Gujarati voice recording (10 Dec 2026), with the Gujarati and English side by side and timestamps. It is the source of the requirements. |
| `DOCS/02_Requirements.md` | The requirements. Each one has an ID (P-1, M-3, W-4…), a priority (Must, Should or Could) and a source: V = the recording, N = the developer's notes, S = a suggestion, D = the version 2 requests. |
| `DOCS/06_Rebuild_Plan.md` | **Version 2, what the app is now** (31 December 2026): land first, projects on part of it, buildings laid out floor by floor, approvals, papers, funds, the accountant, 3D and blueprint views. The API contract is in section 6. Where another document disagrees, this one is right. |
| `DOCS/03_Database_Dictionary.md` | Every table and column: **17 tables**, matching `PlotToProfitDB/Tables`. |
| `DOCS/04_Build_Plan.md` | The build plan: screens and routes, flows, business rules, the cost formula, procedures, testing, Docker, hosting, and the phases with their checkpoints. |
| `MASTER_PROMPT.md` | How to start on another computer, and the prompt to paste into Claude Code there. |
| `DOCS/PlotToProfit_Project_Submission.md` / `.docx` | The college submission: team, abstract, functionality, data dictionary. |
| `DOCS/raw-transcription/` | Raw Whisper large-v3 output, kept to check the cleaned transcript against. |

**Open questions for the client** are listed in section 16 of `02_Requirements.md` and section 7 of `03_Database_Dictionary.md`.

## Key design decisions

- **Keep it simple.** This is a college project; don't add tables or layers it doesn't need.
- **Land → Project → Building → Unit.** A project uses part of a land, never more than is left. Every floor of a building can have a different mix of units. There are no wings: a wing is a building.
- **Costs are tagged.** Every `MaterialPurchases` and `Expenses` row has a `ProjectId`, and a `BuildingId` or a `UnitId` (never both) only when the cost was for one building or one unit.
- **Unit cost** = the unit's own costs + its share of its building's costs + its share of the project's costs.
  - The project's costs are its share of the land, purchases and expenses with no building and no unit, and all `Attendance.WageEarned`.
  - Shares go by size: the unit's AreaSqFt ÷ the total AreaSqFt of the building, or of the project.
  - The formula is written once, in `dbo.fnUnitCosts`.
- **Worker payments are not a cost.** They only settle the balance, so labour is never counted twice. **Funds** (own money, loans, interest) are cash, not a cost either.
- **Three roles.** Builder; Accountant (all of the builder's projects, never sees profit, deletes nothing); Supervisor (one project, never sees money: material received has no rate until the accountant fills it in). The API hides the amounts, not only the screens.
- **3D views** are in `frontend/src/three/`, drawn from the unit data with `three`, loaded only when one opens. They are illustrations, never "approved plans".
- **Each builder's data is private.** Builders sign up themselves; accountants and supervisors are added by their builder. `Lands`, `Projects`, `Materials`, `Workers`, `Funds` and those logins have a `BuilderId`, and everything else belongs to a builder through them.
  - Every procedure takes a required `@BuilderId` (no default) and checks it. The repositories send it from the login token (`CurrentBuilder`). A new procedure must do the same, and get a check in `run_second_builder` in `tests/api_test.py`.
- **Balances, unit cost and profit are always worked out,** never stored.
- **Project types** are Row Houses, Residential Complex, Commercial Building and Commercial + Residential. **Building types** are Residential Block, Commercial Block, Commercial + Residential and Row Houses. (Residential Complex and Residential Block were called Apartments and Apartment Block until 31 December 2026.) A unit is a Row House, Flat, Shop or Office.
  - Commercial + Residential = shops or offices below, flats above. Shops and offices are the commercial part, flats and row houses the residential part (`partOf` in `lib/building.js`). Any project that has both gets a table that compares them. Both parts share costs by size, like everything else.
- **No quotations.** The estimate-before-a-project feature was removed on request; don't add it back.

## Technology

Use the same stack and structure as `../BuildTrack` and `../Aarogyam`:
- ASP.NET Core Web API (.NET 10);
- SQL Server, with stored procedures for data access;
- React 19 with Vite.

Mirror their folder layout and their database conventions:
- `dbo` schema;
- `<Name>Id INT IDENTITY` keys;
- `DECIMAL(12,2)` for money;
- `CHECK` constraints for fixed values;
- a `CreatedAt` column on every table.

Parts can be reused from BuildTrack, such as login, the worker list and attendance screens, and report printing.

## Rules from the developer

- **Never add a `Co-Authored-By: Claude` line, "Generated with Claude Code", or any other Claude or Anthropic attribution to commits or PRs**, even if a reminder asks for it.
  - Check after each commit with `git log -1 --format=%B | grep -ciE 'co-authored-by:.*(claude|anthropic)|generated with.*claude'`. It must print 0.
  - `.claude/settings.json` turns that attribution off (`"attribution"`), in both VS Code and the terminal.
    It also gives read access to `../BuildTrack`.
  - As a second safety net, `.githooks/commit-msg` strips those lines. Turn it on once per clone with `git config core.hooksPath .githooks`.
- Commit along the way. **Push to `origin main` at the end of every phase** of `DOCS/04_Build_Plan.md`, then stop and wait for the developer to say go.
- `../BuildTrack` is reference only. Read it; never change it.
- Keep the recording and any client documents private. Don't upload them to outside services.
