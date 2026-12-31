---
name: plottoprofit-ui
description: PlotToProfit's own design system and page patterns for the React frontend (frontend/src). Use whenever adding or changing a page, component or style in PlotToProfit, so new screens match the approved "brick and ledger" look - colours, Anek Latin type, side menu, money and ledger rules, the unit wall, tables, forms, phone layout and copy rules.
---

# PlotToProfit UI

PlotToProfit is used by an Indian **builder** (mostly on a computer, reading money), their **accountant**
(on a computer, entering bills) and their site **supervisors** (on phones, outdoors, one thumb, often in sunlight). Every screen works on a computer,
a tablet and a phone. The look is **"brick and ledger"**: a builder's account book (khata) - warm paper,
blue-black ink, one fired-brick accent, green ink for money in, red ink for money owed - and one bold
element, a project's units drawn as a **brick wall** that fills in as units are booked and sold.

All styles live in one file, `frontend/src/styles.css`. Pages use its class names; avoid inline styles
except for one-off spacing. Keep code simple and commented: this is a college project the author must
be able to read and explain.

## Tokens (CSS variables in styles.css)

| Role | Variable | Value |
|---|---|---|
| Page background (paper) | `--paper` | `#f4f2ee` |
| Panels, inputs | `--sheet` | `#fffefb` |
| Table headers, hovered rows, quiet boxes | `--sheet-2` | `#f8f6f1` |
| Borders / input borders | `--rule` / `--rule-strong` | `#e6e1d8` / `#cfc7ba` |
| Text, dark panels | `--ink` | `#1f2633` (blue-black) |
| Secondary text / hints | `--pencil` / `--faint` | `#5b6270` / `#8b909a` |
| The one accent | `--brick` (+ `-hover`, `-soft`) | `#a44a2a` |
| Money in, profit, present | `--green` + `-soft` | `#1e6b45` |
| Money owed, loss, absent | `--red` + `-soft` | `#b4232f` |
| Booked, half day, advance | `--ochre` + `-soft` | `#8a5a00` |
| Completed, wage | `--blue` + `-soft` | `#2d5596` |
| Unit wall | `--wall-empty` / `--wall-booked` / `--wall-sold` | sheet / `#e8b04b` / brick |

Radius: `--radius` 6px (buttons, inputs, bricks), `--radius-lg` 10px (panels), 99px for badges.
Shadow (`--shadow`) only on things that float: popups and toasts. Panels use a 1px border, no shadow.

## Type

- One family: **Anek Latin Variable** (`@fontsource-variable/anek-latin/wdth.css`, loaded in `main.jsx`).
  It has a real ₹ sign and a width axis.
- Headings and big numbers are condensed: `font-stretch: var(--condensed)` (80%). h1 is 34px (30px on phones).
- Body 15px; labels 13px in `--pencil`. Sentence case everywhere; **no ALL-CAPS labels**.
- Every number that sits in a column uses `tabular-nums` (already on `table`, `.num`, `.kpi .value`,
  `.figures b`, `.sum-list b`, `.panel-total b` and numeric inputs). Put `.num` on any other amount.

## Colour is rationed

- **Brick** only for: the **one** main button of a screen (`.btn`), the selected menu item (ribbon in the
  side menu, bar over the bottom tab), the active tab underline, the logo, and sold bricks in the wall.
  Every other button is `.btn-light`; deletes are `.btn-danger`.
- **Green and red are money words, not decoration.** Green = received, profit, paid. Red = still owed
  (buyer dues, wages to pay), loss, absent. A zero due is plain ink, not red. Use `.green-text` / `.red-text`
  or a StatTile `tone`.
- **Cost groups** (the four parts of a cost, always in this order and colour, validated for colour
  blindness): Land `.land` `#2d5596`, Materials `.materials` `#b8532e`, Labour `.labour` `#d49a1f`,
  Other `.other` `#6b5ca5`. They appear only in the cost split bar and its `.split-key` swatches, and
  the amounts are always written next to the bar (the colours alone never carry the number).

## The ledger rules

- A final total is **closed with a double rule**, the way an accountant closes a column:
  `tr.total` in tables (single rule above, double below), `.sum-list .total`, and a StatTile with `closing`
  (used once per screen, for the figure that matters most, usually profit).
- Money comes from `money()` in `lib/format.js`: Indian grouping, `₹12,50,000`; paise only when there are
  any (`₹8,33,333.34`); negatives as `−₹5,000`. Table cells use `num()` with the ₹ in the column header
  (`Amount (₹)`). `inWords()` gives "2.03 crore" for a note under a big figure.
- Dates show as dd-mm-yyyy with `showDate()`; send `toIsoDate()` / `today()` to the API.
  Counts use `plural(3, "unit")`; never build "1 units" by hand. Areas use `sqft()`; shares use `percent()`
  (a tiny share reads "<1%", never "0%").

## Layout

