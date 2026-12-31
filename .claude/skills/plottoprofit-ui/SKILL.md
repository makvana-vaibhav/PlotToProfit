---
name: plottoprofit-ui
description: PlotToProfit's own design system and page patterns for the React frontend (frontend/src). Use whenever adding or changing a page, component or style in PlotToProfit, so new screens match the approved "drawing set" look - white sheet on a blue-grey desk, cobalt and marigold, Mona Sans, blueprint drawings, the solid/outline rule, charts, money rules, tables, forms, motion, phone layout and copy rules.
---

# PlotToProfit UI

PlotToProfit is used by an Indian **builder** (mostly on a computer, reading money), their **accountant**
(on a computer, entering bills) and their site **supervisors** (on phones, outdoors, one thumb, often in sunlight).
Every screen works on a computer, a tablet and a phone.

The look is **"the drawing set"**: an architect's sheets. The page is one white sheet lying on a cool blue-grey
desk; the menu is on the desk and the open page has an index tab joined to the sheet. The one bold thing is the
**building drawn from the builder's own units** on blueprint blue. Everything around it is quiet, spacious and
aligned to one left edge.

All styles live in one file, `frontend/src/styles.css` (the landing page and `src/three/` have their own). Pages use
its class names; avoid inline styles except for one-off spacing. Keep code simple and commented: this is a college
project the author must be able to read and explain.

## The one rule: solid or outline

**Solid = done or real. Outline or dashed = still to come.** It holds in every drawing, bar and status mark:

- a unit: outline = available, marigold = booked, cobalt = sold;
- a floor: solid line = built, dashed = still to build;
- money: solid = received, dashed = still to come; land: solid = used, dashed = left;
- a status (`Badge`): empty box = not started, half = on its way, full = done.

## Tokens (CSS variables in styles.css)

| Role | Variable | Value |
|---|---|---|
| Behind the menu / the sheet / quiet panels on it | `--desk` / `--sheet` / `--paper` | `#e6ebf5` / `#ffffff` / `#f3f5f9` |
| Thin lines / input borders, outlines | `--rule` / `--rule-strong` | `#e1e6ef` / `#c3ccdb` |
| Text / secondary / hints | `--ink` / `--pencil` / `--faint` | `#0f1e3d` / `#55617a` / `#626d84` |
| The one accent (+ `-hover`, `-soft`) | `--accent` | `#1f4bd8` cobalt |
| Booked, and the one highlight on blueprint blue | `--marigold` | `#f6b73c` |
| Blueprint surface, its text and smaller text | `--print` / `--print-ink` / `--print-soft` | `#0d2a5c` / `#eaf1ff` / `#b3c4e6` |
| Sold units on blueprint blue | `--print-sold` | `#6f9cff` |
| Profit, received / owed, loss, absent | `--green` / `--red` | `#0f7a4d` / `#c22f3a` |
| Something missing or running out | `--ochre` + `-soft` | `#8a5a00` |

Radius: 8 for controls and units, 14 for panels, 20 for the sheet, blueprint panels and popups.
`--shadow` only on things that float (popups, toasts). Never a border and a shadow around every section.

**Colour is rationed.** Cobalt: the **one** main button of a screen (`.btn`), the selected thing, sold units, money
received in a bar. Every other button is `.btn-light`; deletes are `.btn-danger`. Green and red are money words, not
decoration (`.green-text`, `.red-text`, a StatTile `tone`); a zero due is plain ink. No gradients, no glass blur.

**Cost groups**, always in this order and colour: Land `.land` `#00919f`, Materials `.materials` `#d9662a`,
Labour `.labour` `#6f5bd0`, Other `.other` `#7f8ba3` (grey on purpose). They were checked for colour blindness, and the
amount is always written beside the bar.

## Type

One family, **Mona Sans Variable** (loaded in `main.jsx`): body 15px at 400, labels 500, buttons and names 600.
Headings and big figures are wide (`font-stretch: var(--display)`, 112%), 650, tight. h1 is 40px (31 on phones), the
main figure 46 (40). Numbers use the font's normal figures: its tabular ones have slashed zeros and are hard to read
in rupees. Sentence case everywhere; no ALL-CAPS labels.

