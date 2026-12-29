# KUNCI VMS — Working Prototype

The static mockup is now a **working prototype** backed by its own local
database in this folder. The UI/UX is unchanged; everything runs end-to-end
with real data, real camera photos and real QR codes.

## Run

```
start.bat          (or: python server.py)
```

Then open http://localhost:8787/login.html

Requires Python 3 + `segno` (`pip install segno openpyxl`).

## What's inside

| Path | Purpose |
|---|---|
| `server.py` | Local application server (Python stdlib): static pages + REST API + sessions |
| `db/vms.json` | **The local database** (users, employees, locations, visits, events, QR passes, check-in records, notifications, audit log…) |
| `seed_db.py` | Rebuilds `db/vms.json` from `Location List - DEMO.xlsx` (employees, type of location, district, location, department, type of visitor, purpose) |
| `visitor picture/` | Visitor photos, stored as `<Visit ID>.jpg` |
| `visitor evidence picture/` | Guard evidence photos, stored as `<Visit ID>.jpg` |
| `assets/qrcode.min.js`, `assets/jsQR.js` | Real QR generation (visitor pass) + camera QR decoding (guard scan) |

## Prototype accounts (sign in with any role — no Entra ID / Google OAuth)

| Role | Account |
|---|---|
| Visitor | Abu Visitor |
| Approver 1 | Abu Approver 1 |
| Approver 2 (Sasaran Tinggi 2nd approval) | Abu Approver 2 |
| Guard | Abu Guard (duty: WTP Sg Layang + Semangar WTP + HQ Johor Bahru) |
| System Admin | Abu System Admin |
| Super Admin | Abu Super Admin |

You can do everything from any sign-in: submit a new visit, approve it
(Approver 1 → Approver 2 for Sasaran Tinggi locations), check in at the
guard post by scanning the QR pass with the device camera, and check out.
The notification bell updates live for every step of each visit.
