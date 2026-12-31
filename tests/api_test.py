"""
PlotToProfit API test: works through the whole flow (land, project, buildings, units, costs, sale, cash) against a
running API, checks the numbers worked out by hand (including the cost test cases from DOCS/06_Rebuild_Plan.md
section 4), and the security rules: what each role may do and see, and that builders are kept apart.

Run it with tests/api-test.sh. Only the Python standard library is used, so nothing needs installing.
It creates its own lands, projects, workers and logins with a unique name, and deletes them at the end,
so it can be run again and again against the demo database.
It also signs up a second builder and checks that they can't see or change anything of the first.
That login (and its starting materials) stays: a builder account can't be deleted, and nobody else sees it.

The emailed codes are read from the text files the API saves when no mail account is set up, so run the API
without Email:Host (the default of appsettings.Development.json.example). Set DEV_MAIL if they are elsewhere.
Uploaded files are looked for in the API's uploads folder (UPLOADS); without it those few checks are skipped.

Prints PASS or FAIL per check and exits with 1 if anything failed.
"""
import base64
import json
import os
import pathlib
import re
import sys
import threading
import time
import urllib.error
import urllib.request
from datetime import datetime, timedelta, timezone

API = os.environ.get("API_URL", "http://localhost:5041").rstrip("/")
BUILDER_PHONE = os.environ.get("BUILDER_PHONE", "9999999999")
BUILDER_PASSWORD = os.environ.get("BUILDER_PASSWORD", "Builder@123")
SWAGGER_USER = os.environ.get("SWAGGER_USER", "admin")
SWAGGER_PASSWORD = os.environ.get("SWAGGER_PASSWORD", "admin")

BACKEND = pathlib.Path(__file__).resolve().parent.parent / "backend" / "PlotToProfit.API"
DEV_MAIL = pathlib.Path(os.environ.get("DEV_MAIL", BACKEND / "dev-mail"))
UPLOADS = pathlib.Path(os.environ.get("UPLOADS", BACKEND / "uploads"))

# The API works in India time (AppClock), so "today" must be India's today too.
TODAY = datetime.now(timezone(timedelta(hours=5, minutes=30))).date()
def day(offset=0):
    return (TODAY + timedelta(days=offset)).isoformat()

results = []   # (passed, name, detail)

LAND_PAPERS = ["Sale deed", "7/12 and 8A extract", "Title clearance report", "NA order", "Property tax receipt", "Seller's ID proof"]
PROJECT_APPROVALS = ["Development permission (plan approval)", "RERA registration", "Electricity connection",
                     "Water and drainage connection", "BU permission"]
BLOCK_APPROVALS = PROJECT_APPROVALS + ["Fire NOC", "Lift licence", "Environment clearance"]
TOO_LARGE = "This file is larger than 5 MB. Scan it at a lower quality, or split it."
PDF = b"%PDF-1.4\n1 0 obj << >> endobj\n%%EOF\n"


# ---- helpers ---------------------------------------------------------------------------

def send(method, path, data=None, token=None, basic=None, content_type="application/json"):
    """Sends one request. Returns (status code, body as bytes, headers)."""
    req = urllib.request.Request(API + path, data=data, method=method)
    req.add_header("Content-Type", content_type)
    if token:
        req.add_header("Authorization", "Bearer " + token)
    if basic:
        req.add_header("Authorization", "Basic " + base64.b64encode(basic.encode()).decode())
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            return resp.status, resp.read(), resp.headers
    except urllib.error.HTTPError as e:
        return e.code, e.read(), e.headers


def parsed(body):
    try:
        return json.loads(body) if body else None
    except ValueError:
        return body.decode(errors="replace")


def call(method, path, body=None, token=None, raw=None, basic=None):
    """Sends JSON. Returns (status code, parsed JSON or text)."""
    data = raw if raw is not None else (json.dumps(body).encode() if body is not None else None)
    code, answer, _ = send(method, path, data, token, basic)
    return code, parsed(answer)


def upload(document_id, file_name, content, token, content_type="application/pdf"):
    """Sends a file the way a browser does (multipart/form-data, field "file")."""
    edge = "----PlotToProfitTest"
    body = (f'--{edge}\r\nContent-Disposition: form-data; name="file"; filename="{file_name}"\r\n'
            f"Content-Type: {content_type}\r\n\r\n").encode() + content + f"\r\n--{edge}--\r\n".encode()
    code, answer, _ = send("POST", f"/api/documents/{document_id}/file", body, token,
                           content_type=f"multipart/form-data; boundary={edge}")
    return code, parsed(answer)


def stored_files():
    """The names in the uploads folder, or None when the API keeps them somewhere we can't look."""
    return {f.name for f in UPLOADS.iterdir()} if UPLOADS.is_dir() else None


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


def judge(name, code, data, status, test=None):
    try:
        ok = code == status and (test is None or bool(test(data)))
    except Exception as e:          # a missing field counts as a failed check, not a crash
        ok = False
        data = f"{data} ({e!r})"
    detail = f"HTTP {code}: " + (str(data.get("message")) if isinstance(data, dict) and "message" in data else str(data)[:300])
    check(name, ok, detail)
    return data


def expect(name, method, path, status, body=None, token=None, test=None):
    """Calls the API and checks the status code, and optionally the body with test(data)."""
    code, data = call(method, path, body, token)
    return judge(name, code, data, status, test)


def message(text):
    """test= helper: the response message is exactly this text."""
    return lambda d: d["message"] == text


def values(**wanted):
    """test= helper: these fields have exactly these values."""
    return lambda d: all(d[k] == v for k, v in wanted.items())


def find(rows, **match):
    """The first row whose fields match, e.g. find(units, unitNumber="RH-07")."""
    return next(r for r in rows if all(r.get(k) == v for k, v in match.items()))


def in_list(test, **match):
    """test= helper: the row of the list that matches passes this test."""
    return lambda rows: test(find(rows, **match))


def login(phone, password):
    return call("POST", "/api/auth/login", {"phoneNumber": phone, "password": password})[1]["token"]


def new_phone(first):
    return first + str(int(time.time() * 1000))[-9:]


def flat(number, floor, area, configuration=None, kind="Flat", price=None):
    return {"unitNumber": number, "unitType": kind, "configuration": configuration, "floorNumber": floor,
            "areaSqFt": area, "askingPrice": price}


# ---- the test ----------------------------------------------------------------------------

