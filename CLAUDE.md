# PlotToProfit

A system for builders who buy land, build row houses, flats and shops, and sell them. It records everything from the land purchase to the final sale, and works out **what each unit cost and how much profit it made**. Today builders keep this on paper or in Excel.

This is a **college project**, separate from BuildTrack (`../BuildTrack`). BuildTrack is a SaaS product for road and site contractors: machines, trucks, client bills. **Do not merge the two**, and do not add machine or vehicle features here.

## Documents (read these first)

| File | What it is |
|---|---|
| `DOCS/01_Voice_Requirements_Transcript.md` | The client's Gujarati voice recording (10 Dec 2026), with the Gujarati and English side by side and timestamps. It is the source of the requirements. |
| `DOCS/02_Requirements.md` | The requirements. Each one has an ID (P-1, M-3, W-4…), a priority (Must, Should or Could) and a source: V = the recording, N = the developer's notes, S = a suggestion. |
| `DOCS/03_Database_Dictionary.md` | Every table and column: **11 tables, kept simple on purpose (draft 2)**, plus `EmailCodes` (section 9) added later. Quotations were added and then removed again (section 8). Waiting for the user to review it. After review, update `02_Requirements.md` to match: draft 2 drops buildings, suppliers, contract jobs, estimates and payment plans. |
| `DOCS/04_Build_Plan.md` | **The build plan:** 27 screens (S26 to S28, the quotations, were removed; S29 is sign-up, S30 is forgot password), the flows, the business rules and the cost formula, the database and procedure list, backend endpoints, frontend and landing page, testing, Docker, hosting, and the phases with their checkpoints. Follow it phase by phase. |
| `MASTER_PROMPT.md` | How to start on another computer, and the prompt to paste into Claude Code there. |
| `DOCS/PlotToProfit_Project_Submission.md` / `.docx` | The college submission: team, abstract, functionality, data dictionary. |
| `DOCS/raw-transcription/` | Raw Whisper large-v3 output, kept to check the cleaned transcript against. |

**Open questions for the client** are listed in section 16 of `02_Requirements.md` and section 7 of `03_Database_Dictionary.md`.

## Key design decisions

- **Keep it simple.** This is a college project; don't add tables or layers it doesn't need.
- **Costs are tagged.** Every `MaterialPurchases` and `Expenses` row has a `ProjectId`, and a `UnitId` only when the cost was for one unit.
- **Unit cost** = the unit's own costs + its share of the common costs.
  - The common costs are `Projects.LandPrice`, purchases and expenses with no unit, and all `Attendance.WageEarned`.
  - They are shared by size: the unit's AreaSqFt ÷ the total AreaSqFt of all units in the project.
- **Worker payments are not a cost.** They only settle the balance, so labour is never counted twice.
- **Each builder's data is private.** Builders sign up themselves; supervisors are added by their builder. `Projects`, `Materials` and `Workers` have a `BuilderId`, and everything else belongs to a builder through them.
  - Every procedure takes a required `@BuilderId` (no default) and checks it. The repositories send it from the login token (`CurrentBuilder`). A new procedure must do the same, and get a check in `run_second_builder` in `tests/api_test.py`.
- **Balances, unit cost and profit are always worked out,** never stored.
- **Project types** are Row Houses, Apartments and Commercial Building (Mixed was replaced). A unit is a Row House, Flat, Shop or Office.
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
