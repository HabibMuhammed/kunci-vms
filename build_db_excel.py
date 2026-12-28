# -*- coding: utf-8 -*-
"""Build the KUNCI VMS database dictionary workbook (tables, PK/FK, ER diagram)."""
import sys, os
XLSX_SKILL_DIR = r"C:\Users\MHMBDMB\.ilmucode\cli\plugins\cache\ilmu-plugins-official\document-skills\0.1.1\skills\xlsx"
for sub in [XLSX_SKILL_DIR, os.path.join(XLSX_SKILL_DIR, "templates")]:
    if sub not in sys.path:
        sys.path.insert(0, sub)
from base import *  # design tokens + helpers
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter
from openpyxl.drawing.image import Image as XLImage
from PIL import Image as PILImage, ImageDraw, ImageFont

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "VMS-Database-Dictionary.xlsx")

# ----------------------------------------------------------------------------
# Data model (derived from script.js / shell.js / page seeds)
# ----------------------------------------------------------------------------
TABLES = [
    # name, description, pk, [(fk_col, ref_table, ref_col), ...]
    ("users", "All accounts: visitors, staff, approvers, admins, system admins, super admins (role flags)", "id",
     [("dept", "department", "name")]),
    ("guards", "Guard accounts; each guard is assigned exactly one location", "id",
     [("email", "users", "email"), ("loc", "locations", "name")]),
    ("locations", "Visit locations (WTPs etc.) with Sasaran Tinggi (ST) flag", "location_id",
     [("type", "location_type", "name"), ("district", "district", "name")]),
    ("location_type", "Reference list: types of location (Configuration tab)", "name", []),
    ("district", "Reference list: districts (Configuration tab)", "name", []),
    ("department", "Reference list: departments (Operations, Engineering, Finance, HR, HSE)", "name", []),
    ("purpose", "Reference list: purposes of visit (Meeting, Site visit, ...) + free-text Other", "name", []),
    ("visit_type", "Reference list: types of visitor (School/University, Contractor, Government, SAJ/Group)", "name", []),
    ("visits", "Core entity: visit applications with approval and check-in lifecycle", "ref",
     [("visitor_email", "users", "email"), ("host", "users", "id"), ("location", "locations", "name"),
      ("dept", "department", "name"), ("type_of_visit", "visit_type", "name"), ("purpose", "purpose", "name"),
      ("approved_by", "users", "id"), ("approved_by_2", "users", "id"), ("rejected_by", "users", "id")]),
    ("visit_events", "Chronology / audit trail per visit (submitted, approved, scanned, checked in/out)", "event_id",
     [("visit_ref", "visits", "ref"), ("by", "users", "id")]),
    ("qr_passes", "QR pass issued per approved visit; scannable only at the pass location", "pass_id",
     [("visit_ref", "visits", "ref"), ("loc", "locations", "name")]),
    ("checkin_records", "Guard-performed check-in / checkout per visit", "record_id",
     [("visit_ref", "visits", "ref"), ("guard_email", "guards", "email")]),
    ("st_approver_assignments", "Dual-approver (Sasaran Tinggi) assignments: which user approves which ST location, slot 1 or 2", "assignment_id",
     [("user_id", "users", "id"), ("location_name", "locations", "name")]),
    ("helpdesk_tickets", "Helpdesk issues submitted by any user; resolved by admins", "ref",
     [("email", "users", "email"), ("resolver", "users", "id")]),
    ("audit_logs", "System-wide audit trail of key actions (approve, reject, check-in/out, ticket, role change)", "log_id",
     [("actor", "users", "id")]),
    ("policies", "Static content: Do & Don'ts (DnD) and PDPA notice acknowledged at application", "code", []),
]