def main():
    code, health = call("GET", "/api/health")
    if code != 200:
        print(f"The API is not running at {API} (start it with: cd backend/PlotToProfit.API && dotnet run --launch-profile http)")
        return 1
    check("API is up", health["status"] == "ok")

    stamp = time.strftime("%H%M%S")
    made = {"projects": []}   # what this run created, for the clean-up at the end
    files_before = stored_files()
    try:
        run_flows(stamp, made)
        run_land(stamp, made)
        run_unit_cost(stamp, made)
        run_buildings(stamp, made)
        run_approvals_and_papers(stamp, made)
        run_roles(stamp, made)
        run_second_builder(stamp, made)
    except Exception as e:          # report and still clean up
        check("test ran to the end", False, repr(e))
    finally:
        clean_up(made)
    files_after = stored_files()
    if files_after is not None:     # the API makes the folder when it is first needed
        check("no uploaded file is left on the disk", files_after == (files_before or set()), files_after)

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
    B = made["B"] = expect("builder logs in", "POST", "/api/auth/login", 200,
                           {"phoneNumber": BUILDER_PHONE, "password": BUILDER_PASSWORD},
                           test=lambda d: d["role"] == "Builder" and d["token"])["token"]
    cash_before = expect("cash report before we start", "GET", "/api/reports/cash", 200, token=B)

    # ===== F1. Buying land and starting a project (builder) =====
    print("\n-- F1. Buying land and starting a project")
    land = {"landName": f"API Test Land {stamp}", "sellerName": "Test Seller", "sellerPhone": "98765 43210", "location": "Test",
            "surveyNumber": "12/3", "areaSqYd": 10000, "price": 27000000, "otherCharges": 3000000, "purchaseDate": day(-40)}
    L = made["land"] = expect("add 10,000 sq yd for ₹2,70,00,000 + ₹30,00,000 other charges", "POST", "/api/lands", 200, land, B)["id"]
    expect("land: total ₹3,00,00,000, nothing used, 6 papers to collect", "GET", f"/api/lands/{L}", 200, token=B,
           test=values(totalCost=30000000, usedSqYd=0, leftSqYd=10000, projectCount=0, papersTotal=6, papersVerified=0, surveyNumber="12/3"))

    made["project_body"] = {"projectName": f"API Test {stamp}", "projectType": "Row Houses", "location": "Test", "landId": L,
                            "landAreaUsedSqYd": 6000, "startDate": day(-20), "status": "Under Construction"}
    P = made["project"] = expect("add a project on 6,000 sq yd of it", "POST", "/api/projects", 200, made["project_body"], B)["id"]
    expect("project land cost = 3,00,00,000 x 6,000 / 10,000 = ₹1,80,00,000", "GET", f"/api/projects/{P}", 200, token=B,
           test=values(landCost=18000000, landAreaSqYd=10000, landAreaUsedSqYd=6000, landName=land["landName"], buildingCount=0,
                       unitCount=0, approvalsTotal=5, approvalsApproved=0))
    expect("land: 4,000 sq yd left", "GET", f"/api/lands/{L}", 200, token=B, test=values(usedSqYd=6000, leftSqYd=4000, projectCount=1))

    houses = [flat(f"RH-{i:02d}", None, 1000, "2BHK", "Row House", 1650000) for i in range(1, 21)]
    H = made["building"] = expect("add 20 row houses of 1,000 sq ft with their building", "POST", "/api/buildings", 200,
                                  {"projectId": P, "buildingName": "Row Houses", "buildingType": "Row Houses", "floorCount": 2,
                                   "floorsBuilt": 1, "status": "Under Construction", "units": houses}, B,
                                  test=message("Row Houses added with 20 units."))["id"]
    units = expect("project has 20 available units, with their asking price", "GET", f"/api/units?projectId={P}", 200, token=B,
                   test=lambda d: len(d) == 20 and all((u["status"], u["buildingId"], u["buildingName"], u["configuration"],
                                                        u["floorNumber"], u["askingPrice"]) ==
                                                       ("Available", H, "Row Houses", "2BHK", None, 1650000) for u in d))
    RH07 = made["unit"] = find(units, unitNumber="RH-07")["unitId"]
    expect("a unit number can't be used twice", "POST", "/api/units", 400, {"buildingId": H, **houses[6]}, B,
           test=message("This unit number already exists in the project."))

    expect("land levelling ₹9,00,000 (Land Charges, whole project)", "POST", "/api/expenses", 200,
           {"projectId": P, "expenseDate": day(-30), "category": "Land Charges", "description": "Levelling and boundary wall", "amount": 900000}, B)
    W = made["worker"] = expect("add a worker at ₹1,000 a day", "POST", "/api/workers", 200,
                                {"fullName": f"API Test Worker {stamp}", "skill": "Mason", "dailyWage": 1000}, B)["id"]

    # ===== The builder's staff =====
    made["sup_phone"], made["acc_phone"] = new_phone("7"), new_phone("8")
    supervisor = {"fullName": f"API Test Supervisor {stamp}", "phoneNumber": made["sup_phone"], "password": "Test@123", "role": "Supervisor"}
    expect("a supervisor needs a project", "POST", "/api/users", 400, supervisor, B, test=message("Choose the project this supervisor works on."))
    made["user"] = expect("add a supervisor for the project", "POST", "/api/users", 200, {**supervisor, "projectId": P}, B)["id"]
    accountant = {"fullName": f"API Test Accountant {stamp}", "phoneNumber": made["acc_phone"], "password": "Test@123", "role": "Accountant"}
    expect("nobody can be added as a builder", "POST", "/api/users", 400, {**accountant, "role": "Builder"}, B,
           test=message("Role must be Accountant or Supervisor."))
    made["accountant"] = expect("add an accountant (a project sent by mistake is ignored)", "POST", "/api/users", 200, {**accountant, "projectId": P}, B)["id"]
    S = made["S"] = expect("supervisor logs in to this project", "POST", "/api/auth/login", 200,
                           {"phoneNumber": made["sup_phone"], "password": "Test@123"},
                           test=lambda d: d["role"] == "Supervisor" and d["projectId"] == P)["token"]
    A = made["A"] = expect("accountant logs in, without a project", "POST", "/api/auth/login", 200,
                           {"phoneNumber": made["acc_phone"], "password": "Test@123"},
                           test=lambda d: d["role"] == "Accountant" and d["projectId"] is None)["token"]
    expect("the accountant's profile works", "GET", "/api/auth/me", 200, token=A, test=values(role="Accountant", projectId=None))
    expect("the builder sees both under Users", "GET", "/api/users", 200, token=B,
           test=lambda d: find(d, userId=made["user"])["projectId"] == P and find(d, userId=made["accountant"])["projectId"] is None
           and find(d, userId=made["accountant"])["role"] == "Accountant")

    # ===== F2. Daily work: the supervisor records what came, the accountant adds the money =====
    print("\n-- F2. Daily work on site (supervisor), and the bills (accountant)")
    materials = expect("supervisor sees the materials", "GET", "/api/materials", 200, token=S, test=lambda d: len(d) > 0)
    cement = made["cement"] = find(materials, materialName="Cement")["materialId"]
    tiles = find(materials, materialName="Tiles")["materialId"]

    came = {"projectId": P, "materialId": cement, "purchaseDate": day(), "quantity": 2000, "supplierName": "Test Supplier", "notes": "Challan 1"}
    PC = made["purchase"] = expect("supervisor records 2,000 bags of cement received", "POST", "/api/purchases", 200, came, S)["id"]
    expect("supervisor can't send a rate", "POST", "/api/purchases", 400, {**came, "rate": 400}, S,
           test=message("Leave the rate empty: the accountant or the builder fills it in."))
    expect("it waits for its rate", "GET", f"/api/purchases?projectId={P}&needsRate=true", 200, token=A,
           test=lambda d: [(x["purchaseId"], x["rate"], x["amount"]) for x in d] == [(PC, None, None)])
    expect("until then it counts as 0: spent = land + levelling", "GET", f"/api/reports/project-cost?projectId={P}", 200, token=B,
           test=lambda d: (d[0]["materialCost"], d[0]["totalCost"]) == (0, 18900000))
    expect("and the materials report counts the bags, not the money", "GET", f"/api/reports/materials?projectId={P}", 200, token=A,
           test=in_list(values(totalQuantity=2000, totalAmount=0, averageRate=None), materialId=cement))
    expect("accountant fills in ₹400 a bag", "PUT", f"/api/purchases/{PC}", 200, {**came, "rate": 400}, A)
    expect("amount = quantity x rate = ₹8,00,000", "GET", f"/api/purchases/{PC}", 200, token=A,
           test=values(amount=800000, unitId=None, buildingId=None, notes="Challan 1"))
    expect("nothing waits for a rate any more", "GET", f"/api/purchases?projectId={P}&needsRate=true", 200, token=A, test=lambda d: d == [])
    expect("the supervisor still sees no rate and no amount", "GET", f"/api/purchases/{PC}", 200, token=S,
           test=values(quantity=2000, rate=None, amount=None, supplierName="Test Supplier"))

    expect("accountant: tiles 100 boxes x ₹900 for RH-07", "POST", "/api/purchases", 200,
           {"projectId": P, "unitId": RH07, "materialId": tiles, "purchaseDate": day(), "quantity": 100, "rate": 900}, A)
    expect("accountant: electricity and water ₹2,99,000 for the whole project", "POST", "/api/expenses", 200,
           {"projectId": P, "expenseDate": day(), "category": "Electricity & Water", "description": "Connections", "amount": 299000}, A)
    finishing = {"projectId": P, "unitId": RH07, "expenseDate": day(), "category": "Finishing Work",
                 "description": "Extra finishing for RH-07", "amount": 6000, "paidTo": "Contractor"}
    E = made["expense"] = expect("accountant: finishing work for RH-07, with a typing mistake", "POST", "/api/expenses", 200, finishing, A)["id"]
    expect("accountant corrects it to ₹60,000", "PUT", f"/api/expenses/{E}", 200, {**finishing, "amount": 60000}, A)
    expect("a cost of a unit shows the unit's building", "GET", f"/api/expenses/{E}", 200, token=A,
           test=values(amount=60000, unitNumber="RH-07", buildingId=H, buildingName="Row Houses"))
    expect("the building filter includes its units' costs", "GET", f"/api/expenses?buildingId={H}", 200, token=A,
           test=lambda d: [x["expenseId"] for x in d] == [E])

    expect("attendance sheet lists the new worker, without wages", "GET", "/api/attendance/sheet", 200, token=S,
           test=in_list(values(status=None, dailyWage=None, wageEarned=None), workerId=W))
    marks = {"projectId": P, "attendanceDate": day(), "rows": [{"workerId": W, "status": "Present"}]}
    expect("supervisor marks the worker present today", "POST", "/api/attendance/sheet", 200, marks, S,
           test=lambda d: d["success"] == 1 and "id" in d)
    expect("saving the sheet again updates the same day", "POST", "/api/attendance/sheet", 200, marks, S)
    expect("one day saved, wage ₹1,000", "GET", f"/api/attendance?workerId={W}", 200, token=A,
           test=lambda d: [x["wageEarned"] for x in d] == [1000])
    made["attendance"] = call("GET", f"/api/attendance?workerId={W}", token=B)[1][0]["attendanceId"]

    # ===== F3. Paying workers (accountant) =====
    print("\n-- F3. Paying workers (accountant)")
    expect("accountant gives a ₹500 advance", "POST", "/api/worker-payments", 200,
           {"workerId": W, "paymentDate": day(), "paymentType": "Advance", "amount": 500}, A)
    expect("wages for the week: earned ₹1,000, paid ₹500, balance ₹500", "GET",
           f"/api/reports/worker-dues?from={day(-6)}&to={day()}&workerId={W}", 200, token=A,
           test=lambda d: (d[0]["earned"], d[0]["advances"], d[0]["balance"]) == (1000, 500, 500))
    expect("accountant pays the ₹500 balance", "POST", "/api/worker-payments", 200,
           {"workerId": W, "paymentDate": day(), "paymentType": "Wage", "amount": 500}, A)
    expect("balance becomes 0", "GET", f"/api/workers/{W}", 200, token=A, test=values(earned=1000, paid=1000, balance=0, dailyWage=1000))

    # ===== F4. Selling a unit (builder) =====
    print("\n-- F4. Selling a unit (builder), and the buyer's payment (accountant)")
    SALE = made["sale"] = expect("sell RH-07 for ₹16,00,000", "POST", "/api/sales", 200,
                                 {"unitId": RH07, "buyerName": "Test Buyer", "buyerPhone": "9000000007", "buyerAddress": "Test",
                                  "saleDate": day(), "salePrice": 1600000}, B)["id"]
    expect("RH-07 becomes Booked", "GET", f"/api/units/{RH07}", 200, token=B, test=values(status="Booked"))
    expect("a booked unit can't be sold again", "POST", "/api/sales", 400,
           {"unitId": RH07, "buyerName": "Other", "buyerPhone": "9000000008", "saleDate": day(), "salePrice": 1}, B,
           test=message("Only an available unit can be sold."))
    expect("accountant: buyer pays ₹8,00,000 by UPI", "POST", f"/api/sales/{SALE}/payments", 200,
           {"paymentDate": day(), "amount": 800000, "paymentMode": "UPI", "notes": "UTR 123"}, A)
    expect("a payment above what is owed is refused", "POST", f"/api/sales/{SALE}/payments", 400,
           {"paymentDate": day(), "amount": 800001, "paymentMode": "Cash"}, A, test=message("This is more than the buyer still owes."))
    expect("sale shows received ₹8,00,000, balance ₹8,00,000", "GET", f"/api/sales/{SALE}", 200, token=A,
           test=values(received=800000, balance=800000))
    expect("mark as sold", "PUT", f"/api/units/{RH07}/status", 200, {"status": "Sold"}, B)
    expect("RH-07 is Sold", "GET", f"/api/units/{RH07}", 200, token=B, test=values(status="Sold"))
    expect("buyer dues report shows ₹8,00,000 still owed", "GET", f"/api/reports/buyer-dues?projectId={P}&onlyDue=true",
           200, token=A, test=lambda d: len(d) == 1 and d[0]["balance"] == 800000)

    # ===== F5. The result: the version 1 cost test case =====
    # Common cost = 1,80,00,000 land + 9,00,000 levelling + 8,00,000 cement + 2,99,000 electricity
    #             + 1,000 wages = 2,00,00,000, shared by 20 equal units = 10,00,000 each.
    # RH-07 own = 90,000 tiles + 60,000 finishing = 1,50,000. Total 11,50,000; sold at 16,00,000.
    print("\n-- F5. Cost and profit (test case: RH-07 cost ₹11,50,000, profit ₹4,50,000)")
    expect("RH-07: own ₹1,50,000 + share ₹10,00,000 = ₹11,50,000, profit ₹4,50,000", "GET", f"/api/units/{RH07}", 200, token=B,
           test=values(ownCost=150000, buildingShare=0, commonShare=1000000, totalCost=1150000, salePrice=1600000, profit=450000))
    unit_cost = f"/api/reports/unit-cost?projectId={P}"
    expect("RH-07 groups: Land ₹9,45,000, Materials ₹1,30,000, Labour ₹50, Other ₹74,950", "GET", unit_cost, 200, token=B,
           test=in_list(values(landCost=945000, materialCost=130000, labourCost=50, otherCost=74950, totalCost=1150000, profit=450000),
                        unitNumber="RH-07"))
    expect("an unsold unit: cost ₹10,00,000, no profit yet", "GET", unit_cost, 200, token=B,
           test=in_list(values(totalCost=1000000, profit=None), unitNumber="RH-01"))
    expect("project cost: ₹2,01,50,000 total, ₹1,007.50 per sq ft, profit ₹4,50,000", "GET",
           f"/api/reports/project-cost?projectId={P}", 200, token=B,
           test=lambda d: values(landCost=18900000, materialCost=890000, labourCost=1000, otherCost=359000, totalCost=20150000,
                                 costPerSqFt=1007.5, salesValue=1600000, received=800000, buyerDues=800000, profit=450000)(d[0]))
    expect("dashboard card: spent ₹2,01,50,000, profit ₹4,50,000", "GET", "/api/reports/dashboard", 200, token=B,
           test=lambda d: values(spent=20150000, salesValue=1600000, received=800000, profit=450000, soldCount=1)(find(d["projects"], projectId=P)))
    expect("materials report: cement 2,000 bags ₹8,00,000, tiles 100 boxes ₹90,000", "GET",
           f"/api/reports/materials?projectId={P}", 200, token=A,
           test=lambda d: (find(d, materialId=cement)["totalQuantity"], find(d, materialId=cement)["totalAmount"],
                           find(d, materialId=tiles)["totalQuantity"], find(d, materialId=tiles)["totalAmount"])
                          == (2000, 800000, 100, 90000))

    # The demo projects from SampleData, when they are loaded.
    projects = call("GET", "/api/projects", token=B)[1]
    for name, number, wanted in [("Shivam Row Houses", "RH-07", dict(totalCost=1150000, profit=450000)),
                                 ("Shivam Heights", "A-302", dict(totalCost=652700))]:
        demo = next((x for x in projects if x["projectName"] == name), None)
        if demo:
            expect(f"demo project: {number} costs {wanted['totalCost']:,}", "GET", f"/api/reports/unit-cost?projectId={demo['projectId']}",
                   200, token=B, test=in_list(values(**wanted), unitNumber=number))
        else:
            print(f"SKIP  demo project {name} not loaded")

    # ===== F6. Funds and cash in hand =====
    # What this test added, worked out by hand:
    #   + own money in 2,00,00,000  - out 5,00,000  + loan 1,50,00,000  - repaid 10,00,000  - interest 2,00,000
    #   + buyer 8,00,000  - land 3,00,00,000  - purchases 8,90,000  - expenses 12,59,000  - worker 1,000  = 19,50,000
    print("\n-- F6. Funds and cash in hand")
    entries = [("Own Money In", 20000000, None), ("Own Money Out", 500000, None), ("Loan Received", 15000000, "Test Bank"),
               ("Loan Repaid", 100000, "Test Bank"), ("Loan Interest", 200000, "Test Bank")]
    made["funds"] = []
    for kind, amount, party in entries:
        made["funds"].append(expect(f"accountant enters: {kind} {amount:,}", "POST", "/api/funds", 200,
                                    {"entryDate": day(), "entryType": kind, "amount": amount, "partyName": party, "notes": f"API Test {stamp}"}, A)["id"])
    expect("accountant corrects the repayment to ₹10,00,000", "PUT", f"/api/funds/{made['funds'][3]}", 200,
           {"entryDate": day(), "entryType": "Loan Repaid", "amount": 1000000, "partyName": "Test Bank", "notes": f"API Test {stamp}"}, A)
    expect("one entry", "GET", f"/api/funds/{made['funds'][3]}", 200, token=A, test=values(entryType="Loan Repaid", amount=1000000, partyName="Test Bank"))
    expect("filter by type and dates", "GET", f"/api/funds?entryType=Loan%20Received&from={day()}&to={day()}", 200, token=B,
           test=lambda d: made["funds"][2] in [x["fundId"] for x in d] and all(x["entryType"] == "Loan Received" for x in d))
    expect("an unknown type is refused", "POST", "/api/funds", 400, {"entryDate": day(), "entryType": "Gift", "amount": 1}, A,
           test=message("Choose a type from the list."))
    expect("an amount of 0 is refused", "POST", "/api/funds", 400, {"entryDate": day(), "entryType": "Own Money In", "amount": 0}, A)
    added = dict(ownMoneyIn=20000000, ownMoneyOut=500000, loansReceived=15000000, loansRepaid=1000000, loanInterest=200000,
                 buyerReceipts=800000, landPaid=30000000, purchases=890000, expenses=1259000, workerPayments=1000,
                 cashInHand=1950000, loanBalance=14000000)
    difference = lambda d: {k: round(d[k] - cash_before[k], 2) for k in d}
    cash = expect("cash in hand grew by ₹19,50,000, and each line by what was entered", "GET", "/api/reports/cash", 200, token=A,
                  test=lambda d: difference(d) == added)
    check("cash in hand is the sum of its lines", cash["cashInHand"] == round(
        cash["ownMoneyIn"] - cash["ownMoneyOut"] + cash["loansReceived"] - cash["loansRepaid"] - cash["loanInterest"] + cash["buyerReceipts"]
        - cash["landPaid"] - cash["purchases"] - cash["expenses"] - cash["workerPayments"], 2), cash)
    expect("funds are not a unit cost: RH-07 still costs ₹11,50,000", "GET", f"/api/units/{RH07}", 200, token=B, test=values(totalCost=1150000))