## Money, dates and roles

- `money()` in `lib/format.js`: Indian grouping, `₹12,50,000`; paise only when there are any; negatives as `−₹5,000`.
  Table cells use `num()` with the ₹ in the column header (`Amount (₹)`). `inWords()` gives "2.03 crore".
- Dates show with `showDate()` (dd-mm-yyyy); send `toIsoDate()` / `today()` to the API. Counts use `plural(3, "unit")`,
  areas `sqft()` / `sqyd()`, shares `percent()` (a tiny share reads "<1%").
- Supervisor screens never show any amount, not even a "₹". Accountant screens never show the word "profit".
  The API leaves those fields empty for that login anyway, and `tests/ui-smoke.mjs` checks both.
- Profit and cost of a project that isn't Completed are only "so far": use `profitName()` and `SO_FAR_NOTE` from `lib/costs.js`.

## Frame

`components/AppLayout.jsx` for every role, with the menus in `lib/menus.js` (`menuFor(role)`). The builder and the
accountant **share pages**: link with `inArea("/projects/5")` from `lib/session.js`, never a fixed `/builder/...`, and hide
the builder's own parts with `isBuilder()`. To add a page: its route in `AppPages.jsx`, then the role's menu (`groups`,
and `tabs` if it is one of the five on phones; `also` lists other paths that light up an item).

| Width | What changes |
|---|---|
| over 1400px | the sheet fills the screen; side-by-side parts get more room |
| ≤1160px | smaller key figures, bars in one column |
| ≤960px | side menu → top bar + bottom tabs; `.two-col`, `.grid-2`, `.thirds` stack; page-title buttons go under the title |
| ≤640px | one-column forms, inputs 48px tall with 16px text, popups become bottom sheets, `table.stack` becomes a list |

Write the markup once and let CSS rearrange it. Nothing may make the page wider than the screen.

## Page patterns

- **List screen**: `.page-head` (h1 + `.sub`, then the main "Add" button), the total as a lead figure with
  `.breakdown` (figure + `RankBars`) or `.kpis`, a `.toolbar` of filters, then a table with a `tr.total`. Add and edit open
  in a `Modal`. Filters live in the URL (`lib/filters.js`); `?add=1` opens the add form.
- **Details screen**: `.page-head` with a `Badge` after the name and a `.meta` row of facts (16px icon each), then
  `.kpis`, then `.two-col` and/or `Tabs`. The open tab is kept in the URL (`?tab=units`). Parts of a tab: `<Choice view className="sub-tabs">`.
- **Home screen**: greeting + `longDate()`, the day's main thing on blueprint blue, `.quick-actions`, then what needs doing (`TodoList`).
- **Entry screen** (material received): the form at the left, "Entered today" at the right. After saving: toast, clear, reload, stay.
- **Dashboard** (`pages/builder/Dashboard.jsx`): the one figure over a `Street` of every building, the money on one scale, then projects and dues.

## Building blocks

- Key figures: `.kpis` > `StatTile`, hung on a dimension line. **One** has `lead`, first: the figure the page is about.
- A section is `.card` with an `h3`: it has no box, only space and a thin line. `.panel-total`, `.list-item`, `.details`, `.sum-list` inside it.
- Drawings: `Elevation` (buildings from the front, or with `here` the key plan of one unit), `Street` (all projects side by side),
  `UnitGrid` (floors with the top one first; `compact` for cards) + `UnitLegend`, `BlueprintCard` (the way into 3D). They are
  pictures: the numbers are always written next to them.
- Charts, plain HTML/SVG: `.bar` with coloured parts, `CostSplit`, `MoneyPicture`, `MonthChart`, `RankBars`, `AreaBar`, `CashStatement`,
  `.floors` (steps done of steps). One scale per chart, amounts written out, 2px between parts, no legend for one series.
- Either/or: `Choice` with `aria-pressed` buttons (cobalt in forms; `view` = white plate, switches what the page shows).
- Commercial and residential: shops and offices are the commercial part, flats and row houses the residential part (`partOf`, `splitParts`
  in `lib/building.js`). `PartSplit` compares the two in a table and draws nothing when a project has only one. The four kinds of project
  and of building are `<Choice className="four">`, two by two. In drawings a shop is a wide front under an awning, an office a band of
  glass, a home an ordinary window; in 3D a ledge goes round the building where the flats begin.