# per-table field detail: table -> [(field, type, key, notes)]
FIELDS = {
    "users": [
        ("id", "varchar", "PK", "Account identifier, e.g. sample.visitor"),
        ("name", "varchar", "", "Full name"),
        ("email", "varchar", "UQ", "Sign-in identity (Google for visitor/guard, Entra ID for staff); @saj.com.my for internal"),
        ("dept", "varchar", "FK", "-> department.name"),
        ("mykad", "varchar", "", "National ID (read-only)"),
        ("tel", "varchar", "", "Phone number"),
        ("address", "varchar", "", "Address"),
        ("photo", "text", "", "Visitor photo (from application)"),
        ("is_visitor", "boolean", "", "Role flag"),
        ("is_guard", "boolean", "", "Role flag"),
        ("is_approver", "boolean", "", "Privilege flag"),
        ("is_admin", "boolean", "", "Privilege flag (implies approver)"),
        ("is_superadmin", "boolean", "", "Privilege flag, set only via Entra ID (read-only)"),
    ],
    "guards": [
        ("id", "varchar", "PK", "Guard identifier, e.g. sample.guard.a"),
        ("name", "varchar", "", "Guard name"),
        ("email", "varchar", "FK,UQ", "-> users.email (SAJ sign-in account)"),
        ("loc", "varchar", "FK", "-> locations.name; exactly ONE assigned location"),
    ],
    "locations": [
        ("location_id", "int", "PK", "Surrogate key (mockup keys by name)"),
        ("name", "varchar", "UQ", "Location name, e.g. WTP Sg Layang; renaming cascades to guard assignments"),
        ("type", "varchar", "FK", "-> location_type.name"),
        ("district", "varchar", "FK", "-> district.name"),
        ("st", "boolean", "", "Sasaran Tinggi: requires 2 approvers"),
        ("sort_order", "int", "", "Display order (reorderable in Configuration)"),
    ],
    "location_type": [("name", "varchar", "PK", "Type of location"), ("sort_order", "int", "", "Display order")],
    "district": [("name", "varchar", "PK", "District name"), ("sort_order", "int", "", "Display order")],
    "department": [("name", "varchar", "PK", "Department name"), ("sort_order", "int", "", "Display order")],
    "purpose": [("name", "varchar", "PK", "Purpose of visit; 'Other' allows free text on visit"), ("sort_order", "int", "", "Display order")],
    "visit_type": [("name", "varchar", "PK", "Type of visitor"), ("sort_order", "int", "", "Display order")],
    "visits": [
        ("ref", "varchar", "PK", "Reference no., e.g. KUNCI-DEMO-001"),
        ("status", "varchar", "", "pending | approved | rejected | checkedin | completed"),
        ("visitor_name", "varchar", "", "Visitor name"),
        ("mykad", "varchar", "", "Visitor MyKad"),
        ("visitor_email", "varchar", "FK", "-> users.email (visitor account)"),
        ("visitor_tel", "varchar", "", "Visitor phone"),
        ("visitor_address", "varchar", "", "Visitor address"),
        ("visitor_photo", "text", "", "Visitor photo"),
        ("visitor_org", "varchar", "", "Organisation / company / school"),
        ("type_of_visit", "varchar", "FK", "-> visit_type.name"),
        ("location", "varchar", "FK", "-> locations.name"),
        ("dept", "varchar", "FK", "-> department.name (department visited)"),
        ("host", "varchar", "FK", "-> users.id (person to visit)"),
        ("date_from", "date", "", "Visit start date"),
        ("date_to", "date", "", "Visit end date"),
        ("time_from", "time", "", "Visit window start"),
        ("time_to", "time", "", "Visit window end"),
        ("purpose", "varchar", "FK", "-> purpose.name (or free text when Other)"),
        ("ack_pdpa", "boolean", "", "PDPA notice acknowledged"),
        ("ack_dnd", "boolean", "", "Do & Don'ts policy acknowledged"),
        ("approved_by", "varchar", "FK", "-> users.id (Approver 1 / sole approver)"),
        ("approved_by_2", "varchar", "FK", "-> users.id (Approver 2, ST locations only)"),
        ("rejected_by", "varchar", "FK", "-> users.id"),
        ("remark", "varchar", "", "Rejection remark"),
        ("checked_in_at", "datetime", "", "Guard check-in time (within visit window)"),
        ("checked_out_at", "datetime", "", "Checkout time (pass return required)"),
        ("vehicle_photo", "text", "", "Vehicle photo at check-in"),
        ("submitted_at", "datetime", "", "Application submission time"),
    ],
    "visit_events": [
        ("event_id", "int", "PK", "Surrogate key"),
        ("visit_ref", "varchar", "FK", "-> visits.ref"),
        ("label", "varchar", "", "e.g. Visit submitted / Approved by Approver 1 / QR pass scanned / Checked in / Checked out"),
        ("ts", "datetime", "", "Event timestamp"),
        ("by", "varchar", "FK", "-> users.id (actor, when an account)"),
    ],
    "qr_passes": [
        ("pass_id", "int", "PK", "Surrogate key"),
        ("visit_ref", "varchar", "FK,UQ", "-> visits.ref (one pass per approved visit)"),
        ("loc", "varchar", "FK", "-> locations.name; pass scannable only at this location"),
        ("issued_at", "datetime", "", "Issued after final approval"),
    ],
    "checkin_records": [
        ("record_id", "int", "PK", "Surrogate key"),
        ("visit_ref", "varchar", "FK,UQ", "-> visits.ref"),
        ("guard_email", "varchar", "FK", "-> guards.email (guard who performed check-in)"),
        ("checkin_time", "datetime", "", "Enforced within visit window"),
        ("checkout_time", "datetime", "", "NULL until checkout"),
        ("vehicle_photo", "text", "", "Vehicle photo"),
        ("pass_returned", "boolean", "", "Required true before checkout"),
    ],
    "st_approver_assignments": [
        ("assignment_id", "int", "PK", "Surrogate key"),
        ("user_id", "varchar", "FK", "-> users.id"),
        ("location_name", "varchar", "FK", "-> locations.name (ST-flagged locations only)"),
        ("slot", "char", "", "'1' = Approver 1, '2' = Approver 2; unique per (location, slot); slots must differ"),
    ],
    "helpdesk_tickets": [
        ("ref", "varchar", "PK", "Ticket ref, e.g. KUNCI-DEMO-101"),
        ("email", "varchar", "FK", "-> users.email (submitter)"),
        ("detail", "text", "", "Issue description"),
        ("submitted_at", "datetime", "", "Submission time"),
        ("status", "varchar", "", "open | resolved"),
        ("resolved_at", "datetime", "", "NULL while open"),
        ("resolver", "varchar", "FK", "-> users.id (admin who resolved)"),
        ("remark", "varchar", "", "Resolution remark"),
    ],
    "audit_logs": [
        ("log_id", "int", "PK", "Surrogate key"),
        ("ts", "datetime", "", "Action timestamp"),
        ("actor", "varchar", "FK", "-> users.id"),
        ("action", "varchar", "", "approved | rejected | checkin | checkout | ticket | role"),
        ("detail", "varchar", "", "Related visit ref / ticket ref / role change"),
    ],
    "policies": [
        ("code", "varchar", "PK", "'dnd' (Do & Don'ts) or 'pdpa'"),
        ("title", "varchar", "", "Display title"),
        ("body", "text", "", "Notice content (HTML)"),
    ],
}

