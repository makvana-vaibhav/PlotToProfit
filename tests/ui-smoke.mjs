// UI smoke test for PlotToProfit version 2 (DOCS/04_Build_Plan.md section 10).
//
//   cd tests && npm install          # once: installs playwright-core (no browser download)
//   node ui-smoke.mjs                # the app on http://localhost:5174 (npm run dev in frontend/)
//   APP_URL=http://localhost:8081 BROWSER=msedge node ui-smoke.mjs
//
// It uses a browser that is already installed: Microsoft Edge on Windows and Google Chrome on a Mac
// or Linux, or the one named in BROWSER (chrome, msedge).
// It needs the API running with the demo data (PlotToProfitDB/setup-local.sh) and without Email:Host,
// so the emailed codes are saved in backend/PlotToProfit.API/dev-mail (or DEV_MAIL), where the test reads them.
//
// What it does:
//  1. Opens every screen as the builder, the accountant and the supervisor, at computer and phone sizes,
//     and checks each one: a heading, no console errors, no failed API calls,
//     no "Something went wrong", nothing wider than the screen, and every button and link that shows can
//     really be pressed: it is on top at its own middle, with nothing lying over it.
//     Also that an accountant never reads the word "profit" and a supervisor never sees a ₹.
//  2. Runs flows F1 to F6 through the screens, with a land, project, worker, supervisor and accountant
//     of its own, and checks the numbers: what a flat and a row house cost, the profit, the wage
//     balance, the cash in hand, the CSV file, and the demo project's own RH-07.
//     And F0: a new builder signs up from the landing page with an emailed code, opens every screen with
//     no data yet, changes the email and sets a new password with "Forgot your password?".
//  3. Switches the 3D view between Model, Blueprint and Floor plan, for each role.
//     And presses every link in the top bar of the landing page, on a computer and in the menu on a phone.
//  4. Deletes everything it made, through the API, and checks that the demo data is as it was.
//     Only F0's login stays (a builder account can't be deleted); no other builder sees it.
//  Parts that don't touch each other's data run at the same time, so their lines may be mixed.
// It takes one to two minutes. Don't run it at the same time as api-test.sh: both work in the demo builder's account.
// Prints PASS or FAIL per check and exits with 1 if any check fails.

import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const APP = (process.env.APP_URL || "http://localhost:5174").replace(/\/$/, "");
const BROWSER = process.env.BROWSER || (process.platform === "win32" ? "msedge" : "chrome");
// Without a window, a browser draws 3D only when it is told how
const DRAW_3D = process.platform === "darwin" ? ["--use-angle=metal", "--enable-gpu"] : ["--enable-unsafe-swiftshader"];
const BUILDER = { phone: "9999999999", password: "Builder@123" };       // demo logins (seed data)
const ACCOUNTANT = { phone: "7777777777", password: "Accountant@123" };
const SUPERVISOR = { phone: "8888888888", password: "Supervisor@123" };
const SIZES = {
  computer: { viewport: { width: 1366, height: 860 } },
  phone: { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true },
};
// What a role must never see on any screen (the app's own name doesn't count)
const HIDDEN = { accountant: "profit", supervisor: "₹" };

// Two small files to upload: a photo of one dot, and a PDF
const PHOTO = {
  name: "smoke-photo.png", mimeType: "image/png",
  buffer: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64"),
};
const PDF = {
  name: "smoke-paper.pdf", mimeType: "application/pdf",
  buffer: Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n"
    + "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF"),
};

let failures = 0;
let passes = 0;
function check(name, passed, detail = "") {
  if (passed) passes++; else failures++;
  console.log(`${passed ? "PASS" : "FAIL"}  ${name}${!passed && detail ? `  (${detail})` : ""}`);
}
const rupees = (n) => "₹" + n.toLocaleString("en-IN");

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
  await page.waitForURL(/\/(builder|accountant|supervisor)/);
}

// Waits until the page has its data: no requests running, no skeleton rows and no drawing still being set up.
async function settle(page) {
  await page.waitForLoadState("networkidle");
  await page.waitForFunction(() => !document.querySelector("main .skeleton, main .drawing-wait, main .d3-wait"), null, { timeout: 10000 }).catch(() => {});
}

async function open(page, path) {
  await page.goto(APP + path);
  await settle(page);
}

// True once the text shows on the page (lists reload just after a save, so wait a little).
async function shows(page, text) {
  return page.locator(`main :text("${text}")`).first().waitFor({ timeout: 5000 }).then(() => true, () => false);
}

// True once the element's text includes all the given amounts. Money figures count up
// to their new value for a moment after they change, so keep reading for up to 5 seconds.
async function reads(locator, ...amounts) {
  for (let tries = 0; tries < 25; tries++) {
    const text = await locator.innerText({ timeout: 1000 }).catch(() => "");
    if (amounts.every((a) => text.includes(a))) return true;
    await new Promise((r) => setTimeout(r, 200));
  }
  return false;
}
const toast = (page, ...texts) => reads(page.locator(".toast").last(), ...texts);
const tile = (page, label) => page.locator("main .kpi", { hasText: label });

// Fills the boxes of the open popup by their name, e.g. { amount: "500" }.
async function fillIn(page, values) {
  for (const [name, value] of Object.entries(values)) await page.fill(`.modal [name="${name}"]`, value);
}
// Presses a button of the open popup, waits until it closes and the page behind it has its new data.
async function save(page, button) {
  await page.click(`.modal button:has-text("${button}")`);
  await page.waitForSelector(".modal", { state: "detached" });
  await settle(page);
}

// True when the page has the word this role must not see. Closed parts and hidden labels count too.
async function leaks(page, role) {
  if (!HIDDEN[role]) return false;
  const text = (await page.locator("#root").textContent()).replaceAll("PlotToProfit", "");
  return text.toLowerCase().includes(HIDDEN[role]);
}

