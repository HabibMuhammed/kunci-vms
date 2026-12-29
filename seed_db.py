# -*- coding: utf-8 -*-
"""
KUNCI VMS prototype — database seeding.

Builds db/vms.json from:
  · "Location List - DEMO.xlsx" (employees / email / type of location /
    district / location / department) + its "Type and Purpose" sheet
    (Type of Visitor / Purpose of Visit)
  · the database dictionary layout (users, guards, locations,
    location_type, district, department, purpose, visit_type, visits,
    visit_events, qr_passes, checkin_records,
    st_approver_assignments, helpdesk_tickets, audit_logs, policies)

The six prototype activity accounts (Abu Visitor, Abu Approver 1,
Abu Approver 2, Abu Guard, Abu System Admin, Abu Super Admin) are
seeded here, including approver-slot assignments so the Sasaran
Tinggi two-approver chain works out of the box.

Usage:  python seed_db.py            (idempotent — rebuilds vms.json)
"""
import json
import os
import openpyxl

HERE = os.path.dirname(os.path.abspath(__file__))
DB_DIR = os.path.join(HERE, "db")
DB_PATH = os.path.join(DB_DIR, "vms.json")
LOC_XLSX = r"C:\Users\MHMBDMB\Desktop\WORKPLACE\10 KUNCI VMS\Location List - DEMO.xlsx"

# Sasaran Tinggi (ST) locations need two approvers. From the original
# mockup configuration: the two LRA/WTP sites below + HQ Johor Bahru.
ST_LOCATIONS = {
    "Sungai Layang (Sultan Iskandar) WTP",
    "Semangar WTP",
    "HQ Johor Bahru",
}
# Display aliases so the seeded lists stay compact but recognisable
LOC_ALIAS = {
    "Sungai Layang (Sultan Iskandar) WTP": "WTP Sg Layang",
    "Semangar WTP": "WTP Semangar",
    "P.U.B. Kota Tinggi (Sungai Johor P.U.B.) WTP": "WTP Sungai Johor",
}

ABU_GUARD_LOC = "WTP Sg Layang"


def norm(s):
    return str(s or "").strip()


