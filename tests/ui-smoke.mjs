// UI smoke test for PlotToProfit (DOCS/04_Build_Plan.md section 10).
//
//   cd tests && npm install          # once: installs playwright-core (no browser download)
//   node ui-smoke.mjs                # the app on http://localhost:5174 (npm run dev in frontend/)
//   APP_URL=http://localhost:8081 BROWSER=chrome node ui-smoke.mjs
//
// It uses a browser that is already installed: Microsoft Edge by default, or BROWSER=chrome.
// It needs the API running with the demo data (PlotToProfitDB/setup-local.sh) and without Email:Host,
// so the emailed codes are saved in backend/PlotToProfit.API/dev-mail (or DEV_MAIL), where the test reads them.
//
// What it does:
//  1. Opens every screen as the builder and as the supervisor, at computer and phone sizes,
//     and checks each one: a heading, no console errors, no failed API calls,
//     no "Something went wrong", nothing wider than the screen.
//  2. Runs flows F1 to F5 through the screens, with a project, worker and supervisor of its own,
//     and checks the numbers: RH-07's cost and profit, the wage balance after paying.
//     Then F6: a quotation typed in, its live estimate, saved, printed, approved and made into a
//     project, checking that no estimated cost becomes a real one.
//     PDF_OUT=quote.pdf also saves the printed quotation as a PDF.
//     And F0: a new builder signs up from the landing page with an emailed code and opens every screen with no data yet.
//  3. Deletes everything it made, through the API, so the demo data is left as it was.
//     Only F0's login stays (a builder account can't be deleted); no other builder sees it.
//  Parts that don't touch each other's data run at the same time, so their lines may be mixed.
// Don't run it at the same time as api-test.sh: both work in the demo builder's account.
// Prints PASS or FAIL per check and exits with 1 if any check fails.

import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const APP = (process.env.APP_URL || "http://localhost:5174").replace(/\/$/, "");
const BROWSER = process.env.BROWSER || "msedge";
const BUILDER = { phone: "9999999999", password: "Builder@123" };       // demo logins (seed data)
const SUPERVISOR = { phone: "8888888888", password: "Supervisor@123" };
const SIZES = {
  computer: { viewport: { width: 1366, height: 860 } },
  phone: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true },
};

let failures = 0;
let passes = 0;
function check(name, passed, detail = "") {
  if (passed) passes++; else failures++;
  console.log(`${passed ? "PASS" : "FAIL"}  ${name}${!passed && detail ? `  (${detail})` : ""}`);
}

// ---------- API helpers (to look up ids and to clean up) ----------