def at_once(*requests):
    """Sends these (method, path, body, token) requests at the same moment. Returns the answers."""
    answers = [None] * len(requests)
    ready = threading.Barrier(len(requests))

    def one(i, request):
        ready.wait()
        answers[i] = call(*request)
    threads = [threading.Thread(target=one, args=(i, r)) for i, r in enumerate(requests)]
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    return answers


def run_land(stamp, made):
    print("\n-- Land: how much is used and left")
    B = made["B"]
    land = {"landName": f"API Test Small Land {stamp}", "areaSqYd": 1000, "price": 1000000, "otherCharges": 0}
    M = made["land2"] = expect("add a land with only a name, area and price", "POST", "/api/lands", 200, land, B)["id"]
    expect("a second land with this name is refused", "POST", "/api/lands", 400, land, B, test=message("A land with this name already exists."))
    expect("a land without an area is refused", "POST", "/api/lands", 400, {**land, "landName": "x", "areaSqYd": 0}, B,
           test=message("Enter the land area in square yards."))
    expect("a purchase date in the future is refused", "POST", "/api/lands", 400, {**land, "landName": "x", "purchaseDate": day(1)}, B,
           test=message("The date can't be in the future."))
    one = {"projectName": f"API Test Land A {stamp}", "projectType": "Residential Complex", "landId": M, "landAreaUsedSqYd": 600.5, "status": "Planning"}
    two = {**one, "projectName": f"API Test Land B {stamp}"}
    P1 = expect("use 600.50 of 1,000 sq yd", "POST", "/api/projects", 200, one, B)["id"]
    made["projects"].append(P1)
    only = message("Only 399.5 sq yd of this land is left.")
    expect("400 more is refused: 399.50 is left", "POST", "/api/projects", 400, {**two, "landAreaUsedSqYd": 400}, B, test=only)
    P2 = expect("the other 399.50 is fine", "POST", "/api/projects", 200, {**two, "landAreaUsedSqYd": 399.5}, B)["id"]
    made["projects"].append(P2)
    expect("nothing is left", "GET", f"/api/lands/{M}", 200, token=B, test=values(usedSqYd=1000, leftSqYd=0, projectCount=2))
    expect("a third project is refused", "POST", "/api/projects", 400, {**one, "projectName": "x", "landAreaUsedSqYd": 0.01}, B,
           test=message("All of this land is already used by other projects."))
    expect("a project's own part counts as free when it changes", "PUT", f"/api/projects/{P1}", 200, one, B)
    expect("but it can't grow into the other's part", "PUT", f"/api/projects/{P1}", 400, {**one, "landAreaUsedSqYd": 600.51}, B,
           test=message("Only 600.5 sq yd of this land is left."))
    expect("land cost follows the area: 10,00,000 x 399.5 / 1,000", "GET", f"/api/projects/{P2}", 200, token=B, test=values(landCost=399500))
    expect("the land can't become smaller than what is used", "PUT", f"/api/lands/{M}", 400, {**land, "areaSqYd": 999.99}, B,
           test=message("Projects already use 1,000 sq yd of this land, so its area can't be less than that."))
    expect("a bigger land is fine, and a project's land cost falls", "PUT", f"/api/lands/{M}", 200, {**land, "areaSqYd": 2000}, B)
    expect("10,00,000 x 399.5 / 2,000", "GET", f"/api/projects/{P2}", 200, token=B, test=values(landCost=199750))
    expect("a project can't move to a land without enough space", "PUT", f"/api/projects/{made['project']}", 400,
           {**made["project_body"], "landId": M}, B, test=message("Only 1,000 sq yd of this land is left."))
    expect("a project can move to a land with space", "PUT", f"/api/projects/{P2}", 200, {**two, "landId": made["land"], "landAreaUsedSqYd": 4000}, B)
    expect("and its old land is free again", "GET", f"/api/lands/{M}", 200, token=B, test=values(usedSqYd=600.5, leftSqYd=1399.5, projectCount=1))
    expect("a land with a project can't be deleted", "DELETE", f"/api/lands/{M}", 400, token=B,
           test=message("This land has projects on it, so it can't be deleted."))

    # 5 people save at the same moment, and there is room for only one of them. Three rounds.
    for _ in range(3):
        answers = at_once(*[("POST", "/api/projects", {**one, "projectName": f"API Test Race {i} {stamp}", "landAreaUsedSqYd": 1000}, B) for i in range(5)])
        ids = [d["id"] for code, d in answers if code == 200]
        made["projects"] += ids
        check("5 projects at once for the last piece: only one gets it", sorted(code for code, _ in answers) == [200, 400, 400, 400, 400], answers)
        expect("and the land is not used twice", "GET", f"/api/lands/{M}", 200, token=B, test=values(usedSqYd=1600.5, leftSqYd=399.5))
        for i in ids:
            call("DELETE", f"/api/projects/{i}", token=B)
    # The land is made smaller while a project takes the space: one of the two must lose.
    for i in range(3):
        call("PUT", f"/api/lands/{M}", {**land, "areaSqYd": 2000}, B)
        answers = at_once(("PUT", f"/api/lands/{M}", {**land, "areaSqYd": 700}, B),
                          ("POST", "/api/projects", {**one, "projectName": f"API Test Race S{i} {stamp}", "landAreaUsedSqYd": 1000}, B))
        if answers[1][0] == 200:
            made["projects"].append(answers[1][1]["id"])
        check("making the land smaller and using it at once: only one works", sorted(code for code, _ in answers) == [200, 400], answers)
        expect("the projects still fit on the land", "GET", f"/api/lands/{M}", 200, token=B, test=lambda d: d["leftSqYd"] >= 0)
        if answers[1][0] == 200:
            call("DELETE", f"/api/projects/{answers[1][1]['id']}", token=B)

    expect("delete a project: its approvals go with it", "DELETE", f"/api/projects/{P1}", 200, token=B)
    expect("they are gone", "GET", f"/api/approvals?projectId={P1}", 200, token=B, test=lambda d: d == [])
    expect("delete the other one", "DELETE", f"/api/projects/{P2}", 200, token=B)
    expect("delete the land: its papers go with it", "DELETE", f"/api/lands/{M}", 200, token=B)
    expect("the land is gone", "GET", f"/api/lands/{M}", 404, token=B)


