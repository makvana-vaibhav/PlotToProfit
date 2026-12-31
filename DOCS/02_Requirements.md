# PlotToProfit: requirements

*PlotToProfit: from land purchase to profit on every unit. Version 2, 31 December 2026 (version 1: 10 December).*

*Version 2 adds the developer's requests of 31 December, marked **D**: land first, building on part of it, different flats on every floor, approvals, papers, an accountant and 3D views. See [06_Rebuild_Plan.md](06_Rebuild_Plan.md).*

## 1. Purpose

**The problem.** A builder buys a piece of land, decides what to build on it (row houses, a residential building, shops), builds it, and sells the units. Today the money side of this is kept on paper or in Excel:
- what the land cost;
- what went into each house: cement, bricks, labour, finishing;
- what each worker was paid and is still owed;
- what each unit was sold for.

So at the end the builder cannot easily answer **"what did each house cost me, and how much did I make on it?"**

**The system** records the whole project from land purchase to final sale, and answers that question for every unit.

**This is a separate project from BuildTrack.** BuildTrack is for road and site contractors: machines, trucks, client bills. This system is for builders who build and sell their own houses, flats and shops.

## 2. Where the requirements come from

| Code | Source |
|---|---|
| **V** | The client's voice recording of 10 December 2026: see [01_Voice_Requirements_Transcript.md](01_Voice_Requirements_Transcript.md). The time in brackets, such as (00:15), points to the line. |
| **N** | The developer's own notes on the idea: land is bought, divided into units to sell, built, and every expense and salary is tracked end to end instead of on paper or Excel. |
| **S** | Suggested by the developer to make the system complete. These are optional: keep or drop them. |
| **D** | The developer's requests of 31 December 2026 for version 2. |

**Priority**
- **Must**: needed for the first working version.
- **Should**: important, but can come straight after it.
- **Could**: nice to have.

## 3. Users

| User | What they do | Source |
|---|---|---|
| **Builder (owner)** | Sets up projects, land, buildings and units. Sees every cost, sale and report. Can do everything. | V, N |
| **Site supervisor** | Works on site, on one project. Marks attendance and records materials received (no rates). Sees the units and drawings, and no money. | S, D |
| **Accountant** | Enters purchases, expenses, payments to workers, receipts from buyers, and loans, on all of the builder's projects. Keeps the approvals up to date. Never sees profit. | S, D |

Buyers do not log in to the first version.

## 4. Main terms

| Term | Meaning |
|---|---|
| **Project** | One development on a piece of land, or on part of it, for example "Shivam Row Houses, Rajkot". |
| **Land** | A plot that was bought, with its seller, area, cost and papers. It can hold several projects, now or later. |
| **Building / block** | A group inside a project: a residential block, wing A, or a row of houses. |
| **Unit** | One thing that is sold: a row house, a flat or a shop. |
| **Configuration** | What a unit is inside: 1BHK, 2BHK, 3BHK, showroom. |
| **Expense** | Any money spent on the project: land, materials, labour, finishing work, other. |
| **Cost per unit** | Everything spent on one unit, plus its fair share of costs that were common to the project. |

## 5. Module 1: Projects and land

| ID | Requirement | Priority | Source |
|---|---|---|---|
| P-1 | Create a project with name, address or location, start date and status (planning, under construction, completed). | Must | V (00:00), N |
| P-2 | Record the land: seller or owner name, survey or plot number, total area, purchase price and purchase date. | Must | V (00:15) "whose land, how much it was bought for" |
| P-3 | Record other land costs separately: stamp duty, registration, brokerage, legal fees, NA conversion. They add to the land cost. | Should | S |
| P-4 | Store the project type: row houses, a residential complex (flats), a commercial building (shops and offices), or commercial + residential (shops or offices below, flats above). The last one was added at the developer's request on 31 December 2026. | Must | V (00:19, 00:50), N |
| P-5 | Keep the land papers in a checklist: sale deed, 7/12 extract, title clearance and others, each with its file and a tick once checked. | Must | D |
| P-6 | Land is its own step, before any project. A project uses all of a land or part of it, and the rest can be built on later. The app shows how much is left. | Must | D |
| P-7 | Government approvals for each land and project: what is needed, applied for, approved or running out, with numbers, dates and papers. | Must | D |
| P-8 | Keep the drawings and plans of a project, where the supervisor can open them on site. | Should | D |

## 6. Module 2: Buildings and units (what will be built)

| ID | Requirement | Priority | Source |
|---|---|---|---|
| U-1 | Add buildings or blocks to a project, each with its own floors, and show which are planned, being built or completed. | Must | V (00:19, 00:50), D |
| U-2 | Add units: a number (for example A-101, RH-07, Shop-3), a kind (row house, flat, shop or office), a size, and a floor or position. | Must | V (00:22) "what size, how many" |
| U-3 | Record size in square yards (*vaar*) for plots and row houses, and in square feet for flats and shops. Show both. | Must | V (00:22) |
| U-4 | Lay out a whole building at once. Every floor can be different: 2 flats on one and 4 on the next, 2BHK in one block and 3BHK in another, shops on the ground floor. | Must | D |
| U-5 | Each unit has a status: available, booked or sold. | Must | V (00:45) |
| U-6 | A simple chart of all units in a project, coloured by status, so the builder sees what is sold at a glance. | Should | S |
| U-7 | See the project in 3D, as a blueprint and as a floor plan, drawn from the units. | Must | D |

