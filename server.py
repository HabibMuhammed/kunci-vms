# -*- coding: utf-8 -*-
"""
KUNCI VMS working prototype — local application server (stdlib only).

· Serves the mockup UI from this folder (http://localhost:8787)
· JSON file database at db/vms.json (seeded by seed_db.py)
· Photos saved to  "visitor picture/<Visit ID>.jpg"  (visitor camera)
                   "visitor evidence picture/<Visit ID>.jpg"  (guard camera)
· Real QR passes rendered via segno (GET /api/visits/<ref>/qr.png)

Run:  python server.py      →  open http://localhost:8787/login.html
"""
import base64
import json
import os
import re
import threading
import uuid
from datetime import datetime
from http import cookies
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

import segno

HERE = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(HERE, "db", "vms.json")
VISITOR_PHOTO_DIR = os.path.join(HERE, "visitor picture")
EVIDENCE_PHOTO_DIR = os.path.join(HERE, "visitor evidence picture")
PORT = 8787

MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]

LOCK = threading.Lock()
DB = None
SESSIONS = {}  # sid -> user_id (in-memory; prototype)


def now():
    return datetime.now()


def stamp(dt=None):
    d = dt or now()
    return "%02d %s %d · %02d:%02d" % (d.day, MONTHS[d.month - 1], d.year, d.hour, d.minute)


def iso(dt=None):
    return (dt or now()).strftime("%Y-%m-%dT%H:%M:%S")


def date_disp(iso_date):
    """'2026-11-17' → '17 Nov 2026'"""
    try:
        d = datetime.strptime(iso_date, "%Y-%m-%d")
        return "%02d %s %d" % (d.day, MONTHS[d.month - 1], d.year)
    except Exception:
        return iso_date or ""


def load_db():
    global DB
    with open(DB_PATH, "r", encoding="utf-8") as f:
        DB = json.load(f)


def save_db():
    with open(DB_PATH, "w", encoding="utf-8") as f:
        json.dump(DB, f, ensure_ascii=False, indent=1)


def next_ref():
    DB["counters"]["visit"] += 1
    return "KUNCI-%s-%03d" % (now().strftime("%Y%m"), DB["counters"]["visit"])


def user_by_id(uid):
    return next((u for u in DB["users"] if u["id"] == uid), None)


def user_by_email(email):
    return next((u for u in DB["users"] if u["email"].lower() == (email or "").lower()), None)


def guard_by_email(email):
    return next((g for g in DB["guards"] if g["email"].lower() == (email or "").lower()), None)


def loc_by_name(name):
    return next((l for l in DB["locations"] if l["name"] == name), None)


def is_st(loc_name):
    l = loc_by_name(loc_name)
    return bool(l and l.get("st"))


def st_slot_holder(loc_name, slot):
    a = next((x for x in DB["st_approver_assignments"]
              if x["location_name"] == loc_name and x["slot"] == slot), None)
    return a["user_id"] if a else None


def st_pair(loc_name):
    return {"1": st_slot_holder(loc_name, "1"), "2": st_slot_holder(loc_name, "2")}


def loc_approver(loc_name):
    return DB["loc_approvers"].get(loc_name, "")


def add_event(visit_ref, label, by="", detail=""):
    DB["counters"]["event"] += 1
    DB["visit_events"].append({
        "event_id": DB["counters"]["event"],
        "visit_ref": visit_ref,
        "label": label,
        "ts": iso(),
        "ts_disp": stamp(),
        "by": by,
        "detail": detail,
    })


def add_audit(actor, action, detail):
    DB["counters"]["audit"] += 1
    DB["audit_logs"].append({
        "log_id": DB["counters"]["audit"],
        "ts": iso(), "ts_disp": stamp(),
        "actor": actor, "action": action, "detail": detail,
    })


def notify(user_email, icon, title, body):
    if not user_by_email(user_email):
        return
    DB["counters"]["notif"] += 1
    DB["notifications"].append({
        "id": "n%d" % DB["counters"]["notif"],
        "user": user_email,
        "icon": icon, "title": title, "body": body,
        "ts": iso(), "ts_disp": stamp(), "read": False,
    })


def notify_approvers(visit, icon, title, body):
    """Notify the human(s) who must act next on this visit."""
    loc = visit["location"]
    if is_st(loc):
        if not visit.get("approved_by"):
            uid = st_slot_holder(loc, "1")
        else:
            uid = st_slot_holder(loc, "2")
        if uid:
            u = user_by_id(uid)
            if u:
                notify(u["email"], icon, title, body)
    else:
        uid = loc_approver(loc)
        if uid:
            u = user_by_id(uid)
            if u:
                notify(u["email"], icon, title, body)


def save_photo(dataurl, directory, filename):
    """Decode a dataURL and write it as a JPEG into `directory`."""
    m = re.match(r"^data:image/(png|jpeg|jpg);base64,(.*)$", dataurl or "", re.S)
    if not m:
        raise ValueError("not an image data URL")
    os.makedirs(directory, exist_ok=True)
    path = os.path.join(directory, filename)
    with open(path, "wb") as f:
        f.write(base64.b64decode(m.group(2)))
    return "/photos/%s/%s" % ("visitor" if directory == VISITOR_PHOTO_DIR else "evidence", filename)


