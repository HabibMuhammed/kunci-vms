/* ============================================================
   KUNCI · visitor app shell — sidebar + topbar markup builder
   Shared by all visitor app pages so nav order/state stays
   identical across pages. Nav order (locked): Dashboard ·
   New Visit · My Visit · My Account · Helpdesk.
   Logo → Dashboard (homepage). Helpdesk page is role-agnostic —
   other roles (guard/staff) will link to helpdesk.html too.
   ============================================================ */
(function () {
  'use strict';

  var NAV = [
    { id: 'dashboard', label: 'Dashboard', href: 'visitor-dashboard.html', icon: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>' },
    { id: 'new-visit', label: 'New Visit', href: 'visitor-new-visit.html', icon: '<path d="M12 5v14M5 12h14"/>' },
    { id: 'my-visit',  label: 'My Visit',  href: 'visitor-my-visit.html', icon: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18M8 15h3"/>' },
    { id: 'account',   label: 'My Account', href: 'visitor-my-account.html', icon: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>' },
    { id: 'helpdesk',  label: 'Helpdesk', href: 'helpdesk.html', icon: '<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2-3 4"/><path d="M12 17h.01"/>' }
  ];

  function svg(path, size) {
    size = size || 18;
    return '<svg width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + path + '</svg>';
  }

  function build(activeId) {
    var links = NAV.map(function (n) {
      return '<a class="s-link' + (n.id === activeId ? ' active' : '') + '" href="' + n.href + '"' +
        ' aria-current="' + (n.id === activeId ? 'page' : 'false') + '">' + svg(n.icon) + '<span>' + n.label + '</span></a>';
    }).join('');

    var sidebar =
      '<aside class="sidebar" id="sidebar" aria-label="Visitor navigation">' +
        '<a class="s-brand" href="visitor-dashboard.html" aria-label="KUNCI home — Dashboard">' +
          '<img class="nav-logo" src="assets/kunci-logo-reversed.svg" width="106" height="34" alt="KUNCI">' +
        '</a>' +
        '<nav class="flex flex-col gap-1">' + links + '</nav>' +
        '<div class="s-footer">' +
          '<div class="s-helpcard">' +
            '<div class="h-t">Need help?</div>' +
            '<div class="h-s">Contact the KUNCI helpdesk for account or visit issues.</div>' +
            '<a class="btn btn-primary btn-sm" href="helpdesk.html">' + svg('<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2-3 4"/><path d="M12 17h.01"/>', 15) + 'Helpdesk</a>' +
          '</div>' +
          '<div class="s-version">© 2026 Ranhill SAJ · v2.0</div>' +
        '</div>' +
        '<button type="button" class="s-signout" data-signout>' +
          svg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>') + '<span>Sign out</span>' +
        '</button>' +
      '</aside>' +
      '<div class="scrim" id="scrim"></div>';

    var topbar =
      '<header class="topbar">' +
        '<div class="flex items-center gap-3">' +
          '<button type="button" class="burger" id="burger" aria-label="Open navigation" aria-expanded="false" aria-controls="sidebar">' +
            '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>' +
          '</button>' +
          '<a href="visitor-dashboard.html" aria-label="KUNCI home — Dashboard"><img class="nav-logo" src="assets/kunci-logo-reversed.svg" width="96" height="31" alt="KUNCI"></a>' +
        '</div>' +
        '<button type="button" class="btn btn-sm topbar-signout" data-signout>Sign out</button>' +
      '</header>';

    var mount = document.getElementById('shell');
    if (mount) {
      mount.insertAdjacentHTML('afterbegin', sidebar + topbar);
      wireDrawer();
      wireSmoothNav(document.getElementById('sidebar'));
    }
    return mount;
  }

  var GUARD_NAV = [
    { id: 'guard-checkin', label: 'Check-in', href: 'guard-checkin.html', icon: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M8 12h8"/>' },
    { id: 'guard-visits',  label: 'Visits', href: 'guard-visits.html', icon: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18"/><path d="m9 15 2 2 4-4"/>' },
    { id: 'guard-history', label: 'Visit History', href: 'guard-visit-history.html', icon: '<path d="M12 8v4l3 2"/><circle cx="12" cy="12" r="10"/><path d="M12 6V3"/><path d="M6 12H3"/><path d="M18 12h3"/>' }
  ];

  var STAFF_NAV = [
    { id: 'staff-dashboard',   label: 'Dashboard', href: 'staff-dashboard.html', icon: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>' },
    { id: 'staff-approvals',   label: 'Approvals', href: 'staff-approvals.html', icon: '<path d="M16 3l5 5-1.4 1.4-3.6-3.6L16 3Z"/><path d="m15 4 5 5-9.5 9.5H5.5V15L15 4Z"/><path d="M9 21h11"/><path d="M3.5 12.5 7 16"/><path d="M5 10.5 8.5 14"/>' },
    { id: 'staff-visits',      label: 'Visits', href: 'staff-visits.html', icon: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18"/><path d="m9 15 2 2 4-4"/>' },
    { id: 'staff-my-visit',    label: 'My Visit', href: 'staff-my-visit.html', icon: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18M8 15h3"/>' },
    { id: 'staff-new-visit',   label: 'New Visit', href: 'staff-new-visit.html', icon: '<path d="M12 5v14M5 12h14"/>' },
    { id: 'staff-my-account',  label: 'My Account', href: 'staff-my-account.html', icon: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>' }
  ];

  /* Guard shell — same layout as the visitor shell, different nav.
     Helpdesk is shared across roles (helpdesk.html). */
  function buildGuard(activeId) {
    var links = GUARD_NAV.map(function (n) {
      return '<a class="s-link' + (n.id === activeId ? ' active' : '') + '" href="' + n.href + '"' +
        ' aria-current="' + (n.id === activeId ? 'page' : 'false') + '">' + svg(n.icon) + '<span>' + n.label + '</span></a>';
    }).join('');

    var sidebar =
      '<aside class="sidebar" id="sidebar" aria-label="Guard navigation">' +
        '<a class="s-brand" href="guard-checkin.html" aria-label="KUNCI guard home — Check-in">' +
          '<img class="nav-logo" src="assets/kunci-logo-reversed.svg" width="106" height="34" alt="KUNCI">' +
        '</a>' +
        '<nav class="flex flex-col gap-1">' + links + '</nav>' +
        '<div class="s-footer">' +
          '<div class="s-helpcard">' +
            '<div class="h-t">Need help?</div>' +
            '<div class="h-s">Contact the KUNCI helpdesk for guard post issues.</div>' +
            '<a class="btn btn-primary btn-sm" href="helpdesk.html">' + svg('<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2-3 4"/><path d="M12 17h.01"/>', 15) + 'Helpdesk</a>' +
          '</div>' +
          '<div class="s-version">© 2026 Ranhill SAJ · v2.0</div>' +
        '</div>' +
        '<button type="button" class="s-signout" data-signout>' +
          svg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>') + '<span>Sign out</span>' +
        '</button>' +
      '</aside>' +
      '<div class="scrim" id="scrim"></div>';

    var topbar =
      '<header class="topbar">' +
        '<div class="flex items-center gap-3">' +
          '<button type="button" class="burger" id="burger" aria-label="Open navigation" aria-expanded="false" aria-controls="sidebar">' +
            '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>' +
          '</button>' +
          '<a href="guard-checkin.html" aria-label="KUNCI guard home — Check-in"><img class="nav-logo" src="assets/kunci-logo-reversed.svg" width="96" height="31" alt="KUNCI"></a>' +
        '</div>' +
        '<button type="button" class="btn btn-sm topbar-signout" data-signout>Sign out</button>' +
      '</header>';

    var mount = document.getElementById('shell');
    if (mount) {
      mount.insertAdjacentHTML('afterbegin', sidebar + topbar);
      wireDrawer();
      wireSmoothNav(document.getElementById('sidebar'));
    }
    return mount;
  }

  /* Staff shell — approver + visitor-in-one layout. Helpdesk shared.
     APPROVER_ONLY items show a small badge next to their label.
     buildStaffPlain() omits those items entirely for non-approver
     staff — same pages, just without the approver nav. */
  var APPROVER_ONLY = { 'staff-approvals': true, 'staff-visits': true };
  function buildStaffLinks(activeId, navList, showBadges) {
    return navList.map(function (n) {
      var badge = (showBadges && APPROVER_ONLY[n.id]) ? '<em class="nav-role-tag" title="Approver only">approver only</em>' : '';
      return '<a class="s-link' + (n.id === activeId ? ' active' : '') + '" href="' + n.href + '"' +
        ' aria-current="' + (n.id === activeId ? 'page' : 'false') + '">' + svg(n.icon) + '<span>' + n.label + '</span>' + badge + '</a>';
    }).join('');
  }
  function buildStaffShell(activeId, navList, showBadges, homeHref) {
    var links = buildStaffLinks(activeId, navList, showBadges);

    var sidebar =
      '<aside class="sidebar" id="sidebar" aria-label="Staff navigation">' +
        '<a class="s-brand" href="' + homeHref + '" aria-label="KUNCI staff home — Dashboard">' +
          '<img class="nav-logo" src="assets/kunci-logo-reversed.svg" width="106" height="34" alt="KUNCI">' +
        '</a>' +
        '<nav class="flex flex-col gap-1">' + links + '</nav>' +
        '<div class="s-footer">' +
          '<div class="s-helpcard">' +
            '<div class="h-t">Need help?</div>' +
            '<div class="h-s">Contact the KUNCI helpdesk for account or approval issues.</div>' +
            '<a class="btn btn-primary btn-sm" href="helpdesk.html">' + svg('<circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2-3 4"/><path d="M12 17h.01"/>', 15) + 'Helpdesk</a>' +
          '</div>' +
          '<div class="s-version">© 2026 Ranhill SAJ · v2.0</div>' +
        '</div>' +
        '<button type="button" class="s-signout" data-signout>' +
          svg('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>') + '<span>Sign out</span>' +
        '</button>' +
      '</aside>' +
      '<div class="scrim" id="scrim"></div>';

    var topbar =
      '<header class="topbar">' +
        '<div class="flex items-center gap-3">' +
          '<button type="button" class="burger" id="burger" aria-label="Open navigation" aria-expanded="false" aria-controls="sidebar">' +
            '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 6h18M3 12h18M3 18h18"/></svg>' +
          '</button>' +
          '<a href="' + homeHref + '" aria-label="KUNCI staff home — Dashboard"><img class="nav-logo" src="assets/kunci-logo-reversed.svg" width="96" height="31" alt="KUNCI"></a>' +
        '</div>' +
        '<button type="button" class="btn btn-sm topbar-signout" data-signout>Sign out</button>' +
      '</header>';

    var mount = document.getElementById('shell');
    if (mount) {
      mount.insertAdjacentHTML('afterbegin', sidebar + topbar);
      wireDrawer();
      wireSmoothNav(document.getElementById('sidebar'));
    }
    return mount;
  }

  function buildStaff(activeId) {
    return buildStaffShell(activeId, STAFF_NAV, true, 'staff-dashboard.html');
  }

  /* mobile drawer open/close */
  function wireDrawer() {
    var burger = document.getElementById('burger');
    var sidebar = document.getElementById('sidebar');
    var scrim = document.getElementById('scrim');
    if (!burger || !sidebar || !scrim) return;

    function setOpen(open) {
      sidebar.classList.toggle('open', open);
      scrim.classList.toggle('show', open);
      burger.setAttribute('aria-expanded', open ? 'true' : 'false');
      burger.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
    }
    burger.addEventListener('click', function () { setOpen(!sidebar.classList.contains('open')); });
    scrim.addEventListener('click', function () { setOpen(false); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && sidebar.classList.contains('open')) setOpen(false);
    });
    // close the drawer after navigating from it (mobile)
    sidebar.addEventListener('click', function (e) {
      if (e.target.closest('a')) setOpen(false);
    });
  }

  /* Smooth cross-page navigation for sidebar links:
     View Transitions API where supported (animated document swap),
     instant navigation otherwise. Skips modifier-key clicks so
     "open in new tab" still works normally. */
  function wireSmoothNav(root) {
    if (!root) return;
    root.querySelectorAll('a[href]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var href = a.getAttribute('href');
        if (!href || href.charAt(0) === '#' || a.target === '_blank') return;
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
        e.preventDefault();
        var go = function () { window.location.href = href; };
        if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
          document.startViewTransition(go);
        } else {
          go();
        }
      });
    });
  }

  window.KUNCI_SHELL = { build: build, buildGuard: buildGuard, buildStaff: buildStaff, NAV: NAV, GUARD_NAV: GUARD_NAV, STAFF_NAV: STAFF_NAV, APPROVER_ONLY: APPROVER_ONLY };
})();
