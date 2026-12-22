"""
PlotToProfit API test: works through flows F1 to F5 against a running API, checks the numbers
(including the cost test case from DOCS/04_Build_Plan.md section 4.1) and the security rules.

Run it with tests/api-test.sh. Only the Python standard library is used, so nothing needs installing.
It creates its own project, worker and supervisor with a unique name, and deletes them at the end,
so it can be run again and again against the demo database.
It also signs up a second builder and checks that they can't see or change anything of the first.
That login (and its starting materials) stays: a builder account can't be deleted, and nobody else sees it.

The emailed codes are read from the text files the API saves when no mail account is set up, so run the API
without Email:Host (the default of appsettings.Development.json.example). Set DEV_MAIL if they are elsewhere.

Prints PASS or FAIL per check and exits with 1 if anything failed.
"""
import base64
import json
import os
import pathlib
import re
import sys
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

API = os.environ.get("API_URL", "http://localhost:5041").rstrip("/")
BUILDER_PHONE = os.environ.get("BUILDER_PHONE", "9999999999")
BUILDER_PASSWORD = os.environ.get("BUILDER_PASSWORD", "Builder@123")
SWAGGER_USER = os.environ.get("SWAGGER_USER", "admin")
SWAGGER_PASSWORD = os.environ.get("SWAGGER_PASSWORD", "admin")

DEV_MAIL = pathlib.Path(os.environ.get("DEV_MAIL",
    pathlib.Path(__file__).resolve().parent.parent / "backend" / "PlotToProfit.API" / "dev-mail"))

# The API works in India time (AppClock), so "today" must be India's today too.
TODAY = datetime.now(timezone(timedelta(hours=5, minutes=30))).date()
def day(offset=0):
    return (TODAY + timedelta(days=offset)).isoformat()

results = []   # (passed, name, detail)


# ---- helpers ---------------------------------------------------------------------------