// The buttons and links that show but can't be pressed, because something else lies over their middle.
// While a popup is open only what is in it counts.
const covered = (page) => page.evaluate(() => {
  const popup = document.querySelector(".modal, dialog[open]") || document;
  const seen = [...popup.querySelectorAll('a[href]:not(.skip-link), button, summary, input[type="checkbox"], select')]
    .filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && e.offsetWidth > 1);
  const problems = seen.flatMap((e) => {
    e.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
    const box = e.getClientRects()[0];   // the first line, when a link is broken over two
    const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
    if (top && (e.contains(top) || top.closest("label")?.contains(e))) return [];
    return `"${(e.getAttribute("aria-label") || e.textContent || e.name).trim().slice(0, 40)}" can't be pressed, ${top ? `<${top.localName} class="${top.getAttribute("class") || ""}"> is over it` : "it is off the screen"}`;
  });
  window.scrollTo(0, 0);
  return problems;
});

// Opens a screen and checks it.
async function visit(page, path, label, role) {
  page.problems.length = 0;
  await open(page, path);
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
  if (await leaks(page, role)) problems.push(`shows "${HIDDEN[role]}"`);
  problems.push(...await covered(page));
  check(`${label}: ${path}`, problems.length === 0, problems.join("; "));
}

// ---------- 1. Every screen, all three roles, both sizes ----------

const PROJECT_TABS = ["buildings", "units", "3d", "approvals", "papers", "purchases", "expenses", "attendance", "sales"];

// The screens the builder and the accountant share, under /builder or /accountant.
const officePages = (ids) => [
  "", "/lands", `/lands/${ids.land}`, "/projects", `/projects/${ids.project}`, ...PROJECT_TABS.map((t) => `/projects/${ids.project}?tab=${t}`),
  `/units/${ids.unit}`, "/approvals", "/materials", "/purchases", "/purchases?add=1", "/purchases?needsRate=true", "/expenses", "/expenses?add=1",
  "/workers", `/workers/${ids.worker}`, "/attendance", "/wages", "/sales", `/sales/${ids.sale}`, "/funds", "/funds?add=1",
  "/reports?report=materials", "/reports?report=worker-dues", "/reports?report=buyer-dues", "/reports?report=cash", "/more",
];
const builderOnlyPages = (ids) => [
  "/lands?add=1", "/projects?add=1", `/projects/${ids.project}/buildings/new`, `/projects/${ids.project}/buildings/${ids.building}/units`,
  "/workers?add=1", "/sales?add=1", "/reports?report=project-cost", "/reports?report=unit-cost", "/users", "/users?add=1",
];
const supervisorPages = ["", "/attendance", "/material", "/project", "/project?tab=3d", "/project?tab=papers", "/project?tab=workers"];

