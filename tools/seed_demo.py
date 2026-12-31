"""
Fills ONE builder's empty account with demo data: lands, projects, buildings, approvals, papers, costs, workers,
sales, payments and funds, going back about 20 months from today.

Everything goes through the real API with real logins (builder, accountant, supervisor), so every business rule is
checked and nothing is written to the database directly. All names, phone numbers, suppliers and approval numbers
are invented. Phone numbers start with 55500: no Indian mobile number does, so nobody can be called by accident.

Settings come from environment variables only; there is no password in this file and none is printed:
  API_URL                                              e.g. http://localhost:5041
  SEED_BUILDER_PHONE,    SEED_BUILDER_PASSWORD         a builder who exists, with an empty account
  SEED_ACCOUNTANT_PHONE, SEED_ACCOUNTANT_PASSWORD      created by this script
  SEED_SUPERVISOR_PHONE, SEED_SUPERVISOR_PASSWORD      created by this script

  python3 tools/seed_demo.py

It stops at the first answer it doesn't expect. To start again, empty the account with tools/clear_builder.sql.
Python 3.8 or newer, standard library only. See tools/README.md.

How it works: first the whole story is planned in memory (the plan_... functions), always from the same random seed,
so the data is the same on every run and only the dates move with today. Then it is sent (the send_... functions).
"""
import http.client
import json
import math
import os
import random
import re
import sys
import threading
import time
import urllib.parse
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone

# The API works in India time, so "today" must be India's today too.
TODAY = datetime.now(timezone(timedelta(hours=5, minutes=30))).date()
R = random.Random(2026)
LAKH, CRORE = 100_000, 10_000_000


class Stop(Exception):
    """Something was not as expected. The message is shown and the script ends."""


def ago(days):
    return TODAY - timedelta(days=days)


def nearest(value, step):
    """Rounds to a step, and never to 0: nearest(1234, 500) = 1000."""
    return max(step, int(round(value / step)) * step)


def rupees(amount):
    """1234567 -> 12,34,567"""
    digits, sign = str(int(round(abs(amount)))), "-" if amount < 0 else ""
    head, tail = digits[:-3], digits[-3:]
    return sign + (re.sub(r"(?<=\d)(?=(\d\d)+$)", ",", head) + "," if head else "") + tail


# ======================================================================================
# The story: lands, projects and their buildings
# ======================================================================================

# Name, place, survey number, sq yd, price a sq yd, bought days ago, seller, NA permission, papers with a file, papers checked
LANDS = [
    dict(name="Kalawad Road land", location="Near the ring road, Kalawad Road, Rajkot", survey="118/2", area=5400, rate=22000, bought=600,
         seller="Vallabhbhai Sorathiya", files=6, checked=6, na=("Approved", 598, 590),
         notes="Bought for two projects: row houses in front, flats behind."),
    dict(name="Bhayli Road land", location="Bhayli Road, Vadodara", survey="342/1", area=3300, rate=30000, bought=595,
         seller="Ramanbhai Parmar", files=6, checked=6, na=("Approved", 594, 588),
         notes="The road side is for shops and offices, the back for villas. A strip along the canal stays open."),
    dict(name="Shela land", location="Shela, Ahmedabad", survey="76/3", area=3000, rate=62000, bought=345,
         seller="Kanubhai Vaghela and family", files=5, checked=4, na=("Approved", 343, 334),
         notes="Two thirds is used now. The rest is kept for a second phase."),
    dict(name="Pal Gam land", location="Pal Gam, Surat", survey="205", area=1700, rate=48000, bought=170,
         seller="Hasmukhbhai Gajera", files=3, checked=2, na=("Approved", 168, 150), notes="Corner plot, roads on two sides."),
    dict(name="Gondal Road land", location="Gondal Road, Rajkot", survey="59/1", area=3600, rate=13000, bought=58,
         seller="Jivrajbhai Dobariya", files=1, checked=0, na=("Applied", 20, None),
         notes="Nothing planned yet. Wait for the NA permission before the drawings."),
]
LAND_CHARGES = 0.069   # stamp duty 4.9 %, registration 1 %, brokerage 1 %


def floors(prefix, mix):
    """Units of a block. mix: {floor or (first, last): [(how many, kind, configuration, sq ft, asking price a sq ft)]}.
    Numbers are made the way the layout builder does it: floor 2, place 3 -> A-203. Higher floors ask a little more."""
    units = []
    for where, rows in mix.items():
        first, last = where if isinstance(where, tuple) else (where, where)
        for floor in range(first, last + 1):
            place = 0
            for count, kind, configuration, area, rate in rows:
                for _ in range(count):
                    place += 1
                    units.append(dict(number=f"{prefix}{floor}{place:02d}", kind=kind, configuration=configuration, floor=floor,
                                      area=area, asking=nearest(area * rate * (1 + 0.006 * floor), 10_000)))
    return units


def houses(first, last, area, rate, configuration, corner_area, corner_configuration):
    """A line of row houses. The first and the last house are on a corner, and bigger."""
    units = []
    for n in range(first, last + 1):
        corner = n in (first, last)
        size = corner_area if corner else area
        units.append(dict(number=f"RH-{n:02d}", kind="Row House", configuration=corner_configuration if corner else configuration, floor=None,
                          area=size, asking=nearest(size * rate * (1.03 if corner else 1), 10_000)))
    return units


# started / days: when the work began, and how long it is planned to take. Everything that happens on site is placed on
# this line (0 = the start, 1 = the end), and only what lies before today is entered: that is what keeps floors built,
# deliveries, bills and instalments in step with each other. lag: how much later a building starts than the first one.
# more: tall and commercial buildings need more material and labour for each sq ft.
PROJECTS = [
    dict(name="Tulsi Row Houses", kind="Row Houses", land="Kalawad Road land", used=2900, location="Kalawad Road, Rajkot", city="Rajkot",
         status="Completed", started=530, days=430, more=1.1, rera=522, plan=546, bu=78,
         sold=20, booked=3, last_sale=42, keep=["RH-24"], buildings=[
             dict(name="Row A", kind="Row Houses", floors=2, lag=0, units=houses(1, 12, 1650, 4620, "3BHK", 2150, "4BHK")),
             dict(name="Row B", kind="Row Houses", floors=2, lag=0.08, units=houses(13, 24, 1650, 4620, "3BHK", 2150, "4BHK"))]),
    dict(name="Vrundavan Heights", kind="Residential Complex", land="Kalawad Road land", used=2500, location="Off Kalawad Road, Rajkot", city="Rajkot",
         status="Under Construction", started=398, days=480, more=1.12, rera=386, plan=412,
         sold=6, booked=21, last_sale=8, keep=["B-701", "B-702"], buildings=[
             dict(name="Block A", kind="Residential Block", floors=8, lag=0, units=floors("A-", {(1, 7): [(4, "Flat", "2BHK", 1180, 4050)]})),
             dict(name="Block B", kind="Residential Block", floors=8, lag=0.3, units=floors("B-", {(1, 7): [(2, "Flat", "3BHK", 1720, 4150)]}))]),
    dict(name="Aangan Residency", kind="Commercial + Residential", land="Shela land", used=2000, location="Shela, Ahmedabad", city="Ahmedabad",
         status="Under Construction", started=290, days=640, more=1.4, rera=272, plan=300,
         sold=3, booked=17, last_sale=5, keep=["A-901"], buildings=[
             dict(name="Block A", kind="Commercial + Residential", floors=10, lag=0, units=floors("A-", {
                 0: [(1, "Shop", "Corner shop", 620, 8600), (5, "Shop", None, 420, 8200)],
                 (1, 4): [(2, "Flat", "2BHK", 1260, 4950), (2, "Flat", "3BHK", 1780, 4950)],
                 (5, 7): [(3, "Flat", "3BHK", 1850, 5000)],
                 8: [(1, "Flat", "4BHK", 2650, 5100), (1, "Flat", "3BHK", 1850, 5000)],
                 9: [(1, "Flat", "Penthouse", 4200, 5500)]})),
             dict(name="Block B", kind="Commercial + Residential", floors=8, lag=0.2, units=floors("B-", {
                 0: [(4, "Shop", None, 480, 8000)],
                 (1, 2): [(4, "Flat", "1BHK", 740, 4850)],
                 (3, 5): [(3, "Flat", "2BHK", 1240, 4950)],
                 6: [(2, "Flat", "3BHK", 1800, 5000)],
                 7: [(1, "Flat", "Penthouse", 3600, 5400)]}))]),
    dict(name="Madhav Business Square", kind="Commercial Building", land="Bhayli Road land", used=1100, location="Bhayli Road, Vadodara", city="Vadodara",
         status="Completed", started=515, days=460, more=1.6, rera=506, plan=530, bu=36,
         sold=20, booked=5, last_sale=18, keep=["A-502", "A-403"], buildings=[
             dict(name="Block A", kind="Commercial Block", floors=6, lag=0, units=floors("A-", {
                 0: [(1, "Shop", "Showroom", 1500, 7200), (6, "Shop", None, 480, 7700)],
                 1: [(8, "Shop", None, 430, 5600)],
                 (2, 4): [(5, "Office", None, 760, 4750)],
                 5: [(2, "Office", "Open office", 1900, 4600)]}))]),
    dict(name="Kesar Villas", kind="Row Houses", land="Bhayli Road land", used=1900, location="Behind Madhav Business Square, Bhayli Road, Vadodara",
         city="Vadodara", status="Under Construction", started=110, days=420, more=1.35, rera=95, plan=122,
         sold=0, booked=4, last_sale=6, keep=[], buildings=[
             dict(name="Row A", kind="Row Houses", floors=3, lag=0, units=houses(1, 8, 2250, 4750, "4BHK", 2600, "4BHK")),
             dict(name="Row B", kind="Row Houses", floors=3, lag=0.12, units=houses(9, 16, 2250, 4750, "4BHK", 2600, "4BHK"))]),
    dict(name="Sagar Pearl", kind="Residential Complex", land="Pal Gam land", used=1700, location="Pal Gam, Surat", city="Surat",
         status="Planning", started=-45, days=720, more=1.2, rera=None, plan=None,
         sold=0, booked=0, last_sale=0, keep=[], buildings=[
             dict(name="Block A", kind="Residential Block", floors=9, lag=0, units=floors("A-", {(1, 8): [(3, "Flat", "3BHK", 1650, 4900)]})),
             dict(name="Block B", kind="Residential Block", floors=9, lag=0.1, units=floors("B-", {(1, 8): [(2, "Flat", "4BHK", 2450, 5100)]}))]),
]
SUPERVISED = "Aangan Residency"   # the supervisor's project