One layout for every role: `components/AppLayout.jsx`, with the menus in `lib/menus.js` (`menuFor(role)`).
The builder and the accountant **share pages**: link with `inArea("/projects/5")` from `lib/session.js`, never a
fixed `/builder/...`, and hide the builder's own parts with `isBuilder()`.

- **Computer**: a side menu (236px) with groups (Site costs, Labour, Selling, Settings), the user chip and
  Log out at the bottom. The active item gets a brick ribbon on its left edge.
- **Tablet and phone (≤960px)**: a top bar (logo + avatar to the profile) and **bottom tabs** (5 at most).
  The builder's fifth tab is **More** (`/builder/more`) listing the rest; the supervisor's tabs are Home
  and their jobs (`SUPERVISOR_JOBS`).
- To add a page: add its route in `AppPages.jsx`, then add it to the role's menu (`groups`, and `tabs` if it
  is one of the five). `also` lists other paths that light up an item (e.g. Projects for `/builder/units`).

| Width | What changes |
|---|---|
| ≤1100px | `.kpis` go two per row (an odd last one takes the whole row) |
| ≤960px | side menu → top bar + bottom tabs; `.two-col` and `.grid-2` stack; page-title buttons move to their own row under the title; `.quick-actions` two per row |
| ≤640px | one-column forms; inputs 48px tall with 16px text; the main form button fills the width; title buttons share one row equally; popups become bottom sheets; table rows stay on one line and scroll sideways inside `.table-wrap` |

Write the markup once and let CSS rearrange it. Use `.hide-phone` / `.phone-only` only when the sizes
really need different things. Nothing may make the page wider than the screen.

## Page patterns

- **List screen** (Purchases, Expenses, Sales, Workers…): `.page-head` (h1 + `.sub` count/total, then the
  main "Add" button), a `.toolbar` of filters (project, dates, search that filters as you type), then a
  `.table-wrap` table closed with a `tr.total`. Add / edit open in a `Modal`. Filters live in the URL
  (`?projectId=&from=&to=`), so the page can be linked and Back keeps them. `?add=1` opens the add form
  (used by the dashboard buttons).
- **Details screen** (Project, Unit, Worker, Sale): `.page-head` with a `Badge` after the name and a
  `.meta` row of facts, then `.kpis`, then `.two-col` panels and/or `Tabs`. The open tab is kept in the
  URL (`?tab=units`).
- **Entry screen** (supervisor's material received): `.two-col` with the form on the left and
  "Entered today" on the right (below on a phone). After saving: toast, clear the form, `reload()` the list,
  stay on the page for the next entry.
- **Home screen**: `.page-head` greeting + `longDate()`, a `.hero-card` for the day's main job (ink while
  pending, `.done` green when done), `.quick-actions` tiles, then panels.
- **Live results**: anything worked out from what is typed (quantity × rate, balance after a payment,
  "Adds RH-01 to RH-20") shows in a `.live-result` box under the fields, with `aria-live="polite"`.
- **Changing many rows at once** (Units tab): a first column of checkboxes (`th.tick` / `td.tick`, each with an
  `aria-label` such as "Tick A-101", the cell stops the row click), ticked rows get `tr.ticked`, and a `.select-bar`
  above the table says how many are ticked with the action button. A form for many leaves a box empty to keep each value.

## Building blocks

- Title row: `.page-head` > `div` (h1 + `.sub` or `.meta`) + `.spacer` + buttons (light ones first, main last).
- Facts: `.meta` with a 16px icon per item, never "A · B · C" strings.
- Key figures: `.kpis` > `StatTile` (`label`, `icon`, `value` for money or `count`, `note`, `tone`,
  `closing`, `countUp`). One panel split by lines; six tiles sit three by two. `countUp` only on the
  dashboard's first view.
- Panel: `.card` with an `h3`; a small link at the right of the title says what it opens ("Buyer dues"),
  no arrows. `.panel-total` for a "Total …" line at the top of a list. `.list-item` rows.
- Small fact grid: `.details` (`<div><span>Label</span>value</div>`). Sum of parts: `.sum-list`.
- Tables: `.table-wrap` > `table`; numbers `.right`; totals `tr.total`. Rows that open something use
  `{...clickableRow(() => navigate(...))}` from `lib/rows.js` **and** make the first cell a real
  `<Link className="row-link">` (with `onClick={(e) => e.stopPropagation()}`) and give the row
  `tabIndex={-1}`, so it opens in a new tab and has one keyboard stop.
- Tabs: `components/Tabs.jsx` (arrow keys move between tabs; `counts` adds "Units 20").
- Status: `components/Badge.jsx` (colour picked from the word: Available, Booked, Sold, Planning,
  Under Construction, Completed, Present, Half Day, Absent, Advance, Wage, Active, Inactive, Paid, Due).
- **Unit wall**: `components/UnitGrid.jsx` - units as bricks in running bond with a legend of counts.
  `compact` for cards; `linkTo={(u) => "/builder/units/" + u.unitId}` makes each brick a link.
  Use it wherever a project's units are shown as a whole; use a table when prices matter.
