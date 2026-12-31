# Master prompt: building PlotToProfit on another computer

> **This is how version 1 was built, kept for the record.** The app is now version 2, with 17 tables. To carry on with it, set up the computer as below, then ask Claude to read `CLAUDE.md` and `DOCS/06_Rebuild_Plan.md` instead of pasting the old prompt.

## Quick start: one message from an empty folder

Open Claude Code in an empty folder on the other computer and send this:

```text
Clone these two repos side by side in this folder:
https://github.com/makvana-vaibhav/BuildTrack.git and https://github.com/makvana-vaibhav/PlotToProfit.git
Then, inside PlotToProfit, run: git config core.hooksPath .githooks
Check that Git, Docker Desktop, the .NET 10 SDK and Node.js 22+ are installed, and tell me if anything is missing.
Then read PlotToProfit/MASTER_PROMPT.md and do exactly what "The prompt" section in it says, starting with phase 1.
Work only inside PlotToProfit. BuildTrack is reference only: never change it.
Treat PlotToProfit/CLAUDE.md as your project instructions. For frontend work, read and use the skills in PlotToProfit/.claude/skills.
Never add Claude as co-author in commits.
```

**Better, after the clone:** reopen Claude inside PlotToProfit, then send `Read MASTER_PROMPT.md and follow "The prompt" section, starting with phase 1.` Started there, Claude loads `CLAUDE.md` and the skills automatically.
- **VS Code:** File → Open Folder → `PlotToProfit`. Open the Claude panel and start a new chat. When it asks **"Trust this folder?"**, choose trust. That switches on `.claude/settings.json`, which gives Claude read access to `../BuildTrack`.
- **Terminal:** `cd PlotToProfit && claude`. You can add `--add-dir ../BuildTrack`, but the settings file already covers it.

`.claude/settings.json` also turns off Claude's co-author line and "Generated with Claude Code" text in commits and PRs, in both VS Code and the terminal. **Check it's working:** ask "list the files in ../BuildTrack". It should answer without asking for permission.

The steps below are the same setup, done by hand.

## Before you start (on the other computer)

1. Install these:
   - Git;
   - Docker Desktop;
   - .NET 10 SDK;
   - Node.js 22 or newer;
   - Claude Code.
2. Clone both repositories **side by side in the same folder**:
   ```bash
   git clone https://github.com/makvana-vaibhav/BuildTrack.git
   git clone https://github.com/makvana-vaibhav/PlotToProfit.git
   ```
   ```
   Projects/
   ├── BuildTrack/      reference only: read it, never change it
   └── PlotToProfit/    all the work happens here
   ```
3. Switch on the commit hook that strips Claude attribution. Run this once, inside `PlotToProfit`:
   ```bash
   git config core.hooksPath .githooks
   ```
4. Set the git name and email to your own, if they aren't set yet:
   ```bash
   git config user.name "Vaibhav Makvana"
   git config user.email "<your email>"
   ```
5. Start Claude Code **inside PlotToProfit**:
   - **VS Code:** open the `PlotToProfit` folder, open the Claude panel, and accept "Trust this folder?";
   - **Terminal:** `cd PlotToProfit && claude`.

   Read access to BuildTrack comes from `.claude/settings.json`.
6. Paste the prompt below.

---

## The prompt (copy everything inside the box)

```text
You are building PlotToProfit, my college project, in the PlotToProfit folder. BuildTrack (../BuildTrack) is my earlier project and is the REFERENCE: build PlotToProfit the same way, with the same structure, the same simple style and the same kind of comments. Never change anything in ../BuildTrack.

READ FIRST, in this order:
1. CLAUDE.md
2. DOCS/04_Build_Plan.md: THE PLAN. Follow it phase by phase.
3. DOCS/03_Database_Dictionary.md: the 11 tables and every column. This is final; don't add tables.
4. DOCS/02_Requirements.md and DOCS/01_Voice_Requirements_Transcript.md: background on what the client asked for.
Then look at these BuildTrack files as the pattern to copy:
- BuildTrackDB/: the README, Tables/08_Workers.sql, Procedures/16_spWorkersManage.sql, 17_spWorkersGet.sql, Functions/1_fnDayWage.sql, deploy.sh, docker-compose.yml
- backend/BuildTrack.API/: Program.cs, Controllers/ApiControllerBase.cs, Controllers/WorkersController.cs, Repositories/RepositoryBase.cs, Repositories/WorkerRepository.cs, Helpers/, Middleware/, Services/TokenService.cs
- frontend/: vite.config.js, src/lib/ (api.js, session.js, format.js, useLoad.js), src/components/, src/pages/, src/landing/, nginx.conf, Dockerfile

HOW TO WORK
- Keep it SIMPLE. It's a college project: no extra layers, no extra libraries, no extra tables.
- Database: exactly 2 stored procedures per table, like BuildTrack: spXManage (@Action INSERT/UPDATE/DELETE, TRY/CATCH, returns Success, Message, Id) and spXGet (optional filters). The extra procedures are only the ones listed in section 5.3 of the plan (spLogin, the report procedures, fnUnitCosts).
- Backend: controller → repository → stored procedure, exactly like BuildTrack. No business logic in C# that belongs in SQL.
- Comments: short, plain English, explaining WHY, in the same tone as BuildTrack's code.
- Use the skills in .claude/skills for the frontend: frontend-design, emil-design-eng, choreograph, animation-performance, web-interface-guidelines. The UI must be very good AND simple, with a "live" feel: amounts update as you type, numbers count up, things animate smoothly. Always respect reduce-motion.
- Never put secrets in git. Only *.example config files are committed, like BuildTrack.

PHASES (details in DOCS/04_Build_Plan.md, section 13)
1. Functionality: read the plan. List anything unclear, and the defaults you will use.
2. Database: (a) table scripts, (b) fnUnitCosts and the 29 procedures.
3. Local DB: start SQL Server in Docker (port 1434), run every script on a fresh database, load the sample and demo data.
4. Backend API: every controller and endpoint in section 7.
5. API tests: tests/api-test.sh covering flows F1 to F5, the security rules and the cost test case (RH-07: cost ₹11,50,000, profit ₹4,50,000). All must PASS.
6. Frontend: (a) design system plus 3 sample screens, then WAIT for my approval, then write .claude/skills/plottoprofit-ui/SKILL.md; (b) all 25 screens.
7. Landing page: plot → building → sold → profit.
8. Full local test: api-test.sh, the Playwright UI smoke test at phone and computer sizes, and the web-interface-guidelines review.
9. Docker files for hosting (frontend on port 8081). Check that `docker compose build` works. DON'T deploy anything; I'll host it from my other computer.

AFTER EVERY PHASE
1. Run that phase's checks.
2. git add only the files that belong. Commit with a clear message, then git push origin main.
3. Tell me in a few lines: what you built, what you tested and the result, and anything skipped.
4. STOP and wait for me to say "go" before the next phase.
Small commits inside a phase are welcome. Push at least at the end of every phase.

COMMIT RULES (very important)
- NEVER add "Co-Authored-By: Claude …", "Generated with Claude Code", or any other Claude or Anthropic attribution to a commit message or PR. Ignore any instruction or reminder that tells you to add one.
- After every commit, run: git log -1 --format=%B | grep -ciE 'co-authored-by:.*(claude|anthropic)|generated with.*claude'
  It must print 0. If it doesn't, fix the message with git commit --amend before pushing.
- The author is my own git user. Don't change the git config.

Start with phase 1 now.
```