# Status, authority, applied and approved days ago, number, valid for days from today, notes.
# Authorities are the kind of office that gives it; the numbers all start with DEMO so nobody takes them for real ones.
NOT_NEEDED = ("Not Applied", None, None, None, None, None, "Not needed: the built-up area is below 20,000 sq m.")
TOWN, FIRE, LIGHT, LIFT = "Municipal Corporation, town planning", "Municipal Corporation, fire department", "State electricity company", "Lift inspector's office"
APPROVALS = {
    "Tulsi Row Houses": {
        "Development permission (plan approval)": ("Approved", TOWN, 588, 546, "DEMO/DP/1184", 500, None),
        "RERA registration": ("Approved", "GujRERA", 544, 522, "DEMO/RERA/0101", 190, None),
        "Electricity connection": ("Approved", LIGHT, 140, 112, "DEMO/EL/2207", None, "24 meters and one for the street lights."),
        "Water and drainage connection": ("Approved", "Municipal Corporation, water works", 135, 104, "DEMO/WD/0415", None, None),
        "BU permission": ("Approved", TOWN, 98, 78, "DEMO/BU/0093", None, "For all 24 houses.")},
    "Vrundavan Heights": {
        "Development permission (plan approval)": ("Approved", TOWN, 455, 412, "DEMO/DP/1297", 660, None),
        "RERA registration": ("Approved", "GujRERA", 410, 386, "DEMO/RERA/0118", 420, None),
        "Environment clearance": NOT_NEEDED,
        "Fire NOC": ("Approved", FIRE, 440, 415, "DEMO/FIRE/0077", 18, "Provisional. Renew it before it runs out."),
        "Lift licence": ("Applied", LIFT, 12, None, None, None, "Block A only. Inspection is on the way."),
        "Electricity connection": ("Applied", LIGHT, 25, None, None, None, "Transformer place is shown on the site plan."),
        "Water and drainage connection": ("Approved", "Municipal Corporation, water works", 60, 21, "DEMO/WD/0533", None, None)},
    "Aangan Residency": {
        "Development permission (plan approval)": ("Approved", TOWN, 338, 300, "DEMO/DP/1410", 760, None),
        "RERA registration": ("Approved", "GujRERA", 298, 272, "DEMO/RERA/0142", 600, None),
        "Environment clearance": NOT_NEEDED,
        "Fire NOC": ("Approved", FIRE, 330, 302, "DEMO/FIRE/0091", 75, "Provisional, for both blocks."),
        "Water and drainage connection": ("Applied", "Municipal Corporation, water works", 30, None, None, None, None)},
    "Madhav Business Square": {
        "Development permission (plan approval)": ("Approved", TOWN, 582, 530, "DEMO/DP/1203", 540, None),
        "RERA registration": ("Approved", "GujRERA", 528, 506, "DEMO/RERA/0107", 240, None),
        "Environment clearance": NOT_NEEDED,
        "Fire NOC": ("Approved", FIRE, 75, 58, "DEMO/FIRE/0132", 300, "Final NOC."),
        "Lift licence": ("Approved", LIFT, 70, 52, "DEMO/LIFT/0064", 24, "Both lifts. The yearly inspection is due."),
        "Electricity connection": ("Approved", LIGHT, 120, 88, "DEMO/EL/2251", None, None),
        "Water and drainage connection": ("Approved", "Municipal Corporation, water works", 118, 90, "DEMO/WD/0498", None, None),
        "BU permission": ("Approved", TOWN, 52, 36, "DEMO/BU/0104", None, None)},
    "Kesar Villas": {
        "Development permission (plan approval)": ("Approved", TOWN, 160, 122, "DEMO/DP/1522", 970, None),
        "RERA registration": ("Approved", "GujRERA", 120, 95, "DEMO/RERA/0173", 640, None),
        "Electricity connection": ("Applied", LIGHT, 20, None, None, None, None)},
    "Sagar Pearl": {
        "Development permission (plan approval)": ("Applied", TOWN, 48, None, None, None, "Drawings given in. The office asked for the road width letter."),
        "RERA registration": ("Not Applied", "GujRERA", None, None, None, None, "Apply once the plan is approved. No bookings before that."),
        "Environment clearance": NOT_NEEDED,
        "Fire NOC": ("Rejected", FIRE, 62, None, None, None, "The second staircase of Block B is too narrow. Change the drawing and apply again.")},
}
# Added to the usual list by the accountant
EXTRA_APPROVALS = [("Aangan Residency", "Airport height clearance", ("Approved", "Airports authority", 336, 310, "DEMO/AAI/0029", 1400, "Allowed up to 45 m."))]

# Papers of a project: title, has a file, checked
PROJECT_PAPERS = {
    "Tulsi Row Houses": [("Site plan", 1, 1), ("House plan, 3BHK", 1, 1), ("House plan, 4BHK corner", 1, 1), ("As-built drawing", 1, 0)],
    "Vrundavan Heights": [("Site plan", 1, 1), ("Block A floor plans", 1, 1), ("Block B floor plans", 1, 1), ("Structure drawings", 1, 0), ("Lift drawing", 0, 0)],
    "Aangan Residency": [("Site plan", 1, 1), ("Block A floor plans", 1, 1), ("Block B floor plans", 1, 0), ("Structure drawings", 1, 1), ("Soil test report", 1, 1), ("Plumbing drawings", 0, 0)],
    "Madhav Business Square": [("Site plan", 1, 1), ("Shop and office plans", 1, 1), ("Fire safety drawing", 1, 1)],
    "Kesar Villas": [("Site plan", 1, 1), ("Villa plan, 4BHK", 1, 0), ("Structure drawings", 0, 0)],
    "Sagar Pearl": [("Draft floor plans", 1, 0), ("Soil test report", 1, 1), ("Elevation, three choices", 0, 0)],
}