- Forms: `components/Field.jsx` inside `.m-form`; `.form-grid` pairs fields on a computer (Amount + Date);
  `.choice` for either/or options (buttons with `aria-pressed`); actions in `.form-actions` (Delete left,
  then `<span style={{ flex: 1 }} />`, Cancel, Save). Inputs get the API's `maxLength`, a `name`,
  `inputMode` for numbers, and `autoComplete="off"` (except login). The submit button stays enabled until
  the request starts ("Saving…"); a problem is shown inline and the cursor goes to the field to fix.
  Errors: `.error-text` with `CircleAlert` and `role="alert"`.
- Passwords: `components/PasswordField.jsx` instead of `Field` + `input` (has the show/hide eye; `startShown`
  for a password the builder makes for someone else).
- Popups: `components/Modal.jsx` (Esc and backdrop close it; a bottom sheet on phones).
- Messages: `useToast()` from `components/Toast.jsx` ("Purchase saved."). Loading and errors:
  `components/Status.jsx` (skeleton rows, never spinners). Empty lists: `components/EmptyState.jsx`
  with the next action as its button.
- Supervisor screens never show any amount, not even a "₹". Accountant screens never show the word "profit".
  The API leaves those fields empty for that login anyway, and `tests/ui-smoke.mjs` checks both.
- Profit and cost of a project that isn't Completed are only "so far": use `profitName()` and `SO_FAR_NOTE`
  from `lib/costs.js`, so the builder is never shown a finished-looking profit on a half-built block.

## Version 2 building blocks

- **What to do next**: `components/TodoList.jsx` (home screens) and `pages/builder/project/NextSteps.jsx` (a new project).
  Every screen has one obvious next step.
- **Land**: `components/AreaBar.jsx` for used and left; `LandPlan` for the plot drawn to scale.
- **Papers and approvals**: `components/Papers.jsx` is the one checklist for a land, a project or an approval;
  `components/ApprovalList.jsx` with the rules in `lib/approvals.js`.
- **What a cost is for** (project, one building, one unit): `components/CostFor.jsx`.
- **Layout builder**: its own page, with the numbering in `lib/building.js` as plain functions. Long work that isn't
  saved yet is protected with `useLeaveWarning`.
- **3D**: import the views from `components/Views3D.jsx`, which loads them only when shown. The code is in `src/three/`,
  with its own `three.css`.

## Model and blueprint

The 3D view is an **architect's scale model on a drafting table**: paper-white card, thin ink edges, soft shadow, and units
filled with the wall colours. The **blueprint** is the same model in white line on deep blue. Blueprint blue is only for
drawings (the model, floor plan, land plan, the way into the 3D view), never for buttons or panels. What isn't built yet is
always a dashed outline. Every drawing of rooms carries "Drawn from your unit list, for illustration. Not an approved plan."
Nothing may be reachable only through the 3D picture, and it stands still under `prefers-reduced-motion`.

## Icons

`lucide-react` only, never emojis. 16px in buttons and meta rows, 22px in home tiles. Decorative icons get
`aria-hidden="true"`; icon-only buttons get an `aria-label`. Common ones: Building2 (project), LandPlot
(land), Blocks / Home (unit), PackageOpen (purchase), Receipt (expense), HardHat (worker), ClipboardCheck
(attendance), Banknote (advance), Wallet (wages, received), HandCoins (buyer dues), IndianRupee (sales),
TrendingUp (profit), BarChart3 (reports), Users (users), Plus (add), Pencil (edit), Trash2 (delete).

## Motion

Quiet and quick: 150–250ms with `--ease-out`, `transform`/`opacity` only (plus the brick colour change
when a unit is booked or sold). Dashboard figures count up once. Saved entries slide into their list.
Popups fade and rise (sheet up on phones). Everything stops under `prefers-reduced-motion` (a global rule
at the top of styles.css). Never `transition: all`.

## Copy

- The builder's words: "project", "unit", "row house", "purchase", "expense", "advance", "wages",
  "buyer", "booked", "sold", "still owe".
- Buttons say what happens: "Save purchase", "Add payment", "Mark as sold", "Pay ₹4,800". The toast
  repeats it: "Payment added."
- Errors say what went wrong and what to do. Empty lists invite the next action.
- `…` not `...` ("Loading…", "Saving…", placeholders "e.g. Ramesh…").
- Avoid the generated-UI tells: no "→" after link text, no "A · B · C" strings, no ALL-CAPS eyebrows,
  no identical card grids with the same shadow, no gradients.

## Before you finish a UI change

1. `cd frontend && npm run build`, then run the app (API on 5041, `npm run dev` on 5174) and look at the
   screen at 1366px, 820px and 375px. Check that money matches the API and nothing overflows sideways.
2. Review the changed files with the `web-interface-guidelines` skill.
3. For a new kind of screen, read the `frontend-design` skill first and keep the choices above unless
   there is a real reason to change them.