## 7. Module 3: Materials and expenses

| ID | Requirement | Priority | Source |
|---|---|---|---|
| M-1 | Keep a list of materials, each with its unit of measure. For example: cement (bags), bricks (pieces), sand (brass or ton), aggregate or *kapchi* (brass), steel (kg), POP (bags), tiles (box or sq ft), bathroom fittings (pieces), paint (litres). The builder can add more. | Must | V (00:28, 00:35) |
| M-2 | Record a material purchase: date, project, supplier, material, quantity, rate, and amount (worked out). | Must | V (00:28) "how much cement, how much material" |
| M-3 | Tag each purchase or expense to where it was used: the whole project, one building, or one unit. | Must | V (00:25) "per row house, how much" |
| M-4 | Record other expenses with a category: transport, electricity, water, approvals, site office, and similar. | Must | N |
| M-5 | Record finishing work as its own items: POP, bathroom accessories, flooring or tiles, plumbing, electrical, painting, doors and windows. Each item has a cost and can be tagged to a unit. | Must | V (00:35) "POP, bathroom accessories, tiles" |
| M-6 | Keep a list of suppliers with name, phone and GST number. Record payments to them and show what is still owed to each. | Should | S |
| M-7 | Attach a photo of the bill to a purchase or expense. | Could | S |
| M-8 | **Estimate per unit type:** the planned quantity and cost of each material and work item for one unit, for example "one row house needs 450 bags of cement". | Should | V (00:28) "how much cement **will be** needed" |
| M-10 | The builder's own money and loans, and the cash in hand. | Should | D |
| M-9 | **Estimate against actual:** compare the estimate with what was really spent, for each unit or unit type, and highlight overspending. | Should | V (00:28, 00:39), S |

## 8. Module 4: Finishing and contract work

The speaker lists POP, bathroom fittings and tiles (00:35). These are often given to a sub-contractor for a fixed price instead of being done by daily workers.

| ID | Requirement | Priority | Source |
|---|---|---|---|
| C-1 | Record a job given to a sub-contractor. For example: "POP for RH-01 to RH-12, ₹1,80,000, Ramesh POP works". | Should | V (00:35), S |
| C-2 | Record payments against the job and show the balance still due. | Should | S |
| C-3 | Spread the job's cost over the units it covers. | Should | S |

## 9. Module 5: Workers, attendance and pay

| ID | Requirement | Priority | Source |
|---|---|---|---|
| W-1 | Keep a list of workers: name, phone, skill and daily wage. Skills include mason or *karigar*, labourer, carpenter, plumber, electrician, tile fitter and POP worker. | Must | V (00:28) "how many workers, the workers' pay" |
| W-2 | The supervisor marks attendance every day for each project: present, half day or absent, with optional overtime hours. | Must | V (01:02) "comings and goings" (to be confirmed: transcript section 3) |
| W-3 | Record money given to a worker: advances during the week and wage payments, with date, amount and mode (cash or UPI). | Must | V (01:02) "how much they have been paid" |
| W-4 | Show each worker's balance: wages earned from attendance, minus advances and payments, gives the amount still due. | Must | V (01:02) "how much is still due" |
| W-5 | A weekly or monthly wage sheet for all workers of a project, which can be printed. | Should | N |
| W-6 | Labour cost is added to the project, and to buildings or units when the supervisor tags where the workers worked that day. | Should | V (00:25, 00:28) |

## 10. Module 6: Cost per unit (the key output)

This answers the main question in the recording: "per row house, how much does it come to" (00:25), and "what it cost and what it was sold for" (00:56).

| ID | Requirement | Priority | Source |
|---|---|---|---|
| K-1 | Work out the cost of each unit from three parts: costs tagged directly to that unit, a share of costs tagged to its building, and a share of costs tagged to the whole project (land included). | Must | V (00:25, 00:56) |
| K-2 | By default, shared costs are split by area: a 150 sq yd house carries 1.5 times the share of a 100 sq yd house. The builder can choose an equal split instead. | Must | S |
| K-3 | Show each unit's cost broken down: land, materials, labour, finishing, other. | Must | V (00:28–00:39) |
| K-4 | Show the cost per sq ft or per sq yd for each unit and for the project. | Should | S |