# role -> [(page, purpose, tables used)]
ROLES = [
    ("Visitor", [
        ("login.html", "Sign in via Google", ["users"]),
        ("visitor-dashboard.html", "Visitor landing page", ["visits", "qr_passes"]),
        ("visitor-new-visit.html", "New visit application wizard (location, dept, host, dates, purpose, PDPA/DnD acknowledgement)", ["visits", "locations", "location_type", "district", "department", "purpose", "visit_type", "users", "policies"]),
        ("visitor-my-visit.html", "My visit applications, status, chronology, QR pass", ["visits", "visit_events", "qr_passes"]),
        ("visitor-my-account.html", "Maintain personal profile", ["users"]),
        ("helpdesk.html", "Submit / track helpdesk tickets", ["helpdesk_tickets"]),
    ]),
    ("Guard", [
        ("guard-checkin.html", "Scan QR pass and check visitors in (location-gated)", ["visits", "qr_passes", "checkin_records", "guards", "locations"]),
        ("guard-visits.html", "Today's visits at assigned post; checkout with pass-return", ["visits", "checkin_records"]),
        ("guard-visit-history.html", "Past check-ins/outs at the assigned post", ["visits", "checkin_records"]),
    ]),
    ("Staff / Approver", [
        ("staff-dashboard.html", "Staff landing page", ["visits"]),
        ("staff-new-visit.html", "Apply for a visit on behalf of a visitor", ["visits", "locations", "location_type", "district", "department", "purpose", "visit_type", "users"]),
        ("staff-my-visit.html", "Own submitted visits with chronology", ["visits", "visit_events"]),
        ("staff-approvals.html", "Approve/reject pending requests (approver-only)", ["visits", "users", "st_approver_assignments"]),
        ("staff-visits.html", "All visit submissions + CSV export (approver-only / super-admin View Submissions)", ["visits", "visit_events"]),
        ("staff-my-account.html", "Maintain staff profile", ["users"]),
        ("helpdesk.html", "Helpdesk tickets", ["helpdesk_tickets"]),
    ]),
    ("System Admin", [
        ("systemadmin-users.html", "Manage user accounts and privileges", ["users", "department"]),
        ("superadmin-workflow.html", "View approval workflow configuration (shared)", ["locations", "st_approver_assignments", "users"]),
        ("admin-audit.html", "Audit trail with filters and CSV export (shared)", ["audit_logs"]),
    ]),
    ("Super Admin", [
        ("superadmin-users.html", "Manage all users; approver/admin toggles; ST approver assignment", ["users", "st_approver_assignments", "locations", "department"]),
        ("superadmin-guards.html", "Guard Management: create/edit/delete guards, assign location", ["guards", "locations"]),
        ("superadmin-configuration.html", "Configuration: locations, location types, districts (shared dataset)", ["locations", "location_type", "district", "guards"]),
        ("superadmin-workflow.html", "Dual-approver (ST) workflow setup", ["locations", "st_approver_assignments", "users"]),
        ("staff-visits.html", "Visit Submissions view", ["visits"]),
        ("admin-audit.html", "Audit trail", ["audit_logs"]),
        ("admin-tickets.html", "Resolve helpdesk tickets", ["helpdesk_tickets", "users"]),
    ]),
]