def run_unit_cost(stamp, made):
    # DOCS/06 section 4. Project: land 60,00,000 x 1,000 / 2,000 = 30,00,000 + drawings 2,00,000 + wages 8,00,000
    #   = 40,00,000 over 10,000 sq ft = 400 a sq ft.
    # Block A: 6,000 sq ft, and a lift of 5,00,000 = 83.3333 a sq ft.
    # A-101: 1,000 sq ft, own tiles 50,000. 50,000 + 83,333.33 + 4,00,000 = 5,33,333.33.
    print("\n-- Unit cost: own + share of the building + share of the project (test case ₹5,33,333.33)")
    B = made["B"]
    M = made["land3"] = expect("land 2,000 sq yd, ₹60,00,000", "POST", "/api/lands", 200,
                               {"landName": f"API Test Cost Land {stamp}", "areaSqYd": 2000, "price": 5500000, "otherCharges": 500000}, B)["id"]
    P = expect("project on half of it", "POST", "/api/projects", 200,
               {"projectName": f"API Test Cost {stamp}", "projectType": "Residential Complex", "landId": M, "landAreaUsedSqYd": 1000,
                "status": "Under Construction"}, B)["id"]
    made["projects"].append(P)
    block = {"projectId": P, "buildingType": "Residential Block", "floorCount": 3}
    X = expect("Block A, 1,000 + 5,000 sq ft", "POST", "/api/buildings", 200,
               {**block, "buildingName": "Block A", "units": [flat("A-101", 1, 1000, "2BHK"), flat("A-102", 1, 5000, "Penthouse")]}, B)["id"]
    Y = expect("Block B, 4,000 sq ft", "POST", "/api/buildings", 200,
               {**block, "buildingName": "Block B", "units": [flat("B-101", 1, 4000, "4BHK")]}, B)["id"]
    units = call("GET", f"/api/units?projectId={P}", token=B)[1]
    a101, b101 = find(units, unitNumber="A-101")["unitId"], find(units, unitNumber="B-101")["unitId"]
    cost = {"projectId": P, "expenseDate": day(), "category": "Other"}
    expect("common expenses ₹2,00,000", "POST", "/api/expenses", 200, {**cost, "description": "Architect", "amount": 200000}, B)
    lift = expect("lift of Block A ₹5,00,000", "POST", "/api/expenses", 200, {**cost, "buildingId": X, "description": "Lift", "amount": 500000}, B)["id"]
    expect("own tiles of A-101 ₹50,000 (the building may be sent too)", "POST", "/api/purchases", 200,
           {"projectId": P, "buildingId": X, "unitId": a101, "materialId": made["cement"], "purchaseDate": day(), "quantity": 100, "rate": 500}, B)
    worker = made["worker2"] = expect("wages ₹8,00,000", "POST", "/api/workers", 200,
                                      {"fullName": f"API Test Wages {stamp}", "skill": "Mason", "dailyWage": 800000}, B)["id"]
    expect("one day present", "POST", "/api/attendance/sheet", 200,
           {"projectId": P, "attendanceDate": day(), "rows": [{"workerId": worker, "status": "Present"}]}, B)

    expect("A-101 = 50,000 + 83,333.33 + 4,00,000 = ₹5,33,333.33", "GET", f"/api/units/{a101}", 200, token=B,
           test=values(ownCost=50000, buildingShare=83333.33, commonShare=400000, totalCost=533333.33))
    expect("groups: Land 3,00,000, Materials 50,000, Labour 80,000, Other 1,03,333.33", "GET", f"/api/reports/unit-cost?projectId={P}", 200, token=B,
           test=in_list(values(landCost=300000, materialCost=50000, labourCost=80000, otherCost=103333.33, buildingShare=83333.33,
                               totalCost=533333.33, buildingName="Block A", costPerSqFt=533.33), unitNumber="A-101"))
    expect("Block B has nothing of the lift: 4,000 x 400 = ₹16,00,000", "GET", f"/api/units/{b101}", 200, token=B,
           test=values(ownCost=0, buildingShare=0, commonShare=1600000, totalCost=1600000))
    expect("the units together cost what was spent: ₹45,50,000", "GET", f"/api/units?projectId={P}", 200, token=B,
           test=lambda d: round(sum(u["totalCost"] for u in d), 2) == 4550000)
    expect("project cost ₹45,50,000 too", "GET", f"/api/reports/project-cost?projectId={P}", 200, token=B,
           test=lambda d: d[0]["totalCost"] == 4550000 and d[0]["landCost"] == 3000000)
    expect("the accountant sees the cost", "GET", f"/api/units/{a101}", 200, token=made["A"], test=values(totalCost=533333.33, buildingShare=83333.33, profit=None))

    expect("a cost can't be for a unit of another building", "POST", "/api/expenses", 400,
           {**cost, "buildingId": Y, "unitId": a101, "description": "x", "amount": 1}, B, test=message("That unit is not in this building."))
    expect("a cost can't be for a building of another project", "POST", "/api/expenses", 400,
           {**cost, "buildingId": made["building"], "description": "x", "amount": 1}, B, test=message("That building is not in this project."))
    expect("a purchase can't be for a unit of another project", "POST", "/api/purchases", 400,
           {"projectId": P, "unitId": made["unit"], "materialId": made["cement"], "purchaseDate": day(), "quantity": 1, "rate": 1}, B,
           test=message("That unit is not in this project."))
    expect("the lift shows its building", "GET", f"/api/expenses/{lift}", 200, token=B, test=values(buildingId=X, buildingName="Block A", unitId=None))
    expect("a building with costs can't be deleted", "DELETE", f"/api/buildings/{X}", 400, token=B,
           test=message("This building has costs, so it can't be deleted."))
    call("DELETE", f"/api/expenses/{lift}", token=B)
    expect("nor one with a unit that has costs", "DELETE", f"/api/buildings/{X}", 400, token=B,
           test=message("Unit A-101 has costs or a sale, so this building can't be deleted."))


def run_both_kinds(stamp, made):
    """Commercial + Residential: one building with shops, offices and flats"""
    B, BOTH = made["B"], "Commercial + Residential"
    body = {"projectName": f"API Test Both {stamp}", "projectType": BOTH, "landId": made["land"], "landAreaUsedSqYd": 100}
    expect("the message names the new project type", "POST", "/api/projects", 400, {**body, "projectType": "Residential"}, B,
           test=lambda d: "Commercial Building or Commercial + Residential" in d["message"])
    for old in ("Apartments", "Mixed"):
        expect(f"the old type name {old} is refused", "POST", "/api/projects", 400, {**body, "projectType": old}, B)
    P = expect("add a Commercial + Residential project", "POST", "/api/projects", 200, body, B)["id"]
    made["projects"].append(P)
    expect("it keeps the whole name", "GET", f"/api/projects/{P}", 200, token=B, test=values(projectType=BOTH, approvalsTotal=8))
    expect("its checklist has the Fire NOC, lift and environment approvals of a block", "GET", f"/api/approvals?projectId={P}", 200, token=B,
           test=lambda d: {"Fire NOC", "Lift licence", "Environment clearance"} <= {a["approvalName"] for a in d})

    block = {"projectId": P, "buildingName": "Block A", "buildingType": BOTH, "floorCount": 4, "floorsBuilt": 1, "status": "Under Construction"}
    layout = ([flat(f"A-00{i}", 0, 400, None, "Shop", 4000000) for i in (1, 2)] + [flat("A-101", 1, 1200, None, "Office", 7200000)]
              + [flat(f"A-{f}01", f, 1000, "2BHK", price=4500000) for f in (2, 3)])
    X = expect("one building with shops, an office and flats", "POST", "/api/buildings", 200, {**block, "units": layout}, B,
               test=message("Block A added with 5 units."))["id"]
    expect("it keeps its type and all 4,000 sq ft", "GET", f"/api/buildings/{X}", 200, token=B, test=values(buildingType=BOTH, unitCount=5, totalAreaSqFt=4000))
    expect("a shop needs a floor here too", "POST", "/api/units", 400, {"buildingId": X, **flat("A-003", None, 400, kind="Shop")}, B)
    # 100 sq yd of the land and 1,00,000 for the whole project: every sq ft carries the same, whatever it is used for
    expect("a cost of the whole project", "POST", "/api/expenses", 200,
           {"projectId": P, "category": "Other", "amount": 100000, "expenseDate": day(), "description": "API test"}, B)
    expect("shops, the office and flats share it by size", "GET", f"/api/reports/unit-cost?projectId={P}", 200, token=B,
           test=lambda d: {u["unitNumber"]: (u["unitType"], u["otherCost"]) for u in d}
                          == {"A-001": ("Shop", 10000), "A-002": ("Shop", 10000), "A-101": ("Office", 30000), "A-201": ("Flat", 25000), "A-301": ("Flat", 25000)})
    change = lambda name, kind, status: expect(name, "PUT", f"/api/buildings/{X}", status, {**block, "buildingType": kind}, B)
    change("it can become a Residential Block with its units in it", "Residential Block", 200)
    change("and go back", BOTH, 200)
    change("but not row houses", "Row Houses", 400)