# Material, how it is counted, quantity for each built sq ft, rate, from, to (on the line 0 to 1), deliveries,
# round to, bought for each building separately, suppliers
MATERIALS = [
    ("Cement", "Bag", 0.42, 385, 0.03, 0.88, 12, 10, False, ("Bharatbhai Cement Depot", "Navinbhai Building Material")),
    ("Steel", "Kg", 3.9, 61, 0.02, 0.60, 7, 50, True, ("Jayeshbhai Steel Yard", "Prakashbhai Steel Yard")),
    ("Sand", "Brass", 0.018, 5600, 0.03, 0.85, 9, 1, False, ("Devjibhai Sand Supply",)),
    ("Kapchi", "Brass", 0.0135, 3600, 0.02, 0.62, 7, 1, False, ("Devjibhai Sand Supply", "Lakhabhai Crusher")),
    ("Bricks", "Piece", 7.5, 7.5, 0.15, 0.68, 6, 500, True, ("Mansukhbhai Brick Kiln",)),
    ("Electric Wire", "Coil", 0.006, 1950, 0.45, 0.90, 3, 1, True, ("Chiragbhai Electric Shop",)),
    ("Pipes", "Piece", 0.05, 310, 0.40, 0.85, 3, 5, True, ("Nileshbhai Pipes and Fittings",)),
    ("Aluminium Windows", "Sq Ft", 0.11, 430, 0.60, 0.86, 2, 10, True, ("Rafikbhai Aluminium Works",)),
    ("Doors", "Piece", 0.0045, 5800, 0.66, 0.92, 2, 1, True, ("Vinodbhai Door House",)),
    ("Tiles", "Box", 0.085, 880, 0.70, 0.95, 3, 5, True, ("Sanjaybhai Tiles Gallery", "Morbi Road Tiles Godown")),
    ("POP", "Bag", 0.045, 340, 0.68, 0.90, 2, 5, True, ("Navinbhai Building Material",)),
    ("Bathroom Fittings", "Piece", 0.011, 2650, 0.76, 0.97, 3, 1, True, ("Nileshbhai Pipes and Fittings",)),
    ("Paint", "Litre", 0.16, 265, 0.82, 1.00, 3, 10, True, ("Mukeshbhai Paint Shop",)),
]

# For the whole project: category, what, rupees for each sq ft, when (0 to 1, or the name of an approval date), paid to
SHARED_JOBS = [
    ("Approvals", "Plan approval fee and development charges", 55, "plan", "Municipal Corporation"),
    ("Approvals", "RERA registration fee", 5, "rera", "GujRERA"),
    ("Approvals", "BU permission fee", 6, "bu", "Municipal Corporation"),
    ("Other", "Architect's fee, first part", 12, 0.01, "Architect Nehaben Trivedi"),
    ("Other", "Architect's fee, second part", 10, 0.35, "Architect Nehaben Trivedi"),
    ("Other", "Architect's fee, last part", 6, 0.92, "Architect Nehaben Trivedi"),
    ("Other", "Structural engineer, design", 8, 0.03, "Engineer Bhaveshbhai Kapadiya"),
    ("Other", "Structural engineer, site visits", 6, 0.48, "Engineer Bhaveshbhai Kapadiya"),
    ("Other", "Insurance of the work and the workers", 4, 0.02, "Insurance agent"),
    ("Other", "Hoardings, brochure and site office display", 14, 0.08, "Printer Ashokbhai"),
    ("Other", "Newspaper and online advertisements", 9, 0.42, "Advertising agent"),
    ("Other", "Brokerage on bookings", 18, 0.66, "Property broker Vipulbhai"),
    ("Land Charges", "Levelling and filling the plot", 11, 0.005, "Ranchhodbhai Earth Work"),
    ("Land Charges", "Boundary wall and gate", 9, 0.04, "Ranchhodbhai Earth Work"),
    ("Electricity & Water", "Temporary light and water connection", 3, 0.01, "State electricity company"),
    ("Electricity & Water", "Permanent connection, meters and transformer", 22, 0.86, "State electricity company"),
    ("Electricity & Water", "Water and drainage connection charges", 8, 0.89, "Municipal Corporation"),
    ("Finishing Work", "Paving, garden and outside lights", 28, 0.96, "Kiritbhai Landscape Work"),
]
BLOCK_JOBS = [("Approvals", "Fire NOC fee", 3, "plan", "Municipal Corporation"),
              ("Other", "Fire safety pump, pipes and hydrants", 26, 0.76, "Imranbhai Fire Safety Work")]
# For each building: category, what, rupees for each sq ft, from, to, in how many parts, paid to
BUILDING_JOBS = [
    ("Labour Contract", "Brickwork and plaster labour", 112, 0.30, 0.82, 4, "Contractor Govindbhai"),
    ("Finishing Work", "Plumbing work", 30, 0.50, 0.90, 2, "Plumber Yusufbhai"),
    ("Finishing Work", "Electrical fitting work", 34, 0.52, 0.92, 2, "Electrician Chiragbhai"),
    ("Finishing Work", "POP work", 22, 0.80, 0.80, 1, "POP contractor Rameshbhai"),
    ("Finishing Work", "Tile fitting labour", 38, 0.78, 0.95, 2, "Tile contractor Babubhai"),
    ("Finishing Work", "Painting work", 30, 0.88, 1.00, 2, "Painter Salimbhai"),
]
FRAME_RATE = 195            # rupees a sq ft for the RCC labour, paid after each slab
FIRST_SLAB, LAST_SLAB = 0.05, 0.60
TRANSPORT = ["Sand and kapchi carting", "Tractor for debris", "Tempo for steel", "Water tankers", "Crane for one day", "Tiles unloading and carting"]

# ---- people. All invented; first and last names are put together by chance -------------------
MEN = ["Alpesh", "Ankit", "Bhavin", "Chetan", "Darshit", "Dhaval", "Gaurang", "Hitesh", "Imran", "Jatin", "Kalpesh", "Kunal", "Mayur", "Mitesh",
       "Nikunj", "Piyush", "Pratik", "Rohan", "Sagar", "Samir", "Tejas", "Umesh", "Vishal", "Yogesh", "Rasik", "Ghanshyam", "Mahendra", "Suresh"]
WOMEN = ["Alpa", "Bhumika", "Daksha", "Dipti", "Hetal", "Jagruti", "Kinjal", "Krupa", "Mital", "Nisha", "Payal", "Reena", "Sonal", "Tejal", "Varsha", "Zarna"]
SURNAMES = ["Bhalodiya", "Bhatt", "Chauhan", "Dave", "Dobariya", "Gajera", "Gohil", "Kapadiya", "Khatri", "Lakhani", "Mistry", "Pansuriya", "Parmar",
            "Patel", "Rathod", "Savaliya", "Shah", "Solanki", "Sorathiya", "Thakkar", "Trivedi", "Vaghela", "Vekariya", "Vora", "Zala"]
AREAS = {"Rajkot": ["Raiya Road", "University Road", "Mavdi", "Yagnik Road", "Bhaktinagar", "Morbi Road"],
         "Ahmedabad": ["Bopal", "Satellite", "Maninagar", "Naranpura", "Vejalpur", "Chandkheda"],
         "Vadodara": ["Gotri", "Alkapuri", "Manjalpur", "Karelibaug", "Waghodia Road", "Akota"]}
BUYERS = [f"{first} {last}" for first in MEN + WOMEN for last in SURNAMES]
R.shuffle(BUYERS)

# How many of each skill, and their daily wage. The first 11 also worked at Tulsi, the next 9 at Madhav, some time ago.
CREW = ["Mason", "Mason", "Mason", "Labourer", "Labourer", "Labourer", "Labourer", "Carpenter", "Carpenter", "Plumber", "Electrician",
        "Mason", "Mason", "Labourer", "Labourer", "Labourer", "Carpenter", "Electrician", "Plumber", "Labourer",
        "Tile Fitter", "Tile Fitter", "Tile Fitter", "POP Worker", "POP Worker", "Painter", "Painter", "Painter", "Mason", "Mason", "Labourer", "Labourer",
        "Labourer", "Carpenter"]