def visit_dict(v, for_guard=False):
    """Serialize a visit row for the frontend."""
    loc = loc_by_name(v["location"]) or {}
    evs = [e for e in DB["visit_events"] if e["visit_ref"] == v["ref"]]
    evs.sort(key=lambda e: e["event_id"])
    host = next((e for e in DB["employees"] if e["email"] == v.get("host")), None)
    host_name = host["name"] if host else (v.get("host") or "")
    approver1 = user_by_id(v.get("approved_by") or "")
    approver2 = user_by_id(v.get("approved_by_2") or "")
    rejected_by = user_by_id(v.get("rejected_by") or "")
    d = {
        "ref": v["ref"],
        "status": v["status"],
        "visitor_name": v["visitor_name"],
        "visitor_email": v["visitor_email"],
        "mykad": v.get("mykad", ""),
        "tel": v.get("visitor_tel", ""),
        "address": v.get("visitor_address", ""),
        "org": v.get("visitor_org", ""),
        "type_specify": v.get("type_specify", ""),
        "type_of_visit": v.get("type_of_visit", ""),
        "location": v["location"],
        "loc_type": loc.get("type", ""),
        "loc_district": loc.get("district", ""),
        "st": is_st(v["location"]),
        "dept": v.get("dept", ""),
        "host": host_name,
        "host_email": v.get("host", ""),
        "date_from": v.get("date_from", ""),
        "date_to": v.get("date_to", ""),
        "date_disp": date_disp(v.get("date_from", "")),
        "time_from": v.get("time_from", ""),
        "time_to": v.get("time_to", ""),
        "purpose": v.get("purpose", ""),
        "submitted_disp": v.get("submitted_disp", ""),
        "submitted_at": v.get("submitted_at", ""),
        "approved_by": approver1["name"] if approver1 else "",
        "approved_by_2": approver2["name"] if approver2 else "",
        "rejected_by": rejected_by["name"] if rejected_by else "",
        "remark": v.get("remark", ""),
        "checked_in_disp": v.get("checked_in_disp", ""),
        "checked_out_disp": v.get("checked_out_disp", ""),
        "has_visitor_photo": os.path.exists(os.path.join(VISITOR_PHOTO_DIR, v["ref"] + ".jpg")),
        "has_evidence_photo": os.path.exists(os.path.join(EVIDENCE_PHOTO_DIR, v["ref"] + ".jpg")),
        "events": [{"label": e["label"], "ts": e["ts_disp"], "by": e["by"], "detail": e["detail"]} for e in evs],
    }
    if for_guard:
        d["guard_window"] = "%s – %s" % (v.get("time_from", ""), v.get("time_to", ""))
    return d


# ---------------------------------------------------------------- handlers

def api_session_POST(body, sess):
    role = body.get("role", "visitor")
    mapping = {
        "visitor": "abu.visitor",
        "staff": "abu.approver1",
        "approver1": "abu.approver1",
        "approver2": "abu.approver2",
        "systemadmin": "abu.sysadmin",
        "superadmin": "abu.superadmin",
        "guard": "abu.guard",
    }
    uid = mapping.get(role, "abu.visitor")
    u = user_by_id(uid)
    sid = uuid.uuid4().hex
    SESSIONS[sid] = uid
    return {"user": public_user(u), "role": role, "sid": sid}, {"Set-Cookie": "kunci_sid=%s; Path=/; SameSite=Lax" % sid}


def public_user(u):
    g = guard_by_email(u["email"]) if u["flags"].get("guard") else None
    return {
        "id": u["id"], "name": u["name"], "email": u["email"],
        "dept": u.get("dept", ""), "tel": u.get("tel", ""),
        "flags": u["flags"],
        "guard": g,
    }


def api_session_GET(sess):
    uid = SESSIONS.get(sess)
    u = user_by_id(uid) if uid else None
    if not u:
        return {"user": None}
    return {"user": public_user(u)}


def api_session_DELETE(body, sess):
    SESSIONS.pop(sess, None)
    return {"ok": True}


def api_config_GET(body, sess):
    return {
        "location_type": DB["location_type"],
        "district": DB["district"],
        "locations": DB["locations"],
        "department": DB["department"],
        "purpose": DB["purpose"],
        "visit_type": DB["visit_type"],
        "st_assignments": DB["st_approver_assignments"],
        "loc_approvers": DB["loc_approvers"],
    }


CFG_MAP = {
    "location-type": "location_type",
    "district": "district",
    "department": "department",
    "purpose": "purpose",
    "visit-type": "visit_type",
}