# relationships: (from_table.col -> to_table.col, cardinality)
RELS = [
    ("users", "dept", "department", "name", "N:1"),
    ("guards", "email", "users", "email", "1:1"),
    ("guards", "loc", "locations", "name", "N:1"),
    ("locations", "type", "location_type", "name", "N:1"),
    ("locations", "district", "district", "name", "N:1"),
    ("visits", "visitor_email", "users", "email", "N:1"),
    ("visits", "host", "users", "id", "N:1"),
    ("visits", "location", "locations", "name", "N:1"),
    ("visits", "dept", "department", "name", "N:1"),
    ("visits", "type_of_visit", "visit_type", "name", "N:1"),
    ("visits", "purpose", "purpose", "name", "N:1"),
    ("visits", "approved_by", "users", "id", "N:1"),
    ("visits", "approved_by_2", "users", "id", "N:1"),
    ("visits", "rejected_by", "users", "id", "N:1"),
    ("visit_events", "visit_ref", "visits", "ref", "N:1"),
    ("visit_events", "by", "users", "id", "N:1"),
    ("qr_passes", "visit_ref", "visits", "ref", "1:1"),
    ("qr_passes", "loc", "locations", "name", "N:1"),
    ("checkin_records", "visit_ref", "visits", "ref", "1:1"),
    ("checkin_records", "guard_email", "guards", "email", "N:1"),
    ("st_approver_assignments", "user_id", "users", "id", "N:1"),
    ("st_approver_assignments", "location_name", "locations", "name", "N:1"),
    ("helpdesk_tickets", "email", "users", "email", "N:1"),
    ("helpdesk_tickets", "resolver", "users", "id", "N:1"),
    ("audit_logs", "actor", "users", "id", "N:1"),
]

# ----------------------------------------------------------------------------
# ER diagram image (Pillow)
# ----------------------------------------------------------------------------
DARK, MID, LIGHT, GREY, WHITE = (27, 42, 74), (214, 228, 240), (247, 247, 245), (140, 138, 132), (255, 255, 255)
RED, GREEN, AMBER = (192, 57, 43), (27, 125, 70), (212, 130, 10)

def load_font(size, bold=False):
    for name in (["segoeuib.ttf", "segoeui.ttf"] if bold else ["segoeui.ttf", "arial.ttf"]):
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            pass
    return ImageFont.load_default()

