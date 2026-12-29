/* ============================================================
   KUNCI · notification center — shared across every shell.
   A bell button is injected into the topbar (mobile) and beside
   the theme toggle (desktop) with an unread-count badge; the
   dropdown panel lists notifications with mark-read / clear-all.
   Store: localStorage per audience (visitor / staff / guard),
   seeded with demo items on first use. Flow events (visit
   submitted / approved / rejected / checked in) push through
   KUNCI_NOTIF.push() from script.js — TODO(integration): these
   arrive from the backend per signed-in user instead.
   ============================================================ */
(function () {
  'use strict';

  var STORE_KEY = 'kunci-notifications-v1';
  /* unread badge caps at 9+ */
  var MAX_BADGE = 9;

  /* ---------------- store ----------------
     Items: { id, audience, icon, title, body, ts (label), read }.
     "me" placeholders are used where a real signed-in user name
     would go (mockup has no identity beyond the demo). */
  var SEEDS = {
    visitor: [
      { icon: 'ok',  title: 'Visit approved', body: 'KUNCI-DEMO-001 · QR pass sent by email — Sungai Layang (Sultan Iskandar) WTP, 17 Nov 2026 · 09:00 – 12:00', ts: '02 Dec · 09:15', read: false },
      { icon: 'in',  title: 'Reminder — visit today', body: 'KUNCI-DEMO-001 · Sungai Layang (Sultan Iskandar) WTP · arrive within the visit window', ts: 'Today · 07:30', read: false },
      { icon: 'info', title: 'Pass expires in 3 days', body: 'KUNCI-DEMO-002 · submit a new application to extend your visit', ts: '28 Nov · 16:48', read: true }
    ],
    staff: [
      { icon: 'new', title: 'New visit awaiting your approval', body: 'KUNCI-DEMO-010 · Nurul Aina binti Hassan · Sungai Layang (Sultan Iskandar) WTP, 02 Dec', ts: '30 Nov · 14:22', read: false },
      { icon: 'new', title: 'New visit awaiting your approval', body: 'KUNCI-DEMO-011 · Tan Weng Choon · Semangar WTP, 03 Dec', ts: '01 Dec · 09:10', read: false },
      { icon: 'info', title: 'Delegation ended', body: 'Approver duties for Finance returned to Sample Staff C', ts: '27 Nov · 17:00', read: true }
    ],
    guard: [
      { icon: 'in',  title: 'Visitor pre-registered today', body: 'KUNCI-DEMO-001 · Sample Visitor · Sungai Layang (Sultan Iskandar) WTP · window 09:00 – 12:00', ts: 'Today · 08:45', read: false },
      { icon: 'out', title: 'Visit overdue check-out', body: 'KUNCI-DEMO-003 · still checked in past the visit window', ts: 'Yesterday · 17:05', read: true }
    ]
  };

  function load() {
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return null;
  }
  function persist(list) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(list)); } catch (e) {}
  }

  /* audience decides which demo seed set this browser session reads —
     in production the backend would key on the signed-in account. */
  var audience = (function () {
    try {
      var r = sessionStorage.getItem('kunci-role');
      if (r === 'guard') return 'guard';
      if (r === 'staff') return 'staff';
      if (r === 'visitor') return 'visitor';
    } catch (e) {}
    return 'visitor';
  })();

  var items = load();
  if (!items) { items = (SEEDS[audience] || SEEDS.visitor).slice(); persist(items); }

  /* ---------------- API ---------------- */
  function unreadCount() {
    return items.filter(function (n) { return !n.read; }).length;
  }

  /* push a live notification (script.js flow events call this);
     audience-scoped so the other demo role's list stays clean */
  function push(n) {
    n.id = 'n' + Date.now() + Math.floor(Math.random() * 100);
    n.audience = audience;
    n.read = false;
    items.unshift(n);
    persist(items);
    if (els.badge) renderBadge();
    if (els.list) renderList();
  }

  /* ---------------- markup ---------------- */
  var ICONS = {
    bell:  '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
    ok:    '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><path d="m9 11 3 3L22 4"/>',
    err:   '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6M9 9l6 6"/>',
    new:   '<path d="M16 3l5 5-1.4 1.4-3.6-3.6L16 3Z"/><path d="m15 4 5 5-9.5 9.5H5.5V15L15 4Z"/><path d="M9 21h11"/>',
    in:    '<path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4"/><path d="m10 17 5-5-5-5"/><path d="M15 12H3"/>',
    out:   '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    info:  '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>'
  };
  function svg(name, size) {
    size = size || 18;
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[name] + '</svg>';
  }

  var els = {};
  var panelOpen = false;

  function bellButtonHtml() {
    return '<button type="button" class="notif-bell" id="notif-bell" aria-label="Notifications" aria-haspopup="true" aria-expanded="false">' +
      svg('bell', 19) + '<span class="notif-count" hidden></span>' +
    '</button>';
  }

  function renderBadge() {
    var n = unreadCount();
    els.badge.hidden = n === 0;
    els.badge.textContent = n > MAX_BADGE ? MAX_BADGE + '+' : n;
    els.bell.classList.toggle('has-unread', n > 0);
    els.bell.setAttribute('aria-label', n ? n + ' unread notification' + (n > 1 ? 's' : '') : 'Notifications');
  }

  function renderList() {
    var list = items;
    els.empty.hidden = list.length > 0;
    els.list.innerHTML = list.map(function (n, i) {
      return '<li class="notif-item' + (n.read ? ' read' : '') + '" data-i="' + i + '">' +
        '<span class="notif-ic ' + n.icon + '">' + svg(n.icon, 16) + '</span>' +
        '<span class="notif-body"><span class="notif-title">' + n.title + '</span>' +
        '<span class="notif-text">' + n.body + '</span>' +
        '<span class="notif-ts">' + n.ts + '</span></span>' +
        (n.read ? '' : '<span class="notif-dot" aria-hidden="true"></span>') +
      '</li>';
    }).join('');
    renderBadge();
  }

  function setOpen(open) {
    panelOpen = open;
    els.panel.hidden = !open;
    els.bell.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) renderList();
  }

  var lastToggle = 0;
  function toggle() {
    /* guard against double-dispatched clicks (some assistive tech and
       automation fire mousedown/up twice): a second toggle within
       250ms of the first is ignored */
    var now = Date.now();
    if (now - lastToggle < 250) return;
    lastToggle = now;
    setOpen(!panelOpen);
  }

  function closeOnOutside(e) {
    if (!panelOpen) return;
    if (els.root.contains(e.target)) return;
    setOpen(false);
  }
  function closeOnEsc(e) {
    if (e.key === 'Escape' && panelOpen) setOpen(false);
  }

  /* click handlers: open/close, mark item read, clear all */
  function onRootClick(e) {
    var item = e.target.closest('.notif-item');
    if (item) {
      var idx = parseInt(item.getAttribute('data-i'), 10);
      if (items[idx] && !items[idx].read) {
        items[idx].read = true;
        persist(items);
        renderList();
      }
      return;
    }
    if (e.target.closest('#notif-clear')) {
      items = items.filter(function (n) { return !n.read; });
      persist(items);
      renderList();
      return;
    }
    if (e.target.closest('#notif-bell')) toggle();
  }

  /* ---------------- mount ----------------
     Mounted at <body> level (not inside the topbar — the topbar is
     display:none on ≥1024px, which would hide the bell on desktop).
     .notif-root is position:fixed so the body mount renders identically
     at every viewport width. */
  function mount() {
    if (document.querySelector('.notif-root')) return;
    var root = document.createElement('div');
    root.className = 'notif-root';
    root.innerHTML =
      bellButtonHtml() +
      '<div class="notif-panel" id="notif-panel" role="dialog" aria-label="Notifications" hidden>' +
        '<div class="notif-head"><span>Notifications</span>' +
          '<button type="button" class="notif-clear" id="notif-clear">Clear read</button>' +
        '</div>' +
        '<ul class="notif-list" id="notif-list"></ul>' +
        '<div class="notif-empty" id="notif-empty" hidden>No notifications</div>' +
      '</div>';
    if (document.body.firstChild) document.body.insertBefore(root, document.body.firstChild);
    else document.body.appendChild(root);

    els.root = root;
    els.bell = root.querySelector('#notif-bell');
    els.badge = root.querySelector('.notif-count');
    els.panel = root.querySelector('#notif-panel');
    els.list = root.querySelector('#notif-list');
    els.empty = root.querySelector('#notif-empty');

    document.addEventListener('click', closeOnOutside);
    document.addEventListener('keydown', closeOnEsc);
    root.addEventListener('click', onRootClick);
    renderList();
  }

  /* ---------------- injection ----------------
     One fixed bell for every shell/viewport (see mount above). */
  function init() {
    mount();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.KUNCI_NOTIF = { push: push, unreadCount: unreadCount };
})();