def run_buildings(stamp, made):
    print("\n-- Buildings and their layout")
    B = made["B"]
    expect("quotations are gone", "GET", "/api/quotations", 404, token=B)
    expect("adding by number range is gone (use /units/many)", "POST", "/api/units/bulk", 405, {}, B)
    P = expect("add a Commercial Building project", "POST", "/api/projects", 200,
               {"projectName": f"API Test Blocks {stamp}", "projectType": "Commercial Building", "landId": made["land"], "landAreaUsedSqYd": 100}, B)["id"]
    made["projects"].append(P)
    count = lambda n: (lambda d: len(d) == n)
    units_url = f"/api/units?projectId={P}"
    run_both_kinds(stamp, made)

    # Every floor different: 2 shops on the ground, 2 x 3BHK on floors 1 and 2, one of each on 3, 4 x 1BHK on 4
    block = {"projectId": P, "buildingName": "Block A", "buildingType": "Residential Block", "floorCount": 5, "floorsBuilt": 2, "status": "Under Construction"}
    layout = ([flat(f"A-00{i}", 0, 400, "Corner shop" if i == 1 else None, "Shop", 4000000) for i in (1, 2)]
              + [flat(f"A-{f}0{i}", f, 1400, "3BHK", price=7000000) for f in (1, 2) for i in (1, 2)]
              + [flat("A-301", 3, 1000, "2BHK", price=5000000), flat("A-302", 3, 1400, "3BHK")]
              + [flat(f"A-40{i}", 4, 600, "1BHK", price=3000000) for i in (1, 2, 3, 4)])
    new = lambda **change: {**block, "units": layout, **change}
    save = lambda name, body, status, test=None: expect(name, "POST", "/api/buildings", status, body, B, test)
    save("a floor above the building is refused", new(units=layout + [flat("A-501", 5, 600)]), 400,
         message("Unit A-501: Block A has floors 0 to 4. The building was not saved."))
    save("a flat without a floor is refused", new(units=[flat("A-101", None, 600)]), 400)
    save("the same number twice is refused", new(units=layout + [flat("a-101", 1, 600)]), 400,
         lambda d: "is in the list twice. The building was not saved." in d["message"])
    save("a flat without an area is refused", new(units=[flat("A-101", 1, 0)]), 400, message("Enter the unit's area in sq ft."))
    save("a unit type that doesn't exist is refused", new(units=[flat("A-101", 1, 600, kind="Godown")]), 400,
         message("Unit type must be Row House, Flat, Shop or Office."))
    save("more floors built than there are is refused", new(floorsBuilt=6), 400, message("Floors built can't be more than the number of floors."))
    save("more than 500 units is refused", new(units=[flat(f"Z-{i}", 1, 600) for i in range(501)]), 400, message("You can add up to 500 units at a time."))
    expect("none of that saved anything", "GET", f"/api/buildings?projectId={P}", 200, token=B, test=count(0))
    X = save("Block A with 12 units, a different mix on every floor", new(), 200, message("Block A added with 12 units."))["id"]
    units = expect("every unit has its own floor, kind, size and price", "GET", f"/api/units?buildingId={X}", 200, token=B,
                   test=lambda d: sorted((u["unitNumber"], u["unitType"], u["configuration"] or "", u["floorNumber"], u["areaSqFt"], u["askingPrice"] or 0) for u in d)
                                  == sorted((u["unitNumber"], u["unitType"], u["configuration"] or "", u["floorNumber"], u["areaSqFt"], u["askingPrice"] or 0) for u in layout))
    expect("the building counts them: 11,200 sq ft", "GET", f"/api/buildings/{X}", 200, token=B,
           test=values(unitCount=12, availableCount=12, bookedCount=0, soldCount=0, totalAreaSqFt=11200, floorCount=5, floorsBuilt=2,
                       buildingType="Residential Block", status="Under Construction", projectId=P))
    save("a second Block A is refused", new(units=[]), 400, message("A building with this name already exists in the project."))
    save("a number used in another building: nothing is saved", new(buildingName="Block Z", units=[flat("Z-101", 1, 600), flat("A-101", 1, 600)]), 400,
         message("Unit A-101 already exists in this project. The building was not saved."))
    expect("so there is no Block Z", "GET", f"/api/buildings?projectId={P}", 200, token=B, test=count(1))

    change = lambda name, body, status, test=None: expect(name, "PUT", f"/api/buildings/{X}", status, body, B, test)
    change("floors with units on them can't be taken away", {**block, "floorCount": 4}, 400,
           message("There are units on floor 4, so this building needs at least 5 floors, counting the ground floor."))
    change("a block with flats can't become row houses", {**block, "buildingType": "Row Houses"}, 400)
    change("a building can't move to another project", {**block, "projectId": made["project"]}, 400, message("A building can't be moved to another project."))
    change("one more floor is built", {**block, "floorCount": 6, "floorsBuilt": 3}, 200)
    expect("3 of 6 floors built", "GET", f"/api/buildings/{X}", 200, token=B, test=values(floorCount=6, floorsBuilt=3, unitCount=12))

    a_house = {"buildingId": made["building"], **flat("RH-21", 1, 900, kind="Row House")}
    expect("a row house has no floor", "POST", "/api/units", 400, a_house, B,
           test=lambda d: "Row houses have no floor number. Leave the floor empty." in d["message"])
    top = expect("add an office on the new top floor", "POST", "/api/units", 200, {"buildingId": X, **flat("A-501", 5, 800, kind="Office")}, B)["id"]
    expect("a floor that doesn't exist is refused for one unit too", "PUT", f"/api/units/{top}", 400,
           {"buildingId": X, **flat("A-501", 6, 800, kind="Office")}, B, test=lambda d: "Block A has floors 0 to 5." in d["message"])
    expect("change one unit", "PUT", f"/api/units/{top}", 200, {"buildingId": X, **flat("A-502", 5, 850, "Corner", "Office", 9000000)}, B)
    expect("it is changed", "GET", f"/api/units/{top}", 200, token=B,
           test=values(unitNumber="A-502", areaSqFt=850, configuration="Corner", askingPrice=9000000, projectId=P))
    expect("a unit without costs can be deleted", "DELETE", f"/api/units/{top}", 200, token=B)

    # A big project: Blocks B to E, 15 floors x 2 flats
    for name in "BCDE":
        flats = [flat(f"{name}-{f}{n:02d}", f, 1050 if n == 1 else 1350, "2BHK" if n == 1 else "3BHK") for f in range(1, 16) for n in (1, 2)]
        body = {**block, "buildingName": f"Block {name}", "floorCount": 16, "floorsBuilt": 0, "status": "Planned"}
        if name != "E":
            save(f"Block {name} with 30 flats in one go", {**body, "units": flats}, 200, message(f"Block {name} added with 30 units."))
        else:
            E = save("Block E without units yet", body, 200)["id"]
            expect("add its 30 flats afterwards", "POST", "/api/units/many", 200, {"buildingId": E, "units": flats}, B, test=message("30 units added."))
    many = lambda name, body, test=None: expect(name, "POST", "/api/units/many", 400, body, B, test)
    many("a number already in the project: none are added", {"buildingId": E, "units": [flat("E-001", 0, 900), flat("A-101", 1, 900)]},
         message("Unit A-101 already exists in this project. No units were added."))
    many("the same number twice in the list: none are added", {"buildingId": E, "units": [flat("E-001", 0, 900)] * 2},
         message("Unit E-001 is in the list twice. No units were added."))
    many("more than 500 at a time is refused", {"buildingId": E, "units": [flat(f"Z-{i}", 1, 900) for i in range(501)]})
    units = expect("132 units in 5 buildings", "GET", units_url, 200, token=B, test=count(132))

    block_b = [u["unitId"] for u in units if u["buildingName"] == "Block B"]
    edit = lambda name, body, status, test=None: expect(name, "PUT", "/api/units/many", status, body, B, test)
    edit("change the price of Block B's 30 flats at once", {"projectId": P, "unitIds": block_b, "askingPrice": 6500000}, 200, message("30 units updated."))
    expect("only the price changed, and only in Block B", "GET", units_url, 200, token=B,
           test=lambda d: all((u["askingPrice"] == 6500000) == (u["buildingName"] == "Block B") for u in d)
           and values(floorNumber=7, areaSqFt=1350, configuration="3BHK")(find(d, unitNumber="B-702")))
    edit("nothing filled in is refused", {"projectId": P, "unitIds": block_b}, 400,
         message("Fill in what to change: the type, configuration, floor, area or asking price."))
    edit("a floor the building doesn't have is refused", {"projectId": P, "unitIds": block_b[:2], "floorNumber": 16}, 400,
         lambda d: "Block B has floors 0 to 15." in d["message"])
    edit("a unit of another project is refused, and nothing changes", {"projectId": P, "unitIds": [block_b[0], made["unit"]], "areaSqFt": 5}, 400,
         message("Unit not found."))
    expect("they are as they were", "GET", units_url, 200, token=B, test=lambda d: find(d, unitId=block_b[0])["areaSqFt"] == 1050)

    expect("a project with units can't be deleted", "DELETE", f"/api/projects/{P}", 400, token=B,
           test=message("This project has units, costs or users, so it can't be deleted."))
    expect("deleting a building deletes its units", "DELETE", f"/api/buildings/{X}", 200, token=B)
    expect("120 are left", "GET", units_url, 200, token=B, test=count(120))