async function tour(browser, ids, size, role) {
  console.log(`-- Every ${role} screen at ${size} size`);
  const context = await browser.newContext(SIZES[size]);
  const page = watch(await context.newPage());
  const pages = role === "supervisor" ? supervisorPages : role === "accountant" ? officePages(ids) : [...officePages(ids), ...builderOnlyPages(ids)];

  if (role === "builder") for (const path of ["/", "/login", "/signup", "/forgot-password"]) await visit(page, path, `${size}, public`);
  await login(page, { builder: BUILDER, accountant: ACCOUNTANT, supervisor: SUPERVISOR }[role]);
  for (const path of pages) await visit(page, `/${role}${path}`, `${size}, ${role}`, role);
  await visit(page, "/profile", `${size}, ${role}`, role);

  // A page of another role, or one that only the builder has, leads back to one's own home
  const closed = { builder: ["/supervisor"], accountant: ["/builder", "/builder/users", "/accountant/users", `/accountant/projects/${ids.project}/buildings/new`], supervisor: ["/builder", "/accountant/funds"] };
  for (const path of closed[role]) {
    await page.goto(APP + path);
    const home = await page.waitForURL(APP + "/" + role, { timeout: 5000 }).then(() => true, () => false);
    check(`${size}, the ${role} opening ${path} is sent back to their own home`, home, page.url());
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
  check("sign up: straight to their own dashboard, which starts with adding a land, without the demo project",
    await shows(p, "Add your first land") && await p.locator('main :text("Shivam")').count() === 0 && p.problems.length === 0, p.problems.join("; "));

  // Profile: change the email, then use the new one for a forgotten password further down
  const second = `smoke-new-${stamp}@example.com`;
  await open(p, "/profile");
  check("the profile page has an eye on all four password boxes", await p.locator('.password-box button[aria-label="Show password"]').count() === 4);
  await p.fill('input[name="email"]', second);
  await p.fill('input[name="emailPassword"]', "Smoke@1234");
  await p.click('button:has-text("Send code")');
  await p.waitForSelector('input[name="code"]');
  const codeSentAt = Date.now();
  await p.fill('input[name="code"]', mailedCode(second));
  await p.click('button:has-text("Save email")');
  check("profile: the new email is saved after its code", await reads(p.locator(".details").first(), second));

  for (const path of ["", "/lands", "/lands?add=1", "/projects", "/projects?add=1", "/approvals", "/materials", "/purchases", "/purchases?add=1", "/expenses",
    "/workers", "/attendance", "/wages", "/sales", "/sales?add=1", "/funds", "/reports", "/reports?report=unit-cost", "/reports?report=materials",
    "/reports?report=worker-dues", "/reports?report=buyer-dues", "/reports?report=cash", "/users", "/users?add=1", "/more"]) await visit(p, "/builder" + path, "new builder, no data yet");

  // Forgot password. The API emails one code a minute to an address, so wait for the rest of that minute
  await p.evaluate(() => localStorage.clear());
  await p.goto(APP + "/login");
  await p.click('a:has-text("Forgot your password?")');
  await p.fill('input[name="email"]', email);   // no longer on the account
  await p.click('button:has-text("Send code")');
  await p.locator('input[name="code"], .error-text').first().waitFor();
  check("forgot password: it never says whether an email has an account", !(await p.locator(".login-box").innerText()).includes("no account"));
  await p.waitForTimeout(Math.max(0, codeSentAt + 61000 - Date.now()));
  await p.goto(APP + "/forgot-password");
  await p.fill('input[name="email"]', second);
  await p.click('button:has-text("Send code")');
  await p.waitForSelector('input[name="code"]');
  await p.fill('input[name="code"]', mailedCode(second));
  await p.fill('input[name="newPassword"]', "Smoke@5678");
  await p.click('button:has-text("Set new password")');
  await p.waitForURL(/\/login$/);
  check("forgot password: the emailed code sets a new password", await toast(p, "Password changed"));
  check("the old password no longer works", (await api("POST", "/auth/login", null, { phoneNumber: phone, password: "Smoke@1234" })).status !== 200);
  await login(p, { phone, password: "Smoke@5678" });
  check("they can log in with the new one", p.url().endsWith("/builder"), p.url());
  await context.close();
}

// ---------- 2. Flows F1 to F5 through the screens ----------

async function flows(browser, stamp, made) {
  const landName = `Smoke Land ${stamp}`;
  const projectName = `Smoke Homes ${stamp}`;
  const workerName = `Smoke Worker ${stamp}`;
  const tail = String(stamp).slice(-8).padStart(8, "0");
  const supervisor = { name: `Smoke Supervisor ${stamp}`, phone: "70" + tail, password: "Smoke@1234" };
  const accountant = { name: `Smoke Accountant ${stamp}`, phone: "71" + tail, password: "Smoke@5678" };
  const cashBefore = (await api("GET", "/reports/cash", made.builderToken)).data.cashInHand;

  // F1: the builder adds a land and sets up a project on half of it, on a computer
  console.log("\n-- F1 From land to units (builder, computer)");
  const office = await browser.newContext(SIZES.computer);
  const b = watch(await office.newPage());
  await login(b, BUILDER);

  await open(b, "/builder/lands");
  await b.click('main button:has-text("Add land")');
  await fillIn(b, { landName, location: "Rajkot", areaSqYd: "2000", price: "3800000", otherCharges: "200000" });
  await b.click('.modal button:has-text("Add land")');
  await b.waitForURL(/\/builder\/lands\/\d+$/);
  await settle(b);
  check("add a land: it opens with its papers waiting", await reads(tile(b, "The land cost"), "₹40,00,000") && await reads(tile(b, "Papers checked"), "0 of 6"));

  const paper = b.locator("main .paper").first();
  await upload(b, paper, PHOTO);
  check("upload a photo of a paper", await reads(paper, PHOTO.name));
  await paper.locator(".btn-link").click();
  await b.waitForSelector(".modal img");
  check("the photo opens in a popup", await b.locator(".modal img").evaluate((img) => img.decode().then(() => img.naturalWidth > 0, () => false)));
  await b.keyboard.press("Escape");
  await paper.locator('input[type="checkbox"]').check();
  check("tick it as checked: the land shows 1 of 6", await reads(tile(b, "Papers checked"), "1 of 6"));

  await b.click('main a:has-text("Start a project here")');
  await b.waitForSelector('.modal [name="projectName"]');
  const kinds = (await b.locator(".modal .choice.four button").allInnerTexts()).join(", ");
  check("a project can be one of four kinds", kinds === "Row Houses, Residential Complex, Commercial Building, Commercial + Residential", kinds);
  await b.fill('.modal [name="projectName"]', projectName);
  await b.click('.modal button:text-is("Residential Complex")');
  await b.fill('.modal [name="landAreaUsedSqYd"]', "2500");
  check("more land than is free is refused while typing", await reads(b.locator(".modal .land-share"), "Only 2,000 sq yd is free"));
  await b.click('.modal button:has-text("Half of what is free")');
  check("half of the land carries half of its cost, ₹20,00,000", await reads(b.locator(".modal .land-share"), "₹20,00,000"));
  await b.click('.modal button:has-text("Add project")');
  await b.waitForURL(/\/builder\/projects\/\d+$/);
  await settle(b);
  const project = Number(b.url().match(/projects\/(\d+)/)[1]);
  check("add a project: it opens and says what comes next", await shows(b, "Next: add a building"));

  // Block A: 4 shops on the ground floor, 2 flats on floors 1 and 2, a penthouse on floor 3 = 8,000 sq ft
  await b.click('main a:has-text("Add building")');
  await b.waitForURL(/\/buildings\/new$/);
  await settle(b);
  const summary = b.locator(".layout-side .card").last();
  const floors = () => b.locator(".floor-band h4").allInnerTexts();
  await b.fill("#floorCount", "4");
  await b.click('.quick-starts button:has-text("Shops on the ground floor, flats above")');
  await b.fill("#f0-0-area", "500");
  await b.fill("#f1-0-count", "2");
  await b.fill("#f1-0-price", "5000000");
  await b.click('.floor-band button:has-text("Make some different")');
  await b.click(".floor-range button");                       // it offers the top floor
  await b.fill("#f3-0-count", "1");
  await b.fill("#f3-0-area", "2000");
  await b.fill("#f3-0-configuration", "Penthouse");
  check("the layout builder keeps different floors apart", (await floors()).join(", ") === "Ground floor, Floors 1 to 2, Floor 3", (await floors()).join(", "));
  check("it counts the units while typing", await reads(summary, "9 units", "8,000 sq ft", "A-001 to A-301"));

  const asked = b.waitForEvent("dialog").then(async (d) => { await d.dismiss(); return d.message(); });
  await b.click('nav a:has-text("Dashboard")');
  const question = await asked;
  check("leaving a layout that isn't saved asks first, and staying keeps it", question.includes("not saved") && b.url().endsWith("/buildings/new") && await reads(summary, "9 units"), question);
  await b.click(".layout-side .btn-block");
  check("save Block A with its 9 units", await toast(b, "Block A saved with 9 units"));
  await b.waitForURL(/tab=buildings$/);
  await settle(b);

  // Row houses in the same project: 8 of 1,000 sq ft = 8,000 sq ft more, 16,000 in all
  await b.click('main a:has-text("Add building")');
  await b.waitForURL(/\/buildings\/new$/);
  await settle(b);
  await b.click('main .choice button:text-is("Row Houses")');
  await b.fill("#h-0-count", "8");
  await b.fill("#h-0-area", "1000");
  await b.fill("#h-0-price", "300000");
  await b.fill("#prefix", "A-0");
  await b.fill("#startNumber", "1");
  check("unit numbers that exist are pointed out while typing", await reads(summary, "A-001", "already used in this project"));
  await b.fill("#prefix", "RH-");
  check("row houses are numbered RH-01 to RH-08", await reads(summary, "8 units", "RH-01 to RH-08"));
  await b.click(".layout-side .btn-block");
  check("save the row houses", await toast(b, "Row Houses saved with 8 units"));
  await b.waitForURL(/tab=buildings$/);
  await settle(b);

  await b.click('main button[aria-label="Update Block A"]');
  await b.click('.modal button:text-is("Under Construction")');
  await b.fill("#floorsBuilt", "2");
  await save(b, "Save building");
  check("two floors of Block A are built", await reads(b.locator(".building-card", { hasText: "Block A" }), "2 of 4 floors built"));

  // Tick two flats and change their price together
  await open(b, `/builder/projects/${project}?tab=units`);
  await b.check('input[aria-label="Tick A-101"]');
  await b.check('input[aria-label="Tick A-102"]');
  check("ticking shows how many are ticked", await shows(b, "2 units ticked"));
  await b.click('main button:has-text("Change them")');
  await b.fill('.modal input[name="askingPrice"]', "5200000");
  await save(b, "Change 2 units");
  const units = (await api("GET", `/units?projectId=${project}`, made.builderToken)).data;
  const unit = (number) => units.find((u) => u.unitNumber === number);
  check("both ticked flats now ask ₹52,00,000, the others are unchanged",
    unit("A-101").askingPrice === 5200000 && unit("A-102").askingPrice === 5200000 && unit("A-201").askingPrice === 5000000 && unit("RH-07").askingPrice === 300000,
    `A-101 ${unit("A-101").askingPrice}, A-201 ${unit("A-201").askingPrice}`);
  check("the ticks clear after saving", (await b.locator('main tbody input[type="checkbox"]:checked').count()) === 0);

  // An approval: applied, then approved with its paper and its fee
  await open(b, `/builder/projects/${project}?tab=approvals`);
  const approval = b.locator("main .approval").first();
  const approvalName = await approval.locator("b").first().innerText();
  await approval.click();
  await b.click('.modal button:text-is("Applied")');
  await b.fill('.modal [name="authority"]', "Municipal Corporation");
  await save(b, "Save approval");
  check(`an approval moves to Applied (${approvalName})`, await reads(approval, "Applied to Municipal Corporation"));
  await approval.click();
  await b.click('.modal button:text-is("Approved")');
  await fillIn(b, { approvalNumber: "SMOKE/1", validTill: new Date(Date.now() + 10 * 86400000).toISOString().slice(0, 10) });
  await save(b, "Save approval");
  check("then to Approved, with a warning that it runs out soon", await reads(approval, "Approved by Municipal Corporation", "SMOKE/1", "Expires in"));
  await approval.click();
  await b.click('.modal button:has-text("Add a paper")');
  await b.setInputFiles('.paper-new [name="file"]', PDF);
  check("picking a file fills in the paper's name", (await b.inputValue('.paper-new [name="title"]')) === "smoke-paper");
  await b.click('.paper-new button:has-text("Add paper")');
  check("upload its paper, a PDF", await reads(b.locator(".modal .paper"), PDF.name));
  const [tab] = await Promise.all([b.waitForEvent("popup"), b.click(".modal .paper .btn-link")]);
  check("the PDF opens in a new tab", await tab.waitForURL(/^blob:/, { timeout: 5000 }).then(() => true, () => false), tab.url());
  await tab.close();
  await b.click('.modal a:has-text("Record the fee as an expense")');
  await b.waitForSelector('.modal [name="amount"]');
  check("its fee starts as an Approvals expense", (await b.inputValue('.modal [name="category"]')) === "Approvals"
    && (await b.inputValue('.modal [name="description"]')) === approvalName + " fee");
  await b.fill('.modal [name="amount"]', "3200");
  await save(b, "Save expense");
  check("save the fee, ₹3,200", await toast(b, "₹3,200"));

  await open(b, `/builder/projects/${project}?tab=papers`);
  await b.click('main button:has-text("Add a paper")');
  await b.setInputFiles('.paper-new [name="file"]', PHOTO);
  await b.fill('.paper-new [name="title"]', "Smoke plan");
  await b.click('.paper-new button:has-text("Add paper")');
  check("add a drawing for the supervisor", await shows(b, "Smoke plan"));

  await open(b, "/builder/materials");
  await b.click('main button:has-text("Add material")');
  await fillIn(b, { materialName: `Smoke Tiles ${stamp}`, measureUnit: "Box" });
  await save(b, "Save material");
  check("add a material", await shows(b, `Smoke Tiles ${stamp}`));

  await open(b, "/builder/workers");
  await b.click('main button:has-text("Add worker")');
  await fillIn(b, { fullName: workerName, skill: "Mason", dailyWage: "800" });
  await save(b, "Add worker");
  check("add a worker", await shows(b, workerName));

  await open(b, "/builder/users");
  await b.click('main button:has-text("Add user")');
  await fillIn(b, { fullName: supervisor.name, phoneNumber: supervisor.phone, password: supervisor.password });
  await b.selectOption('.modal select[name="projectId"]', String(project));
  await save(b, "Add supervisor");
  check("add a supervisor for the project", await shows(b, supervisor.name));
  await b.click('main button:has-text("Add user")');
  await b.click('.modal button:text-is("Accountant")');
  await fillIn(b, { fullName: accountant.name, phoneNumber: accountant.phone, password: "Smoke@1234" });
  await save(b, "Add accountant");
  check("add an accountant for all projects", await reads(b.locator("main tr", { hasText: accountant.name }), "All projects"));
  await b.click(`main tr:has-text("${accountant.name}") button:has-text("Reset password")`);
  await b.fill('.modal [name="newPassword"]', accountant.password);
  await save(b, "Set password");
  check("reset the accountant's password: the first one no longer works",
    (await api("POST", "/auth/login", null, { phoneNumber: accountant.phone, password: "Smoke@1234" })).status !== 200);
  check("F1 had no console errors or failed API calls", b.problems.length === 0, b.problems.join("; "));

  // F2: a day on site. The supervisor on a phone, then the accountant with the bills
  console.log("\n-- F2 A day on site (supervisor on a phone, accountant on a computer)");
  const site = await browser.newContext(SIZES.phone);
  const s = watch(await site.newPage());
  await login(s, supervisor);
  await settle(s);
  check("the supervisor's home shows the project", await shows(s, projectName));

  await open(s, "/supervisor/attendance");
  await s.locator(".att-row", { hasText: workerName }).locator('button:has-text("Present")').click();
  await s.click('main button:has-text("Save attendance")');
  await s.waitForURL(/\/supervisor$/);
  check("mark the worker present; saving goes back home", await toast(s, "Attendance saved for 1 worker"));

  await open(s, "/supervisor/material");
  check("material: there is no box for a rate", await s.locator('main [name="rate"]').count() === 0);
  await s.selectOption('main [name="materialId"]', { label: "Cement (Bag)" });
  await s.fill('main [name="quantity"]', "200");
  await s.fill('main [name="supplierName"]', "Smoke Depot");
  await s.click('main button:has-text("Save material")');
  check("save 200 bags of cement", await toast(s, "Cement, 200 Bag saved") && await shows(s, "Whole project, from Smoke Depot"));

  await open(s, "/supervisor/project?tab=papers");
  await s.click('main .paper:has-text("Smoke plan") .btn-link');
  await s.waitForSelector(".modal img");
  check("the supervisor opens the drawing, and can't change it", await s.locator(".modal img").isVisible()
    && await s.locator('main .paper input, main .paper button:has-text("Replace"), main button:has-text("Add a paper")').count() === 0);
  for (const path of ["", "/attendance", "/material", "/project"]) await visit(s, "/supervisor" + path, "the supervisor, after a day's work", "supervisor");
  check("the supervisor had no console errors or failed API calls", s.problems.length === 0, s.problems.join("; "));
  await site.close();

  const desk = await browser.newContext(SIZES.computer);
  const a = watch(await desk.newPage());
  await login(a, accountant);
  await settle(a);
  check("the accountant logs in with the new password and sees what needs a rate", a.url().endsWith("/accountant") && await shows(a, "a rate"));
  await open(a, `/accountant/purchases?needsRate=true&projectId=${project}`);
  await a.click('main button:has-text("Add rate")');
  await a.fill('.modal [name="rate"]', "380");
  check("the amount works itself out (200 × ₹380)", await reads(a.locator(".modal .live-result"), "₹76,000"));
  await save(a, "Save rate");
  check("fill in the rate of the cement", await toast(a, "Cement: ₹76,000 saved"));

  await open(a, `/accountant/expenses?add=1&projectId=${project}`);
  await fillIn(a, { description: "Lift for Block A", amount: "400000" });
  await a.click('.modal button:text-is("One building")');
  await a.selectOption('.modal [name="buildingId"]', { label: "Block A" });
  await save(a, "Save expense");
  check("the lift is a cost of Block A only", await reads(a.locator("main tr", { hasText: "Lift for Block A" }), "Block A", "4,00,000"));
  await a.click('main button:has-text("Add expense")');
  await a.selectOption('.modal [name="category"]', "Finishing Work");
  await fillIn(a, { description: "POP work", amount: "45000", paidTo: "Ramesh" });
  await a.click('.modal button:text-is("One unit")');
  await a.selectOption('.modal [name="unitId"]', { label: "RH-07" });
  await save(a, "Save expense");
  check("the POP work is a cost of RH-07 only", await reads(a.locator("main tr", { hasText: "POP work" }), "RH-07", "45,000"));

  // F3: the accountant gives an advance, the builder pays the rest
  console.log("\n-- F3 Paying workers (accountant, then builder)");
  await open(a, "/accountant/wages");
  await a.click(`main button[aria-label="Pay ${workerName}"]`);
  check("one day present: the worker is owed ₹800", (await a.inputValue('.modal [name="amount"]')) === "800");
  await a.click('.modal button:text-is("Advance")');
  await a.fill('.modal [name="amount"]', "500");
  await save(a, "Pay ₹500");
  check("give an advance of ₹500", await toast(a, "Advance of ₹500"));

  b.problems.length = 0;
  await open(b, "/builder/wages");
  await b.click(`main button[aria-label="Pay ${workerName}"]`);
  check("Pay starts at the balance, ₹300", (await b.inputValue('.modal [name="amount"]')) === "300");
  await save(b, "Pay ₹300");
  // The list reloads after the popup closes: wait up to 5s for the worker to leave it
  await b.locator(`main button[aria-label="Pay ${workerName}"]`).waitFor({ state: "detached", timeout: 5000 }).catch(() => {});
  check("after paying, the worker is no longer in Still owed", await b.locator(`main button[aria-label="Pay ${workerName}"]`).count() === 0);

  // F4: the builder sells RH-07.
  // The project's own costs = land ₹20,00,000 + cement ₹76,000 + fee ₹3,200 + one day's wage ₹800 = ₹20,80,000,
  // over 16,000 sq ft: ₹130 per sq ft. RH-07 has 1,000 sq ft and its own ₹45,000 of POP work: ₹1,75,000.
  console.log("\n-- F4 Selling a unit (builder)");
  await open(b, `/builder/units/${unit("RH-07").unitId}`);
  await b.click('main a:has-text("Sell this unit")');
  await b.waitForSelector('.modal [name="salePrice"]');
  check("the price starts at the asking price, with the cost so far under it", await reads(b.locator(".modal .live-result"), "RH-07 cost ₹1,75,000 so far", "₹1,25,000")
    && (await b.inputValue('.modal [name="salePrice"]')) === "300000");
  await fillIn(b, { buyerName: "Smoke Buyer", buyerPhone: "9123456780", buyerAddress: "Rajkot" });
  await b.click('.modal button:has-text("Book unit")');
  await b.waitForURL(/\/builder\/sales\/\d+$/);
  await settle(b);
  const sale = Number(b.url().match(/sales\/(\d+)/)[1]);
  check("book RH-07: the sale opens, the unit is Booked", await reads(b.locator("h1"), "RH-07", "Smoke Buyer", "Booked"));

  await open(a, `/accountant/sales/${sale}`);
  await a.click('main button:has-text("Add payment")');
  await a.fill('.modal [name="amount"]', "100000");
  await save(a, "Add payment");
  check("the accountant adds a ₹1,00,000 payment: the balance is ₹2,00,000", await reads(tile(a, "Balance"), "₹2,00,000"));
  for (const path of ["", `/sales/${sale}`, `/projects/${project}`, `/projects/${project}?tab=units`, `/units/${unit("RH-07").unitId}`]) await visit(a, "/accountant" + path, "the accountant, after the sale", "accountant");
  check("the accountant had no console errors or failed API calls", a.problems.length === 0, a.problems.join("; "));

  await open(b, `/builder/sales/${sale}`);
  b.once("dialog", (d) => d.accept());
  await b.click('main button:has-text("Mark as sold")');
  check("mark as sold: the unit is Sold", await reads(b.locator("h1 .badge"), "Sold"));

  // F5: the result
  console.log("\n-- F5 Seeing the result (builder)");
  await open(b, `/builder/units/${unit("RH-07").unitId}`);
  check("RH-07 cost ₹1,75,000 and its profit so far is ₹1,25,000", await reads(b.locator("main .kpis"), "₹1,75,000", "Profit so far", "₹1,25,000"));
  // A-101 has no costs of its own: ₹130 × 1,000 sq ft, and 1,000 of Block A's 8,000 sq ft of the ₹4,00,000 lift
  await open(b, `/builder/units/${unit("A-101").unitId}`);
  check("A-101 cost ₹1,80,000: ₹50,000 of Block A's lift and ₹1,30,000 of the project", await reads(b.locator("main .cost-steps"), "₹50,000", "₹1,30,000", "₹1,80,000"));
  await open(b, `/builder/units/${made.demo.unit}`);
  check("the demo project's RH-07 still cost ₹11,50,000, with ₹4,50,000 profit", await reads(b.locator("main .kpis"), "₹11,50,000", "₹4,50,000"));

  await open(b, `/builder/reports?report=unit-cost&projectId=${project}`);
  check("Reports, Unit cost & profit: RH-07 shows the same numbers", await reads(b.locator("main tbody tr", { hasText: "RH-07" }), "1,75,000", "1,25,000"));
  const csv = await exportCsv(b);
  const lines = csv.text.replace("\uFEFF", "").split("\n").map((line) => line.slice(1, -1).split('","'));
  const column = (start) => lines[0].findIndex((heading) => heading.startsWith(start));
  const rh07 = lines.find((line) => line[0] === "RH-07") || [];
  check("Export CSV downloads the report: a heading, then 17 units", /^unit-cost-.*\.csv$/.test(csv.name) && lines.length === 18, `${csv.name}, ${lines.length} lines`);
  check("the file opens in Excel with ₹ and has RH-07's numbers", csv.text.startsWith("\uFEFF") && rh07[column("Total cost (₹)")] === "175000" && rh07[column("Profit")] === "125000", rh07.join(" "));

  // Total = the project's ₹20,80,000 + the lift ₹4,00,000 + the POP work ₹45,000
  await open(b, `/builder/projects/${project}`);
  check("the project cost ₹25,25,000 and says that its profit will fall", await reads(b.locator("main .kpis"), "₹25,25,000", "Profit so far", "it falls as you build"));
  await b.click('main .page-head button:has-text("Edit")');
  await b.click('.modal button:text-is("Completed")');
  await save(b, "Save project");
  check("once it is Completed the profit is final", await reads(b.locator("main .kpis"), "Profit on units sold", "₹1,25,000") && !(await b.locator("main .kpis").innerText()).includes("so far"));

  // Cash in hand: + ₹50,00,000 put in + ₹1,00,000 from the buyer − land ₹40,00,000 − cement ₹76,000
  // − expenses ₹4,48,200 (lift, POP work, fee) − worker ₹800 = ₹5,75,000 more than before the test
  await open(b, "/builder/funds");
  await b.click('main button:has-text("Add entry")');
  await b.click('.modal button:text-is("I put money in")');
  await fillIn(b, { amount: "5000000", partyName: `Smoke Owner ${stamp}` });
  await save(b, "Save entry");
  const cash = rupees(cashBefore + 575000);
  check(`Funds: the cash in hand is ${cash}`, await reads(tile(b, "Cash in hand"), cash), await tile(b, "Cash in hand").innerText());
  await open(b, "/builder/reports?report=cash");
  const cashCsv = await exportCsv(b);
  check("the cash report says the same, on the page and in its CSV file", await reads(b.locator("main .cash-statement"), cash)
    && cashCsv.text.includes(`"Cash in hand","${cashBefore + 575000}"`), cashCsv.name);
  await open(a, "/accountant");
  check("and so does the accountant's home", await reads(tile(a, "Cash in hand"), cash));
  await desk.close();

  await open(b, "/builder");
  check("the dashboard shows the new project", await shows(b, projectName));
  await open(b, "/builder/lands");
  check("the land has 1,000 sq yd left for another project", await reads(b.locator("main a, main tr", { hasText: landName }).first(), "1,000 sq yd"));

  // Shops, an office floor and flats in one building, on half of the land that is left
  console.log("\n-- F6 A Commercial + Residential building (builder)");
  await b.locator("main a", { hasText: landName }).first().click();
  await b.waitForURL(/\/builder\/lands\/\d+$/);
  await b.click('main a:has-text("Start a project here")');
  await b.waitForSelector('.modal [name="projectName"]');
  await b.fill('.modal [name="projectName"]', `Smoke Both ${stamp}`);
  await b.click('.modal button:text-is("Commercial + Residential")');
  await b.click('.modal button:has-text("Half of what is free")');
  await b.click('.modal button:has-text("Add project")');
  await b.waitForURL(/\/builder\/projects\/\d+$/);
  await settle(b);
  const both = b.url().match(/projects\/(\d+)/)[1];
  await b.click('main a:has-text("Add building")');
  await b.waitForURL(/\/buildings\/new$/);
  await settle(b);
  const layout = b.locator(".layout-side .card").last();
  check("its first building is Commercial + Residential too", await b.locator('main .choice.four button[aria-pressed="true"]').innerText() === "Commercial + Residential");
  await b.fill("#floorCount", "2");
  await b.click('.quick-starts button:has-text("Shops, then offices, then flats")');
  check("with 2 floors there are shops and flats, and no floor of offices", await reads(layout, "10 units", "Commercial 6 units", "Residential 4 units"), await layout.innerText());
  await b.fill("#floorCount", "4");
  b.once("dialog", (d) => d.accept());
  await b.click('.quick-starts button:has-text("Two floors of shops, flats above")');
  b.once("dialog", (d) => d.accept());
  await b.click('.quick-starts button:has-text("Shops, then offices, then flats")');
  const bands = (await b.locator(".floor-band h4").allInnerTexts()).join(", ");
  check("with 4 there is one of shops, one of offices and two of flats", bands === "Ground floor, Floor 1, Floors 2 to 3", bands);
  // 6 shops of 300 + 4 offices of 500 = 3,800 sq ft, and 8 flats of 1,000
  check("the area is counted for each part", await reads(layout, "18 units", "Commercial 10 units", "3,800 sq ft", "Residential 8 units", "8,000 sq ft", "11,800 sq ft"), await layout.innerText());
  await b.click(".layout-side .btn-block");
  check("save it with its 18 units", await toast(b, "Block A saved with 18 units"));
  await b.waitForURL(/tab=buildings$/);

  await open(b, `/builder/projects/${both}`);
  // Half of 1,000 sq yd carries ₹10,00,000 of the land: 3,800 of the 11,800 sq ft is ₹3,22,034
  const split = (name) => b.locator(".part-split tbody tr", { hasText: name });
  check("the overview has the cost of each part", await reads(split("Commercial"), "10 units", "3,22,034") && await reads(split("Residential"), "8 units", "6,77,966")
    && await reads(split("Total"), "18 units", "10,00,000"), await b.locator(".part-split").innerText());
  await open(b, `/builder/projects/${both}?tab=units`);
  await b.click('main .choice button:text-is("Commercial")');
  check("the units can be cut down to the shops and offices", await reads(b.locator("main tbody tr.total"), "10 units", "3,800 sq ft"));
  await open(b, `/builder/reports?report=unit-cost&projectId=${both}`);
  check("and the unit cost report starts with the two parts", await reads(split("Commercial"), "3,22,034") && await reads(split("Residential"), "6,77,966"));
  check("F3 to F6 had no console errors or failed API calls", b.problems.length === 0, b.problems.join("; "));
  await office.close();
}

// Presses the upload button of one paper in a list and gives it the file.
async function upload(page, paper, file) {
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), paper.locator('button:has-text("Upload")').click()]);
  await chooser.setFiles(file);
}