def _fit(draw, text, font, maxw):
    if draw.textlength(text, font=font) <= maxw:
        return text
    while len(text) > 1 and draw.textlength(text + "…", font=font) > maxw:
        text = text[:-1]
    return text + "…"

def _wrap(draw, text, font, maxw):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if draw.textlength(t, font=font) <= maxw:
            cur = t
        else:
            if cur: lines.append(cur)
            cur = w
    if cur: lines.append(cur)
    return lines or [""]

class Box:
    def __init__(self, x, y, w, title, rows, header_fill, colw=170):
        self.x, self.y, self.w, self.title, self.rows, self.hf = x, y, w, title, rows, header_fill
        self.rowh, self.titleh = 19, 26
        self.h = self.titleh + len(rows) * self.rowh + 8
        self.colw = colw
        self.port_y = {}
        for i, (fname, ftype, key, _) in enumerate(rows):
            self.port_y[fname] = y + self.titleh + i * self.rowh + self.rowh // 2

    def draw(self, d):
        d.rounded_rectangle([self.x, self.y, self.x + self.w, self.y + self.h], radius=6,
                            fill=WHITE, outline=DARK, width=2)
        d.rounded_rectangle([self.x, self.y, self.x + self.w, self.y + self.titleh + 2], radius=6,
                            fill=self.hf, outline=DARK, width=2)
        d.rectangle([self.x, self.y + self.titleh - 6, self.x + self.w, self.y + self.titleh + 2], fill=self.hf)
        tf = load_font(13, bold=True)
        d.text((self.x + self.w / 2, self.y + self.titleh / 2 + 1), self.title, font=tf, fill=WHITE, anchor="mm")
        fb, fk = load_font(11), load_font(11, bold=True)
        for i, (fname, ftype, key, _) in enumerate(self.rows):
            yy = self.y + self.titleh + i * self.rowh
            col = DARK if key else (60, 60, 60)
            f = fk if key else fb
            prefix = {"PK": "PK ", "FK": "FK ", "FK,UQ": "FK ", "UQ": "UQ ", "PK,UQ": "PK "}.get(key, "")
            d.text((self.x + 10, yy + self.rowh / 2), prefix + fname, font=f, fill=col, anchor="lm")
            d.text((self.x + self.w - 10, yy + self.rowh / 2), _fit(d, ftype, load_font(10), 60),
                   font=load_font(10), fill=GREY, anchor="rm")

# layout: 4 columns of boxes
T = {name: (name, pk, fks, desc) for name, pk, fks, desc in TABLES}
def rows_of(t, limit=None):
    r = FIELDS.get(t, [])
    return r if limit is None else r[:limit]