def call(method, path, body=None, token=None, raw=None, basic=None):
    """Sends one request. Returns (status code, parsed JSON or text)."""
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    req = urllib.request.Request(API + path, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    if token:
        req.add_header("Authorization", "Bearer " + token)
    if basic:
        req.add_header("Authorization", "Basic " + base64.b64encode(basic.encode()).decode())
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            status, text = resp.status, resp.read().decode()
    except urllib.error.HTTPError as e:
        status, text = e.code, e.read().decode()
    try:
        return status, json.loads(text) if text else None
    except ValueError:
        return status, text


def mails(email):
    """The emails the API saved for one address, oldest first (the file names start with the time)."""
    found = []
    for file in sorted(DEV_MAIL.glob("*.txt")):
        text = file.read_text(encoding="utf-8")
        if text.startswith(f"To: {email}\n"):
            found.append(text)
    return found


def mailed_code(email):
    found = mails(email)
    if not found:
        raise SystemExit(f"No email for {email} in {DEV_MAIL}. Run the API in Development without Email:Host.")
    return re.search(r"Your code is (\d{6})", found[-1]).group(1)


def wrong(code):
    return f"{(int(code) + 1) % 1000000:06d}"


def check(name, passed, detail=""):
    results.append((bool(passed), name, detail))
    print(("PASS  " if passed else "FAIL  ") + name + ("" if passed else f"   -> {detail}"))
    return passed


def expect(name, method, path, status, body=None, token=None, test=None):
    """Calls the API and checks the status code, and optionally the body with test(data)."""
    code, data = call(method, path, body, token)
    try:
        ok = code == status and (test is None or bool(test(data)))
    except Exception as e:          # a missing field counts as a failed check, not a crash
        ok = False
        data = f"{data} ({e!r})"
    detail = f"HTTP {code}: " + (data.get("message", "") if isinstance(data, dict) and "message" in data else str(data)[:300])
    check(name, ok, detail)
    return data


def message(text):
    """test= helper: the response message is exactly this text."""
    return lambda d: d["message"] == text


def find(rows, **match):
    """The first row whose fields match, e.g. find(units, unitNumber="RH-07")."""
    return next(r for r in rows if all(r.get(k) == v for k, v in match.items()))


# ---- the test ----------------------------------------------------------------------------

def main():
    code, health = call("GET", "/api/health")
    if code != 200:
        print(f"The API is not running at {API} (start it with: cd backend/PlotToProfit.API && dotnet run --launch-profile http)")
        return 1
    check("API is up", health["status"] == "ok")

    stamp = time.strftime("%H%M%S")
    made = {}   # what this run created, for the clean-up at the end
    try:
        run_flows(stamp, made)
        run_building(stamp, made)
        run_quotations(stamp, made)
        run_second_builder(stamp, made)
    except Exception as e:          # report and still clean up
        check("test ran to the end", False, repr(e))
    finally:
        clean_up_quotations(made)
        clean_up(made)

    failed = [r for r in results if not r[0]]
    print(f"\n{len(results) - len(failed)} passed, {len(failed)} failed")
    for _, name, detail in failed:
        print(f"  FAIL {name}: {detail}")
    return 1 if failed else 0


def run_flows(stamp, made):
    # ===== Logins =====
    print("\n-- Login")
    expect("wrong password is refused", "POST", "/api/auth/login", 401,
           {"phoneNumber": BUILDER_PHONE, "password": "wrong-password"})
    login = expect("builder logs in", "POST", "/api/auth/login", 200,
                   {"phoneNumber": BUILDER_PHONE, "password": BUILDER_PASSWORD},
                   test=lambda d: d["role"] == "Builder" and d["token"])
    B = login["token"]

    # ===== F1. Starting a project (builder) =====
    print("\n-- F1. Starting a project")
    p = expect("add project with land price ₹1,80,00,000", "POST", "/api/projects", 200,
               {"projectName": f"API Test {stamp}", "projectType": "Row Houses", "location": "Test",
                "landOwnerName": "Test Owner", "landAreaSqYd": 6000, "landPrice": 18000000,
                "landPurchaseDate": day(-30), "startDate": day(-20), "status": "Under Construction"}, B)
    P = made["project"] = p["id"]

    expect("add RH-01 to RH-20, 1,000 sq ft each", "POST", "/api/units/bulk", 200,
           {"projectId": P, "prefix": "RH-", "fromNumber": 1, "toNumber": 20, "unitType": "Row House", "areaSqFt": 1000},
           B, test=message("20 units added."))
    units = expect("project has 20 available units", "GET", f"/api/units?projectId={P}", 200, token=B,
                   test=lambda d: len(d) == 20 and all(u["status"] == "Available" for u in d))
    RH07 = find(units, unitNumber="RH-07")["unitId"]
    expect("a unit number can't be used twice", "POST", "/api/units", 400,
           {"projectId": P, "unitNumber": "RH-07", "unitType": "Row House", "areaSqFt": 1000}, B,
           test=message("This unit number already exists in the project."))
    expect("bulk add is all-or-nothing", "POST", "/api/units/bulk", 400,
           {"projectId": P, "prefix": "RH-", "fromNumber": 20, "toNumber": 21, "unitType": "Row House", "areaSqFt": 1000}, B)
    expect("still 20 units", "GET", f"/api/units?projectId={P}", 200, token=B, test=lambda d: len(d) == 20)

    expect("stamp duty ₹9,00,000 (Land Charges, whole project)", "POST", "/api/expenses", 200,
           {"projectId": P, "expenseDate": day(-30), "category": "Land Charges",
            "description": "Stamp duty and registration", "amount": 900000}, B)

    w = expect("add a worker at ₹1,000 a day", "POST", "/api/workers", 200,
               {"fullName": f"API Test Worker {stamp}", "skill": "Mason", "dailyWage": 1000}, B)
    W = made["worker"] = w["id"]

    sup_phone = "7" + str(int(time.time() * 1000))[-9:]
    u = expect("add a supervisor for the project", "POST", "/api/users", 200,
               {"fullName": f"API Test Supervisor {stamp}", "phoneNumber": sup_phone, "password": "Test@123", "projectId": P}, B)
    made["user"] = u["id"]
    sup = expect("supervisor logs in to this project", "POST", "/api/auth/login", 200,
                 {"phoneNumber": sup_phone, "password": "Test@123"},
                 test=lambda d: d["role"] == "Supervisor" and d["projectId"] == P)
    S = sup["token"]

    # ===== F2. Daily work on site (supervisor) =====
    print("\n-- F2. Daily work on site (supervisor)")
    materials = expect("supervisor sees the materials", "GET", "/api/materials", 200, token=S, test=lambda d: len(d) > 0)
    cement = find(materials, materialName="Cement")["materialId"]
    tiles = find(materials, materialName="Tiles")["materialId"]

    pc = expect("cement 2,000 bags x ₹400 for the whole project", "POST", "/api/purchases", 200,
                {"projectId": P, "materialId": cement, "purchaseDate": day(), "quantity": 2000, "rate": 400,
                 "supplierName": "Test Supplier"}, S)
    expect("purchase amount = quantity x rate = ₹8,00,000", "GET", f"/api/purchases/{pc['id']}", 200, token=S,
           test=lambda d: d["amount"] == 800000 and d["unitId"] is None)
    expect("tiles 100 boxes x ₹900 for RH-07", "POST", "/api/purchases", 200,
           {"projectId": P, "unitId": RH07, "materialId": tiles, "purchaseDate": day(), "quantity": 100, "rate": 900}, S)
    expect("electricity and water ₹2,99,000 for the whole project", "POST", "/api/expenses", 200,
           {"projectId": P, "expenseDate": day(), "category": "Electricity & Water",
            "description": "Connections", "amount": 299000}, S)
    expect("finishing work ₹60,000 for RH-07", "POST", "/api/expenses", 200,
           {"projectId": P, "unitId": RH07, "expenseDate": day(), "category": "Finishing Work",
            "description": "Extra finishing for RH-07", "amount": 60000, "paidTo": "Contractor"}, S)

    expect("attendance sheet lists the new worker", "GET", "/api/attendance/sheet", 200, token=S,
           test=lambda d: find(d, workerId=W)["status"] is None)
    expect("supervisor marks the worker present today", "POST", "/api/attendance/sheet", 200,
           {"projectId": P, "attendanceDate": day(), "rows": [{"workerId": W, "status": "Present"}]}, S)
    expect("saving the sheet again updates the same day", "POST", "/api/attendance/sheet", 200,
           {"projectId": P, "attendanceDate": day(), "rows": [{"workerId": W, "status": "Present"}]}, S)
    expect("one day saved, wage ₹1,000", "GET", f"/api/attendance?workerId={W}", 200, token=B,
           test=lambda d: len(d) == 1 and d[0]["wageEarned"] == 1000)

    expect("supervisor gives a ₹500 advance", "POST", "/api/worker-payments", 200,
           {"workerId": W, "paymentDate": day(), "paymentType": "Advance", "amount": 500}, S)
    expect("worker balance shows ₹500 straight away", "GET", f"/api/workers/{W}", 200, token=S,
           test=lambda d: d["earned"] == 1000 and d["paid"] == 500 and d["balance"] == 500)

    # ===== F3. Paying workers (builder) =====
    print("\n-- F3. Paying workers (builder)")
    expect("wages for the week: earned ₹1,000, paid ₹500, balance ₹500", "GET",
           f"/api/reports/worker-dues?from={day(-6)}&to={day()}&workerId={W}", 200, token=B,
           test=lambda d: d[0]["earned"] == 1000 and d[0]["advances"] == 500 and d[0]["balance"] == 500)
    expect("builder pays the ₹500 balance", "POST", "/api/worker-payments", 200,
           {"workerId": W, "paymentDate": day(), "paymentType": "Wage", "amount": 500}, B)
    expect("balance becomes 0", "GET", f"/api/workers/{W}", 200, token=B, test=lambda d: d["balance"] == 0)

    # ===== F4. Selling a unit (builder) =====
    print("\n-- F4. Selling a unit (builder)")
    sale = expect("sell RH-07 for ₹16,00,000", "POST", "/api/sales", 200,
                  {"unitId": RH07, "buyerName": "Test Buyer", "buyerPhone": "9000000007", "buyerAddress": "Test",
                   "saleDate": day(), "salePrice": 1600000}, B)
    SALE = made["sale"] = sale["id"]
    expect("RH-07 becomes Booked", "GET", f"/api/units/{RH07}", 200, token=B, test=lambda d: d["status"] == "Booked")
    expect("a booked unit can't be sold again", "POST", "/api/sales", 400,
           {"unitId": RH07, "buyerName": "Other", "buyerPhone": "9000000008", "saleDate": day(), "salePrice": 1}, B,
           test=message("Only an available unit can be sold."))
    expect("buyer pays ₹8,00,000 by UPI", "POST", f"/api/sales/{SALE}/payments", 200,
           {"paymentDate": day(), "amount": 800000, "paymentMode": "UPI", "notes": "UTR 123"}, B)
    expect("a payment above what is owed is refused", "POST", f"/api/sales/{SALE}/payments", 400,
           {"paymentDate": day(), "amount": 800001, "paymentMode": "Cash"}, B,
           test=message("This is more than the buyer still owes."))
    expect("sale shows received ₹8,00,000, balance ₹8,00,000", "GET", f"/api/sales/{SALE}", 200, token=B,
           test=lambda d: d["received"] == 800000 and d["balance"] == 800000)
    expect("mark as sold", "PUT", f"/api/units/{RH07}/status", 200, {"status": "Sold"}, B)
    expect("RH-07 is Sold", "GET", f"/api/units/{RH07}", 200, token=B, test=lambda d: d["status"] == "Sold")
    expect("buyer dues report shows ₹8,00,000 still owed", "GET", f"/api/reports/buyer-dues?projectId={P}&onlyDue=true",
           200, token=B, test=lambda d: len(d) == 1 and d[0]["balance"] == 800000)

    # ===== F5. The result: the cost test case (plan section 4.1) =====
    # Common cost = 1,80,00,000 land + 9,00,000 stamp duty + 8,00,000 cement + 2,99,000 electricity
    #             + 1,000 wages = 2,00,00,000, shared by 20 equal units = 10,00,000 each.
    # RH-07 own = 90,000 tiles + 60,000 finishing = 1,50,000. Total 11,50,000; sold at 16,00,000.
    print("\n-- F5. Cost and profit (test case: RH-07 cost ₹11,50,000, profit ₹4,50,000)")
    expect("RH-07: own ₹1,50,000 + share ₹10,00,000 = ₹11,50,000, profit ₹4,50,000", "GET", f"/api/units/{RH07}", 200,
           token=B, test=lambda d: (d["ownCost"], d["commonShare"], d["totalCost"], d["salePrice"], d["profit"])
                                   == (150000, 1000000, 1150000, 1600000, 450000))
    expect("RH-07 groups: Land ₹9,45,000, Materials ₹1,30,000, Labour ₹50, Other ₹74,950", "GET",
           f"/api/reports/unit-cost?projectId={P}", 200, token=B,
           test=lambda d: (lambda r: (r["landCost"], r["materialCost"], r["labourCost"], r["otherCost"], r["totalCost"], r["profit"])
                           == (945000, 130000, 50, 74950, 1150000, 450000))(find(d, unitNumber="RH-07")))
    expect("an unsold unit: cost ₹10,00,000, no profit yet", "GET", f"/api/reports/unit-cost?projectId={P}", 200, token=B,
           test=lambda d: (lambda r: r["totalCost"] == 1000000 and r["profit"] is None)(find(d, unitNumber="RH-01")))
    expect("project cost: ₹2,01,50,000 total, ₹1,007.50 per sq ft, profit ₹4,50,000", "GET",
           f"/api/reports/project-cost?projectId={P}", 200, token=B,
           test=lambda d: (d[0]["landCost"], d[0]["materialCost"], d[0]["labourCost"], d[0]["otherCost"], d[0]["totalCost"],
                           d[0]["costPerSqFt"], d[0]["salesValue"], d[0]["received"], d[0]["buyerDues"], d[0]["profit"])
                          == (18900000, 890000, 1000, 359000, 20150000, 1007.5, 1600000, 800000, 800000, 450000))
    expect("dashboard card: spent ₹2,01,50,000, profit ₹4,50,000", "GET", "/api/reports/dashboard", 200, token=B,
           test=lambda d: (lambda c: (c["spent"], c["salesValue"], c["received"], c["profit"], c["soldCount"])
                           == (20150000, 1600000, 800000, 450000, 1))(find(d["projects"], projectId=P)))
    expect("materials report: cement 2,000 bags ₹8,00,000, tiles 100 boxes ₹90,000", "GET",
           f"/api/reports/materials?projectId={P}", 200, token=B,
           test=lambda d: (find(d, materialId=cement)["totalQuantity"], find(d, materialId=cement)["totalAmount"],
                           find(d, materialId=tiles)["totalQuantity"], find(d, materialId=tiles)["totalAmount"])
                          == (2000, 800000, 100, 90000))

    # The demo project from SampleData/2_DemoProject.sql holds the same case, when it is loaded.
    code, projects = call("GET", "/api/projects", token=B)
    demo = next((x for x in projects if x["projectName"] == "Shivam Row Houses"), None) if code == 200 else None
    if demo:
        expect("demo project: RH-07 cost ₹11,50,000, profit ₹4,50,000", "GET",
               f"/api/reports/unit-cost?projectId={demo['projectId']}", 200, token=B,
               test=lambda d: (lambda r: (r["totalCost"], r["profit"]) == (1150000, 450000))(find(d, unitNumber="RH-07")))
    else:
        print("SKIP  demo project not loaded")

    # ===== Security =====
    print("\n-- Security")
    other = P + 100000   # any project that is not the supervisor's
    expect("a supervisor can't see sales", "GET", "/api/sales", 403, token=S)
    expect("a supervisor can't open a sale", "GET", f"/api/sales/{SALE}", 403, token=S)
    expect("a supervisor can't see reports or the dashboard", "GET", "/api/reports/dashboard", 403, token=S)
    expect("a supervisor can't manage users", "GET", "/api/users", 403, token=S)
    expect("a supervisor can't list worker payments", "GET", "/api/worker-payments", 403, token=S)
    expect("a supervisor can't post a purchase to another project", "POST", "/api/purchases", 403,
           {"projectId": other, "materialId": cement, "purchaseDate": day(), "quantity": 1, "rate": 1}, S)
    expect("a supervisor can't post an expense to another project", "POST", "/api/expenses", 403,
           {"projectId": other, "expenseDate": day(), "category": "Other", "description": "x", "amount": 1}, S)
    expect("a supervisor can't mark attendance at another project", "POST", "/api/attendance/sheet", 403,
           {"projectId": other, "attendanceDate": day(), "rows": [{"workerId": W, "status": "Present"}]}, S)
    expect("a supervisor can't list another project's units", "GET", f"/api/units?projectId={other}", 403, token=S)
    expect("a supervisor sees only their own project, without the land price", "GET", "/api/projects", 200, token=S,
           test=lambda d: len(d) == 1 and d[0]["projectId"] == P and d[0]["landPrice"] is None)
    expect("a supervisor sees units without any cost, price or profit", "GET", "/api/units", 200, token=S,
           test=lambda d: len(d) == 20 and all(x[k] is None for x in d for k in
                                               ("totalCost", "ownCost", "salePrice", "buyerName", "profit")))
    expect("a supervisor can't edit a purchase", "PUT", f"/api/purchases/{pc['id']}", 403,
           {"projectId": P, "materialId": cement, "purchaseDate": day(), "quantity": 1, "rate": 1}, S)
    expect("a supervisor can't delete a purchase", "DELETE", f"/api/purchases/{pc['id']}", 403, token=S)
    expect("a supervisor can't add a project", "POST", "/api/projects", 403, {"projectName": "x"}, S)
    expect("a supervisor can't pay wages", "POST", "/api/worker-payments", 400,
           {"workerId": W, "paymentDate": day(), "paymentType": "Wage", "amount": 1}, S,
           test=message("Supervisors can only give advances."))
    expect("a supervisor can mark today only", "POST", "/api/attendance/sheet", 400,
           {"projectId": P, "attendanceDate": day(-1), "rows": [{"workerId": W, "status": "Present"}]}, S)

    future = "The date can't be in the future."
    expect("a future purchase date is refused", "POST", "/api/purchases", 400,
           {"projectId": P, "materialId": cement, "purchaseDate": day(1), "quantity": 1, "rate": 1}, B, test=message(future))
    expect("a future expense date is refused", "POST", "/api/expenses", 400,
           {"projectId": P, "expenseDate": day(1), "category": "Other", "description": "x", "amount": 1}, B, test=message(future))
    expect("a future attendance date is refused", "POST", "/api/attendance/sheet", 400,
           {"projectId": P, "attendanceDate": day(1), "rows": [{"workerId": W, "status": "Present"}]}, B, test=message(future))
    expect("a future worker payment date is refused", "POST", "/api/worker-payments", 400,
           {"workerId": W, "paymentDate": day(1), "paymentType": "Wage", "amount": 1}, B, test=message(future))
    expect("a future sale payment date is refused", "POST", f"/api/sales/{SALE}/payments", 400,
           {"paymentDate": day(1), "amount": 1, "paymentMode": "Cash"}, B, test=message(future))

    expect("no token is refused", "GET", "/api/projects", 401)
    expect("a forged token is refused", "GET", "/api/projects", 401,
           token="eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIiwicm9sZSI6IkJ1aWxkZXIifQ.forged")
    code, _ = call("POST", "/api/auth/login", raw=b"{not json")
    check("broken JSON gets 400, not a server error", code == 400, f"HTTP {code}")
    code, _ = call("GET", "/swagger/v1/swagger.json")
    check("Swagger needs a password", code == 401, f"HTTP {code}")
    code, sw = call("GET", "/swagger/v1/swagger.json", basic=f"{SWAGGER_USER}:{SWAGGER_PASSWORD}")
    check("Swagger lists the endpoints", code == 200 and len(sw.get("paths", {})) >= 30,
          f"HTTP {code}, {len(sw.get('paths', {})) if isinstance(sw, dict) else 0} paths")

    expect("builder deactivates the supervisor", "PUT", f"/api/users/{made['user']}", 200,
           {"fullName": f"API Test Supervisor {stamp}", "phoneNumber": sup_phone, "projectId": P, "isActive": False}, B)
    expect("the deactivated supervisor's token stops working at once", "GET", "/api/projects", 401, token=S)
    expect("the deactivated supervisor can't log in", "POST", "/api/auth/login", 401,
           {"phoneNumber": sup_phone, "password": "Test@123"})

    made["builder"] = B


def run_building(stamp, made):
    """A whole building at once (4 wings x 15 floors x 2 flats), then changing many units together."""
    B = made["builder"]
    print("\n-- A whole building, and changing many units at once")
    p = expect("add an apartment project", "POST", "/api/projects", 200,
               {"projectName": f"API Test Apartments {stamp}", "projectType": "Apartments", "landPrice": 1000000, "status": "Planning"}, B)
    A = p["id"]
    try:
        flats = [{"unitNumber": f"{w}-{f}{n:02d}", "unitType": "Flat", "wing": w, "floorNumber": f, "areaSqFt": 1050 if n == 1 else 1350}
                 for w in "ABCD" for f in range(1, 16) for n in (1, 2)]
        expect("add A-101 ... D-1502, 120 flats in one go", "POST", "/api/units/many", 200, {"projectId": A, "units": flats}, B,
               test=message("120 units added."))
        units = expect("each flat has its own wing, floor and size", "GET", f"/api/units?projectId={A}", 200, token=B,
                       test=lambda d: len(d) == 120 and find(d, unitNumber="C-702")["wing"] == "C"
                       and find(d, unitNumber="C-702")["floorNumber"] == 7 and find(d, unitNumber="C-702")["areaSqFt"] == 1350
                       and find(d, unitNumber="A-1501")["areaSqFt"] == 1050)
        expect("a number already in the project: none are added", "POST", "/api/units/many", 400,
               {"projectId": A, "units": [{"unitNumber": "E-101", "unitType": "Flat", "areaSqFt": 900},
                                          {"unitNumber": "A-101", "unitType": "Flat", "areaSqFt": 900}]}, B,
               test=message("Unit A-101 already exists in this project. No units were added."))
        expect("the same number twice in the list: none are added", "POST", "/api/units/many", 400,
               {"projectId": A, "units": [{"unitNumber": "E-101", "unitType": "Flat", "areaSqFt": 900}] * 2}, B,
               test=message("Unit E-101 is in the list twice. No units were added."))
        expect("a flat without an area is refused", "POST", "/api/units/many", 400,
               {"projectId": A, "units": [{"unitNumber": "E-101", "unitType": "Flat", "areaSqFt": 0}]}, B)
        expect("more than 500 at a time is refused", "POST", "/api/units/many", 400,
               {"projectId": A, "units": [{"unitNumber": f"Z-{i}", "unitType": "Flat", "areaSqFt": 900} for i in range(501)]}, B)
        expect("still 120 flats", "GET", f"/api/units?projectId={A}", 200, token=B, test=lambda d: len(d) == 120)

        wing_a = [u["unitId"] for u in units if u["wing"] == "A"]
        expect("change the area of wing A's 30 flats at once", "PUT", "/api/units/many", 200,
               {"projectId": A, "unitIds": wing_a, "areaSqFt": 1100}, B, test=message("30 units updated."))
        expect("wing A is 1,100 sq ft; the floors and wing B stay", "GET", f"/api/units?projectId={A}", 200, token=B,
               test=lambda d: all(u["areaSqFt"] == 1100 for u in d if u["wing"] == "A")
               and find(d, unitNumber="A-702")["floorNumber"] == 7 and find(d, unitNumber="B-101")["areaSqFt"] == 1050)
        expect("nothing filled in is refused", "PUT", "/api/units/many", 400, {"projectId": A, "unitIds": wing_a}, B,
               test=message("Fill in what to change: the type, wing, floor or area."))
        row_house = call("GET", f"/api/units?projectId={made['project']}", token=B)[1][0]["unitId"]
        expect("a unit of another project is refused, and nothing changes", "PUT", "/api/units/many", 400,
               {"projectId": A, "unitIds": [wing_a[0], row_house], "floorNumber": 3}, B, test=message("Unit not found."))
        expect("the row house and A-101 are as they were", "GET", f"/api/units?projectId={A}", 200, token=B,
               test=lambda d: find(d, unitNumber="A-101")["floorNumber"] == 1)
    finally:
        for u in call("GET", f"/api/units?projectId={A}", token=B)[1] or []:
            call("DELETE", f"/api/units/{u['unitId']}", token=B)
        expect("delete the apartment project and its flats", "DELETE", f"/api/projects/{A}", 200, token=B)


def clean_up(made):
    """Deletes what this run created, newest first; this also tests the delete rules."""
    B = made.get("builder")
    if not B:
        code, login = call("POST", "/api/auth/login", {"phoneNumber": BUILDER_PHONE, "password": BUILDER_PASSWORD})
        B = login.get("token") if code == 200 else None
    if not B or "project" not in made:
        return
    P = made["project"]
    print("\n-- Clean up (and the delete rules)")

    if "sale" in made:
        expect("a sale with payments can't be deleted", "DELETE", f"/api/sales/{made['sale']}", 400, token=B)
        for pay in call("GET", f"/api/sales/{made['sale']}/payments", token=B)[1] or []:
            expect("delete the sale payment", "DELETE", f"/api/sale-payments/{pay['salePaymentId']}", 200, token=B)
        expect("delete the sale", "DELETE", f"/api/sales/{made['sale']}", 200, token=B)

    if "worker" in made:
        W = made["worker"]
        expect("a worker with attendance can't be deleted", "DELETE", f"/api/workers/{W}", 400, token=B,
               test=lambda d: "Mark them inactive instead" in d["message"])
        for a in call("GET", f"/api/attendance?workerId={W}", token=B)[1] or []:
            expect("delete the attendance day", "DELETE", f"/api/attendance/{a['attendanceId']}", 200, token=B)
        for pay in call("GET", f"/api/worker-payments?workerId={W}", token=B)[1] or []:
            expect(f"delete the {pay['paymentType'].lower()} payment", "DELETE", f"/api/worker-payments/{pay['paymentId']}", 200, token=B)
        expect("delete the worker", "DELETE", f"/api/workers/{W}", 200, token=B)

    for x in call("GET", f"/api/purchases?projectId={P}", token=B)[1] or []:
        expect("delete purchase", "DELETE", f"/api/purchases/{x['purchaseId']}", 200, token=B)
    for x in call("GET", f"/api/expenses?projectId={P}", token=B)[1] or []:
        expect("delete expense", "DELETE", f"/api/expenses/{x['expenseId']}", 200, token=B)
    if "user" in made:
        expect("delete the supervisor", "DELETE", f"/api/users/{made['user']}", 200, token=B)

    expect("a project with units can't be deleted", "DELETE", f"/api/projects/{P}", 400, token=B)
    units = call("GET", f"/api/units?projectId={P}", token=B)[1] or []
    deleted = sum(call("DELETE", f"/api/units/{u['unitId']}", token=B)[0] == 200 for u in units)
    check(f"delete the {len(units)} units", deleted == len(units) > 0, f"{deleted} of {len(units)} deleted")
    expect("delete the project", "DELETE", f"/api/projects/{P}", 200, token=B)
    expect("the project is gone", "GET", f"/api/projects/{P}", 404, token=B)


# ---- sign-up, and keeping builders apart ---------------------------------------------------

# Forgot password and changing an email, with the new builder's login (password Second@123 before and after).
def run_email_codes(phone, email, C):
    print("\n-- Forgot password")
    login = lambda password: call("POST", "/api/auth/login", {"phoneNumber": phone, "password": password})[0]
    nobody = f"nobody-{phone}@example.com"
    known = expect("ask for a code", "POST", "/api/auth/forgot-password/code", 400, {"email": email},
                   test=message("A code was just asked for. Wait a minute before asking for another one."))
    a = call("POST", "/api/auth/forgot-password/code", {"email": nobody})
    b = call("POST", "/api/auth/forgot-password/code", {"email": nobody})
    check("an email without an account gets the same answers", (a[0], a[1]["message"], b[0], b[1]["message"])
          == (200, "Code sent.", 400, known["message"]), (a, b))
    check("but nothing is sent to it", mails(nobody) == [])
    expect("guessing a code for it doesn't work", "POST", "/api/auth/forgot-password", 400,
           {"email": nobody, "code": "123456", "newPassword": "Hacked@123"})
    expect("a sign-up code can't reset a password", "POST", "/api/auth/forgot-password", 400,
           {"email": email, "code": mailed_code(email), "newPassword": "Hacked@123"},
           test=message("This code no longer works. Ask for a new one."))

    print("\n-- Add or change an email (Profile)")
    second = f"second-{phone}@example.com"
    ask = {"email": second, "currentPassword": "Second@123"}
    expect("it needs a login", "POST", "/api/auth/my-email/code", 401, ask)
    expect("it needs the right password", "POST", "/api/auth/my-email/code", 400, {**ask, "currentPassword": "nope"}, C,
           test=message("Current password is wrong."))
    expect("the email they already have is refused", "POST", "/api/auth/my-email/code", 400, {**ask, "email": email}, C,
           test=message("This is already your email."))
    expect("a code is sent to the new email", "POST", "/api/auth/my-email/code", 200, ask, C)
    code = mailed_code(second)
    A = call("POST", "/api/auth/login", {"phoneNumber": BUILDER_PHONE, "password": BUILDER_PASSWORD})[1]["token"]
    expect("someone else can't use that code for their own account", "POST", "/api/auth/my-email", 400, {"email": second, "code": code}, A,
           test=message("This code no longer works. Ask for a new one."))
    expect("a wrong code is refused", "POST", "/api/auth/my-email", 400, {"email": second, "code": wrong(code)}, C)
    expect("the email is still the old one", "GET", "/api/auth/me", 200, token=C, test=lambda d: d["email"] == email)
    expect("the right code saves it", "POST", "/api/auth/my-email", 200, {"email": second, "code": code}, C)
    expect("the profile shows the new email", "GET", "/api/auth/me", 200, token=C, test=lambda d: d["email"] == second)
    expect("another account's email is refused", "POST", "/api/auth/my-email/code", 400,
           {"email": second, "currentPassword": BUILDER_PASSWORD}, A, test=message("This email is already used by another account."))

    # The old address is free again, and its last code was asked for less than a minute ago, so use a third one.
    third = f"third-{phone}@example.com"
    call("POST", "/api/auth/my-email/code", {"email": third, "currentPassword": "Second@123"}, C)
    code = mailed_code(third)
    tries = [call("POST", "/api/auth/my-email", {"email": third, "code": wrong(code)}, C)[1]["message"] for _ in range(6)]
    check("after 5 wrong tries the code stops working", tries[4].startswith("That code is not right") and tries[5].startswith("Too many wrong tries"), tries)
    expect("even the right code is refused then", "POST", "/api/auth/my-email", 400, {"email": third, "code": code}, C,
           test=message("Too many wrong tries. Ask for a new code."))
    check("the password is still the same", login("Second@123") == 200 and login("Hacked@123") == 401)


def run_second_builder(stamp, made):
    print("\n-- Sign up")
    A = made["builder"]
    phone = "6" + str(int(time.time() * 1000))[-9:]
    email = f"api-{phone}@example.com"
    expect("a code needs a real email address", "POST", "/api/auth/signup/code", 400, {"email": "not an email", "phoneNumber": phone},
           test=message("Enter a valid email address."))
    expect("two addresses in one box are refused", "POST", "/api/auth/signup/code", 400,
           {"email": f"{email},x@example.com", "phoneNumber": phone}, test=message("Enter a valid email address."))
    expect("a number that already has an account gets no code", "POST", "/api/auth/signup/code", 400,
           {"email": email, "phoneNumber": BUILDER_PHONE}, test=message("This mobile number already has an account. Log in instead."))
    expect("a code is sent to the email", "POST", "/api/auth/signup/code", 200, {"email": email.upper(), "phoneNumber": phone},
           test=lambda d: set(d) == {"success", "message"})   # the code itself is never in the answer
    expect("a second code within a minute is refused", "POST", "/api/auth/signup/code", 400, {"email": email, "phoneNumber": phone},
           test=message("A code was just asked for. Wait a minute before asking for another one."))
    check("so only one email was sent", len(mails(email)) == 1, len(mails(email)))
    code = mailed_code(email)
    new = {"fullName": f"API Test Builder {stamp}", "phoneNumber": phone, "email": email, "code": code, "password": "Second@123"}
    expect("sign up needs an email", "POST", "/api/auth/signup", 400, {k: v for k, v in new.items() if k != "email"})
    expect("sign up needs a 6-digit code", "POST", "/api/auth/signup", 400, {**new, "code": "12"},
           test=message("Enter the 6-digit code from the email."))
    expect("a wrong code is refused", "POST", "/api/auth/signup", 400, {**new, "code": wrong(code)},
           test=message("That code is not right. Check the email and try again."))
    expect("a code for one email doesn't work for another", "POST", "/api/auth/signup", 400, {**new, "email": "other-" + email},
           test=message("This code no longer works. Ask for a new one."))
    expect("sign up needs a name", "POST", "/api/auth/signup", 400, {**new, "fullName": "  "})
    expect("sign up needs a 10-digit mobile number", "POST", "/api/auth/signup", 400, {**new, "phoneNumber": "12345"},
           test=message("Enter a 10-digit mobile number."))
    expect("sign up needs a password of 6 characters or more", "POST", "/api/auth/signup", 400, {**new, "password": "abc"})
    expect("a number that already has an account is refused", "POST", "/api/auth/signup", 400, {**new, "phoneNumber": BUILDER_PHONE},
           test=message("This mobile number already has an account. Log in instead."))
    me = expect("a new builder signs up and is logged in", "POST", "/api/auth/signup", 200, {**new, "role": "Supervisor", "projectId": made["project"]},
                test=lambda d: d["role"] == "Builder" and d["projectId"] is None and d["token"])
    C = me["token"]
    expect("signing up twice with the same number is refused", "POST", "/api/auth/signup", 400, new)
    expect("a used code can't make a second account", "POST", "/api/auth/signup", 400, {**new, "phoneNumber": "5" + phone[1:]},
           test=message("This email already has an account. Log in instead."))
    expect("they can log in with their password", "POST", "/api/auth/login", 200, {"phoneNumber": phone, "password": "Second@123"})
    expect("their email is on their profile", "GET", "/api/auth/me", 200, token=C, test=lambda d: d["email"] == email)
    run_email_codes(phone, email, C)
    expect("they start with the usual 9 materials", "GET", "/api/materials", 200, token=C, test=lambda d: len(d) == 9)
    expect("they are the only user they see", "GET", "/api/users", 200, token=C,
           test=lambda d: [u["userId"] for u in d] == [me["userId"]])

    print("\n-- One builder can't see another builder's data")
    P, W, SALE, Q = made["project"], made["worker"], made["sale"], made["quotation"]
    get = lambda path, token=A: call("GET", path, token=token)[1]
    unit = get(f"/api/units?projectId={P}")[0]["unitId"]
    free = find(get(f"/api/units?projectId={P}"), status="Available")["unitId"]
    purchase = get(f"/api/purchases?projectId={P}")[0]["purchaseId"]
    expense = get(f"/api/expenses?projectId={P}")[0]["expenseId"]
    attendance = get(f"/api/attendance?workerId={W}")[0]["attendanceId"]
    paid = get(f"/api/worker-payments?workerId={W}")[0]["paymentId"]
    received = get(f"/api/sales/{SALE}/payments")[0]["salePaymentId"]
    material = get("/api/materials")[0]["materialId"]

    lists = ["/api/projects", "/api/units", "/api/purchases", "/api/expenses", "/api/workers", "/api/attendance",
             "/api/worker-payments", "/api/sales", "/api/quotations", "/api/reports/project-cost", "/api/reports/materials",
             "/api/reports/worker-dues", "/api/reports/buyer-dues"]
    for path in lists:
        expect(f"{path} is empty for the new builder", "GET", path, 200, token=C, test=lambda d: d == [])
    expect("their dashboard is empty", "GET", "/api/reports/dashboard", 200, token=C, test=lambda d: d == {"projects": [], "workerDues": 0})
    for path in [f"/api/units?projectId={P}", f"/api/purchases?projectId={P}", f"/api/expenses?projectId={P}", f"/api/sales?projectId={P}",
                 f"/api/attendance?projectId={P}", f"/api/attendance?workerId={W}", f"/api/attendance/sheet?projectId={P}",
                 f"/api/worker-payments?workerId={W}", f"/api/sales/{SALE}/payments", f"/api/users?projectId={P}",
                 f"/api/quotations?projectId={made['quotationProject']}", f"/api/reports/project-cost?projectId={P}",
                 f"/api/reports/unit-cost?projectId={P}", f"/api/reports/materials?projectId={P}",
                 f"/api/reports/buyer-dues?projectId={P}", f"/api/reports/worker-dues?workerId={W}"]:
        expect(f"asking by id gives nothing: {path.split('?')[0]}", "GET", path, 200, token=C, test=lambda d: d == [])
    for path in [f"projects/{P}", f"units/{unit}", f"materials/{material}", f"purchases/{purchase}", f"expenses/{expense}",
                 f"workers/{W}", f"sales/{SALE}", f"quotations/{Q}", f"users/{made['user']}"]:
        expect(f"another builder's record is not found: {path.split('/')[0]}", "GET", "/api/" + path, 404, token=C)

    # Every write the API has, with a body that would be fine for the owner
    print("\n-- ...or change it")
    snapshot = lambda: [get(path) for path in lists + ["/api/materials", "/api/users", "/api/reports/dashboard", f"/api/quotations/{Q}",
                                                       f"/api/sales/{SALE}/payments", f"/api/reports/unit-cost?projectId={P}"]]
    before = snapshot()
    project = {"projectName": f"Taken {stamp}", "projectType": "Mixed", "landPrice": 1, "status": "Planning"}
    a_unit = {"projectId": P, "unitNumber": "X-1", "unitType": "Shop", "areaSqFt": 10}
    a_purchase = {"projectId": P, "materialId": material, "purchaseDate": day(), "quantity": 1, "rate": 1}
    an_expense = {"projectId": P, "expenseDate": day(), "category": "Other", "description": "x", "amount": 1}
    a_worker = {"fullName": "x", "skill": "Mason", "dailyWage": 1}
    a_payment = {"workerId": W, "paymentDate": day(), "paymentType": "Wage", "amount": 1}
    a_sale = {"unitId": free, "buyerName": "x", "buyerPhone": "9876543210", "saleDate": day(), "salePrice": 100000000}
    a_user = {"fullName": "x", "phoneNumber": "5" + phone[1:], "password": "Third@123", "projectId": P}
    quotation = quotation_body(stamp)
    for method, path, body in [
        ("PUT", f"projects/{P}", project), ("DELETE", f"projects/{P}", None),
        ("POST", "units", a_unit), ("PUT", f"units/{unit}", a_unit), ("DELETE", f"units/{free}", None),
        ("POST", "units/bulk", {"projectId": P, "prefix": "X-", "fromNumber": 1, "toNumber": 2, "unitType": "Shop", "areaSqFt": 10}),
        ("PUT", f"units/{unit}/status", {"status": "Sold"}),
        ("POST", "units/many", {"projectId": P, "units": [{"unitNumber": "X-1", "unitType": "Shop", "areaSqFt": 10}]}),
        ("PUT", "units/many", {"projectId": P, "unitIds": [unit], "areaSqFt": 10}),
        ("PUT", f"materials/{material}", {"materialName": "x", "measureUnit": "Bag"}), ("DELETE", f"materials/{material}", None),
        ("POST", "purchases", a_purchase), ("PUT", f"purchases/{purchase}", a_purchase), ("DELETE", f"purchases/{purchase}", None),
        ("POST", "expenses", an_expense), ("PUT", f"expenses/{expense}", an_expense), ("DELETE", f"expenses/{expense}", None),
        ("PUT", f"workers/{W}", a_worker), ("DELETE", f"workers/{W}", None),
        ("POST", "attendance/sheet", {"projectId": P, "attendanceDate": day(), "rows": [{"workerId": W, "status": "Absent"}]}),
        ("DELETE", f"attendance/{attendance}", None),
        ("POST", "worker-payments", a_payment), ("DELETE", f"worker-payments/{paid}", None),
        ("POST", "sales", a_sale), ("PUT", f"sales/{SALE}", a_sale), ("DELETE", f"sales/{SALE}", None),
        ("POST", f"sales/{SALE}/payments", {"paymentDate": day(), "amount": 1, "paymentMode": "Cash"}),
        ("DELETE", f"sale-payments/{received}", None),
        ("PUT", f"quotations/{Q}", quotation), ("PUT", f"quotations/{Q}/status", {"status": "Draft"}),
        ("POST", f"quotations/{Q}/convert", {}), ("DELETE", f"quotations/{Q}", None),
        ("POST", "users", a_user), ("PUT", f"users/{made['user']}", a_user), ("DELETE", f"users/{made['user']}", None),
        ("PUT", f"users/{made['user']}/password", {"newPassword": "Hacked@123"}),
        ("PUT", f"users/{find(get('/api/users'), role='Builder')['userId']}/password", {"newPassword": "Hacked@123"}),
    ]:
        # "not found" (or "your own"), so it is refused for whose it is and not for a wrong field
        expect(f"{method} {path.split('/')[0]}{'/' + path.split('/')[2] if path.count('/') == 2 else ''} of another builder is refused",
               method, "/api/" + path, 400, body, C, test=lambda d: "not found" in d["message"] or "your own" in d["message"])

    # Mixing: the second builder's own records can't point at the first builder's
    own = expect("the same project name is fine for another builder", "POST", "/api/projects", 200,
                 {**project, "projectName": f"API Test {stamp}"}, C)["id"]
    mine = get("/api/materials", C)[0]["materialId"]
    expect("a purchase can't use another builder's material", "POST", "/api/purchases", 400, {**a_purchase, "projectId": own}, C,
           test=message("Material not found."))
    bought = expect("a purchase with their own is saved", "POST", "/api/purchases", 200, {**a_purchase, "projectId": own, "materialId": mine}, C)["id"]
    expect("it can't be moved to another builder's project", "PUT", f"/api/purchases/{bought}", 400, {**a_purchase, "materialId": mine}, C,
           test=message("Project not found."))
    expect("another builder's worker can't be marked at their project", "POST", "/api/attendance/sheet", 400,
           {"projectId": own, "attendanceDate": day(), "rows": [{"workerId": W, "status": "Present"}]}, C,
           test=lambda d: "Worker not found." in d["message"])
    sup = expect("they add their own supervisor", "POST", "/api/users", 200, {**a_user, "projectId": own}, C)["id"]
    expect("who can't be moved to another builder's project", "PUT", f"/api/users/{sup}", 400, a_user, C,
           test=message("Choose one of your own projects."))
    S = call("POST", "/api/auth/login", {"phoneNumber": a_user["phoneNumber"], "password": "Third@123"})[1]["token"]
    expect("their supervisor sees their materials only", "GET", "/api/materials", 200, token=S,
           test=lambda d: len(d) == 9 and all(m["materialId"] != material for m in d))
    expect("their supervisor sees no other builder's workers", "GET", "/api/workers", 200, token=S, test=lambda d: d == [])
    expect("their supervisor can't give another builder's worker an advance", "POST", "/api/worker-payments", 400,
           {**a_payment, "paymentType": "Advance"}, S, test=message("Worker not found."))

    after = snapshot()
    check("the first builder's data is exactly as it was", before == after,
          "changed: " + ", ".join(str(i) for i, (x, y) in enumerate(zip(before, after)) if x != y))
    for path in [f"users/{sup}", f"purchases/{bought}", f"projects/{own}"]:
        expect(f"the second builder deletes their own {path.split('/')[0][:-1]}", "DELETE", "/api/" + path, 200, token=C)


# ---- quotations (estimates before a project) ---------------------------------------------

# The worked example (the same numbers as SampleData/3_DemoQuotation.sql):
#   land 50,00,000; material 52,00,000 + labour 60,00,000 + contractor 40,00,000 = construction 1,52,00,000;
#   other 8,00,000; contingency 5% of 1,60,00,000 = 8,00,000; investment 2,18,00,000.
#   9 flats of 1,000 sq ft at 30,00,000 + 2 shops of 500 sq ft at 25,00,000: 10,000 sq ft, revenue 3,20,00,000.
#   Profit 1,02,00,000. Each flat costs 21,80,000 (profit 8,20,000), each shop 10,90,000 (profit 14,10,000).
def quotation_body(stamp, **change):
    body = {
        "quotationName": f"API Quote {stamp}", "projectType": "Apartments", "location": "Test",
        "landAreaSqYd": 2000, "landPrice": 5000000, "contingencyPercent": 5, "status": "Draft",
        "units": [
            {"unitType": "Flat", "prefix": "QA-", "fromNumber": 1, "unitCount": 9, "areaSqFt": 1000, "salePrice": 3000000},
            {"unitType": "Shop", "prefix": "QS-", "fromNumber": 1, "unitCount": 2, "areaSqFt": 500, "salePrice": 2500000},
        ],
        "items": [
            {"category": "Material", "description": "Cement", "quantity": 4000, "measureUnit": "Bag", "rate": 400},
            {"category": "Material", "description": "Steel", "quantity": 60, "measureUnit": "Ton", "rate": 60000},
            {"category": "Labour", "description": "Masons", "quantity": 8000, "measureUnit": "Man-day", "rate": 750},
            {"category": "Contractor", "description": "RCC contract", "quantity": 1, "rate": 4000000},
            {"category": "Other", "description": "Approvals", "quantity": 1, "rate": 800000},
        ],
    }
    body.update(change)
    return body


def run_quotations(stamp, made):
    B = made["builder"]
    print("\n-- Quotations (estimates before a project)")

    code, sup = call("POST", "/api/auth/login", {"phoneNumber": "8888888888", "password": "Supervisor@123"})
    if code == 200:
        expect("a supervisor can't see quotations (no prices)", "GET", "/api/quotations", 403, token=sup["token"])

    expect("a quotation needs at least one group of units", "POST", "/api/quotations", 400,
           quotation_body(stamp, units=[]), B, test=message("Add at least one group of units."))
    expect("contingency over 50% is refused", "POST", "/api/quotations", 400,
           quotation_body(stamp, contingencyPercent=60), B, test=message("Contingency must be between 0% and 50%."))
    overlap = quotation_body(stamp)["units"] + [{"unitType": "Flat", "prefix": "QA-", "fromNumber": 5, "unitCount": 2, "areaSqFt": 1000, "salePrice": 1}]
    expect("a unit number in two groups is refused", "POST", "/api/quotations", 400,
           quotation_body(stamp, units=overlap), B, test=message("Unit QA-05 is in two unit groups. Change the prefix or the numbers."))

    q = expect("save the quotation", "POST", "/api/quotations", 200, quotation_body(stamp), B)
    Q = made["quotation"] = q["id"]

    d = expect("open it with its units and cost lines", "GET", f"/api/quotations/{Q}", 200, token=B,
               test=lambda d: len(d["units"]) == 2 and len(d["items"]) == 5)
    t = d["quotation"]
    check("construction ₹1,52,00,000 = material ₹52,00,000 + labour ₹60,00,000 + contractor ₹40,00,000",
          (t["materialCost"], t["labourCost"], t["contractorCost"], t["constructionCost"]) == (5200000, 6000000, 4000000, 15200000), t)
    check("other ₹8,00,000 and contingency 5% = ₹8,00,000", (t["otherCost"], t["contingency"]) == (800000, 800000), t)
    check("total investment ₹2,18,00,000", t["totalInvestment"] == 21800000, t["totalInvestment"])
    check("expected revenue ₹3,20,00,000 from 11 units", (t["expectedRevenue"], t["unitCount"], t["totalAreaSqFt"]) == (32000000, 11, 10000), t)
    check("expected profit ₹1,02,00,000", t["expectedProfit"] == 10200000, t["expectedProfit"])
    flat, shop = find(d["units"], unitType="Flat"), find(d["units"], unitType="Shop")
    check("each flat (QA-01 to QA-09) costs ₹21,80,000, profit ₹8,20,000",
          (flat["firstNumber"], flat["lastNumber"], flat["estimatedCost"], flat["estimatedProfit"]) == ("QA-01", "QA-09", 2180000, 820000), flat)
    check("each shop costs ₹10,90,000, profit ₹14,10,000", (shop["estimatedCost"], shop["estimatedProfit"]) == (1090000, 1410000), shop)
    check("a cost line's amount is quantity × rate", find(d["items"], description="Cement")["amount"] == 1600000)

    expect("change the contingency to 10%", "PUT", f"/api/quotations/{Q}", 200, quotation_body(stamp, contingencyPercent=10), B)
    expect("investment ₹2,26,00,000, profit ₹94,00,000", "GET", f"/api/quotations/{Q}", 200, token=B,
           test=lambda d: (d["quotation"]["totalInvestment"], d["quotation"]["expectedProfit"]) == (22600000, 9400000))
    expect("the quotation is in the list", "GET", "/api/quotations?status=Draft", 200, token=B,
           test=lambda rows: any(r["quotationId"] == Q for r in rows))

    expect("a draft can't be made into a project", "POST", f"/api/quotations/{Q}/convert", 400, {}, B,
           test=message("Approve the quotation before making it a project."))
    expect("approve it", "PUT", f"/api/quotations/{Q}/status", 200, {"status": "Approved"}, B)
    expect("a project name already used is refused", "POST", f"/api/quotations/{Q}/convert", 400,
           {"projectName": "Shivam Row Houses"}, B, test=message("A project with this name already exists."))

    c = expect("make it a project, with the land price actually paid", "POST", f"/api/quotations/{Q}/convert", 200,
               {"projectName": f"API Quote Project {stamp}", "landPrice": 5100000}, B,
               test=message("Project created with 11 units."))
    QP = made["quotationProject"] = c["id"]
    expect("the project has the details, the land price paid and 10,000 sq ft of units", "GET", f"/api/projects/{QP}", 200, token=B,
           test=lambda p: (p["projectName"], p["projectType"], p["landPrice"], p["status"], p["unitCount"], p["totalAreaSqFt"])
                          == (f"API Quote Project {stamp}", "Apartments", 5100000, "Planning", 11, 10000))
    expect("its units are QA-01 to QA-09 and QS-01, QS-02, all available", "GET", f"/api/units?projectId={QP}", 200, token=B,
           test=lambda us: sorted(u["unitNumber"] for u in us) == [f"QA-0{i}" for i in range(1, 10)] + ["QS-01", "QS-02"]
                           and all(u["status"] == "Available" for u in us))

    # Estimates never become actual costs
    expect("no estimated purchase became a real one", "GET", f"/api/purchases?projectId={QP}", 200, token=B, test=lambda r: r == [])
    expect("no estimated expense became a real one", "GET", f"/api/expenses?projectId={QP}", 200, token=B, test=lambda r: r == [])
    expect("the dashboard counts only the land actually paid as spent", "GET", "/api/reports/dashboard", 200, token=B,
           test=lambda d: find(d["projects"], projectId=QP)["spent"] == 5100000)

    expect("the quotation is now Converted and names its project", "GET", f"/api/quotations?projectId={QP}", 200, token=B,
           test=lambda rows: len(rows) == 1 and rows[0]["status"] == "Converted" and rows[0]["projectName"] == f"API Quote Project {stamp}")
    expect("a converted quotation can't be changed", "PUT", f"/api/quotations/{Q}", 400, quotation_body(stamp), B,
           test=message("This quotation was made into a project, so it can't be changed."))
    expect("it can't be converted twice", "POST", f"/api/quotations/{Q}/convert", 400, {}, B,
           test=message("This quotation was already made into a project."))


def clean_up_quotations(made):
    B = made.get("builder")
    if not B or "quotation" not in made:
        return
    Q = made["quotation"]
    print("\n-- Clean up the quotation")
    if "quotationProject" in made:
        QP = made["quotationProject"]
        units = call("GET", f"/api/units?projectId={QP}", token=B)[1] or []
        deleted = sum(call("DELETE", f"/api/units/{u['unitId']}", token=B)[0] == 200 for u in units)
        check(f"delete the project's {len(units)} units", deleted == len(units), f"{deleted} of {len(units)} deleted")
        expect("delete the project made from the quotation", "DELETE", f"/api/projects/{QP}", 200, token=B)
        expect("the quotation goes back to Approved", "GET", f"/api/quotations/{Q}", 200, token=B,
               test=lambda d: d["quotation"]["status"] == "Approved" and d["quotation"]["projectId"] is None)
    expect("delete the quotation", "DELETE", f"/api/quotations/{Q}", 200, token=B)
    expect("the quotation is gone", "GET", f"/api/quotations/{Q}", 404, token=B)


if __name__ == "__main__":
    sys.exit(main())