def run_approvals_and_papers(stamp, made):
    print("\n-- Government approvals")
    A, B, L, P = made["A"], made["B"], made["land"], made["project"]
    names = lambda wanted: (lambda d: sorted(x["approvalName"] for x in d) == sorted(wanted) and all(x["status"] == "Not Applied" for x in d))
    expect("a new land needs the NA permission", "GET", f"/api/approvals?landId={L}", 200, token=A, test=names(["NA permission"]))
    rows = expect("row houses need 5 approvals", "GET", f"/api/approvals?projectId={P}", 200, token=A, test=names(PROJECT_APPROVALS))
    expect("a commercial building needs 8", "GET", f"/api/approvals?projectId={made['projects'][-1]}", 200, token=A, test=names(BLOCK_APPROVALS))
    rera = {"approvalName": "RERA registration", "authority": "GujRERA", "status": "Applied", "appliedDate": day(-10), "notes": "Sent online"}
    R = made["approval"] = find(rows, approvalName="RERA registration")["approvalId"]
    expect("accountant: applied for RERA", "PUT", f"/api/approvals/{R}", 200, rera, A)
    expect("filter by status", "GET", f"/api/approvals?projectId={P}&status=Applied", 200, token=A, test=lambda d: [x["approvalId"] for x in d] == [R])
    expect("approved before it was applied for is refused", "PUT", f"/api/approvals/{R}", 400, {**rera, "status": "Approved", "approvedDate": day(-11)}, A,
           test=message("The approved date can't be before the applied date."))
    expect("a status that doesn't exist is refused", "PUT", f"/api/approvals/{R}", 400, {**rera, "status": "Maybe"}, A)
    expect("approved, with its number and last date", "PUT", f"/api/approvals/{R}", 200,
           {**rera, "status": "Approved", "approvedDate": day(), "approvalNumber": "PR/GJ/1", "validTill": day(900), "landId": L}, A)
    expect("it is saved, and stays with its project", "GET", f"/api/approvals/{R}", 200, token=A,
           test=values(status="Approved", approvalNumber="PR/GJ/1", validTill=day(900), appliedDate=day(-10), projectId=P,
                       projectName=f"API Test {stamp}", landId=None, documentCount=0))
    expect("the project shows 1 of 5 approved", "GET", f"/api/projects/{P}", 200, token=B, test=values(approvalsTotal=5, approvalsApproved=1))
    expect("an approval is for a land or a project, not both", "POST", "/api/approvals", 400, {"landId": L, "projectId": P, "approvalName": "x"}, A)
    expect("and for one of them", "POST", "/api/approvals", 400, {"approvalName": "x"}, A)
    extra = expect("accountant adds another approval", "POST", "/api/approvals", 200, {"projectId": P, "approvalName": "Tree cutting permission"}, A)["id"]
    expect("only the builder deletes it", "DELETE", f"/api/approvals/{extra}", 403, token=A)

    print("\n-- Papers and their files")
    papers = expect("a new land has 6 papers to collect", "GET", f"/api/documents?landId={L}", 200, token=A,
                    test=lambda d: sorted(x["title"] for x in d) == sorted(LAND_PAPERS) and not any(x["isVerified"] or x["fileName"] for x in d))
    deed = made["document"] = find(papers, title="Sale deed")["documentId"]
    files = stored_files()

    def file(name, document, file_name, content, status, test=None, token=A):
        code, data = upload(document, file_name, content, token)
        return judge(name, code, data, status, test)

    def download(document, token):
        return send("GET", f"/api/documents/{document}/file", token=token)

    expect("a paper without a file has nothing to download", "GET", f"/api/documents/{deed}/file", 404, token=A, test=message("This paper has no file yet."))
    kinds = message("Only PDF, JPG, PNG and WebP files can be added.")
    file("a web page called deed.pdf is refused", deed, "deed.pdf", b"<html><script>alert(1)</script></html>", 400, kinds)
    file("a program called deed.pdf is refused", deed, "deed.pdf", b"MZ" + bytes(200), 400, kinds)
    file("an SVG picture is refused (it can hold a script)", deed, "a.png", b"<svg xmlns='http://www.w3.org/2000/svg' onload='alert(1)'/>", 400, kinds)
    file("a WAV sound is not a WebP picture", deed, "a.webp", b"RIFF\x24\x00\x00\x00WAVEfmt ", 400, kinds)
    file("an empty file is refused", deed, "deed.pdf", b"", 400)
    file("5 MB and 1 byte is refused, with a clear message", deed, "deed.pdf", PDF + bytes(5 * 1024 * 1024 + 1 - len(PDF)), 400, message(TOO_LARGE))
    file("6 MB too", deed, "deed.pdf", PDF + bytes(6 * 1024 * 1024), 400, message(TOO_LARGE))
    check("none of them reached the disk", stored_files() == files, stored_files())
    file("a real PDF is saved", deed, "../../secrets/Sale deed.pdf", PDF, 200, message("File saved."))
    expect("its name is kept, without any folder", "GET", f"/api/documents?landId={L}", 200, token=A,
           test=in_list(lambda d: d["fileName"] == "Sale deed.pdf" and d["contentType"] == "application/pdf" and d["fileSize"] == len(PDF)
                        and "storedName" not in d, documentId=deed))
    code, content, headers = download(deed, B)
    check("the same bytes come back", code == 200 and content == PDF, f"HTTP {code}, {len(content)} bytes")
    check("as a PDF, and the browser must not guess", headers["Content-Type"] == "application/pdf" and headers["X-Content-Type-Options"] == "nosniff"
          and "Sale deed.pdf" in headers["Content-Disposition"], dict(headers))
    if files is not None:
        first = stored_files() - files
        check("on the disk it has a random name", len(first) == 1 and re.fullmatch(r"[0-9a-f]{32}\.pdf", *first), first)
    png = b"\x89PNG\r\n\x1a\n" + bytes(50)
    file("a picture replaces it", deed, "photo.html", png, 200, token=B)
    check("the new file comes back", download(deed, A)[1] == png)
    expect("a file name gets the ending of what it really is", "GET", f"/api/documents?landId={L}", 200, token=A,
           test=in_list(values(fileName="photo.html.png", contentType="image/png"), documentId=deed))
    if files is not None:
        check("the old file is off the disk", len(stored_files() - files) == 1 and not first & stored_files(), stored_files() - files)
    for name, content in [("a.jpg", b"\xff\xd8\xff\xe0" + bytes(20)), ("a.webp", b"RIFF\x24\x00\x00\x00WEBPVP8 ")]:
        file(f"a {name[2:].upper()} is fine too", deed, name, content, 200)
    file("exactly 5 MB is fine", deed, "deed.pdf", PDF + bytes(5 * 1024 * 1024 - len(PDF)), 200)

    expect("tick the paper as checked", "PUT", f"/api/documents/{deed}", 200, {"title": "Sale deed", "isVerified": True}, A)
    expect("the land shows 1 of 6 checked", "GET", f"/api/lands/{L}", 200, token=A, test=values(papersTotal=6, papersVerified=1))
    expect("a paper belongs to one thing", "POST", "/api/documents", 400, {"landId": L, "projectId": P, "title": "x"}, A)
    expect("a list needs to know of what", "GET", "/api/documents", 400, token=B)

    drawing = made["drawing"] = expect("add a drawing to the project", "POST", "/api/documents", 200, {"projectId": P, "title": "Floor plan"}, A)["id"]
    file("and its file", drawing, "plan.png", png, 200)
    certificate = expect("add the certificate to the RERA approval", "POST", "/api/documents", 200, {"approvalId": R, "title": "Certificate"}, A)["id"]
    file("and its file too", certificate, "rera.pdf", PDF, 200)
    expect("the approval has 1 paper", "GET", f"/api/approvals/{R}", 200, token=A, test=values(documentCount=1))
    made["certificate"] = certificate

    S = made["S"]
    expect("the supervisor sees the drawings of the project", "GET", f"/api/documents?projectId={P}", 200, token=S,
           test=lambda d: [x["documentId"] for x in d] == [drawing])
    check("and can open them", download(drawing, S)[1] == png)
    expect("but not the land papers", "GET", f"/api/documents?landId={L}", 403, token=S)
    expect("nor the approval's papers", "GET", f"/api/documents?approvalId={R}", 403, token=S)
    check("not even by number", download(deed, S)[0] == 403 and download(certificate, S)[0] == 403)
    check("and nobody without a login", download(drawing, None)[0] == 401)
    file("the supervisor can't add a file", drawing, "plan.pdf", PDF, 403, token=S)
    expect("only the builder deletes a paper", "DELETE", f"/api/documents/{drawing}", 403, token=A)

    # Deleting something deletes its files: a paper, an approval, a project, a land
    if files is not None:
        extra_paper = call("POST", "/api/documents", {"approvalId": extra, "title": "x"}, B)[1]["id"]
        file("a file on the extra approval", extra_paper, "x.pdf", PDF, 200)
        before = len(stored_files())
        expect("delete the extra approval", "DELETE", f"/api/approvals/{extra}", 200, token=B)
        check("its file is gone", len(stored_files()) == before - 1, (before, len(stored_files())))
        loose = call("POST", "/api/documents", {"landId": L, "title": "Extra"}, B)[1]["id"]
        file("a file on an extra paper", loose, "x.pdf", PDF, 200)
        expect("delete the paper", "DELETE", f"/api/documents/{loose}", 200, token=B)
        check("its file is gone as well", len(stored_files()) == before - 1)