async function api(method, path, token, body) {
  const res = await fetch(APP + "/api" + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
}
async function apiLogin({ phone, password }) {
  const { data } = await api("POST", "/auth/login", null, { phoneNumber: phone, password });
  return data.token;
}

// The newest code emailed to this address. Without a mail account the API saves its emails as text files.
const DEV_MAIL = process.env.DEV_MAIL || fileURLToPath(new URL("../backend/PlotToProfit.API/dev-mail/", import.meta.url));
function mailedCode(email) {
  const mail = readdirSync(DEV_MAIL).sort().map((f) => readFileSync(`${DEV_MAIL}/${f}`, "utf8")).filter((t) => t.startsWith(`To: ${email}\n`)).pop();
  return mail?.match(/Your code is (\d{6})/)[1];
}

// ---------- Browser helpers ----------

// Every page records its own problems: console errors, uncaught errors, failed API calls.
function watch(page) {
  page.problems = [];
  page.on("console", (m) => { if (m.type() === "error") page.problems.push("console: " + m.text().slice(0, 160)); });
  page.on("pageerror", (e) => page.problems.push("error: " + e.message.slice(0, 160)));
  page.on("response", (r) => { if (r.url().includes("/api/") && r.status() >= 500) page.problems.push(`API ${r.status()} ${r.url()}`); });
  return page;
}

async function login(page, who) {
  await page.goto(APP + "/login");
  await page.fill('input[name="phone"]', who.phone);
  await page.fill('input[name="password"]', who.password);
  await page.click('button:has-text("Log in")');
  await page.waitForURL(/\/(builder|supervisor)/);
}

// Waits until the page has its data: no requests running and no skeleton rows left.
async function settle(page) {
  await page.waitForLoadState("networkidle");
  await page.waitForFunction(() => !document.querySelector("main .skeleton"), null, { timeout: 10000 }).catch(() => {});
}

// True once the text shows on the page (lists reload just after a save, so wait a little).
async function shows(page, text) {
  return page.locator(`main :text("${text}")`).first().waitFor({ timeout: 5000 }).then(() => true, () => false);
}

// True once the element's text includes all the given amounts. Money figures count up
// to their new value for a moment after they change, so keep reading for up to 5 seconds.
async function reads(locator, ...amounts) {
  for (let tries = 0; tries < 25; tries++) {
    const text = await locator.innerText().catch(() => "");
    if (amounts.every((a) => text.includes(a))) return true;
    await new Promise((r) => setTimeout(r, 200));
  }
  return false;
}

// Opens a screen and checks it.
async function visit(page, path, label) {
  page.problems.length = 0;
  await page.goto(APP + path);
  await settle(page);
  const found = await page.evaluate(() => ({
    h1: document.querySelector("h1")?.textContent.trim() || "",
    broken: document.body.innerText.includes("Something went wrong"),
    loadError: document.querySelector(".status-msg")?.textContent || "",
    wide: document.documentElement.scrollWidth > window.innerWidth + 1,
  }));
  const problems = [...page.problems];
  if (!found.h1) problems.push("no heading");
  if (found.broken) problems.push('"Something went wrong" on the page');
  if (found.loadError) problems.push("load error: " + found.loadError);
  if (found.wide) problems.push("wider than the screen");
  check(`${label}: ${path}`, problems.length === 0, problems.join("; "));
}

// ---------- 1. Every screen, both roles, both sizes ----------

async function tour(browser, ids, size, role) {
  const builderPages = [
    "/builder", "/builder/projects", `/builder/projects/${ids.project}`, `/builder/projects/${ids.project}?tab=units`,
    `/builder/projects/${ids.project}?tab=purchases`, `/builder/projects/${ids.project}?tab=expenses`,
    `/builder/projects/${ids.project}?tab=attendance`, `/builder/projects/${ids.project}?tab=sales`,
    `/builder/units/${ids.unit}`, "/builder/materials", "/builder/purchases", "/builder/expenses",
    "/builder/workers", `/builder/workers/${ids.worker}`, "/builder/attendance", "/builder/wages",
    "/builder/sales", `/builder/sales/${ids.sale}`, "/builder/reports", "/builder/reports?report=unit-cost",
    "/builder/reports?report=materials", "/builder/reports?report=worker-dues", "/builder/reports?report=buyer-dues",
    "/builder/users", "/builder/more", "/profile",
    "/builder/quotations", "/builder/quotations/new",
    ...(ids.quotation ? [`/builder/quotations/${ids.quotation}`, `/builder/quotations/${ids.quotation}/edit`] : []),
  ];
  const supervisorPages = [
    "/supervisor", "/supervisor/attendance", "/supervisor/purchase", "/supervisor/expense",
    "/supervisor/advance", "/supervisor/project", "/supervisor/project?tab=units", "/profile",
  ];

  console.log(`-- Every ${role} screen at ${size} size`);
  const context = await browser.newContext(SIZES[size]);
  const page = watch(await context.newPage());
  if (role === "builder") {
    for (const path of ["/", "/login", "/signup", "/forgot-password"]) await visit(page, path, `${size}, public`);
    await login(page, BUILDER);
    for (const path of builderPages) await visit(page, path, `${size}, builder`);
  } else {
    await login(page, SUPERVISOR);
    for (const path of supervisorPages) await visit(page, path, `${size}, supervisor`);
    await page.goto(APP + "/builder");
    await page.waitForURL(/\/supervisor/);
    check(`${size}, a supervisor opening /builder is sent back to their own home`, page.url().endsWith("/supervisor"));
  }
  await context.close();
}

// ---------- 1b. F0: a new builder signs up and starts with nothing ----------

async function signUpFlow(browser, stamp) {
  console.log("-- F0 A new builder signs up (phone)");
  const context = await browser.newContext(SIZES.phone);
  const p = watch(await context.newPage());
  const phone = "6" + String(stamp).padStart(9, "0");
  await p.goto(APP + "/");
  await p.locator('.lp-hero a:has-text("Create an account")').click();
  await p.waitForURL(/\/signup$/);
  await p.fill('input[name="fullName"]', `Smoke Builder ${stamp}`);
  const email = `smoke-${stamp}@example.com`;
  await p.fill('input[name="phone"]', BUILDER.phone);
  await p.fill('input[name="email"]', email);
  await p.fill('input[name="password"]', "Smoke@1234");
  await p.fill('input[name="again"]', "Smoke@12345");
  const kind = (page, name) => page.getAttribute(`input[name="${name}"]`, "type");
  const eye = (page, name) => page.locator(`.password-box:has(input[name="${name}"]) button`);
  check("a password is hidden at first", await kind(p, "password") === "password");
  await eye(p, "password").click();
  check("the eye shows what was typed, in that box only", await kind(p, "password") === "text"
    && await p.inputValue('input[name="password"]') === "Smoke@1234" && await kind(p, "again") === "password"
    && await eye(p, "password").getAttribute("aria-label") === "Hide password" && p.url().endsWith("/signup"));
  await eye(p, "password").press("Enter");   // with the keyboard too, without sending the form
  check("pressing it again hides it", await kind(p, "password") === "password" && await p.locator(".error-text").count() === 0);
  await p.click('button:has-text("Send code")');
  check("sign up: two different passwords are refused", await reads(p.locator(".error-text"), "not the same"));
  await p.fill('input[name="again"]', "Smoke@1234");
  await p.click('button:has-text("Send code")');
  check("sign up: a number with an account is refused", await reads(p.locator(".error-text"), "already has an account"));
  p.problems.length = 0;   // the browser logs that refusal (HTTP 400) as a console error
  await p.fill('input[name="phone"]', phone);
  await p.click('button:has-text("Send code")');
  await p.waitForSelector('input[name="code"]');
  check("sign up: it asks for the code sent to their email", await reads(p.locator(".login-box"), email, "ask for a new code in")
    && await p.evaluate(() => document.activeElement.name) === "code");
  const code = mailedCode(email);
  await p.fill('input[name="code"]', String((Number(code) + 1) % 1000000).padStart(6, "0"));
  await p.click('button:has-text("Create account")');
  check("sign up: a wrong code is refused", await reads(p.locator(".error-text"), "not right"));
  p.problems.length = 0;
  await p.fill('input[name="code"]', code);
  await p.click('button:has-text("Create account")');
  await p.waitForURL(/\/builder$/);
  await settle(p);
  check("sign up: straight to their own dashboard, without the demo project",
    await p.locator('main :text("Shivam")').count() === 0 && p.problems.length === 0, p.problems.join("; "));
  for (const path of ["/builder", "/builder/projects", "/builder/quotations", "/builder/quotations/new", "/builder/materials",
    "/builder/purchases", "/builder/expenses", "/builder/workers", "/builder/attendance", "/builder/wages", "/builder/sales",
    "/builder/reports", "/builder/reports?report=unit-cost", "/builder/reports?report=materials", "/builder/reports?report=worker-dues",
    "/builder/reports?report=buyer-dues", "/builder/users", "/profile"]) await visit(p, path, "new builder, no data yet");
  check("the profile page has an eye on all four password boxes", await p.locator('.password-box button[aria-label="Show password"]').count() === 4);

  // Profile: change the email, then use the new one for a forgotten password
  const second = `smoke-new-${stamp}@example.com`;
  await p.fill('input[name="email"]', second);
  await p.fill('input[name="emailPassword"]', "Smoke@1234");
  await p.click('button:has-text("Send code")');
  await p.waitForSelector('input[name="code"]');
  await p.fill('input[name="code"]', mailedCode(second));
  await p.click('button:has-text("Save email")');
  check("profile: the new email is saved after its code", await reads(p.locator(".details").first(), second));
  await settle(p);
  await p.evaluate(() => localStorage.clear());
  await p.goto(APP + "/login");
  await p.click('a:has-text("Forgot your password?")');
  await p.fill('input[name="email"]', email);   // no longer on the account, and a code was asked for just now or not at all
  await p.click('button:has-text("Send code")');
  await p.locator('input[name="code"], .error-text').first().waitFor();
  check("forgot password: it never says whether an email has an account", !(await p.locator(".login-box").innerText()).includes("no account"));
  await login(p, { phone, password: "Smoke@1234" });
  check("sign up: they can log in again", p.url().endsWith("/builder"), p.url());
  await context.close();
}

// ---------- 2. Flows F1 to F5 through the screens ----------

async function flows(browser, stamp, made) {
  const projectName = `Smoke Homes ${stamp}`;
  const workerName = `Smoke Worker ${stamp}`;
  const supervisor = { name: `Smoke Supervisor ${stamp}`, phone: "7" + String(stamp).slice(-9).padStart(9, "0"), password: "Smoke@1234" };

  // F1: the builder sets up a project on a computer
  console.log("\n-- F1 Setting up a project (builder, computer)");
  const office = await browser.newContext(SIZES.computer);
  const b = watch(await office.newPage());
  await login(b, BUILDER);

  await b.goto(APP + "/builder/projects");
  await settle(b);
  await b.click('main button:has-text("Add project")');
  await b.fill('.modal input[name="projectName"]', projectName);
  await b.fill('.modal input[name="location"]', "Rajkot");
  await b.fill('.modal input[name="landOwnerName"]', "Test Owner");
  await b.fill('.modal input[name="landAreaSqYd"]', "2000");
  await b.fill('.modal input[name="landPrice"]', "1000000");
  await b.click('.modal button:has-text("Add project")');
  await b.waitForURL(/\/builder\/projects\/\d+\?tab=units/);
  made.project = Number(b.url().match(/projects\/(\d+)/)[1]);
  check("add a project: it opens on its Units tab", made.project > 0);

  await settle(b);
  await b.click('main button:has-text("Add units")');
  await b.fill('.modal input[name="toNumber"]', "8");
  await b.click('.modal button:has-text("Add 8 units")');
  await b.waitForSelector(".modal", { state: "detached" });
  await settle(b);
  // The list reloads after the popup closes: wait up to 5s for the 8 rows
  await b.waitForFunction(() => document.querySelectorAll("main tbody tr:not(.total)").length === 8, null, { timeout: 5000 }).catch(() => {});
  const unitRows = await b.locator("main tbody tr:not(.total)").count();
  check("add RH-01 to RH-08 in one go", unitRows === 8, `${unitRows} unit rows`);

  await b.goto(APP + "/builder/materials");
  await settle(b);
  await b.click('main button:has-text("Add material")');
  await b.fill('.modal input[name="materialName"]', `Smoke Tiles ${stamp}`);
  await b.fill('.modal input[name="measureUnit"]', "Box");
  await b.click('.modal button:has-text("Save material")');
  await b.waitForSelector(".modal", { state: "detached" });
  check("add a material", await shows(b, `Smoke Tiles ${stamp}`));

  await b.goto(APP + "/builder/workers");
  await settle(b);
  await b.click('main button:has-text("Add worker")');
  await b.fill('.modal input[name="fullName"]', workerName);
  await b.fill('.modal input[name="skill"]', "Mason");
  await b.fill('.modal input[name="dailyWage"]', "800");
  await b.click('.modal button:has-text("Add worker")');
  await b.waitForSelector(".modal", { state: "detached" });
  check("add a worker", await shows(b, `${workerName}`));

  await b.goto(APP + "/builder/users");
  await settle(b);
  await b.click('main button:has-text("Add supervisor")');
  await b.fill('.modal input[name="fullName"]', supervisor.name);
  await b.fill('.modal input[name="phoneNumber"]', supervisor.phone);
  await b.fill('.modal input[name="password"]', supervisor.password);
  await b.selectOption('.modal select[name="projectId"]', String(made.project));
  await b.click('.modal button:has-text("Add supervisor")');
  await b.waitForSelector(".modal", { state: "detached" });
  check("add a supervisor for the project", await shows(b, `${supervisor.name}`));
  check("F1 had no console errors or failed API calls", b.problems.length === 0, b.problems.join("; "));

  // F2: the new supervisor's day on site, on a phone
  console.log("\n-- F2 A day on site (supervisor, phone)");
  const site = await browser.newContext(SIZES.phone);
  const s = watch(await site.newPage());
  await login(s, { phone: supervisor.phone, password: supervisor.password });
  await settle(s);
  check("home shows the project", await shows(s, `${projectName}`));

  await s.goto(APP + "/supervisor/attendance");
  await settle(s);
  const row = s.locator(".att-row", { hasText: workerName });
  await row.locator('button:has-text("Present")').click();
  await s.click('main button:has-text("Save attendance")');
  await s.waitForURL(/\/supervisor$/);
  check("mark the worker present; saving goes back home", true);

  await s.goto(APP + "/supervisor/purchase");
  await settle(s);
  await s.selectOption('select[name="materialId"]', { label: "Cement (Bag)" });
  await s.fill('input[name="quantity"]', "200");
  await s.fill('input[name="rate"]', "380");
  check("purchase: the amount works itself out (200 × ₹380)", (await s.locator("main .live-result").first().innerText()).includes("₹76,000"));
  await s.click('main button:has-text("Save purchase")');
  await s.waitForSelector(".toast");
  check("save the cement purchase for the whole project", (await s.locator(".toast").last().innerText()).includes("₹76,000"));

  await s.goto(APP + "/supervisor/expense");
  await settle(s);
  await s.selectOption('select[name="unitId"]', { label: "RH-07" });
  await s.selectOption('select[name="category"]', "Finishing Work");
  await s.fill('input[name="description"]', "POP work");
  await s.fill('input[name="amount"]', "45000");
  await s.fill('input[name="paidTo"]', "Ramesh");
  await s.click('main button:has-text("Save expense")');
  await s.waitForSelector(".toast");
  check("save the POP expense for RH-07", (await s.locator(".toast").last().innerText()).includes("₹45,000"));

  made.worker = (await api("GET", `/workers?search=${encodeURIComponent(workerName)}`, made.builderToken)).data[0].workerId;
  await s.goto(APP + `/supervisor/advance?workerId=${made.worker}`);
  await settle(s);
  check("advance: the worker is owed one day's wage, ₹800", (await s.locator("main .live-result").first().innerText()).includes("₹800"));
  await s.fill('input[name="amount"]', "500");
  await s.click('main button:has-text("Give ₹500")');
  await s.waitForSelector(".toast");
  await settle(s);
  check("give ₹500: the new balance, ₹300, shows straight away", await reads(s.locator("main .live-result").first(), "₹300"));
  check("F2 had no console errors or failed API calls", s.problems.length === 0, s.problems.join("; "));
  await site.close();

  // F3: the builder pays the worker
  console.log("\n-- F3 Paying workers (builder)");
  b.problems.length = 0;
  await b.goto(APP + "/builder/wages");
  await settle(b);
  await b.click(`main button[aria-label="Pay ${workerName}"]`);
  check("Pay starts at the balance, ₹300", (await b.inputValue('.modal input[name="amount"]')) === "300");
  await b.click('.modal button:has-text("Pay ₹300")');
  await b.waitForSelector(".modal", { state: "detached" });
  await settle(b);
  // The list reloads after the popup closes: wait up to 5s for the worker to leave it
  await b.locator(`main button[aria-label="Pay ${workerName}"]`).waitFor({ state: "detached", timeout: 5000 }).catch(() => {});
  check("after paying, the worker is no longer in Still owed", await b.locator(`main button[aria-label="Pay ${workerName}"]`).count() === 0);

  // F4: the builder sells RH-07
  console.log("\n-- F4 Selling a unit (builder)");
  const units = (await api("GET", `/units?projectId=${made.project}`, made.builderToken)).data;
  made.unit = units.find((u) => u.unitNumber === "RH-07").unitId;
  await b.goto(APP + `/builder/sales?add=1&projectId=${made.project}&unitId=${made.unit}`);
  await settle(b);
  await b.fill('.modal input[name="buyerName"]', "Smoke Buyer");
  await b.fill('.modal input[name="buyerPhone"]', "9123456780");
  await b.fill('.modal input[name="buyerAddress"]', "Rajkot");
  await b.fill('.modal input[name="salePrice"]', "300000");
  await b.click('.modal button:has-text("Book unit")');
  await b.waitForURL(/\/builder\/sales\/\d+$/);
  made.sale = Number(b.url().match(/sales\/(\d+)/)[1]);
  await settle(b);
  check("book RH-07: the sale opens, the unit is Booked", (await b.locator("h1 .badge").innerText()).includes("Booked"));

  await b.click('main button:has-text("Add payment")');
  await b.fill('.modal input[name="amount"]', "100000");
  await b.click('.modal button:has-text("Add payment")');
  await b.waitForSelector(".modal", { state: "detached" });
  await settle(b);
  check("add a ₹1,00,000 payment: the balance is ₹2,00,000", await reads(b.locator("main .kpi", { hasText: "Balance" }), "₹2,00,000"));

  b.once("dialog", (d) => d.accept());
  await b.click('main button:has-text("Mark as sold")');
  await b.waitForFunction(() => document.querySelector("h1 .badge")?.textContent.includes("Sold"));
  check("mark as sold: the unit is Sold", true);

  // F5: the result. Common costs = land ₹10,00,000 + cement ₹76,000 + one day's wage ₹800 = ₹10,76,800,
  // shared over 8 equal units: ₹1,34,600 each. RH-07 also has its own ₹45,000 POP work.
  // Cost ₹1,79,600; sold for ₹3,00,000; profit ₹1,20,400.
  console.log("\n-- F5 Seeing the result (builder)");
  await b.goto(APP + `/builder/units/${made.unit}`);
  await settle(b);
  check("unit details: RH-07 cost ₹1,79,600", await reads(b.locator("main .kpis"), "₹1,79,600"));
  check("unit details: RH-07 profit ₹1,20,400", await reads(b.locator("main .kpis"), "₹1,20,400"));

  await b.goto(APP + `/builder/reports?report=unit-cost&projectId=${made.project}`);
  await settle(b);
  const reportRow = await b.locator("main tbody tr", { hasText: "RH-07" }).innerText();
  check("Reports, Unit cost & profit: RH-07 shows the same cost and profit", reportRow.includes("1,79,600") && reportRow.includes("1,20,400"), reportRow.replace(/\s+/g, " "));

  await b.goto(APP + "/builder");
  await settle(b);
  check("the dashboard shows the new project", await shows(b, `${projectName}`));
  check("F3 to F5 had no console errors or failed API calls", b.problems.length === 0, b.problems.join("; "));
  await office.close();
}

// ---------- 2b. F6: a quotation, from estimate to project ----------
// Land ₹10,00,000; material 500 Bag × ₹400 = ₹2,00,000, labour 1,000 man-days × ₹700 = ₹7,00,000,
// contractor ₹1,00,000: construction ₹10,00,000; other ₹50,000; contingency 5% of ₹10,50,000 = ₹52,500.
// Investment ₹21,02,500. Four flats of 1,000 sq ft at ₹15,00,000: sales ₹60,00,000, profit ₹38,97,500.
// Each flat costs ₹5,25,625 (a quarter), profit ₹9,74,375 each.
async function quotationFlow(browser, stamp, made) {
  console.log("\n-- F6 A quotation, from estimate to project (builder, computer)");
  const office = await browser.newContext(SIZES.computer);
  const b = watch(await office.newPage());
  await login(b, BUILDER);
  const name = `Smoke Quote ${stamp}`;

  await b.goto(APP + "/builder/quotations/new");
  await settle(b);
  await b.fill('input[name="quotationName"]', name);
  await b.getByRole("button", { name: "Apartments", exact: true }).click();
  await b.fill('input[name="location"]', "Smoke test");
  await b.fill('input[name="landPrice"]', "1000000");
  check("a new quotation's first unit group follows the type (Apartments: Flat)", (await b.inputValue('select[name="units.0.unitType"]')) === "Flat");
  await b.fill('input[name="units.0.prefix"]', "SQ-");
  await b.fill('input[name="units.0.unitCount"]', "4");
  await b.fill('input[name="units.0.areaSqFt"]', "1000");
  await b.fill('input[name="units.0.salePrice"]', "1500000");
  // The four empty lines are Material, Labour, Contractor and Other, in that order
  const line = async (n, description, quantity, rate) => {
    await b.fill(`input[name="items.${n}.description"]`, description);
    if (quantity) await b.fill(`input[name="items.${n}.quantity"]`, quantity);
    await b.fill(`input[name="items.${n}.rate"]`, rate);
  };
  await line(0, "Cement", "500", "400");
  await line(1, "Masons", "1000", "700");
  await line(2, "RCC contract", "", "100000");
  await line(3, "Approvals", "", "50000");
  const live = await b.locator(".q-summary").innerText();
  check("the estimate works itself out while typing: investment ₹21,02,500, profit ₹38,97,500",
    live.includes("₹21,02,500") && live.includes("₹38,97,500"), live.replace(/\s+/g, " "));
  check("each flat: cost ₹5,25,625, profit ₹9,74,375 (shown under the group)",
    (await b.locator(".line-note").first().innerText()).includes("₹5,25,625"));

  await b.click('button:has-text("Save quotation")');
  await b.waitForURL(/\/builder\/quotations\/\d+$/);
  made.quotation = Number(b.url().split("/").pop());
  await settle(b);
  check("saved: the quotation page shows the same investment and profit", await reads(b.locator("main .kpis"), "₹21,02,500", "₹38,97,500"));
  const unitRow = await b.locator("main tbody tr", { hasText: "SQ-01 to SQ-04" }).innerText();
  check("unit-wise: SQ-01 to SQ-04 cost 5,25,625 and profit 9,74,375 each", unitRow.includes("5,25,625") && unitRow.includes("9,74,375"), unitRow.replace(/\s+/g, " "));

  // Printing (and "Save as PDF"): the letterhead shows, the buttons don't
  await b.emulateMedia({ media: "print" });
  check("printed: the letterhead shows and the buttons are hidden",
    await b.locator(".q-print-head").isVisible() && !(await b.locator(".head-actions").isVisible()));
  if (process.env.PDF_OUT) await b.pdf({ path: process.env.PDF_OUT, format: "A4", printBackground: true });
  await b.emulateMedia({ media: "screen" });

  await b.click('main button:has-text("Approve")');
  check("approve it", await reads(b.locator("h1 .badge"), "Approved"));
  await b.click('main button:has-text("Make it a project")');
  await b.fill('.modal input[name="projectName"]', `Smoke Quote Project ${stamp}`);
  await b.click('.modal button:has-text("Create project")');
  await b.waitForURL(/\/builder\/projects\/\d+$/);
  made.quotationProject = Number(b.url().split("/").pop());
  await settle(b);
  check("make it a project: the project opens, made from the quotation", await shows(b, "From quotation"));
  check("the project's cost is only the land actually paid (₹10,00,000), no estimate added",
    await reads(b.locator("main .kpis"), "₹10,00,000"));
  const card = await b.locator("main .card", { hasText: "Estimate and actual" }).innerText();
  check("estimate and actual are shown side by side: ₹21,02,500 estimated, ₹10,00,000 spent",
    card.includes("₹21,02,500") && card.includes("₹10,00,000"), card.replace(/\s+/g, " "));
  const units = (await api("GET", `/units?projectId=${made.quotationProject}`, made.builderToken)).data;
  check("the project has the four units SQ-01 to SQ-04", units.map((u) => u.unitNumber).sort().join(",") === "SQ-01,SQ-02,SQ-03,SQ-04");

  await b.goto(APP + `/builder/quotations/${made.quotation}`);
  await settle(b);
  check("the quotation is now Converted, with no Edit button", (await b.locator("h1 .badge").innerText()).includes("Converted")
    && await b.locator('main a:has-text("Edit")').count() === 0);
  await b.goto(APP + "/builder");
  await settle(b);
  check("F6 had no console errors or failed API calls", b.problems.length === 0, b.problems.join("; "));
  await office.close();
}

// ---------- 3. Clean up through the API, newest first ----------

async function buildingFlow(browser, stamp, made) {
  console.log("\n-- F7 A whole building of flats, then changing many at once (builder, computer)");
  const office = await browser.newContext(SIZES.computer);
  const b = watch(await office.newPage());
  await login(b, BUILDER);

  // Add project starts with the quotations that are ready to become a project
  await b.goto(APP + "/builder/projects");
  await settle(b);
  await b.click('main button:has-text("Add project")');
  await b.waitForSelector(".modal .start-plan", { timeout: 5000 }).catch(() => {});
  check("Add project offers to start from a quotation first", await b.locator(".modal .start-plan").isVisible());
  // Not the quotation F6 is making into a project at the same time
  const fromQuote = b.locator('.modal .start-plan a[href*="convert=1"]:not(:has-text("Smoke Quote"))').first();
  if (await fromQuote.count()) {
    await fromQuote.click();
    await b.waitForSelector('.modal-head h3:has-text("Make it a project")', { timeout: 5000 }).catch(() => {});
    check("an approved quotation there opens straight on “Make it a project”", await b.locator('.modal-head h3:has-text("Make it a project")').isVisible());
    await b.click('.modal button:has-text("Cancel")');
    await b.waitForSelector(".modal", { state: "detached" });
    check("closing it takes ?convert=1 out of the address", !b.url().includes("convert"));
  }

  const project = await api("POST", "/projects", made.builderToken,
    { projectName: `Smoke Apartments ${stamp}`, projectType: "Apartments", landPrice: 1000000, status: "Planning" });
  made.building = project.data.id;
  await b.goto(APP + `/builder/projects/${made.building}?tab=units`);
  await settle(b);
  await b.click('main button:has-text("Add units")');
  check("an apartment project adds a whole building by default",
    (await b.getAttribute('.modal button:has-text("Whole building")', "aria-pressed")) === "true");
  await b.fill('.modal input[name="wings"]', "A, B, C, D");
  await b.fill('.modal input[name="fromFloor"]', "1");
  await b.fill('.modal input[name="toFloor"]', "15");
  await b.fill('.modal input[name="count0"]', "1");
  await b.fill('.modal input[name="area0"]', "1050");
  await b.click('.modal button:has-text("Another size of flat")');
  await b.fill('.modal input[name="count1"]', "1");
  await b.fill('.modal input[name="area1"]', "1350");
  const preview = await b.locator(".modal .live-result").innerText();
  check("the preview reads A-101 to D-1502, 120 flats", preview.includes("A-101") && preview.includes("D-1502") && preview.includes("120 flats"), preview.replace(/\s+/g, " "));
  check("each floor shows its flats and sizes", preview.includes("A-101 (1,050 sq ft), A-102 (1,350 sq ft)"), preview.replace(/\s+/g, " "));
  await b.click('.modal button:has-text("Add 120 flats")');
  await b.waitForSelector(".modal", { state: "detached" });
  await b.waitForFunction(() => document.querySelectorAll("main tbody tr:not(.total)").length === 120, null, { timeout: 8000 }).catch(() => {});
  check("add 4 wings × 15 floors × 2 flats in one go", (await b.locator("main tbody tr:not(.total)").count()) === 120);

  // The same numbers again are refused before anything is sent
  await b.click('main button:has-text("Add units")');
  await b.fill('.modal input[name="wings"]', "D");
  await b.fill('.modal input[name="toFloor"]', "1");
  check("numbers that exist are pointed out while typing", await b.locator('.modal .error-text:has-text("already exist")').isVisible());
  await b.click('.modal [aria-label="Close"]');
  await b.waitForSelector(".modal", { state: "detached" });

  // Tick two flats and change their area together
  await b.check('input[aria-label="Tick A-101"]');
  await b.check('input[aria-label="Tick A-102"]');
  check("ticking shows how many are ticked", await shows(b, "2 units ticked"));
  await b.click('main button:has-text("Change them")');
  await b.fill('.modal input[name="areaSqFt"]', "1200");
  await b.click('.modal button:has-text("Change 2 units")');
  await b.waitForSelector(".modal", { state: "detached" });
  const units = (await api("GET", `/units?projectId=${made.building}`, made.builderToken)).data;
  const area = (n) => units.find((u) => u.unitNumber === n).areaSqFt;
  check("both ticked flats are now 1,200 sq ft, the others unchanged",
    area("A-101") === 1200 && area("A-102") === 1200 && area("A-201") === 1050 && area("B-102") === 1350,
    `A-101 ${area("A-101")}, A-102 ${area("A-102")}, A-201 ${area("A-201")}`);
  check("the ticks clear after saving", (await b.locator('main tbody input[type="checkbox"]:checked').count()) === 0);
  await office.close();
}

async function cleanUp(made) {
  console.log("\n-- Clean up");
  const B = made.builderToken;
  const deleted = [];
  const del = async (path) => { const { status } = await api("DELETE", path, B); deleted.push(status === 200); };

  if (made.quotationProject) {
    for (const u of (await api("GET", `/units?projectId=${made.quotationProject}`, B)).data) await del(`/units/${u.unitId}`);
    await del(`/projects/${made.quotationProject}`);
  }
  if (made.quotation) await del(`/quotations/${made.quotation}`);
  if (made.building) {
    for (const u of (await api("GET", `/units?projectId=${made.building}`, B)).data) await del(`/units/${u.unitId}`);
    await del(`/projects/${made.building}`);
  }

  if (made.sale) {
    for (const p of (await api("GET", `/sales/${made.sale}/payments`, B)).data) await del(`/sale-payments/${p.salePaymentId}`);
    await del(`/sales/${made.sale}`);
  }
  if (made.worker) {
    for (const a of (await api("GET", `/attendance?workerId=${made.worker}`, B)).data) await del(`/attendance/${a.attendanceId}`);
    for (const p of (await api("GET", `/worker-payments?workerId=${made.worker}`, B)).data) await del(`/worker-payments/${p.paymentId}`);
    await del(`/workers/${made.worker}`);
  }
  if (made.project) {
    for (const x of (await api("GET", `/purchases?projectId=${made.project}`, B)).data) await del(`/purchases/${x.purchaseId}`);
    for (const x of (await api("GET", `/expenses?projectId=${made.project}`, B)).data) await del(`/expenses/${x.expenseId}`);
    for (const u of (await api("GET", `/users?projectId=${made.project}`, B)).data) await del(`/users/${u.userId}`);
    for (const u of (await api("GET", `/units?projectId=${made.project}`, B)).data) await del(`/units/${u.unitId}`);
    await del(`/projects/${made.project}`);
  }
  const material = (await api("GET", "/materials", B)).data.find((m) => m.materialName === `Smoke Tiles ${made.stamp}`);
  if (material) await del(`/materials/${material.materialId}`);

  check(`delete everything the test made (${deleted.length} records)`, deleted.length > 0 && deleted.every(Boolean), `${deleted.filter((d) => !d).length} not deleted`);
}

// ---------- Run ----------

async function main() {
  console.log(`UI smoke test: ${APP}, using ${BROWSER}`);
  const builderToken = await apiLogin(BUILDER).catch(() => null);
  if (!builderToken) {
    console.log(`Can't log in at ${APP}/api. Start the API and the frontend first.`);
    process.exit(1);
  }

  // The demo project's ids, for the screens that show one record
  const project = (await api("GET", "/projects", builderToken)).data[0];
  const units = (await api("GET", `/units?projectId=${project.projectId}`, builderToken)).data;
  const ids = {
    project: project.projectId,
    unit: (units.find((u) => u.unitNumber === "RH-07") || units[0]).unitId,
    worker: (await api("GET", "/workers", builderToken)).data[0].workerId,
    sale: (await api("GET", "/sales", builderToken)).data[0].saleId,
    quotation: (await api("GET", "/quotations", builderToken)).data[0]?.quotationId,
  };

  const browser = await chromium.launch({ channel: BROWSER });
  const stamp = Date.now() % 1_000_000_000;
  const made = { builderToken, stamp };
  // Runs parts at the same time and waits for all of them, so one failure doesn't cut the others short.
  const together = async (...parts) => {
    for (const r of await Promise.allSettled(parts)) {
      if (r.status === "rejected") check("the test ran to the end", false, r.reason.message.split("\n")[0]);
    }
  };
  try {
    await together(
      tour(browser, ids, "computer", "builder"), tour(browser, ids, "phone", "builder"),
      tour(browser, ids, "computer", "supervisor"), tour(browser, ids, "phone", "supervisor"),
      signUpFlow(browser, stamp), flows(browser, stamp, made), quotationFlow(browser, stamp, made),
      buildingFlow(browser, stamp, made));
  } finally {
    await browser.close();
    await cleanUp(made);
  }

  console.log(`\n${passes} passed, ${failures} failed`);
  process.exit(failures ? 1 : 0);
}

main();