def api_config_add(list_id, body, sess):
    name = (body.get("name") or "").strip()
    if not name:
        return err("Name is required")
    if list_id == "location":
        if loc_by_name(name):
            return err("A location named %s already exists" % name)
        DB["locations"].append({
            "name": name, "raw": name,
            "type": body.get("type") or "HQ",
            "district": body.get("district") or "HQ",
            "st": bool(body.get("st")),
        })
    elif list_id in CFG_MAP:
        if name in DB[CFG_MAP[list_id]]:
            return err("'%s' already exists" % name)
        DB[CFG_MAP[list_id]].append(name)
    else:
        return err("Unknown list")
    save_db()
    add_audit(sess_user(sess), "role", "Configuration — added %s (%s)" % (name, list_id))
    return {"ok": True}


def api_config_rename(list_id, body, sess):
    old = body.get("old") or ""
    name = (body.get("name") or "").strip()
    if not name:
        return err("Name is required")
    if list_id == "location":
        l = loc_by_name(old)
        if not l:
            return err("Location not found")
        old_name = l["name"]
        l["name"] = name
        l["type"] = body.get("type") or l["type"]
        l["district"] = body.get("district") or l["district"]
        l["st"] = bool(body.get("st"))
        # cascade renames: guards, approver assignments, visits keep working
        for g in DB["guards"]:
            if g["loc"] == old_name:
                g["loc"] = name
            g["extraLocs"] = [name if x == old_name else x for x in g.get("extraLocs", [])]
        for a in DB["st_approver_assignments"]:
            if a["location_name"] == old_name:
                a["location_name"] = name
        if old_name in DB["loc_approvers"]:
            DB["loc_approvers"][name] = DB["loc_approvers"].pop(old_name)
    elif list_id in CFG_MAP:
        arr = DB[CFG_MAP[list_id]]
        if old not in arr:
            return err("Item not found")
        idx = arr.index(old)
        arr[idx] = name
        if list_id == "location-type":
            for l in DB["locations"]:
                if l["type"] == old:
                    l["type"] = name
        if list_id == "district":
            for l in DB["locations"]:
                if l["district"] == old:
                    l["district"] = name
        if list_id == "department":
            for e in DB["employees"]:
                if e["dept"] == old:
                    e["dept"] = name
    save_db()
    return {"ok": True}


def api_config_delete(list_id, body, sess):
    name = body.get("name") or ""
    if list_id == "location":
        if any(g["loc"] == name or name in g.get("extraLocs", []) for g in DB["guards"]):
            return err("Cannot remove %s — a guard is still assigned to it" % name)
        DB["locations"] = [l for l in DB["locations"] if l["name"] != name]
        DB["loc_approvers"].pop(name, None)
        DB["st_approver_assignments"] = [a for a in DB["st_approver_assignments"] if a["location_name"] != name]
    elif list_id in CFG_MAP:
        arr = DB[CFG_MAP[list_id]]
        if name in arr:
            arr.remove(name)
    save_db()
    return {"ok": True}


def api_config_reorder(list_id, body, sess):
    frm, to = body.get("from"), body.get("to")
    arr = None
    if list_id == "location":
        arr = DB["locations"]
        key = "name"
    elif list_id in CFG_MAP:
        arr = DB[CFG_MAP[list_id]]
        key = None
    if arr is None or frm is None or to is None:
        return err("Bad reorder request")
    frm, to = int(frm), int(to)
    if not (0 <= frm < len(arr) and 0 <= to < len(arr)):
        return err("Out of range")
    item = arr.pop(frm)
    arr.insert(to, item)
    save_db()
    return {"ok": True}


def api_employees_GET(qs, sess):
    dept = (qs.get("dept") or [""])[0]
    q = (qs.get("q") or [""])[0].lower()
    limit = int((qs.get("limit") or ["80"])[0])
    emps = DB["employees"]
    if dept:
        emps = [e for e in emps if e["dept"] == dept]
    if q:
        emps = [e for e in emps if q in e["name"].lower() or q in e["email"].lower()]
    return {"employees": emps[:limit], "total": len(emps)}


def api_visits_GET(qs, sess):
    uid = SESSIONS.get(sess)
    u = user_by_id(uid)
    scope = (qs.get("scope") or ["mine"])[0]
    status = (qs.get("status") or [""])[0]
    visits = DB["visits"]
    if scope == "mine":
        visits = [v for v in visits if v["visitor_email"] == u["email"]]
    elif scope == "approvals":
        # prototype: any signed-in user works the approval queue; ST chain
        # state decides which approval step a visit is waiting on
        visits = [v for v in visits if v["status"] == "pending"]
    elif scope == "all-history":
        # decided visits (approved / rejected) for the approvals history
        visits = [v for v in visits if v["status"] in ("approved", "rejected", "onsite", "completed")]
    elif scope == "guard":
        visits = [v for v in visits if v["status"] in ("approved", "onsite")]
    elif scope == "history-guard":
        visits = [v for v in visits if v["status"] == "completed"]
    if status:
        visits = [v for v in visits if v["status"] == status]
    visits = sorted(visits, key=lambda v: v.get("submitted_at", ""), reverse=True)
    return {"visits": [visit_dict(v, for_guard=scope.startswith("guard")) for v in visits]}


def api_visits_GET_one(ref, sess):
    v = next((x for x in DB["visits"] if x["ref"] == ref), None)
    if not v:
        return err("Visit not found", 404)
    return {"visit": visit_dict(v)}