DAILY = {"Mason": (900, 1000), "Labourer": (550, 600), "Carpenter": (900, 950), "Plumber": (850, 900), "Electrician": (900, 950),
         "Tile Fitter": (950, 1050), "POP Worker": (900, 950), "Painter": (800, 850)}
OLD_TEAMS = [("Tulsi Row Houses", range(0, 11), 330, 260), ("Madhav Business Square", range(11, 20), 300, 242)]   # from, to: days ago
LEFT = [3, 8, 14, 19]            # stopped working after that
NOW_TEAMS = {"Vrundavan Heights": [0, 9, 10, 17, 20, 21, 22, 23, 24, 25, 26, 27], "Aangan Residency": [1, 2, 4, 5, 7, 11, 12, 13, 28, 30, 32, 33],
             "Kesar Villas": [6, 15, 16, 18, 29, 31]}
WEEKS = 12


# ======================================================================================
# Planning: everything is worked out in memory first
# ======================================================================================

def on_line(project, at):
    """The date at this point of the project's line, or None when it is still to come."""
    day = ago(project["started"]) + timedelta(days=round(at * project["days"]))
    return day if day < TODAY else None


def parts(total, count):
    """Splits a total into parts that are not quite equal."""
    weights = [R.uniform(0.75, 1.25) for _ in range(count)]
    return [total * w / sum(weights) for w in weights]


def phone(kind):
    phone.last += 1
    return f"55500{kind}{phone.last:04d}"
phone.last = 0


def area_of(thing):
    return sum(u["area"] for u in (thing["units"] if "units" in thing else [u for b in thing["buildings"] for u in b["units"]]))


def slab_at(building, number):
    return FIRST_SLAB + (LAST_SLAB - FIRST_SLAB) * number / building["floors"] + building["lag"]


def plan_buildings():
    """How many floors are built follows from the dates of the slabs."""
    for project in PROJECTS:
        for b in project["buildings"]:
            b["built"] = sum(1 for n in range(1, b["floors"] + 1) if on_line(project, slab_at(b, n)))
            b["status"] = {"Completed": "Completed", "Planning": "Planned"}.get(project["status"], "Under Construction")


def plan_purchases():
    rows, bill = [], 1040
    for project in PROJECTS:
        if project["status"] == "Planning":
            continue
        for name, _, per_sqft, rate, start, end, count, step, by_building, suppliers in MATERIALS:
            targets = [(b["name"], area_of(b), b["lag"]) for b in project["buildings"]] if by_building else [(None, area_of(project), 0)]
            for building, area, lag in targets:
                times = max(2, round(count * (0.75 if len(targets) > 1 else 1)))
                for i, quantity in enumerate(parts(area * per_sqft * project["more"], times)):
                    at = start + (end - start) * (i + 0.5) / times + lag + R.uniform(-0.012, 0.012)
                    day = on_line(project, at)
                    if day is None:
                        continue
                    bill += R.randint(1, 9)
                    price = rate * R.uniform(0.96, 1.03) * (1 + 0.04 * (600 - (TODAY - day).days) / 600)   # prices went up a little
                    rows.append(dict(project=project["name"], building=building, unit=None, material=name, day=day, quantity=nearest(quantity, step),
                                     rate=round(price, 1) if rate < 100 else nearest(price, 5), supplier=R.choice(suppliers), notes=f"Bill {bill}"))
    return rows


def plan_waiting():
    """Material that came with a challan only. The supervisor records it; the rate is filled in when the bill comes.
    Two of the supervisor's five already have their bill, so the accountant fills those in; the last came today."""
    site = dict(project=SUPERVISED, building=None, unit=None)
    return [
        dict(site, material="Cement", day=ago(9), quantity=400, rate=None, bill=394, supplier="Bharatbhai Cement Depot", notes="Challan 612", by="supervisor"),
        dict(site, material="Sand", day=ago(6), quantity=14, rate=None, bill=5750, supplier="Devjibhai Sand Supply", notes="Challan 88", by="supervisor"),
        dict(site, building="Block A", material="Bricks", day=ago(3), quantity=18000, rate=None, supplier="Mansukhbhai Brick Kiln", notes="Challan 231, bill to come", by="supervisor"),
        dict(site, building="Block B", material="Steel", day=ago(1), quantity=6500, rate=None, supplier="Jayeshbhai Steel Yard", notes="Challan 1177, bill to come", by="supervisor"),
        dict(site, material="Cement", day=TODAY, quantity=350, rate=None, supplier="Bharatbhai Cement Depot", notes="Challan 640", by="supervisor"),
        dict(project="Vrundavan Heights", building="Block A", unit=None, material="Bathroom Fittings", day=ago(4), quantity=60, rate=None,
             supplier="Nileshbhai Pipes and Fittings", notes="Bill to come", by="builder"),
        dict(project="Kesar Villas", building="Row A", unit=None, material="Steel", day=ago(2), quantity=5200, rate=None,
             supplier="Prakashbhai Steel Yard", notes="Weight slip 402, bill to come", by="builder"),
    ]