async function exportCsv(page) {
  const [download] = await Promise.all([page.waitForEvent("download"), page.click('main button:has-text("Export CSV")')]);
  return { name: download.suggestedFilename(), text: readFileSync(await download.path(), "utf8") };
}

// ---------- 3. The 3D view: Model, Blueprint and Floor plan ----------

async function drawings(browser, ids) {
  console.log("-- The 3D view, for each role");
  const office = `projects/${ids.project}?tab=3d`;
  for (const [role, who, size, path] of [
    ["builder", BUILDER, "computer", "/builder/" + office],
    ["accountant", ACCOUNTANT, "phone", "/accountant/" + office],
    ["supervisor", SUPERVISOR, "phone", "/supervisor/project?tab=3d"],
  ]) {
    const context = await browser.newContext(SIZES[size]);
    const p = watch(await context.newPage());
    const kind = async (name) => {
      await p.click(`.d3-switch button:text-is("${name}")`);
      await p.waitForTimeout(1200);   // the drawing moves over to the new style
      return (await p.getAttribute(`.d3-switch button:text-is("${name}")`, "aria-pressed")) === "true";
    };
    await login(p, who);
    await open(p, path);

    // The buttons to turn the model show once it is drawn. A browser that can't draw 3D gets a flat drawing.
    const in3D = await p.locator(".d3-tools").waitFor({ timeout: 15000 }).then(() => true, () => false);
    const stage = p.locator(in3D ? ".d3-box canvas" : ".d3-stage svg").first();
    if (!in3D) console.log("      (this browser can't draw 3D here, so the flat drawing is checked instead)");
    check(`${role}, ${size}: Model draws the buildings`, await kind("Model") && await stage.isVisible());
    const model = await stage.screenshot();
    check(`${role}, ${size}: Blueprint draws them again on blue paper`, await kind("Blueprint") && await p.locator(".d3-view.print .d3-stamp").isVisible()
      && !model.equals(await stage.screenshot()));
    check(`${role}, ${size}: Floor plan shows the units of a floor`, await kind("Floor plan") && await p.locator(".d3-plan .d3-unit").count() > 0 && !(await stage.isVisible()));
    const unit = p.locator(".d3-plan .d3-unit").first();   // its label is "A-101, 2BHK flat…"
    await unit.click();
    const details = await p.locator(".d3-details h3").innerText({ timeout: 5000 }).catch(() => "nothing");
    check(`${role}, ${size}: a unit opens its details`, (await unit.getAttribute("aria-label")).includes(details), details);
    check(`${role}, ${size}: and back to Model`, await kind("Model") && await stage.isVisible());
    if (HIDDEN[role]) check(`${role}, ${size}: the 3D view never shows "${HIDDEN[role]}"`, !(await leaks(p, role)));
    check(`${role}, ${size}: the 3D view had no console errors`, p.problems.length === 0, p.problems.join("; "));
    await context.close();
  }
}