def api_visits_POST(body, sess):
    u = sess_user(sess) or user_by_id("abu.visitor")
    required = ["location", "dept", "host", "date_from", "date_to", "time_from", "time_to", "purpose", "type_of_visit"]
    for k in required:
        if not body.get(k):
            return err("Missing field: " + k)
    if not loc_by_name(body["location"]):
        return err("Unknown location")
    ref = next_ref()
    v = {
        "ref": ref,
        "status": "pending",
        "visitor_name": body.get("visitor_name") or u["name"],
        "visitor_email": u["email"],
        "mykad": body.get("mykad", ""),
        "visitor_tel": body.get("visitor_tel", u.get("tel", "")),
        "visitor_address": body.get("visitor_address", ""),
        "visitor_org": body.get("visitor_org", ""),
        "type_specify": body.get("type_specify", ""),
        "type_of_visit": body["type_of_visit"],
        "location": body["location"],
        "dept": body["dept"],
        "host": body["host"],
        "date_from": body["date_from"],
        "date_to": body["date_to"],
        "time_from": body["time_from"],
        "time_to": body["time_to"],
        "purpose": body["purpose"],
        "ack_pdpa": bool(body.get("ack_pdpa")),
        "ack_dnd": bool(body.get("ack_dnd")),
        "submitted_at": iso(),
        "submitted_disp": stamp(),
    }
    DB["visits"].append(v)
    # visitor photo from the application camera → visitor picture/<ref>.jpg
    if body.get("photo"):
        try:
            save_photo(body["photo"], VISITOR_PHOTO_DIR, ref + ".jpg")
        except ValueError as e:
            return err(str(e))
    add_event(ref, "Visit application submitted", u["name"], "Via web")
    add_audit(u["id"], "submitted", ref + " · " + v["location"])
    notify_approvers(v, "new", "New visit awaiting approval",
                     "%s · %s · %s, %s" % (ref, v["visitor_name"], date_disp(v["date_from"]), v["time_from"] + " – " + v["time_to"]))
    notify(u["email"], "info", "Visit submitted",
           "%s · %s — waiting for approval" % (ref, v["location"]))
    save_db()
    return {"visit": visit_dict(v)}


def api_approve(ref, body, sess):
    u = sess_user(sess)
    v = next((x for x in DB["visits"] if x["ref"] == ref), None)
    if not v:
        return err("Visit not found", 404)
    if v["status"] != "pending":
        return err("Visit is not pending")
    loc = v["location"]
    if is_st(loc):
        if not v.get("approved_by"):
            slot_uid = st_slot_holder(loc, "1")
            if not slot_uid:
                return err("No Approver 1 assigned for " + loc)
            v["approved_by"] = slot_uid
            add_event(ref, "Approved by Approver 1", user_by_id(slot_uid)["name"])
            notify(v["visitor_email"], "info", "Approver 1 approved",
                   "%s · awaiting Approver 2 for %s" % (ref, loc))
            notify_approvers(v, "new", "New visit awaiting your approval (Approver 2)",
                             "%s · %s · %s" % (ref, v["visitor_name"], loc))
            save_db()
            return {"visit": visit_dict(v), "stage": "awaiting-approver2"}
        elif not v.get("approved_by_2"):
            slot_uid = st_slot_holder(loc, "2")
            if not slot_uid:
                return err("No Approver 2 assigned for " + loc)
            v["approved_by_2"] = slot_uid
        else:
            return err("Visit already fully approved")
    else:
        slot_uid = loc_approver(loc)
        v["approved_by"] = slot_uid or (u["id"] if u else "")
    v["status"] = "approved"
    # issue QR pass (one per approved visit)
    if not any(p["visit_ref"] == ref for p in DB["qr_passes"]):
        DB["counters"]["pass"] += 1
        DB["qr_passes"].append({
            "pass_id": DB["counters"]["pass"], "visit_ref": ref,
            "loc": loc, "issued_at": iso(), "issued_disp": stamp(),
        })
    add_event(ref, "Visit approved — QR pass issued", user_by_id(slot_uid)["name"] if slot_uid else "")
    add_audit(u["id"] if u else "", "approved", ref + " · QR pass issued")
    notify(v["visitor_email"], "ok", "Visit approved",
           "Your visit to %s on %s has been approved. QR pass ready — show it at the guard post." %
           (loc, date_disp(v["date_from"])))
    save_db()
    return {"visit": visit_dict(v), "stage": "approved"}


def api_reject(ref, body, sess):
    u = sess_user(sess)
    v = next((x for x in DB["visits"] if x["ref"] == ref), None)
    if not v:
        return err("Visit not found", 404)
    if v["status"] != "pending":
        return err("Visit is not pending")
    remark = (body.get("remark") or "").strip()
    if not remark:
        return err("A remark is required")
    v["status"] = "rejected"
    v["rejected_by"] = (u["id"] if u else "")
    v["remark"] = remark
    add_event(ref, "Visit rejected", u["name"] if u else "", "Remark: " + remark)
    add_audit(u["id"] if u else "", "rejected", ref + " · " + remark)
    notify(v["visitor_email"], "err", "Visit rejected",
           "%s · %s — remark: %s" % (ref, v["location"], remark))
    save_db()
    return {"visit": visit_dict(v)}


