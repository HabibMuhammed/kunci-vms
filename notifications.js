/* ============================================================
   KUNCI · notification center — server-backed (working prototype).
   A bell button is injected at body level with an unread-count
   badge; the dropdown lists the signed-in user's notifications from
   db/vms.json via /api/notifications (submission + status events
   push there from server.py). Mark-read and clear-read persist to
   the database. The list re-polls while the panel is open.
   ============================================================ */
(function () {
  'use strict';

  var MAX_BADGE = 9;
  var API = window.KUNCI_API;
  var items = [];
  var els = {};
  var panelOpen = false;
  var pollTimer = null;

  function unreadCount() {
    return items.filter(function (n) { return !n.read; }).length;
  }

  function refresh() {
    if (!API) return Promise.resolve();
    return API.get('/api/notifications').then(function (d) {
      items = d.notifications || [];
      renderBadge();
      if (panelOpen) renderList();
    }).catch(function () {});
  }

  function tsLabel(n) {
    if (!n.ts) return '';
    var p = n.ts.split('T');
    return p[0].split('-').reverse().join('/') + ' ' + (p[1] || '').slice(0, 5);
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

  function bellButtonHtml() {
    return '<button type="button" class="notif-bell" id="notif-bell" aria-label="Notifications" aria-haspopup="true" aria-expanded="false">' +
      svg('bell', 19) + '<span class="notif-count" hidden></span>' +
    '</button>';
  }

  function renderBadge() {
    if (!els.badge) return;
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
      return '<li class="notif-item' + (n.read ? ' read' : '') + '" data-i="' + n.id + '">' +
        '<span class="notif-ic ' + n.icon + '">' + svg(n.icon, 16) + '</span>' +
        '<span class="notif-body"><span class="notif-title">' + n.title + '</span>' +
        '<span class="notif-text">' + n.body + '</span>' +
        '<span class="notif-ts">' + tsLabel(n) + '</span></span>' +
        (n.read ? '' : '<span class="notif-dot" aria-hidden="true"></span>') +
      '</li>';
    }).join('');
    renderBadge();
  }

  function setOpen(open) {
    panelOpen = open;
    els.panel.hidden = !open;
    els.bell.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) {
      refresh();
      /* live updates while the panel is open */
      clearInterval(pollTimer);
      pollTimer = setInterval(refresh, 4000);
    } else {
      clearInterval(pollTimer);
    }
  }

  var lastToggle = 0;
  function toggle() {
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

  function onRootClick(e) {
    var item = e.target.closest('.notif-item');
    if (item) {
      var id = item.getAttribute('data-i');
      var n = items.filter(function (x) { return x.id === id; })[0];
      if (n && !n.read) {
        API.post('/api/notifications/' + id + '/read').then(refresh);
      }
      return;
    }
    if (e.target.closest('#notif-clear')) {
      API.post('/api/notifications/clear').then(refresh);
      return;
    }
    if (e.target.closest('#notif-bell')) toggle();
  }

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
    refresh();
    /* light background poll so the badge tracks new events */
    setInterval(refresh, 15000);
  }

  function init() {
    mount();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