def main():
    wb = openpyxl.load_workbook(LOC_XLSX, data_only=True)
    ws = wb["Main"]
    employees = []
    for row in ws.iter_rows(min_row=2, values_only=True):
        name, email, ltype, district, location, dept = (norm(r) for r in row[:6])
        if not name or not email:
            continue
        employees.append({
            "name": name,
            "email": email,
            "type": ltype or "HQ",
            "district": district or "HQ",
            "location": location or "HQ Johor Bahru",
            "dept": dept or "Not assigned",
        })

    ws2 = wb["Type and Purpose"]
    tp = list(ws2.iter_rows(min_row=2, values_only=True))
    visit_types = [norm(r[0]) for r in tp if norm(r[0])]
    purposes = [norm(r[1]) for r in tp if norm(r[1])]

    types = []
    districts = []
    departments = []
    locations = []
    seen_t, seen_d, seen_dep, seen_l = set(), set(), set(), set()
    for e in employees:
        if e["type"] not in seen_t:
            seen_t.add(e["type"]); types.append(e["type"])
        if e["district"] not in seen_d:
            seen_d.add(e["district"]); districts.append(e["district"])
        if e["dept"] not in seen_dep:
            seen_dep.add(e["dept"]); departments.append(e["dept"])
        if e["location"] not in seen_l:
            seen_l.add(e["location"])
            locations.append({
                "name": LOC_ALIAS.get(e["location"], e["location"]),
                "raw": e["location"],
                "type": e["type"],
                "district": e["district"],
                "st": e["location"] in ST_LOCATIONS,
            })

    # hosts = one representative employee per (location, department),
    # so every dropdown combination in the wizard has people to pick.
    # Employees are keyed to their OWN location/department; visits may
    # target any employee, so the host combobox searches all employees
    # of the chosen department.
    employees.sort(key=lambda x: (x["dept"], x["name"]))

    db = {
        "users": [],
        "employees": employees,
        "guards": [],
        "locations": locations,
        "location_type": types,
        "district": districts,
        "department": departments,
        "purpose": purposes,
        "visit_type": visit_types,
        "visits": [],
        "visit_events": [],
        "qr_passes": [],
        "checkin_records": [],
        "st_approver_assignments": [],
        "loc_approvers": {},
        "helpdesk_tickets": [],
        "audit_logs": [],
        "notifications": [],
        "counters": {"visit": 0, "event": 0, "pass": 0, "checkin": 0, "ticket": 0, "audit": 0, "notif": 0},
        "policies": {
            "dnd": {"title": "Do & Don\u2019ts Policy", "body": "<p><b>Do:</b></p><ul><li>Wear your visitor pass at all times.</li><li>Follow the host\u2019s instructions and site signage.</li><li>Check in and check out at the guard post.</li></ul><p><b>Don\u2019t:</b></p><ul><li>Enter restricted areas without an escort.</li><li>Photograph site equipment or documents.</li><li>Remove any site property.</li></ul>"},
            "pdpa": {"title": "PDPA Policy — Personal Data Protection Notice", "body": "<p>Ranhill SAJ Sdn Bhd (\u201cRanhill SAJ\u201d) is committed to protecting your personal data in accordance with the Personal Data Protection Act 2010 (\u201cPDPA\u201d). Data collected through KUNCI \u2014 your name, identification number, contact details, photograph, visit details and guard-post records \u2014 is used solely for visitor access management and site safety, disclosed only to the approver for your visit, your host and the guard post, and retained only for the period required by our security obligations. You may request access to or correction of your personal data via the KUNCI helpdesk.</p>"}
        },
    }

    # ---- Abu activity accounts -------------------------------------
    users = [
        {"id": "abu.visitor",     "name": "Abu Visitor",      "email": "abu.visitor@saj.com.my",     "dept": "",            "tel": "012-8000001", "flags": {"visitor": True}},
        {"id": "abu.approver1",   "name": "Abu Approver 1",   "email": "abu.approver1@saj.com.my",   "dept": "Operations",  "tel": "012-8000002", "flags": {"visitor": False, "approver": True}},
        {"id": "abu.approver2",   "name": "Abu Approver 2",   "email": "abu.approver2@saj.com.my",   "dept": "HSE",         "tel": "012-8000003", "flags": {"visitor": False, "approver": True}},
        {"id": "abu.guard",       "name": "Abu Guard",        "email": "abu.guard@saj.com.my",       "dept": "",            "tel": "012-8000004", "flags": {"visitor": False, "guard": True}},
        {"id": "abu.sysadmin",    "name": "Abu System Admin", "email": "abu.sysadmin@saj.com.my",    "dept": "Information Technology", "tel": "012-8000005", "flags": {"visitor": False, "approver": True, "admin": True}},
        {"id": "abu.superadmin",  "name": "Abu Super Admin",  "email": "abu.superadmin@saj.com.my",  "dept": "Information Technology", "tel": "012-8000006", "flags": {"visitor": False, "approver": True, "admin": True, "superadmin": True}},
    ]
    db["users"] = users

    db["guards"] = [{
        "id": "abu.guard",
        "name": "Abu Guard",
        "email": "abu.guard@saj.com.my",
        "loc": ABU_GUARD_LOC,
        "extraLocs": ["Semangar WTP", "HQ Johor Bahru"],
    }]

    # ST approver slots: Approver 1 / Approver 2 for each ST location.
    # Approver 1 approves first; Approver 2's queue opens after.
    st = [l for l in locations if l["st"]]
    db["st_approver_assignments"] = [
        {"user_id": "abu.approver1", "location_name": l["name"], "slot": "1"} for l in st
    ] + [
        {"user_id": "abu.approver2", "location_name": l["name"], "slot": "2"} for l in st
    ]
    # regular locations: Abu Approver 1 covers them all (single approver)
    db["loc_approvers"] = {l["name"]: "abu.approver1" for l in locations if not l["st"]}

    os.makedirs(DB_DIR, exist_ok=True)
    with open(DB_PATH, "w", encoding="utf-8") as f:
        json.dump(db, f, ensure_ascii=False, indent=1)
    print("seeded", DB_PATH)
    print("  employees:", len(employees))
    print("  locations:", len(locations), "| ST:", [l["name"] for l in st])
    print("  types:", types, "| districts:", districts)
    print("  departments:", len(departments), "| visit_types:", visit_types, "| purposes:", purposes)


if __name__ == "__main__":
    main()