def api_checkin(ref, body, sess):
    u = sess_user(sess)
    g = guard_by_email(u["email"]) if u else None
    v = next((x for x in DB["visits"] if x["ref"] == ref), None)
    if not v:
        return err("Visit not found", 404)
    if v["status"] != "approved":
        return err("Visit is not awaiting check-in")
    loc = loc_by_name(v["location"])
    if g and loc and v["location"] not in [g["loc"]] + g.get("extraLocs", []):
        return err("This pass is for %s — you are on duty at %s" % (v["location"], g["loc"]))
    photo = body.get("photo")
    if photo:
        try:
            save_photo(photo, EVIDENCE_PHOTO_DIR, ref + ".jpg")
        except ValueError as e:
            return err(str(e))
    v["status"] = "onsite"
    v["checked_in_at"] = iso()
    v["checked_in_disp"] = stamp()
    DB["counters"]["checkin"] += 1
    DB["checkin_records"].append({
        "record_id": DB["counters"]["checkin"], "visit_ref": ref,
        "guard_email": u["email"] if u else "",
        "checkin_time": iso(), "checkout_time": None,
    })
    add_event(ref, "Checked in at guard post — on site", u["name"] if u else "Guard", "Evidence photo recorded")
    add_audit(u["id"] if u else "", "checkin", ref)
    notify(v["visitor_email"], "in", "Checked in at guard post",
           "%s · %s — you are now on site. See you at %s." % (ref, v["checked_in_disp"], v["location"]))
    save_db()
    return {"visit": visit_dict(v)}


def api_checkout(ref, body, sess):
    u = sess_user(sess)
    v = next((x for x in DB["visits"] if x["ref"] == ref), None)
    if not v:
        return err("Visit not found", 404)
    if v["status"] != "onsite":
        return err("Visit is not on site")
    v["status"] = "completed"
    v["checked_out_at"] = iso()
    v["checked_out_disp"] = stamp()
    rec = next((r for r in DB["checkin_records"] if r["visit_ref"] == ref), None)
    if rec:
        rec["checkout_time"] = iso()
        rec["pass_returned"] = True
    add_event(ref, "Checked out — visit completed", u["name"] if u else "Guard")
    add_audit(u["id"] if u else "", "checkout", ref)
    notify(v["visitor_email"], "out", "Checked out — visit completed",
           "%s · %s — thanks for visiting, see you next time." % (ref, v["location"]))
    save_db()
    return {"visit": visit_dict(v)}


def api_scan(qs, sess):
    """Guard camera scanned a QR payload: KUNCI-VISIT:<ref>"""
    code = (qs.get("code") or [""])[0]
    m = re.match(r"^KUNCI-VISIT:(.+)$", code)
    if not m:
        return err("Unrecognised QR code", 400)
    ref = m.group(1)
    v = next((x for x in DB["visits"] if x["ref"] == ref), None)
    if not v:
        return err("Visit %s not found" % ref, 404)
    u = sess_user(sess)
    g = guard_by_email(u["email"]) if u else None
    if g and v["location"] not in [g["loc"]] + g.get("extraLocs", []):
        return {"denied": "location", "pass_loc": v["location"], "duty": [g["loc"]] + g.get("extraLocs", [])}
    return {"visit": visit_dict(v, for_guard=True)}


def api_notifications_GET(qs, sess):
    uid = SESSIONS.get(sess)
    u = user_by_id(uid)
    if not u:
        return {"notifications": []}
    items = [n for n in DB["notifications"] if n["user"] == u["email"]]
    items.sort(key=lambda n: n["ts"], reverse=True)
    return {"notifications": items}


def api_notif_read(notif_id, body, sess):
    uid = SESSIONS.get(sess)
    u = user_by_id(uid)
    for n in DB["notifications"]:
        if n["id"] == notif_id and n["user"] == u["email"]:
            n["read"] = True
    save_db()
    return {"ok": True}


def api_notif_clear(body, sess):
    uid = SESSIONS.get(sess)
    u = user_by_id(uid)
    DB["notifications"] = [n for n in DB["notifications"] if not (n["user"] == u["email"] and n["read"])]
    save_db()
    return {"ok": True}


def api_workflow_GET(body, sess):
    st_locs = [l for l in DB["locations"] if l.get("st")]
    reg_locs = [l for l in DB["locations"] if not l.get("st")]
    def name_of(uid):
        u = user_by_id(uid)
        return u["name"] if u else ""
    return {
        "st": [{"name": l["name"], "type": l["type"], "district": l["district"],
                "pair": {"1": st_slot_holder(l["name"], "1"), "2": st_slot_holder(l["name"], "2")}}
               for l in st_locs],
        "regular": [{"name": l["name"], "type": l["type"], "district": l["district"],
                     "approver": loc_approver(l["name"])} for l in reg_locs],
        "names": {u["id"]: u["name"] for u in DB["users"]},
    }