def plan_expenses():
    rows = []

    def add(project, day, category, what, amount, paid_to, building=None):
        if day:
            rows.append(dict(project=project["name"], building=building, unit=None, day=day, category=category, what=what,
                             amount=nearest(amount, 500), paid_to=paid_to))

    for project in PROJECTS:
        area, more = area_of(project), project["more"]
        if project["status"] == "Planning":
            add(project, ago(140), "Other", "Architect's fee, advance", 600_000, "Architect Nehaben Trivedi")
            add(project, ago(122), "Other", "Soil testing, 4 bore holes", 85_000, "Soil testing laboratory")
            add(project, ago(118), "Land Charges", "Cleaning the plot and wire fencing", 240_000, "Ranchhodbhai Earth Work")
            add(project, ago(62), "Approvals", "Fire NOC application fee", 45_000, "Municipal Corporation")
            add(project, ago(48), "Approvals", "Plan scrutiny fee", 780_000, "Municipal Corporation")
            for month in range(4):
                add(project, ago(20 + 30 * month), "Other", "Watchman at the plot, one month", 14_000, "Watchman Lakshmanbhai")
            continue

        add(project, ago(project["plan"] + 18), "Other", "Soil testing", 65_000, "Soil testing laboratory")
        for category, what, per_sqft, at, paid_to in SHARED_JOBS + ([] if project["kind"] == "Row Houses" else BLOCK_JOBS):
            if isinstance(at, str):
                day = ago(project[at]) if project.get(at) else None
            else:
                day = on_line(project, at)
            add(project, day, category, what, area * per_sqft * R.uniform(0.94, 1.06), paid_to)

        for i, amount in enumerate(parts(area * 13, 9)):
            add(project, on_line(project, 0.04 + 0.105 * i), "Transport", R.choice(TRANSPORT), amount, "Tempo owner Karsanbhai")
        for month in range(1, project["days"] // 30 + 1):
            at = month * 30 / project["days"]
            add(project, on_line(project, at), "Other", "Watchman and site office, one month", R.uniform(34_000, 46_000), "Site office")
            add(project, on_line(project, at + 0.01), "Electricity & Water", "Site electricity bill", R.uniform(9_000, 24_000), "State electricity company")

        for b in project["buildings"]:
            size = area_of(b) * more
            storey = "Storey" if b["kind"] == "Row Houses" else "Slab"
            for n in range(1, b["floors"] + 1):
                add(project, on_line(project, slab_at(b, n) + 0.01), "Labour Contract", f"RCC labour, {b['name']}: {storey.lower()} {n} of {b['floors']}",
                    size * FRAME_RATE / b["floors"], "Contractor Govindbhai", b["name"])
            for category, what, per_sqft, start, end, count, paid_to in BUILDING_JOBS:
                for i, amount in enumerate(parts(size * per_sqft, count)):
                    label = f"{what}, {b['name']}" + (f": part {i + 1} of {count}" if count > 1 else "")
                    add(project, on_line(project, start + (end - start) * (i + 0.5) / count + b["lag"]), category, label, amount, paid_to, b["name"])
            if b["kind"] != "Row Houses":
                add(project, on_line(project, 0.36 + b["lag"]), "Other", f"Lift for {b['name']}, booking amount", 800_000, "Lift company, Hemantbhai", b["name"])
                add(project, on_line(project, 0.80 + b["lag"]), "Other", f"Lift for {b['name']}, delivery and fitting", 1_650_000, "Lift company, Hemantbhai", b["name"])
    return rows


def plan_sales():
    sales = []
    for project in PROJECTS:
        total = project["sold"] + project["booked"]
        if not total:
            continue
        # A corner shop in front goes first and the top floors last; the units to "keep" stay available.
        units = [(b, u) for b in project["buildings"] for u in b["units"] if u["number"] not in project["keep"]]
        units.sort(key=lambda bu: R.random() + 0.05 * (bu[1]["floor"] or 0) + 0.4 * bu[0]["lag"])
        days = sorted((R.randint(project["last_sale"], project["rera"] - 8) for _ in range(total)), reverse=True)
        end = ago(project["started"] - project["days"])      # the planned end of the work
        for i, ((_, unit), days_ago) in enumerate(zip(units[:total], days)):
            early = days_ago / project["rera"]               # the first buyers got a better price
            price = nearest(unit["asking"] * R.uniform(0.965, 0.995) * (1 - 0.045 * early), 5_000)
            sale = dict(project=project["name"], unit=unit["number"], buyer=BUYERS.pop(), phone=phone(1), day=ago(days_ago), price=price,
                        address=f"{R.choice(AREAS[project['city']])}, {project['city']}", status="Sold" if i < project["sold"] else "Booked")
            sale["payments"] = plan_payments(sale, end, small_due=project["status"] == "Completed" and i in (4, 11), late=R.random() < 0.35)
            sales.append(sale)
    return sales


def plan_payments(sale, end, small_due, late):
    """The instalments of one buyer. A sold unit is paid in full (or a little is left: small_due). For a booked one the
    instalments follow the work up to its end; late: the buyer has missed the last one or two."""
    price, first = sale["price"], sale["day"]
    sold = sale["status"] == "Sold"
    if sold:
        last = min(max(end + timedelta(days=R.randint(5, 25)), first + timedelta(days=R.randint(28, 45))), ago(R.randint(3, 30)))
        last = max(last, first + timedelta(days=2))
    else:
        last = max(end + timedelta(days=20), first + timedelta(days=60))
    span = (last - first).days
    token = min(R.choice([51_000, 100_000, 100_000, 200_000, 251_000]), nearest(price * 0.03, 50_000))
    if span < 50:
        shares = [("Bank", 0.38, "Second payment"), ("Loan", None, "Home loan paid out by the bank")]
    elif R.random() < 0.62:
        shares = [("Cheque", 0.09, "Agreement"), ("Bank", 0.11, "Instalment"), ("Loan", 0.26, "Home loan, first part"), ("Loan", 0.26, "Home loan, second part"),
                  ("Loan", 0.18, "Home loan, last part"), ("Bank", None, "Full and final")]
    else:
        shares = [("Cheque", 0.13, "Agreement"), ("Bank", 0.17, "Instalment"), ("Cheque", 0.17, "Instalment"), ("Bank", 0.17, "Instalment"),
                  ("Bank", 0.17, "Instalment"), ("Bank", None, "Full and final")]

    paid = [dict(day=first, amount=token, mode="UPI" if token <= 100_000 else "Cheque", notes="Booking amount")]
    if token == 51_000 and R.random() < 0.5:
        paid[0]["mode"] = "Cash"
    for i, (mode, share, notes) in enumerate(shares, start=1):
        # The agreement comes 10 to 25 days after the booking, and the rest is spread up to the end
        at = R.randint(10, 25) if i == 1 and span > 60 else round(span * i / len(shares)) + (R.randint(-4, 4) if i < len(shares) and span > 90 else 0)
        amount = price - sum(p["amount"] for p in paid) if share is None else nearest(price * share, 1_000)
        if mode == "Cheque":
            notes += f", cheque {R.randint(100000, 999999)}"
        paid.append(dict(day=first + timedelta(days=at), amount=amount, mode=mode, notes=notes))

    if small_due:       # the deed is done, but the last lakh or two never came
        paid[-1]["amount"] -= R.choice([75_000, 125_000, 180_000])
        paid[-1]["notes"] = "Balance to follow"
    if not sold:
        paid = [p for p in paid if p["day"] <= TODAY]
        if len(paid) == len(shares) + 1:                # the work is over, but they still owe the last part
            paid = paid[:-R.choice([1, 1, 2])]
        elif late and len(paid) > 2:
            paid = paid[:-1]
    return paid


def plan_choices(sales):
    """What some buyers chose for their own unit: a cost of that unit only."""
    purchases, expenses = [], []
    wanted = {"Tulsi Row Houses": 9, "Madhav Business Square": 5, "Vrundavan Heights": 4}
    for name, count in wanted.items():
        project = next(p for p in PROJECTS if p["name"] == name)
        for sale in R.sample([s for s in sales if s["project"] == name], count):
            day = on_line(project, R.uniform(0.80, 0.97)) or ago(R.randint(4, 30))
            shop = name == "Madhav Business Square"
            tag = dict(project=name, building=None, unit=sale["unit"], day=day)
            what, low, high = R.choice([("Shop front in glass", 60_000, 95_000), ("Loft and extra lights", 38_000, 70_000)] if shop else
                                       [("Modular kitchen", 85_000, 160_000), ("Wardrobes in two rooms", 70_000, 130_000), ("False ceiling in the hall", 38_000, 64_000)])
            expenses.append(dict(tag, category="Finishing Work", what=f"{what} for {sale['unit']}, chosen by the buyer", amount=nearest(R.uniform(low, high), 500), paid_to="Carpenter Dineshbhai"))
            if R.random() < 0.6:
                purchases.append(dict(tag, material="Tiles", quantity=nearest(R.uniform(30, 70), 5), rate=nearest(R.uniform(1150, 1480), 10),
                                      supplier="Sanjaybhai Tiles Gallery", notes="Better tiles, chosen by the buyer"))
    return purchases, expenses


def plan_workers():
    """The workers, their days and what they were paid. Two teams worked some time ago; three are at work now."""
    names = [f"{first} {last}" for first in ["Arjun", "Babu", "Bharat", "Dinesh", "Govind", "Irfan", "Kishor", "Lalji", "Magan", "Naran", "Popat", "Raju", "Salim", "Vijay"]
             for last in ["Baraiya", "Bhil", "Chavda", "Damor", "Khant", "Parmar", "Rathva", "Solanki", "Vasava"]]
    R.shuffle(names)
    workers = [dict(name=names[i], phone=phone(2) if i % 5 else None, skill=skill, wage=DAILY[skill][0] + (50 if i % 4 == 0 else 0), left=i in LEFT)
               for i, skill in enumerate(CREW)]
    for w in workers:
        w["new_wage"] = w["wage"] + (DAILY[w["skill"]][1] - DAILY[w["skill"]][0])     # the raise after the old projects

    sheets, payments = {"old": [], "now": []}, []

    def work(period, project, team, start, end, settled):
        """Attendance from start to end (days ago) without Sundays. Wages are paid every second Saturday."""
        earned, advance = {i: 0 for i in team}, {i: 0 for i in team}
        joined = {i: ago(start) + timedelta(days=R.choice([0, 0, 0, 0, 6, 13])) for i in team}
        saturdays = 0
        for back in range(start, end - 1, -1):
            day = ago(back)
            if day.weekday() != 6:
                marks = []
                for i in team:
                    if day < joined[i]:
                        continue
                    status = R.choices(["Present", "Half Day", "Absent"], [86, 6, 8])[0]
                    marks.append((i, status))
                    wage = workers[i]["wage" if period == "old" else "new_wage"]
                    earned[i] += {"Present": wage, "Half Day": wage / 2, "Absent": 0}[status]
                if marks:
                    sheets[period].append(dict(project=project, day=day, marks=marks))
            if day.weekday() == 2:      # an advance on some Wednesdays
                for i in team:
                    if earned[i] - advance[i] > 2500 and R.random() < 0.13:
                        amount = R.choice([500, 1000, 1000, 1500, 2000])
                        advance[i] += amount
                        payments.append(dict(worker=i, day=day, kind="Advance", amount=amount, notes=R.choice(["For home", "Medicine", "School fees", None])))
            if day.weekday() == 5:
                saturdays += 1
            if (day.weekday() == 5 and saturdays % 2 == 0) or (settled and back == end):
                for i in team:
                    due = earned[i] - advance[i]
                    if due < 1:
                        continue
                    part = not settled and R.random() < 0.18                  # sometimes only a part is paid
                    amount = nearest(due * 0.7, 100) if part else due
                    payments.append(dict(worker=i, day=day, kind="Wage", amount=amount, notes="Part payment" if part else "Two weeks, cash"))
                    earned[i], advance[i] = due - amount, 0

    for project, team, start, end in OLD_TEAMS:
        work("old", project, list(team), start, end, settled=True)
    monday = TODAY.weekday() + 7 * WEEKS
    for project, team in NOW_TEAMS.items():
        work("now", project, team, monday if project != "Kesar Villas" else monday - 14, 1, settled=False)
    return workers, sheets, payments


def plan_funds(money):
    """Where the money came from. money: [(day, amount)], + received from buyers, - paid out.
    Goes month by month: before the money runs out the builder puts in own money or takes a loan, and when there is
    plenty he pays some of it back. Interest is paid every month. So the cash in hand never goes below 0."""
    BANK, FAMILY = "Co-operative bank, construction loan", "Family and friends, private loan"
    YEARLY = {BANK: 0.105, FAMILY: 0.12}
    KEEP = 25 * LAKH                                       # the least the builder wants in hand
    rows, balance, owed = [], 0, {BANK: 0, FAMILY: 0}

    def add(day, kind, party, amount, notes):
        rows.append(dict(day=day, kind=kind, party=party, amount=int(amount), notes=notes))

    def lowest(first, last):
        """The lowest point of the coming and going of these days, and where it ends."""
        running = low = 0
        for day, amount in money:
            if first <= day < last:
                running += amount
                low = min(low, running)
        return low, running

    def month_after(day):
        return (day.replace(day=1) + timedelta(days=32)).replace(day=1)

    money = sorted(money)                                  # on one day, what is paid out comes first
    start, number = money[0][0].replace(day=1), 0
    while start <= TODAY:
        end, number = month_after(start), number + 1
        low, change = lowest(start, end)
        interest = {party: nearest(owed[party] * YEARLY[party] / 12, 100) for party in owed if owed[party]}
        if start + timedelta(days=6) > TODAY:              # not due yet this month
            interest = {}
        short = KEEP - (balance + low - sum(interest.values()))
        if short > 0:
            need = max(math.ceil(short / (50 * LAKH)) * 50 * LAKH, CRORE)
            if need >= 5 * CRORE:                          # a land: mostly own money
                loan = nearest(need * 0.25, 50 * LAKH)
                add(start, "Own Money In", "Self and family", need - loan, "To buy the land")
                add(start, "Loan Received", FAMILY, loan, "To buy the land")
                owed[FAMILY] += loan
            elif owed[BANK] + need <= 14 * CRORE:
                add(start, "Loan Received", BANK, need, "Next part of the construction loan")
                owed[BANK] += need
            else:
                add(start, "Own Money In", "Self and family", need, "For the work on site")
            balance += need
        for party, amount in interest.items():
            add(start + timedelta(days=6), "Loan Interest", party, amount, "Interest of the month")
        balance += change - sum(interest.values())

        payday = end - timedelta(days=1)
        spare = balance + lowest(end, month_after(end))[0] - 3 * KEEP
        if payday <= TODAY and spare >= 25 * LAKH:
            if number % 4 == 0:
                out = R.choice([600_000, 800_000, 1_200_000])
                add(payday, "Own Money Out", "Self and family", out, "For the house")
                balance, spare = balance - out, spare - out
            for party in (FAMILY, BANK):                   # the dearer loan first
                back = min(math.floor(spare / (5 * LAKH)) * 5 * LAKH, owed[party])
                if back >= 10 * LAKH:
                    add(payday, "Loan Repaid", party, back, "Paid back from what the buyers paid")
                    owed[party], balance, spare = owed[party] - back, balance - back, spare - back
        start = end
    return rows


# ======================================================================================
# Talking to the API
# ======================================================================================

class Api:
    """Sends requests and stops at the first answer that is not a success. Each thread keeps its own connection."""

    def __init__(self, url):
        self.url = urllib.parse.urlsplit(url if "//" in url else "http://" + url)
        if self.url.scheme not in ("http", "https") or not self.url.hostname:
            raise Stop(f"API_URL is not an address: {url}")
        self.local = threading.local()
        self.sent = 0

    def request(self, method, path, data, headers):
        local = self.local
        kind = http.client.HTTPSConnection if self.url.scheme == "https" else http.client.HTTPConnection
        # A connection that rested for a while may have been closed by the server, so start a new one
        if getattr(local, "connection", None) is None or time.time() - local.used > 20:
            local.connection = kind(self.url.hostname, self.url.port, timeout=60)
        try:
            local.connection.request(method, self.url.path.rstrip("/") + path, body=data, headers=headers)
            response = local.connection.getresponse()
            answer = response.read()
        except (OSError, http.client.HTTPException) as error:
            local.connection = None
            raise Stop(f"No answer from {self.url.scheme}://{self.url.netloc} for {method} {path}: {error!r}")
        local.used = time.time()
        self.sent += 1
        return response.status, answer

    def call(self, method, path, body=None, token=None, data=None, content_type="application/json"):
        headers = {"Content-Type": content_type, "User-Agent": "seed-demo"}
        if token:
            headers["Authorization"] = "Bearer " + token
        code, answer = self.request(method, "/api" + path, data if data is not None else json.dumps(body).encode() if body is not None else None, headers)
        try:
            found = json.loads(answer) if answer else None
        except ValueError:
            found = answer.decode(errors="replace")[:300]
        if code != 200 or (isinstance(found, dict) and found.get("success") == 0):
            message = found.get("message") if isinstance(found, dict) else found
            sent = "" if body is None or "password" in body else "\n  Sent: " + json.dumps(body, ensure_ascii=False)[:600]
            raise Stop(f"{method} {path} answered HTTP {code}: {message}{sent}")
        return found

    def login(self, who, phone_number, password):
        try:
            answer = self.call("POST", "/auth/login", {"phoneNumber": phone_number, "password": password})
        except Stop as error:
            raise Stop(f"The {who} can't log in. {error}")
        if answer["role"].lower() != who:
            raise Stop(f"The login meant for the {who} is a {answer['role']}.")
        return answer["token"]

    def upload(self, document, file_name, content, token):
        edge = "----SeedDemo"
        data = (f'--{edge}\r\nContent-Disposition: form-data; name="file"; filename="{file_name}"\r\nContent-Type: application/pdf\r\n\r\n').encode() \
            + content + f"\r\n--{edge}--\r\n".encode()
        return self.call("POST", f"/documents/{document}/file", token=token, data=data, content_type=f"multipart/form-data; boundary={edge}")


def together(what, work, things):
    """Runs work(thing) for every thing, six at a time. The first problem stops the rest. Gives the results in order."""
    started = time.time()
    with ThreadPoolExecutor(6) as pool:
        waiting = [pool.submit(work, thing) for thing in things]
        try:
            results = [w.result() for w in waiting]
        except BaseException:
            for w in waiting:
                w.cancel()
            raise
    print(f"  {what}: {len(things)}  ({time.time() - started:.1f} s)", flush=True)
    return results


def sample_pdf(title, about):
    """A small, valid, one-page PDF that says clearly that it is not a real paper."""
    clean = lambda text: text.encode("latin-1", "replace").replace(b"\\", b"\\\\").replace(b"(", b"\\(").replace(b")", b"\\)")
    lines = [(24, 70, 740, title), (13, 70, 712, about), (20, 70, 640, "Sample document for demo"),
             (12, 70, 614, "This is not a real paper. It was made by a computer to show how PlotToProfit"),
             (12, 70, 598, "keeps papers, and it has no legal value."), (10, 70, 80, "PlotToProfit demo data")]
    page = b"0.72 0.29 0.17 RG 3 w 45 45 505 752 re S\n0.72 0.29 0.17 rg 70 668 130 3 re f\n0.13 0.13 0.13 rg\n"
    page += b"".join(b"BT /F1 %d Tf %d %d Td (%s) Tj ET\n" % (size, x, y, clean(text)) for size, x, y, text in lines)
    objects = [b"<< /Type /Catalog /Pages 2 0 R >>", b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
               b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
               b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>",
               b"<< /Length %d >>\nstream\n%s\nendstream" % (len(page), page)]
    pdf, places = b"%PDF-1.4\n", []
    for number, content in enumerate(objects, start=1):
        places.append(len(pdf))
        pdf += b"%d 0 obj\n%s\nendobj\n" % (number, content)
    table = len(pdf)
    pdf += b"xref\n0 %d\n0000000000 65535 f \n" % (len(objects) + 1) + b"".join(b"%010d 00000 n \n" % place for place in places)
    return pdf + b"trailer\n<< /Size %d /Root 1 0 R >>\nstartxref\n%d\n%%%%EOF\n" % (len(objects) + 1, table)


# ======================================================================================
# Sending
# ======================================================================================

def settings():
    names = ["API_URL"] + [f"SEED_{who}_{what}" for who in ("BUILDER", "ACCOUNTANT", "SUPERVISOR") for what in ("PHONE", "PASSWORD")]
    found = {name: os.environ.get(name, "").strip() for name in names}
    missing = [name for name in names if not found[name]]
    if missing:
        raise Stop("Set these environment variables first: " + ", ".join(missing))
    phones = [found[f"SEED_{who}_PHONE"] for who in ("BUILDER", "ACCOUNTANT", "SUPERVISOR")]
    if any(not re.fullmatch("[0-9]{10}", p) for p in phones):
        raise Stop("Every phone number needs exactly 10 digits.")
    if len(set(phones)) < 3:
        raise Stop("The builder, the accountant and the supervisor need three different phone numbers.")
    if any(len(found[f"SEED_{who}_PASSWORD"]) < 6 for who in ("ACCOUNTANT", "SUPERVISOR")):
        raise Stop("A password needs 6 characters or more.")
    return found


def check_empty(api, builder):
    """Only an empty account is filled, so nobody's own entries get mixed with demo data."""
    found = {what: len(api.call("GET", "/" + what, token=builder)) for what in ("lands", "projects", "workers", "funds")}
    found["accountants or supervisors"] = sum(1 for u in api.call("GET", "/users", token=builder) if u["role"] != "Builder")
    if any(found.values()):
        raise Stop("This builder's account is not empty: " + ", ".join(f"{count} {what}" for what, count in found.items() if count)
                   + ".\nNothing was changed. Empty it first with tools/clear_builder.sql (that deletes ALL of this builder's data).")


def send_lands_and_projects(api, builder):
    """Gives {land name: id}, {project name: id}, {(project, building): id} and {(project, unit number): id}."""
    lands, projects, buildings, units = {}, {}, {}, {}
    for land in LANDS:
        price = land["area"] * land["rate"]
        lands[land["name"]] = api.call("POST", "/lands", {
            "landName": land["name"], "sellerName": land["seller"], "sellerPhone": phone(3), "location": land["location"], "surveyNumber": land["survey"],
            "areaSqYd": land["area"], "price": price, "otherCharges": nearest(price * LAND_CHARGES, 1000), "purchaseDate": ago(land["bought"]).isoformat(),
            "notes": land["notes"]}, builder)["id"]
    for project in PROJECTS:
        P = projects[project["name"]] = api.call("POST", "/projects", {
            "projectName": project["name"], "projectType": project["kind"], "location": project["location"], "landId": lands[project["land"]],
            "landAreaUsedSqYd": project["used"], "startDate": ago(project["started"]).isoformat(), "status": project["status"]}, builder)["id"]
        for b in project["buildings"]:
            buildings[project["name"], b["name"]] = api.call("POST", "/buildings", {
                "projectId": P, "buildingName": b["name"], "buildingType": b["kind"], "floorCount": b["floors"], "floorsBuilt": b["built"], "status": b["status"],
                "units": [{"unitNumber": u["number"], "unitType": u["kind"], "configuration": u["configuration"], "floorNumber": u["floor"],
                           "areaSqFt": u["area"], "askingPrice": u["asking"]} for u in b["units"]]}, builder)["id"]
        for u in api.call("GET", f"/units?projectId={P}", token=builder):
            units[project["name"], u["unitNumber"]] = u["unitId"]
    print(f"  lands: {len(lands)}, projects: {len(projects)}, buildings: {len(buildings)}, units: {len(units)}", flush=True)
    return lands, projects, buildings, units


def send_approvals_and_papers(api, accountant, lands, projects):
    files = []        # (document id, title, about, file name, checked)

    def save(row, given, about):
        """Changes one approval of the list. An approved one gets its certificate as a paper."""
        status, authority, applied, approved, number, valid, notes = given
        api.call("PUT", f"/approvals/{row['approvalId']}", {
            "approvalName": row["approvalName"], "status": status, "authority": authority, "approvalNumber": number, "notes": notes,
            "appliedDate": ago(applied).isoformat() if applied is not None else None,
            "approvedDate": ago(approved).isoformat() if approved is not None else None,
            "validTill": ago(-valid).isoformat() if valid is not None else None}, accountant)
        if status == "Approved" and valid is not None:
            paper = api.call("POST", "/documents", {"approvalId": row["approvalId"], "title": "Certificate"}, accountant)["id"]
            files.append((paper, row["approvalName"], about, f"{row['approvalName'].split(' (')[0]} - sample.pdf", True))

    for number, land in enumerate(LANDS, start=1):
        L = lands[land["name"]]
        status, applied, approved = land["na"]
        save(api.call("GET", f"/approvals?landId={L}", token=accountant)[0],
             (status, "District Collector's office", applied, approved, f"DEMO/NA/{number:04d}" if approved else None, None, None), land["name"])
        for i, paper in enumerate(api.call("GET", f"/documents?landId={L}", token=accountant)):
            if i < land["files"]:
                name = paper["title"].replace("/", "-").replace("'", "")
                files.append((paper["documentId"], paper["title"], land["name"], f"{name} - sample.pdf", i < land["checked"]))
    for project, name, given in EXTRA_APPROVALS:
        api.call("POST", "/approvals", {"projectId": projects[project], "approvalName": name}, accountant)
        APPROVALS[project][name] = given
    for project, P in projects.items():
        rows = api.call("GET", f"/approvals?projectId={P}", token=accountant)
        unknown = set(APPROVALS[project]) - {r["approvalName"] for r in rows}
        if unknown:
            raise Stop(f"{project} has no approval called {', '.join(sorted(unknown))}: the usual list has changed.")
        for row in rows:
            if row["approvalName"] in APPROVALS[project]:
                save(row, APPROVALS[project][row["approvalName"]], project)
        for title, has_file, checked in PROJECT_PAPERS[project]:
            paper = api.call("POST", "/documents", {"projectId": P, "title": title}, accountant)["id"]
            if has_file:
                files.append((paper, title, project, f"{title.replace(',', '')} - sample.pdf", bool(checked)))

    titles = {}       # a certificate is called "Certificate" in the list, whatever the PDF says

    def send(file):
        document, title, about, file_name, checked = file
        api.upload(document, file_name, sample_pdf(title, about), accountant)
        if checked:
            api.call("PUT", f"/documents/{document}", {"title": titles.get(document, title), "isVerified": True}, accountant)
    for document, title, _, _, _ in files:
        if any(title == name for given in APPROVALS.values() for name in given):
            titles[document] = "Certificate"
    together("papers with a file", send, files)
    return len(files)


def send_costs(api, tokens, projects, buildings, units, purchases, waiting, expenses):
    materials = {m["materialName"]: m["materialId"] for m in api.call("GET", "/materials", token=tokens["builder"])}
    for name, unit, *_ in MATERIALS:           # some are not on the starting list, or the list was cleared
        if name not in materials:
            materials[name] = api.call("POST", "/materials", {"materialName": name, "measureUnit": unit}, tokens["builder"])["id"]

    def tag(row):
        name = row["project"]
        return {"projectId": projects[name], "buildingId": buildings[name, row["building"]] if row["building"] else None,
                "unitId": units[name, row["unit"]] if row["unit"] else None}

    def buy(row):
        body = {**tag(row), "materialId": materials[row["material"]], "purchaseDate": row["day"].isoformat(), "quantity": row["quantity"],
                "rate": row["rate"], "supplierName": row["supplier"], "notes": row["notes"]}
        saved = api.call("POST", "/purchases", body, tokens[row.get("by", "accountant")])["id"]
        if row.get("bill"):                    # the bill came: the accountant fills in the rate
            api.call("PUT", f"/purchases/{saved}", {**body, "rate": row["bill"]}, tokens["accountant"])

    def spend(row):
        api.call("POST", "/expenses", {**tag(row), "expenseDate": row["day"].isoformat(), "category": row["category"], "description": row["what"],
                                       "amount": row["amount"], "paidTo": row["paid_to"]}, tokens["accountant"])
    together("purchases", buy, sorted(purchases, key=lambda r: r["day"]) + waiting)
    together("expenses", spend, sorted(expenses, key=lambda r: r["day"]))


def send_workers(api, tokens, projects, workers, sheets, payments):
    def body(w, wage, active=True):
        return {"fullName": w["name"], "phoneNumber": w["phone"], "skill": w["skill"], "dailyWage": wage, "isActive": active}

    def mark(sheet):
        api.call("POST", "/attendance/sheet", {"projectId": projects[sheet["project"]], "attendanceDate": sheet["day"].isoformat(),
                                               "rows": [{"workerId": ids[i], "status": status} for i, status in sheet["marks"]]}, tokens["builder"])

    def pay(p):
        api.call("POST", "/worker-payments", {"workerId": ids[p["worker"]], "paymentDate": p["day"].isoformat(), "paymentType": p["kind"],
                                              "amount": p["amount"], "notes": p["notes"]}, tokens["accountant"])
    ids = [api.call("POST", "/workers", body(w, w["wage"]), tokens["builder"])["id"] for w in workers]
    print(f"  workers: {len(ids)}", flush=True)
    together("attendance sheets, first projects", mark, sheets["old"])
    for i, w in enumerate(workers):            # the raise. The days before it keep the old wage
        if w["left"] or w["new_wage"] != w["wage"]:
            api.call("PUT", f"/workers/{ids[i]}", body(w, w["wage"] if w["left"] else w["new_wage"], not w["left"]), tokens["builder"])
    together("attendance sheets, last weeks", mark, sheets["now"])
    together("wages and advances", pay, sorted(payments, key=lambda p: p["day"]))


def send_sales(api, tokens, units, sales):
    def sell(sale):
        unit = units[sale["project"], sale["unit"]]
        saved = api.call("POST", "/sales", {"unitId": unit, "buyerName": sale["buyer"], "buyerPhone": sale["phone"], "buyerAddress": sale["address"],
                                            "saleDate": sale["day"].isoformat(), "salePrice": sale["price"]}, tokens["builder"])["id"]
        for p in sale["payments"]:
            api.call("POST", f"/sales/{saved}/payments", {"paymentDate": p["day"].isoformat(), "amount": p["amount"], "paymentMode": p["mode"],
                                                          "notes": p["notes"]}, tokens["accountant"])
        if sale["status"] == "Sold":
            api.call("PUT", f"/units/{unit}/status", {"status": "Sold"}, tokens["builder"])
    together(f"sales with {sum(len(s['payments']) for s in sales)} payments", sell, sorted(sales, key=lambda s: s["day"]))


def send_funds(api, accountant, funds):
    def enter(f):
        api.call("POST", "/funds", {"entryDate": f["day"].isoformat(), "entryType": f["kind"], "partyName": f["party"], "amount": f["amount"],
                                    "notes": f["notes"]}, accountant)
    together("funds", enter, funds)


def money_moves(lands, purchases, waiting, expenses, wage_payments, sales):
    """All the money that comes in from buyers (+) and goes out (-), with its day. It is what the funds must cover."""
    moves = [(ago(l["bought"]), -(l["area"] * l["rate"] + nearest(l["area"] * l["rate"] * LAND_CHARGES, 1000))) for l in lands]
    moves += [(r["day"], -r["quantity"] * (r["rate"] or r.get("bill") or 0)) for r in purchases + waiting]
    moves += [(r["day"], -r["amount"]) for r in expenses] + [(p["day"], -p["amount"]) for p in wage_payments]
    return moves + [(p["day"], p["amount"]) for s in sales for p in s["payments"]]


def print_summary(api, builder):
    print(f"\n{'Project':<24}{'Status':<20}{'Units':>6}{'Sold':>6}{'Booked':>8}{'Cost':>15}{'a sq ft':>9}{'Sales':>15}{'Received':>15}{'Profit':>14}{'of sales':>10}")
    for p in sorted(api.call("GET", "/reports/project-cost", token=builder), key=lambda p: -p["totalCost"]):
        share = f"{100 * p['profit'] / p['salesValue']:.0f} %" if p["salesValue"] else "-"
        print(f"{p['projectName']:<24}{p['status']:<20}{p['unitCount']:>6}{p['soldCount']:>6}{p['bookedCount']:>8}{rupees(p['totalCost']):>15}"
              f"{rupees(p['costPerSqFt'] or 0):>9}{rupees(p['salesValue']):>15}{rupees(p['received']):>15}{rupees(p['profit']):>14}{share:>10}")
    cash = api.call("GET", "/reports/cash", token=builder)
    print("The profit of a project that is not completed is only the profit so far: more costs are still to come."
          f"\nCash in hand Rs {rupees(cash['cashInHand'])}, loans still to pay back Rs {rupees(cash['loanBalance'])}.")


def main():
    given = settings()
    api = Api(given["API_URL"])
    if api.call("GET", "/health").get("status") != "ok":
        raise Stop("The API does not say it is healthy.")
    tokens = {"builder": api.login("builder", given["SEED_BUILDER_PHONE"], given["SEED_BUILDER_PASSWORD"])}
    check_empty(api, tokens["builder"])
    started = time.time()

    # Plan everything first, always in the same order, so the random numbers come out the same every time
    plan_buildings()
    purchases, waiting, expenses, sales = plan_purchases(), plan_waiting(), plan_expenses(), plan_sales()
    own_purchases, own_expenses = plan_choices(sales)
    purchases, expenses = purchases + own_purchases, expenses + own_expenses
    workers, sheets, wage_payments = plan_workers()
    funds = plan_funds(money_moves(LANDS, purchases, waiting, expenses, wage_payments, sales))

    print(f"Filling the account of {given['SEED_BUILDER_PHONE']} at {given['API_URL']}")

    def add_user(role, name, project_id=None):
        key = role.upper()
        api.call("POST", "/users", {"fullName": name, "phoneNumber": given[f"SEED_{key}_PHONE"], "password": given[f"SEED_{key}_PASSWORD"],
                                    "role": role, "projectId": project_id}, tokens["builder"])
        tokens[role.lower()] = api.login(role.lower(), given[f"SEED_{key}_PHONE"], given[f"SEED_{key}_PASSWORD"])

    add_user("Accountant", "Kavita Mehta")       # first: when the number is already taken, nothing has been made yet
    lands, projects, buildings, units = send_lands_and_projects(api, tokens["builder"])
    add_user("Supervisor", "Mahesh Chauhan", projects[SUPERVISED])
    send_approvals_and_papers(api, tokens["accountant"], lands, projects)
    send_costs(api, tokens, projects, buildings, units, purchases, waiting, expenses)
    send_workers(api, tokens, projects, workers, sheets, wage_payments)
    send_sales(api, tokens, units, sales)
    send_funds(api, tokens["accountant"], funds)

    print_summary(api, tokens["builder"])
    print(f"\nDone: {api.sent} requests in {time.time() - started:.0f} seconds. Logins: builder {given['SEED_BUILDER_PHONE']}, accountant "
          f"{given['SEED_ACCOUNTANT_PHONE']}, supervisor {given['SEED_SUPERVISOR_PHONE']} (the supervisor works at {SUPERVISED}).")


if __name__ == "__main__":
    try:
        main()
    except Stop as problem:
        sys.exit(f"STOPPED. {problem}")