// The links in the top bar of the landing page, pressed with the mouse at any place on the page.
async function landingLinks(browser) {
  console.log("-- The links in the top bar of the landing page");
  for (const size of ["computer", "phone"]) {
    const context = await browser.newContext(SIZES[size]);
    const p = watch(await context.newPage());
    await p.goto(APP + "/");
    const links = p.locator(size === "computer" ? ".lp-nav a" : ".lp-menu nav a");
    await links.first().waitFor({ state: "attached" });   // the landing page is loaded apart from the app
    const count = await links.count();
    const missed = [];
    for (let i = 0; i < count; i++) {
      if (size === "phone") await p.click(".lp-top-in > .lp-menu-btn");
      const id = (await links.nth(i).getAttribute("href")).slice(1);
      await links.nth(i).click({ timeout: 5000 }).catch(() => {});   // it waits until nothing lies over the link
      const arrived = await p.waitForFunction((section) => {
        const top = document.getElementById(section).getBoundingClientRect().top;
        return top > -innerHeight / 4 && top < innerHeight / 2;
      }, id, { timeout: 5000 }).then(() => true, () => false);
      if (!arrived) missed.push(id);
    }
    check(`${size}: all ${count} links go to their section`, count > 0 && missed.length === 0, missed.join(", "));
    await p.click(size === "computer" ? '.lp-top a:has-text("Log in")' : ".lp-top-in > .lp-menu-btn");
    if (size === "phone") await p.click('.lp-menu a:has-text("Log in")');
    check(`${size}: and Log in opens the login page`, await p.waitForURL(/\/login$/, { timeout: 5000 }).then(() => true, () => false), p.url());
    check(`${size}: the landing page had no console errors`, p.problems.length === 0, p.problems.join("; "));
    await context.close();
  }
}