def api_workflow_PUT(body, sess):
    kind = body.get("kind")
    loc = body.get("location") or ""
    uid = body.get("userId") or ""
    if kind == "st":
        slot = body.get("slot")
        if slot not in ("1", "2"):
            return err("Bad slot")
        # free the slot's previous holder
        DB["st_approver_assignments"] = [
            a for a in DB["st_approver_assignments"]
            if not (a["location_name"] == loc and a["slot"] == slot)
        ]
        # one person cannot hold both slots of the same location
        DB["st_approver_assignments"] = [
            a for a in DB["st_approver_assignments"]
            if not (a["location_name"] == loc and a["user_id"] == uid)
        ]
        if uid:
            DB["st_approver_assignments"].append({"user_id": uid, "location_name": loc, "slot": slot})
    elif kind == "loc":
        if uid:
            DB["loc_approvers"][loc] = uid
        else:
            DB["loc_approvers"].pop(loc, None)
    else:
        return err("Bad kind")
    save_db()
    add_audit(sess_user_id(sess), "role", "Workflow — %s %s" % (kind, loc))
    return {"ok": True}


def api_guards_GET(body, sess):
    return {"guards": DB["guards"]}


def api_guards_POST(body, sess):
    name = (body.get("name") or "").strip()
    email = (body.get("email") or "").strip()
    loc = body.get("loc") or ""
    if not name or not email or not loc:
        return err("Name, email and location are required")
    if not loc_by_name(loc):
        return err("Unknown location")
    if guard_by_email(email):
        return err("This account is already a guard")
    DB["guards"].append({"id": email.split("@")[0] + "." + uuid.uuid4().hex[:4],
                         "name": name, "email": email, "loc": loc,
                         "extraLocs": body.get("extraLocs", [])})
    if not user_by_email(email):
        DB["users"].append({"id": email.split("@")[0], "name": name, "email": email,
                            "dept": "", "tel": "", "flags": {"guard": True}})
    save_db()
    return {"ok": True}


def api_guards_PATCH(gid, body, sess):
    g = next((x for x in DB["guards"] if x["id"] == gid), None)
    if not g:
        return err("Guard not found", 404)
    if body.get("email"):
        g["email"] = body["email"]
    if body.get("name"):
        g["name"] = body["name"]
    if body.get("loc"):
        g["loc"] = body["loc"]
    if "extraLocs" in body:
        g["extraLocs"] = body["extraLocs"]
    save_db()
    return {"ok": True}


def api_guards_DELETE(gid, body, sess):
    DB["guards"] = [x for x in DB["guards"] if x["id"] != gid]
    save_db()
    return {"ok": True}


def api_users_GET(body, sess):
    return {"users": [public_user(u) for u in DB["users"]]}


def api_users_PATCH(uid, body, sess):
    u = user_by_id(uid)
    if not u:
        return err("User not found", 404)
    for k in ("approver", "admin"):
        if k in body:
            u["flags"][k] = bool(body[k])
    if u["flags"].get("admin"):
        u["flags"]["approver"] = True
    if body.get("name"):
        u["name"] = body["name"].strip()
    if body.get("tel") is not None:
        u["tel"] = body["tel"].strip()
    # keep the guard roster's display name in sync
    for g in DB["guards"]:
        if g["email"] == u["email"]:
            g["name"] = u["name"]
    save_db()
    return {"ok": True}


def api_users_POST(body, sess):
    name = (body.get("name") or "").strip()
    email = (body.get("email") or "").strip()
    dept = (body.get("dept") or "").strip()
    if not name or not email or not dept:
        return err("Name, email and department are required")
    if user_by_email(email):
        return err("This account already exists")
    DB["users"].append({"id": email.split("@")[0], "name": name, "email": email,
                        "dept": dept, "tel": "", "flags": {"visitor": False}})
    save_db()
    return {"ok": True}


def api_tickets_GET(body, sess):
    return {"tickets": DB["helpdesk_tickets"]}


def api_tickets_POST(body, sess):
    u = sess_user(sess)
    detail = (body.get("detail") or "").strip()
    email = (body.get("email") or (u["email"] if u else "")).strip()
    if not detail or not email:
        return err("Email and issue description are required")
    DB["counters"]["ticket"] += 1
    ref = "KUNCI-TCK-%03d" % DB["counters"]["ticket"]
    DB["helpdesk_tickets"].append({
        "ref": ref, "email": email, "detail": detail,
        "submitted_at": iso(), "submitted_disp": stamp(), "status": "open",
    })
    add_audit(u["id"] if u else email, "ticket", ref)
    for admin in DB["users"]:
        if admin["flags"].get("admin"):
            notify(admin["email"], "new", "New helpdesk ticket", "%s · %s — %s" % (ref, email, detail[:60]))
    save_db()
    return {"ref": ref}