- Lists that can grow to hundreds (bills, sales, attendance): `<MoreRows rows columns>` shows 50 rows and a button for the next 50. Totals still count all.
- Tables: `.table-wrap` > `table.stack`; numbers `.right`. On a phone a row becomes a list item: `.t-main` (the name) and
  `.t-amount` (gets the ₹; `.no-sign` without) on the first line, the rest small under it, `.t-side` at the right, `.t-hide` left out,
  `data-label` for a cell that needs its heading. Wide reports keep their columns and scroll (`.report-table`).
- Rows that open something: `{...clickableRow(() => navigate(...))}` from `lib/rows.js`, `tabIndex={-1}` **and** a real
  `<Link className="row-link">` in the first cell (with `onClick={(e) => e.stopPropagation()}`).
- Changing many rows (Units tab): `th.tick` / `td.tick` with an `aria-label` each, ticked rows `tr.ticked`, a `.select-bar` above.
- Forms: `Field` inside `.m-form`; `.form-grid` pairs fields; actions in `.form-actions` (Delete left, an empty flex span, Cancel, Save).
  Inputs get the API's `maxLength`, a `name`, `inputMode` for numbers, `autoComplete="off"` (except login). The submit button stays
  enabled until the request starts ("Saving…"); problems show inline (`.error-text`, `role="alert"`). Anything worked out while
  typing shows in `.live-result` with `aria-live="polite"`. Passwords: `PasswordField`.
- `Modal` (Esc and backdrop close it; a sheet at the right with `wide`, a bottom sheet on phones), `useToast()`, `Status` (skeletons,
  never spinners), `EmptyState` (with the next action as its button).
- `Papers`, `ApprovalList`, `CostFor`, `NextSteps`, `lib/building.js` (layout numbering), `useLeaveWarning` (long unsaved work).
- 3D: import from `components/Views3D.jsx`, which loads it only when shown. The code is in `src/three/` with its own `three.css`. What isn't
  built yet is dashed; every drawing of rooms says it is an illustration, not an approved plan. Nothing is reachable only through 3D.
- Icons: `lucide-react` only, 16px in buttons and meta rows, 22 to 26 in tiles, no box behind them. Decorative ones get
  `aria-hidden="true"`, icon-only buttons an `aria-label`.

## Motion

Every movement explains something: where the selection went, that a row was added, how a total is made up. One entrance per
page; the drawing goes up once, the bars grow once. Never fade up every section, never lift cards on hover.

- 150 to 300ms for controls, `--ease-out` when something arrives, `--ease-in-out` when it moves from here to there; only
  `transform`, `opacity`, `clip-path` and `stroke-dashoffset`. Never `transition: all`.
- **A selection slides**: `lib/useGlide.js` moves the one `.glide` element (menu tab, tabs, choices). It is a CSS transition,
  so picking again halfway turns it around.
- Popups enter in 280ms and leave faster; a saved row flashes (`.just-added`), a deleted one fades (`tr.leaving`).
- Everything is simply in its final place under `prefers-reduced-motion` (one rule at the top of styles.css; JavaScript movement checks it too).

## Copy

- The builder's words: "project", "unit", "row house", "purchase", "expense", "advance", "wages", "buyer", "booked", "sold", "still owe".
- Buttons say what happens: "Save purchase", "Mark as sold", "Pay ₹4,800". The toast repeats it: "Payment added."
- Errors say what went wrong and what to do. Empty lists invite the next action. `…` not `...`.
- No "→" after link text, no "A · B · C" strings, no ALL-CAPS eyebrows, no identical card grids, no emojis.

## Before you finish a UI change

1. `cd frontend && npm run build`, then look at the screen at 1920, 1366, 820 and 375px (API on 5041, `npm run dev` on 5174).
   Check that money matches the API and nothing overflows sideways.
2. `cd tests && node ui-smoke.mjs`: every screen for every role, and that every button is really on top and can be pressed.
3. Review the changed files with the `web-interface-guidelines` skill. For a new kind of screen, read `frontend-design` first.