// ---------- 4. Clean up through the API, newest first ----------

// The demo data in short: how many records of each kind, the cash, and each project's figures.
async function snapshot(token) {
  const get = async (path) => (await api("GET", path, token)).data;
  const kinds = ["lands", "projects", "units", "approvals", "purchases", "expenses", "attendance", "worker-payments", "workers", "sales", "funds", "materials", "users"];
  const counts = await Promise.all(kinds.map(async (kind) => `${kind} ${(await get("/" + kind)).length}`));
  return JSON.stringify([counts, await get("/reports/cash"), await get("/reports/dashboard")]);
}

async function cleanUp({ builderToken: B, stamp }) {
  console.log("\n-- Clean up");
  const deleted = [];
  const del = async (path) => { const { status } = await api("DELETE", path, B); deleted.push(status === 200 ? "" : path); };
  const list = async (path) => (await api("GET", path, B)).data;
  // Everything the test made has the stamp in its name, so it is found again even when a flow stopped halfway
  const mine = async (path, name) => (await list(path)).filter((row) => row[name]?.endsWith(` ${stamp}`));

  for (const project of await mine("/projects", "projectName")) {
    const its = (path) => list(`${path}?projectId=${project.projectId}`);
    for (const sale of await its("/sales")) {
      for (const p of await list(`/sales/${sale.saleId}/payments`)) await del(`/sale-payments/${p.salePaymentId}`);
      await del(`/sales/${sale.saleId}`);
    }
    for (const a of await its("/attendance")) await del(`/attendance/${a.attendanceId}`);
    for (const x of await its("/purchases")) await del(`/purchases/${x.purchaseId}`);
    for (const x of await its("/expenses")) await del(`/expenses/${x.expenseId}`);
    for (const u of await its("/users")) await del(`/users/${u.userId}`);
    for (const x of await its("/buildings")) await del(`/buildings/${x.buildingId}`);   // with its units
    await del(`/projects/${project.projectId}`);                                        // with its approvals and papers
  }
  for (const land of await mine("/lands", "landName")) await del(`/lands/${land.landId}`);
  for (const worker of await mine("/workers", "fullName")) {
    for (const p of await list(`/worker-payments?workerId=${worker.workerId}`)) await del(`/worker-payments/${p.paymentId}`);
    await del(`/workers/${worker.workerId}`);
  }
  for (const user of await mine("/users", "fullName")) await del(`/users/${user.userId}`);
  for (const fund of await mine("/funds", "partyName")) await del(`/funds/${fund.fundId}`);
  for (const material of await mine("/materials", "materialName")) await del(`/materials/${material.materialId}`);

  const left = deleted.filter(Boolean);
  check(`delete everything the test made (${deleted.length} records)`, deleted.length > 0 && left.length === 0, `not deleted: ${left.join(", ")}`);
}