def run_roles(stamp, made):
    A, B, S, P, L = made["A"], made["B"], made["S"], made["project"], made["land"]
    W, SALE, RH07 = made["worker"], made["sale"], made["unit"]
    print("\n-- What a supervisor can't do or see")
    cement = made["cement"]
    other = made["projects"][-1]   # another project of the same builder
    for path in ["lands", f"lands/{L}", "approvals", f"approvals/{made['approval']}", "expenses", f"expenses/{made['expense']}", "funds",
                 "worker-payments", "sales", f"sales/{SALE}", f"sales/{SALE}/payments", "users", "reports/dashboard", "reports/cash",
                 "reports/project-cost", f"reports/unit-cost?projectId={P}", "reports/materials", "reports/worker-dues", "reports/buyer-dues"]:
        expect(f"a supervisor can't see {path.split('?')[0]}", "GET", "/api/" + path, 403, token=S)
    a_purchase = {"projectId": P, "materialId": cement, "purchaseDate": day(), "quantity": 1}
    an_expense = {"projectId": P, "expenseDate": day(), "category": "Other", "description": "x", "amount": 1}
    a_fund = {"entryDate": day(), "entryType": "Own Money In", "amount": 1}
    advance = {"workerId": W, "paymentDate": day(), "paymentType": "Advance", "amount": 1}
    sheet = lambda project, date: {"projectId": project, "attendanceDate": date, "rows": [{"workerId": W, "status": "Present"}]}
    an_approval = {"projectId": P, "approvalName": "x"}
    payment = {"paymentDate": day(), "amount": 1, "paymentMode": "Cash"}
    builder_only = [("POST", "lands"), ("PUT", f"lands/{L}"), ("DELETE", f"lands/{L}"), ("POST", "projects"), ("PUT", f"projects/{P}"),
                    ("DELETE", f"projects/{P}"), ("POST", "buildings"), ("PUT", f"buildings/{made['building']}"),
                    ("DELETE", f"buildings/{made['building']}"), ("POST", "units"), ("PUT", f"units/{RH07}"), ("DELETE", f"units/{RH07}"),
                    ("POST", "units/many"), ("PUT", "units/many"), ("PUT", f"units/{RH07}/status"), ("DELETE", f"approvals/{made['approval']}"),
                    ("DELETE", f"documents/{made['drawing']}"), ("DELETE", f"purchases/{made['purchase']}"), ("DELETE", f"expenses/{made['expense']}"),
                    ("POST", "materials"), ("PUT", f"materials/{cement}"), ("DELETE", f"materials/{cement}"), ("POST", "workers"),
                    ("PUT", f"workers/{W}"), ("DELETE", f"workers/{W}"), ("DELETE", f"attendance/{made['attendance']}"),
                    ("DELETE", "worker-payments/1"), ("POST", "sales"), ("PUT", f"sales/{SALE}"), ("DELETE", f"sales/{SALE}"),
                    ("DELETE", "sale-payments/1"), ("DELETE", f"funds/{made['funds'][0]}"), ("POST", "users"), ("PUT", f"users/{made['user']}"),
                    ("DELETE", f"users/{made['user']}"), ("PUT", f"users/{made['user']}/password")]
    office_only = [("POST", "approvals", an_approval), ("PUT", f"approvals/{made['approval']}", an_approval), ("POST", "documents", {"projectId": P, "title": "x"}),
                   ("PUT", f"documents/{made['drawing']}", {"title": "x"}), ("PUT", f"purchases/{made['purchase']}", a_purchase), ("POST", "expenses", an_expense),
                   ("PUT", f"expenses/{made['expense']}", an_expense), ("POST", "worker-payments", advance), ("POST", f"sales/{SALE}/payments", payment),
                   ("POST", "funds", a_fund), ("PUT", f"funds/{made['funds'][0]}", a_fund)]
    refused = [(m, p, call(m, "/api/" + p, {}, S)[0]) for m, p in builder_only] + [(m, p, call(m, "/api/" + p, body, S)[0]) for m, p, body in office_only]
    check(f"{len(refused)} writes are refused to a supervisor", all(code == 403 for _, _, code in refused), [x for x in refused if x[2] != 403])
    expect("a supervisor can't record material for another project", "POST", "/api/purchases", 403, {**a_purchase, "projectId": other}, S)
    expect("a supervisor can't mark attendance at another project", "POST", "/api/attendance/sheet", 403, sheet(other, day()), S)
    expect("a supervisor can mark today only", "POST", "/api/attendance/sheet", 400, sheet(P, day(-1)), S)
    for path in ["units", "buildings", "purchases", "documents", "attendance"]:
        expect(f"a supervisor can't list another project's {path}", "GET", f"/api/{path}?projectId={other}", 403, token=S)
    other_building = call("GET", f"/api/buildings?projectId={other}", token=B)[1][0]["buildingId"]
    other_unit = call("GET", f"/api/units?projectId={other}", token=B)[1][0]["unitId"]
    for path in [f"projects/{other}", f"buildings/{other_building}", f"units/{other_unit}"]:
        expect(f"nor open another project's {path.split('/')[0][:-1]}", "GET", "/api/" + path, 403, token=S)
    expect("asking by building doesn't get round it", "GET", f"/api/units?buildingId={other_building}", 200, token=S, test=lambda d: d == [])

    empty = lambda *fields: (lambda d: len(d) > 0 and all(x[k] is None for x in d for k in fields))
    both = lambda one, two: (lambda d: one(d) and two(d))
    money = ("askingPrice", "landCost", "materialCost", "labourCost", "otherCost", "ownCost", "buildingShare", "commonShare", "totalCost",
             "saleId", "buyerName", "saleDate", "salePrice", "received", "profit")
    expect("a supervisor sees only their own project, without the land cost", "GET", "/api/projects", 200, token=S,
           test=both(empty("landCost"), lambda d: [x["projectId"] for x in d] == [P]))
    expect("...units without any price, cost, buyer or profit", "GET", "/api/units", 200, token=S, test=both(empty(*money), lambda d: len(d) == 20))
    expect("...one unit the same", "GET", f"/api/units/{RH07}", 200, token=S, test=lambda d: empty(*money)([d]) and d["status"] == "Sold")
    expect("...buildings of the project", "GET", "/api/buildings", 200, token=S, test=lambda d: [x["buildingId"] for x in d] == [made["building"]])
    expect("...purchases without rate and amount", "GET", "/api/purchases", 200, token=S, test=empty("rate", "amount"))
    expect("...and can't find out which have a rate", "GET", "/api/purchases?needsRate=true", 200, token=S, test=lambda d: d == [])
    expect("...workers without wage or balance", "GET", "/api/workers", 200, token=S, test=empty("dailyWage", "earned", "paid", "balance"))
    expect("...attendance without wages", "GET", "/api/attendance", 200, token=S, test=empty("dailyWage", "wageEarned"))

    print("\n-- What an accountant can't do or see")
    refused = [(m, p, call(m, "/api/" + p, {}, A)[0]) for m, p in builder_only]
    check(f"{len(refused)} writes are refused to an accountant", all(code == 403 for _, _, code in refused), [x for x in refused if x[2] != 403])
    expect("an accountant can't mark attendance", "POST", "/api/attendance/sheet", 403, sheet(P, day()), A)
    for path in ["users", "reports/dashboard", "reports/project-cost", f"reports/unit-cost?projectId={P}"]:
        expect(f"an accountant can't see {path.split('?')[0]}", "GET", "/api/" + path, 403, token=A)
    expect("an accountant sees all projects of the builder, with the land cost", "GET", "/api/projects", 200, token=A,
           test=lambda d: {P, other} <= {x["projectId"] for x in d} and find(d, projectId=P)["landCost"] == 18000000)
    expect("...the cost and the sale of a unit, but never the profit", "GET", f"/api/units?projectId={P}", 200, token=A,
           test=both(empty("profit"), in_list(values(totalCost=1150000, salePrice=1600000, received=800000), unitNumber="RH-07")))
    expect("...one unit the same", "GET", f"/api/units/{RH07}", 200, token=A, test=values(totalCost=1150000, profit=None))
    expect("...and no profit in the sales", "GET", "/api/sales", 200, token=A, test=lambda d: len(d) > 0 and not any("profit" in x for x in d))

    print("\n-- Dates, logins and bad requests")
    future = message("The date can't be in the future.")
    for path, body in [("purchases", {**a_purchase, "purchaseDate": day(1)}), ("expenses", {**an_expense, "expenseDate": day(1)}),
                       ("attendance/sheet", sheet(P, day(1))), ("worker-payments", {**advance, "paymentDate": day(1)}),
                       (f"sales/{SALE}/payments", {**payment, "paymentDate": day(1)}), ("funds", {**a_fund, "entryDate": day(1)}),
                       ("approvals", {**an_approval, "appliedDate": day(1)})]:
        expect(f"a future date is refused: {path.split('/')[0]}", "POST", "/api/" + path, 400, body, B, test=future)

    expect("no token is refused", "GET", "/api/projects", 401)
    expect("a forged token is refused", "GET", "/api/projects", 401,
           token="eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIiwicm9sZSI6IkJ1aWxkZXIifQ.forged")
    code, _ = call("POST", "/api/auth/login", raw=b"{not json")
    check("broken JSON gets 400, not a server error", code == 400, f"HTTP {code}")
    code, _ = call("GET", "/swagger/v1/swagger.json")
    check("Swagger needs a password", code == 401, f"HTTP {code}")
    code, sw = call("GET", "/swagger/v1/swagger.json", basic=f"{SWAGGER_USER}:{SWAGGER_PASSWORD}")
    check("Swagger lists the endpoints", code == 200 and len(sw.get("paths", {})) >= 45,
          f"HTTP {code}, {len(sw.get('paths', {})) if isinstance(sw, dict) else 0} paths")

    for who, user, token, phone in [("supervisor", made["user"], S, made["sup_phone"]), ("accountant", made["accountant"], A, made["acc_phone"])]:
        body = {"fullName": f"API Test {who} {stamp}", "phoneNumber": phone, "role": who.capitalize(), "projectId": P if who == "supervisor" else None}
        expect(f"builder deactivates the {who}", "PUT", f"/api/users/{user}", 200, {**body, "isActive": False}, B)
        expect(f"the {who}'s token stops working at once", "GET", "/api/projects", 401, token=token)
        expect(f"the {who} can't log in", "POST", "/api/auth/login", 401, {"phoneNumber": phone, "password": "Test@123"})
    # A new role counts from the next request, not from the next login
    body["isActive"] = True
    expect("the accountant is active again", "PUT", f"/api/users/{made['accountant']}", 200, body, B)
    token = login(made["acc_phone"], "Test@123")
    expect("and sees the lands", "GET", "/api/lands", 200, token=token)
    expect("the builder makes them a supervisor", "PUT", f"/api/users/{made['accountant']}", 200, {**body, "role": "Supervisor", "projectId": P}, B)
    code = call("GET", "/api/lands", token=token)[0]
    check("their old token no longer opens the lands", code in (401, 403), f"HTTP {code}")
    expect("and back", "PUT", f"/api/users/{made['accountant']}", 200, body, B)


def clean_up(made):
    """Deletes what this run created, newest first; this also tests the delete rules."""
    B = made.get("B")
    if not B:
        return
    print("\n-- Clean up (and the delete rules)")
    get = lambda path: call("GET", path, token=B)[1] or []
    delete = lambda path: call("DELETE", path, token=B)[0] == 200

    def empty_project(P):
        """Its sales, costs and attendance; the project itself is deleted afterwards."""
        rows = [f"/api/purchases/{x['purchaseId']}" for x in get(f"/api/purchases?projectId={P}")]
        rows += [f"/api/expenses/{x['expenseId']}" for x in get(f"/api/expenses?projectId={P}")]
        rows += [f"/api/attendance/{x['attendanceId']}" for x in get(f"/api/attendance?projectId={P}")]
        return [r for r in rows if not delete(r)]

    if "sale" in made:
        expect("a sale with payments can't be deleted", "DELETE", f"/api/sales/{made['sale']}", 400, token=B)
        for pay in get(f"/api/sales/{made['sale']}/payments"):
            expect("delete the sale payment", "DELETE", f"/api/sale-payments/{pay['salePaymentId']}", 200, token=B)
        expect("delete the sale", "DELETE", f"/api/sales/{made['sale']}", 200, token=B)

    if "worker" in made:
        W = made["worker"]
        expect("a worker with attendance can't be deleted", "DELETE", f"/api/workers/{W}", 400, token=B,
               test=lambda d: "Mark them inactive instead" in d["message"])
        for pay in get(f"/api/worker-payments?workerId={W}"):
            expect(f"delete the {pay['paymentType'].lower()} payment", "DELETE", f"/api/worker-payments/{pay['paymentId']}", 200, token=B)

    projects = [P for P in made["projects"] if call("GET", f"/api/projects/{P}", token=B)[0] == 200]
    if "project" in made:
        projects.append(made["project"])
    for P in projects:
        left = empty_project(P)
        check("delete the project's costs and attendance", not left, left)
    for key, what in [("worker", "worker"), ("worker2", "second worker")]:
        if key in made:
            expect(f"delete the {what}", "DELETE", f"/api/workers/{made[key]}", 200, token=B)
    if "user" in made:
        expect("a project with a supervisor can't be deleted", "DELETE", f"/api/projects/{made['project']}", 400, token=B)
        expect("delete the supervisor", "DELETE", f"/api/users/{made['user']}", 200, token=B)
    if "accountant" in made:
        expect("delete the accountant", "DELETE", f"/api/users/{made['accountant']}", 200, token=B)
    for P in projects:
        left = [b for b in get(f"/api/buildings?projectId={P}") if not delete(f"/api/buildings/{b['buildingId']}")]
        check("delete its buildings and their units", not left, left)
        expect("delete the project, with its approvals, papers and files", "DELETE", f"/api/projects/{P}", 200, token=B)
        expect("the project is gone", "GET", f"/api/projects/{P}", 404, token=B)
    for fund in made.get("funds", []):
        expect("delete the funds entry", "DELETE", f"/api/funds/{fund}", 200, token=B)
    for land in [made[k] for k in ("land", "land2", "land3") if k in made]:
        if call("GET", f"/api/lands/{land}", token=B)[0] == 200:
            expect("delete the land, with its papers and files", "DELETE", f"/api/lands/{land}", 200, token=B)


# ---- sign-up, and keeping builders apart ---------------------------------------------------

# Forgot password and changing an email, with the new builder's login (password Second@123 before and after).
def run_email_codes(phone, email, C):
    print("\n-- Forgot password")
    answer = lambda password: call("POST", "/api/auth/login", {"phoneNumber": phone, "password": password})[0]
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
    A = login(BUILDER_PHONE, BUILDER_PASSWORD)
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
    check("the password is still the same", answer("Second@123") == 200 and answer("Hacked@123") == 401)