def api_ticket_resolve(ref, body, sess):
    u = sess_user(sess)
    t = next((x for x in DB["helpdesk_tickets"] if x["ref"] == ref), None)
    if not t:
        return err("Ticket not found", 404)
    t["status"] = "resolved"
    t["resolved_at"] = iso()
    t["resolved_disp"] = stamp()
    t["resolver"] = u["name"] if u else ""
    t["remark"] = (body.get("remark") or "").strip()
    add_audit(u["id"] if u else "", "ticket", ref + " resolved")
    notify(t["email"], "ok", "Ticket resolved", "%s — %s" % (ref, t["remark"] or "resolved by " + t["resolver"]))
    save_db()
    return {"ok": True}


def api_audit_GET(body, sess):
    logs = sorted(DB["audit_logs"], key=lambda x: x["log_id"], reverse=True)
    return {"logs": logs}


def api_stats_GET(body, sess):
    uid = SESSIONS.get(sess)
    u = user_by_id(uid)
    email = u["email"] if u else ""
    mine = [v for v in DB["visits"] if v["visitor_email"] == email]
    def cnt(vlist, s):
        return sum(1 for v in vlist if v["status"] == s)
    pending_all = [v for v in DB["visits"] if v["status"] == "pending"]
    return {
        "mine": {
            "total": len(mine),
            "pending": cnt(mine, "pending"),
            "approved": cnt(mine, "approved"),
            "onsite": cnt(mine, "onsite"),
            "completed": cnt(mine, "completed"),
            "rejected": cnt(mine, "rejected"),
        },
        "approvals": {"pending": len(pending_all)},
        "guard": {
            "onsite": [v["ref"] for v in DB["visits"] if v["status"] == "onsite"],
            "approved_today": [v for v in DB["visits"] if v["status"] == "approved"],
        },
        "latest_approved": next(
            (visit_dict(v) for v in sorted(mine, key=lambda x: x.get("submitted_at", ""), reverse=True)
             if v["status"] == "approved"), None),
        "latest_visit": next(
            (visit_dict(v) for v in sorted(mine, key=lambda x: x.get("submitted_at", ""), reverse=True)), None),
    }


def err(msg, code=400):
    return {"error": msg}, code


def unpack(res):
    """Normalize handler results to (payload, code, extra_headers)."""
    extra = None
    code = 200
    if isinstance(res, tuple):
        res, second = res[0], res[1]
        if isinstance(second, dict) and "Set-Cookie" in second:
            extra = {"Set-Cookie": second["Set-Cookie"]}
        elif isinstance(second, int):
            code = second
    if isinstance(res, dict) and "Set-Cookie" in res:
        extra = {"Set-Cookie": res.pop("Set-Cookie")}
    return res, code, extra


def sess_user(sess):
    uid = SESSIONS.get(sess)
    return user_by_id(uid) if uid else None


def sess_user_id(sess):
    u = sess_user(sess)
    return u["id"] if u else ""


# ---------------------------------------------------------------- HTTP

ROUTES = [
    ("POST", r"^/api/session$", api_session_POST),
    ("GET", r"^/api/session$", lambda b, s: api_session_GET(s)),
    ("DELETE", r"^/api/session$", api_session_DELETE),
    ("GET", r"^/api/config$", api_config_GET),
    ("POST", r"^/api/config/([\w-]+)$", api_config_add),
    ("PATCH", r"^/api/config/([\w-]+)$", api_config_rename),
    ("DELETE", r"^/api/config/([\w-]+)$", api_config_delete),
    ("POST", r"^/api/config/([\w-]+)/reorder$", api_config_reorder),
    ("GET", r"^/api/employees$", api_employees_GET),
    ("GET", r"^/api/visits$", api_visits_GET),
    ("POST", r"^/api/visits$", api_visits_POST),
    ("GET", r"^/api/visits/([\w-]+)$", lambda b, s, ref=None: api_visits_GET_one(ref, s)),
    ("POST", r"^/api/visits/([\w-]+)/approve$", lambda b, s, ref=None: api_approve(ref, b, s)),
    ("POST", r"^/api/visits/([\w-]+)/reject$", lambda b, s, ref=None: api_reject(ref, b, s)),
    ("POST", r"^/api/visits/([\w-]+)/checkin$", lambda b, s, ref=None: api_checkin(ref, b, s)),
    ("POST", r"^/api/visits/([\w-]+)/checkout$", lambda b, s, ref=None: api_checkout(ref, b, s)),
    ("GET", r"^/api/scan$", api_scan),
    ("GET", r"^/api/notifications$", api_notifications_GET),
    ("POST", r"^/api/notifications/([\w-]+)/read$", lambda b, s, nid=None: api_notif_read(nid, b, s)),
    ("POST", r"^/api/notifications/clear$", api_notif_clear),
    ("GET", r"^/api/workflow$", api_workflow_GET),
    ("PUT", r"^/api/workflow$", api_workflow_PUT),
    ("GET", r"^/api/guards$", api_guards_GET),
    ("POST", r"^/api/guards$", api_guards_POST),
    ("PATCH", r"^/api/guards/([\w.\-]+)$", lambda b, s, gid=None: api_guards_PATCH(gid, b, s)),
    ("DELETE", r"^/api/guards/([\w.\-]+)$", lambda b, s, gid=None: api_guards_DELETE(gid, b, s)),
    ("GET", r"^/api/users$", api_users_GET),
    ("PATCH", r"^/api/users/([\w.\-]+)$", lambda b, s, uid=None: api_users_PATCH(uid, b, s)),
    ("POST", r"^/api/users$", api_users_POST),
    ("GET", r"^/api/tickets$", api_tickets_GET),
    ("POST", r"^/api/tickets$", api_tickets_POST),
    ("POST", r"^/api/tickets/([\w\-]+)/resolve$", lambda b, s, ref=None: api_ticket_resolve(ref, b, s)),
    ("GET", r"^/api/audit$", api_audit_GET),
    ("GET", r"^/api/stats$", api_stats_GET),
]