// ---------- Run ----------

async function main() {
  console.log(`UI smoke test: ${APP}, using ${BROWSER}`);
  const builderToken = await apiLogin(BUILDER).catch(() => null);
  if (!builderToken) {
    console.log(`Can't log in at ${APP}/api. Start the API and the frontend first.`);
    process.exit(1);
  }

  // The demo data's ids, for the screens that show one record: the newest project (it has blocks with floors),
  // and RH-07 with its sale
  const get = async (path) => (await api("GET", path, builderToken)).data;
  const before = await snapshot(builderToken);
  const project = (await get("/projects"))[0];
  const sales = await get("/sales");
  const rh07 = sales.find((s) => s.unitNumber === "RH-07") || sales[0];
  const ids = {
    land: project.landId,
    project: project.projectId,
    building: (await get(`/buildings?projectId=${project.projectId}`))[0].buildingId,
    unit: rh07.unitId,
    sale: rh07.saleId,
    worker: (await get("/workers"))[0].workerId,
  };

  const browser = await chromium.launch({ channel: BROWSER, args: DRAW_3D });
  const stamp = Date.now() % 1_000_000_000;
  const made = { builderToken, stamp, demo: ids };
  // Runs parts at the same time and waits for all of them, so one failure doesn't cut the others short.
  const together = async (...parts) => {
    for (const r of await Promise.allSettled(parts)) {
      if (r.status === "rejected") check("the test ran to the end", false, r.reason.message.split("\n")[0]);
    }
  };
  try {
    await together(
      ...["builder", "accountant", "supervisor"].flatMap((role) => [tour(browser, ids, "computer", role), tour(browser, ids, "phone", role)]),
      signUpFlow(browser, stamp), flows(browser, stamp, made), drawings(browser, ids), landingLinks(browser));
  } finally {
    await browser.close();
    await cleanUp(made);
    check("the demo data is as it was before the test", await snapshot(builderToken) === before);
  }

  console.log(`\n${passes} passed, ${failures} failed`);
  process.exit(failures ? 1 : 0);
}

main();