def run_second_builder(stamp, made):
    print("\n-- Sign up")
    A = made["B"]
    phone = new_phone("6")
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
    P, W, SALE = made["project"], made["worker"], made["sale"]
    get = lambda path, token=A: call("GET", path, token=token)[1]
    unit = get(f"/api/units?projectId={P}")[0]["unitId"]
    free = find(get(f"/api/units?projectId={P}"), status="Available")["unitId"]
    purchase = get(f"/api/purchases?projectId={P}")[0]["purchaseId"]
    expense = get(f"/api/expenses?projectId={P}")[0]["expenseId"]
    attendance = get(f"/api/attendance?workerId={W}")[0]["attendanceId"]
    paid = get(f"/api/worker-payments?workerId={W}")[0]["paymentId"]
    received = get(f"/api/sales/{SALE}/payments")[0]["salePaymentId"]
    material = get("/api/materials")[0]["materialId"]
    L, H, R, PAPER, FUND = made["land"], made["building"], made["approval"], made["document"], made["funds"][0]

    lists = ["/api/lands", "/api/projects", "/api/buildings", "/api/units", "/api/approvals", "/api/funds", "/api/purchases", "/api/expenses", "/api/workers", "/api/attendance",
             "/api/worker-payments", "/api/sales", "/api/reports/project-cost", "/api/reports/materials",
             "/api/reports/worker-dues", "/api/reports/buyer-dues"]
    for path in lists:
        expect(f"{path} is empty for the new builder", "GET", path, 200, token=C, test=lambda d: d == [])
    expect("their dashboard is empty", "GET", "/api/reports/dashboard", 200, token=C, test=lambda d: d == {"projects": [], "workerDues": 0})
    expect("their cash report is all 0", "GET", "/api/reports/cash", 200, token=C, test=lambda d: len(d) == 12 and set(d.values()) == {0})
    for path in [f"/api/buildings?projectId={P}", f"/api/units?buildingId={H}", f"/api/approvals?projectId={P}", f"/api/approvals?landId={L}",
                 f"/api/documents?landId={L}", f"/api/documents?projectId={P}", f"/api/documents?approvalId={R}",
                 f"/api/purchases?buildingId={H}", f"/api/expenses?buildingId={H}",
                 f"/api/units?projectId={P}", f"/api/purchases?projectId={P}", f"/api/expenses?projectId={P}", f"/api/sales?projectId={P}",
                 f"/api/attendance?projectId={P}", f"/api/attendance?workerId={W}", f"/api/attendance/sheet?projectId={P}",
                 f"/api/worker-payments?workerId={W}", f"/api/sales/{SALE}/payments", f"/api/users?projectId={P}",
                 f"/api/reports/project-cost?projectId={P}",
                 f"/api/reports/unit-cost?projectId={P}", f"/api/reports/materials?projectId={P}",
                 f"/api/reports/buyer-dues?projectId={P}", f"/api/reports/worker-dues?workerId={W}"]:
        expect(f"asking by id gives nothing: {path.split('?')[0]}?{path.split('?')[1].split('=')[0]}" if "?" in path else f"asking by id gives nothing: {path}", "GET", path, 200, token=C, test=lambda d: d == [])
    for path in [f"lands/{L}", f"buildings/{H}", f"approvals/{R}", f"documents/{PAPER}/file", f"documents/{made['drawing']}/file", f"funds/{FUND}",
                 f"projects/{P}", f"units/{unit}", f"materials/{material}", f"purchases/{purchase}", f"expenses/{expense}",
                 f"workers/{W}", f"sales/{SALE}", f"users/{made['user']}"]:
        expect(f"another builder's record is not found: {path.split('/')[0]}", "GET", "/api/" + path, 404, token=C)

    # Every write the API has, with a body that would be fine for the owner
    print("\n-- ...or change it")
    snapshot = lambda: [get(path) for path in lists + ["/api/materials", "/api/users", "/api/reports/dashboard",
                                                       f"/api/sales/{SALE}/payments", f"/api/reports/unit-cost?projectId={P}",
                                                       "/api/reports/cash", f"/api/documents?landId={L}", f"/api/documents?projectId={P}",
                                                       f"/api/documents?approvalId={R}"]]
    before, files_before = snapshot(), stored_files()
    a_land = {"landName": f"Taken {stamp}", "areaSqYd": 100000, "price": 1, "otherCharges": 0}
    project = {"projectName": f"Taken {stamp}", "projectType": "Commercial Building", "landId": L, "landAreaUsedSqYd": 1, "status": "Planning"}
    a_building = {"projectId": P, "buildingName": "X", "buildingType": "Commercial Block", "floorCount": 1, "units": [flat("X-1", 0, 10)]}
    a_unit = {"buildingId": H, **flat("X-1", None, 10, kind="Shop")}
    an_approval = {"approvalName": "x", "status": "Approved"}
    a_fund = {"entryDate": day(), "entryType": "Own Money In", "amount": 1}
    a_purchase = {"projectId": P, "materialId": material, "purchaseDate": day(), "quantity": 1, "rate": 1}
    an_expense = {"projectId": P, "expenseDate": day(), "category": "Other", "description": "x", "amount": 1}
    a_worker = {"fullName": "x", "skill": "Mason", "dailyWage": 1}
    a_payment = {"workerId": W, "paymentDate": day(), "paymentType": "Wage", "amount": 1}
    a_sale = {"unitId": free, "buyerName": "x", "buyerPhone": "9876543210", "saleDate": day(), "salePrice": 100000000}
    a_user = {"fullName": "x", "phoneNumber": "5" + phone[1:], "password": "Third@123", "projectId": P}
    for method, path, body in [
        ("PUT", f"lands/{L}", a_land), ("DELETE", f"lands/{L}", None),
        ("POST", "projects", project), ("PUT", f"projects/{P}", project), ("DELETE", f"projects/{P}", None),
        ("POST", "buildings", a_building), ("PUT", f"buildings/{H}", a_building), ("DELETE", f"buildings/{H}", None),
        ("POST", "approvals", {**an_approval, "projectId": P}), ("POST", "approvals", {**an_approval, "landId": L}),
        ("PUT", f"approvals/{R}", an_approval), ("DELETE", f"approvals/{R}", None),
        ("POST", "documents", {"landId": L, "title": "x"}), ("POST", "documents", {"projectId": P, "title": "x"}),
        ("POST", "documents", {"approvalId": R, "title": "x"}), ("PUT", f"documents/{PAPER}", {"title": "x"}), ("DELETE", f"documents/{PAPER}", None),
        ("PUT", f"funds/{FUND}", a_fund), ("DELETE", f"funds/{FUND}", None),
        ("POST", "units", a_unit), ("PUT", f"units/{unit}", a_unit), ("DELETE", f"units/{free}", None),
        ("PUT", f"units/{unit}/status", {"status": "Sold"}),
        ("POST", "units/many", {"buildingId": H, "units": [flat("X-1", None, 10, kind="Shop")]}),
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
        ("POST", "users", a_user), ("PUT", f"users/{made['user']}", a_user), ("DELETE", f"users/{made['user']}", None),
        ("PUT", f"users/{made['user']}/password", {"newPassword": "Hacked@123"}),
        ("PUT", f"users/{find(get('/api/users'), role='Builder')['userId']}/password", {"newPassword": "Hacked@123"}),
    ]:
        # "not found" (or "your own"), so it is refused for whose it is and not for a wrong field
        expect(f"{method} {path.split('/')[0]}{'/' + path.split('/')[2] if path.count('/') == 2 else ''} of another builder is refused",
               method, "/api/" + path, 400, body, C, test=lambda d: "not found" in d["message"] or "your own" in d["message"])
    code, data = upload(PAPER, "x.pdf", PDF, C)
    judge("a file for another builder's paper is refused", code, data, 400, message("Paper not found."))
    check("and it did not reach the disk", stored_files() == files_before)

    # Mixing: the second builder's own records can't point at the first builder's
    land = expect("the same land name is fine for another builder", "POST", "/api/lands", 200,
                  {**a_land, "landName": f"API Test Land {stamp}"}, C)["id"]
    own_project = {**project, "projectName": f"API Test {stamp}", "landId": land}
    own = expect("the same project name is fine for another builder", "POST", "/api/projects", 200, own_project, C)["id"]
    expect("a project can't be put on another builder's land", "PUT", f"/api/projects/{own}", 400, {**own_project, "landId": L}, C,
           test=message("Land not found."))
    block = expect("they add a building with one shop", "POST", "/api/buildings", 200, {**a_building, "projectId": own}, C)["id"]
    shop = get(f"/api/units?buildingId={block}", C)[0]["unitId"]
    expect("a unit can't move to another builder's building", "PUT", f"/api/units/{shop}", 400, a_unit, C, test=message("Building not found."))
    expect("many units can't include another builder's", "PUT", "/api/units/many", 400, {"projectId": own, "unitIds": [shop, unit], "areaSqFt": 10}, C,
           test=message("Unit not found."))
    mine = get("/api/materials", C)[0]["materialId"]
    expect("a purchase can't use another builder's material", "POST", "/api/purchases", 400, {**a_purchase, "projectId": own}, C,
           test=message("Material not found."))
    bought = expect("a purchase with their own is saved", "POST", "/api/purchases", 200, {**a_purchase, "projectId": own, "materialId": mine}, C)["id"]
    expect("it can't be moved to another builder's project", "PUT", f"/api/purchases/{bought}", 400, {**a_purchase, "materialId": mine}, C,
           test=message("Project not found."))
    expect("another builder's worker can't be marked at their project", "POST", "/api/attendance/sheet", 400,
           {"projectId": own, "attendanceDate": day(), "rows": [{"workerId": W, "status": "Present"}]}, C,
           test=lambda d: "Worker not found." in d["message"])
    for tag, error in [({"buildingId": H}, "That building is not in this project."), ({"unitId": unit}, "That unit is not in this project.")]:
        expect(f"a cost can't be tagged to another builder's {list(tag)[0][:-2]}", "POST", "/api/expenses", 400,
               {**an_expense, "projectId": own, **tag}, C, test=message(error))
    books = expect("they add their own accountant", "POST", "/api/users", 200,
                   {"fullName": "x", "phoneNumber": "4" + phone[1:], "password": "Third@123", "role": "Accountant"}, C)["id"]
    K = login("4" + phone[1:], "Third@123")
    expect("their accountant sees their land only", "GET", "/api/lands", 200, token=K, test=lambda d: [x["landId"] for x in d] == [land])
    expect("their accountant can't open another builder's sale", "GET", f"/api/sales/{SALE}", 404, token=K)
    expect("their accountant can't change another builder's purchase", "PUT", f"/api/purchases/{purchase}", 400, a_purchase, K,
           test=message("Purchase not found."))
    expect("their accountant can't open another builder's paper", "GET", f"/api/documents/{PAPER}/file", 404, token=K)
    sup = expect("they add their own supervisor", "POST", "/api/users", 200, {**a_user, "projectId": own}, C)["id"]
    expect("who can't be moved to another builder's project", "PUT", f"/api/users/{sup}", 400, a_user, C,
           test=message("Choose one of your own projects."))
    S = login(a_user["phoneNumber"], "Third@123")
    expect("their supervisor sees their materials only", "GET", "/api/materials", 200, token=S,
           test=lambda d: len(d) == 9 and all(m["materialId"] != material for m in d))
    expect("their supervisor sees no other builder's workers", "GET", "/api/workers", 200, token=S, test=lambda d: d == [])
    expect("their supervisor can't mark another builder's worker", "POST", "/api/attendance/sheet", 400,
           {"projectId": own, "attendanceDate": day(), "rows": [{"workerId": W, "status": "Present"}]}, S,
           test=lambda d: "Worker not found." in d["message"])

    after = snapshot()
    check("the first builder's data is exactly as it was", before == after,
          "changed: " + ", ".join(str(i) for i, (x, y) in enumerate(zip(before, after)) if x != y))
    for path in [f"users/{sup}", f"users/{books}", f"purchases/{bought}", f"buildings/{block}", f"projects/{own}", f"lands/{land}"]:
        expect(f"the second builder deletes their own {path.split('/')[0][:-1]}", "DELETE", "/api/" + path, 200, token=C)



if __name__ == "__main__":
    sys.exit(main())