MIME = {
    ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
    ".js": "application/javascript; charset=utf-8", ".json": "application/json",
    ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg", ".ico": "image/x-icon", ".woff2": "font/woff2",
}


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, fmt, *args):
        pass

    def _sid(self):
        c = cookies.SimpleCookie(self.headers.get("Cookie", ""))
        return c["kunci_sid"].value if "kunci_sid" in c else ""

    def _send(self, code, body, ctype="application/json; charset=utf-8", extra=None):
        data = body if isinstance(body, bytes) else json.dumps(body, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(data)

    def _json_body(self):
        try:
            n = int(self.headers.get("Content-Length") or 0)
            if n:
                return json.loads(self.rfile.read(n).decode("utf-8"))
        except Exception:
            pass
        return {}

    def _serve_file(self, path):
        full = os.path.normpath(os.path.join(HERE, path.lstrip("/")))
        if not full.startswith(HERE) or not os.path.isfile(full):
            self._send(404, {"error": "not found"})
            return
        ext = os.path.splitext(full)[1].lower()
        ctype = MIME.get(ext, "application/octet-stream")
        with open(full, "rb") as f:
            self._send(200, f.read(), ctype, {"Cache-Control": "no-cache"})

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path
        qs = parse_qs(parsed.query)
        # QR pass PNG
        m = re.match(r"^/api/visits/([\w-]+)/qr\.png$", path)
        if m:
            ref = m.group(1)
            img = segno.make("KUNCI-VISIT:" + ref, error="m")
            buf = []
            import io
            out = io.BytesIO()
            img.save(out, kind="png", scale=8, border=2)
            self._send(200, out.getvalue(), "image/png")
            return
        # photos
        m = re.match(r"^/photos/(visitor|evidence)/([\w\-]+)\.(jpg|jpeg|png)$", path)
        if m:
            d = VISITOR_PHOTO_DIR if m.group(1) == "visitor" else EVIDENCE_PHOTO_DIR
            full = os.path.join(d, m.group(2) + ".jpg")
            if os.path.isfile(full):
                with open(full, "rb") as f:
                    self._send(200, f.read(), "image/jpeg")
            else:
                self._send(404, {"error": "no photo"})
            return
        # API routes
        for method, pattern, fn in ROUTES:
            if method != "GET":
                continue
            m = re.match(pattern, path)
            if m:
                args = list(m.groups())
                try:
                    res = fn(qs, self._sid(), *args) if args else fn(qs, self._sid())
                except TypeError:
                    res = fn(qs, self._sid())
                res, code, extra = unpack(res)
                self._send(code, res, extra=extra)
                return
        # static
        if path == "/" or path == "/index.html":
            self._send(302, b"", "text/html", {"Location": "/login.html"})
            self.end_headers()
            return
        self._serve_file(path)

    def do_POST(self):
        self._api("POST")

    def do_PATCH(self):
        self._api("PATCH")

    def do_PUT(self):
        self._api("PUT")

    def do_DELETE(self):
        self._api("DELETE")

    def _api(self, method):
        path = urlparse(self.path).path
        body = self._json_body()
        for m_, pattern, fn in ROUTES:
            if m_ != method:
                continue
            m = re.match(pattern, path)
            if not m:
                continue
            args = list(m.groups())
            try:
                if args:
                    res = fn(body, self._sid(), *args)
                else:
                    try:
                        res = fn(body, self._sid())
                    except TypeError:
                        res = fn(body, self._sid(), None)
            except Exception as e:
                self._send(500, {"error": str(e)})
                return
            res, code, extra = unpack(res)
            self._send(code, res, extra=extra)
            return
        self._send(404, {"error": "no route"})


def main():
    load_db()
    os.makedirs(VISITOR_PHOTO_DIR, exist_ok=True)
    os.makedirs(EVIDENCE_PHOTO_DIR, exist_ok=True)
    srv = ThreadingHTTPServer(("127.0.0.1", PORT), Handler)
    print("KUNCI VMS prototype running at http://localhost:%d" % PORT)
    print("  db: %s" % DB_PATH)
    print("  photos: '%s' · '%s'" % (VISITOR_PHOTO_DIR, EVIDENCE_PHOTO_DIR))
    srv.serve_forever()


if __name__ == "__main__":
    main()
