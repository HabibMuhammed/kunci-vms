/* ============================================================
   KUNCI · VMS mockup — page behaviour (multi-page mockup)
   Pages: login.html · visitor-dashboard.html · visitor-new-visit.html
   Phase-1: simulated auth and data only. No real Entra ID
   redirect, password delivery, sessions or backend. Integration
   points are marked TODO below. Mock data is obviously synthetic
   (example.com, "Sample Visitor", KUNCI-DEMO-xxx).
   Each page loads only the handlers its DOM actually has.
   ============================================================ */
(function () {
  'use strict';

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  /* ------------------------------------------------------------
     Auth adapter — MOCK ONLY.
     TODO(integration): replace with real API calls.
       - googleSignIn → redirect to Google OAuth authorize endpoint
       - entraSignIn → redirect to Microsoft Entra ID authorize endpoint
     ------------------------------------------------------------ */
  var AuthAdapter = {
    googleSignIn: function () {
      return new Promise(function (resolve) { setTimeout(resolve, 600); });
    },
    entraSignIn: function () {
      return new Promise(function (resolve) { setTimeout(resolve, 600); });
    }
  };

  /* ---------------- shared helpers ---------------- */
  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
  var toastsEl = $('#toasts');

  /* ---------------- location reference data ----------------
     Single source of truth for the 3-level cascade used by BOTH the
     visit application forms and the super admin Configuration page:
     each location carries its type of location AND its district (the
     assignment the super admin configures). Districts per type and
     locations per type+district are derived, never duplicated.
     st: true marks a Sasaran Tinggi (high-security) location — visits
     to such locations need TWO approvals (Approver 1 + Approver 2). */
  var LOC_DATA = [
    /* HQ — from "Location List - DEMO.xlsx" (Main sheet) */
    { name: 'HQ Johor Bahru',                                type: 'HQ',        district: 'HQ',          st: true },
    /* LRA / WTP */
    { name: 'Sungai Layang (Sultan Iskandar) WTP',           type: 'LRA / WTP', district: 'Johor Bahru', st: true },
    { name: 'Semangar WTP',                                  type: 'LRA / WTP', district: 'Kota Tinggi', st: true },
    { name: 'Bukit Batu WTP',                                type: 'LRA / WTP', district: 'Johor Bahru' },
    { name: 'Gunung Pulai WTP',                              type: 'LRA / WTP', district: 'Johor Bahru' },
    { name: 'Bandar Tenggara WTP',                           type: 'LRA / WTP', district: 'Kota Tinggi' },
    { name: 'Linggiu WTP',                                   type: 'LRA / WTP', district: 'Kota Tinggi' },
    { name: 'Lok Heng WTP',                                  type: 'LRA / WTP', district: 'Kota Tinggi' },
    { name: 'P.U.B. Kota Tinggi (Sungai Johor P.U.B.) WTP',  type: 'LRA / WTP', district: 'Kota Tinggi' },
    { name: 'Sungai Gembut WTP',                             type: 'LRA / WTP', district: 'Kota Tinggi' },
    { name: 'Sungai Johor WTP',                              type: 'LRA / WTP', district: 'Kota Tinggi' },
    { name: 'Sungai Lebam WTP',                              type: 'LRA / WTP', district: 'Kota Tinggi' },
    { name: 'Semberong Barat WTP',                           type: 'LRA / WTP', district: 'Kluang' },
    { name: 'Semberong Timur WTP',                           type: 'LRA / WTP', district: 'Kluang' },
    { name: 'Simpang Renggam 2 WTP',                         type: 'LRA / WTP', district: 'Kluang' },
    { name: 'Endau WTP',                                     type: 'LRA / WTP', district: 'Mersing' },
    { name: 'Nittar WTP',                                    type: 'LRA / WTP', district: 'Mersing' },
    { name: 'Tenggaroh WTP',                                 type: 'LRA / WTP', district: 'Mersing' },
    { name: 'Tenglu WTP',                                    type: 'LRA / WTP', district: 'Mersing' },
    { name: 'Bukit Serampang WTP',                           type: 'LRA / WTP', district: 'Muar' },
    { name: 'Gerisek WTP',                                   type: 'LRA / WTP', district: 'Muar' },
    { name: 'Gombang WTP',                                   type: 'LRA / WTP', district: 'Muar' },
    { name: 'Gunung Ledang WTP',                             type: 'LRA / WTP', district: 'Muar' },
    { name: 'Muar 1 (Panchor 1) WTP',                        type: 'LRA / WTP', district: 'Muar' },
    { name: 'Pagoh WTP',                                     type: 'LRA / WTP', district: 'Muar' },
    { name: 'Panchor 2 WTP',                                 type: 'LRA / WTP', district: 'Muar' },
    { name: 'Panchor 4 WTP',                                 type: 'LRA / WTP', district: 'Muar' },
    { name: 'Bukit Hampar WTP',                              type: 'LRA / WTP', district: 'Segamat' },
    { name: 'Jementah WTP',                                  type: 'LRA / WTP', district: 'Segamat' },
    { name: 'Kampung Tengah 1 WTP',                          type: 'LRA / WTP', district: 'Segamat' },
    { name: 'Kampung Tengah 2 WTP',                          type: 'LRA / WTP', district: 'Segamat' },
    { name: 'Palong Timor WTP',                              type: 'LRA / WTP', district: 'Segamat' },
    { name: 'Pekan Air Panas A WTP',                         type: 'LRA / WTP', district: 'Segamat' },
    { name: 'Pekan Air Panas C WTP',                         type: 'LRA / WTP', district: 'Segamat' },
    { name: 'Pemanis WTP',                                   type: 'LRA / WTP', district: 'Segamat' },
    { name: 'Parit Raja 4 WTP',                              type: 'LRA / WTP', district: 'Batu Pahat' },
    { name: 'Yong Peng 2 WTP',                               type: 'LRA / WTP', district: 'Batu Pahat' },
    /* Depot */
    { name: 'Batu Pahat Depot',                              type: 'Depot',     district: 'Batu Pahat' },
    { name: 'Iskandar Puteri Depot',                         type: 'Depot',     district: 'Johor Bahru' },
    { name: 'Kulai Depot',                                   type: 'Depot',     district: 'Kulai' },
    { name: 'Pasir Gudang Depot',                            type: 'Depot',     district: 'Johor Bahru' },
    /* Agency */
    { name: 'Account & Finance Agency - Kulai Office',       type: 'Agency',    district: 'Kulai' },
    { name: 'Account & Finance Agency - Tangkak Office',     type: 'Agency',    district: 'Tangkak' },
    { name: 'Account & Finance Agency - Yong Peng Office',   type: 'Agency',    district: 'Batu Pahat' },
    { name: 'Customer Services Agency - Johor Bahru Office', type: 'Agency',    district: 'Johor Bahru' },
    { name: 'Customer Services Agency - Kluang Office',      type: 'Agency',    district: 'Kluang' },
    { name: 'Customer Services Agency - Kota Tinggi Office', type: 'Agency',    district: 'Kota Tinggi' },
    { name: 'Customer Services Agency - Mersing Office',     type: 'Agency',    district: 'Mersing' },
    { name: 'Customer Services Agency - Muar Office',        type: 'Agency',    district: 'Muar' },
    { name: 'Customer Services Agency - Pontian Office',     type: 'Agency',    district: 'Pontian' },
    { name: 'Customer Services Agency - Segamat Office',     type: 'Agency',    district: 'Segamat' }
  ];
  /* the shared department list — ONE source feeding BOTH the
     Configuration page's Department tab AND the visit application's
     department dropdown (the option <select> in the forms is also
     pre-filled with these so the static markup never drifts) */
  var CFG_DEPTS = ['Operations', 'Engineering', 'Finance', 'HR', 'HSE'];

  /* districts available for a type = districts of the locations
     assigned to that type */  function districtsForType(type) {
    var seen = [];
    LOC_DATA.forEach(function (l) {
      if (l.type === type && seen.indexOf(l.district) < 0) seen.push(l.district);
    });
    return seen;
  }
  /* locations for a type + district pair (both must match) */
  function locationsFor(type, district) {
    return LOC_DATA.filter(function (l) {
      return l.type === type && (!district || l.district === district);
    }).map(function (l) { return l.name; });
  }
  /* all distinct districts (Configuration page's District list) */
  function allDistricts() {
    var seen = [];
    LOC_DATA.forEach(function (l) {
      if (l.district && seen.indexOf(l.district) < 0) seen.push(l.district);
    });
    return seen;
  }
  /* all distinct types of location (Configuration page's list, in
     first-appearance order) */
  function allTypes() {
    var seen = [];
    LOC_DATA.forEach(function (l) {
      if (seen.indexOf(l.type) < 0) seen.push(l.type);
    });
    return seen;
  }
  /* a location record by name (locations are unique by name) */
  function locByName(name) {
    return LOC_DATA.filter(function (l) { return l.name === name; })[0] || null;
  }
  /* Sasaran Tinggi shield glyph — shared by the Configuration table,
     user-management rows and the approvals request-detail modal */
  var ST_SHIELD = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/></svg>';
  function stTag() {
    return '<span class="st-tag" title="Sasaran Tinggi — high-security location, requires two approvers (Approver 1 and Approver 2)">' + ST_SHIELD + 'Sasaran Tinggi</span>';
  }
  /* all Sasaran Tinggi locations (drives the approver-1/2 assignment
     lists in User Management and the request-detail modal) */
  function sasaranTinggiLocations() {
    return LOC_DATA.filter(function (l) { return l.st; });
  }
  /* is this location (name, optionally "Name · Type") Sasaran Tinggi? */
  function isSasaranTinggi(locString) {
    if (!locString) return false;
    var name = String(locString).split(' · ')[0].trim();
    var l = locByName(name);
    return !!(l && l.st);
  }

  /* ------------------------------------------------------------
     Location dataset persistence — the Configuration page's edits
     (including the Sasaran Tinggi flags) are written to localStorage
     so every other page sees the SAME live dataset: the User
     Management approver-slot lists and the approvals detail modal
     always reflect exactly the locations flagged Sasaran Tinggi in
     Configuration. The 'storage' event re-renders an open
     user-management tab in realtime when another tab edits the
     configuration.
     TODO(integration): the backend's reference data replaces this —
     the slot lists would refetch on config-change notifications.
     ------------------------------------------------------------ */
  var LOC_STORE_KEY = 'kunci-loc-data-v2';
  function stPersistLocData() {
    try { localStorage.setItem(LOC_STORE_KEY, JSON.stringify(LOC_DATA)); } catch (e) {}
  }
  function stRestoreLocData() {
    try {
      var raw = localStorage.getItem(LOC_STORE_KEY);
      if (!raw) return;
      var parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length) LOC_DATA = parsed;
    } catch (e) {}
  }
  stRestoreLocData(); // every page starts from the persisted dataset
  /* cross-tab realtime: a Configuration edit in another tab swaps in
     the new dataset; the Approval Workflow page's own storage
     listener re-renders its cards after restoring */

  /* ------------------------------------------------------------
     Guard account persistence — Guard Management (super admin) and
     the guard post check-in share the same roster: each guard carries
     the SAJ email it signs in with AND the ONE location it is
     assigned to (a location from LOC_DATA — the same list the
     Configuration page maintains). The check-in wizard reads this
     roster to enforce that a guard can only scan QR passes issued
     for its own location.
     TODO(integration): GET/POST/PATCH/DELETE /api/admin/guards —
     the backend roster replaces this; check-in then sends the signed-
     in guard's identity and the scanned pass to POST
     /api/guard/checkin, which enforces the same location rule
     server-side.
     ------------------------------------------------------------ */
  var GUARD_STORE_KEY = 'kunci-guard-data-v2';
  function guardSeedData() {
    return [
      { id: 'sample.guard.a', name: 'Sample Guard A', email: 'sample.guard.a@saj.com.my', loc: 'Sungai Layang (Sultan Iskandar) WTP', extraLocs: [] },
      { id: 'sample.guard.b', name: 'Sample Guard B', email: 'sample.guard.b@saj.com.my', loc: 'Semangar WTP', extraLocs: ['HQ Johor Bahru'] },
      { id: 'sample.guard.c', name: 'Sample Guard C', email: 'sample.guard.c@saj.com.my', loc: 'HQ Johor Bahru', extraLocs: [] }
    ];
  }
  /* a guard's duty locations: the primary Location of Duty plus any
     number of Additional Locations of Duty (older persisted rosters
     predate extraLocs — treat missing as none) */
  function guardDutyLocs(g) {
    return [g.loc].concat(g.extraLocs || []).filter(function (x) { return !!x; });
  }
  function guardPersistsExtraLocs(list) {
    return list.map(function (g) {
      return { id: g.id, name: g.name, email: g.email, loc: g.loc, extraLocs: (g.extraLocs || []).slice() };
    });
  }
  function guardPersistAll(list) {
    try { localStorage.setItem(GUARD_STORE_KEY, JSON.stringify(list)); } catch (e) {}
  }
  function guardLoadAll() {
    try {
      var raw = localStorage.getItem(GUARD_STORE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length) return parsed;
      }
    } catch (e) {}
    var seed = guardSeedData();
    guardPersistAll(seed);
    return seed;
  }
  function guardByEmail(email) {
    return guardLoadAll().filter(function (g) { return g.email === email; })[0] || null;
  }
  /* how many guards hold this location (primary or additional duty) —
     used to block deleting a location that still has guards assigned */
  function guardCountForLoc(locName) {
    return guardLoadAll().filter(function (g) { return guardDutyLocs(g).indexOf(locName) >= 0; }).length;
  }

  /* ------------------------------------------------------------
     Sasaran Tinggi — dual-approver model. The single place to
     manage these assignments is the SUPER ADMIN Approval Workflow
     page (superadmin-workflow.html); the User Management pages
     only handle the approver PRIVILEGE. The approvals
     request-detail modal reads the pairs read-only.
     Top-level on purpose: the workflow page's block runs at IIFE
     top level and the user-management code inside the shell if-block
     below may still need the shared helpers — strict-mode function
     declarations are block-scoped, so these must live outside any
     block.
     A location flagged Sasaran Tinggi in Configuration requires
     TWO approvers for every visit there: Approver 1 and Approver 2.
     Implementation: each approver user holds one slot per Sasaran
     Tinggi location ("1", "2" or ""). A slot can only be filled by
     one user at a time — assigning a user to an occupied slot
     moves the previous holder back to unassigned, so each location
     keeps at most one Approver 1 and one Approver 2 (and they must
     be different people).
     TODO(integration): the slot per user per location is stored on
     the backend (PUT /api/admin/users/{id}/st-approvals
     { location, slot }); visits to a Sasaran Tinggi location then
     route through Approver 1 AND Approver 2 sequentially (Approver
     2's queue opens only after Approver 1 approves).
     ------------------------------------------------------------ */
  var ST_SLOTS = { '1': 'Approver 1', '2': 'Approver 2' };
  /* slot per user id — the source of truth in this mockup
     (user id → { locationName: '1' | '2' }) */
  var ST_ASSIGN = {
    'sample.staff.a':        { 'Sungai Layang (Sultan Iskandar) WTP': '1' },
    'sample.approver.hse':   { 'Sungai Layang (Sultan Iskandar) WTP': '2', 'HQ Johor Bahru': '1' },
    'sample.staff.d':        { 'Semangar WTP': '1' },
    'sample.approver.ops':   { 'Semangar WTP': '2' }
  };
  function stSlotFor(userId, locName) {
    return (ST_ASSIGN[userId] || {})[locName] || '';
  }
  function stSetSlot(userId, locName, slot) {
    if (!ST_ASSIGN[userId]) ST_ASSIGN[userId] = {};
    if (slot) ST_ASSIGN[userId][locName] = slot;
    else delete ST_ASSIGN[userId][locName];
  }
  /* summary of a location's current pair — used by the approvals
     request-detail modal: "Approver 1 — name · Approver 2 — name" */
  function stPairFor(locName) {
    var a1 = null, a2 = null;
    Object.keys(ST_ASSIGN).forEach(function (uid) {
      var slot = stSlotFor(uid, locName);
      if (slot === '1') a1 = uid;
      if (slot === '2') a2 = uid;
    });
    return { 1: a1, 2: a2 };
  }
  /* ------------------------------------------------------------
     All other (non-Sasaran Tinggi) locations — single-approver
     model. Every regular location has exactly ONE approver, assigned
     per location on the SUPER ADMIN Approval Workflow page ("All
     Approvers" section, rendered as one card per location mirroring
     the Sasaran Tinggi cards). A person may hold the approver slot
     of several locations; assigning them to a location frees no
     other slot — only that location's previous holder is replaced.
     TODO(integration): PUT /api/admin/locations/{name}/approver
     { userId } (empty userId clears).
     ------------------------------------------------------------ */
  /* location name → approver user id ('' = unassigned) */
  var LOC_APPROVER = {
    'Bukit Batu WTP':                    'sample.staff.e',
    'Kulai Depot':                       'sample.staff.f',
    'Iskandar Puteri Depot':             'sample.approver.ops',
    'Pasir Gudang Depot':                '',
    'Customer Services Agency - Johor Bahru Office': 'sample.staff.a',
    'Customer Services Agency - Kluang Office':      'sample.staff.g',
    'Batu Pahat Depot':                  ''
  };
  function locApproverFor(locName) {
    return LOC_APPROVER[locName] || '';
  }
  function locApproverSet(locName, uid) {
    if (uid) LOC_APPROVER[locName] = uid;
    else delete LOC_APPROVER[locName];
  }
  function stNameFor(uid) {
    return ({
      'sample.staff.a': 'Sample Staff A (Operations)',
      'sample.approver.hse': 'Sample Approver (HSE)',
      'sample.staff.d': 'Sample Staff D (HR)',
      'sample.approver.ops': 'Sample Approver (Operations)',
      'sample.staff.e': 'Sample Staff E (Engineering)',
      'sample.staff.f': 'Sample Staff F (Finance)',
      'sample.staff.g': 'Sample Staff G (Operations)'
    })[uid] || uid;
  }
  /* staff roster with the approver privilege (the assignable pool for
     the Approval Workflow page; mirrors the User Management pages'
     rows). TODO(integration): GET /api/admin/users?approver=true. */
  var ST_APPROVERS = [
    { id: 'sample.staff.a',      name: 'Sample Staff A (Operations)', email: 'sample.staff.a@saj.com.my', dept: 'Operations' },
    { id: 'sample.approver.hse', name: 'Sample Approver (HSE)',      email: 'sample.approver.hse@saj.com.my', dept: 'HSE' },
    { id: 'sample.staff.d',      name: 'Sample Staff D (HR)',        email: 'sample.staff.d@saj.com.my', dept: 'HR' },
    { id: 'sample.approver.ops', name: 'Sample Approver (Operations)', email: 'sample.approver.ops@saj.com.my', dept: 'Operations' },
    { id: 'sample.staff.e',      name: 'Sample Staff E (Engineering)', email: 'sample.staff.e@saj.com.my', dept: 'Engineering' },
    { id: 'sample.staff.f',      name: 'Sample Staff F (Finance)',   email: 'sample.staff.f@saj.com.my', dept: 'Finance' },
    { id: 'sample.staff.g',      name: 'Sample Staff G (Operations)', email: 'sample.staff.g@saj.com.my', dept: 'Operations' }
  ];
  /* full internal-staff roster for the Configuration page's Users
     list (users per department). Kept in sync with User Management's
     rows. TODO(integration): GET /api/admin/users. */
  var CFG_USERS = [
    { name: 'Sample Staff A (Operations)',   email: 'sample.staff.a@saj.com.my',      dept: 'Operations' },
    { name: 'Sample Approver (Operations)',  email: 'sample.approver.ops@saj.com.my', dept: 'Operations' },
    { name: 'Sample Staff G (Operations)',   email: 'sample.staff.g@saj.com.my',      dept: 'Operations' },
    { name: 'Sample Approver (Engineering)', email: 'sample.approver.eng@saj.com.my', dept: 'Engineering' },
    { name: 'Sample Staff B (Engineering)',  email: 'sample.staff.b@saj.com.my',      dept: 'Engineering' },
    { name: 'Sample Staff E (Engineering)',  email: 'sample.staff.e@saj.com.my',      dept: 'Engineering' },
    { name: 'Sample Staff C (Finance)',      email: 'sample.staff.c@saj.com.my',      dept: 'Finance' },
    { name: 'Sample Staff F (Finance)',      email: 'sample.staff.f@saj.com.my',      dept: 'Finance' },
    { name: 'Sample Staff D (HR)',           email: 'sample.staff.d@saj.com.my',      dept: 'HR' },
    { name: 'Sample Approver (HSE)',         email: 'sample.approver.hse@saj.com.my', dept: 'HSE' }
  ];

  /* Approver Delegation (admin-delegation.html — shared by the System
     Admin and Super Admin sections): temporary delegated approvers per
     absent approver for a fixed period. Persisted locally so a reload
     keeps the delegations (same pattern as the guard roster store).
     Each entry: { id, approver, delegate, from: 'YYYY-MM-DD',
     to: 'YYYY-MM-DD' }. TODO(integration): GET/POST/DELETE
     /api/admin/approvals/delegations — the backend enforces the period
     (an expired delegation grants no approval rights). */
  var DLG_STORE_KEY = 'kunci-delegation-data-v2';
  function dlgLoadAll() {
    try {
      var raw = localStorage.getItem(DLG_STORE_KEY);
      if (raw) {
        var list = JSON.parse(raw);
        if (Array.isArray(list)) return list;
      }
    } catch (e) {}
    /* seed: one active delegation so the screen shows the pattern */
    var seed = [{
      id: 'dlg-1',
      approver: 'sample.approver.ops',
      delegate: 'sample.staff.g',
      from: '2026-12-28',
      to: '2027-01-04'
    }];
    try { localStorage.setItem(DLG_STORE_KEY, JSON.stringify(seed)); } catch (e) {}
    return seed;
  }
  function dlgPersist(list) {
    try { localStorage.setItem(DLG_STORE_KEY, JSON.stringify(list)); } catch (e) {}
  }
  function dlgRemove(id) {
    dlgPersist(dlgLoadAll().filter(function (d) { return d.id !== id; }));
  }

  /* Single-popup toast: one element, reused in place — a new message
     replaces whatever is showing (restarts the fade-in), then the whole
     popup fades out on its own. No stacking. */
  var toastEl = null, toastHideTimer = null, toastRemoveTimer = null;
  function toast(message, kind) {
    if (!toastsEl) return;
    if (!toastEl) {
      toastEl = document.createElement('div');
      toastEl.className = 'toast';
      toastEl.setAttribute('role', 'status');
      toastEl.appendChild(document.createElement('div')).className = 't-tt';
      toastsEl.appendChild(toastEl);
    }
    // cancel any pending hide/remove from the previous message
    clearTimeout(toastHideTimer);
    clearTimeout(toastRemoveTimer);
    toastEl.className = 'toast ' + (kind || 'info');
    toastEl.querySelector('.t-tt').textContent = message;
    // restart the pop-in animation for the new message
    toastEl.classList.remove('out');
    void toastEl.offsetWidth;
    toastEl.style.animation = 'none';
    void toastEl.offsetWidth;
    toastEl.style.animation = '';
    toastHideTimer = setTimeout(function () {
      toastEl.classList.add('out');
      toastRemoveTimer = setTimeout(function () { toastEl.classList.add('gone'); }, 300);
    }, 2600);
  }

  function shake(el) {
    el.classList.remove('shake');
    void el.offsetWidth; // restart animation
    el.classList.add('shake');
  }

  function markInvalid(fieldEl, inputEl) {
    fieldEl.classList.add('invalid');
    if (inputEl) { shake(inputEl); inputEl.focus(); }
  }
  function clearInvalid(fieldEl) { fieldEl.classList.remove('invalid'); }

  /* ---------------- smooth view/step transitions ----------------
     .view-in animates the entering section (CSS keyframes);
     removed after it completes so re-entering re-triggers it.
     Cross-page links get the browser's View Transitions API
     (progressive enhancement — plain navigation elsewhere). */
  function animateIn(el) {
    if (!el) return;
    el.classList.remove('view-in');
    void el.offsetWidth; // restart animation
    el.classList.add('view-in');
  }

  // Wrap same-document anchor navigation in startViewTransition when
  // supported, so sidebar/nav clicks animate instead of hard-switching.
  function smoothNavigate(perform) {
    if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.startViewTransition(perform);
    } else {
      perform();
    }
  }

  // Cross-page links: let the browser animate the document swap.
  // Sidebar links are EXCLUDED — shell.js's wireSkeleton owns those
  // (skeleton buffer + delayed navigation); double-binding here made
  // the navigate race ahead of the buffer.
  function enhanceLinks() {
    $$('a[href$=".html"], a[href*=".html#"]').forEach(function (a) {
      // only same-site page links, never the sign-out button (handled separately)
      if (a.id === 'btn-signout') return;
      if (a.classList.contains('s-link')) return; // sidebar — shell.js handles
      if (a.closest('.sidebar')) return;
      a.addEventListener('click', function (e) {
        var href = a.getAttribute('href');
        if (!href || href.charAt(0) === '#' || a.target === '_blank') return;
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        if (e.defaultPrevented) return; // someone else (skeleton flow) already handled it
        e.preventDefault();
        // prefers-reduced-motion or no support: navigate immediately
        if (!document.startViewTransition || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          window.location.href = href;
          return;
        }
        document.startViewTransition(function () {
          window.location.href = href;
        });
      });
    });
  }
  enhanceLinks();

  /* ---------------- sign out (any page with the shell) ----------------
     Event delegation on document: works regardless of whether the
     sidebar/topbar shell markup has been injected yet. */
  document.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-signout]') : null;
    if (!btn) return;
    // TODO(integration): clear session then redirect.
    // mockup: drop the chosen staff tier too so the next login starts clean
    try { sessionStorage.removeItem('kunci-staff-tier'); } catch (err) {}
    var go = function () { window.location.href = 'login.html'; };
    if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.startViewTransition(go);
    } else {
      go();
    }
  });

  /* ---------------- policy modals (shared) ----------------
     Policies open in a scroll-to-agree modal: the Agree button stays
     disabled until the policy text is scrolled to the bottom, then
     agreeing closes the modal and auto-ticks the matching
     acknowledgement checkbox (ack-pdpa / ack-dnd). */
  var POLICIES = {
    dnd: {
      title: 'Do & Don\u2019ts Policy',
      ack: 'ack-dnd',
      body: '<p><b>Do:</b></p><ul><li>Wear your visitor pass at all times.</li><li>Follow the host\u2019s instructions and site signage.</li><li>Check in and check out at the guard post.</li></ul><p><b>Don\u2019t:</b></p><ul><li>Enter restricted areas without an escort.</li><li>Photograph site equipment or documents.</li><li>Remove any site property.</li></ul><p><i>Mock content — replace with the approved Ranhill SAJ policy text at integration.</i></p>'
    },
    pdpa: {
      title: 'PDPA Policy — Personal Data Protection Notice',
      ack: 'ack-pdpa',
      body: (
        '<p><b>1. Introduction</b></p>' +
        '<p>Ranhill SAJ Sdn Bhd ("Ranhill SAJ", "we", "us") is committed to protecting your personal data in accordance with the Personal Data Protection Act 2010 ("PDPA"). This notice explains what personal data we collect when you use the KUNCI Visitor Management System, why we collect it, how we use and protect it, and the choices you have.</p>' +
        '<p><b>2. Personal data we collect</b></p>' +
        '<p>When you apply for a visit, we collect: your full name, MyKad or identification number, email address, telephone number, residential address, photograph, your employer or institution, vehicle details, and the purpose, date, time, and location of your visit. At check-in, the guard post records your arrival and departure times and a photograph of your vehicle.</p>' +
        '<p><b>3. Why we collect it</b></p>' +
        '<p>Your data is collected solely for visitor access management and site safety at Ranhill SAJ premises: to process and approve your visit application, to issue your QR pass, to verify your identity at the guard post, to maintain site security records, and to comply with legal and regulatory obligations.</p>' +
        '<p><b>4. Disclosure of your data</b></p>' +
        '<p>Your visit details are shared only with the approver for your visit, the site host you are visiting, and the guard post staff on duty. We do not sell, rent, or trade your personal data to any third party. Data may be disclosed to law enforcement or regulatory authorities where required by law.</p>' +
        '<p><b>5. Retention</b></p>' +
        '<p>Visit applications, QR passes, and check-in records are retained for the period required by our security and regulatory obligations, after which they are securely deleted.</p>' +
        '<p><b>6. Security</b></p>' +
        '<p>Your data is stored on secured systems with access limited to authorised personnel. Access is role-based: approvers see applications for their department; guard staff see check-in records; administrators see audit logs. All access is logged.</p>' +
        '<p><b>7. Your rights</b></p>' +
        '<p>Under the PDPA you may request access to, or correction of, your personal data, and may withdraw consent to further processing by contacting the KUNCI helpdesk. Withdrawal may prevent us from processing further visit applications.</p>' +
        '<p><b>8. Contact</b></p>' +
        '<p>Questions about this notice or your personal data may be directed to the KUNCI helpdesk via the Helpdesk page in this application.</p>' +
        '<p><i>Mock content — replace with the approved Ranhill SAJ policy text at integration.</i></p>'
      )
    }
  };

  var modal = $('#policy-modal');
  if (modal) {
    var policyKind = null;
    // scroll-to-agree UI injected into the modal body
    function policyFooterHtml() {
      return '<div class="policy-scroll">' +
          '<div id="policy-text"></div>' +
          '<p class="policy-scroll-hint" id="policy-scroll-hint">Scroll to bottom to agree to the policies.</p>' +
        '</div>' +
        '<div class="flex gap-3" style="margin-top:14px">' +
          '<button type="button" class="btn btn-cancel btn-lg" style="flex:1" id="policy-cancel">Cancel</button>' +
          '<button type="button" class="btn btn-primary btn-lg" style="flex:1" id="policy-agree" disabled>Agree</button>' +
        '</div>';
    }
    function openPolicy(kind) {
      policyKind = kind;
      var p = POLICIES[kind];
      $('#policy-title').textContent = p.title;
      $('#policy-body').innerHTML = policyFooterHtml();
      $('#policy-text').innerHTML = p.body;
      modal.classList.remove('hidden');
      // reset the agree gate each time the policy opens
      var agree = $('#policy-agree');
      agree.disabled = true;
      $('#policy-text').scrollTop = 0;
      $('#policy-cancel').focus();
    }
    function closePolicy() { modal.classList.add('hidden'); policyKind = null; }

    // the Agree button unlocks only when the policy text is scrolled to
    // the bottom (the capped .policy-scroll container is the scroller)
    function wireScrollGate() {
      var wrap = modal.querySelector('.policy-scroll');
      var agree = $('#policy-agree');
      var hint = $('#policy-scroll-hint');
      if (!wrap || !agree) return;
      function checkBottom() {
        var atBottom = wrap.scrollTop + wrap.clientHeight >= wrap.scrollHeight - 6;
        var short = wrap.scrollHeight <= wrap.clientHeight + 4;
        if (atBottom || short) {
          agree.disabled = false;
          if (hint) hint.textContent = 'You have reached the end of the policy — you may now agree.';
        }
      }
      wrap.addEventListener('scroll', checkBottom);
      // cover the case where the text is already fully visible on tall screens
      setTimeout(checkBottom, 50);
    }

    // agree → close + auto-tick the matching acknowledgement checkbox.
    // The checkboxes start DISABLED: they can only be ticked through the
    // read-to-bottom + agree flow — not by hand.
    document.addEventListener('click', function (e) {
      var agreeBtn = e.target.closest ? e.target.closest('#policy-agree') : null;
      if (agreeBtn && !agreeBtn.disabled) {
        var p = POLICIES[policyKind];
        var ack = p && p.ack ? $('#' + p.ack) : null;
        if (ack) {
          ack.disabled = false;
          ack.checked = true;
          ack.dispatchEvent(new Event('change', { bubbles: true }));
        }
        // mark the corresponding "Read the policy" pill as agreed
        $$('[data-policy]').forEach(function (link) {
          if (link.getAttribute('data-policy') === policyKind) link.classList.add('agreed');
        });
        closePolicy();
        toast('Policy accepted — acknowledgement updated', 'ok');
        return;
      }
      var cancelBtn = e.target.closest ? e.target.closest('#policy-cancel') : null;
      if (cancelBtn) closePolicy();
    });

    $$('[data-policy]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        openPolicy(btn.getAttribute('data-policy'));
        wireScrollGate();
      });
    });
    $('#policy-close').addEventListener('click', closePolicy);
    modal.addEventListener('click', function (e) { if (e.target === modal) closePolicy(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.classList.contains('hidden')) closePolicy(); });
  }

  /* ============================================================
     LOGIN PAGE (login.html)
     ============================================================ */
  if (document.body.contains($('#step-role'))) {

    var currentRole = 'visitor';
    /* MOCKUP-ONLY staff tier choice: normal staff / system admin /
       super admin. All three sign in via Entra ID — the pick is
       remembered (sessionStorage 'kunci-staff-tier') and the staff
       shell gates its admin sections on it (see buildStaff in
       shell.js). Production resolves the tiers from the Entra token
       instead; this is purely to demo each role's navbar. */
    var ROLE_TEXT = {
      guard:   { sub: 'Sign in with your Google account to continue to the guard post.' },
      visitor: { sub: 'Sign in to continue to your visitor account.' },
      staff:   { sub: 'Normal staff — internal SAJ, sign in with Microsoft Entra ID.' },
      systemadmin: { sub: 'System admin — internal SAJ, sign in with Microsoft Entra ID.' },
      superadmin: { sub: 'Super admin — internal SAJ, sign in with Microsoft Entra ID.' }
    };
    var STAFF_TIERS = { staff: 'staff', systemadmin: 'systemadmin', superadmin: 'superadmin' };

    function showStep(section) {
      ['step-role', 'step-staff-tier', 'step-auth'].forEach(function (id) {
        var el = $('#' + id);
        if (el) el.classList.toggle('hidden', id !== section);
      });
      animateIn($('#' + section));
      window.scrollTo(0, 0);
    }

    $$('.role-card').forEach(function (card) {
      card.addEventListener('click', function () {
        currentRole = card.getAttribute('data-role');
        // Internal staff: pick a tier first (mockup-only split — see
        // STAFF_TIERS below) before the Entra sign-in step.
        if (currentRole === 'internalstaff') { showStep('step-staff-tier'); return; }
        $('#signin-sub').textContent = ROLE_TEXT[currentRole].sub;
        // Staff tiers: Entra ID. Visitor/Guard: Google.
        switchAuth(STAFF_TIERS[currentRole] ? 'signin-staff' : 'signin');
        showStep('step-auth');
      });
    });

    $$('[data-back]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        smoothNavigate(function () {
          showStep('step-role');
        });
      });
    });

    /* auth sub-views: staff gets an Entra-only signin; others Google */
    var authViews = {
      signin: $('#auth-signin'),
      'signin-staff': $('#auth-signin-staff')
    };
    function switchAuth(name) {
      Object.keys(authViews).forEach(function (k) { authViews[k].classList.toggle('hidden', k !== name); });
      animateIn(authViews[name]);
    }
    // login-page helpdesk links → helpdesk ticket modal (same as role-select's
    // "Contact helpdesk": submit a ticket, don't redirect to forgot-password)
    var hdModal = $('#helpdesk-modal');
    function openHelpdeskModal() {
      if (!hdModal) return;
      $('#hd-modal-done').classList.add('hidden');
      hdModal.classList.remove('hidden');
      $('#hd-modal-email').focus();
    }
    function closeHelpdeskModal() { if (hdModal) hdModal.classList.add('hidden'); }
    $$('[data-helpdesk]').forEach(function (a) {
      a.addEventListener('click', function (e) { e.preventDefault(); openHelpdeskModal(); });
    });
    if (hdModal) {
      $('#hd-modal-close').addEventListener('click', closeHelpdeskModal);
      hdModal.addEventListener('click', function (e) { if (e.target === hdModal) closeHelpdeskModal(); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !hdModal.classList.contains('hidden')) closeHelpdeskModal();
      });
      $('#hd-modal-submit').addEventListener('click', function () {
        var email = $('#hd-modal-email'), detail = $('#hd-modal-detail');
        var fe = $('#f-hd-email'), fd = $('#f-hd-detail');
        clearInvalid(fe); clearInvalid(fd);
        if (!EMAIL_RE.test(email.value.trim())) { markInvalid(fe, email); return; }
        if (!detail.value.trim()) { markInvalid(fd, detail); return; }
        // TODO(integration): POST /api/helpdesk/tickets — real ticket submission.
        $('#hd-modal-ref').textContent = 'KUNCI-DEMO-' + String(Math.floor(Math.random() * 900) + 100);
        $('#hd-modal-done').classList.remove('hidden');
        detail.value = '';
        toast('Ticket submitted — admin will follow up by email', 'ok');
      });
    }

    /* HERO PADLOCK — swing the shackle open on verified sign-in.
       Desktop animates the large brand-panel mark; mobile animates the
       compact hero above the login card (whichever is in the DOM).
       Returns a promise that resolves when the unlock has played,
       so the redirect waits for it. */
    function playUnlock() {
      var padlocks = ['#padlock-hero', '#padlock-hero-mobile']
        .map(function (sel) { return $(sel); })
        .filter(Boolean);
      if (!padlocks.length) return Promise.resolve();
      padlocks.forEach(function (padlock) {
        padlock.classList.add('padlock-open');
        // pause the idle float while the unlock plays so the two
        // transforms don't fight on the same element
        padlock.classList.add('padlock-unlocking');
      });
      var done = new Promise(function (resolve) { setTimeout(resolve, 800); });
      // honour prefers-reduced-motion: CSS collapses the transition,
      // so don't make the user wait for an animation they won't see
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return Promise.resolve();
      }
      return done;
    }

    /* busy state for auth buttons: swap the label for an inline
       spinner + "Signing in…" so the wait is visible without a
       redirecting-text toast. */
    function setAuthBusy(btn, busy) {
      if (!btn) return;
      if (busy) {
        btn.dataset.label = btn.innerHTML;
        btn.innerHTML = '<span class="spin" aria-hidden="true"></span>Signing in…';
      } else if (btn.dataset.label) {
        btn.innerHTML = btn.dataset.label;
      }
    }

    /* GOOGLE SIGN IN (Visitor / Guard) */
    /* marks the post-sign-in entry: the first page the user lands on
       shows a skeleton buffer while it "loads" (profile + first data) */
    function markSignedIn() {
      try {
        sessionStorage.setItem('kunci-signed-in', '1');
        sessionStorage.removeItem('kunci-nav-shown'); // fresh session → demo the nav skeleton once
      } catch (e) {}
    }

    var btnGoogle = $('#btn-google');
    if (btnGoogle) {
      btnGoogle.addEventListener('click', function () {
        btnGoogle.disabled = true; btnGoogle.setAttribute('aria-busy', 'true');
        setAuthBusy(btnGoogle, true);
        AuthAdapter.googleSignIn().then(function () {
          setAuthBusy(btnGoogle, false);
          btnGoogle.disabled = false; btnGoogle.setAttribute('aria-busy', 'false');
          playUnlock().then(function () {
            markSignedIn();
            window.location.href = currentRole === 'visitor' ? 'visitor-dashboard.html' : 'guard-checkin.html';
          });
        });
      });
    }

    /* Microsoft Entra ID (Internal Staff SAJ) — single sign-in path.
       MOCKUP-ONLY: the staff tier picked on the role screen (normal /
       system admin / super admin) is remembered so the staff shell
       shows exactly that tier's admin sections. In production the
       staff / approver / admin / super admin roles are resolved from
       the Entra account after sign-in instead. */
    var btnEntra = $('#btn-entra');
    if (btnEntra) {
      btnEntra.addEventListener('click', function () {
        btnEntra.disabled = true; btnEntra.setAttribute('aria-busy', 'true');
        setAuthBusy(btnEntra, true);
        AuthAdapter.entraSignIn().then(function () {
          setAuthBusy(btnEntra, false);
          btnEntra.disabled = false; btnEntra.setAttribute('aria-busy', 'false');
          playUnlock().then(function () {
            markSignedIn();
            try { sessionStorage.setItem('kunci-staff-tier', STAFF_TIERS[currentRole] || 'staff'); } catch (e) {}
            window.location.href = 'staff-dashboard.html';
          });
        });
      });
    }

  }

  /* ============================================================
     VISITOR APP — shared page wiring.
     Each page is its own HTML file: the shell (sidebar/topbar)
     is built by shell.js with the right nav active, and this
     block only wires the handlers the page's DOM actually has.
     Pages: visitor-dashboard.html · visitor-my-visit.html ·
     visitor-my-account.html · helpdesk.html ·
     visitor-new-visit.html
     ============================================================ */
  if (document.body.contains($('#shell')) && window.KUNCI_SHELL) {

    // Which nav entry should be highlighted on this page, and which
    // shell (visitor or guard) the page uses.
    var PAGE_NAV = {
      'visitor-dashboard.html': { nav: 'dashboard', shell: 'visitor' },
      'visitor-my-visit.html':  { nav: 'my-visit', shell: 'visitor' },
      'visitor-my-account.html': { nav: 'account', shell: 'visitor' },
      'visitor-new-visit.html': { nav: 'new-visit', shell: 'visitor' },
      'guard-checkin.html':     { nav: 'guard-checkin', shell: 'guard' },
      'guard-visits.html':      { nav: 'guard-visits', shell: 'guard' },
      'guard-visit-history.html': { nav: 'guard-history', shell: 'guard' },
      'staff-approvals.html':   { nav: 'staff-approvals', shell: 'staff' },
      'staff-visits.html':      { nav: 'staff-visits', shell: 'staff' },
      'staff-dashboard.html':   { nav: 'staff-dashboard', shell: 'staff' },
      'staff-my-visit.html':    { nav: 'staff-my-visit', shell: 'staff' },
      'staff-new-visit.html':   { nav: 'staff-new-visit', shell: 'staff' },
      'staff-my-account.html':  { nav: 'staff-my-account', shell: 'staff' },
      'systemadmin-users.html':  { nav: 'systemadmin-users', shell: 'staff' },
      'superadmin-users.html':   { nav: 'superadmin-users', shell: 'staff' },
      'admin-delegation.html':   { nav: 'superadmin-delegation', shell: 'staff' },
      'superadmin-guards.html':  { nav: 'superadmin-guards', shell: 'staff' },
      'superadmin-workflow.html': { nav: 'superadmin-workflow', shell: 'staff' },
      'superadmin-configuration.html': { nav: 'superadmin-configuration', shell: 'staff' },
      'admin-tickets.html':     { nav: 'admin-tickets', shell: 'staff' },
      'admin-audit.html':       { nav: 'admin-audit', shell: 'staff' },
      'helpdesk.html':          { nav: null, shell: 'helpdesk' } // role-aware below
    };
    var thisFile = (location.pathname.split('/').pop() || 'visitor-dashboard.html');
    var page = PAGE_NAV[thisFile] || { nav: 'dashboard', shell: 'visitor' };
    /* Approval Workflow and Guard Management are shared by both admin
       sections: the active nav id follows the section the user entered
       from (sessionStorage nav-section memory set by the sidebar
       click), defaulting to the Super Admin copy on direct entry —
       same rule as the Audit Log. */
    if (thisFile === 'superadmin-workflow.html') {
      var wfFrom = null;
      try { wfFrom = sessionStorage.getItem('kunci-nav-section'); } catch (e) {}
      page.nav = wfFrom === 'system' ? 'systemadmin-workflow' : 'superadmin-workflow';
    }
    if (thisFile === 'superadmin-guards.html') {
      var gmFrom = null;
      try { gmFrom = sessionStorage.getItem('kunci-nav-section'); } catch (e) {}
      page.nav = gmFrom === 'system' ? 'systemadmin-guards' : 'superadmin-guards';
    }
    /* Approver Delegation is also shared by both admin sections — same
       rule: highlight follows the section entered from, Super Admin on
       direct entry. */
    if (thisFile === 'admin-delegation.html') {
      var dlgFrom = null;
      try { dlgFrom = sessionStorage.getItem('kunci-nav-section'); } catch (e) {}
      page.nav = dlgFrom === 'system' ? 'systemadmin-delegation' : 'superadmin-delegation';
    }
    /* staff-visits doubles as the Super Admin "Visit Submissions"
       screen (every submission regardless of status): when entered
       from the Super Admin section, highlight that section's link. */
    if (thisFile === 'staff-visits.html') {
      var svFrom = null;
      try { svFrom = sessionStorage.getItem('kunci-nav-section'); } catch (e) {}
      if (svFrom === 'super') page.nav = 'superadmin-visits';
    }

    /* Role memory: every concrete page declares its role above, so store
       it once (sessionStorage) as the helpdesk page's source of truth.
       helpdesk.html is shared by every role and its own entry must NOT
       overwrite the stored role — the previous non-helpdesk page wins.
       document.referrer alone is unreliable: empty on direct opens and
       self-referencing when the sidebar Helpdesk button is clicked
       while already on the helpdesk page. */
    function helpdeskShellFor() {
      var refFile = (document.referrer || '').split('/').pop() || '';
      if (/^(staff|admin-|superadmin-|systemadmin-)/.test(refFile)) return 'staff';
      if (/^guard-/.test(refFile)) return 'guard';
      return null;
    }
    if (thisFile !== 'helpdesk.html') {
      try {
        sessionStorage.setItem('kunci-role', page.shell === 'helpdesk' ? '' : page.shell);
      } catch (e) { /* storage unavailable — referrer fallback below */ }
    }
    var storedRole = null;
    try { storedRole = sessionStorage.getItem('kunci-role'); } catch (e) {}

    if (page.shell === 'guard') {
      window.KUNCI_SHELL.buildGuard(page.nav || 'guard-checkin');
    } else if (page.shell === 'staff') {
      window.KUNCI_SHELL.buildStaff(page.nav || 'staff-dashboard');
    } else if (page.shell === 'helpdesk') {
      // helpdesk is shared by every role: use the remembered role from
      // the last non-helpdesk page; fall back to the referrer, then to
      // the visitor shell when opened directly.
      var role = (storedRole === 'staff' || storedRole === 'guard' || storedRole === 'visitor')
        ? storedRole
        : helpdeskShellFor();
      if (role === 'staff') {
        // staff/guard shells have no helpdesk nav item to highlight —
        // no page marked active, exactly one tier shows the state
        window.KUNCI_SHELL.buildStaff(null);
      } else if (role === 'guard') {
        window.KUNCI_SHELL.buildGuard(null);
      } else {
        // visitor shell (or unknown/direct open): mark the shared
        // Helpdesk nav item as the active page
        window.KUNCI_SHELL.build('helpdesk');
      }
    } else {
      window.KUNCI_SHELL.build(page.nav || 'dashboard');
    }

    /* My Account (visitor-my-account.html) */
    var saveBtn = $('#btn-save-account');
    if (saveBtn) saveBtn.addEventListener('click', function () { toast('Account changes saved (simulated)', 'ok'); });

    /* My Account (staff-my-account.html) — validate name/phone/address */
    var staffSaveBtn = $('#btn-save-staff-account');
    if (staffSaveBtn) {
      staffSaveBtn.addEventListener('click', function () {
        var fields = [
          { el: $('#ac-name'), test: function (v) { return v.trim().length >= 2; } },
          { el: $('#ac-tel'), test: function (v) { return v.trim().length >= 7; } },
          { el: $('#ac-address'), test: function (v) { return v.trim().length >= 4; } }
        ];
        var bad = null;
        fields.forEach(function (x) { var f = x.el.closest('.field'); if (f) clearInvalid(f); });
        fields.forEach(function (x) {
          if (!bad && !x.test(x.el.value)) { bad = x; var f = x.el.closest('.field'); if (f) markInvalid(f, x.el); }
        });
        if (bad) { toast('Please complete the highlighted fields', 'err'); return; }
        // TODO(integration): PUT /api/staff/account.
        toast('Account changes saved (simulated)', 'ok');
      });
    }

    /* Helpdesk ticket (helpdesk.html) */
    var hdBtn = $('#btn-helpdesk');
    if (hdBtn) hdBtn.addEventListener('click', function () {
      if (!$('#hd-detail').value.trim()) { toast('Please describe your issue', 'err'); return; }
      toast('Ticket KUNCI-DEMO-005 submitted — admin will follow up', 'ok');
      $('#hd-detail').value = '';
    });

    /* Helpdesk tickets — super admin (admin-tickets.html). Data-driven
       table (same style as User Management / Audit Log) with search,
       sort by submitted date (newest/oldest) and clear. View details
       opens the full submission (with a Resolved-at timestamp once
       resolved, plus a Resolve button for open tickets); Resolve opens
       a modal with an optional remark. Confirming flips the row to
       Resolved and drops the button. */
    var tkList = $('#tickets-body');
    if (tkList) {
      /* mock timestamp in the mockup's shared "02 Dec 2026 · 08:41"
         format; production would use the server's resolve time */
      function formatNowStamp() {
        var d = new Date();
        var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        function pad(n) { return (n < 10 ? '0' : '') + n; }
        return pad(d.getDate()) + ' ' + months[d.getMonth()] + ' ' + d.getFullYear() +
          ' · ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
      }
      var TICKETS = [
        { ref: 'KUNCI-DEMO-101', email: 'sample.visitor@example.com', detail: 'Cannot sign in with Google after changing phone.', submitted: '02 Dec 2026 · 08:41', order: 202612020841, status: 'open' },
        { ref: 'KUNCI-DEMO-102', email: 'sample.staff.b@saj.com.my', detail: 'Entra ID sign-in loops back to the role selection screen.', submitted: '01 Dec 2026 · 16:20', order: 202612011620, status: 'open' },
        { ref: 'KUNCI-DEMO-099', email: 'sample.guard@saj.com.my', detail: 'QR scanner camera not available on the guard post tablet.', submitted: '28 Nov 2026 · 09:12', order: 202611280912, status: 'resolved', resolvedAt: '28 Nov 2026 · 13:45', resolver: 'Sample Staff A (Operations)', remark: 'Camera permission was blocked — enabled in the tablet settings.' }
      ];
      var tkFilter = { q: '', sort: 'newest' };
      var tkVisible = TICKETS.slice();
      var rsModal = $('#resolve-modal');
      var tkModal = $('#ticket-modal');
      var rsRef = null, rsEmail = null;

      function tkBadge(t) {
        return t.status === 'open'
          ? '<span class="badge badge-pending">Open</span>'
          : '<span class="badge badge-completed">Resolved</span>';
      }
      function tkRow(t) {
        var resolverLine = (t.status === 'resolved' && t.resolver) ? ' · Resolved by ' + t.resolver : '';
        return '<tr data-ticket="' + t.ref + '">' +
          '<td>' + t.ref + '</td>' +
          '<td class="t-meta">' + t.email + '</td>' +
          '<td class="t-meta">' + t.detail + '</td>' +
          '<td class="t-meta">' + t.submitted + resolverLine + '</td>' +
          '<td class="t-status">' + tkBadge(t) + '</td>' +
          '<td class="t-act"><div class="t-act-row">' +
            '<button type="button" class="btn btn-sm" data-ticket-detail>View details</button>' +
            (t.status === 'open' ? '<button type="button" class="btn btn-primary btn-sm" data-resolve-ticket="' + t.ref + '" data-resolve-email="' + t.email + '">Resolve</button>' : '') +
          '</div></td>' +
        '</tr>';
      }
      function tkApplyFilter() {
        var q = tkFilter.q.toLowerCase();
        tkVisible = TICKETS.filter(function (t) {
          if (q && (t.ref + ' ' + t.email + ' ' + t.detail).toLowerCase().indexOf(q) < 0) return false;
          return true;
        });
        tkVisible.sort(function (a, b) {
          return tkFilter.sort === 'oldest' ? a.order - b.order : b.order - a.order;
        });
        tkList.innerHTML = tkVisible.map(tkRow).join('') ||
          '<tr><td colspan="6" style="padding:14px; color:var(--k-ink-3); font-size:13px">No tickets match the current filter.</td></tr>';
        var filtered = !!tkFilter.q;
        $('#tf-count').textContent = 'Showing ' + tkVisible.length + ' of ' + TICKETS.length + ' tickets' +
          (filtered ? ' (filtered)' : '');
      }

      $('#tf-search').addEventListener('input', function () { tkFilter.q = this.value.trim(); tkApplyFilter(); });
      $$('#tf-sort-bar [data-sort-ticket]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          $$('#tf-sort-bar [data-sort-ticket]').forEach(function (b) { b.classList.remove('active'); });
          btn.classList.add('active');
          tkFilter.sort = btn.getAttribute('data-sort-ticket');
          tkApplyFilter();
        });
      });
      $('#tf-clear').addEventListener('click', function () {
        tkFilter = { q: '', sort: 'newest' };
        $('#tf-search').value = '';
        $$('#tf-sort-bar [data-sort-ticket]').forEach(function (b) {
          b.classList.toggle('active', b.getAttribute('data-sort-ticket') === 'newest');
        });
        tkApplyFilter();
        toast('Filters cleared', 'info');
      });

      /* view details — rows re-render, so delegate. Open tickets also
         show a Resolve button that opens the resolve confirmation. */
      var tkResolveBtn = $('#tk-resolve-btn');
      document.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('[data-ticket-detail]') : null;
        if (!btn) return;
        var ref = btn.closest('tr[data-ticket]').getAttribute('data-ticket');
        var t = TICKETS.filter(function (x) { return x.ref === ref; })[0];
        if (!t) return;
        $('#tk-ref').textContent = t.ref;
        var status = $('#tk-status');
        if (t.status === 'open') { status.className = 'badge badge-pending'; status.textContent = 'Open'; }
        else { status.className = 'badge badge-completed'; status.textContent = 'Resolved'; }
        $('#tk-email').textContent = t.email;
        $('#tk-detail').textContent = t.detail;
        $('#tk-submitted').textContent = t.submitted;
        $('#tk-resolvedat').textContent = t.resolvedAt || '—';
        $('#tk-resolver').textContent = t.resolver || '—';
        $('#tk-remark').textContent = t.remark || '—';
        if (tkResolveBtn) {
          tkResolveBtn.classList.toggle('hidden', t.status !== 'open');
          tkResolveBtn.setAttribute('data-resolve-ticket', t.ref);
          tkResolveBtn.setAttribute('data-resolve-email', t.email);
        }
        tkModal.classList.remove('hidden');
        $('#ticket-modal-close').focus();
      });
      $('#ticket-modal-close').addEventListener('click', function () { tkModal.classList.add('hidden'); });
      tkModal.addEventListener('click', function (e) { if (e.target === tkModal) tkModal.classList.add('hidden'); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !tkModal.classList.contains('hidden')) tkModal.classList.add('hidden');
      });

      /* resolve — modal with optional remark (delegated for rerender).
         Reached from a row's Resolve button or from the details modal's
         Resolve button; the details modal closes first. */
      function closeResolve() { rsModal.classList.add('hidden'); }
      document.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('[data-resolve-ticket]') : null;
        if (!btn) return;
        rsRef = btn.getAttribute('data-resolve-ticket');
        rsEmail = btn.getAttribute('data-resolve-email') || '—';
        if (!tkModal.classList.contains('hidden')) tkModal.classList.add('hidden');
        $('#rs-ref').textContent = rsRef;
        $('#rs-email').textContent = rsEmail;
        $('#rs-remark').value = '';
        clearInvalid($('#f-rs-remark'));
        rsModal.classList.remove('hidden');
        $('#rs-remark').focus();
      });
      $('#resolve-close').addEventListener('click', closeResolve);
      $('#resolve-cancel').addEventListener('click', closeResolve);
      rsModal.addEventListener('click', function (e) { if (e.target === rsModal) closeResolve(); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !rsModal.classList.contains('hidden')) closeResolve();
      });
      $('#resolve-ok').addEventListener('click', function () {
        // remark is optional — empty is fine, it just resolves without one
        var remark = $('#rs-remark').value.trim();
        // TODO(integration): POST /api/admin/tickets/{ref}/resolve { remark }.
        var t = TICKETS.filter(function (x) { return x.ref === rsRef; })[0];
        if (t) {
          t.status = 'resolved';
          t.resolvedAt = formatNowStamp();
          t.resolver = 'Sample Staff A (Operations)';
          t.remark = remark || null;
        }
        closeResolve();
        tkApplyFilter();
        toast('Ticket ' + rsRef + ' resolved — ' + rsEmail + ' will be notified' + (remark ? ' with your remark' : ''), 'ok');
      });

      tkApplyFilter(); // initial render
    }

    /* User Management (approver assignment) — system admin
       (systemadmin-users.html). Same two-line card layout as the super
       admin page: name · email · department on the left, privilege
       checkboxes on the right. Only the Approver checkbox is editable —
       Admin and S. Admin are read-only (managed by a super admin / in
       Entra ID). Toggling Approver saves immediately. Search, filter
       by department, clear. */
    var dfList = $('#delegation-list');
    if (dfList) {
      var dfFilter = { q: '', dept: '' };

      function dfVisibleRows() {
        var q = dfFilter.q.toLowerCase();
        return $$('#delegation-list .user-row[data-staff]').filter(function (row) {
          var name = row.getAttribute('data-name') || '';
          var email = row.getAttribute('data-email') || '';
          var dept = row.getAttribute('data-dept') || '';
          var hay = (name + ' ' + email + ' ' + dept).toLowerCase();
          if (q && hay.indexOf(q) < 0) return false;
          if (dfFilter.dept && dept !== dfFilter.dept) return false;
          return true;
        });
      }
      function dfApplyFilter() {
        var rows = dfVisibleRows();
        $$('#delegation-list .user-row[data-staff]').forEach(function (row) {
          row.style.display = rows.indexOf(row) >= 0 ? '' : 'none';
        });
        var filtered = !!(dfFilter.q || dfFilter.dept);
        $('#df-count').textContent = 'Showing ' + rows.length + ' of ' + $$('#delegation-list .user-row[data-staff]').length + ' staff' +
          (filtered ? ' (filtered)' : '');
      }
      $('#df-search').addEventListener('input', function () { dfFilter.q = this.value.trim(); dfApplyFilter(); });
      $('#df-dept').addEventListener('change', function () { dfFilter.dept = this.value; dfApplyFilter(); });
      $('#df-clear').addEventListener('click', function () {
        dfFilter = { q: '', dept: '' };
        $('#df-search').value = ''; $('#df-dept').value = '';
        dfApplyFilter();
        toast('Filters cleared', 'info');
      });

      /* inline approver toggle — the checkbox IS the editor. The admin
         and super admin checkboxes are disabled and never fire. The
         Sasaran Tinggi slot ASSIGNMENT itself lives on the super admin
         Approval Workflow page — removing a user's approver privilege
         there frees their slots. */
      dfList.addEventListener('change', function (e) {
        var box = e.target;
        if (!box.matches || !box.matches('input[type="checkbox"][data-priv="approver"]')) return;
        var row = box.closest('.user-row');
        // TODO(integration): PUT /api/admin/staff/{id}/approver
        // { approver } — system admin scope is approver assignment only.
        var name = row.getAttribute('data-name');
        toast('Approver ' + (box.checked ? 'granted to ' : 'removed from ') + name, 'ok');
      });

      dfApplyFilter(); // initial render
    }

    /* Approver Delegation — system admin + super admin
       (admin-delegation.html). The approver roster is READ-ONLY here
       (the approver privilege itself is managed on User Management);
       admins add temporary delegated approvers per absent approver for
       a start/end period. Each approver row lists its delegations as
       chips — active ones plain, expired ones marked — with a remove
       button on each. Persisted via the delegation store above. */
    var dlgList = $('#dlg-list');
    if (dlgList) {
      var dlgModal = $('#delegation-modal');

      function dlgNameFor(uid) {
        var a = ST_APPROVERS.filter(function (x) { return x.id === uid; })[0];
        return a ? a.name : stNameFor(uid);
      }
      function dlgNow() {
        var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
        return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) +
          'T' + p(d.getHours()) + ':' + p(d.getMinutes());
      }
      /* "30 Dec 2026, 09:00" for chip/confirm labels (input value is
         "YYYY-MM-DDTHH:MM"); falls back to the raw value if malformed */
      function dlgFmt(dt) {
        var m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(dt || '');
        if (!m) return dt || '';
        var months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
        return parseInt(m[3], 10) + ' ' + months[parseInt(m[2], 10) - 1] + ' ' + m[1] + ', ' + m[4] + ':' + m[5];
      }
      function dlgChip(d) {
        var expired = d.to < dlgNow();
        var label = dlgNameFor(d.delegate) + ' · ' + dlgFmt(d.from) + ' – ' + dlgFmt(d.to);
        var remove = '<button type="button" class="btn btn-sm btn-ghost dlg-remove" data-id="' + d.id + '" aria-label="Remove delegation of ' + dlgNameFor(d.delegate) + '" title="Remove delegation">' +
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>' +
        '</button>';
        return '<span class="wf-held dlg-chip' + (expired ? ' dlg-expired' : '') + '">' + label +
          (expired ? ' — expired' : '') + remove + '</span>';
      }
      /* one card per location (live from the shared LOC_DATA): header
         = name + type·district with a READ-ONLY pill; the location's
         assigned approver shown in a read-only field; delegations for
         that approver as chips; "+ Delegated approver" opens the modal
         with the approver preselected. Sasaran Tinggi locations are
         paired on the Approval Workflow page and are not listed here. */
      function dlgRender() {
        var all = dlgLoadAll();
        var locs = LOC_DATA.filter(function (l) { return !l.st; });
        /* same card anatomy as the Approval Workflow page (wf-loc):
           header row + a slots row (Approver field, arrow, delegated-
           approver button) + a note row. Delegation chips sit in a
           wf-held-list under the slots. */
        dlgList.innerHTML = locs.map(function (l) {
          var uid = locApproverFor(l.name);
          var aName = uid ? dlgNameFor(uid) : '';
          var mine = uid ? all.filter(function (d) { return d.approver === uid; }) : [];
          return '<div class="card wf-loc" data-loc="' + l.name + '">' +
            '<div class="wf-loc-head">' +
              '<div class="wf-loc-title">' +
                '<div>' +
                  '<div class="wf-loc-name">' + l.name + '</div>' +
                  '<div class="wf-loc-meta">' + l.type + ' · ' + (l.district || '—') + '</div>' +
                '</div>' +
              '</div>' +
              '<span class="dlg-ro">READ-ONLY</span>' +
            '</div>' +
            '<div class="wf-loc-slots">' +
              '<div class="wf-slot">' +
                '<span class="wf-slot-lab">' + ST_SHIELD + ' Approver</span>' +
                '<div class="dlg-appr-field">' + (aName || 'Not assigned') + '</div>' +
              '</div>' +
              '<div class="wf-chain" aria-hidden="true">' +
                '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>' +
              '</div>' +
              '<div class="wf-slot">' +
                '<span class="wf-slot-lab">' + ST_SHIELD + ' Delegated approver</span>' +
                '<button type="button" class="btn wf-combo-btn dlg-add" data-loc="' + l.name + '"' + (uid ? '' : ' disabled title="This location has no approver to delegate for"') + '>+ Delegated approver</button>' +
              '</div>' +
            '</div>' +
            (mine.length
              ? '<div class="wf-held-list">' + mine.map(dlgChip).join('') + '</div>'
              : '') +
          '</div>';
        }).join('');
      }

      /* "+ Delegated approver" on a card — open the modal with that
         location's approver preselected */
      dlgList.addEventListener('click', function (e) {
        var btn = e.target.closest('.dlg-add');
        if (!btn || btn.disabled) return;
        openDlgModal();
        var uid = locApproverFor(btn.getAttribute('data-loc'));
        if (uid) { $('#dlg-approver').value = uid; dlgFillDelegates(); }
      });

      /* fill the modal pickers: approver = every approver in the
         read-only roster; delegate = any roster member who is not the
         selected absent approver */
      function dlgFillPickers() {
        var selA = $('#dlg-approver'), selD = $('#dlg-delegate');
        var chosenA = selA.value;
        var opts = ST_APPROVERS.map(function (a) {
          return '<option value="' + a.id + '">' + a.name + '</option>';
        }).join('');
        selA.innerHTML = '<option value="">Select approver</option>' + opts;
        selA.value = chosenA;
        dlgFillDelegates();
      }
      function dlgFillDelegates() {
        var selA = $('#dlg-approver'), selD = $('#dlg-delegate');
        var chosenD = selD.value;
        selD.innerHTML = '<option value="">Select delegated approver</option>' +
          ST_APPROVERS.filter(function (a) { return a.id !== selA.value; }).map(function (a) {
            return '<option value="' + a.id + '">' + a.name + '</option>';
          }).join('');
        if (chosenD && selD.querySelector('option[value="' + chosenD + '"]')) selD.value = chosenD;
      }

      function openDlgModal() {
        ['f-dlg-approver', 'f-dlg-delegate', 'f-dlg-from-date', 'f-dlg-from-time', 'f-dlg-to-date', 'f-dlg-to-time'].forEach(function (f) { clearInvalid($('#' + f)); });
        $('#dlg-approver').value = '';
        $('#dlg-delegate').value = '';
        $('#dlg-from-date').value = '';
        $('#dlg-from-time').value = '';
        $('#dlg-to-date').value = '';
        $('#dlg-to-time').value = '';
        dlgClampDates();
        dlgFillPickers();
        dlgModal.classList.remove('hidden');
        $('#dlg-approver').focus();
      }
      function closeDlgModal() { dlgModal.classList.add('hidden'); }

      var dlgAddBtn = $('#btn-add-delegation');
      if (dlgAddBtn) dlgAddBtn.addEventListener('click', openDlgModal);
      $('#dlg-close').addEventListener('click', closeDlgModal);
      dlgModal.addEventListener('click', function (e) { if (e.target === dlgModal) closeDlgModal(); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !dlgModal.classList.contains('hidden')) closeDlgModal();
      });
      $('#dlg-approver').addEventListener('change', dlgFillDelegates);

      /* date fields mirror the visit application's clamp: past dates
         are greyed out (min=today), To date never before From date */
      function dlgTodayStr() {
        var d = new Date(), p = function (n) { return String(n).padStart(2, '0'); };
        return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
      }
      function dlgClampDates() {
        var fd = $('#dlg-from-date'), td = $('#dlg-to-date');
        if (!fd || !td) return;
        var today = dlgTodayStr();
        fd.setAttribute('min', today);
        td.setAttribute('min', fd.value || today);
        if (fd.value && td.value && td.value < fd.value) td.value = fd.value;
      }
      ['dlg-from-date', 'dlg-to-date'].forEach(function (id) {
        var el = $('#' + id);
        if (el) el.addEventListener('change', dlgClampDates);
      });

      $('#dlg-save').addEventListener('click', function () {
        var selA = $('#dlg-approver'), selD = $('#dlg-delegate');
        var fd = $('#dlg-from-date'), ft = $('#dlg-from-time');
        var td = $('#dlg-to-date'), tt = $('#dlg-to-time');
        var from = (fd.value && ft.value) ? fd.value + 'T' + ft.value : '';
        var to = (td.value && tt.value) ? td.value + 'T' + tt.value : '';
        var bad = null;
        ['f-dlg-approver', 'f-dlg-delegate', 'f-dlg-from-date', 'f-dlg-from-time', 'f-dlg-to-date', 'f-dlg-to-time'].forEach(function (f) { clearInvalid($('#' + f)); });
        if (!selA.value) { markInvalid($('#f-dlg-approver'), selA); bad = selA; }
        if (!selD.value) { markInvalid($('#f-dlg-delegate'), selD); if (!bad) bad = selD; }
        if (!fd.value) { markInvalid($('#f-dlg-from-date'), fd); if (!bad) bad = fd; }
        if (!ft.value) { markInvalid($('#f-dlg-from-time'), ft); if (!bad) bad = ft; }
        if (!td.value) { markInvalid($('#f-dlg-to-date'), td); if (!bad) bad = td; }
        if (!tt.value) { markInvalid($('#f-dlg-to-time'), tt); if (!bad) bad = tt; }
        if (!bad && to && from && to < from) { markInvalid($('#f-dlg-to-date'), td); bad = td; }
        if (bad) { toast('Please complete the highlighted fields', 'err'); return; }
        // TODO(integration): POST /api/admin/approvals/delegations
        // { approver, delegate, from, to }
        var list = dlgLoadAll();
        list.push({
          id: 'dlg-' + Date.now(),
          approver: selA.value,
          delegate: selD.value,
          from: from,
          to: to
        });
        dlgPersist(list);
        closeDlgModal();
        dlgRender();
        toast('Delegation added — ' + dlgNameFor(selD.value) + ' approves for ' + dlgNameFor(selA.value) + ' until ' + dlgFmt(to), 'ok');
      });

      /* remove a delegation chip (confirm modal, same pattern as guard
         removal) — the absent approver keeps their own privilege */
      var dlgConfirm = $('#delegation-remove-modal');
      if (dlgConfirm) {
        var dlgPendingId = null;
        function openDlgConfirm(id) {
          dlgPendingId = id;
          var all = dlgLoadAll();
          var d = all.filter(function (x) { return x.id === id; })[0];
          if (!d) return;
          $('#dlg-confirm-text').textContent = 'Remove ' + dlgNameFor(d.delegate) + ' as delegated approver for ' + dlgNameFor(d.approver) + ' (' + dlgFmt(d.from) + ' – ' + dlgFmt(d.to) + ')?';
          dlgConfirm.classList.remove('hidden');
        }
        function closeDlgConfirm() { dlgConfirm.classList.add('hidden'); }
        dlgList.addEventListener('click', function (e) {
          var btn = e.target.closest('.dlg-remove');
          if (btn) openDlgConfirm(btn.getAttribute('data-id'));
        });
        $('#dlg-confirm-close').addEventListener('click', closeDlgConfirm);
        $('#dlg-confirm-cancel').addEventListener('click', closeDlgConfirm);
        dlgConfirm.addEventListener('click', function (e) { if (e.target === dlgConfirm) closeDlgConfirm(); });
        document.addEventListener('keydown', function (e) {
          if (e.key === 'Escape' && !dlgConfirm.classList.contains('hidden')) closeDlgConfirm();
        });
        $('#dlg-confirm-remove').addEventListener('click', function () {
          if (!dlgPendingId) return;
          // TODO(integration): DELETE /api/admin/approvals/delegations/{id}
          dlgRemove(dlgPendingId);
          dlgPendingId = null;
          closeDlgConfirm();
          dlgRender();
          toast('Delegation removed', 'ok');
        });
      }

      dlgRender(); // initial render

      /* ---- location search (same pattern as Approval Workflow) ----
         matches location name, type of location and district; empty
         query shows everything. Filter is re-applied after every
         re-render (add/remove delegation) so it survives the
         innerHTML swap. */
      var dlgSearch = $('#dlg-search');
      var dlgSearchHint = $('#dlg-search-hint');
      function dlgApplySearch() {
        if (!dlgSearch) return;
        var q = (dlgSearch.value || '').trim().toLowerCase();
        var shown = 0;
        $$('.card.wf-loc', dlgList).forEach(function (c) {
          var loc = c.querySelector('.wf-loc-name');
          var meta = c.querySelector('.wf-loc-meta');
          var hay = ((loc ? loc.textContent : '') + ' ' + (meta ? meta.textContent : '')).toLowerCase();
          var hit = !q || hay.indexOf(q) >= 0;
          c.style.display = hit ? '' : 'none';
          if (hit) shown++;
        });
        if (dlgSearchHint) {
          if (q) {
            dlgSearchHint.textContent = shown
              ? shown + ' location' + (shown === 1 ? '' : 's') + ' match "' + q + '"'
              : 'No location matches "' + q + '"';
            dlgSearchHint.hidden = false;
          } else {
            dlgSearchHint.hidden = true;
          }
        }
      }
      if (dlgSearch) {
        dlgSearch.addEventListener('input', dlgApplySearch);
        var _dlgRender = dlgRender;
        dlgRender = function () { _dlgRender(); dlgApplySearch(); };
      }
    }

    /* Audit log — system admin (admin-audit.html). Data-driven table
       with search, date-range filter, action chips, sort by timestamp
       (newest/oldest), clear, and CSV export honouring the current
       filtration. */
    var afBody = $('#af-body');
    if (afBody) {
      var AUDIT_EVENTS = [
        { date: '2026-12-02', ts: '02 Dec 2026 · 09:15', actor: 'Sample Approver (HSE)', action: 'approved', label: 'Visit approved', detail: 'KUNCI-DEMO-013 · QR pass emailed to the visitor' },
        { date: '2026-12-02', ts: '02 Dec 2026 · 08:41', actor: 'sample.visitor@example.com', action: 'ticket', label: 'Helpdesk ticket', detail: 'KUNCI-DEMO-101 · sign-in issue reported' },
        { date: '2026-12-01', ts: '01 Dec 2026 · 17:32', actor: 'Sample Staff A (Operations)', action: 'role', label: 'Role changed', detail: 'Sample Staff D (HR) — approver rights granted (delegation)' },
        { date: '2026-12-01', ts: '01 Dec 2026 · 09:04', actor: 'Sample Guard', action: 'checkin', label: 'Visitor checked in', detail: 'KUNCI-DEMO-001 · vehicle photo recorded' },
        { date: '2026-11-30', ts: '30 Nov 2026 · 16:48', actor: 'Sample Approver (Engineering)', action: 'rejected', label: 'Visit rejected', detail: 'KUNCI-DEMO-009 · remark: visit window clashes with maintenance' },
        { date: '2026-11-30', ts: '30 Nov 2026 · 10:05', actor: 'Sample Guard', action: 'checkout', label: 'Visitor checked out', detail: 'KUNCI-DEMO-008' },
        { date: '2026-11-28', ts: '28 Nov 2026 · 09:12', actor: 'sample.guard@saj.com.my', action: 'ticket', label: 'Helpdesk ticket', detail: 'KUNCI-DEMO-099 · QR scanner issue reported' },
        { date: '2026-11-28', ts: '28 Nov 2026 · 11:30', actor: 'Sample Staff A (Operations)', action: 'role', label: 'Role changed', detail: 'Sample Staff E (Engineering) — approver rights granted' }
      ];
      var afFilter = { q: '', from: '', to: '', actions: [], sort: 'newest' }; // actions: [] = all
      var afVisible = AUDIT_EVENTS.slice();

      function afRow(ev) {
        return '<tr data-date="' + ev.date + '">' +
          '<td class="t-meta">' + ev.ts + '</td>' +
          '<td>' + ev.actor + '</td>' +
          '<td>' + ev.label + '</td>' +
          '<td class="t-meta">' + ev.detail + '</td>' +
        '</tr>';
      }
      function afApplyFilter() {
        var q = afFilter.q.toLowerCase();
        afVisible = AUDIT_EVENTS.filter(function (ev) {
          if (q && (ev.actor + ' ' + ev.label + ' ' + ev.action + ' ' + ev.detail).toLowerCase().indexOf(q) < 0) return false;
          if (afFilter.from && ev.date < afFilter.from) return false;
          if (afFilter.to && ev.date > afFilter.to) return false;
          if (afFilter.actions.length && afFilter.actions.indexOf(ev.action) < 0) return false;
          return true;
        });
        afVisible.sort(function (a, b) {
          var cmp = a.date < b.date ? -1 : (a.date > b.date ? 1 : a.ts < b.ts ? -1 : (a.ts > b.ts ? 1 : 0));
          return afFilter.sort === 'oldest' ? cmp : -cmp;
        });
        afBody.innerHTML = afVisible.map(afRow).join('') ||
          '<tr><td colspan="4" style="padding:14px; color:var(--k-ink-3); font-size:13px">No audit events match the current filter.</td></tr>';
        var filtered = !!(afFilter.q || afFilter.from || afFilter.to || afFilter.actions.length);
        $('#af-count').textContent = 'Showing ' + afVisible.length + ' of ' + AUDIT_EVENTS.length + ' events' +
          (filtered ? ' (filtered)' : '');
      }

      $('#af-search').addEventListener('input', function () { afFilter.q = this.value.trim(); afApplyFilter(); });
      $('#af-from').addEventListener('change', function () { afFilter.from = this.value; afApplyFilter(); });
      $('#af-to').addEventListener('change', function () { afFilter.to = this.value; afApplyFilter(); });
      /* action chips: multi-select toggle (no selection = all actions) */
      $$('#af-action-bar [data-audit-action]').forEach(function (chip) {
        chip.addEventListener('click', function () {
          var a = chip.getAttribute('data-audit-action');
          var i = afFilter.actions.indexOf(a);
          if (i >= 0) { afFilter.actions.splice(i, 1); chip.classList.remove('active'); }
          else { afFilter.actions.push(a); chip.classList.add('active'); }
          afApplyFilter();
        });
      });
      $$('#af-sort-bar [data-audit-sort]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          $$('#af-sort-bar [data-audit-sort]').forEach(function (b) { b.classList.remove('active'); });
          btn.classList.add('active');
          afFilter.sort = btn.getAttribute('data-audit-sort');
          afApplyFilter();
        });
      });
      $('#af-clear').addEventListener('click', function () {
        afFilter = { q: '', from: '', to: '', actions: [], sort: 'newest' };
        $('#af-search').value = ''; $('#af-from').value = ''; $('#af-to').value = '';
        $$('#af-action-bar [data-audit-action]').forEach(function (c) { c.classList.remove('active'); });
        $$('#af-sort-bar [data-audit-sort]').forEach(function (b) {
          b.classList.toggle('active', b.getAttribute('data-audit-sort') === 'newest');
        });
        afApplyFilter();
        toast('Filters cleared', 'info');
      });

      /* CSV export: the currently filtered rows only */
      $('#btn-audit-export').addEventListener('click', function () {
        var HEAD = ['Timestamp', 'Actor', 'Action', 'Detail'];
        function cell(v) {
          v = String(v == null ? '' : v);
          return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
        }
        var lines = [HEAD.join(',')];
        afVisible.forEach(function (ev) {
          lines.push([ev.ts, ev.actor, ev.label, ev.detail].map(cell).join(','));
        });
        // BOM so Excel opens the UTF-8 file with correct encoding
        var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'kunci-audit-log-' + new Date().toISOString().slice(0, 10) + '.csv';
        document.body.appendChild(a);
        a.click();
        a.remove();
        toast('Exported ' + afVisible.length + ' audit event(s) to CSV', 'ok');
      });

      afApplyFilter(); // initial render
    }

    /* User privileges — super admin (superadmin-users.html). Internal SAJ
       staff list (Entra ID accounts) shown as two-line cards: name ·
       email · department on the first line, Approver / Admin / S. Admin
       checkboxes on the second (S. Admin read-only — managed in Entra
       ID). Toggling a checkbox saves immediately. Search, filter by
       department and privileges, clear, and an add-user modal. */
    var usersList = $('#users-list');
    if (usersList) {
      var ufFilter = { q: '', dept: '', priv: '' };
      var auModal = $('#adduser-modal');

      /* privilege membership read straight from a row's checkboxes —
         they are the source of truth in this mockup */
      function rowPrivs(row) {
        return {
          approver: !!(row.querySelector('[data-priv="approver"]') || {}).checked,
          admin: !!(row.querySelector('[data-priv="admin"]') || {}).checked,
          superadmin: !!(row.querySelector('[data-priv="superadmin"]') || {}).checked
        };
      }
      function ufVisibleRows() {
        var q = ufFilter.q.toLowerCase();
        return $$('#users-list .user-row[data-user]').filter(function (row) {
          var name = row.getAttribute('data-name') || '';
          var email = row.getAttribute('data-email') || '';
          var dept = row.getAttribute('data-dept') || '';
          var hay = (name + ' ' + email + ' ' + dept).toLowerCase();
          if (q && hay.indexOf(q) < 0) return false;
          if (ufFilter.dept && dept !== ufFilter.dept) return false;
          if (ufFilter.priv) {
            var privs = rowPrivs(row);
            if (ufFilter.priv === 'staff') {
              if (privs.approver || privs.admin || privs.superadmin) return false;
            } else if (!privs[ufFilter.priv]) return false;
          }
          return true;
        });
      }
      function ufApplyFilter() {
        var rows = ufVisibleRows();
        $$('#users-list .user-row[data-user]').forEach(function (row) {
          row.style.display = rows.indexOf(row) >= 0 ? '' : 'none';
        });
        var filtered = !!(ufFilter.q || ufFilter.dept || ufFilter.priv);
        $('#uf-count').textContent = 'Showing ' + rows.length + ' of ' + $$('#users-list .user-row[data-user]').length + ' staff' +
          (filtered ? ' (filtered)' : '');
      }
      $('#uf-search').addEventListener('input', function () { ufFilter.q = this.value.trim(); ufApplyFilter(); });
      $('#uf-dept').addEventListener('change', function () { ufFilter.dept = this.value; ufApplyFilter(); });
      $('#uf-priv').addEventListener('change', function () { ufFilter.priv = this.value; ufApplyFilter(); });
      $('#uf-clear').addEventListener('click', function () {
        ufFilter = { q: '', dept: '', priv: '' };
        $('#uf-search').value = ''; $('#uf-dept').value = ''; $('#uf-priv').value = '';
        ufApplyFilter();
        toast('Filters cleared', 'info');
      });

      /* inline privilege toggle — the checkbox IS the editor. The super
         admin checkbox is disabled (Entra ID) and never fires here. The
         Sasaran Tinggi slot ASSIGNMENT itself lives on the Approval
         Workflow page.
         Tier coherence: super admin implies admin implies approver. A
         super admin therefore always shows Admin (and Approver) checked —
         unticking Admin on a super admin snaps it back, and unticking
         Approver on an admin snaps back too. */
      usersList.addEventListener('change', function (e) {
        var box = e.target;
        if (!box.matches || !box.matches('input[type="checkbox"][data-priv]')) return;
        var row = box.closest('.user-row');
        var privs = rowPrivs(row);
        var adminBox = row.querySelector('[data-priv="admin"]');
        var approverBox = row.querySelector('[data-priv="approver"]');
        var corrected = false; // true when a tier rule overrode the click
        if (privs.superadmin) {
          // super admin ⇒ admin ⇒ approver: both stay checked
          if (!privs.admin) { adminBox.checked = true; privs.admin = true; corrected = true; }
          if (!privs.approver) { approverBox.checked = true; privs.approver = true; corrected = true; }
        } else if (privs.admin && !privs.approver) {
          // admin ⇒ approver
          approverBox.checked = true;
          privs.approver = true;
          corrected = true;
        }
        // TODO(integration): PUT /api/admin/users/{id}/privileges
        // { approver, admin } — the super admin flag is Entra ID only.
        var name = row.getAttribute('data-name');
        var privName = box.getAttribute('data-priv') === 'approver' ? 'Approver' : 'Admin';
        if (corrected) {
          toast('Tier rules — ' + name + ' must remain ' +
            (privs.superadmin ? 'Admin and Approver (super admin implies both)' : 'an Approver (admin implies approver)'), 'info');
        } else {
          toast(privName + (box.checked ? ' granted to ' : ' removed from ') + name, 'ok');
        }
        ufApplyFilter(); // a privilege filter may now include/exclude this row
      });

      /* add user — grants KUNCI access to an existing SAJ Entra ID
         account. The row lands in the list as plain staff. */
      function closeAddUser() { auModal.classList.add('hidden'); }
      var addBtn = $('#btn-add-user');
      if (addBtn) addBtn.addEventListener('click', function () {
        ['f-au-name', 'f-au-email', 'f-au-dept'].forEach(function (f) { clearInvalid($('#' + f)); });
        $('#au-name').value = '';
        $('#au-email').value = '';
        $('#au-dept').value = '';
        auModal.classList.remove('hidden');
        $('#au-name').focus();
      });
      $('#au-close').addEventListener('click', closeAddUser);
      auModal.addEventListener('click', function (e) { if (e.target === auModal) closeAddUser(); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !auModal.classList.contains('hidden')) closeAddUser();
      });
      $('#au-save').addEventListener('click', function () {
        var name = $('#au-name'), email = $('#au-email'), dept = $('#au-dept');
        var bad = null;
        clearInvalid($('#f-au-name')); clearInvalid($('#f-au-email')); clearInvalid($('#f-au-dept'));
        if (name.value.trim().length < 2) { markInvalid($('#f-au-name'), name); bad = name; }
        // SAJ corporate Entra ID address
        if (!/@saj\.com\.my$/i.test(email.value.trim())) { markInvalid($('#f-au-email'), email); if (!bad) bad = email; }
        if (!dept.value) { markInvalid($('#f-au-dept'), dept); if (!bad) bad = dept; }
        if (bad) { toast('Please complete the highlighted fields', 'err'); return; }
        // TODO(integration): POST /api/admin/users — provision KUNCI
        // access for the Entra ID account.
        var id = 'sample.staff.' + String.fromCharCode(97 + Math.floor(Math.random() * 26)) + Date.now() % 100;
        var rowEl = document.createElement('div');
        rowEl.className = 'user-row';
        rowEl.setAttribute('data-user', id);
        rowEl.setAttribute('data-name', name.value.trim());
        rowEl.setAttribute('data-email', email.value.trim());
        rowEl.setAttribute('data-dept', dept.value);
        rowEl.innerHTML =
          '<div class="ur-line1">' +
            '<span class="ur-name">' + name.value.trim() + '</span>' +
            '<span class="ur-email">' + email.value.trim() + '</span>' +
            '<span class="ur-dept">' + dept.value + '</span>' +
          '</div>' +
          '<div class="ur-line2">' +
            '<label class="check ur-priv"><input type="checkbox" data-priv="approver"><span>Approver</span></label>' +
            '<label class="check ur-priv"><input type="checkbox" data-priv="admin"><span>Admin</span></label>' +
            '<label class="check ur-priv ur-priv-ro" title="Super admin is managed in Microsoft Entra ID — read-only"><input type="checkbox" data-priv="superadmin" disabled><span>S. Admin</span></label>' +
          '</div>';
        usersList.appendChild(rowEl);
        closeAddUser();
        ufApplyFilter();
        toast('User added — ' + name.value.trim() + ' can now sign in with Entra ID', 'ok');
      });

      /* one-time tier coherence pass on load: every super admin row shows
         Admin and Approver checked (super admin ⇒ admin ⇒ approver), and
         every admin shows Approver checked — the seeded HTML should
         already respect this, but Entra ID flag changes can land a row
         out of order. */
      $$('#users-list .user-row[data-user]').forEach(function (row) {
        var privs = rowPrivs(row);
        if (privs.superadmin) {
          if (!privs.admin) row.querySelector('[data-priv="admin"]').checked = true;
          if (!privs.approver) row.querySelector('[data-priv="approver"]').checked = true;
        } else if (privs.admin && !privs.approver) {
          row.querySelector('[data-priv="approver"]').checked = true;
        }
      });

      ufApplyFilter(); // initial render
    }

    /* Guard Management — super admin (superadmin-guards.html). SAJ
       accounts granted guard-post sign-in, rendered from the persisted
       guard roster (guardLoadAll — see the store helpers at the top of
       the file) as two-line cards: name · email · assigned location on
       the first line, edit and remove actions on the second (edit opens
       a modal to change the email and location; removal — confirm
       modal — revokes the account's guard sign-in). "Add guard" opens
       a modal that grants guard access to an existing SAJ email.
       The "Assigned location" pickers (add/edit/filter) are filled
       from the shared LOC_DATA — the exact same list the Configuration
       page maintains, so the two screens can never drift apart.
       "Manage Location" (beside Add guard) opens a compact editor over
       the same dataset: add, rename, district reassign, toggle Sasaran
       Tinggi and delete — with deletes blocked while any guard is
       still assigned to the location. */
    var guardsList = $('#guards-list');
    if (guardsList) {
      var gfFilter = { q: '', post: '' };
      var agModal = $('#addguard-modal');
      var rgModal = $('#removeguard-modal');
      var egModal = $('#editguard-modal');
      var mlModal = $('#manageloc-modal');

      /* fill a location <select> from LOC_DATA (optionally preselecting
         one) — Guard Management's dropdowns always mirror Configuration */
      function gfLocOptions(selected) {
        return '<option value="">Select location</option>' +
          LOC_DATA.map(function (l) {
            return '<option' + (l.name === selected ? ' selected' : '') + '>' + l.name + '</option>';
          }).join('');
      }
      /* the filter dropdown: "All locations" + every configured location */
      function gfPopulateLocFilter() {
        var cur = $('#gf-post').value;
        $('#gf-post').innerHTML = '<option value="">All locations</option>' +
          LOC_DATA.map(function (l) {
            return '<option' + (l.name === cur ? ' selected' : '') + '>' + l.name + '</option>';
          }).join('');
      }

      function guardRowHtml(g) {
        var duty = guardDutyLocs(g);
        var dutyHtml = duty.length > 1
          ? duty.map(function (l, i) {
              return '<span class="ur-dept">' + (i === 0 ? l : l + ' (additional)') + '</span>';
            }).join('')
          : '<span class="ur-dept">' + (duty[0] || 'No location assigned') + '</span>';
        return '<div class="user-row" data-guard="' + g.id + '" data-name="' + g.name + '" data-email="' + g.email + '" data-post="' + g.loc + '" data-extra-locs="' + (g.extraLocs || []).join('|') + '">' +
          '<div class="ur-line1">' +
            '<span class="ur-name">' + g.name + '</span>' +
            '<span class="ur-email">' + g.email + '</span>' +
            dutyHtml +
          '</div>' +
          '<div class="ur-line2">' +
            '<button type="button" class="btn btn-sm guard-edit" data-name="' + g.name + '">Edit</button>' +
            '<button type="button" class="btn btn-sm guard-remove" data-name="' + g.name + '">Remove access</button>' +
          '</div>' +
        '</div>';
      }

      function guardRenderRows() {
        var guards = guardLoadAll();
        guardsList.innerHTML = guards.map(guardRowHtml).join('') ||
          '<div class="user-row"><div class="ur-line1"><span class="ur-name">No guards yet — use Add guard.</span></div></div>';
        gfApplyFilter();
      }

      function gfVisibleRows() {
        var q = gfFilter.q.toLowerCase();
        return $$('#guards-list .user-row[data-guard]').filter(function (row) {
          var name = row.getAttribute('data-name') || '';
          var email = row.getAttribute('data-email') || '';
        var post = row.getAttribute('data-post') || '';
        var extras = (row.getAttribute('data-extra-locs') || '').split('|').filter(function (x) { return !!x; });
        var hay = (name + ' ' + email + ' ' + post + ' ' + extras.join(' ')).toLowerCase();
        if (q && hay.indexOf(q) < 0) return false;
        if (gfFilter.post && post !== gfFilter.post && extras.indexOf(gfFilter.post) < 0) return false;
          return true;
        });
      }
      function gfApplyFilter() {
        var rows = gfVisibleRows();
        $$('#guards-list .user-row[data-guard]').forEach(function (row) {
          row.style.display = rows.indexOf(row) >= 0 ? '' : 'none';
        });
        var filtered = !!(gfFilter.q || gfFilter.post);
        $('#gf-count').textContent = 'Showing ' + rows.length + ' of ' + $$('#guards-list .user-row[data-guard]').length + ' guards' +
          (filtered ? ' (filtered)' : '');
      }
      $('#gf-search').addEventListener('input', function () { gfFilter.q = this.value.trim(); gfApplyFilter(); });
      $('#gf-post').addEventListener('change', function () { gfFilter.post = this.value; gfApplyFilter(); });
      $('#gf-clear').addEventListener('click', function () {
        gfFilter = { q: '', post: '' };
        $('#gf-search').value = ''; $('#gf-post').value = '';
        gfApplyFilter();
        toast('Filters cleared', 'info');
      });

      /* add guard — grants guard-role sign-in to an existing SAJ
         account email */
      function closeAddGuard() { agModal.classList.add('hidden'); }
      $('#btn-add-guard').addEventListener('click', function () {
        ['f-ag-name', 'f-ag-email', 'f-ag-post'].forEach(function (f) { clearInvalid($('#' + f)); });
        $('#ag-name').value = '';
        $('#ag-email').value = '';
        $('#ag-post').innerHTML = gfLocOptions('');
        $('#ag-post').value = '';
        agModal.classList.remove('hidden');
        $('#ag-name').focus();
      });
      $('#ag-close').addEventListener('click', closeAddGuard);
      agModal.addEventListener('click', function (e) { if (e.target === agModal) closeAddGuard(); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !agModal.classList.contains('hidden')) closeAddGuard();
      });
      $('#ag-save').addEventListener('click', function () {
        var name = $('#ag-name'), email = $('#ag-email'), post = $('#ag-post');
        var bad = null;
        clearInvalid($('#f-ag-name')); clearInvalid($('#f-ag-email')); clearInvalid($('#f-ag-post'));
        if (name.value.trim().length < 2) { markInvalid($('#f-ag-name'), name); bad = name; }
        // SAJ corporate address — the account the guard signs in with
        if (!/@saj\.com\.my$/i.test(email.value.trim())) { markInvalid($('#f-ag-email'), email); if (!bad) bad = email; }
        if (!post.value) { markInvalid($('#f-ag-post'), post); if (!bad) bad = post; }
        if (bad) { toast('Please complete the highlighted fields', 'err'); return; }
        // TODO(integration): POST /api/admin/guards — grant guard-role
        // sign-in to the SAJ account.
        var guards = guardLoadAll();
        var id = 'sample.guard.' + String.fromCharCode(97 + Math.floor(Math.random() * 26)) + Date.now() % 100;
        var g = { id: id, name: name.value.trim(), email: email.value.trim(), loc: post.value, extraLocs: [] };
        guards.push(g);
        guardPersistAll(guards); // the check-in page enforces this location on scans
        guardRenderRows();
        closeAddGuard();
        toast('Guard added — ' + g.name + ' can now sign in as guard at ' + g.loc, 'ok');
      });

      /* edit guard — modal pre-filled with the row's email, Location
         of Duty and Additional Locations of Duty (unlimited rows);
         saving writes them all back onto the roster */
      var pendingEdit = null;
      function closeEditGuard() { egModal.classList.add('hidden'); pendingEdit = null; }
      /* one removable row per Additional Location of Duty — the add
         button appends rows without limit */
      function egAddLocRow(value) {
        var wrap = document.createElement('div');
        wrap.className = 'flex items-center gap-2';
        var sel = document.createElement('select');
        sel.className = 'select eg-add-loc-select';
        sel.innerHTML = gfLocOptions(value);
        sel.value = value || '';
        var rm = document.createElement('button');
        rm.type = 'button';
        rm.className = 'btn btn-sm eg-add-loc-rm';
        rm.setAttribute('aria-label', 'Remove additional location');
        rm.innerHTML = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>';
        wrap.appendChild(sel); wrap.appendChild(rm);
        $('#eg-add-locs').appendChild(wrap);
      }
      function egClearLocRows() { $('#eg-add-locs').innerHTML = ''; }
      guardsList.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('.guard-edit') : null;
        if (!btn) return;
        pendingEdit = btn.closest('.user-row[data-guard]');
        if (!pendingEdit) return;
        clearInvalid($('#f-eg-email')); clearInvalid($('#f-eg-post'));
        $('#eg-name').value = pendingEdit.getAttribute('data-name') || '';
        $('#eg-email').value = pendingEdit.getAttribute('data-email') || '';
        $('#eg-post').innerHTML = gfLocOptions(pendingEdit.getAttribute('data-post'));
        egClearLocRows();
        (pendingEdit.getAttribute('data-extra-locs') || '').split('|').filter(function (x) { return !!x; })
          .forEach(function (loc) { egAddLocRow(loc); });
        egModal.classList.remove('hidden');
        $('#eg-email').focus();
      });
      $('#eg-add-loc').addEventListener('click', function () { egAddLocRow(''); });
      $('#eg-add-locs').addEventListener('click', function (e) {
        var rm = e.target.closest ? e.target.closest('.eg-add-loc-rm') : null;
        if (rm) rm.closest('.flex').remove();
      });
      $('#eg-close').addEventListener('click', closeEditGuard);
      $('#eg-cancel').addEventListener('click', closeEditGuard);
      egModal.addEventListener('click', function (e) { if (e.target === egModal) closeEditGuard(); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !egModal.classList.contains('hidden')) closeEditGuard();
      });
      $('#eg-save').addEventListener('click', function () {
        if (!pendingEdit) { closeEditGuard(); return; }
        var email = $('#eg-email'), post = $('#eg-post');
        clearInvalid($('#f-eg-email')); clearInvalid($('#f-eg-post'));
        var bad = null;
        // SAJ corporate address — the account the guard signs in with
        if (!/@saj\.com\.my$/i.test(email.value.trim())) { markInvalid($('#f-eg-email'), email); bad = email; }
        if (!post.value) { markInvalid($('#f-eg-post'), post); if (!bad) bad = post; }
        // Additional Locations of Duty — deduplicated, and never equal
        // to the primary location
        var extras = $$('#eg-add-locs .eg-add-loc-select')
          .map(function (s) { return s.value; })
          .filter(function (v, i, arr) { return v && v !== post.value && arr.indexOf(v) === i; });
        if (bad) { toast('Please complete the highlighted fields', 'err'); return; }
        // TODO(integration): PATCH /api/admin/guards/{id} — update the
        // guard account's email, Location of Duty and Additional
        // Locations of Duty.
        var id = pendingEdit.getAttribute('data-guard');
        var emailVal = email.value.trim(), postVal = post.value;
        var guards = guardLoadAll().map(function (g) {
          return g.id === id ? { id: g.id, name: g.name, email: emailVal, loc: postVal, extraLocs: extras } : g;
        });
        guardPersistAll(guardPersistsExtraLocs(guards));
        guardRenderRows();
        closeEditGuard();
        toast('Guard updated — ' + pendingEdit.getAttribute('data-name'), 'ok');
      });

      /* remove guard — confirm modal, then the row is dropped and the
         account loses guard sign-in */
      var pendingRemove = null;
      function closeRemoveGuard() { rgModal.classList.add('hidden'); pendingRemove = null; }
      guardsList.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('.guard-remove') : null;
        if (!btn) return;
        pendingRemove = btn.closest('.user-row[data-guard]');
        $('#rg-msg').textContent = 'Remove guard access for ' + btn.getAttribute('data-name') + '? They will no longer be able to sign in to the guard post.';
        rgModal.classList.remove('hidden');
      });
      $('#rg-close').addEventListener('click', closeRemoveGuard);
      $('#rg-cancel').addEventListener('click', closeRemoveGuard);
      rgModal.addEventListener('click', function (e) { if (e.target === rgModal) closeRemoveGuard(); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !rgModal.classList.contains('hidden')) closeRemoveGuard();
      });
      $('#rg-confirm').addEventListener('click', function () {
        if (pendingRemove) {
          // TODO(integration): DELETE /api/admin/guards/{id} — revoke
          // guard-role sign-in for the account.
          var id = pendingRemove.getAttribute('data-guard');
          var name = pendingRemove.getAttribute('data-name');
          guardPersistAll(guardLoadAll().filter(function (g) { return g.id !== id; }));
          toast('Guard access removed — ' + name, 'ok');
        }
        closeRemoveGuard();
        guardRenderRows();
      });

      /* ---- Manage Location — compact editor over the shared LOC_DATA.
         The same dataset the Configuration page's Location list edits:
         adds/renames/district changes/ST flags persist through
         stPersistLocData() so Configuration, Guard Management and the
         visit forms all see them (cross-tab via the storage event). */
      function closeManageLoc() { mlModal.classList.add('hidden'); }
      $('#btn-manage-loc').addEventListener('click', function () {
        ['f-ml-name', 'f-ml-type', 'f-ml-district'].forEach(function (f) { clearInvalid($('#' + f)); });
        $('#ml-name').value = '';
        $('#ml-type').innerHTML = '<option value="">Select type</option>' +
          allTypes().map(function (t) { return '<option>' + t + '</option>'; }).join('');
        $('#ml-type').value = '';
        $('#ml-type').value = '';
        $('#ml-district').innerHTML = '<option value="">Select district</option>' +
          allDistricts().map(function (d) { return '<option>' + d + '</option>'; }).join('');
        $('#ml-district').value = '';
        $('#ml-st').checked = false;
        mlRenderRows();
        mlModal.classList.remove('hidden');
        $('#ml-name').focus();
      });
      function mlRenderRows() {
        $('#ml-list').innerHTML = LOC_DATA.map(function (l, i) {
          return '<div class="user-row" data-ml="' + i + '">' +
            '<div class="ur-line1">' +
              '<span class="ur-name">' + l.name + (l.st ? ' ' + stTag() : '') + '</span>' +
              '<span class="ur-dept">' + l.type + ' · ' + (l.district || '—') + '</span>' +
              '<span class="ur-email">' + guardCountForLoc(l.name) + ' guard' + (guardCountForLoc(l.name) === 1 ? '' : 's') + '</span>' +
            '</div>' +
            '<div class="ur-line2">' +
              '<button type="button" class="btn btn-sm" data-ml-edit="' + i + '">Modify</button>' +
              '<button type="button" class="btn btn-reject btn-sm" data-ml-del="' + i + '">Remove</button>' +
            '</div>' +
          '</div>';
        }).join('') || '<div class="user-row"><span class="ur-name">No locations — add one below.</span></div>';
      }
      /* add / save-edit of the inline editor form */
      var mlEditing = null; // location name being modified, or null = adding
      $('#ml-save').addEventListener('click', function () {
        var name = $('#ml-name'), type = $('#ml-type'), district = $('#ml-district');
        clearInvalid($('#f-ml-name')); clearInvalid($('#f-ml-type')); clearInvalid($('#f-ml-district'));
        var bad = false;
        if (name.value.trim().length < 2) { markInvalid($('#f-ml-name'), name); bad = true; }
        if (!type.value) { markInvalid($('#f-ml-type'), type); bad = true; }
        if (!district.value) { markInvalid($('#f-ml-district'), district); bad = true; }
        if (bad) { toast('Please complete the highlighted fields', 'err'); return; }
        var stVal = $('#ml-st').checked;
        var newName = name.value.trim();
        if (mlEditing) {
          // TODO(integration): PUT /api/admin/config/location — rename +
          // reassign type/district/ST flag.
          var oldName = mlEditing;
          LOC_DATA.forEach(function (l) {
            if (l.name === oldName) { l.name = newName; l.type = type.value; l.district = district.value; l.st = stVal; }
          });
          // guards assigned to the old name follow the rename (primary
          // or additional duty)
          var guards = guardLoadAll().map(function (g) {
            if (g.loc !== oldName && !(g.extraLocs || []).length) return g;
            var ng = { id: g.id, name: g.name, email: g.email, loc: g.loc === oldName ? newName : g.loc, extraLocs: (g.extraLocs || []).slice() };
            ng.extraLocs = ng.extraLocs.map(function (x) { return x === oldName ? newName : x; });
            return ng;
          });
          guardPersistAll(guardPersistsExtraLocs(guards));
          mlEditing = null;
          $('#ml-save').textContent = 'Add location';
          $('#ml-editor-title').textContent = 'Add a location';
          toast('Location saved — ' + newName, 'ok');
        } else {
          // TODO(integration): POST /api/admin/config/location — add item.
          if (locByName(newName)) { toast('A location named ' + newName + ' already exists', 'err'); return; }
          LOC_DATA.push({ name: newName, type: type.value, district: district.value, st: stVal });
          toast('Location added — ' + newName, 'ok');
        }
        stPersistLocData(); // Configuration + visit forms see it live (other tabs via storage)
        // reset the form for the next entry
        $('#ml-name').value = ''; $('#ml-type').value = ''; $('#ml-st').checked = false;
        $('#ml-district').innerHTML = '<option value="">Select district</option>' +
          allDistricts().map(function (d) { return '<option>' + d + '</option>'; }).join('');
        $('#ml-district').value = '';
        mlRenderRows();
        gfFilter.post = ''; $('#gf-post').value = ''; // filter may reference a renamed/removed location
      });
      /* modify → prefill the form; remove → blocked while guards hold it */
      $('#ml-list').addEventListener('click', function (e) {
        var editBtn = e.target.closest ? e.target.closest('[data-ml-edit]') : null;
        if (editBtn) {
          var l = LOC_DATA[parseInt(editBtn.getAttribute('data-ml-edit'), 10)];
          if (!l) return;
          mlEditing = l.name;
          $('#ml-editor-title').textContent = 'Modify — ' + l.name;
          $('#ml-save').textContent = 'Save changes';
          $('#ml-name').value = l.name;
          $('#ml-type').value = l.type;
          $('#ml-district').innerHTML = '<option value="">Select district</option>' +
            allDistricts().map(function (d) { return '<option' + (d === l.district ? ' selected' : '') + '>' + d + '</option>'; }).join('');
          $('#ml-st').checked = !!l.st;
          $('#ml-name').focus();
          return;
        }
        var delBtn = e.target.closest ? e.target.closest('[data-ml-del]') : null;
        if (delBtn) {
          var i = parseInt(delBtn.getAttribute('data-ml-del'), 10);
          var loc = LOC_DATA[i];
          if (!loc) return;
          var n = guardCountForLoc(loc.name);
          if (n > 0) {
            // deletion guard: reassign the guards first — a dangling
            // guard assignment would silently break check-in gating
            toast('Cannot remove ' + loc.name + ' — ' + n + ' guard' + (n === 1 ? ' is' : 's are') + ' still assigned to it. Reassign them first.', 'err');
            return;
          }
          LOC_DATA.splice(i, 1);
          stPersistLocData();
          mlRenderRows();
          toast(loc.name + ' removed', 'ok');
        }
      });
      $('#ml-close').addEventListener('click', closeManageLoc);
      mlModal.addEventListener('click', function (e) { if (e.target === mlModal) closeManageLoc(); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !mlModal.classList.contains('hidden')) closeManageLoc();
      });
      /* realtime: a Configuration edit in another tab updates the open
         modal's list and the location filter (stRestoreLocData happens
         on the storage handler registered below) */
      window.addEventListener('storage', function (e) {
        if (e.key !== LOC_STORE_KEY) return;
        gfPopulateLocFilter();
        if (mlModal && !mlModal.classList.contains('hidden')) mlRenderRows();
      });

      gfPopulateLocFilter();
      guardRenderRows(); // initial render from the persisted roster
    }

    /* Configuration — super admin (superadmin-configuration.html).
       Five reference lists that feed the visit application dropdowns.
       Chip tabs switch lists; add opens a modal (Location also picks a
       parent type), rename opens a modal, remove asks for
       confirmation, and items can be reordered by dragging the grip or
       using the up/down buttons. All changes are simulated (TODO: REST
       endpoints). */
    var cfgBody = $('#cfg-body');
    if (cfgBody) {
      /* seed data is derived from the shared LOC_DATA (top of file) —
         one source of truth shared with the visit application forms.
         Types, districts and the location assignments (type + district
         per location) all come from there; the lists below are live
         views, so Configuration edits drive the form cascade. */
      var CFG_LISTS = {
        'loc-type':   { label: 'Type of Location', items: allTypes() },
        'district':   { label: 'District', items: allDistricts() },
        'location':   { label: 'Location', items: LOC_DATA.map(function (l) {
          return { name: l.name, parent: l.type, district: l.district, st: !!l.st };
        }) },
        'department': { label: 'Department', items: CFG_DEPTS.slice() },
        'user':       { label: 'Users', items: CFG_USERS.slice() },
        'purpose':    { label: 'Purpose of Visit', items: ['Meeting', 'Site visit', 'Inspection', 'Maintenance', 'Delivery', 'Document drop-off'] },
        'visit-type': { label: 'Type of Visitor', items: ['School / University', 'Contractor', 'Government', 'SAJ / Group'] }
      };
      var cfgList = null; // id of the selected list
      var cfgEditIdx = -1, cfgDelIdx = -1;
      /* "Parked under" assignments for the lists whose items are plain
         strings (Location keeps its district on the item itself; Users
         keep their department on the item). A District is parked under
         a Type of Location; a Department is parked under a Location.
         TODO(integration): the parent reference is a column on the
         config row — PATCH /api/admin/config/{list}/{id} { parent }. */
      var cfgPark = { district: {}, department: {} };
      // seed each district's parked-under type from the shared dataset
      // (the type of the first location found in that district)
      (function seedDistrictParks() {
        LOC_DATA.forEach(function (l) {
          if (l.district && l.type && !cfgPark.district[l.district]) cfgPark.district[l.district] = l.type;
        });
      })();
      var cfgAddModal = $('#cfg-add-modal'), cfgEditModal = $('#cfg-edit-modal'), cfgDelModal = $('#cfg-del-modal');
      var cfgDragSrc = -1; // index of the row being dragged
      /* the Configuration page owns the dataset: on first visit the
         seed is persisted; on later visits the persisted dataset
         (already restored at load, before CFG_LISTS was derived from
         it) IS the current list — reordering only changes row order
         here, the dataset itself is unchanged. */
      if (!localStorage.getItem(LOC_STORE_KEY)) stPersistLocData();

      function cfgIsLocation() { return cfgList === 'location'; }
      function cfgIsUser() { return cfgList === 'user'; }

      function cfgRender() {
        if (!cfgList) return;
        var list = CFG_LISTS[cfgList];
        if (cfgIsUser()) {
          $('#cfg-hint').textContent = list.label + ' — ' + list.items.length + ' internal SAJ staff, grouped by department. Use Add item to grant a user access.';
          $('#cfg-th-name').textContent = 'User';
          $('#cfg-th-meta').textContent = 'Email · Department';
          // users sort by department, then name — no drag/arrow reordering
          list.items.sort(function (a, b) {
            return a.dept === b.dept
              ? String(a.name).localeCompare(String(b.name))
              : String(a.dept).localeCompare(String(b.dept));
          });
          var uRows = list.items.map(function (u, i) {
            return '<tr data-cfg-index="' + i + '">' +
              '<td class="cfg-cell">' + u.name + '</td>' +
              '<td class="t-meta">' + u.email + ' · ' + u.dept + '</td>' +
              '<td class="t-act"><div class="t-act-row">' +
                '<button type="button" class="btn btn-sm" data-cfg-edit="' + i + '">Modify</button>' +
                '<button type="button" class="btn btn-reject btn-sm" data-cfg-del="' + i + '">Remove</button>' +
              '</div></td>' +
            '</tr>';
          }).join('');
          cfgBody.innerHTML = uRows ||
            '<tr><td colspan="3" style="padding:14px; color:var(--k-ink-3); font-size:13px">No users yet — use Add item.</td></tr>';
          return;
        }
        $('#cfg-hint').textContent = list.label + ' — ' + list.items.length + ' item' + (list.items.length === 1 ? '' : 's') + '. Drag the grip or use the arrows to reorder.';
        $('#cfg-th-name').textContent = cfgIsLocation() ? 'Location' : list.label;
        $('#cfg-th-meta').textContent = cfgIsLocation() ? 'Type of location · District' : 'Used in';
        var rows = list.items.map(function (item, i) {
          var name = cfgIsLocation() ? item.name : item;
          var meta = cfgIsLocation()
            ? item.parent + ' · ' + (item.district || '—') + (item.st ? ' · ' + stTag() : '')
            : (list.label === 'Purpose of Visit' ? 'Purpose dropdown (step 2)' : (list.label === 'Department' ? 'Department dropdown (step 2)' : (list.label === 'District' ? 'District dropdown (step 2)' : 'Location dropdown (step 2)')));
          return '<tr data-cfg-index="' + i + '" draggable="true">' +
            '<td class="cfg-cell"><span class="cfg-grip" data-cfg-grip="' + i + '" title="Drag to reorder" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="5" r="1.6"/><circle cx="15" cy="5" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="19" r="1.6"/><circle cx="15" cy="19" r="1.6"/></svg></span>' + name + (cfgIsLocation() && item.st ? ' ' + stTag() : '') + '</td>' +
            '<td class="t-meta">' + meta + '</td>' +
            '<td class="t-act"><div class="t-act-row">' +
              '<button type="button" class="btn btn-sm cfg-move" data-cfg-up="' + i + '"' + (i === 0 ? ' disabled' : '') + ' aria-label="Move ' + name + ' up">↑</button>' +
              '<button type="button" class="btn btn-sm cfg-move" data-cfg-down="' + i + '"' + (i === list.items.length - 1 ? ' disabled' : '') + ' aria-label="Move ' + name + ' down">↓</button>' +
              '<button type="button" class="btn btn-sm" data-cfg-edit="' + i + '">Modify</button>' +
              '<button type="button" class="btn btn-reject btn-sm" data-cfg-del="' + i + '">Remove</button>' +
            '</div></td>' +
          '</tr>';
        }).join('');
        cfgBody.innerHTML = rows ||
          '<tr><td colspan="3" style="padding:14px; color:var(--k-ink-3); font-size:13px">No items in this list yet — use Add item.</td></tr>';
        cfgApplySearch();
      }

      /* ---- per-list search: filters the visible rows live (rows are
         hidden, not removed, so reorder indices stay valid); the query
         is reset when switching tabs. Re-applied after every render. */
      var cfgSearch = $('#cfg-search');
      var cfgSearchHint = $('#cfg-search-hint');
      function cfgApplySearch() {
        if (!cfgSearch) return;
        var q = (cfgSearch.value || '').trim().toLowerCase();
        var shown = 0;
        $$('#cfg-body tr[data-cfg-index]').forEach(function (row) {
          var hay = row.textContent.toLowerCase();
          var hit = !q || hay.indexOf(q) >= 0;
          row.style.display = hit ? '' : 'none';
          if (hit) shown++;
        });
        if (cfgSearchHint) {
          if (q) {
            cfgSearchHint.textContent = shown
              ? shown + ' of ' + CFG_LISTS[cfgList].items.length + ' item' + (CFG_LISTS[cfgList].items.length === 1 ? '' : 's') + ' match "' + q + '"'
              : 'No item matches "' + q + '"';
            cfgSearchHint.hidden = false;
          } else {
            cfgSearchHint.hidden = true;
          }
        }
      }
      if (cfgSearch) {
        cfgSearch.addEventListener('input', cfgApplySearch);
        // switching tabs clears the query — each list starts unfiltered
        $$('#cfg-tabs [data-cfg-list]').forEach(function (chip) {
          chip.addEventListener('click', function () {
            cfgSearch.value = '';
            if (cfgSearchHint) cfgSearchHint.hidden = true;
          });
        });
      }

      /* reorder: move an item from one index to another. The rows then
         animate to their new positions with a FLIP transition — each
         row's pre-render position is captured, the list re-renders, and
         every row that shifted starts translated back at its old
         position and glides home (zeroed on transitionend). Rows that
         didn't move don't animate. Honours prefers-reduced-motion.
         TODO(integration): PUT /api/admin/config/{list}/order — persist
         the new order. */
      var CFG_MOVE_MS = 380;
      /* clear any leftover animation state (inline transform/transition,
         settle class) so rows are measured at their true resting
         positions — transitionend can be missed entirely when the tab
         renders in the background, so cleanup never depends on it. */
      function cfgClearAnim() {
        $$('#cfg-body tr[data-cfg-index]').forEach(function (row) {
          row.style.transform = '';
          row.style.transition = '';
          row.classList.remove('cfg-landed');
        });
      }
      function cfgFlip(from, to) {
        cfgClearAnim();
        // First: record where each row (keyed by item) sits now
        var items = CFG_LISTS[cfgList].items;
        var before = {};
        $$('#cfg-body tr[data-cfg-index]').forEach(function (row) {
          var i = parseInt(row.getAttribute('data-cfg-index'), 10);
          before[items[i] && (cfgIsLocation() ? items[i].name : items[i])] = row.getBoundingClientRect().top;
        });
        // Last: apply the move + re-render
        items.splice(to, 0, items.splice(from, 1)[0]);
        cfgRender();
        // Invert + Play: rows that moved get a translateY back to their
        // old position, then transition to 0. The moved row also gets a
        // brief settle pulse (cfg-landed) confirming where it landed.
        if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        var moved = 0;
        $$('#cfg-body tr[data-cfg-index]').forEach(function (row) {
          var i = parseInt(row.getAttribute('data-cfg-index'), 10);
          var key = items[i] && (cfgIsLocation() ? items[i].name : items[i]);
          var oldTop = before[key];
          if (oldTop == null) return;
          var delta = oldTop - row.getBoundingClientRect().top;
          if (Math.abs(delta) < 2) return;
          moved++;
          if (i === to) row.classList.add('cfg-landed');
          row.style.transform = 'translateY(' + delta + 'px)';
          row.style.transition = 'none';
          // force a style flush so the inverted position is the start state
          void row.offsetWidth;
          row.style.transition = 'transform ' + CFG_MOVE_MS + 'ms cubic-bezier(.22,.9,.28,1)';
          row.style.transform = 'translateY(0)';
        });
        // cleanup: transitionend when it fires, plus a timeout fallback
        // that always runs (background tabs may never dispatch the event)
        setTimeout(cfgClearAnim, CFG_MOVE_MS + 250);
        return moved;
      }

      function cfgMove(from, to) {
        if (from === to || from < 0 || to < 0) return;
        var items = CFG_LISTS[cfgList].items;
        if (from >= items.length || to >= items.length) return;
        cfgFlip(from, to);
        var name = cfgIsLocation() ? items[to].name : items[to];
        toast(name + ' moved to position ' + (to + 1), 'ok');
      }

      /* up/down buttons — rows re-render, so delegate */
      document.addEventListener('click', function (e) {
        var upBtn = e.target.closest ? e.target.closest('[data-cfg-up]') : null;
        if (upBtn && !upBtn.disabled) {
          var i = parseInt(upBtn.getAttribute('data-cfg-up'), 10);
          cfgMove(i, i - 1);
          return;
        }
        var downBtn = e.target.closest ? e.target.closest('[data-cfg-down]') : null;
        if (downBtn && !downBtn.disabled) {
          var j = parseInt(downBtn.getAttribute('data-cfg-down'), 10);
          cfgMove(j, j + 1);
        }
      });

      /* HTML5 drag & drop on the table rows (the grip starts the drag).
         dragover marks the drop target; drop reorders live. */
      cfgBody.addEventListener('dragstart', function (e) {
        var row = e.target.closest ? e.target.closest('tr[data-cfg-index]') : null;
        if (!row) return;
        cfgDragSrc = parseInt(row.getAttribute('data-cfg-index'), 10);
        row.classList.add('cfg-dragging');
        try { e.dataTransfer.setData('text/plain', String(cfgDragSrc)); } catch (err) {}
        e.dataTransfer.effectAllowed = 'move';
      });
      cfgBody.addEventListener('dragend', function (e) {
        var row = e.target.closest ? e.target.closest('tr[data-cfg-index]') : null;
        if (row) row.classList.remove('cfg-dragging');
        $$('#cfg-body tr.cfg-over').forEach(function (r) { r.classList.remove('cfg-over'); });
      });
      cfgBody.addEventListener('dragover', function (e) {
        var row = e.target.closest ? e.target.closest('tr[data-cfg-index]') : null;
        if (!row) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        $$('#cfg-body tr.cfg-over').forEach(function (r) { if (r !== row) r.classList.remove('cfg-over'); });
        row.classList.add('cfg-over');
      });
      cfgBody.addEventListener('dragleave', function (e) {
        var row = e.target.closest ? e.target.closest('tr[data-cfg-index]') : null;
        if (row && row.contains(e.relatedTarget)) return;
        if (row) row.classList.remove('cfg-over');
      });
      cfgBody.addEventListener('drop', function (e) {
        var row = e.target.closest ? e.target.closest('tr[data-cfg-index]') : null;
        if (!row) return;
        e.preventDefault();
        var to = parseInt(row.getAttribute('data-cfg-index'), 10);
        $$('#cfg-body tr.cfg-over').forEach(function (r) { r.classList.remove('cfg-over'); });
        cfgMove(cfgDragSrc, to);
        cfgDragSrc = -1;
      });

      /* tab switching */
      $$('#cfg-tabs [data-cfg-list]').forEach(function (chip) {
        chip.addEventListener('click', function () {
          $$('#cfg-tabs [data-cfg-list]').forEach(function (c) {
            c.classList.remove('active'); c.setAttribute('aria-selected', 'false');
          });
          chip.classList.add('active'); chip.setAttribute('aria-selected', 'true');
          cfgList = chip.getAttribute('data-cfg-list');
          cfgRender();
        });
      });

      /* entry state: open on the first list (Type of Location) — the
         page never shows the "select a list" empty state on arrival */
      cfgList = 'loc-type';
      cfgRender();

      /* add modal — Location needs the parent type + district pickers;
         Users need email + department */
      function openCfgAdd() {
        if (!cfgList) { toast('Select a list first', 'err'); return; }
        clearInvalid($('#f-cfg-name')); clearInvalid($('#f-cfg-parent')); clearInvalid($('#f-cfg-district'));
        clearInvalid($('#f-cfg-email')); clearInvalid($('#f-cfg-dept'));
        $('#cfg-input-name').value = '';
        $('#cfg-input-name').placeholder = cfgIsLocation() ? 'e.g. WTP Senai' : (cfgIsUser() ? 'e.g. Sample Staff H (Operations)' : (cfgList === 'district' ? 'e.g. New district' : 'e.g. New ' + CFG_LISTS[cfgList].label.toLowerCase()));
        var parentWrap = $('#f-cfg-parent'), parentSel = $('#cfg-input-parent');
        var districtWrap = $('#f-cfg-district'), districtSel = $('#cfg-input-district');
        parentWrap.classList.toggle('hidden', !cfgIsLocation());
        districtWrap.classList.toggle('hidden', !cfgIsLocation());
        if (cfgIsLocation()) {
          parentSel.innerHTML = '<option value="">Select type of location</option>' +
            CFG_LISTS['loc-type'].items.map(function (t) { return '<option>' + t + '</option>'; }).join('');
          parentSel.value = '';
          districtSel.innerHTML = '<option value="">Select district</option>' +
            CFG_LISTS['district'].items.map(function (d) { return '<option>' + d + '</option>'; }).join('');
          districtSel.value = '';
        }
        $('#f-cfg-add-st').classList.toggle('hidden', !cfgIsLocation());
        $('#cfg-input-add-st').checked = false;
        $('#f-cfg-email').classList.toggle('hidden', !cfgIsUser());
        $('#f-cfg-dept').classList.toggle('hidden', !cfgIsUser());
        if (cfgIsUser()) {
          $('#cfg-input-email').value = '';
          var deptSel = $('#cfg-input-dept');
          deptSel.innerHTML = '<option value="">Select department</option>' +
            CFG_LISTS['department'].items.map(function (d) { return '<option>' + d + '</option>'; }).join('');
          deptSel.value = '';
        }
        $('#cfg-add-title').textContent = 'Add — ' + CFG_LISTS[cfgList].label;
        cfgAddModal.classList.remove('hidden');
        $('#cfg-input-name').focus();
      }
      function closeCfgAdd() { cfgAddModal.classList.add('hidden'); }
      $('#cfg-add').addEventListener('click', openCfgAdd);
      $('#cfg-add-close').addEventListener('click', closeCfgAdd);
      cfgAddModal.addEventListener('click', function (e) { if (e.target === cfgAddModal) closeCfgAdd(); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !cfgAddModal.classList.contains('hidden')) closeCfgAdd();
      });
      $('#cfg-add-save').addEventListener('click', function () {
        var name = $('#cfg-input-name');
        var parent = $('#cfg-input-parent');
        var district = $('#cfg-input-district');
        clearInvalid($('#f-cfg-name')); clearInvalid($('#f-cfg-parent')); clearInvalid($('#f-cfg-district'));
        clearInvalid($('#f-cfg-email')); clearInvalid($('#f-cfg-dept'));
        var bad = false;
        if (name.value.trim().length < 2) { markInvalid($('#f-cfg-name'), name); bad = true; }
        if (cfgIsLocation() && !parent.value) { markInvalid($('#f-cfg-parent'), parent); bad = true; }
        if (cfgIsLocation() && !district.value) { markInvalid($('#f-cfg-district'), district); bad = true; }
        if (cfgIsUser() && !EMAIL_RE.test($('#cfg-input-email').value.trim())) { markInvalid($('#f-cfg-email'), $('#cfg-input-email')); bad = true; }
        if (cfgIsUser() && !$('#cfg-input-dept').value) { markInvalid($('#f-cfg-dept'), $('#cfg-input-dept')); bad = true; }
        if (bad) return;
        // TODO(integration): POST /api/admin/config/{list} — add item.
        var value = name.value.trim();
        if (cfgIsLocation()) {
          var stAdd = $('#cfg-input-add-st').checked;
          CFG_LISTS.location.items.push({ name: value, parent: parent.value, district: district.value, st: stAdd });
          // keep the shared dataset in sync — the visit form's cascade reads it
          LOC_DATA.push({ name: value, type: parent.value, district: district.value, st: stAdd });
          stPersistLocData(); // other tabs see the new location (and its ST flag) live
        } else if (cfgIsUser()) {
          // a new user lands in the department picked in the modal
          // TODO(integration): POST /api/admin/users — provision the
          // Entra ID account with this department.
          CFG_LISTS.user.items.push({ name: value, email: $('#cfg-input-email').value.trim(), dept: $('#cfg-input-dept').value });
        } else {
          CFG_LISTS[cfgList].items.push(value);
          if (cfgList === 'loc-type' || cfgList === 'district') {
            // a new type/district exists in the reference lists even
            // before any location is assigned to it
            // (no LOC_DATA entry until a location is added under it)
          }
        }
        closeCfgAdd();
        cfgRender();
        toast(value + ' added to ' + CFG_LISTS[cfgList].label, 'ok');
      });

      /* rename / remove — rows re-render, so delegate */
      document.addEventListener('click', function (e) {
        var editBtn = e.target.closest ? e.target.closest('[data-cfg-edit]') : null;
        if (editBtn) {
          cfgEditIdx = parseInt(editBtn.getAttribute('data-cfg-edit'), 10);
          var item = CFG_LISTS[cfgList].items[cfgEditIdx];
          $('#cfg-input-rename').value = (cfgIsLocation() || cfgIsUser()) ? item.name : item;
          clearInvalid($('#f-cfg-rename'));
          $('#cfg-edit-title').textContent = 'Modify — ' + CFG_LISTS[cfgList].label;
          /* "Parked under" — each dependent list shows its parent in the
             Modify modal: District → Type of Location, Location →
             District, Department → Location, Users → Department
             (optional, may be left empty). */
          var parkWrap = $('#f-cfg-edit-park');
          var parkSel = $('#cfg-input-edit-park');
          var parkLabel = $('#cfg-edit-park-label');
          var parkSrc = null, parkCur = '';
          if (cfgList === 'district') {
            parkSrc = CFG_LISTS['loc-type'].items; parkCur = cfgPark.district[item] || '';
            parkLabel.textContent = 'Parked under : Type of Location *';
          } else if (cfgIsLocation()) {
            parkSrc = CFG_LISTS['district'].items; parkCur = item.district || '';
            parkLabel.textContent = 'Parked under : District *';
          } else if (cfgList === 'department') {
            parkSrc = LOC_DATA.map(function (l) { return l.name; }); parkCur = cfgPark.department[item] || '';
            parkLabel.textContent = 'Parked under : Location *';
          } else if (cfgIsUser()) {
            parkSrc = CFG_LISTS['department'].items; parkCur = item.parkDept || '';
            parkLabel.textContent = 'Parked under : Department (optional)';
          }
          parkWrap.classList.toggle('hidden', !parkSrc);
          // the Sasaran Tinggi flag is a Location-only concern
          $('#f-cfg-edit-st').classList.toggle('hidden', !cfgIsLocation());
          if (parkSrc) {
            parkSel.innerHTML = '<option value="">' + (cfgIsUser() ? 'No department' : 'Select') + '</option>' +
              parkSrc.map(function (d) { return '<option' + (d === parkCur ? ' selected' : '') + '>' + d + '</option>'; }).join('');
          }
          if (cfgIsLocation()) {
            $('#cfg-input-edit-st').checked = !!item.st;
          }
          cfgEditModal.classList.remove('hidden');
          $('#cfg-input-rename').focus();
          return;
        }
        var delBtn = e.target.closest ? e.target.closest('[data-cfg-del]') : null;
        if (delBtn) {
          cfgDelIdx = parseInt(delBtn.getAttribute('data-cfg-del'), 10);
          var dItem = CFG_LISTS[cfgList].items[cfgDelIdx];
          var dName = (cfgIsLocation() || cfgIsUser()) ? dItem.name : dItem;
          var dNote = cfgIsUser() ? '? The user loses KUNCI access.' : '? This affects new visit applications.';
          $('#cfg-del-text').textContent = 'Remove "' + dName + '" from ' + CFG_LISTS[cfgList].label + dNote;
          cfgDelModal.classList.remove('hidden');
        }
      });
      function closeCfgEdit() { cfgEditModal.classList.add('hidden'); }
      $('#cfg-edit-close').addEventListener('click', closeCfgEdit);
      $('#cfg-edit-cancel').addEventListener('click', closeCfgEdit);
      cfgEditModal.addEventListener('click', function (e) { if (e.target === cfgEditModal) closeCfgEdit(); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !cfgEditModal.classList.contains('hidden')) closeCfgEdit();
      });
      $('#cfg-edit-save').addEventListener('click', function () {
        var input = $('#cfg-input-rename');
        clearInvalid($('#f-cfg-rename')); clearInvalid($('#f-cfg-edit-park'));
        if (input.value.trim().length < 2) { markInvalid($('#f-cfg-rename'), input); return; }
        var newPark = $('#cfg-input-edit-park').value;
        // Users' parked-under department is optional — every other list requires it
        if (!cfgIsUser() && $('#f-cfg-edit-park').classList.contains('hidden') === false && !newPark) { markInvalid($('#f-cfg-edit-park'), $('#cfg-input-edit-park')); return; }
        // TODO(integration): PUT /api/admin/config/{list}/{index} — rename,
        // plus PATCH of the parked-under parent reference.
        var old = CFG_LISTS[cfgList].items[cfgEditIdx];
        var oldName = (cfgIsLocation() || cfgIsUser()) ? old.name : old;
        var oldDistrict = cfgIsLocation() ? old.district : null;
        var oldSt = cfgIsLocation() ? !!old.st : false;
        var oldPark = (cfgList === 'district' ? cfgPark.district[oldName] : (cfgList === 'department' ? cfgPark.department[oldName] : (cfgIsUser() ? old.parkDept : null)));
        if (cfgIsLocation() || cfgIsUser()) old.name = input.value.trim(); else CFG_LISTS[cfgList].items[cfgEditIdx] = input.value.trim();
        /* keep the shared dataset in sync: renames and parked-under
           reassignments of locations, renames of types or districts
           all propagate to the visit form's cascade */
        if (cfgIsLocation()) {
          var l = LOC_DATA.filter(function (x) { return x.name === oldName; })[0];
          if (l) { l.name = input.value.trim(); l.district = newPark; }
          old.district = newPark;
          var newSt = $('#cfg-input-edit-st').checked;
          if (l) l.st = newSt;
          old.st = newSt;
          /* a rename or district change can also move the record in
             the shared array (LOC_DATA is matched by name on the other
             pages) — persist so every tab sees the same dataset */
          stPersistLocData();
        } else if (cfgList === 'loc-type') {
          LOC_DATA.forEach(function (x) { if (x.type === oldName) x.type = input.value.trim(); });
          // districts parked under this type follow the rename
          Object.keys(cfgPark.district).forEach(function (d) {
            if (cfgPark.district[d] === oldName) cfgPark.district[d] = input.value.trim();
          });
          stPersistLocData();
        } else if (cfgList === 'district') {
          LOC_DATA.forEach(function (x) { if (x.district === oldName) x.district = input.value.trim(); });
          // the district's parked-under type follows the rename
          if (oldPark) { cfgPark.district[input.value.trim()] = oldPark; delete cfgPark.district[oldName]; }
          else if (newPark) { cfgPark.district[input.value.trim()] = newPark; }
          stPersistLocData();
        } else if (cfgList === 'department') {
          if (newPark) cfgPark.department[input.value.trim()] = newPark; else delete cfgPark.department[oldName];
        } else if (cfgIsUser()) {
          old.parkDept = newPark || '';
        }
        closeCfgEdit();
        cfgRender();
        var stNote = (cfgIsLocation() && newSt !== oldSt) ? (newSt ? ' — marked as Sasaran Tinggi (2 approvers required)' : ' — Sasaran Tinggi removed') : '';
        var parkNote = (!cfgIsUser() && newPark && newPark !== oldPark) ? ' — parked under ' + newPark : '';
        toast('Saved — ' + input.value.trim() + stNote + parkNote, 'ok');
      });
      function closeCfgDel() { cfgDelModal.classList.add('hidden'); }
      $('#cfg-del-close').addEventListener('click', closeCfgDel);
      $('#cfg-del-cancel').addEventListener('click', closeCfgDel);
      cfgDelModal.addEventListener('click', function (e) { if (e.target === cfgDelModal) closeCfgDel(); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !cfgDelModal.classList.contains('hidden')) closeCfgDel();
      });
      $('#cfg-del-ok').addEventListener('click', function () {
        // TODO(integration): DELETE /api/admin/config/{list}/{index}.
        /* deletion guard FIRST (before splicing the row out): locations,
           types and districts still referenced by guard assignments
           cannot be removed — reassign the guards in Guard Management
           first. Same rule as Manage Location. */
        var dTarget = CFG_LISTS[cfgList].items[cfgDelIdx];
        var dTargetName = dTarget && (cfgIsLocation() || cfgIsUser()) ? dTarget.name : dTarget;
        var blockedNames = [];
        if (cfgIsLocation() && guardCountForLoc(dTargetName) > 0) blockedNames.push(dTargetName);
        if (cfgList === 'loc-type') {
          LOC_DATA.forEach(function (l) { if (l.type === dTargetName && guardCountForLoc(l.name) > 0) blockedNames.push(l.name); });
        }
        if (cfgList === 'district') {
          LOC_DATA.forEach(function (l) { if (l.district === dTargetName && guardCountForLoc(l.name) > 0) blockedNames.push(l.name); });
        }
        if (blockedNames.length) {
          closeCfgDel();
          cfgRender();
          toast('Cannot remove ' + dTargetName + ' — guard' + (blockedNames.length === 1 ? ' is' : 's are') + ' still assigned to ' + blockedNames.join(', ') + '. Reassign them first (Guard Management).', 'err');
          return;
        }
        var removed = CFG_LISTS[cfgList].items.splice(cfgDelIdx, 1)[0];
        /* removing a type of location or a district also drops the
           locations that reference it — keeps the dependent dropdowns
           consistent with the 3-level cascade. The shared LOC_DATA is
           filtered the same way so the visit form cascade follows. */
        if (cfgList === 'loc-type') {
          CFG_LISTS.location.items = CFG_LISTS.location.items.filter(function (l) { return l.parent !== removed; });
          LOC_DATA = LOC_DATA.filter(function (l) { return l.type !== removed; });
        }
        if (cfgList === 'district') {
          CFG_LISTS.location.items = CFG_LISTS.location.items.filter(function (l) { return l.district !== removed; });
          LOC_DATA = LOC_DATA.filter(function (l) { return l.district !== removed; });
        }
        if (cfgList === 'department') {
          delete cfgPark.department[removed];
        }
        if (cfgIsLocation()) {
          LOC_DATA = LOC_DATA.filter(function (l) { return l.name !== removed.name; });
        }
        stPersistLocData(); // removals propagate to other tabs too
        closeCfgDel();
        cfgRender();
        toast(((cfgIsLocation() || cfgIsUser()) ? removed.name : removed) + ' removed', 'ok');
      });
    }

    /* QR / detail modal — dashboard + my-visit pages (visitor & staff).
       Row-level visit data keyed by the row's data-visit ref; the QR view
       for approved visits, full details otherwise. */
    var dModal = $('#detail-modal');
    if (dModal) {
      var MY_VISITS = {
        'KUNCI-DEMO-001': { status: 'approved', visitor: 'Sample Visitor', type: 'School / University — SMK Taman Universiti 2', host: 'Sample Approver (Operations)', dept: 'Operations', purpose: 'Meeting', loc: 'Sungai Layang (Sultan Iskandar) WTP · LRA / WTP', when: '17 Nov 2026 · 09:00 – 12:00', approvedBy: 'Sample Approver (HSE)', chronology: [
          { label: 'Visit submitted', ts: '14 Nov 2026 · 10:22', by: 'Sample Visitor' },
          { label: 'Visit approved', ts: '14 Nov 2026 · 16:05', by: 'Sample Approver (HSE)' }
        ] },
        'KUNCI-DEMO-002': { status: 'pending', visitor: 'Sample Visitor', type: 'School / University — SMK Taman Universiti 2', host: 'Sample Staff A (Operations)', dept: 'Operations', purpose: 'Site visit', loc: 'Semangar WTP · LRA / WTP', when: '21 Nov 2026 · 14:00 – 17:00', chronology: [
          { label: 'Visit submitted', ts: '30 Nov 2026 · 09:14', by: 'Sample Visitor' },
          { label: 'Pending approval', ts: '—', by: 'Waiting for ' + 'Sample Staff A (Operations)' }
        ] },
        'KUNCI-DEMO-003': { status: 'completed', visitor: 'Sample Visitor', type: 'School / University — SMK Taman Universiti 2', host: 'Sample Staff C (Finance)', dept: 'Finance', purpose: 'Document drop-off', loc: 'HQ Johor Bahru · HQ', when: '03 Nov 2026 · 10:00 – 11:00', approvedBy: 'Sample Staff C (Finance) (delegated)', checkedIn: '10:05', checkedOut: '10:52', chronology: [
          { label: 'Visit submitted', ts: '31 Oct 2026 · 15:40', by: 'Sample Visitor' },
          { label: 'Visit approved', ts: '01 Nov 2026 · 08:31', by: 'Sample Staff C (Finance) (delegated)' },
          { label: 'Checked in at guard post', ts: '03 Nov 2026 · 10:05', by: 'Sample Guard' },
          { label: 'Checked out at guard post', ts: '03 Nov 2026 · 10:52', by: 'Sample Guard' }
        ] },
        'KUNCI-DEMO-004': { status: 'rejected', visitor: 'Sample Visitor', type: 'Contractor — XYZ Works Sdn Bhd', host: 'Sample Approver (Engineering)', dept: 'Engineering', purpose: 'Construction', loc: 'Linggiu WTP · LRA / WTP', when: '28 Oct 2026 · 08:00 – 17:00', rejectedBy: 'Sample Approver (Engineering)', remark: 'Visit window clashes with scheduled shutdown works', chronology: [
          { label: 'Visit submitted', ts: '25 Oct 2026 · 11:02', by: 'Sample Visitor' },
          { label: 'Visit rejected', ts: '26 Oct 2026 · 09:47', by: 'Sample Approver (Engineering)' }
        ] },
        'KUNCI-DEMO-020': { status: 'approved', visitor: 'Sample Staff A (Operations)', type: 'SAJ / Group — Ranhill SAJ', host: 'Sample Approver (Operations)', dept: 'Operations', purpose: 'Meeting', loc: 'Sungai Layang (Sultan Iskandar) WTP · LRA / WTP', when: '02 Dec 2026 · 09:00 – 12:00', approvedBy: 'Sample Approver (HSE)', chronology: [
          { label: 'Visit submitted', ts: '29 Nov 2026 · 14:18', by: 'Sample Staff A (Operations)' },
          { label: 'Visit approved', ts: '30 Nov 2026 · 08:52', by: 'Sample Approver (HSE)' }
        ] },
        'KUNCI-DEMO-021': { status: 'pending', visitor: 'Sample Staff A (Operations)', type: 'SAJ / Group — Ranhill SAJ', host: 'Sample Staff C (Finance)', dept: 'Finance', purpose: 'Meeting', loc: 'HQ Johor Bahru · HQ', when: '05 Dec 2026 · 10:00 – 11:00', chronology: [
          { label: 'Visit submitted', ts: '02 Dec 2026 · 11:36', by: 'Sample Staff A (Operations)' },
          { label: 'Pending approval', ts: '—', by: 'Waiting for Sample Staff C (Finance)' }
        ] },
        'KUNCI-DEMO-022': { status: 'rejected', visitor: 'Sample Staff A (Operations)', type: 'SAJ / Group — Ranhill SAJ', host: 'Sample Staff B (Engineering)', dept: 'Engineering', purpose: 'Site visit', loc: 'Batu Pahat Depot · Depot', when: '20 Nov 2026 · 14:00 – 17:00', rejectedBy: 'Sample Staff B (Engineering)', remark: 'Visit window clashing with shutdown works', chronology: [
          { label: 'Visit submitted', ts: '17 Nov 2026 · 16:09', by: 'Sample Staff A (Operations)' },
          { label: 'Visit rejected', ts: '18 Nov 2026 · 10:24', by: 'Sample Staff B (Engineering)' }
        ] }
      };
      function myStatusBadge(s) {
        var map = { approved: ['badge-approved', 'Approved'], pending: ['badge-pending', 'Pending approval'], completed: ['badge-completed', 'Completed'], rejected: ['badge-rejected', 'Rejected'] };
        var b = map[s] || map.pending;
        return '<span class="badge ' + b[0] + '">' + b[1] + '</span>';
      }
      function myDetailHtml(v) {
        // every row always shows; unfilled fields render as "—"
        var isRejected = v.status === 'rejected';
        return '<dl class="review-dl" aria-label="Visit details">' +
          '<dt>Visitor</dt><dd>' + (v.visitor || '—') + '</dd>' +
          '<dt>Type of visitor</dt><dd>' + (v.type || '—') + '</dd>' +
          '<dt>Person to visit</dt><dd>' + (v.host || '—') + (v.dept ? ' (' + v.dept + ')' : '') + '</dd>' +
          '<dt>Purpose</dt><dd>' + (v.purpose || '—') + '</dd>' +
          '<dt>Location</dt><dd>' + (v.loc || '—') + (isSasaranTinggi(v.loc) ? ' ' + stTag() : '') + '</dd>' +
          '<dt>Visit date &amp; time</dt><dd>' + (v.when || '—') + '</dd>' +
          '<dt>' + (isRejected ? 'Rejected by' : 'Approved by') + '</dt><dd>' + (isRejected ? (v.rejectedBy || '—') : (v.approvedBy || '—')) + '</dd>' +
          '<dt>Checked in</dt><dd>' + (v.checkedIn || '—') + '</dd>' +
          '<dt>Checked out</dt><dd>' + (v.checkedOut || '—') + '</dd>' +
          (v.remark ? '<dt>Remark</dt><dd>' + v.remark + '</dd>' : '') +
        '</dl>' + myChronologyHtml(v);
      }
      /* Chronology timeline: the visit's lifecycle events in order
         (submitted → approved/rejected → checked in → checked out).
         Uses the same .chrono timeline style as the guard pages'
         chronology modal; visits without chronology data (mock
         fallback rows) show no timeline. */
      function myChronologyHtml(v) {
        var events = v.chronology || [];
        if (!events.length) return '';
        var items = events.map(function (ev, i) {
          var last = i === events.length - 1;
          return '<li class="' + (last ? 'done' : '') + '">' +
            '<div class="c-t">' + ev.label + '</div>' +
            '<div class="c-d">' + (ev.ts && ev.ts !== '—' ? ev.ts : 'Pending') + '</div>' +
            '<div class="c-m">' + (ev.by || '') + '</div>' +
          '</li>';
        }).join('');
        return '<div class="chrono-section" aria-label="Visit chronology">' +
          '<div class="chrono-h">Chronology</div>' +
          '<ol class="chrono">' + items + '</ol>' +
        '</div>';
      }
      function openDetail(title, bodyHtml, ref) {
        detailRef = ref || null; // remembered so the storage listener can re-render
        $('#detail-title').textContent = title;
        $('#detail-body').innerHTML = bodyHtml;
        dModal.classList.remove('hidden');
        $('#detail-close').focus();
      }
      function closeDetail() { dModal.classList.add('hidden'); detailRef = null; }

      /* realtime Sasaran Tinggi flag: when Configuration (in another
         tab) flags or unflags the location of the visit shown in an
         open modal, re-render that modal so the shield follows the
         location's CURRENT state. */
      var detailRef = null;
      window.addEventListener('storage', function (e) {
        if (e.key !== LOC_STORE_KEY) return;
        stRestoreLocData();
        if (dModal.classList.contains('hidden') || !detailRef) return;
        var v = MY_VISITS[detailRef];
        if (!v) return;
        $('#detail-body').innerHTML =
          '<div style="margin-bottom:14px">' + myStatusBadge(v.status) + '</div>' + myDetailHtml(v);
      });

      /* QR PASS — full-screen view. The code fills the screen (up to
         ~82% of the smaller viewport dimension) so the guard can scan
         it easily at the post, especially on the visitor's phone. */
      var qrModal = $('#qr-modal');
      if (qrModal) {
        var qrRef = null; // remembered so the storage listener can re-render
        function openQrPass(ref, v) {
          qrRef = ref;
          var cells = '';
          for (var r = 0; r < 21; r++) {
            for (var c = 0; c < 21; c++) {
              var on = (r < 7 && c < 7) || (r < 7 && c > 13) || (r > 13 && c < 7)
                ? (r % 6 === 0 || c % 6 === 0 || (r > 1 && r < 5 && c > 1 && c < 5))
                : ((r * 7 + c * 13) % 5 < 2);
              if (on) cells += '<rect x="' + c + '" y="' + r + '" width="1" height="1" fill="#1E293B"/>';
            }
          }
          $('#qr-modal-title').textContent = 'QR Pass';
          $('#qr-modal-body').innerHTML =
            '<div class="qr-pass">' +
              '<div class="qr-ref-line">' + ref + '</div>' +
              '<div class="qr-stage">' +
                '<div class="qr-big" aria-label="Mock QR code">' +
                  '<svg viewBox="0 0 21 21" shape-rendering="crispEdges">' + cells + '</svg>' +
                '</div>' +
                '<div class="qr-line"><b>' + (v.loc || '—') + '</b> · ' + (v.when || '—') + (isSasaranTinggi(v.loc) ? ' ' + stTag() : '') + '</div>' +
                myStatusBadge('approved') +
                '<p class="qr-hint">Show this pass to the guard at the post for scanning.</p>' +
              '</div>' +
              '<div class="qr-details">' + myDetailHtml(v) + '</div>' +
            '</div>';
          qrModal.classList.remove('hidden');
          $('#qr-modal-close').focus();
        }
        function closeQrPass() { qrModal.classList.add('hidden'); qrRef = null; }
        $('#qr-modal-close').addEventListener('click', closeQrPass);
        qrModal.addEventListener('click', function (e) { if (e.target === qrModal) closeQrPass(); });
        document.addEventListener('keydown', function (e) {
          if (e.key === 'Escape' && !qrModal.classList.contains('hidden')) closeQrPass();
        });
        /* realtime Sasaran Tinggi flag on the open QR pass — same
           rationale as the detail modal above */
        window.addEventListener('storage', function (e) {
          if (e.key !== LOC_STORE_KEY) return;
          stRestoreLocData();
          if (qrModal.classList.contains('hidden') || !qrRef) return;
          var v = MY_VISITS[qrRef];
          if (v) openQrPass(qrRef, v); // re-render with current flags
        });
        $$('[data-qr]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var ref = (btn.closest('.visit-row') || {}).getAttribute ? (btn.closest('.visit-row').getAttribute('data-visit') || 'KUNCI-DEMO-001') : 'KUNCI-DEMO-001';
            if (btn.closest('tr')) ref = (btn.closest('tr').getAttribute('data-visit') || 'KUNCI-DEMO-001');
            var v = MY_VISITS[ref] || MY_VISITS['KUNCI-DEMO-001'];
            openQrPass(ref, v);
          });
        });
      }
      $$('[data-detail]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var row = btn.closest('.visit-row');
          var ref = row ? (row.getAttribute('data-visit') || row.querySelector('.v-ref').textContent.trim()) : null;
          var v = MY_VISITS[ref];
          if (v) {
            openDetail('Visit details — ' + ref,
              '<div style="margin-bottom:14px">' + myStatusBadge(v.status) + '</div>' + myDetailHtml(v), ref);
          } else {
            // fallback (dashboard rows without a data-visit key)
            openDetail('Visit details',
              '<p><b>Ref:</b> KUNCI-DEMO-00x (mock)</p><p>Full visit details screen is a separate mockup scope.</p>');
          }
        });
      });
      $('#detail-close').addEventListener('click', closeDetail);
      dModal.addEventListener('click', function (e) { if (e.target === dModal) closeDetail(); });
      document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !dModal.classList.contains('hidden')) closeDetail(); });
    }
  }

  /* ============================================================
     NEW VISIT (visitor-new-visit.html) — 3-stage wizard
     Stage 1 Visitor Details · Stage 2 Visit Details ·
     Stage 3 Review & Acknowledgement (gates Submit)
     (the shell for this page is built by the shared block above)
     ============================================================ */
  if (document.body.contains($('#nv-loc-type'))) {

    /* ---- wizard state ---- */
    var stage = 1;
    var TOTAL_STAGES = 3;
    var stages = { 1: $('#stage-1'), 2: $('#stage-2'), 3: $('#stage-3') };
    var STAGE_NAMES = { 1: 'Visitor Details', 2: 'Visit Details', 3: 'Review & Acknowledge' };
    var liveEl = $('#stage-live');

    function renderStepper() {
      $$('#stepper .st-step').forEach(function (el) {
        var n = parseInt(el.getAttribute('data-stage'), 10);
        el.classList.toggle('current', n === stage);
        el.classList.toggle('done', n < stage);
        var dot = el.querySelector('.st-dot');
        dot.textContent = n < stage ? '✓' : String(n);
      });
      $$('#stepper .st-link').forEach(function (el) {
        el.classList.toggle('done', parseInt(el.getAttribute('data-link'), 10) < stage);
      });
    }

    function goToStage(n, direction) {
      if (n < 1 || n > TOTAL_STAGES) return;
      /* forward transitions buffer with a skeleton of the next step's
         layout (form grids / review rows) — production fetches hosts,
         locations and the review snapshot between steps */
      if (direction !== 'back' && !nvStageLoading(n)) return;
    }

    /* skeleton mirroring each new-visit step's layout, shown ~600ms */
    var nvLoading = false;
    function nvSkeletonFor(n) {
      if (n === 2) {
        // visit details: two-column field grid + a photo block + actions
        return '<div class="sk-fields">' +
          '<div class="sk-field"><div class="sk-lab" data-sk></div><div class="sk-in" data-sk></div></div>'.repeat(4) +
          '<div class="sk-field"><div class="sk-lab" data-sk></div><div class="sk-in" data-sk></div></div>' +
          '<div class="sk-field sk-full"><div class="sk-lab" data-sk></div><div class="sk-in" data-sk></div></div>' +
        '</div>' +
        '<div class="sk-fields">' +
          '<div class="sk-field"><div class="sk-lab" data-sk></div><div class="sk-in" data-sk></div></div>'.repeat(2) +
        '</div>' +
        '<div class="sk-actions"><div class="sk-btn" data-sk></div><div class="sk-btn primary" aria-hidden="true"></div></div>';
      }
      // review & acknowledge: dl rows + acknowledgement blocks + submit
      return '<div class="sk-rows">' +
        '<div class="sk-row"><div class="sk-lbl" data-sk></div><div class="sk-val" data-sk></div></div>'.repeat(7) +
      '</div>' +
      '<div class="sk-field" style="margin-top:6px"><div class="sk-lab" data-sk style="width:30%"></div><div class="sk-in" data-sk></div></div>' +
      '<div class="sk-actions"><div class="sk-btn" data-sk></div><div class="sk-btn primary" aria-hidden="true"></div></div>';
    }
    function nvStageLoading(n) {
      if (nvLoading) return false;
      nvLoading = true;
      var target = stages[n];
      stages[stage].classList.add('hidden');
      stage = n;
      target.classList.remove('wz-stage', 'back', 'hidden');
      var pos = getComputedStyle(target).position;
      if (pos === 'static') target.style.position = 'relative';
      var ov = document.createElement('div');
      ov.className = 'wz-skeleton';
      ov.setAttribute('role', 'status');
      ov.setAttribute('aria-label', 'Loading next step');
      ov.innerHTML = nvSkeletonFor(n);
      target.appendChild(ov);
      renderStepper();
      if (liveEl) liveEl.textContent = 'Step ' + stage + ' of ' + TOTAL_STAGES + ': ' + STAGE_NAMES[stage];
      setTimeout(function () {
        ov.remove();
        nvLoading = false;
        target.classList.remove('wz-stage');
        void target.offsetWidth;
        target.classList.add('wz-stage');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 600);
      return true;
    }

    /* ---- stage-gate validation ---- */
    function stage1Valid() {
      // pre-filled fields are readonly; only the address is editable
      var ok = !!$('#nv-address').value.trim();
      if (!ok) {
        var f = $('#nv-address').closest('.field');
        if (f) markInvalid(f, $('#nv-address'));
        toast('Please fill in your address', 'err');
      }
      return ok;
    }

    function stage2Valid() {
      var required = [
        $('#nv-loc-type'), $('#nv-loc-district'), $('#nv-loc'), $('#nv-dept'), $('#nv-host'),
        $('#nv-date-from'), $('#nv-date-to'), $('#nv-time-from'), $('#nv-time-to'),
        $('#nv-purpose'), $('#nv-type')
      ];
      var firstBad = null;
      required.forEach(function (el) {
        var field = el.closest('.field');
        if (field) clearInvalid(field);
        if (!firstBad && !el.value) firstBad = el;
      });
      if ($('#nv-purpose').value === 'other' && !$('#nv-purpose-other').value.trim()) {
        markInvalid($('#f-purpose-other'), $('#nv-purpose-other'));
        if (!firstBad) firstBad = $('#nv-purpose-other');
      }
      // any concrete visitor type (School, Contractor, …) or "Other" needs its
      // "name of type" specified — the field is mandatory when visible
      if ($('#nv-type').value && !$('#nv-type-specify').value.trim()) {
        markInvalid($('#f-type-specify'), $('#nv-type-specify'));
        if (!firstBad) firstBad = $('#nv-type-specify');
      }
      if (firstBad) {
        var f = firstBad.closest('.field');
        if (f) markInvalid(f, firstBad);
        toast('Please complete the highlighted fields before continuing', 'err');
        return false;
      }
      return true;
    }

    $('#btn-next-1').addEventListener('click', function () {
      if (stage1Valid()) goToStage(2);
    });
    $('#btn-next-2').addEventListener('click', function () {
      if (stage2Valid()) { buildReview(); goToStage(3); }
    });

    /* ---- linked From/To dates (hotel-style) ----
       To date can never be earlier than From, From never later than To:
       each picker's min/max is clamped from the other's current value
       and re-clamped on every change, plus a same-day floor of today.
       If a change would leave To before From, To snaps to the new date. */
    (function () {
      var from = $('#nv-date-from'), to = $('#nv-date-to');
      if (!from || !to) return;
      var today = new Date();
      var todayStr = today.getFullYear() + '-' +
        String(today.getMonth() + 1).padStart(2, '0') + '-' +
        String(today.getDate()).padStart(2, '0');
      from.setAttribute('min', todayStr);
      to.setAttribute('min', from.value || todayStr);

      function syncTo() {
        if (!from.value) { to.setAttribute('min', todayStr); return; }
        to.setAttribute('min', from.value);
        if (to.value && to.value < from.value) to.value = from.value;
      }
      function syncFrom() {
        if (to.value) from.setAttribute('max', to.value);
        else from.removeAttribute('max');
        if (from.value && to.value && from.value > to.value) from.value = to.value;
      }
      from.addEventListener('change', syncTo);
      to.addEventListener('change', syncFrom);
      // clamp once for any pre-filled values
      syncTo(); syncFrom();
    })();
    /* back navigation swaps instantly with the reverse slide — no
       fetch is needed to revisit an already-completed step */
    function nvGoBack(n) {
      stages[stage].classList.add('hidden');
      stage = n;
      var target = stages[stage];
      target.classList.remove('wz-stage', 'back');
      void target.offsetWidth;
      target.classList.add('wz-stage', 'back');
      target.classList.remove('hidden');
      renderStepper();
      if (liveEl) liveEl.textContent = 'Step ' + stage + ' of ' + TOTAL_STAGES + ': ' + STAGE_NAMES[stage];
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    $('#btn-back-2').addEventListener('click', function () { nvGoBack(1); });
    $('#btn-back-3').addEventListener('click', function () { nvGoBack(2); });

    /* ---- stage 3: review summary ---- */
    function buildReview() {
      var rows = [
        ['Name', $('#nv-name').value],
        ['MyKad', $('#nv-mykad').value],
        ['Email', $('#nv-email').value],
        ['Tel no', $('#nv-tel').value],
        ['Address', $('#nv-address').value],
        ['Type of location', $('#nv-loc-type').value],
        ['District', $('#nv-loc-district').value],
        ['Location', $('#nv-loc').value],
        ['Department', $('#nv-dept').value],
        ['Host', $('#nv-host').value],
        ['Date', $('#nv-date-from').value + ' → ' + $('#nv-date-to').value],
        ['Time', $('#nv-time-from').value + ' → ' + $('#nv-time-to').value],
        ['Purpose', $('#nv-purpose').value === 'other' ? $('#nv-purpose-other').value : $('#nv-purpose').value],
        ['Type of visitor', $('#nv-type').value],
        ['Name of ' + typeSpecifyWhat(), $('#nv-type-specify').value]
      ];
      $('#review-list').innerHTML = rows.map(function (r) {
        return '<dt>' + r[0] + '</dt><dd>' + (r[1] || '—') + '</dd>';
      }).join('');
    }

    /* dependent dropdowns — three-level location cascade:
       type of location → district → location, driven by the shared
       LOC_DATA (see top of file) */
    var STAFF = {
      'Operations':  ['Sample Approver (Operations)', 'Sample Staff A (Operations)'],
      'Engineering': ['Sample Approver (Engineering)', 'Sample Staff B (Engineering)'],
      'Finance':     ['Sample Staff C (Finance)'],
      'HR':          ['Sample Staff D (HR)'],
      'HSE':         ['Sample Approver (HSE)']
    };

    function fillDependent(selectEl, fieldId, map, key, placeholder) {
      fillDependentList(selectEl, fieldId, map[key] || [], placeholder);
    }
    /* list variant: options are already an array (derived from
       LOC_DATA's single source of truth) */
    function fillDependentList(selectEl, fieldId, opts, placeholder) {
      selectEl.innerHTML = '';
      var ph = document.createElement('option');
      ph.value = '';
      ph.textContent = placeholder;
      selectEl.appendChild(ph);
      opts.forEach(function (o) {
        var op = document.createElement('option');
        op.textContent = o;
        selectEl.appendChild(op);
      });
      selectEl.disabled = opts.length === 0;
      /* nested-cascade styling: a locked child keeps readable contrast
         with a "waiting on …" hint; unlocking settles it in with a
         soft reveal instead of snapping */
      var field = $('#' + fieldId);
      if (field) {
        field.classList.toggle('locked', selectEl.disabled);
        updateCascadeWait(field);
        if (!selectEl.disabled) playCascadeUnlock(field);
      }
      clearInvalid(field);
    }

    /* fill the "waiting on <parent label>" hint under a locked field */
    function updateCascadeWait(field) {
      if (!field.classList.contains('locked')) return;
      var parentId = field.querySelector('[data-cascade-parent]') ? field.querySelector('[data-cascade-parent]').getAttribute('data-cascade-parent')
                   : field.getAttribute('data-cascade-parent');
      var parentSel = parentId ? $('#' + parentId) : null;
      var parentField = parentSel ? parentSel.closest('.field') : null;
      var parentLabel = parentField ? (parentField.querySelector('label') || {}).textContent : '';
      parentLabel = (parentLabel || 'the field above').replace(/\s+/g, ' ').trim();
      var wait = field.querySelector('.cascade-wait');
      if (wait) wait.querySelector('.cascade-wait-text').textContent = 'Waiting on ' + parentLabel;
    }

    /* soft settle when a level becomes available */
    function playCascadeUnlock(field) {
      field.classList.remove('cascade-unlocked');
      void field.offsetWidth;
      field.classList.add('cascade-unlocked');
      setTimeout(function () { field.classList.remove('cascade-unlocked'); }, 500);
    }

    /* clicking a locked dependent field gently pulses and focuses its
       parent — the prerequisite named in data-cascade-parent is the
       field the user must fill first. Guidance, not a shake. */
    function initCascadeHint() {
      $$('.cascade-child').forEach(function (child) {
        child.addEventListener('pointerdown', function () {
          if (!child.classList.contains('locked')) return;
          var parentId = child.getAttribute('data-cascade-parent');
          var parentSel = parentId ? $('#' + parentId) : null;
          var parentField = parentSel ? parentSel.closest('.field') : null;
          if (!parentField) return;
          /* restart the pulse even on rapid repeat clicks */
          parentField.classList.remove('cascade-hint-pulse');
          void parentField.offsetWidth;
          parentField.classList.add('cascade-hint-pulse');
          setTimeout(function () { parentField.classList.remove('cascade-hint-pulse'); }, 2400);
          /* bring the prerequisite into view and focus it so the next
             tap is already in the right place */
          parentField.scrollIntoView({ block: 'center', behavior: 'smooth' });
          if (parentSel && parentSel.focus) parentSel.focus({ preventScroll: true });
        });
      });
    }
    initCascadeHint();

    /* Searchable combobox for the host field: typing in the field OR
       in the search bar inside the dropdown filters the staff list
       (match anywhere in the name), the chevron opens the full list,
       arrow keys move, Enter picks, Escape closes. The input keeps the
       id nv-host so .value reads work unchanged. */
    function makeCombo(input, listEl, getOptions) {
      var root = input.closest('.combo');
      var searchEl = listEl.querySelector('.combo-search');
      var activeIdx = -1;
      var filtered = [];
      var query = '';

      function renderList(items) {
        filtered = items;
        activeIdx = -1;
        var rows;
        if (!items.length) {
          rows = '<li class="combo-empty" role="option" aria-disabled="true">No matches</li>';
        } else {
          rows = items.map(function (o) {
            var sel = input.value === o ? ' aria-selected="true"' : '';
            return '<li role="option" data-value="' + o + '"' + sel + '>' + o + '</li>';
          }).join('');
        }
        /* re-renders replace the list contents — keep the search row */
        var searchRow = searchEl ? searchEl.closest('li') : null;
        listEl.innerHTML = rows;
        if (searchRow) listEl.insertBefore(searchRow, listEl.firstChild);
        listEl.classList.remove('hidden');
        root.classList.add('open');
        input.setAttribute('aria-expanded', 'true');
      }
      function closeList() {
        listEl.classList.add('hidden');
        root.classList.remove('open');
        input.setAttribute('aria-expanded', 'false');
        query = '';
        if (searchEl) searchEl.value = '';
      }
      function pick(value) {
        input.value = value;
        closeList();
        clearInvalid(input.closest('.field'));
        input.dispatchEvent(new Event('change', { bubbles: true }));
      }
      function matches(q) {
        var opts = getOptions();
        if (!q) return opts;
        q = q.toLowerCase();
        return opts.filter(function (o) { return o.toLowerCase().indexOf(q) >= 0; });
      }
      function setActive(idx) {
        var lis = listEl.querySelectorAll('li[data-value]');
        if (!lis.length) return;
        activeIdx = (idx + lis.length) % lis.length;
        lis.forEach(function (li, i) { li.classList.toggle('active', i === activeIdx); });
        lis[activeIdx].scrollIntoView({ block: 'nearest' });
      }

      input.addEventListener('focus', function () { renderList(matches(input.value)); });
      input.addEventListener('input', function () { query = input.value; renderList(matches(query)); });
      input.addEventListener('keydown', function (e) {
        if (listEl.classList.contains('hidden')) {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { renderList(matches(input.value)); setActive(0); e.preventDefault(); }
          return;
        }
        if (e.key === 'ArrowDown') { setActive(activeIdx + 1); e.preventDefault(); }
        else if (e.key === 'ArrowUp') { setActive(activeIdx - 1); e.preventDefault(); }
        else if (e.key === 'Enter') {
          var lis = listEl.querySelectorAll('li[data-value]');
          if (activeIdx >= 0 && lis[activeIdx]) pick(lis[activeIdx].getAttribute('data-value'));
          else if (lis.length === 1) pick(lis[0].getAttribute('data-value'));
          e.preventDefault();
        } else if (e.key === 'Escape') { closeList(); e.stopPropagation(); }
      });
      /* the in-dropdown search bar filters the same list; Escape there
         clears the query first, then closes */
      if (searchEl) {
        searchEl.addEventListener('input', function () { query = searchEl.value; renderList(matches(query)); });
        searchEl.addEventListener('keydown', function (e) {
          if (e.key === 'Escape') {
            if (searchEl.value) { searchEl.value = ''; query = ''; renderList(matches('')); }
            else { closeList(); input.focus(); }
            e.stopPropagation();
          } else if (e.key === 'ArrowDown') { setActive(activeIdx + 1); e.preventDefault(); }
          else if (e.key === 'ArrowUp') { setActive(activeIdx - 1); e.preventDefault(); }
          else if (e.key === 'Enter') {
            var lis = listEl.querySelectorAll('li[data-value]');
            if (activeIdx >= 0 && lis[activeIdx]) pick(lis[activeIdx].getAttribute('data-value'));
            else if (lis.length === 1) pick(lis[0].getAttribute('data-value'));
            e.preventDefault();
          }
        });
      }
      listEl.addEventListener('mousedown', function (e) {
        if (searchEl && searchEl.contains(e.target)) { e.preventDefault(); return; }
        var li = e.target.closest('li[data-value]');
        if (li) { pick(li.getAttribute('data-value')); e.preventDefault(); }
      });
      var toggle = root.querySelector('.combo-toggle');
      if (toggle) toggle.addEventListener('click', function () {
        if (listEl.classList.contains('hidden')) {
          if (searchEl) { searchEl.value = ''; query = ''; }
          renderList(matches(''));
          if (searchEl) searchEl.focus(); else input.focus();
        }
        else closeList();
      });
      document.addEventListener('click', function (e) {
        if (!root.contains(e.target)) closeList();
      });
    }

    /* the department dropdown is filled from the SHARED CFG_DEPTS list
       (the same list the Configuration page's Department tab manages) —
       the static <option>s in the markup are only a no-JS fallback */
    (function syncFormDepts() {
      var dept = $('#nv-dept');
      if (!dept) return;
      var keep = dept.querySelector('option[value=""]');
      dept.innerHTML = '';
      if (keep) dept.appendChild(keep);
      CFG_DEPTS.forEach(function (d) {
        var op = document.createElement('option');
        op.textContent = d;
        dept.appendChild(op);
      });
    })();

    var hostInput = $('#nv-host');
    var hostList = $('#nv-host-list');
    var hostOptions = [];
    if (hostInput && hostList) makeCombo(hostInput, hostList, function () { return hostOptions; });

    /* department + host unlock only after a location is chosen — the
       whole chain is type → district → location → department → host */
    function resetDeptAndHost(deptPlaceholder) {
      var dept = $('#nv-dept');
      dept.value = '';
      dept.disabled = true;
      dept.querySelector('option[value=""]').textContent = deptPlaceholder;
      $('#f-dept').classList.add('locked');
      hostOptions = [];
      hostInput.value = '';
      hostInput.disabled = true;
      hostInput.setAttribute('placeholder', 'Select department first');
      $('#f-host').classList.add('locked');
      clearInvalid($('#f-dept'));
      clearInvalid($('#f-host'));
    }

    $('#nv-loc-type').addEventListener('change', function () {
      // type → district (derived from the locations assigned to the type);
      // everything below stays disabled until its parent is picked
      fillDependentList($('#nv-loc-district'), 'f-loc-district', districtsForType(this.value), this.value ? 'Select district' : 'Select type of location first');
      fillDependentList($('#nv-loc'), 'f-loc-2', [], this.value ? 'Select district first' : 'Select type of location first');
      resetDeptAndHost(this.value ? 'Select location first' : 'Select district first');
    });
    $('#nv-loc-district').addEventListener('change', function () {
      // district (+ type) → location: both must match
      var type = $('#nv-loc-type').value;
      fillDependentList($('#nv-loc'), 'f-loc-2', locationsFor(type, this.value), this.value ? 'Select location' : 'Select district first');
      resetDeptAndHost(this.value ? 'Select location first' : 'Select district first');
    });
    $('#nv-loc').addEventListener('change', function () {
      // location → department: the last prerequisite before the host
      var dept = $('#nv-dept');
      var hasLoc = !!this.value;
      dept.disabled = !hasLoc;
      dept.querySelector('option[value=""]').textContent = hasLoc ? 'Select department' : 'Select location first';
      $('#f-dept').classList.toggle('locked', !hasLoc);
      if (!hasLoc) resetDeptAndHost('Select location first');
      clearInvalid($('#f-dept'));
    });
    $('#nv-dept').addEventListener('change', function () {
      /* host options follow the department; the combo input replaces
         the old disabled select */
      hostOptions = STAFF[this.value] || [];
      hostInput.value = '';
      hostInput.disabled = hostOptions.length === 0;
      hostInput.setAttribute('placeholder', hostOptions.length ? 'Type to search or browse hosts' : 'Select department first');
      $('#f-host').classList.toggle('locked', hostOptions.length === 0);
      clearInvalid($('#f-host'));
    });

    /* "Other" free-text reveal for purpose (#5) */
    $('#nv-purpose').addEventListener('change', function () {
      var isOther = this.value === 'other';
      $('#f-purpose-other').classList.toggle('hidden', !isOther);
      if (!isOther) { $('#nv-purpose-other').value = ''; clearInvalid($('#f-purpose-other')); }
    });

    /* Visitor type (#6): any concrete selection reveals a mandatory
       "name of type" field below (e.g. school name, contractor company). */
    var TYPE_NOUNS = {
      'School / University': 'school / university',
      'Contractor': 'contractor',
      'Government': 'agency / department',
      'SAJ / Group': 'company / unit',
      'other': 'type'
    };
    function typeSpecifyWhat() {
      return TYPE_NOUNS[$('#nv-type').value] || 'type';
    }
    $('#nv-type').addEventListener('change', function () {
      var hasType = !!this.value;
      $('#f-type-specify').classList.toggle('hidden', !hasType);
      if (hasType) {
        // relabel + re-placeholder for the chosen type (e.g. "Name of school / university")
        $('#nv-type-specify-what').textContent = typeSpecifyWhat();
        $('#nv-type-specify').setAttribute('placeholder',
          this.value === 'School / University' ? 'e.g. SMK Taman Universiti' :
          this.value === 'Contractor' ? 'e.g. ABC Construction Sdn Bhd' :
          this.value === 'Government' ? 'e.g. Jabatan Kerja Raya' :
          this.value === 'SAJ / Group' ? 'e.g. Ranhill Utilities' :
          'e.g. Vendor representative');
      } else {
        $('#nv-type-specify').value = '';
      }
      clearInvalid($('#f-type-specify'));
    });

    /* photo button — mock only (take photo; the upload option was removed) */
    ['btn-photo-take'].forEach(function (id) {
      var b = $('#' + id);
      if (b) b.addEventListener('click', function () {
        // TODO(integration): camera capture / file upload.
        toast('Photo step — simulated in this mockup', 'info');
      });
    });

    /* acknowledgement gating + submit (stage 3) */
    var ackDnd = $('#ack-dnd'), ackPdpa = $('#ack-pdpa'), btnSubmit = $('#btn-submit-visit');
    function refreshAck() {
      // Both checkboxes must be ticked before the Submit button is enabled.
      btnSubmit.disabled = !(ackDnd.checked && ackPdpa.checked);
    }
    [ackDnd, ackPdpa].forEach(function (cb) { cb.addEventListener('change', refreshAck); });

    /* submit → success pop-up with the request number, then redirect
       from its "View my visits" button (Escape/veil close also redirects:
       the request is already submitted). */
    var sModal = $('#submit-modal');
    btnSubmit.addEventListener('click', function () {
      // Stage gates already validated stages 1–2; both acknowledgements are
      // guaranteed by the disabled Submit.
      // TODO(integration): POST /api/visits — real submission returns the ref.
      var ref = 'KUNCI-DEMO-' + String(Math.floor(Math.random() * 900) + 100);
      $('#submit-modal-ref').textContent = ref;
      // notify the approver (mock: the demo approver's notification list)
      if (window.KUNCI_NOTIF) {
        var hostName = ($('#nv-host') && $('#nv-host').value.trim()) || 'the host';
        window.KUNCI_NOTIF.push({
          icon: 'new', title: 'New visit awaiting approval',
          body: ref + ' · ' + hostName + ' — approval requested',
          ts: 'Just now'
        });
      }
      sModal.classList.remove('hidden');
      $('#submit-modal-ok').focus();
    });
    function closeSubmitModal() {
      sModal.classList.add('hidden');
      // staff wizard redirects to the staff visit list, visitor to its own
      var target = (location.pathname.indexOf('staff-new-visit.html') >= 0)
        ? 'staff-my-visit.html'
        : 'visitor-my-visit.html';
      window.location.href = target;
    }
    $('#submit-modal-ok').addEventListener('click', closeSubmitModal);
    sModal.addEventListener('click', function (e) { if (e.target === sModal) closeSubmitModal(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !sModal.classList.contains('hidden')) closeSubmitModal();
    });
  }

  /* ============================================================
     GUARD POST — visitor check-in wizard (guard-checkin.html).
     One visitor per scan: scan QR → review visit → take the
     vehicle photo → check in. Check-out lives on the visits
     list page (guard-visits.html).
     ============================================================ */
  if (document.body.contains($('#btn-scan'))) {

    var gStage = 1;
    var G_STAGES = 3;
    var gStages = { 1: $('#stage-1'), 2: $('#stage-2'), 3: $('#stage-3') };
    var G_STAGE_NAMES = { 1: 'Scan QR', 2: 'Review visit details', 3: 'Photo & check-in' };
    var gLive = $('#stage-live');
    var gPhotoIn = false;  // vehicle photo taken (stage 3)

    /* ---- visit-window gate ----
       Check-in is only allowed while the guard-post time is within the
       approved visit window (from the QR pass). The demo clock is an
       adjustable time input so the rule is demonstrable against the
       fixed demo dates. */
    var gVisitWindow = { from: 9 * 60, to: 12 * 60 };   // 09:00 – 12:00 (minutes)
    function demoClockMins() {
      var el = $('#demo-clock');
      if (!el || !el.value) return 9 * 60 + 30;
      var p = el.value.split(':');
      return parseInt(p[0], 10) * 60 + parseInt(p[1], 10);
    }
    function hhmm(mins) {
      return String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
    }
    function withinWindow(mins) { return mins >= gVisitWindow.from && mins <= gVisitWindow.to; }
    function windowStateMsg(mins) {
      var t = hhmm(mins);
      if (mins < gVisitWindow.from) return 'Outside the visit window — visit opens at ' + hhmm(gVisitWindow.from) + ' (guard-post time ' + t + '). Check-in is blocked.';
      if (mins > gVisitWindow.to) return 'Visit window ended at ' + hhmm(gVisitWindow.to) + ' (guard-post time ' + t + '). Check-in is blocked.';
      return 'Guard-post time ' + t + ' — within the visit window (' + hhmm(gVisitWindow.from) + ' – ' + hhmm(gVisitWindow.to) + '). Check-in allowed.';
    }
    function renderWindowState() {
      var el = $('#rv-window-state');
      if (el) el.textContent = windowStateMsg(demoClockMins());
    }
    var demoClockEl = $('#demo-clock');
    if (demoClockEl) demoClockEl.addEventListener('input', renderWindowState);
    renderWindowState();

    function gRenderStepper() {
      $$('#stepper .st-step').forEach(function (el) {
        var n = parseInt(el.getAttribute('data-stage'), 10);
        el.classList.toggle('current', n === gStage);
        el.classList.toggle('done', n < gStage);
        el.querySelector('.st-dot').textContent = n < gStage ? '✓' : String(n);
      });
      $$('#stepper .st-link').forEach(function (el) {
        el.classList.toggle('done', parseInt(el.getAttribute('data-link'), 10) < gStage);
      });
    }

    function gGoStage(n, direction) {
      if (n < 1 || n > G_STAGES) return;
      /* forward transitions show a brief loading buffer over the card —
         in production the next step's data (visit details, photos) needs
         fetching after the scan; the buffer makes that wait visible */
      if (direction !== 'back' && !gStageLoading(n)) return;
    }

    /* skeleton buffer: the incoming step renders as a shimmering skeleton
       that mirrors its own layout while it "loads" (~600ms mock buffer;
       production fetches visit details/photos between steps). Returns
       false when already loading. */
    var gLoading = false;
    function gSkeletonFor(n) {
      if (n === 2) {
        // review step: dt/dd detail rows + the visitor photo block + actions
        return '<div class="sk-rows">' +
          '<div class="sk-row"><div class="sk-lbl" data-sk></div><div class="sk-val" data-sk></div></div>'.repeat(6) +
        '</div>' +
          '<div class="sk-lbl-lg" data-sk></div>' +
          '<div class="sk-photo" data-sk></div>' +
          '<div class="sk-actions"><div class="sk-btn" data-sk></div><div class="sk-btn primary" aria-hidden="true"></div></div>';
      }
      // photo & check-in step: visit row + fields + actions
      return '<div class="sk-rows">' +
        '<div class="sk-row"><div class="sk-lbl" data-sk></div><div class="sk-val" data-sk></div></div>' +
      '</div>' +
      '<div class="sk-fields">' +
        '<div class="sk-field sk-full"><div class="sk-lab" data-sk></div><div class="sk-in" data-sk></div></div>' +
      '</div>' +
      '<div class="sk-actions"><div class="sk-btn" data-sk></div><div class="sk-btn primary" aria-hidden="true"></div></div>';
    }
    function gStageLoading(n) {
      if (gLoading) return false;
      gLoading = true;
      var target = gStages[n];
      // reveal the target stage immediately but cover it with the skeleton
      gStages[gStage].classList.add('hidden');
      gStage = n;
      target.classList.remove('wz-stage', 'back', 'hidden');
      var pos = getComputedStyle(target).position;
      if (pos === 'static') target.style.position = 'relative';
      var ov = document.createElement('div');
      ov.className = 'wz-skeleton';
      ov.setAttribute('role', 'status');
      ov.setAttribute('aria-label', 'Loading next step');
      ov.innerHTML = gSkeletonFor(n);
      target.appendChild(ov);
      gRenderStepper();
      if (gLive) gLive.textContent = 'Step ' + gStage + ' of ' + G_STAGES + ': ' + G_STAGE_NAMES[gStage];
      setTimeout(function () {
        ov.remove();
        gLoading = false;
        // now run the slide-in animation on the revealed content
        target.classList.remove('wz-stage');
        void target.offsetWidth;
        target.classList.add('wz-stage');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }, 600);
      return true;
    }

    /* back navigation swaps instantly (no fetch needed to go back) */
    function gGoBack(n) {
      gStages[gStage].classList.add('hidden');
      gStage = n;
      var target = gStages[gStage];
      target.classList.remove('wz-stage', 'back');
      void target.offsetWidth;
      target.classList.add('wz-stage', 'back');
      target.classList.remove('hidden');
      gRenderStepper();
      if (gLive) gLive.textContent = 'Step ' + gStage + ' of ' + G_STAGES + ': ' + G_STAGE_NAMES[gStage];
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    /* ---- the signed-in guard + scanned-pass location ----
       MOCK: the guard who "signed in" (Google) is picked with the
       Signed-in guard control in the page head — production resolves
       it from the session. Each demo QR pass belongs to exactly one
       location; the scan is only accepted when that location matches
       the signed-in guard's assignment from the guard roster
       (kunci-guard-data-v2 — maintained on Guard Management).
       TODO(integration): the pass's location comes from the scanned QR
       payload and the guard's assignment from the session; POST
       /api/guard/checkin re-validates both server-side. */
    var SCAN_PASSES = {
      'KUNCI-DEMO-001': { loc: 'Sungai Layang (Sultan Iskandar) WTP' },
      'KUNCI-DEMO-021': { loc: 'Semangar WTP' },
      'KUNCI-DEMO-003': { loc: 'HQ Johor Bahru' }
    };
    function signedInGuard() {
      var el = $('#demo-guard');
      var email = el && el.value ? el.value : 'sample.guard.a@saj.com.my';
      var g = guardByEmail(email);
      return g || { id: 'mock', name: 'Unknown guard', email: email, loc: '' };
    }
    function renderGuardState() {
      var g = signedInGuard();
      var el = $('#rv-guard-state');
      if (el) el.innerHTML = 'Signed in: <b>' + g.name + '</b> — assigned location: <b>' + (g.loc || '—') + '</b>';
      var line = $('#scan-guard-line');
      if (line) line.textContent = 'Guard: ' + g.name + ' · ' + (g.loc || 'no location assigned');
    }
    var demoGuardEl = $('#demo-guard');
    if (demoGuardEl) demoGuardEl.addEventListener('change', renderGuardState);
    renderGuardState();

    /* ---- stage 1: mock QR scan ---- */
    (function drawScanQr() {
      var svgEl = $('#scan-qr-svg');
      if (!svgEl) return;
      var cells = '';
      for (var r = 0; r < 21; r++) {
        for (var c = 0; c < 21; c++) {
          var on = (r < 7 && c < 7) || (r < 7 && c > 13) || (r > 13 && c < 7)
            ? (r % 6 === 0 || c % 6 === 0 || (r > 1 && r < 5 && c > 1 && c < 5))
            : ((r * 7 + c * 13) % 5 < 2);
          if (on) cells += '<rect x="' + c + '" y="' + r + '" width="1" height="1" fill="#1E293B"/>';
        }
      }
      svgEl.innerHTML = cells;
    })();

    /* mismatch banner on the scan step: red panel naming both
       locations; the guard stays on stage 1 and cannot advance */
    function showScanMismatch(passLoc, guardLoc) {
      var box = $('#scan-mismatch');
      if (!box) return;
      $('#scan-mismatch-msg').innerHTML =
        'Location mismatch — this pass is for <b>' + passLoc + '</b>, but you are assigned to <b>' +
        (guardLoc || 'no location') + '</b>. Check-in denied. Only passes for your own location can be scanned.';
      box.classList.remove('hidden');
    }
    $('#btn-scan').addEventListener('click', function () {
      var btn = this;
      $('#scan-state').classList.remove('hidden');
      $('#scan-mismatch').classList.add('hidden'); // clear the previous scan's verdict
      btn.disabled = true; btn.setAttribute('aria-busy', 'true');
      // TODO(integration): real camera + QR decode (getUserMedia + BarcodeDetector).
      setTimeout(function () {
        btn.disabled = false; btn.setAttribute('aria-busy', 'false');
        $('#scan-state').classList.add('hidden');
        var guard = signedInGuard();
        var pass = SCAN_PASSES['KUNCI-DEMO-001'];
        var now = demoClockMins();
        // LOCATION GATE — a guard may only scan passes for its own
        // assigned location (checked BEFORE the time-window gate)
        if (!pass.loc || pass.loc !== guard.loc) {
          showScanMismatch(pass.loc, guard.loc);
          toast('Check-in denied — pass is for ' + pass.loc + ', you are assigned to ' + (guard.loc || 'no location'), 'err');
          return; // stay on the scan step
        }
        if (!withinWindow(now)) {
          toast('Scan OK — but ' + windowStateMsg(now) + ' Check-in cannot proceed.', 'err');
          return;   // stay on the scan step: outside the visit window
        }
        toast('QR pass scanned — KUNCI-DEMO-001 (Approved) · ' + pass.loc, 'ok');
        gGoStage(2);
      }, 1200);
    });

    /* ---- stage 2 → 3 ---- */
    $('#btn-back-2').addEventListener('click', function () { gGoBack(1); });
    $('#btn-next-2').addEventListener('click', function () { gGoStage(3); });

    /* ---- stage 3: vehicle photo (in-app camera), then check in ---- */
    $('#btn-photo-checkin').addEventListener('click', function () {
      // TODO(integration): in-app camera capture.
      gPhotoIn = true;
      this.querySelector('.btn-ic').innerHTML = '<svg class="tick-success" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
      clearInvalid($('#f-photo-checkin'));
      toast('Vehicle photo captured (mock)', 'ok');
    });

    /* check-in gate: the vehicle photo is required */
    function gCheckinValid() {
      if (!gPhotoIn) {
        markInvalid($('#f-photo-checkin'));
        toast('Take the vehicle photo before checking in', 'err');
        return false;
      }
      return true;
    }

    $('#btn-back-3').addEventListener('click', function () { gGoBack(2); });

    $('#btn-checkin').addEventListener('click', function () {
      if (!withinWindow(demoClockMins())) {
        toast(windowStateMsg(demoClockMins()), 'err');
        return;
      }
      if (!gCheckinValid()) return;
      // TODO(integration): POST /api/guard/checkin — check-in time + vehicle photo.
      $('#guard-modal-title').textContent = 'Checked in';
      $('#guard-modal-msg').innerHTML = 'Visitor checked in at <b>' + hhmm(demoClockMins()) + '</b> (within the visit window ' + hhmm(gVisitWindow.from) + ' – ' + hhmm(gVisitWindow.to) + ') — vehicle photo recorded. The visit now appears in <b>Visits</b> until check-out.';
      // notify the visitor that they are now on-site (mock: visitor's list)
      if (window.KUNCI_NOTIF) {
        window.KUNCI_NOTIF.push({
          icon: 'in', title: 'Checked in at guard post',
          body: 'KUNCI-DEMO-001 · ' + hhmm(demoClockMins()) + ' · ' + (pass.loc || 'guard post') + ' — vehicle photo recorded',
          ts: 'Just now'
        });
      }
      $('#guard-modal').classList.remove('hidden');
      $('#guard-modal-ok').focus();
    });

    /* guard modal: "Next visitor" resets the wizard for the next scan */
    $('#guard-modal-ok').addEventListener('click', function () {
      $('#guard-modal').classList.add('hidden');
      window.location.href = 'guard-checkin.html';
    });
    $('#guard-modal').addEventListener('click', function (e) {
      if (e.target === $('#guard-modal')) {
        $('#guard-modal').classList.add('hidden');
        window.location.href = 'guard-checkin.html';
      }
    });

    /* ---- stage 2: visitor photo expand ----
       Click the photo placeholder to view it large — same viewer
       pattern as the visits/history pages. */
    var gPhModal = $('#photo-modal');
    var gPhotoBtn = $('#btn-visitor-photo');
    if (gPhModal && gPhotoBtn) {
      gPhotoBtn.addEventListener('click', function () {
        $('#photo-modal-title').textContent = 'Visitor photo';
        $('#photo-modal-sub').textContent = ($('#rv-ref').textContent || 'KUNCI-DEMO-001') + ' · from the application';
        gPhModal.classList.remove('hidden');
        $('#photo-modal-close').focus();
      });
      $('#photo-modal-close').addEventListener('click', function () { gPhModal.classList.add('hidden'); });
      gPhModal.addEventListener('click', function (e) { if (e.target === gPhModal) gPhModal.classList.add('hidden'); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !gPhModal.classList.contains('hidden')) gPhModal.classList.add('hidden');
      });
    }
  }

  /* ============================================================
     GUARD POST — visits list (guard-visits.html). Two sections:
     checked-in visits (check out) + visit history (chronology
     timeline per visit). The sort bar orders both sections.
     ============================================================ */
  if (document.body.contains($('#checkout-modal'))) {

    // check-in date + time (sortable minutes) per row. checkedOut marks
    // history rows; events build the chronology.
    var VISITS = {
      'KUNCI-DEMO-001': { visitor: 'Sample Visitor', loc: 'Sungai Layang (Sultan Iskandar) WTP', date: '17 Nov 2026', mins: 9 * 60 + 4,  checkedIn: '09:04', window: '09:00 – 12:00' },
      'KUNCI-DEMO-007': { visitor: 'Ahmad bin Sample', loc: 'Semangar WTP', date: '17 Nov 2026', mins: 14 * 60 + 12, checkedIn: '14:12', window: '14:00 – 17:00' },
      'KUNCI-DEMO-008': { visitor: 'Chong Mei Sample', loc: 'Batu Pahat Depot', date: '17 Nov 2026', mins: 10 * 60 + 22, checkedIn: '10:22', window: '10:00 – 11:00' },
      // history (checked out)
      'KUNCI-DEMO-004': { visitor: 'Ravi a/l Sample', loc: 'Linggiu WTP', date: '17 Nov 2026', mins: 8 * 60 + 12, checkedIn: '08:12', window: '08:00 – 17:00', checkedOut: '16:48',
        events: [
          { t: 'Visit application submitted', d: '16 Nov 2026 · 15:20', m: 'By visitor via web' },
          { t: 'Approved', d: '16 Nov 2026 · 17:02', m: 'By <b>Sample Approver (Engineering)</b>' },
          { t: 'QR pass scanned at guard post', d: '17 Nov 2026 · 08:12', m: 'By <b>Sample Guard</b>' },
          { t: 'Checked in', d: '17 Nov 2026 · 08:12', m: 'Visitor photo taken at the guard post' },
          { t: 'Checked out', d: '17 Nov 2026 · 16:48', m: 'By <b>Sample Guard</b>' }
        ] },
      'KUNCI-DEMO-003': { visitor: 'Aisyah binti Sample', loc: 'HQ Johor Bahru', date: '16 Nov 2026', mins: 10 * 60 + 5, checkedIn: '10:05', window: '10:00 – 11:00', checkedOut: '10:52',
        events: [
          { t: 'Visit application submitted', d: '15 Nov 2026 · 09:40', m: 'By visitor via web' },
          { t: 'Approved', d: '15 Nov 2026 · 11:15', m: 'By <b>Sample Staff D (HR)</b> (delegated)' },
          { t: 'QR pass scanned at guard post', d: '16 Nov 2026 · 10:05', m: 'By <b>Sample Guard</b>' },
          { t: 'Checked in', d: '16 Nov 2026 · 10:05', m: 'Visitor photo taken at the guard post' },
          { t: 'Checked out', d: '16 Nov 2026 · 10:52', m: 'By <b>Sample Guard</b>' }
        ] },
      'KUNCI-DEMO-002': { visitor: 'Lim Wei Sample', loc: 'Kulai Depot', date: '15 Nov 2026', mins: 9 * 60 + 28, checkedIn: '09:28', window: '09:30 – 11:30', checkedOut: '11:40',
        events: [
          { t: 'Visit application submitted', d: '14 Nov 2026 · 14:05', m: 'By visitor via web' },
          { t: 'Approved', d: '14 Nov 2026 · 16:30', m: 'By <b>Sample Approver (HSE)</b>' },
          { t: 'QR pass scanned at guard post', d: '15 Nov 2026 · 09:28', m: 'By <b>Sample Guard</b>' },
          { t: 'Checked in', d: '15 Nov 2026 · 09:28', m: 'Visitor photo taken at the guard post' },
          { t: 'Checked out', d: '15 Nov 2026 · 11:40', m: 'By <b>Sample Guard</b>' }
        ] }
    };
    var coRef = null;

    /* ---- visit-window gate for check-out ----
       Check-out is allowed any time while the visit is still inside its
       approved window (guard-post time from the demo clock). Past the
       window end the Check Out button is disabled with an explanation. */
    function coDemoClockMins() {
      var el = $('#demo-clock');
      if (!el || !el.value) return 9 * 60 + 30;
      var p = el.value.split(':');
      return parseInt(p[0], 10) * 60 + parseInt(p[1], 10);
    }
    function coHhmm(mins) {
      return String(Math.floor(mins / 60)).padStart(2, '0') + ':' + String(mins % 60).padStart(2, '0');
    }
    function parseWindow(v) {
      // "09:00 – 12:00" → { from, to } in minutes
      var m = String(v || '').match(/(\d{1,2}):(\d{2})\s*[–-]\s*(\d{1,2}):(\d{2})/);
      if (!m) return null;
      return { from: parseInt(m[1], 10) * 60 + parseInt(m[2], 10), to: parseInt(m[3], 10) * 60 + parseInt(m[4], 10) };
    }
    function renderCheckoutGate() {
      var btn = $('#btn-timeout');
      var notice = $('#co-window-notice');
      var msg = $('#co-window-msg');
      if (!btn || coRef === null) return;
      var v = VISITS[coRef];
      var win = v ? parseWindow(v.window) : null;
      var now = coDemoClockMins();
      var inWindow = win && now >= win.from && now <= win.to;
      var passOk = !coPassReturned || coPassReturned.checked;
      btn.disabled = !(passOk && inWindow);
      if (notice && msg) {
        if (!inWindow) {
          msg.innerHTML = now < win.from
            ? 'Check-out unavailable — the visit window (' + coHhmm(win.from) + ' – ' + coHhmm(win.to) + ') has not started yet (guard-post time ' + coHhmm(now) + ').'
            : 'Check-out unavailable — the visit window ended at ' + coHhmm(win.to) + ' (guard-post time ' + coHhmm(now) + ').';
          notice.style.display = 'flex';
        } else {
          notice.style.display = 'none';
          msg.innerHTML = '';
        }
      }
    }

    var coModal = $('#checkout-modal');
    var gModal = $('#guard-modal');
    var crModal = $('#chronology-modal');
    var listEl = $('#visits-list');
    var histEl = $('#history-list');

    /* ---- sorting: applies to both the checked-in list and history ---- */
    $$('.sort-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        $$('.sort-btn').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        var mode = btn.getAttribute('data-sort');
        [listEl, histEl].forEach(function (section) {
          if (!section) return;
          var rows = $$('#' + section.id + ' .visit-row');
          rows.sort(function (a, b) {
            var ra = a.getAttribute('data-visit'), rb = b.getAttribute('data-visit');
            var va = VISITS[ra] || {}, vb = VISITS[rb] || {};
            if (mode === 'newest') return (vb.mins || 0) - (va.mins || 0);
            if (mode === 'oldest') return (va.mins || 0) - (vb.mins || 0);
            if (mode === 'visitor') return String(va.visitor || '').localeCompare(String(vb.visitor || ''));
            return ra < rb ? -1 : (ra > rb ? 1 : 0); // ref
          });
          rows.forEach(function (r) { section.appendChild(r); });
        });
      });
    });

    /* ---- visit chronology (history rows) ---- */
    function openChronology(ref) {
      var v = VISITS[ref] || { visitor: '—', events: [] };
      $('#cr-ref').textContent = ref;
      $('#cr-visitor').textContent = v.visitor;
      var crLoc = $('#cr-loc');
      if (crLoc) crLoc.innerHTML = (v.loc || '—') + (isSasaranTinggi(v.loc) ? ' ' + stTag() : '');
      $('#chrono-list').innerHTML = (v.events || []).map(function (e, i, arr) {
        return '<li class="' + (i === arr.length - 1 ? 'done' : '') + '">' +
          '<div class="c-t">' + e.t + '</div>' +
          '<div class="c-d">' + e.d + '</div>' +
          '<div class="c-m">' + e.m + '</div>' +
        '</li>';
      }).join('');
      crModal.classList.remove('hidden');
      $('#chronology-close').focus();
    }
    function closeChronology() { crModal.classList.add('hidden'); }
    $$('[data-chronology]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openChronology(btn.closest('.visit-row').getAttribute('data-visit'));
      });
    });
    $('#chronology-close').addEventListener('click', closeChronology);
    crModal.addEventListener('click', function (e) { if (e.target === crModal) closeChronology(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !crModal.classList.contains('hidden')) closeChronology();
    });

    /* ---- photo viewer: click any visitor/vehicle thumb to expand ----
       Event delegation on document covers row thumbs (both sections),
       the chronology modal thumbs, and rows moved into history later. */
    var phModal = $('#photo-modal');
    var PERSON_SVG = '<svg viewBox="0 0 24 24" width="110" height="110" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="4"/><path d="M4.5 21v-1a7.5 7.5 0 0 1 15 0v1"/></svg>';
    var CAR_SVG = '<svg viewBox="0 0 24 24" width="110" height="110" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17h14M3 17v-5l2-5h11l4 5v5a1 1 0 0 1-1 1h-1"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/><path d="M7 12h9"/></svg>';
    function openPhoto(kind, ref) {
      $('#photo-modal-title').textContent = kind === 'vehicle' ? 'Vehicle photo' : 'Visitor photo';
      $('#photo-modal-sub').textContent = ref + (kind === 'vehicle' ? ' · at check-in' : ' · from the application');
      $('#photo-view-body').innerHTML = kind === 'vehicle' ? CAR_SVG : PERSON_SVG;
      phModal.classList.remove('hidden');
      $('#photo-modal-close').focus();
    }
    document.addEventListener('click', function (e) {
      var thumb = e.target.closest ? e.target.closest('[data-photo]') : null;
      if (!thumb) return;
      var row = thumb.closest('.visit-row');
      openPhoto(thumb.getAttribute('data-photo'), row ? row.getAttribute('data-visit') : '—');
    });
    $('#photo-modal-close').addEventListener('click', function () { phModal.classList.add('hidden'); });
    phModal.addEventListener('click', function (e) { if (e.target === phModal) phModal.classList.add('hidden'); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !phModal.classList.contains('hidden')) phModal.classList.add('hidden');
    });

    /* ---- check-out (checked-in rows) ----
       The guard must first confirm the visitor returned the physical
       pass — the Check Out button stays disabled until the
       confirmation checkbox is ticked. */
    var coPassReturned = $('#co-pass-returned');
    var coBtnTimeout = $('#btn-timeout');
    function openCheckout(ref) {
      coRef = ref;
      var v = VISITS[ref] || { visitor: '—', date: '', checkedIn: '—', window: '—' };
      $('#co-ref').textContent = ref;
      $('#co-visitor').textContent = v.visitor;
      $('#co-in').textContent = (v.date ? v.date + ' · ' : '') + v.checkedIn;
      $('#co-window').textContent = v.window;
      if (coPassReturned) {
        coPassReturned.checked = false;
        if (coBtnTimeout) coBtnTimeout.disabled = true;
      }
      coModal.classList.remove('hidden');
      if (coPassReturned) coPassReturned.focus();
      else if (coBtnTimeout) coBtnTimeout.focus();
      renderCheckoutGate();
    }
    function closeCheckout() { coModal.classList.add('hidden'); }
    if (coPassReturned && coBtnTimeout) {
      coPassReturned.addEventListener('change', function () {
        coBtnTimeout.disabled = !coPassReturned.checked;
        renderCheckoutGate();
      });
      var coDemoClock = $('#demo-clock');
      if (coDemoClock) coDemoClock.addEventListener('input', renderCheckoutGate);
    }

    $$('[data-checkout]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var row = btn.closest('.visit-row');
        openCheckout(row.getAttribute('data-visit'));
      });
    });
    $('#checkout-close').addEventListener('click', closeCheckout);
    coModal.addEventListener('click', function (e) { if (e.target === coModal) closeCheckout(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !coModal.classList.contains('hidden')) closeCheckout();
    });

    $('#btn-timeout').addEventListener('click', function () {
      renderCheckoutGate();
      if ($('#btn-timeout').disabled) return;
      // TODO(integration): POST /api/guard/checkout — close the visit,
      // move it to history with its full chronology + photos.
      var v = VISITS[coRef] || { visitor: 'Visitor' };
      closeCheckout();
      // notify the visitor that the visit is closed (mock: visitor's list)
      if (window.KUNCI_NOTIF) {
        window.KUNCI_NOTIF.push({
          icon: 'out', title: 'Checked out — visit completed',
          body: coRef + ' · ' + v.visitor + ' — thanks for visiting, see you next time',
          ts: 'Just now'
        });
      }
      // move the row from "Checked in" to "Visit history" as completed.
      // Row thumbs (visitor + vehicle, already clickable) move with it;
      // the photo viewer delegation keeps working in the new section.
      var rowEl = $('.visit-row[data-visit="' + coRef + '"]');
      if (rowEl) {
        var badge = rowEl.querySelector('.badge');
        if (badge) { badge.className = 'badge badge-completed'; badge.textContent = 'Checked out'; }
        var coBtn = rowEl.querySelector('[data-checkout]');
        if (coBtn) {
          coBtn.textContent = 'Chronology';
          coBtn.classList.remove('btn-primary');
          coBtn.removeAttribute('data-checkout');
          coBtn.setAttribute('data-chronology', '');
          coBtn.addEventListener('click', function () {
            openChronology(rowEl.getAttribute('data-visit'));
          });
        }
        var inMeta = rowEl.querySelectorAll('.v-meta');
        if (inMeta.length > 1) inMeta[inMeta.length - 1].textContent = (v.date || '') + ' · Checked in ' + v.checkedIn + ' · Checked out just now';
        histEl.insertBefore(rowEl, histEl.firstChild);
      }
      $('#guard-modal-msg').innerHTML = 'Visit <b>' + coRef + '</b> closed — <b>' + v.visitor + '</b> checked out at <b>' + coHhmm(coDemoClockMins()) + '</b>.';
      gModal.classList.remove('hidden');
      $('#guard-modal-ok').focus();
    });

    $('#guard-modal-ok').addEventListener('click', function () {
      gModal.classList.add('hidden');
    });
    gModal.addEventListener('click', function (e) { if (e.target === gModal) gModal.classList.add('hidden'); });
  }

  /* ============================================================
     GUARD POST — visit history (guard-visit-history.html).
     The full checked-out (completed) visits archive with photos
     (click to expand), per-visit chronology, search, date-range
     filter, and clear filter. guard-visits.html keeps its own
     in-shift history section — this is the full record view.
     ============================================================ */
  if (document.body.contains($('#gh-list'))) {

    // Completed visits archive (superset of the guard-visits history
    // rows, plus older records). minutes make rows sortable.
    var GH_VISITS = [
      { ref: 'KUNCI-DEMO-004', date: '2026-11-17', disp: '17 Nov 2026', visitor: 'Ravi a/l Sample', org: 'XYZ Works Sdn Bhd', purpose: 'Construction', loc: 'Linggiu WTP', window: '08:00 – 17:00', checkedIn: '08:12', checkedOut: '16:48',
        events: [
          { t: 'Visit application submitted', d: '16 Nov 2026 · 15:20', m: 'By visitor via web' },
          { t: 'Approved', d: '16 Nov 2026 · 17:02', m: 'By <b>Sample Approver (Engineering)</b>' },
          { t: 'QR pass scanned at guard post', d: '17 Nov 2026 · 08:12', m: 'By <b>Sample Guard</b>' },
          { t: 'Checked in', d: '17 Nov 2026 · 08:12', m: 'Vehicle photo taken at the guard post' },
          { t: 'Checked out', d: '17 Nov 2026 · 16:48', m: 'By <b>Sample Guard</b>' }
        ] },
      { ref: 'KUNCI-DEMO-003', date: '2026-11-16', disp: '16 Nov 2026', visitor: 'Aisyah binti Sample', org: 'HQ Johor Bahru', purpose: 'Document drop-off', loc: 'HQ Johor Bahru', window: '10:00 – 11:00', checkedIn: '10:05', checkedOut: '10:52',
        events: [
          { t: 'Visit application submitted', d: '15 Nov 2026 · 09:40', m: 'By visitor via web' },
          { t: 'Approved', d: '15 Nov 2026 · 11:15', m: 'By <b>Sample Staff D (HR)</b> (delegated)' },
          { t: 'QR pass scanned at guard post', d: '16 Nov 2026 · 10:05', m: 'By <b>Sample Guard</b>' },
          { t: 'Checked in', d: '16 Nov 2026 · 10:05', m: 'Vehicle photo taken at the guard post' },
          { t: 'Checked out', d: '16 Nov 2026 · 10:52', m: 'By <b>Sample Guard</b>' }
        ] },
      { ref: 'KUNCI-DEMO-002', date: '2026-11-15', disp: '15 Nov 2026', visitor: 'Lim Wei Sample', org: 'Kulai Depot', purpose: 'Meeting', loc: 'Kulai Depot', window: '09:30 – 11:30', checkedIn: '09:28', checkedOut: '11:40',
        events: [
          { t: 'Visit application submitted', d: '14 Nov 2026 · 14:05', m: 'By visitor via web' },
          { t: 'Approved', d: '14 Nov 2026 · 16:30', m: 'By <b>Sample Approver (HSE)</b>' },
          { t: 'QR pass scanned at guard post', d: '15 Nov 2026 · 09:28', m: 'By <b>Sample Guard</b>' },
          { t: 'Checked in', d: '15 Nov 2026 · 09:28', m: 'Vehicle photo taken at the guard post' },
          { t: 'Checked out', d: '15 Nov 2026 · 11:40', m: 'By <b>Sample Guard</b>' }
        ] },
      { ref: 'KUNCI-DEMO-006', date: '2026-11-12', disp: '12 Nov 2026', visitor: 'Kavitha a/p Sample', org: 'Customer Services Agency - Johor Bahru Office', purpose: 'Meeting', loc: 'Customer Services Agency - Johor Bahru Office', window: '09:00 – 10:30', checkedIn: '09:02', checkedOut: '10:35',
        events: [
          { t: 'Visit application submitted', d: '11 Nov 2026 · 10:15', m: 'By visitor via web' },
          { t: 'Approved', d: '11 Nov 2026 · 14:20', m: 'By <b>Sample Approver (Operations)</b>' },
          { t: 'QR pass scanned at guard post', d: '12 Nov 2026 · 09:02', m: 'By <b>Sample Guard</b>' },
          { t: 'Checked in', d: '12 Nov 2026 · 09:02', m: 'Vehicle photo taken at the guard post' },
          { t: 'Checked out', d: '12 Nov 2026 · 10:35', m: 'By <b>Sample Guard</b>' }
        ] }
    ];

    var ghList = $('#gh-list');
    var ghFilter = { q: '', from: '', to: '' };
    var ghVisible = GH_VISITS.slice();

    var GH_PERSON = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="4"/><path d="M4.5 21v-1a7.5 7.5 0 0 1 15 0v1"/></svg>';
    var GH_CAR = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17h14M3 17v-5l2-5h11l4 5v5a1 1 0 0 1-1 1h-1"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/><path d="M7 12h9"/></svg>';

    function ghRow(v) {
      return '<div class="visit-row" data-visit="' + v.ref + '">' +
        '<button type="button" class="history-photo" data-photo="visitor" aria-label="View visitor photo (from application)">' + GH_PERSON + '</button>' +
        '<button type="button" class="history-photo" data-photo="vehicle" aria-label="View vehicle photo (at check-in)">' + GH_CAR + '</button>' +
        '<div class="flex-1 min-w-[200px]">' +
          '<div class="v-ref">' + v.ref + '</div>' +
          '<div class="v-site">' + v.visitor + ' · ' + v.org + '</div>' +
          '<div class="v-meta">' + v.purpose + ' · ' + v.loc + '</div>' +
          '<div class="v-meta">' + v.disp + ' · Checked in ' + v.checkedIn + ' · Checked out ' + v.checkedOut + '</div>' +
        '</div>' +
        '<span class="badge badge-completed">Checked out</span>' +
        '<button type="button" class="btn btn-sm" data-gh-chronology>Chronology</button>' +
      '</div>';
    }

    function ghApplyFilter() {
      var q = ghFilter.q.toLowerCase();
      ghVisible = GH_VISITS.filter(function (v) {
        if (q && (v.visitor + ' ' + v.org + ' ' + v.ref + ' ' + v.purpose + ' ' + v.loc).toLowerCase().indexOf(q) < 0) return false;
        if (ghFilter.from && v.date < ghFilter.from) return false;
        if (ghFilter.to && v.date > ghFilter.to) return false;
        return true;
      });
      ghList.innerHTML = ghVisible.map(ghRow).join('') ||
        '<div class="notice info" role="status" style="padding:14px"><div>No visits match the current filter.</div></div>';
      var filtered = !!(ghFilter.q || ghFilter.from || ghFilter.to);
      $('#gh-count').textContent = 'Showing ' + ghVisible.length + ' of ' + GH_VISITS.length + ' visits' +
        (filtered ? ' (filtered)' : '');
    }

    $('#gh-search').addEventListener('input', function () { ghFilter.q = this.value.trim(); ghApplyFilter(); });
    $('#gh-from').addEventListener('change', function () { ghFilter.from = this.value; ghApplyFilter(); });
    $('#gh-to').addEventListener('change', function () { ghFilter.to = this.value; ghApplyFilter(); });
    $('#gh-clear').addEventListener('click', function () {
      ghFilter = { q: '', from: '', to: '' };
      $('#gh-search').value = ''; $('#gh-from').value = ''; $('#gh-to').value = '';
      ghApplyFilter();
      toast('Filters cleared', 'info');
    });

    /* ---- chronology modal (rows re-render, so delegate) ---- */
    var ghCrModal = $('#chronology-modal');
    document.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-gh-chronology]') : null;
      if (!btn) return;
      var ref = btn.closest('.visit-row').getAttribute('data-visit');
      var v = GH_VISITS.filter(function (x) { return x.ref === ref; })[0];
      if (!v) return;
      $('#cr-ref').textContent = ref;
      $('#cr-visitor').textContent = v.visitor + ' · ' + v.org;
      var crLoc = $('#cr-loc');
      if (crLoc) crLoc.innerHTML = (v.loc || '—') + (isSasaranTinggi(v.loc) ? ' ' + stTag() : '');
      $('#chrono-list').innerHTML = (v.events || []).map(function (ev, i, arr) {
        return '<li class="' + (i === arr.length - 1 ? 'done' : '') + '">' +
          '<div class="c-t">' + ev.t + '</div>' +
          '<div class="c-d">' + ev.d + '</div>' +
          '<div class="c-m">' + ev.m + '</div>' +
        '</li>';
      }).join('');
      ghCrModal.classList.remove('hidden');
      $('#chronology-close').focus();
    });
    $('#chronology-close').addEventListener('click', function () { ghCrModal.classList.add('hidden'); });
    ghCrModal.addEventListener('click', function (e) { if (e.target === ghCrModal) ghCrModal.classList.add('hidden'); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !ghCrModal.classList.contains('hidden')) ghCrModal.classList.add('hidden');
    });

    /* ---- photo viewer (visitor + vehicle, delegated) ---- */
    var ghPhModal = $('#photo-modal');
    document.addEventListener('click', function (e) {
      var thumb = e.target.closest ? e.target.closest('[data-photo]') : null;
      if (!thumb) return;
      var row = thumb.closest('.visit-row');
      var v = GH_VISITS.filter(function (x) { return x.ref === (row && row.getAttribute('data-visit')); })[0] || {};
      var kind = thumb.getAttribute('data-photo');
      $('#photo-modal-title').textContent = kind === 'vehicle' ? 'Vehicle photo' : 'Visitor photo';
      $('#photo-modal-sub').textContent = (v.visitor || '—') + (kind === 'vehicle' ? ' · at check-in' : ' · from the application');
      $('#photo-view-body').innerHTML = kind === 'vehicle' ? GH_CAR.replace('width="30" height="30"', 'width="110" height="110"') : GH_PERSON.replace('width="30" height="30"', 'width="110" height="110"');
      ghPhModal.classList.remove('hidden');
      $('#photo-modal-close').focus();
    });
    $('#photo-modal-close').addEventListener('click', function () { ghPhModal.classList.add('hidden'); });
    ghPhModal.addEventListener('click', function (e) { if (e.target === ghPhModal) ghPhModal.classList.add('hidden'); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !ghPhModal.classList.contains('hidden')) ghPhModal.classList.add('hidden');
    });

    ghApplyFilter(); // initial render
  }

  /* ============================================================
     SUPER ADMIN — Approval Workflow (superadmin-workflow.html).
     Two collapsible sections (smooth 0fr↔1fr animation, remembered
     open state):
       · Sasaran Tinggi Approvers — one card per Sasaran Tinggi
         location (live from the shared LOC_DATA, i.e. exactly what
         Configuration has flagged) with its Approver 1 / Approver 2
         pair. Each slot is a SEARCHABLE combobox (filter-as-you-type,
         arrow keys + Enter, click to pick) over the full approver
         roster. The other slot's holder is excluded from the list.
         Assigning a person to a slot frees the slot's previous
         holder (a slot has exactly one owner).
       · All Approvers — one card per regular (non-Sasaran Tinggi)
         location, each with a single Approver slot — the same
         searchable combobox, without the Approver 1 → Approver 2
         pair. Assigning swaps that location's previous holder only.
     The assignments are the same ST_ASSIGN the approvals
     request-detail modal reads.
     ============================================================ */
  if (document.body.contains($('#wf-locations'))) {

    /* shared page: the subtitle names the section the user entered
       from (System Admin copy lights that section's nav link too) */
    var wfSub = $('#wf-sub');
    if (wfSub) {
      var wfFromSub = null;
      try { wfFromSub = sessionStorage.getItem('kunci-nav-section'); } catch (e) {}
      if (wfFromSub === 'system') wfSub.textContent = 'System admin — assign the Approver 1 / Approver 2 pair for every Sasaran Tinggi location.';
    }

    /* system admin has no access to Configuration (super admin only),
       so the summary strip — which links there — is hidden entirely */
    var wfSummary = $('#wf-summary');
    if (wfSummary) {
      var wfSumFrom = null;
      try { wfSumFrom = sessionStorage.getItem('kunci-nav-section'); } catch (e) {}
      if (wfSumFrom === 'system') wfSummary.style.display = 'none';
    }

    var wfLocList = $('#wf-locations');
    var wfApproversList = $('#wf-approvers');

    /* ---- collapsible sections ----
       state key: section body id → true while collapsed */
    var WF_COLLAPSED = {};
    document.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-wf-toggle]') : null;
      if (!btn) return;
      var bodyId = btn.getAttribute('data-wf-toggle');
      var body = document.getElementById(bodyId);
      if (!body) return;
      var section = body.closest('.wf-section');
      var nowOpen = (section || body).classList.contains('collapsed'); // flipping
      (section || body).classList.toggle('collapsed', !nowOpen);
      btn.setAttribute('aria-expanded', String(nowOpen));
      WF_COLLAPSED[bodyId] = !nowOpen;
    });

    /* ---- searchable combobox ----
       Markup: .wf-combo > button (shows current pick) + .wf-combo-pop
       (search input + option list). Typing filters (name/email/dept);
       ↑/↓ move the highlight, Enter picks, Esc closes; clicking an
       option picks it too. Selected state is carried on the wrapper
       as data-value so the change flow reads it like a select. */
    function wfComboHtml(locName, pos, current, other) {
      var currentLabel = current ? wfApproverLabel(current) : 'Not assigned';
      return '<div class="wf-combo' + (current ? ' has-value' : '') + '" data-wf-slot="' + locName + '" data-wf-pos="' + pos + '" data-value="' + (current || '') + '" data-other="' + (other || '') + '">' +
        '<button type="button" class="wf-combo-btn" aria-haspopup="listbox" aria-expanded="false" aria-label="Approver ' + pos + ' for ' + locName + '">' +
          '<span class="wf-combo-val">' + currentLabel + '</span>' +
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>' +
        '</button>' +
        '<div class="wf-combo-pop" hidden>' +
          '<input type="text" class="wf-combo-search" placeholder="Search approver…" aria-label="Search approvers">' +
          '<ul class="wf-combo-list" role="listbox" aria-label="Approvers for Approver ' + pos + ', ' + locName + '"></ul>' +
        '</div>' +
      '</div>';
    }
    function wfApproverLabel(id) {
      var a = ST_APPROVERS.filter(function (x) { return x.id === id; })[0];
      if (!a) return id;
      // demo names already carry the department — don't repeat it
      return a.name.indexOf('(' + a.dept + ')') >= 0 ? a.name : a.name + ' (' + a.dept + ')';
    }
    function wfComboFiltered(combo, q) {
      var other = combo.getAttribute('data-other');
      q = (q || '').toLowerCase();
      return ST_APPROVERS.filter(function (a) { return a.id !== other; })
        .filter(function (a) {
          if (!q) return true;
          return (a.name + ' ' + a.email + ' ' + a.dept).toLowerCase().indexOf(q) >= 0;
        });
    }
    function wfComboRenderList(combo, q) {
      // the popup may be portaled to <body> while open — find it there too
      var list = combo.querySelector('.wf-combo-list');
      if (!list && combo._wfPop) list = combo._wfPop.querySelector('.wf-combo-list');
      var value = combo.getAttribute('data-value');
      var items = wfComboFiltered(combo, q);
      var hl = parseInt(combo.getAttribute('data-hl') || '0', 10);
      if (hl >= items.length) hl = items.length ? items.length - 1 : 0;
      var html = '<li role="option" data-id="" class="wf-combo-opt' + (!value ? ' sel' : '') + '">Not assigned</li>';
      html += items.map(function (a, i) {
        var label = wfApproverLabel(a.id);
        return '<li role="option" data-id="' + a.id + '" data-label="' + label + '" class="wf-combo-opt' +
          (a.id === value ? ' sel' : '') + (i === hl ? ' hl' : '') + '" title="' + a.email + '">' + label + '</li>';
      }).join('');
      if (!items.length) html = '<li class="wf-combo-none">No approver matches</li>';
      list.innerHTML = html;
      combo.setAttribute('data-hl', String(hl));
      var hlEl = list.querySelector('.hl');
      if (hlEl && list.scrollHeight > list.clientHeight) hlEl.scrollIntoView({ block: 'nearest' });
    }
    function wfComboOpen(combo) {
      $$('.wf-combo.open').forEach(function (c) { if (c !== combo) wfComboClose(c); });
      var pop = combo.querySelector('.wf-combo-pop');
      var search = combo.querySelector('.wf-combo-search');
      combo.setAttribute('data-hl', '0');
      combo.classList.add('open');
      pop.hidden = false;
      /* portal: the collapsible sections' overflow:hidden (the 0fr↔1fr
         collapse animation) would clip an in-place popup. Move the
         popup to <body> and anchor it under the button by viewport
         coordinates so nothing clips it; wfComboClose returns it. */
      var rect = combo.querySelector('.wf-combo-btn').getBoundingClientRect();
      var width = rect.width;
      pop._wfCombo = combo; // owner link for handlers while portaled
      combo._wfPop = pop; // and back — renderList finds the list through it
      pop.classList.add('wf-combo-pop-portal');
      document.body.appendChild(pop);
      pop.style.left = rect.left + 'px';
      pop.style.top = (rect.bottom + 6) + 'px';
      pop.style.width = Math.max(width, 240) + 'px';
      combo.querySelector('.wf-combo-btn').setAttribute('aria-expanded', 'true');
      search.value = '';
      wfComboRenderList(combo, '');
      search.focus();
      /* keep the popup glued to its button on resize/scroll while open */
      var reposition = function () {
        if (!combo.classList.contains('open')) return;
        var r = combo.querySelector('.wf-combo-btn').getBoundingClientRect();
        pop.style.left = r.left + 'px';
        pop.style.top = (r.bottom + 6) + 'px';
      };
      combo._wfReposition = reposition;
      window.addEventListener('scroll', reposition, true);
      window.addEventListener('resize', reposition);
    }
    function wfComboClose(combo) {
      // the popup may be portaled to <body> while open — find it there
      var pop = combo.querySelector('.wf-combo-pop') || combo._wfPop;
      if (!pop) return;
      combo.classList.remove('open');
      pop.hidden = true;
      if (combo._wfReposition) {
        window.removeEventListener('scroll', combo._wfReposition, true);
        window.removeEventListener('resize', combo._wfReposition);
        combo._wfReposition = null;
      }
      /* return the portal-ed popup into the combo wrapper (its home
         slot) so a re-render of the cards doesn't orphan it */
      if (pop.classList.contains('wf-combo-pop-portal')) {
        pop.classList.remove('wf-combo-pop-portal');
        pop.style.left = ''; pop.style.top = ''; pop.style.width = '';
        combo.appendChild(pop);
      }
      combo._wfPop = null;
      combo.querySelector('.wf-combo-btn').setAttribute('aria-expanded', 'false');
    }
    function wfComboPick(combo, id, label) {
      wfComboClose(combo);
      if (id === combo.getAttribute('data-value')) return; // no change
      combo.setAttribute('data-value', id);
      combo.classList.toggle('has-value', !!id);
      combo.querySelector('.wf-combo-val').textContent = label;
      if (combo.getAttribute('data-wf-lap')) {
        /* single-approver combo on a regular-location card */
        wfAssignLocApprover(combo.getAttribute('data-wf-lap'), id);
      } else {
        wfAssign(combo.getAttribute('data-wf-slot'), combo.getAttribute('data-wf-pos'), id);
      }
    }

    /* ---- assignment (regular-location single approver) ---- */
    function wfAssignLocApprover(locName, id) {
      var prev = locApproverFor(locName);
      locApproverSet(locName, id);
      // TODO(integration): PUT /api/admin/locations/{name}/approver { userId }.
      if (id) {
        if (prev && prev !== id) toast(stNameFor(prev) + ' unassigned from ' + locName, 'ok');
        toast(stNameFor(id) + ' assigned as Approver for ' + locName, 'ok');
      } else if (prev) {
        toast(stNameFor(prev) + ' unassigned from ' + locName, 'ok');
      }
      wfRenderAll();
    }
    /* the popup's owning combo — set while portaled to <body>, so
       handlers can resolve the wrapper from within the popup */
    function wfComboOf(el) {
      var pop = el.closest('.wf-combo-pop');
      return pop && pop._wfCombo ? pop._wfCombo : el.closest('.wf-combo');
    }
    /* keyboard: ↑/↓ highlight, Enter pick, Esc close, Home/End */
    document.addEventListener('keydown', function (e) {
      var search = e.target;
      if (!search.matches || !search.matches('.wf-combo-search')) return;
      var combo = wfComboOf(search);
      if (!combo) return;
      if (e.key === 'Escape') { wfComboClose(combo); e.preventDefault(); return; }
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        var items = wfComboFiltered(combo, search.value);
        var hl = parseInt(combo.getAttribute('data-hl') || '0', 10);
        if (e.key === 'ArrowDown' && hl < items.length - 1) hl++;
        if (e.key === 'ArrowUp' && hl > 0) hl--;
        combo.setAttribute('data-hl', String(hl));
        wfComboRenderList(combo, search.value);
        e.preventDefault();
      } else if (e.key === 'Enter') {
        var list = wfComboFiltered(combo, search.value);
        var idx = parseInt(combo.getAttribute('data-hl') || '0', 10);
        var pick = list[idx];
        if (pick) wfComboPick(combo, pick.id, wfApproverLabel(pick.id));
        e.preventDefault();
      }
    });
    document.addEventListener('input', function (e) {
      var search = e.target;
      if (!search.matches || !search.matches('.wf-combo-search')) return;
      var combo = wfComboOf(search);
      if (!combo) return;
      combo.setAttribute('data-hl', '0');
      wfComboRenderList(combo, search.value);
    });
    document.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.wf-combo-btn') : null;
      if (btn) {
        var combo = btn.closest('.wf-combo');
        if (combo.classList.contains('open')) wfComboClose(combo); else wfComboOpen(combo);
        return;
      }
      var opt = e.target.closest ? e.target.closest('.wf-combo-opt') : null;
      if (opt) {
        var c = wfComboOf(opt);
        if (c) wfComboPick(c, opt.getAttribute('data-id'), opt.getAttribute('data-label') || 'Not assigned');
        return;
      }
      // click elsewhere closes any open combobox (popup or button)
      var open = e.target.closest ? e.target.closest('.wf-combo.open') : null;
      var inPop = e.target.closest ? e.target.closest('.wf-combo-pop') : null;
      if (!open && !inPop) $$('.wf-combo.open').forEach(wfComboClose);
    });

    /* ---- assignment (shared by the combobox pick) ---- */
    function wfAssign(locName, slot, id) {
      if (id) {
        // free the slot's previous holder (a slot has exactly one owner)
        Object.keys(ST_ASSIGN).forEach(function (uid) {
          if (uid !== id && stSlotFor(uid, locName) === slot) stSetSlot(uid, locName, '');
        });
        stSetSlot(id, locName, slot);
        // TODO(integration): PUT /api/admin/users/{id}/st-approvals
        // { location: locName, slot: slot }.
        toast(stNameFor(id) + ' assigned as ' + ST_SLOTS[slot] + ' for ' + locName, 'ok');
      } else {
        var prev = stPairFor(locName)[slot];
        if (prev) {
          stSetSlot(prev, locName, '');
          // TODO(integration): PUT /api/admin/users/{prev}/st-approvals
          // { location: locName, slot: '' }.
          toast(stNameFor(prev) + ' unassigned from ' + locName, 'ok');
        }
      }
      wfRenderAll();
    }

    /* ---- cards + overview ---- */
    function wfLocCard(l) {
      var pair = stPairFor(l.name);
      var complete = pair[1] && pair[2];
      var a1 = pair[1] ? stNameFor(pair[1]) : null;
      var a2 = pair[2] ? stNameFor(pair[2]) : null;
      return '<div class="card wf-loc" data-wf-loc="' + l.name + '">' +
        '<div class="wf-loc-head">' +
          '<div class="wf-loc-title">' +
            stTag() +
            '<div>' +
              '<div class="wf-loc-name">' + l.name + '</div>' +
              '<div class="wf-loc-meta">' + l.type + ' · ' + (l.district || '—') + '</div>' +
            '</div>' +
          '</div>' +
          (complete
            ? '<span class="badge badge-approved">2 approvers assigned</span>'
            : '<span class="badge badge-pending">Incomplete — ' + (a1 ? 'Approver 2' : 'Approver 1') + ' missing</span>') +
        '</div>' +
        '<div class="wf-loc-slots">' +
          '<div class="wf-slot">' +
            '<span class="wf-slot-lab">' + ST_SHIELD + ' Approver 1</span>' +
            wfComboHtml(l.name, '1', pair[1], pair[2]) +
          '</div>' +
          '<div class="wf-chain" aria-hidden="true">' +
            '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>' +
          '</div>' +
          '<div class="wf-slot">' +
            '<span class="wf-slot-lab">' + ST_SHIELD + ' Approver 2</span>' +
            wfComboHtml(l.name, '2', pair[2], pair[1]) +
          '</div>' +
        '</div>' +
        '<p class="wf-loc-note">Visits to this location are approved in two steps: ' +
          (a1 ? '<b>' + a1 + '</b> (Approver 1)' : '<b>Approver 1 — unassigned</b>') +
          ' first, then ' +
          (a2 ? '<b>' + a2 + '</b> (Approver 2)' : '<b>Approver 2 — unassigned</b>') +
          '. The QR pass is issued only after both approve.' +
        '</p>' +
      '</div>';
    }

    function wfRenderLocations() {
      var stLocs = sasaranTinggiLocations();
      wfLocList.innerHTML = stLocs.length
        ? stLocs.map(wfLocCard).join('')
        : '<div class="card p-6" style="text-align:center">' +
            '<div style="display:flex; justify-content:center; margin-bottom:10px" aria-hidden="true">' + ST_SHIELD + '</div>' +
            '<h3 class="font-display font-bold text-[16px]" style="margin:0 0 6px">No Sasaran Tinggi locations</h3>' +
            '<p class="text-[13px] text-ink-3" style="margin:0 0 14px">Tick <b>Sasaran Tinggi</b> on a location in Configuration — it will appear here for approver-pair assignment.</p>' +
            '<a class="btn btn-primary btn-lg" href="superadmin-configuration.html" style="display:inline-flex">Open Configuration</a>' +
          '</div>';
      var complete = stLocs.filter(function (l) {
        var p = stPairFor(l.name);
        return p[1] && p[2];
      }).length;
      $('#wf-count').innerHTML = '<b>' + complete + ' of ' + stLocs.length + '</b> Sasaran Tinggi location' +
        (stLocs.length === 1 ? '' : 's') + ' have both approvers assigned.';
      // section header counter
      var locCount = $('#wf-section-locations-count');
      if (locCount) locCount.textContent = stLocs.length
        ? complete + ' of ' + stLocs.length + ' locations paired'
        : 'no locations flagged';
    }

    /* ---- regular-location card (All Approvers section) ----
       Mirrors the Sasaran Tinggi cards but with a single Approver
       slot per location instead of the 1→2 pair. */
    function wfLocApproverCard(l) {
      var uid = locApproverFor(l.name);
      var a = uid ? stNameFor(uid) : null;
      var combo = '<div class="wf-combo' + (uid ? ' has-value' : '') + '" data-wf-lap="' + l.name + '" data-value="' + uid + '">' +
        '<button type="button" class="wf-combo-btn" aria-haspopup="listbox" aria-expanded="false" aria-label="Approver for ' + l.name + '">' +
          '<span class="wf-combo-val">' + (a || 'Not assigned') + '</span>' +
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>' +
        '</button>' +
        '<div class="wf-combo-pop" hidden>' +
          '<input type="text" class="wf-combo-search" placeholder="Search approver…" aria-label="Search approvers">' +
          '<ul class="wf-combo-list" role="listbox" aria-label="Approvers for ' + l.name + '"></ul>' +
        '</div>' +
      '</div>';
      return '<div class="card wf-loc" data-wf-lap-loc="' + l.name + '">' +
        '<div class="wf-loc-head">' +
          '<div class="wf-loc-title">' +
            '<div>' +
              '<div class="wf-loc-name">' + l.name + '</div>' +
              '<div class="wf-loc-meta">' + l.type + ' · ' + (l.district || '—') + '</div>' +
            '</div>' +
          '</div>' +
          (uid
            ? '<span class="badge badge-approved">Approver assigned</span>'
            : '<span class="badge badge-pending">No approver</span>') +
        '</div>' +
        '<div class="wf-loc-slots">' +
          '<div class="wf-slot">' +
            '<span class="wf-slot-lab">Approver</span>' +
            combo +
          '</div>' +
        '</div>' +
        '<p class="wf-loc-note">Visits to this location need one approval: ' +
          (a ? '<b>' + a + '</b>' : '<b>Approver — unassigned</b>') +
          '. The QR pass is issued after they approve.' +
        '</p>' +
      '</div>';
    }

    function wfRenderApprovers() {
      var locs = LOC_DATA.filter(function (l) { return !l.st; });
      wfApproversList.innerHTML = locs.length
        ? '<div class="flex flex-col gap-3">' + locs.map(wfLocApproverCard).join('') + '</div>'
        : '<div class="card p-6" style="text-align:center">' +
            '<h3 class="font-display font-bold text-[16px]" style="margin:0 0 6px">No regular locations</h3>' +
            '<p class="text-[13px] text-ink-3" style="margin:0 0 14px">Every location is flagged <b>Sasaran Tinggi</b> — they are managed in the section above with two approvers each.</p>' +
          '</div>';
      var assigned = locs.filter(function (l) { return locApproverFor(l.name); }).length;
      var appCount = $('#wf-section-approvers-count');
      if (appCount) appCount.textContent = assigned + ' of ' + locs.length + ' locations have an approver';
    }

    function wfRenderAll() {
      wfRenderLocations();
      wfRenderApprovers();
    }
    wfRenderAll();

    /* ---- location search (filters cards in both sections) ----
       matches location name, type of location and district; empty
       query shows everything. Sections with zero matches collapse to
       an inline "no match" note so the page never looks broken. */
    var wfSearch = $('#wf-search');
    var wfSearchHint = $('#wf-search-hint');
    function wfCardMatches(card, q) {
      var loc = card.querySelector('.wf-loc-name');
      var meta = card.querySelector('.wf-loc-meta');
      var hay = ((loc ? loc.textContent : '') + ' ' + (meta ? meta.textContent : '')).toLowerCase();
      return hay.indexOf(q) >= 0;
    }
    function wfApplySearch() {
      var q = (wfSearch.value || '').trim().toLowerCase();
      ['wf-locations', 'wf-approvers'].forEach(function (listId) {
        var list = document.getElementById(listId);
        if (!list) return;
        var cards = $$('.card.wf-loc', list);
        var shown = 0;
        cards.forEach(function (c) {
          var hit = !q || wfCardMatches(c, q);
          c.style.display = hit ? '' : 'none';
          if (hit) shown++;
        });
        /* hide the wrapper divs when nothing matches (empty-state
           cards have no .wf-loc class, so they always show) */
        if (q && !shown && cards.length) {
          cards.forEach(function (c) { c.style.display = 'none'; });
        }
      });
      if (wfSearchHint) {
        if (q) {
          var total = $$('.card.wf-loc').filter(function (c) { return c.style.display !== 'none'; }).length;
          wfSearchHint.textContent = total
            ? total + ' location' + (total === 1 ? '' : 's') + ' match "' + q + '"'
            : 'No location matches "' + q + '"';
          wfSearchHint.hidden = false;
        } else {
          wfSearchHint.hidden = true;
        }
      }
    }
    if (wfSearch) {
      wfSearch.addEventListener('input', wfApplySearch);
      /* re-apply after any re-render (assignment, Configuration edit
         in another tab) so the filter survives the innerHTML swap */
      var _wfRenderAll = wfRenderAll;
      wfRenderAll = function () { _wfRenderAll(); wfApplySearch(); };
    }

    /* realtime: Configuration edits (in another tab) swap the Sasaran
       Tinggi location list — re-render both sections */
    window.addEventListener('storage', function (e) {
      if (e.key !== LOC_STORE_KEY) return;
      wfRenderAll();
    });
  }

  /* ============================================================
     STAFF (APPROVER) — visit applications (staff-approvals.html).
     Detailed pending requests (guard-review level of detail) with
     a request-detail modal; Approve directly, Reject through a
     remark modal. Decisions close the request and notify by email.
     Visitor photo expands.
     ============================================================ */
  if (document.body.contains($('#reject-modal'))) {

    var REQUESTS = {
      'KUNCI-DEMO-010': {
        visitor: 'Nurul Aina binti Hassan', org: 'SMK Taman Universiti 2',
        type: 'School / University — SMK Taman Universiti 2', mykad: '000000-00-0000',
        host: 'me (Operations)', purpose: 'School / University visit',
        loc: 'Sungai Layang (Sultan Iskandar) WTP · LRA / WTP', when: '02 Dec 2026 · 09:00 – 12:00',
        requested: '30 Nov 2026', time: '09:00 – 12:00',
        chronology: [
          { label: 'Visit submitted', ts: '30 Nov 2026 · 14:22', by: 'Nurul Aina binti Hassan (via web)' },
          { label: 'Pending Approver 1', ts: '—', by: 'Waiting for Sample Staff A (Operations)' }
        ]
      },
      'KUNCI-DEMO-011': {
        visitor: 'Tan Weng Choon', org: 'ABC Construction Sdn Bhd',
        type: 'Contractor — ABC Construction Sdn Bhd', mykad: '000000-00-0001',
        host: 'me (Operations)', purpose: 'Contractor site visit',
        loc: 'Semangar WTP · LRA / WTP', when: '03 Dec 2026 · 14:00 – 17:00',
        requested: '29 Nov 2026', time: '14:00 – 17:00',
        chronology: [
          { label: 'Visit submitted', ts: '29 Nov 2026 · 09:10', by: 'Tan Weng Choon (via web)' },
          { label: 'Approved by Approver 1', ts: '29 Nov 2026 · 16:45', by: 'Sample Staff D (HR)' },
          { label: 'Pending Approver 2', ts: '—', by: 'Waiting for Sample Approver (Operations)' }
        ]
      },
      'KUNCI-DEMO-012': {
        visitor: 'Siti Rahmah binti Omar', org: 'Jabatan Kerja Raya',
        type: 'Government — Jabatan Kerja Raya', mykad: '000000-00-0002',
        host: 'me (Operations)', purpose: 'Government — agency / department visit',
        loc: 'HQ Johor Bahru · HQ', when: '04 Dec 2026 · 10:00 – 11:00',
        requested: '28 Nov 2026', time: '10:00 – 11:00',
        chronology: [
          { label: 'Visit submitted', ts: '28 Nov 2026 · 11:36', by: 'Siti Rahmah binti Omar (via web)' },
          { label: 'Pending approval', ts: '—', by: 'Waiting for Sample Staff C (Finance)' }
        ]
      },
      /* already-approved applications — kept listed below the pending
         ones so the approver can still open their details (bug fix:
         approved visits were disappearing from the approvals page) */
      'KUNCI-DEMO-013': {
        visitor: 'Faizal bin Karim', org: 'Ranhill Utilities',
        type: 'SAJ / Group — Ranhill Utilities', mykad: '000000-00-0003',
        host: 'me (Operations)', purpose: 'Meeting',
        loc: 'HQ Johor Bahru · HQ', when: '01 Dec 2026 · 09:00 – 10:30',
        requested: '28 Nov 2026', time: '09:00 – 10:30', status: 'approved',
        chronology: [
          { label: 'Visit submitted', ts: '28 Nov 2026 · 10:14', by: 'Faizal bin Karim (via web)' },
          { label: 'Approved', ts: '29 Nov 2026 · 08:52', by: 'me (Operations) — QR pass emailed' }
        ]
      },
      'KUNCI-DEMO-014': {
        visitor: 'Mei Ling Sample', org: 'Kulai Depot',
        type: 'SAJ / Group — Kulai Depot', mykad: '000000-00-0004',
        host: 'Sample Staff B (Engineering)', purpose: 'Site visit',
        loc: 'Kulai Depot · Depot', when: '01 Dec 2026 · 11:00 – 12:00',
        requested: '27 Nov 2026', time: '11:00 – 12:00', status: 'approved',
        chronology: [
          { label: 'Visit submitted', ts: '27 Nov 2026 · 16:40', by: 'Mei Ling Sample (via web)' },
          { label: 'Approved', ts: '28 Nov 2026 · 09:15', by: 'Sample Staff B (Engineering) — QR pass emailed' }
        ]
      }
    };
    var rjRef = null;
    var bulkRejectRefs = []; // refs rejected via the bulk bar (shared remark)
    var rjModal = $('#reject-modal');
    var stModal = $('#staff-modal');

    /* ---- visitor photo viewer (click thumb to expand) ---- */
    var phModal2 = $('#photo-modal');
    document.addEventListener('click', function (e) {
      var thumb = e.target.closest ? e.target.closest('[data-photo]') : null;
      if (!thumb) return;
      var row = thumb.closest('.visit-row');
      var ref = row ? (row.getAttribute('data-req') || row.getAttribute('data-visit')) : '—';
      var v = REQUESTS[ref] || {};
      $('#photo-modal-title').textContent = 'Visitor photo';
      $('#photo-modal-sub').textContent = (v.visitor || ref) + ' · from the application';
      $('#photo-view-body').innerHTML = '<svg viewBox="0 0 24 24" width="110" height="110" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="4"/><path d="M4.5 21v-1a7.5 7.5 0 0 1 15 0v1"/></svg>';
      phModal2.classList.remove('hidden');
      $('#photo-modal-close').focus();
    });
    $('#photo-modal-close').addEventListener('click', function () { phModal2.classList.add('hidden'); });
    phModal2.addEventListener('click', function (e) { if (e.target === phModal2) phModal2.classList.add('hidden'); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !phModal2.classList.contains('hidden')) phModal2.classList.add('hidden');
    });

    /* ---- request detail modal (guard-review level of detail) ---- */
    var rqModal = $('#request-modal');
    var rqRef = null;
    /* Chronology timeline for the request detail modal — same
       .chrono style as the visit detail modals. */
    function rqChronologyHtml(v) {
      var events = v.chronology || [];
      if (!events.length) return '';
      var items = events.map(function (ev, i) {
        var last = i === events.length - 1;
        return '<li class="' + (last ? 'done' : '') + '">' +
          '<div class="c-t">' + ev.label + '</div>' +
          '<div class="c-d">' + (ev.ts && ev.ts !== '—' ? ev.ts : 'Pending') + '</div>' +
          '<div class="c-m">' + (ev.by || '') + '</div>' +
        '</li>';
      }).join('');
      return '<div class="chrono-section" aria-label="Approval chronology">' +
        '<div class="chrono-h">Chronology</div>' +
        '<ol class="chrono">' + items + '</ol>' +
      '</div>';
    }
    /* Approver 1 / Approver 2 rows — Sasaran Tinggi locations only.
       Reads the live slot assignment from User Management. */
    function rqStApproversHtml(v) {
      if (!isSasaranTinggi(v.loc)) return '';
      var locName = String(v.loc).split(' · ')[0].trim();
      var pair = stPairFor(locName);
      function slotLine(slot) {
        var uid = pair[slot];
        return uid ? stNameFor(uid) : '—';
      }
      return '<dt style="display:flex; align-items:center; gap:8px">' +
          stTag() + ' Approver 1' +
        '</dt><dd>' + slotLine(1) + '</dd>' +
        '<dt style="display:flex; align-items:center; gap:8px">' +
          stTag() + ' Approver 2' +
        '</dt><dd>' + slotLine(2) + '</dd>';
    }
    function openRequestDetail(ref) {
      rqRef = ref;
      var v = REQUESTS[ref] || {};
      $('#rq-ref').textContent = ref;
      $('#rq-visitor').textContent = (v.visitor || '—') + (v.org ? ' · ' + v.org : '');
      $('#rq-type').textContent = v.type || '—';
      $('#rq-mykad').textContent = v.mykad || '—';
      $('#rq-host').textContent = v.host || '—';
      $('#rq-purpose').textContent = v.purpose || '—';
      $('#rq-loc').innerHTML = (v.loc || '—') + (isSasaranTinggi(v.loc) ? ' ' + stTag() : '');
      $('#rq-when').textContent = v.when || '—';
      $('#rq-requested').textContent = v.requested || '—';
      var stBlock = $('#rq-st-approvers');
      if (stBlock) {
        var stHtml = rqStApproversHtml(v);
        stBlock.innerHTML = stHtml;
        // "contents" lets the injected dt/dd rows join the review-dl grid
        stBlock.style.display = stHtml ? 'contents' : 'none';
      }
      // status badge follows the application's state — approved history
      // rows show Approved and hide the decision buttons (bug fix: the
      // modal used to hardcode Pending approval and lose approved visits)
      var rqStatus = $('#rq-status');
      if (v.status === 'approved') {
        rqStatus.className = 'badge badge-approved';
        rqStatus.textContent = 'Approved';
        $('#rq-approve').classList.add('hidden');
        $('#rq-reject').classList.add('hidden');
      } else {
        rqStatus.className = 'badge badge-pending';
        rqStatus.textContent = 'Pending approval';
        $('#rq-approve').classList.remove('hidden');
        $('#rq-reject').classList.remove('hidden');
      }
      var chrono = $('#rq-chronology');
      if (chrono) {
        var chHtml = rqChronologyHtml(v);
        chrono.innerHTML = chHtml;
        chrono.style.display = chHtml ? '' : 'none';
      }
      rqModal.classList.remove('hidden');
      $('#request-modal-close').focus();
    }
    function closeRequestDetail() { rqModal.classList.add('hidden'); rqRef = null; }
    /* realtime Sasaran Tinggi flag: a Configuration edit (in another
       tab) re-renders the open request modal — the shield, the
       Approver 1 / 2 rows and the chronology note all follow the
       location's CURRENT flag state. */
    window.addEventListener('storage', function (e) {
      if (e.key !== LOC_STORE_KEY) return;
      stRestoreLocData();
      if (!rqModal.classList.contains('hidden') && rqRef) openRequestDetail(rqRef);
    });
    $$('[data-request-detail]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openRequestDetail(btn.closest('.visit-row').getAttribute('data-req'));
      });
    });
    $('#request-modal-close').addEventListener('click', closeRequestDetail);
    rqModal.addEventListener('click', function (e) { if (e.target === rqModal) closeRequestDetail(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !rqModal.classList.contains('hidden')) closeRequestDetail();
    });
    // detail modal's own decision buttons route to the same flows
    $('#rq-approve').addEventListener('click', function () {
      closeRequestDetail();
      var row = $('.visit-row[data-req="' + rqRef + '"] [data-approve]');
      if (row) row.click();
    });
    $('#rq-reject').addEventListener('click', function () {
      closeRequestDetail();
      var row = $('.visit-row[data-req="' + rqRef + '"] [data-reject]');
      if (row) row.click();
    });

    /* ---- approve: confirmation modal first (single and bulk) ---- */
    var cfModal = $('#confirm-modal');
    var approveTargets = []; // refs pending confirmation

    /* when the last request is handled, show the all-done state with a
       shortcut to the approval history in Visits */
    function checkApprovalsEmpty() {
      // only PENDING rows count — approved history rows stay listed
      var remaining = document.querySelectorAll('#requests-list .visit-row:not([data-approved])').length;
      var empty = $('#approvals-empty');
      if (empty) empty.classList.toggle('hidden', remaining > 0);
    }
    checkApprovalsEmpty(); // initial (mock list starts non-empty)

    /* after a decision the row moves into the "Approved — history"
       section (below the divider) instead of disappearing, so its
       details stay viewable; the queue itself only ever holds pending
       applications, newest first. */
    function moveToApprovedHistory(ref, byLine) {
      var row = $('.visit-row[data-req="' + ref + '"]');
      if (!row) return;
      var v = REQUESTS[ref] || {};
      if (v) v.status = 'approved';
      var divider = $('.approvals-divider');
      row.setAttribute('data-approved', '1');
      row.removeAttribute('data-req-check'); // safety no-op for clarity
      var check = row.querySelector('.req-check');
      if (check) check.closest('label').remove();
      var actions = row.querySelector('.row-actions');
      if (actions) actions.innerHTML = '<button type="button" class="btn btn-sm" data-request-detail>View details</button>';
      var refLine = row.querySelector('.v-ref');
      if (refLine) refLine.innerHTML = ref + ' · <span class="badge badge-approved">Approved</span>';
      // append to the history section (after the divider), newest first
      if (divider && divider.nextElementSibling) {
        divider.parentNode.insertBefore(row, divider.nextElementSibling);
      }
      if (v && v.chronology && v.chronology.length) {
        // mark the last pending chronology entry as the approval event
        var last = v.chronology[v.chronology.length - 1];
        last.label = 'Approved';
        last.ts = byLine || 'Just now';
        last.by = 'By me — QR pass emailed';
      }
    }
    function moveToRejectedHistory(ref, remark) {
      var row = $('.visit-row[data-req="' + ref + '"]');
      if (!row) return;
      var v = REQUESTS[ref] || {};
      if (v) v.status = 'rejected';
      if (v && remark) v.remark = remark;
      var divider = $('.approvals-divider');
      row.setAttribute('data-approved', '1');
      var check = row.querySelector('.req-check');
      if (check) check.closest('label').remove();
      var actions = row.querySelector('.row-actions');
      if (actions) actions.innerHTML = '<button type="button" class="btn btn-sm" data-request-detail>View details</button>';
      var refLine = row.querySelector('.v-ref');
      if (refLine) refLine.innerHTML = ref + ' · <span class="badge badge-rejected">Rejected</span>';
      if (divider && divider.nextElementSibling) {
        divider.parentNode.insertBefore(row, divider.nextElementSibling);
      }
      if (v && v.chronology && v.chronology.length) {
        var last = v.chronology[v.chronology.length - 1];
        last.label = 'Rejected';
        last.ts = 'Just now';
        last.by = 'By me' + (remark ? ' · remark: ' + remark : '');
      }
    }
    /* the modal's status badge also needs the decision buttons hidden
       for handled rows — openRequestDetail reads v.status for this */

    function confirmApprove(refs) {
      approveTargets = refs.slice();
      if (!approveTargets.length) return;
      if (approveTargets.length === 1) {
        var v = REQUESTS[approveTargets[0]] || { visitor: 'Visitor', when: '—' };
        $('#confirm-msg').innerHTML = 'Approve application <b>' + approveTargets[0] + '</b> — <b>' + v.visitor + '</b> for ' + v.when + '? The visitor will receive the QR pass by email.';
      } else {
        $('#confirm-msg').innerHTML = 'Approve <b>' + approveTargets.length + '</b> selected applications? Each visitor will receive their QR pass by email.';
      }
      cfModal.classList.remove('hidden');
      $('#confirm-ok').focus();
    }
    function closeConfirm() { cfModal.classList.add('hidden'); }
    $('#confirm-cancel').addEventListener('click', closeConfirm);
    cfModal.addEventListener('click', function (e) { if (e.target === cfModal) closeConfirm(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !cfModal.classList.contains('hidden')) closeConfirm();
    });

    $('#confirm-ok').addEventListener('click', function () {
      closeConfirm();
      // TODO(integration): POST /api/approvals/approve { refs: [...] } —
      // visitors are emailed the QR pass on approval.
      approveTargets.forEach(function (ref) {
        moveToApprovedHistory(ref);
      });
      checkApprovalsEmpty();
      if (approveTargets.length === 1) {
        var v = REQUESTS[approveTargets[0]] || { visitor: 'Visitor', when: '—' };
        $('#staff-modal-title').textContent = 'Approved';
        $('#staff-modal-msg').innerHTML = 'Application <b>' + approveTargets[0] + '</b> approved — <b>' + v.visitor + '</b> will receive the QR pass by email for ' + v.when + '.';
      } else {
        $('#staff-modal-title').textContent = 'Approved';
        $('#staff-modal-msg').innerHTML = '<b>' + approveTargets.length + '</b> applications approved — each visitor will receive their QR pass by email.';
      }
      // notify the visitor(s) — QR pass is on its way (mock: visitor's list)
      if (window.KUNCI_NOTIF) {
        approveTargets.forEach(function (ref) {
          var v = REQUESTS[ref] || { visitor: 'Visitor', when: '—' };
          window.KUNCI_NOTIF.push({
            icon: 'ok', title: 'Visit approved',
            body: ref + ' · ' + v.visitor + ' — QR pass sent by email for ' + v.when,
            ts: 'Just now'
          });
        });
      }
      approveTargets = [];
      refreshBulkBar();
      stModal.classList.remove('hidden');
      $('#staff-modal-ok').focus();
    });

    $$('[data-approve]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        confirmApprove([btn.closest('.visit-row').getAttribute('data-req')]);
      });
    });

    /* ---- multi-select: checkboxes + bulk bar ---- */
    function selectedRefs() {
      return $$('.req-check').filter(function (cb) { return cb.checked; })
        .map(function (cb) { return cb.closest('.visit-row').getAttribute('data-req'); });
    }
    function refreshBulkBar() {
      var n = selectedRefs().length;
      var bar = $('#bulk-bar');
      bar.classList.toggle('hidden', n === 0);
      bar.style.display = n === 0 ? 'none' : 'block';
      $('#bulk-count').textContent = n;
      // the header select-all checkbox mirrors the rows' combined state:
      // ticked when every row is checked, cleared otherwise
      var master = $('#select-all-check');
      if (master) master.checked = n > 0 && n === document.querySelectorAll('#requests-list .req-check').length;
    }
    $$('.req-check').forEach(function (cb) {
      cb.addEventListener('change', refreshBulkBar);
    });
    /* header select-all checkbox: ticks/clears every row at once */
    var selectAllCheck = $('#select-all-check');
    if (selectAllCheck) {
      selectAllCheck.addEventListener('change', function () {
        $$('.req-check').forEach(function (cb) { cb.checked = selectAllCheck.checked; });
        refreshBulkBar();
      });
    }
    $('#bulk-approve').addEventListener('click', function () {
      var refs = selectedRefs();
      if (!refs.length) return;
      confirmApprove(refs);
    });
    $('#bulk-reject').addEventListener('click', function () {
      var refs = selectedRefs();
      if (!refs.length) return;
      // bulk reject: one remark applied to every selected request
      bulkRejectRefs = refs;
      $('#rj-ref').textContent = refs.length + ' applications';
      $('#rj-visitor').textContent = refs.map(function (r) {
        return (REQUESTS[r] || {}).visitor || r;
      }).join(', ');
      clearInvalid($('#f-rj-remark'));
      $('#rj-remark').value = '';
      rjModal.classList.remove('hidden');
      $('#rj-remark').focus();
    });

    /* ---- reject: remark modal (remark is shown to the visitor) ---- */
    $$('[data-reject]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        rjRef = btn.closest('.visit-row').getAttribute('data-req');
        bulkRejectRefs = []; // single reject — not a bulk flow
        var v = REQUESTS[rjRef] || { visitor: '—' };
        $('#rj-ref').textContent = rjRef;
        $('#rj-visitor').textContent = v.visitor;
        clearInvalid($('#f-rj-remark'));
        $('#rj-remark').value = '';
        rjModal.classList.remove('hidden');
        $('#rj-remark').focus();
      });
    });
    function closeReject() { rjModal.classList.add('hidden'); }
    $('#reject-close').addEventListener('click', closeReject);
    rjModal.addEventListener('click', function (e) { if (e.target === rjModal) closeReject(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !rjModal.classList.contains('hidden')) closeReject();
    });

    $('#btn-reject-confirm').addEventListener('click', function () {
      var remark = $('#rj-remark').value.trim();
      clearInvalid($('#f-rj-remark'));
      if (!remark) { markInvalid($('#f-rj-remark'), $('#rj-remark')); return; }
      // TODO(integration): POST /api/approvals/reject { refs, remark } —
      // visitors are emailed the rejection + remark.
      var refs = bulkRejectRefs && bulkRejectRefs.length ? bulkRejectRefs : [rjRef];
      refs.forEach(function (ref) {
        moveToRejectedHistory(ref, remark);
      });
      checkApprovalsEmpty();
      closeReject();
      if (refs.length === 1) {
        var v = REQUESTS[refs[0]] || { visitor: 'Visitor' };
        $('#staff-modal-title').textContent = 'Rejected';
        $('#staff-modal-msg').innerHTML = 'Application <b>' + refs[0] + '</b> rejected — <b>' + v.visitor + '</b> will be notified by email with your remark.';
      } else {
        $('#staff-modal-title').textContent = 'Rejected';
        $('#staff-modal-msg').innerHTML = '<b>' + refs.length + '</b> applications rejected — each visitor will be notified by email with your remark.';
      }
      bulkRejectRefs = [];
      refreshBulkBar();
      // notify the visitor(s) — rejection + remark (mock: visitor's list)
      if (window.KUNCI_NOTIF) {
        refs.forEach(function (ref) {
          var v = REQUESTS[ref] || { visitor: 'Visitor' };
          window.KUNCI_NOTIF.push({
            icon: 'err', title: 'Visit rejected',
            body: ref + ' · ' + v.visitor + ' — remark: ' + remark,
            ts: 'Just now'
          });
        });
      }
      stModal.classList.remove('hidden');
      $('#staff-modal-ok').focus();
    });

    $('#staff-modal-ok').addEventListener('click', function () { stModal.classList.add('hidden'); });
    stModal.addEventListener('click', function (e) { if (e.target === stModal) stModal.classList.add('hidden'); });
  }

  /* ============================================================
     STAFF — visits list (staff-visits.html). Detailed rows with
     search, from/to date-range filter, clear filter, and CSV
     export honouring the current filtration.
     ============================================================ */
  if (document.body.contains($('#sv-list'))) {

    // yyyymmdd for range comparison; visits across the five statuses & dates.
    // chronology events + vehicle photo state follow the status (script.js renders).
    var SV_VISITS = [
      { ref: 'KUNCI-DEMO-010', date: '2026-12-02', disp: '02 Dec 2026', visitor: 'Nurul Aina binti Hassan', org: 'SMK Taman Universiti 2', type: 'School / University visit', host: 'me (Operations)', purpose: 'School / University visit', loc: 'Sungai Layang (Sultan Iskandar) WTP', time: '09:00 – 12:00', status: 'pending', chronology: [
        { label: 'Visit application submitted', ts: '30 Nov 2026 · 14:22', by: 'By visitor via web' },
        { label: 'Pending approval', ts: null, by: 'Waiting for me (Operations)' }
      ] },
      { ref: 'KUNCI-DEMO-011', date: '2026-12-03', disp: '03 Dec 2026', visitor: 'Tan Weng Choon', org: 'ABC Construction Sdn Bhd', type: 'Contractor', host: 'me (Operations)', purpose: 'Contractor site visit', loc: 'Semangar WTP', time: '14:00 – 17:00', status: 'pending', chronology: [
        { label: 'Visit application submitted', ts: '01 Dec 2026 · 09:10', by: 'By visitor via web' },
        { label: 'Pending approval', ts: null, by: 'Waiting for me (Operations)' }
      ] },
      { ref: 'KUNCI-DEMO-012', date: '2026-12-04', disp: '04 Dec 2026', visitor: 'Siti Rahmah binti Omar', org: 'Jabatan Kerja Raya', type: 'Government', host: 'me (Operations)', purpose: 'Agency / department visit', loc: 'HQ Johor Bahru', time: '10:00 – 11:00', status: 'pending', chronology: [
        { label: 'Visit application submitted', ts: '02 Dec 2026 · 11:36', by: 'By visitor via web' },
        { label: 'Pending approval', ts: null, by: 'Waiting for me (Operations)' }
      ] },
      { ref: 'KUNCI-DEMO-013', date: '2026-12-01', disp: '01 Dec 2026', visitor: 'Faizal bin Karim', org: 'Ranhill Utilities', type: 'SAJ / Group', host: 'me (Operations)', purpose: 'Meeting', loc: 'HQ Johor Bahru', time: '09:00 – 10:30', status: 'approved', chronology: [
        { label: 'Visit application submitted', ts: '28 Nov 2026 · 10:14', by: 'By visitor via web' },
        { label: 'Visit approved', ts: '29 Nov 2026 · 08:52', by: 'By me (Operations)' }
      ] },
      { ref: 'KUNCI-DEMO-014', date: '2026-12-01', disp: '01 Dec 2026', visitor: 'Mei Ling Sample', org: 'Kulai Depot', type: 'SAJ / Group', host: 'Sample Staff B (Engineering)', purpose: 'Site visit', loc: 'Kulai Depot', time: '11:00 – 12:00', status: 'approved', chronology: [
        { label: 'Visit application submitted', ts: '27 Nov 2026 · 16:40', by: 'By visitor via web' },
        { label: 'Visit approved', ts: '28 Nov 2026 · 09:15', by: 'By Sample Staff B (Engineering)' }
      ] },
      { ref: 'KUNCI-DEMO-001', date: '2026-12-01', disp: '01 Dec 2026', visitor: 'Sample Visitor', org: 'SMK Taman Universiti 2', type: 'School / University visit', host: 'Sample Approver (Operations)', purpose: 'Meeting', loc: 'Sungai Layang (Sultan Iskandar) WTP', time: '09:00 – 12:00', status: 'checkedin', checkedIn: '09:04', vehiclePhoto: true, chronology: [
        { label: 'Visit application submitted', ts: '28 Nov 2026 · 10:22', by: 'By visitor via web' },
        { label: 'Visit approved', ts: '29 Nov 2026 · 08:30', by: 'By Sample Approver (Operations)' },
        { label: 'QR pass scanned at guard post', ts: '01 Dec 2026 · 09:04', by: 'By Sample Guard' },
        { label: 'Checked in', ts: '01 Dec 2026 · 09:04', by: 'Vehicle photo recorded' }
      ] },
      { ref: 'KUNCI-DEMO-008', date: '2026-11-30', disp: '30 Nov 2026', visitor: 'Chong Mei Sample', org: 'Batu Pahat Depot', type: 'Contractor', host: 'Sample Staff C (Finance)', purpose: 'Document drop-off', loc: 'Batu Pahat Depot', time: '10:00 – 11:00', status: 'checkedin', checkedIn: '10:22', chronology: [
        { label: 'Visit application submitted', ts: '27 Nov 2026 · 13:05', by: 'By visitor via web' },
        { label: 'Visit approved', ts: '28 Nov 2026 · 09:44', by: 'By Sample Staff C (Finance)' },
        { label: 'QR pass scanned at guard post', ts: '30 Nov 2026 · 10:22', by: 'By Sample Guard' },
        { label: 'Checked in', ts: '30 Nov 2026 · 10:22', by: 'Vehicle photo pending — add it in the details' }
      ] },
      { ref: 'KUNCI-DEMO-004', date: '2026-11-17', disp: '17 Nov 2026', visitor: 'Ravi a/l Sample', org: 'XYZ Works Sdn Bhd', type: 'Contractor', host: 'Sample Approver (Engineering)', purpose: 'Construction', loc: 'Linggiu WTP', time: '08:00 – 17:00', status: 'completed', checkedIn: '08:12', checkedOut: '16:48', vehiclePhoto: true, chronology: [
        { label: 'Visit application submitted', ts: '16 Nov 2026 · 15:20', by: 'By visitor via web' },
        { label: 'Visit approved', ts: '16 Nov 2026 · 17:02', by: 'By Sample Approver (Engineering)' },
        { label: 'QR pass scanned at guard post', ts: '17 Nov 2026 · 08:12', by: 'By Sample Guard' },
        { label: 'Checked in', ts: '17 Nov 2026 · 08:12', by: 'Vehicle photo recorded' },
        { label: 'Checked out', ts: '17 Nov 2026 · 16:48', by: 'By Sample Guard · pass returned' }
      ] },
      { ref: 'KUNCI-DEMO-003', date: '2026-11-16', disp: '16 Nov 2026', visitor: 'Aisyah binti Sample', org: 'HQ Johor Bahru', type: 'Government', host: 'Sample Staff D (HR)', purpose: 'Document drop-off', loc: 'HQ Johor Bahru', time: '10:00 – 11:00', status: 'completed', checkedIn: '10:05', checkedOut: '10:52', vehiclePhoto: true, chronology: [
        { label: 'Visit application submitted', ts: '15 Nov 2026 · 09:40', by: 'By visitor via web' },
        { label: 'Visit approved', ts: '15 Nov 2026 · 11:15', by: 'By Sample Staff D (HR) (delegated)' },
        { label: 'QR pass scanned at guard post', ts: '16 Nov 2026 · 10:05', by: 'By Sample Guard' },
        { label: 'Checked in', ts: '16 Nov 2026 · 10:05', by: 'Vehicle photo recorded' },
        { label: 'Checked out', ts: '16 Nov 2026 · 10:52', by: 'By Sample Guard · pass returned' }
      ] },
      { ref: 'KUNCI-DEMO-002', date: '2026-11-15', disp: '15 Nov 2026', visitor: 'Lim Wei Sample', org: 'Kulai Depot', type: 'SAJ / Group', host: 'Sample Approver (HSE)', purpose: 'Meeting', loc: 'Kulai Depot', time: '09:30 – 11:30', status: 'completed', checkedIn: '09:28', checkedOut: '11:40', vehiclePhoto: true, chronology: [
        { label: 'Visit application submitted', ts: '12 Nov 2026 · 14:18', by: 'By visitor via web' },
        { label: 'Visit approved', ts: '13 Nov 2026 · 08:40', by: 'By Sample Approver (HSE)' },
        { label: 'QR pass scanned at guard post', ts: '15 Nov 2026 · 09:28', by: 'By Sample Guard' },
        { label: 'Checked in', ts: '15 Nov 2026 · 09:28', by: 'Vehicle photo recorded' },
        { label: 'Checked out', ts: '15 Nov 2026 · 11:40', by: 'By Sample Guard · pass returned' }
      ] },
      { ref: 'KUNCI-DEMO-009', date: '2026-11-10', disp: '10 Nov 2026', visitor: 'Gopal a/l Sample', org: 'Account & Finance Agency - Yong Peng Office', type: 'Government', host: 'me (Operations)', purpose: 'Site visit', loc: 'Account & Finance Agency - Yong Peng Office', time: '11:00 – 13:00', status: 'rejected', remark: 'Visit window clashes with scheduled maintenance', chronology: [
        { label: 'Visit application submitted', ts: '08 Nov 2026 · 09:22', by: 'By visitor via web' },
        { label: 'Visit rejected', ts: '09 Nov 2026 · 10:05', by: 'By me (Operations)' }
      ] },
      { ref: 'KUNCI-DEMO-005', date: '2026-11-08', disp: '08 Nov 2026', visitor: 'Wan Ahmad Sample', org: 'Customer Services Agency - Johor Bahru Office', type: 'Government', host: 'me (Operations)', purpose: 'Meeting', loc: 'Customer Services Agency - Johor Bahru Office', time: '15:00 – 16:00', status: 'rejected', remark: 'Incomplete supporting documents', chronology: [
        { label: 'Visit application submitted', ts: '06 Nov 2026 · 11:48', by: 'By visitor via web' },
        { label: 'Visit rejected', ts: '07 Nov 2026 · 09:30', by: 'By me (Operations)' }
      ] }
    ];
    var SV_BADGE = {
      pending:   ['badge-pending', 'Pending approval'],
      approved:  ['badge-approved', 'Approved'],
      checkedin: ['badge-checkedin', 'Checked in'],
      completed: ['badge-completed', 'Checked out'],
      rejected:  ['badge-rejected', 'Rejected']
    };

    var svList = $('#sv-list');
    var svFilter = { q: '', from: '', to: '', statuses: [] }; // statuses: [] = all
    var svVisible = SV_VISITS.slice(); // rows matching the current filtration

    var PHOTO_SVG = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="4"/><path d="M4.5 21v-1a7.5 7.5 0 0 1 15 0v1"/></svg>';

    function svRow(v) {
      var b = SV_BADGE[v.status] || SV_BADGE.pending;
      return '<div class="visit-row" data-visit="' + v.ref + '" data-date="' + v.date + '">' +
        '<button type="button" class="history-photo" data-photo="visitor" aria-label="View visitor photo (from application)">' + PHOTO_SVG + '</button>' +
        '<div class="flex-1 min-w-[200px]">' +
          '<div class="v-ref">' + v.ref + '</div>' +
          '<div class="v-site">' + v.visitor + ' · ' + v.org + '</div>' +
          '<div class="v-meta">' + v.disp + ' · ' + v.time + '</div>' +
        '</div>' +
        '<span class="badge ' + b[0] + '">' + b[1] + '</span>' +
        '<button type="button" class="btn btn-sm" data-sv-detail>View details</button>' +
      '</div>';
    }

    function svApplyFilter() {
      var q = svFilter.q.toLowerCase();
      svVisible = SV_VISITS.filter(function (v) {
        if (q && (v.visitor + ' ' + v.org + ' ' + v.ref + ' ' + v.purpose + ' ' + v.loc).toLowerCase().indexOf(q) < 0) return false;
        if (svFilter.from && v.date < svFilter.from) return false;
        if (svFilter.to && v.date > svFilter.to) return false;
        if (svFilter.statuses.length && svFilter.statuses.indexOf(v.status) < 0) return false;
        return true;
      });
      svList.innerHTML = svVisible.map(svRow).join('') ||
        '<div class="notice info" role="status" style="padding:14px"><div>No visits match the current filter.</div></div>';
      var filtered = !!(svFilter.q || svFilter.from || svFilter.to || svFilter.statuses.length);
      $('#vf-count').textContent = 'Showing ' + svVisible.length + ' of ' + SV_VISITS.length + ' visits' +
        (filtered ? ' (filtered)' : '');
    }

    /* ---- visit detail modal (rows are re-rendered, so delegate) ---- */
    var svdModal = $('#sv-detail-modal');
    var svdVehicleRef = null;
    document.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-sv-detail]') : null;
      if (!btn) return;
      var ref = btn.closest('.visit-row').getAttribute('data-visit');
      var v = SV_VISITS.filter(function (x) { return x.ref === ref; })[0];
      if (!v) return;
      var b = SV_BADGE[v.status] || SV_BADGE.pending;
      $('#svd-ref').textContent = v.ref;
      var badge = $('#svd-status');
      badge.className = 'badge ' + b[0];
      badge.textContent = b[1];
      $('#svd-visitor').textContent = v.visitor + ' · ' + v.org;
      $('#svd-type').textContent = v.type;
      $('#svd-host').textContent = v.host;
      $('#svd-purpose').textContent = v.purpose;
      $('#svd-loc').innerHTML = v.loc + (isSasaranTinggi(v.loc) ? ' ' + stTag() : '');
      $('#svd-when').textContent = v.disp + ' · ' + v.time;
      $('#svd-in').textContent = v.checkedIn || '—';
      $('#svd-out').textContent = v.checkedOut || '—';
      $('#svd-remark').textContent = v.remark || '—';

      /* vehicle photo block: visits checked in / out can carry one; if the
         guard post missed it, the host can add it here */
      var hasVehicle = !!v.vehiclePhoto;
      var canAddVehicle = v.status === 'checkedin' || v.status === 'completed';
      svdVehicleRef = v.ref;
      $('#svd-vehicle-empty').classList.toggle('hidden', hasVehicle);
      $('#svd-vehicle-photo').classList.toggle('hidden', !hasVehicle);
      var addBtn = $('#svd-vehicle-add');
      if (addBtn) addBtn.disabled = !canAddVehicle;
      var emptyNote = $('#svd-vehicle-empty .notice');
      if (emptyNote) {
        emptyNote.querySelector('div').innerHTML = canAddVehicle
          ? 'No vehicle photo on record yet — capture it here if the guard post missed it.'
          : 'The vehicle photo is captured by the guard post at check-in — it can be added here once the visitor has checked in.';
      }

      /* chronology timeline (same .chrono style as the other pages) */
      var chrono = $('#svd-chrono');
      if (chrono) {
        var events = v.chronology || [];
        var items = events.map(function (ev, i) {
          var last = i === events.length - 1;
          return '<li class="' + (last ? 'done' : '') + '">' +
            '<div class="c-t">' + ev.label + '</div>' +
            '<div class="c-d">' + (ev.ts || 'Pending') + '</div>' +
            '<div class="c-m">' + (ev.by || '') + '</div>' +
          '</li>';
        }).join('');
        chrono.innerHTML = events.length
          ? '<div class="chrono-section"><div class="chrono-h">Chronology</div><ol class="chrono">' + items + '</ol></div>'
          : '';
      }
      svdModal.classList.remove('hidden');
      $('#sv-detail-close').focus();
    });

    /* add-vehicle-photo: mock capture flips the visit's state; available
       only after check-in (checkedin / completed statuses) */
    document.addEventListener('click', function (e) {
      var addBtn = e.target.closest ? e.target.closest('#svd-vehicle-add') : null;
      if (!addBtn || addBtn.disabled) return;
      var v = SV_VISITS.filter(function (x) { return x.ref === svdVehicleRef; })[0];
      if (!v) return;
      // TODO(integration): camera capture / file upload + POST /api/visits/{ref}/vehicle-photo.
      v.vehiclePhoto = true;
      $('#svd-vehicle-empty').classList.add('hidden');
      $('#svd-vehicle-photo').classList.remove('hidden');
      toast('Vehicle photo added for ' + v.ref + ' (mock)', 'ok');
    });
    $('#sv-detail-close').addEventListener('click', function () { svdModal.classList.add('hidden'); });
    svdModal.addEventListener('click', function (e) { if (e.target === svdModal) svdModal.classList.add('hidden'); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !svdModal.classList.contains('hidden')) svdModal.classList.add('hidden');
    });

    /* status chips: multi-select toggle (no selection = all statuses) */
    $$('#vf-status-bar [data-status]').forEach(function (chip) {
      chip.addEventListener('click', function () {
        var s = chip.getAttribute('data-status');
        var i = svFilter.statuses.indexOf(s);
        if (i >= 0) { svFilter.statuses.splice(i, 1); chip.classList.remove('active'); }
        else { svFilter.statuses.push(s); chip.classList.add('active'); }
        svApplyFilter();
      });
    });

    $('#vf-search').addEventListener('input', function () { svFilter.q = this.value.trim(); svApplyFilter(); });
    $('#vf-from').addEventListener('change', function () { svFilter.from = this.value; svApplyFilter(); });
    $('#vf-to').addEventListener('change', function () { svFilter.to = this.value; svApplyFilter(); });
    $('#vf-clear').addEventListener('click', function () {
      svFilter = { q: '', from: '', to: '', statuses: [] };
      $('#vf-search').value = ''; $('#vf-from').value = ''; $('#vf-to').value = '';
      $$('#vf-status-bar [data-status]').forEach(function (chip) { chip.classList.remove('active'); });
      svApplyFilter();
      toast('Filters cleared', 'info');
    });

    /* ---- CSV export: the currently filtered rows only ---- */
    $('#btn-export-csv').addEventListener('click', function () {
      var HEAD = ['Ref No', 'Date', 'Visitor', 'Organisation / Name of type', 'Type of visitor', 'Person to visit', 'Purpose', 'Location', 'Time', 'Status', 'Checked in', 'Checked out', 'Remark'];
      function cell(v) {
        v = String(v == null ? '' : v);
        return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
      }
      var lines = [HEAD.join(',')];
      svVisible.forEach(function (v) {
        lines.push([
          v.ref, v.disp, v.visitor, v.org, v.type, v.host, v.purpose, v.loc, v.time,
          (SV_BADGE[v.status] || SV_BADGE.pending)[1],
          v.checkedIn || '', v.checkedOut || '', v.remark || ''
        ].map(cell).join(','));
      });
      // BOM so Excel opens the UTF-8 file with correct encoding
      var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'kunci-visits-' + new Date().toISOString().slice(0, 10) + '.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      toast('Exported ' + svVisible.length + ' visit(s) to CSV', 'ok');
    });

    /* ---- photo viewer (click thumb to expand) ---- */
    var svPhModal = $('#photo-modal');
    document.addEventListener('click', function (e) {
      var thumb = e.target.closest ? e.target.closest('[data-photo]') : null;
      if (!thumb) return;
      var row = thumb.closest('.visit-row');
      var v = SV_VISITS.filter(function (x) { return x.ref === (row && row.getAttribute('data-visit')); })[0] || {};
      $('#photo-modal-title').textContent = 'Visitor photo';
      $('#photo-modal-sub').textContent = (v.visitor || '—') + ' · from the application';
      $('#photo-view-body').innerHTML = '<svg viewBox="0 0 24 24" width="110" height="110" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="4"/><path d="M4.5 21v-1a7.5 7.5 0 0 1 15 0v1"/></svg>';
      svPhModal.classList.remove('hidden');
      $('#photo-modal-close').focus();
    });
    $('#photo-modal-close').addEventListener('click', function () { svPhModal.classList.add('hidden'); });
    svPhModal.addEventListener('click', function (e) { if (e.target === svPhModal) svPhModal.classList.add('hidden'); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !svPhModal.classList.contains('hidden')) svPhModal.classList.add('hidden');
    });

    svApplyFilter(); // initial render
  }
})();
