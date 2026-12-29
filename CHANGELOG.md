# Changelog — KUNCI VMS Mockup

All notable changes to the static multi-page mockup in this folder are documented here.
Format is based on [Keep a Changelog](https://keepachangelog.com/), dates are YYYY-MM-DD.

> **Note on history:** this folder was not under version control, so early entries
> below were reconstructed from file modification timestamps and code inspection.
> Every change made from now on must be added to this file.

---

## [0.6.1] — 2026-12-28

### Changed — parity note
- This folder's features (Guard Management, Approval Workflow, Sasaran Tinggi
  model, visit-window gating with the demo clock, fluid cascade, host-dropdown
  search bar, staff-tier login step, privilege coherence pass, Visit
  Submissions / approved-history rows) were **ported 1:1 to the PWA mockup**
  (`mockup PWA/`, changelog 0.7.0) — adapted from the sidebar shell to the
  PWA bottom tab bar + More sheet. No functional changes were made to this
  folder in this pass; both mockups now carry the same feature set.

---

## [Unreleased]

### Added — Approver Delegation for System Admin & Super Admin (0.7.0: shell.js v37, script.js v53, tailwind.css v38)

- **New "Approver Delegation" screen** (admin-delegation.html) shared by
  the System Admin and Super Admin sidebar sections (nav entry "Approver
  Delegation" in both, pencil icon). Admins can grant a temporary
  delegated approver to cover for an absent approver during a fixed
  period (start / end dates).
- **The approver roster on the page is read-only** — the same approvers
  as the Approval Workflow pool, shown as two-line cards with their
  delegations listed as quiet chips (`.dlg-chip`, reuses `.wf-held`).
  Approver privileges themselves stay managed on User Management; a
  notice on the page links there.
- **Add delegation modal**: pick the absent approver, pick a delegated
  approver (any roster member other than the absent one), start and end
  dates — validated (end ≥ start) with the standard field-error pattern.
- Each delegation chip carries a remove action behind a confirm modal;
  expired delegations (end date in the past) stay visible but are
  marked "— expired" and dimmed. Delegations persist in localStorage
  (`kunci-delegation-data-v1`, seeded with one active example) — same
  pattern as the guard roster store.
- Sidebar highlight follows the section the user entered from
  (sessionStorage nav-section memory), same shared-link rule as Guard
  Management / Approval Workflow / Audit Log; direct entry defaults to
  the Super Admin copy.
- Cache bumps: tailwind.css v37→v38 (22 pages; staff-new-visit v41,
  visitor-new-visit v42 stay above), shell.js v36→v37, script.js
  v52→v53 across all pages. New page = minor bump → **0.7.0**.

### Added — Guard Management for the System Admin (shell.js v36, script.js v52)

- **Guard Management is now in the System Admin section too.** The
  System Admin nav gains a "Guard Management" link (same icon as the
  Super Admin copy) pointing at the shared superadmin-guards.html
  screen — system admins can now grant, edit and revoke guard post
  access just like super admins.
- The screen itself is unchanged and shared by both tiers; only the
  sidebar highlight follows the section the user entered from
  (sessionStorage nav-section memory, same rule as Approval Workflow
  and Audit Log — script.js). Direct entry defaults to the Super
  Admin copy.
- Page subtitle on superadmin-guards.html is now tier-neutral
  ("Guard post accounts that can sign in to KUNCI as guard.").
- Cache bumps: shell.js v36, script.js v52 across all pages.

### Added — Approval Workflow location search (script.js v48)

- **"Search location" box at the top of the Approval Workflow page**
  (superadmin-workflow.html): filters the location cards in BOTH
  sections (Sasaran Tinggi Approvers + All Approvers) live as you
  type, matching location name, type of location and district.
- A "X locations match" / "No location matches" hint under the box;
  the filter survives card re-renders (assignment picks, Configuration
  edits in another tab).
- The "Search location" label uses a real style now — small uppercase
  Inter eyebrow (`.wf-search-label`, tailwind.css v38); the placeholder
  `field-label` class it previously had had no CSS behind it.

### Changed — Approval Workflow: "All Approvers" is location-based (script.js v47)

- **All Approvers section (superadmin-workflow.html) reworked from a user
  list into location cards**, mirroring the Sasaran Tinggi Approvers section
  but with **only one Approver slot per location** instead of the
  Approver 1 → Approver 2 pair:
  - One card per regular (non-Sasaran Tinggi) location from the shared
    LOC_DATA — name, type, district, an "Approver assigned / No approver"
    badge, a single searchable combobox over the approver roster, and a
    one-step approval note.
  - Assigning a person to a location replaces only that location's previous
    holder (a person may hold several locations' approver slots).
  - Section header counter now reads "X of Y locations have an approver".
- New in-memory single-approver map `LOC_APPROVER` (location name → user id)
  next to `ST_ASSIGN`; TODO(integration):
  `PUT /api/admin/locations/{name}/approver { userId }`.

### Changed — Configuration "Parked under" dependencies + Guard duty locations

#### Configuration (superadmin-configuration.html, script.js v44)
- **Modify modal now shows the item's dropdown parent ("Parked under")** for
  every dependent list:
  - **District** → `Parked under : Type of Location` (required)
  - **Location** → `Parked under : District` (required — replaces the old
    "District (reassign)" field; writing it back also updates the shared
    LOC_DATA, as before)
  - **Department** → `Parked under : Location` (required; stored in a new
    in-memory `cfgPark.department` map, cleared when the department or the
    parked-under location is removed)
  - **Users** → `Parked under : Department` (OPTIONAL — defaults to
    "No department", may be left empty)
  - The parked-under value follows renames (a district rename carries its
    parked-under type; a department rename carries its parked-under location;
    a Type of Location rename carries the districts parked under it).
  - The toast reports the new parent ("— parked under …") when it changed.
- **"Type of Visit" renamed to "Type of Visitor"** (chip tab, list label,
  page header comment). The `visit-type` list id is unchanged, so nothing
  else had to move.

#### Guard Management (superadmin-guards.html, script.js v51)
- **Edit modal reworked around duty locations:**
  - The primary assignment field is now labelled **Location of Duty**
    (the Add guard modal uses the same label).
  - A new **Additional Location of Duty** section: an "Add additional
    location" button appends one location dropdown row per click — **no
    limit** — each row removable with an ✕. Saved values are deduplicated
    and can never equal the primary location.
- **The guard list now shows every duty location**: the primary Location of
  Duty plus each additional one tagged "(additional)".
- **The roster data model carries `extraLocs`** per guard (older persisted
  rosters without the field are treated as having none). The location filter
  and search now also match additional locations, `guardCountForLoc`
  (delete-blocking) counts primary and additional assignments, and location
  renames in Manage Location follow through both.
- Seed data: Sample Guard B carries one additional duty location
  (HQ Johor Bahru) to demonstrate the list rendering.

### Added — notification center (bell + dropdown panel on every page)

#### Bell, badge and panel
- **`notifications.js` (new) + `tailwind.css`** — a notification bell now
  floats in the top-right control cluster (left of the language toggle) on
  every page and every shell (visitor / staff / guard). It carries an unread
  count badge (caps at 9+, hides at zero, gold-tinted bell while unread > 0)
  and opens a dropdown panel: header with a **Clear read** action, a
  scrollable list of items (icon chip, title, body, timestamp, unread dot)
  and an empty state. Clicking an item marks it read (fades it, drops the
  badge); **Clear read** removes all read items. Closes on outside click or
  Escape. The panel animates in with the app's spring easing and honours the
  existing theme variables (dark mode included).
- **`notifications.js`** — the notification list is persisted per audience in
  localStorage (`kunci-notifications-v1`); the audience (visitor / staff /
  guard) follows the role the page's shell declared in sessionStorage, and
  each audience is seeded with its own demo items on first use. TODO
  (integration): notifications arrive from the backend keyed on the signed-in
  account instead.

#### Live notifications from the visit flow
- **`script.js`** — flow events now push a live notification through
  `KUNCI_NOTIF.push()` (prepended to the list, badge updates immediately):
  - **Visit submitted** (visitor / staff New Visit wizard) → "New visit
    awaiting approval" for the approver.
  - **Approve** (single or bulk, staff-approvals) → one "Visit approved"
    notification per request with the QR-pass-by-email note.
  - **Reject** (single or bulk with remark) → "Visit rejected" with the
    approver's remark.
  - **Guard check-in** (guard-checkin) → "Checked in at guard post" with the
    time and location.
  - **Guard check-out** (guard-visits) → "Checked out — visit completed".

#### Wiring
- All HTML pages now load `notifications.js?v=4` after `shell.js`, and the
  stylesheet version was bumped to `tailwind.css?v=37`. The bell mounts at
  `<body>` level (position: fixed) so it renders on both the mobile topbar
  viewport and the desktop sidebar layout — mounting inside the topbar was
  tried first but the topbar is `display:none` on ≥1024px, which would have
  hidden the bell on desktop.

---

### Added — shared location dataset between Configuration and Guard Management, and location-gated QR check-in

#### One location list everywhere
- **`superadmin-guards.html` / `script.js`** — Guard Management's
  location dropdowns (Add guard "Assigned location", Edit guard, and
  the Location filter) are now filled from the shared `LOC_DATA`
  dataset — the exact same list the Configuration page's Location
  list maintains, instead of the old hardcoded Main Gate / West Gate /
  Headquarters Lobby options. Locations added, renamed or removed in
  Configuration appear here immediately (and vice versa, cross-tab via
  the `storage` event).

#### Manage Location beside Add guard
- **`superadmin-guards.html` / `script.js`** — a **Manage Location**
  button now sits beside **Add guard** in the page head for quick
  super-admin access. It opens a compact editor over the same shared
  location dataset: add (name, type of location, district, Sasaran
  Tinggi flag), rename/reassign (with inline modify that pre-fills the
  form) and delete. Each row shows how many guards are assigned.
  **A location with guards still assigned cannot be deleted** — the
  removal is rejected with a toast naming the count; reassign the
  guards first. The same deletion guard was added to the Configuration
  page: removing a location, a type of location or a district that
  still has guards assigned is blocked there too. All edits persist
  through the shared localStorage dataset (`stPersistLocData()`), so
  Configuration, the visit forms and guard assignments stay in sync.

#### Guard roster persisted; guards tied to one location
- **`script.js`** — guards are now persisted to localStorage
  (`kunci-guard-data-v1`) instead of living only in the DOM (added
  guards previously vanished on reload). Each guard carries `id`,
  `name`, `email` and exactly **one** assigned `loc` (a `LOC_DATA`
  name). Seeded roster: Guard A → WTP Sg Layang, Guard B → WTP
  Semangar, Guard C → HQ Johor Bahru. Renaming a location in Manage
  Location follows the guards assigned to its old name.

#### QR check-in location gate
- **`guard-checkin.html` / `script.js`** — a guard can now only scan
  QR passes issued for their own assigned location. A **Signed-in
  guard** picker in the page head (mock — production resolves it from
  the session) selects which roster guard is scanning; the scan step
  shows who is signed in and their assigned location. On scan, the
  pass's location (demo pass KUNCI-DEMO-001 → WTP Sg Layang) is
  compared against the guard's assignment **before** the time-window
  gate: on mismatch the wizard stays on the scan step with a red
  "Location mismatch — check-in denied" panel naming both locations.
  The stage-2 review also shows the signed-in guard line.
  `TODO(integration)` note: the pass location comes from the QR
  payload, the guard assignment from the session, and `POST
  /api/guard/checkin` re-validates both server-side.
  `script.js` bumped to `?v=50` on the guard pages and Guard
  Management.

### Added — edit guard on Guard Management
- **`superadmin-guards.html` / `script.js`** — each guard row on Guard
  Management now has an **Edit** button next to Remove access. It opens an
  **Edit guard** modal pre-filled with the guard's SAJ email and assigned
  location; saving validates the fields (must be an `@saj.com.my` address,
  location required) and writes both values back onto the row card, with a
  confirmation toast. `TODO(integration)` marker for the guard PATCH
  endpoint. `script.js` bumped to `?v=49` on the page.

### Changed — Guard Management terminology: post → location
- **`superadmin-guards.html` / `script.js`** — the guard's assignment is
  now consistently called a **location** instead of a post: the filter
  label reads "Location" / "All locations", the Add guard field is
  "Assigned location *" with a "Select location" placeholder, and row
  card comments updated to match.

### Removed — admin/super-admin role badges in the staff sidebar
- **`shell.js` / `tailwind.css` / all pages** — the small shield "admin" /
  "super admin" tags on the System Admin and Super Admin sidebar items
  are gone; the section labels alone now distinguish the elevated tiers.
  Unused `.nav-role-tag-admin` / `.nav-role-tag-superadmin` styles
  dropped from `tailwind.css`. `shell.js` bumped to `?v=35` on every
  page so the cached copy with badges is replaced.

### Added — visit-window gating for guard check-in and check-out
- **`guard-checkin.html` / `guard-visits.html` / `script.js`** — the guard
  post now enforces the approved visit window. A **Demo clock** (time input)
  in the page head simulates the guard-post time (default 10:30) so the rule
  is demonstrable against the fixed demo dates. On the check-in wizard, a
  scan outside the 09:00 – 12:00 demo window is rejected with an error toast
  and the wizard stays on the scan step; step 2 shows a live status line
  ("within the visit window · check-in allowed" vs "check-in is blocked"),
  the Check in button is blocked outside the window, and the success modal
  reports the check-in time. On the visits list, the check-out modal shows a
  red notice and keeps Check Out disabled while the guard-post time is
  outside the visit's window (pass-returned checkbox is still required too);
  the checkout time recorded in the success message uses the demo clock.
  `TODO(integration)` note: replace the demo clock with the real
  guard-post time from the server. `script.js` bumped to `?v=49` on
  both guard pages.

### Changed — cascade restriction made fluid and friendly
- **`tailwind.css` / `script.js` / `visitor-new-visit.html` /
  `staff-new-visit.html`** — reworked the dependent-dropdown cascade
  (type → district → location → department → host). Locked levels no longer
  drop to heavy dimmed disabled styling or shake the parent when tapped:
  they keep readable contrast in a soft slate state and show a small
  **⏱ Waiting on \<parent\>** hint under the field; tapping a locked level
  gently pulses the prerequisite field (gold ring, 2 pulses), scrolls it into
  view and focuses it. Unlocking a level plays a soft settle reveal instead
  of snapping. Tighter connector indent under 431 px, and a
  `prefers-reduced-motion` fallback replaces the pulse with a static ring.
  `tailwind.css` bumped to `?v=40`, `script.js` to `?v=47` on both visit forms.

### Added — search bar inside the host dropdown
- **`visitor-new-visit.html` / `staff-new-visit.html` / `script.js` /
  `tailwind.css`** — the host combobox dropdown now opens with a dedicated
  **Search staff…** bar pinned to the top of the panel, in addition to the
  existing type-to-filter in the field itself. The search bar filters the
  same list (match anywhere in the name), supports ArrowUp/ArrowDown +
  Enter selection, Escape clears the query before closing, and is preserved
  across list re-renders. `makeCombo()` extended; new `.combo-search` styles.

### Added — Guard Management page for the super admin
- **`superadmin-guards.html` (new) / `script.js` / `shell.js`** — new
  **Guard Management** item in the Super Admin nav section. The page lists
  the SAJ accounts granted guard-post sign-in (name · email · assigned
  post, with search and post filter). **Add guard** opens a modal that
  grants guard-role sign-in to an existing SAJ email (name, email, assigned
  post — validated); **Remove access** asks for confirmation and revokes
  the account's guard sign-in. All changes are simulated
  (`TODO(integration)` markers for the guard account endpoints).
  `shell.js` bumped to `?v=34`, `script.js` to `?v=48` on the new page.

### Added — Super Admin "Visit Submissions" + approvals history rows
- **`shell.js` / `script.js`** — the Super Admin nav gains a
  **Visit Submissions** item (first in the section) that reuses
  `staff-visits.html`; the visits page detects a super-admin entry and
  highlights the Super Admin copy of the link, like the other shared
  admin screens. It is added to the Super-Admin-only nav set (hidden
  from system admin and normal staff). `shell.js` bumped to `?v=34`.
- **`staff-approvals.html` / `script.js`** — below the pending queue, a
  divider (**Approved — history**) now separates already-approved
  applications (KUNCI-DEMO-013 / 014 demo seeds) so approved requests
  stay listed and openable (View details) instead of disappearing once
  approved. Filter logic counts them separately from the pending rows.

---

## [0.6.0] — 2026-12-24

### Changed — login restructured into a staff-tier sub-step
- **`login.html` / `script.js`** — the role screen is back to a compact top
  level (Visitor · Internal Staff SAJ · Guard); picking **Internal Staff SAJ**
  now leads to a dedicated **staff-tier choice step** (Normal Staff / System
  Admin / Super Admin — still mockup-only, production resolves the tier from
  the Entra ID token) before the Entra ID sign-in, with an "All roles" back
  button. Step switching was centralised into a `showStep()` helper.
  Stylesheet bumped to `?v=37`, `script.js` to `?v=44`.

### Added — nested prerequisite cascade on the New Visit wizard
- **`visitor-new-visit.html` / `staff-new-visit.html` / `script.js` /
  `tailwind.css`** — the Step-2 location fields were restructured from a flat
  dependent-dropdown list into a **visually nested cascade**: each level is
  indented under the one it depends on and stays **locked** (dimmed, with a
  small lock badge beside the label) until its parent is chosen. The chain
  was then unified into a single five-level prerequisite sequence:
  **Type of location → District → Location → Department → Host**. Department
  and host unlock only after a location is picked, and changing a parent
  resets every field below it (placeholders update to name the missing
  prerequisite, e.g. "Select location first"). Clicking a **locked** child
  shakes its immediate parent and flashes a brief gold outline on it, pointing
  the user at the prerequisite instead of doing nothing. New styles:
  `.cascade` / `.cascade-child` / `.locked` (lock badge, dimming), `.shake-parent`
  and the gold `.cascade-root-hover` outline — reduced-motion aware.
- **Approval Workflow summary strip hidden for system admin** — system admins
  have no access to Configuration (super admin only), so when the page is
  entered from the System Admin section the Configuration-linking summary
  strip is hidden entirely.

### Added — mockup login role choice
- **`login.html` / `shell.js` / `script.js`** — the login role screen now offers
  THREE staff tiers alongside Visitor and Guard (MOCKUP-ONLY — production
  resolves the tiers from the Entra ID token): **Normal Staff**, **System
  Admin** and **Super Admin**, all signing in via Entra ID. The pick is
  remembered (sessionStorage, cleared on sign-out) and gates the staff
  sidebar:
  - Super Admin → Super Admin section only (plus the shared staff/approver
    nav; no System Admin section, no guard nav)
  - System Admin → System Admin section only (plus the shared staff/approver
    nav; no Super Admin section, no guard nav)
  - Normal Staff → staff/approver nav only, no admin sections
  Direct page opens without a stored tier keep the demo default (both
  sections). The empty `<nav>` wrappers are omitted when a section is hidden,
  and the previous `isAdmin || isSuperAdmin` fallthrough on the System Admin
  section was fixed so each tier sees exactly its own section.

### Added — Sasaran Tinggi (high-security location) dual-approver flow
- **`superadmin-configuration.html` / `script.js`** — the Location list's Modify
  modal (and Add item modal) now carries a **Sasaran Tinggi** tickbox. Flagged
  locations render an amber shield tag (`st-tag`) in the Configuration table and
  in the shared `LOC_DATA` dataset (`st: true`) that drives the visit forms.
  Mock seeds: WTP Sg Layang, WTP Semangar and HQ Johor Bahru.
- **`superadmin-users.html` / `systemadmin-users.html` / `script.js`** — the
  slot ASSIGNMENT for Sasaran Tinggi locations originally shipped as a third
  line on BOTH user management pages (one Approver 1 / Approver 2 select per
  flagged location, one holder per slot, collapsible per-user block).
  **Superseded:** once the Approval Workflow page was added, the assignment
  moved there exclusively — the per-user slot blocks (and their collapse
  animation, see the retired entry below) were removed from both User
  Management pages, which now handle the approver PRIVILEGE only.
- **Privilege tier coherence on User Management (super admin)** — the tier
  chain is now enforced in both directions: **super admin ⇒ admin ⇒
  approver**. A user with the S. Admin flag always shows Admin and Approver
  checked (auto-corrected on page load, and unticking either snaps back
  with an explanatory toast), and granting Admin to a user auto-checks
  Approver. The super admin continues to assign/revoke the Approver and
  Admin privileges and add users (the S. Admin flag itself stays read-only
  — managed in Entra ID).
- **`staff-approvals.html` / `script.js`** — the request detail modal (View
  details) now shows a **Chronology** timeline (submitted → Approver 1 →
  Approver 2 for Sasaran Tinggi locations; pending steps show who it waits for),
  a red shield icon + Sasaran Tinggi tag beside the Location, and **Approver 1 /
  Approver 2** rows (read live from the User Management slot assignment) for
  Sasaran Tinggi locations only.
- **`tailwind.css`** — new `.st-tag` (amber shield pill, with a bare/red variant),
  `.st-flag` (Configuration modal checkbox row), `.ur-st-empty` and the
  `.wf-*` Approval Workflow styles; dark-mode aware. Stylesheet bumped to
  `?v=36`, `script.js` to `?v=43`.
- **Collapsible slot section** (retired) — while the slot assignment lived on
  the User Management rows, the per-user block was collapsible behind a
  "N of M assigned" header with a chevron, remembered open state and a
  `grid-template-rows: 0fr ↔ 1fr` glide animation (~300ms, symmetric easing,
  reduced-motion aware). Removed together with the per-user blocks when the
  assignment moved to the Approval Workflow page.
- **NEW PAGE: `superadmin-workflow.html` — Approval Workflow** (new Super Admin
  nav item between User Management and Audit Log). Two collapsible sections,
  both with the smooth `grid-template-rows: 0fr ↔ 1fr` glide (~300ms,
  reduced-motion aware) and live counters on their headers:
  - **Sasaran Tinggi Approvers** — one card per Sasaran Tinggi location (live
    from Configuration — realtime via the localStorage sync), each with its
    **Approver 1 / Approver 2** pair as **searchable comboboxes**
    (filter-as-you-type over name/email/department, ↑/↓ highlight + Enter
    pick, Esc close, click-outside close, "No approver matches" empty state),
    a completeness badge ("2 approvers assigned" / "Incomplete — Approver N
    missing"), the two-step approval chain note, and a summary strip
    ("N of M locations have both approvers assigned"). The other slot's
    current holder is excluded from the list (the pair must be two different
    people); assigning a person to an occupied slot frees the previous holder.
    While open, the combobox popup is **portaled to `<body>`** and anchored
    under its button with viewport coordinates (repositioned on
    scroll/resize) — this escapes the collapsible sections'
    `overflow: hidden` (the collapse animation), which otherwise clipped the
    dropdown; the option list keeps its own `max-height` with scrolling, and
    the popup returns to its combobox on close.
  - **All Approvers** — every approver and the slots they hold as chips,
    with an "N approvers · M hold slots" counter.
  Empty state points at Configuration when no locations are flagged. Shares
  the `ST_ASSIGN` state with the approvals detail modal, so the two stay in
  sync. Mobile-responsive (the chain arrow hides and slots stack below
  ~640px).
- **Approval Workflow for system admin** — the page is shared by BOTH admin
  sections (like the Audit Log): the System Admin nav now lists User
  Management → Approval Workflow → Audit Log (blue admin badges), linking to
  the same `superadmin-workflow.html`. Section-aware highlighting follows the
  section the user entered from (the clicked section's copy lights up, the
  other stays quiet — the existing Audit Log rule, generalized to all shared
  links), and the page subtitle switches to "System admin — …" on system
  admin entry. System admins manage the same approver pairs with the same
  rules (exclusive slots, searchable comboboxes, realtime Configuration
  sync).
- **Realtime location sync** — the Approval Workflow page reads the Sasaran
  Tinggi flags **live from Configuration**: every Configuration edit (add /
  modify / tick-untick / remove, including type and district renames)
  persists the shared location dataset to localStorage, every page restores
  it on load, and the `storage` event re-renders open tabs in realtime when
  the flags change elsewhere. Flagging a location adds/removes its card, and
  the approvals detail modal follows too. (TODO integration: the backend's
  reference data + config-change notifications replace the localStorage
  bridge.)
- **Realtime Sasaran Tinggi indicator in visit details** — the visit detail
  modals (dashboard / my-visit) and the QR pass now show the amber shield on
  the Location row for Sasaran Tinggi visits (previously only the approvals
  request modal had it). If a location is flagged or unflagged in
  Configuration while a detail modal, QR pass, or the approvals
  request-detail modal is OPEN, it re-renders immediately — the shield (plus
  the approvals modal's Approver 1 / 2 rows) always reflects the location's
  current flag state. Verified in both directions in the browser.
- **Sasaran Tinggi indicator across ALL visit details** — every
  visit-detail surface used by internal staff and guards now marks
  Sasaran Tinggi locations: the **staff Visits list** detail modal, and the
  **guard Visits + guard Visit History** chronology modals (which gained a
  Location row in their summary headers for this). The staff My Visit /
  dashboard detail modals and QR pass already carried it from the entry
  above. All read the live shared flag state, so a Configuration change is
  reflected on the next open.

---

## [0.5.0] — 2026-12-13 (latest edits)

### Added
- **`guard-checkin.html`** — guard post check-in wizard: scan QR → review visit →
  capture vehicle photo → check in (one visitor per scan). Check-out remains on the
  visits list page.
- **`visitor-new-visit.html` / `staff-new-visit.html`** — 3-stage New Visit Application
  wizard (Step 1 Visitor Details, Step 2 Visit Details, Step 3 Review & Acknowledge).
  Includes the 4 dependent dropdowns (state → district → site → location), FROM-TO
  date/time, purpose of visit, visitor photo upload, visitor-type selection, and the
  dual policy-acknowledgement gating the Submit button. Staff version pre-fills
  Step 1 from the Entra ID corporate account (read-only fields).
- **`script.js`** — central page-behaviour script for every page: simulated auth
  (Google sign-in for Visitor/Guard, Entra ID for Staff), shell/nav wiring, QR and
  detail modals, wizard validation, guard check-in flow, visits sorting/chronology
  modals, approvals, CSV export, admin tables. Phase-1 only: no real backend.
- **`tailwind.css`** — compiled Tailwind stylesheet with the KUNCI design system
  (shell, cards, KPI tiles, buttons, tables, steppers, modals, dark-mode tokens).
  All pages reference it with cache-buster `?v=35` (35 revisions to date).

## [0.4.0] — 2026-12-11

### Added
- **`login.html`** — login page (start of the sitemap flow): role choice
  (Visitor / Guard via Google · Internal Staff via Microsoft Entra ID), animated
  brand panel with drifting key/lock/QR glyphs and the padlock hero that swings
  open on successful sign-in. Helpdesk ticket modal intentionally not part of
  this phase.
- **`shell.js`** — shared app-shell injector (sidebar + topbar) per role:
  visitor, guard, staff/approver (with tier-based System Admin and Super Admin
  sections), and helpdesk. Renders active nav, mobile drawer, theme toggle and
  the version footer (`v2.0 · © 2026 Ranhill SAJ`).
- **`visitor-dashboard.html`** — visitor app homepage: greeting, notification
  banner, pending/approved/completed/rejected KPI cards, upcoming visits.
- **`staff-approvals.html`** — staff (approver) pending-requests page: detailed
  request rows with request-detail modal, Approve action, Reject via remark
  modal, visitor photo expansion.
- **`superadmin-configuration.html`** — super admin system-configuration page.
- **`admin-tickets.html`** — super admin helpdesk-tickets page (data-driven
  table: filter, sort, resolve flow).

## [0.3.0] — 2026-12-10

### Added — core screens batch
- **`index.html`** — entry point; meta-refresh + JS redirect to `login.html`.
- **`staff-dashboard.html`** — approver homepage: pending-approvals KPIs,
  latest-requests table, today's visits, quick actions.
- **`staff-visits.html`** — staff visits list with search, from/to date-range
  filter, clear filter, and CSV export honouring current filters.
- **`staff-my-visit.html` / `staff-my-account.html`** — staff visit detail
  (QR pass) and account page (validate name/phone/address).
- **`guard-visits.html`** — guard post visits list: checked-in section (select a
  visit to check out) and in-shift history section (click to open full
  chronology: applied → approved → checked in → checked out). Sort bar orders
  both sections; visitor/vehicle photo thumbnails expand.
- **`guard-visit-history.html`** — full visit-history archive: search,
  date-range filter, clear filter, per-visit chronology (superset of the
  guard-visits history rows).
- **`visitor-my-visit.html` / `visitor-my-account.html`** — visitor QR-pass /
  visit detail and account pages.
- **`helpdesk.html`** — helpdesk ticket-submission page.
- **`superadmin-users.html`** — super admin user-privileges page (internal SAJ
  users: filter by privilege, add-user modal, assign approver/admin).
- **`systemadmin-users.html`** — system admin user management (approver
  assignment per site).
- **`admin-audit.html`** — system admin audit-log page (data-driven table,
  sort).

## [0.2.0] — 2026-12-07

### Added
- **`theme.js`** — light/dark theme bootstrap (persists choice, applies before
  paint to avoid flash). Referenced by all pages with cache-buster `?v=30`.

## [0.1.0] — 2026-11-24 — initial creation

### Added
- **`assets/kunci-logo.svg`** — KUNCI primary logo.
- **`assets/kunci-logo-reversed.svg`** — reversed (light-on-dark) logo variant
  used in the shell sidebar and login brand panel.

---

## Versioning / how to update this file

- **Patch bump** (0.x.**y**) — fixes, copy tweaks, styling corrections on
  existing screens.
- **Minor bump** (0.**x**.0) — new screens, new sections, or new behaviour.
- When bumping the `tailwind.css` / `theme.js` cache-buster (`?v=`) across
  pages, record the old → new version number here.
- Keep newest entries at the top, under `[Unreleased]` until a dated release is
  cut.