COLS = [
    # col x, boxes
    40, [
        Box(0, 0, 240, "users", rows_of("users"), DARK),
        Box(0, 0, 230, "department", rows_of("department"), MID),
        Box(0, 0, 230, "visit_type", rows_of("visit_type"), MID),
        Box(0, 0, 230, "purpose", rows_of("purpose"), MID),
        Box(0, 0, 230, "location_type", rows_of("location_type"), MID),
        Box(0, 0, 230, "district", rows_of("district"), MID),
    ],
]
def build_diagram(path):
    # fixed layout
    W, H = 1780, 1560
    img = PILImage.new("RGB", (W, H), WHITE)
    d = ImageDraw.Draw(img)

    boxes = {}
    def place(key, x, y, w, title, rows, hf):
        b = Box(x, y, w, title, rows, hf)
        boxes[key] = b
        return b

    full = {k: FIELDS.get(k, []) for k in FIELDS}
    # Column 1: users + reference tables
    place("users", 30, 60, 250, "users", full["users"], DARK)
    place("department", 30, 700, 220, "department", full["department"], MID)
    place("visit_type", 30, 790, 220, "visit_type", full["visit_type"], MID)
    place("purpose", 30, 880, 220, "purpose", full["purpose"], MID)
    place("location_type", 30, 970, 220, "location_type", full["location_type"], MID)
    place("district", 30, 1050, 220, "district", full["district"], MID)
    place("policies", 30, 1150, 220, "policies", full["policies"], MID)

    # Column 2: guards, locations, st assignments
    place("guards", 400, 60, 250, "guards", full["guards"], DARK)
    place("locations", 400, 260, 250, "locations", full["locations"], DARK)
    place("st_assign", 400, 520, 260, "st_approver_assignments", full["st_approver_assignments"], DARK)

    # Column 3: visits
    place("visits", 800, 60, 260, "visits", full["visits"], (13, 27, 42))

    # Column 4: children of visits + tickets/audit
    place("visit_events", 1230, 60, 250, "visit_events", full["visit_events"], DARK)
    place("qr_passes", 1230, 220, 250, "qr_passes", full["qr_passes"], DARK)
    place("checkin", 1230, 380, 250, "checkin_records", full["checkin_records"], DARK)
    place("tickets", 1230, 600, 250, "helpdesk_tickets", full["helpdesk_tickets"], DARK)
    place("audit", 1230, 830, 250, "audit_logs", full["audit_logs"], DARK)

    for b in boxes.values():
        b.draw(d)

    lf = load_font(10, bold=True)
    def edge(fk, fcol, tcol, label, color):
        b1, b2 = boxes[fk[0]], boxes[fk[1]]
        # from right side of child? Simplest: draw orthogonal connector from b1 port to b2 port
        x1 = b1.x + b1.w if b1.x < b2.x else b1.x
        y1 = b1.y + b1.port_y[fcol]
        x2 = b2.x if b1.x < b2.x else b2.x + b2.w
        y2 = b2.y + b2.port_y[tcol]
        midx = (x1 + x2) // 2
        pts = [(x1, y1), (midx, y1), (midx, y2), (x2, y2)]
        d.line(pts, fill=color, width=2)
        r = 4
        d.ellipse([x1 - r, y1 - r, x1 + r, y1 + r], fill=color)   # child side dot (many)
        # crow's foot tick at parent side (one)
        d.line([(x2 - 10, y2 - 6), (x2, y2), (x2 - 10, y2 + 6)], fill=color, width=2)
        d.text((midx, (y1 + y2) // 2), label, font=lf, fill=color,
               anchor="mm", stroke_width=2, stroke_fill=WHITE)

    U, L = DARK, (100, 100, 100)
    V = GREEN
    edge(("users", "department"), "dept", "name", "N:1", L)
    edge(("guards", "users"), "email", "email", "1:1", L)
    edge(("guards", "locations"), "loc", "name", "N:1", L)
    edge(("locations", "location_type"), "type", "name", "N:1", L)
    edge(("locations", "district"), "district", "name", "N:1", L)
    edge(("visits", "users"), "visitor_email", "email", "N:1", V)
    edge(("visits", "users"), "host", "id", "N:1", V)
    edge(("visits", "locations"), "location", "name", "N:1", V)
    edge(("visits", "department"), "dept", "name", "N:1", L)
    edge(("visits", "visit_type"), "type_of_visit", "name", "N:1", L)
    edge(("visits", "purpose"), "purpose", "name", "N:1", L)
    edge(("visit_events", "visits"), "visit_ref", "ref", "N:1", V)
    edge(("visit_events", "users"), "by", "id", "N:1", L)
    edge(("qr_passes", "visits"), "visit_ref", "ref", "1:1", V)
    edge(("qr_passes", "locations"), "loc", "name", "N:1", L)
    edge(("checkin", "visits"), "visit_ref", "ref", "1:1", V)
    edge(("checkin", "guards"), "guard_email", "email", "N:1", L)
    edge(("st_assign", "users"), "user_id", "id", "N:1", L)
    edge(("st_assign", "locations"), "location_name", "name", "N:1", L)
    edge(("tickets", "users"), "email", "email", "N:1", L)
    edge(("tickets", "users"), "resolver", "id", "N:1", L)
    edge(("audit", "users"), "actor", "id", "N:1", L)

    # title + legend
    d.text((W // 2, 24), "KUNCI Visitor Management System — Entity Relationship Diagram",
           font=load_font(20, bold=True), fill=DARK, anchor="mm")
    lx, ly = 40, H - 60
    d.ellipse([lx, ly - 4, lx + 8, ly + 4], fill=DARK)
    d.text((lx + 14, ly), "dot = many side,  crow's foot = one side", font=load_font(11), fill=(60, 60, 60), anchor="lm")
    d.line([(lx + 340, ly), (lx + 390, ly)], fill=GREEN, width=2)
    d.text((lx + 398, ly), "core visit flow", font=load_font(11), fill=(60, 60, 60), anchor="lm")
    d.line([(lx + 530, ly), (lx + 580, ly)], fill=(100, 100, 100), width=2)
    d.text((lx + 588, ly), "reference / supporting link", font=load_font(11), fill=(60, 60, 60), anchor="lm")
    img.save(path)
    return path

diagram_png = build_diagram(os.path.join(os.path.dirname(OUT), "_er_diagram.png"))

# ----------------------------------------------------------------------------
# Workbook
# ----------------------------------------------------------------------------
wb = Workbook()

def write_table(ws, title, headers, rows, widths=None, caption=None):
    last_col = len(headers) + 1
    setup_sheet(ws, title=title, last_col=last_col)
    for ci, h in enumerate(headers, start=2):
        ws.cell(row=4, column=ci, value=h)
    style_header_row(ws, row_num=4, col_start=2, col_end=last_col)
    for i, row in enumerate(rows):
        rn = 5 + i
        for ci, v in enumerate(row, start=2):
            ws.cell(row=rn, column=ci, value=v)
        style_data_row(ws, row_num=rn, col_start=2, col_end=last_col, row_index=i)
    end = 5 + len(rows)
    if caption:
        c = ws.cell(row=end + 1, column=2, value=caption)
        c.font = font_caption()
    auto_fit_columns(ws, min_width=8, max_width=46, header_row=4, data_start_row=5)
    auto_fit_row_heights(ws, header_row=4, data_start_row=5)
    ws.freeze_panes = "C5"
    return end

# Sheet 1: Overview — role / page / tables
ws = wb.active
ws.title = "Overview"
ov_rows = []
for role, pages in ROLES:
    for page, purpose, tabs in pages:
        ov_rows.append([role, page, purpose, ", ".join(tabs)])
write_table(ws, "KUNCI VMS — Roles, Pages & Database Usage", ["Role", "Page", "Purpose", "Tables used"], ov_rows,
            caption="Source: mockup pages, script.js and shell.js (role navigation). Shared pages (login, index, helpdesk) serve all roles.")

# Sheet 2: Database list — table, PK, FK
ws2 = wb.create_sheet("Database List")
dl_rows = []
for name, desc, pk, fks in TABLES:
    fk_txt = "; ".join(f"{c} → {t}.{rc}" for c, t, rc in fks) if fks else "—"
    dl_rows.append([name, desc, pk, fk_txt])
write_table(ws2, "Database Tables — Primary & Foreign Keys", ["Table", "Description", "Primary Key", "Foreign Key(s)"], dl_rows,
            caption=f"{len(TABLES)} tables derived from the mockup data structures (localStorage datasets, seed objects and form fields).")

# Sheet 3: Table details (all fields)
ws3 = wb.create_sheet("Table Fields")
fd_rows = []
for name, desc, pk, fks in TABLES:
    for fname, ftype, key, note in FIELDS.get(name, []):
        fd_rows.append([name, fname, ftype, key if key else "", note])
write_table(ws3, "Field-Level Data Dictionary", ["Table", "Field", "Type", "Key", "Notes"], fd_rows)

# Sheet 4: Relationships
ws4 = wb.create_sheet("Relationships")
rel_rows = [[f"{a}.{b}", f"{c}.{dd}", card] for a, b, c, dd, card in RELS]
write_table(ws4, "Foreign-Key Relationships", ["Child (FK side)", "Parent (referenced)", "Cardinality"], rel_rows)

# Sheet 5: ER diagram
ws5 = wb.create_sheet("ER Diagram")
ws5.sheet_view.showGridLines = False
ws5["B2"] = "Database Diagram (Entity Relationship)"
ws5["B2"].font = font_title()
ws5.row_dimensions[2].height = 32
pil = PILImage.open(diagram_png)
scale = 0.62
iw, ih = int(pil.width * scale), int(pil.height * scale)
pil = pil.resize((iw, ih), PILImage.LANCZOS)
pil.save(diagram_png)
img = XLImage(diagram_png)
img.width, img.height = iw, ih
ws5.add_image(img, "B4")

wb.properties.creator = "ILMUcode"
wb.save(OUT)
print("saved", OUT)