**Worked example.**
- **The project:** land cost ₹60,00,000. There are 20 row houses of 100 sq yd each.
- **RH-07's own costs:** ₹9,50,000 of materials, labour and finishing were tagged to RH-07 directly.
- **RH-07's total cost:** ₹9,50,000 + (₹60,00,000 ÷ 20 = ₹3,00,000 land share) = **₹12,50,000**.
- **The sale:** RH-07 sold for ₹16,00,000, so the profit is **₹3,50,000**.

## 11. Module 7: Sales and buyers

| ID | Requirement | Priority | Source |
|---|---|---|---|
| S-1 | Record the sale of a unit: buyer name, phone, address, sale date and agreed price. The unit becomes booked or sold. | Must | V (00:45) "who you sell to, what you sell" |
| S-2 | Record money received from the buyer (date, amount, mode, reference) and show the balance still to be received. | Must | V (00:56), S |
| S-3 | Show the profit for each unit: sale price minus cost per unit. | Must | V (00:56) "what it cost and what it was sold for" |
| S-4 | Treat shops and offices as units with their own cost and sale, so they can be compared with flats. | Must | V (00:50) |
| S-5 | Print a receipt for each payment received from a buyer. | Should | S |
| S-6 | A payment plan for a buyer: amounts due at booking, at slab, at possession. Remind when a payment is overdue. | Could | S |

## 12. Module 8: Reports

| ID | Report | Priority | Source |
|---|---|---|---|
| R-1 | **Project summary**: land, materials, labour, finishing and other costs, and the total. Units built, sold and unsold. Sales value, money received and profit. | Must | V (00:59) "all these things should be maintained" |
| R-2 | **Cost per unit**: every unit with its cost breakdown, sale price and profit. | Must | V (00:25, 00:56) |
| R-3 | **Material report**: quantity and amount of each material bought for a project. | Must | V (00:28) |
| R-4 | **Worker dues**: what each worker has earned, been paid, and is still owed. | Must | V (01:02) |
| R-5 | **Buyer dues**: what each buyer has paid and still owes. | Should | S |
| R-6 | **Supplier dues**: what is still owed to each supplier. | Should | S |
| R-7 | **Estimate against actual** for each unit type. | Should | V (00:28), S |
| R-8 | Export any report to Excel or PDF. | Should | N |
| R-9 | **Cash**: what came in, what went out, and the cash in hand. | Should | D |

## 13. Non-functional requirements

| ID | Requirement |
|---|---|
| NF-1 | A web application that also works well in a phone browser, because supervisors enter data on site. |
| NF-2 | Login with a role. Each user sees only what their role allows. |
| NF-3 | Amounts in Indian rupees with Indian grouping (₹12,50,000). Dates as dd-mm-yyyy. |
| NF-4 | English screens. Gujarati labels are a Could. |
| NF-5 | Every entry records who made it and when. |
| NF-6 | Daily automatic backup of the database. |
| NF-7 | Totals and reports are worked out by the system, never typed in, so they always match the entries. |

**Suggested technology.** Use the same stack as BuildTrack and Aarogyam: ASP.NET Core Web API, SQL Server with stored procedures, and React. The developer already knows it, and parts can be reused, such as login, the worker list and attendance screens, and report printing.

## 14. Out of scope for this version

**Not in version 2, dropped to keep it simple:** estimates (M-8, M-9, R-7: quotations were removed on request), supplier accounts (M-6, R-6), contract jobs (C-1 to C-3: they are entered as expenses), payment plans (S-6), overtime, and tagging a worker's day to a building (W-6).

**Could come later:** a work plan with dates, daily notes with photos, quality checks before work is covered, accident notes, contacts of the architect and engineer, handover and complaints, and rent.

These are real needs for a commercial product, but too large for this project:
- RERA compliance and the separate 70% bank account (the registration itself is tracked under approvals);
- GST invoices and returns, and Tally integration;
- bank loans for buyers;
- a buyer login portal;
- leads and brokers (CRM);
- machines and vehicles, which BuildTrack covers.

## 15. Main data

The 17 tables are in [03_Database_Dictionary.md](03_Database_Dictionary.md).

## 16. Questions to ask the client

1. **Area units:** are plots and row houses always measured in square yards (*vaar*), and flats and shops in square feet? (transcript 00:22)
2. **"આવક-જાવક" (01:02):** did he mean the workers' attendance, or only money paid to them?
3. **Sharing common costs:** should land and other common costs be shared between units by area, or equally? Is a shop's share different from a flat's?
4. **Materials:** are materials bought for each project separately, or stocked in one store and moved between sites?
5. **Workers:** are they paid daily, weekly or monthly? Do they move between projects?
6. **Finishing work:** which jobs go to sub-contractors at a fixed price, and which are done by his own workers?
7. **Buyers:** do they pay in instalments tied to construction stages? Are there home loans?
8. **Data entry:** who will enter data on site, and do they use a smartphone?
9. **Current records:** can we get a sample of his current paper or Excel sheets, so the screens match how he already works?
10. **Mixed projects:** can one project have row houses and a residential building together? *(Decided: yes. A project can have several buildings, each of its own kind, and one building can be Commercial + Residential.)*
