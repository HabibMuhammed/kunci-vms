/* ============================================================
   KUNCI · visitor app shell — sidebar + topbar markup builder
   Shared by all visitor app pages so nav order/state stays
   identical across pages. Nav order (locked): Dashboard ·
   New Visit · My Visit · My Account.
   Logo → Dashboard (homepage).
   Helpdesk is NOT part of this phase — its nav item and
   sidebar card are hidden for every role until Phase 2.
   The staff shell adds "Super Admin" and "System Admin" nav sections
   (each item badged "super admin" / "admin") when the Entra ID
   account carries those roles.
   ============================================================ */
(function () {
  'use strict';

  var NAV = [
    { id: 'dashboard', label: 'Dashboard', href: 'visitor-dashboard.html', icon: '<rect x="3" y="3" width="7" height="9" rx="1"/><rect x="14" y="3" width="7" height="5" rx="1"/><rect x="14" y="12" width="7" height="9" rx="1"/><rect x="3" y="16" width="7" height="5" rx="1"/>' },
    { id: 'new-visit', label: 'New Visit', href: 'visitor-new-visit.html', icon: '<path d="M12 5v14M5 12h14"/>' },
    { id: 'my-visit',  label: 'My Visit',  href: 'visitor-my-visit.html', icon: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18M8 15h3"/>' },
    { id: 'account',   label: 'My Account', href: 'visitor-my-account.html', icon: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>' }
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
          '<div class="s-version">© 2026 Ranhill SAJ · v2.6</div>' +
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
            wireSkeleton(document.getElementById('sidebar'));
      firstEntrySkeleton(document.querySelector('.shell-body'));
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

  /* System Admin section — resolved from the Entra ID account after
     sign-in. Admins manage the approver assignment for internal SAJ
     staff (User Management), guard post access (Guard Management —
     shared screen with the Super Admin section), maintain the
     Sasaran Tinggi approver pairs (Approval Workflow — shared too)
     and read the audit log (also shared). Each item carries an
     "admin" shield badge; non-admin staff never see this section. */
  var ADMIN_NAV = [
    { id: 'systemadmin-users', label: 'User Management', href: 'systemadmin-users.html', icon: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>' },
    { id: 'systemadmin-guards', label: 'Guard Management', href: 'superadmin-guards.html', icon: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M8 12h8"/>' },
    { id: 'systemadmin-delegation', label: 'Approver Delegation', href: 'admin-delegation.html', icon: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>' },
    { id: 'systemadmin-workflow', label: 'Approval Workflow', href: 'superadmin-workflow.html', icon: '<path d="M4 3h7l2 2h7a2 2 0 0 1 2 2v3"/><path d="M4 3v13a2 2 0 0 0 2 2h9"/><circle cx="6" cy="20" r="2"/><circle cx="18" cy="14" r="2"/><path d="M8 20h8"/><path d="M18 16v2a2 2 0 0 1-2 2h-2"/>' },
    { id: 'admin-audit',  label: 'Audit Log',        href: 'admin-audit.html',  icon: '<path d="M12 8v4l3 2"/><circle cx="12" cy="12" r="10"/><path d="M12 6V3"/><path d="M6 12H3"/><path d="M18 12h3"/>' }
  ];
  var ADMIN_ONLY = { 'systemadmin-users': true, 'systemadmin-guards': true, 'systemadmin-delegation': true, 'admin-audit': true };

  /* Super Admin section — a higher admin tier also resolved from the
     Entra ID account. Super admins manage internal SAJ users and their
     privileges (approver, admin), read the audit log (same Audit Log
     screen as the system admin), and maintain the reference lists
     (Configuration) used across the visit application forms, and
     manage guard post access (Guard Management — grants guard-role
     sign-in to SAJ accounts).
     Helpdesk Tickets is not part of this phase — hidden. */
  var SUPER_ADMIN_NAV = [
    { id: 'superadmin-visits', label: 'Visit Submissions', href: 'staff-visits.html', icon: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18"/><path d="m9 15 2 2 4-4"/>' },
    { id: 'superadmin-users',  label: 'User Management',  href: 'superadmin-users.html',  icon: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>' },
    { id: 'superadmin-guards', label: 'Guard Management', href: 'superadmin-guards.html', icon: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M8 12h8"/>' },
    { id: 'superadmin-configuration', label: 'Configuration', href: 'superadmin-configuration.html', icon: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>' },
    { id: 'superadmin-delegation', label: 'Approver Delegation', href: 'admin-delegation.html', icon: '<path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/><path d="m15 5 4 4"/>' },
    { id: 'superadmin-workflow', label: 'Approval Workflow', href: 'superadmin-workflow.html', icon: '<path d="M4 3h7l2 2h7a2 2 0 0 1 2 2v3"/><path d="M4 3v13a2 2 0 0 0 2 2h9"/><circle cx="6" cy="20" r="2"/><circle cx="18" cy="14" r="2"/><path d="M8 20h8"/><path d="M18 16v2a2 2 0 0 1-2 2h-2"/>' },
    { id: 'admin-audit',   label: 'Audit Log',        href: 'admin-audit.html',  icon: '<path d="M12 8v4l3 2"/><circle cx="12" cy="12" r="10"/><path d="M12 6V3"/><path d="M6 12H3"/><path d="M18 12h3"/>' }
  ];
  var SUPER_ADMIN_ONLY = { 'superadmin-visits': true, 'superadmin-users': true, 'superadmin-guards': true, 'superadmin-delegation': true, 'superadmin-workflow': true, 'superadmin-configuration': true };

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
          '<div class="s-version">© 2026 Ranhill SAJ · v2.6</div>' +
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
            wireSkeleton(document.getElementById('sidebar'));
      firstEntrySkeleton(document.querySelector('.shell-body'));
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

  /* System Admin + Super Admin sections of the staff sidebar: labelled
     groups below the regular staff nav. Sections are omitted for staff
     below that tier. In production the flags are resolved from the
     Entra ID account after sign-in. */

  /* Which sidebar link was actually clicked: when the same screen is
     reachable from two sections (Audit Log lives in both the Super
     Admin and System Admin navs), the clicked link's section keeps
     the highlight — remembered across the shared page so the section
     you entered from stays selected. Falls back to the higher tier
     (Super Admin) on direct entry. */
  function rememberClickedNav(section) {
    try { sessionStorage.setItem('kunci-nav-section', section); } catch (e) {}
  }
  function clickedNav() {
    try { return sessionStorage.getItem('kunci-nav-section'); } catch (e) { return null; }
  }
  function wireNavSectionMemory(root) {
    if (!root) return;
    root.querySelectorAll('a[href]').forEach(function (a) {
      a.addEventListener('click', function () {
        var nav = a.closest('nav');
        var label = nav ? nav.getAttribute('aria-label') : '';
        rememberClickedNav(label === 'Super admin pages' ? 'super' : (label === 'System admin pages' ? 'system' : ''));
      });
    });
  }

  /* Shared links appear in BOTH admin sections (Guard Management,
     Approval Workflow, Audit Log). Their highlight follows the
     section the user last clicked into (sessionStorage), so entering
     from System Admin lights the System Admin copy and vice versa. */
  var SHARED_ADMIN_LINKS = { 'admin-audit': true, 'superadmin-workflow': true, 'systemadmin-workflow': true, 'superadmin-guards': true, 'systemadmin-guards': true, 'superadmin-delegation': true, 'systemadmin-delegation': true };
  function buildAdminLinks(activeId, auditActive) {
    return ADMIN_NAV.map(function (n) {
      var isActive = n.id === activeId && (!SHARED_ADMIN_LINKS[n.id] || auditActive);
      return '<a class="s-link' + (isActive ? ' active' : '') + '" href="' + n.href + '"' +
        ' aria-current="' + (isActive ? 'page' : 'false') + '">' + svg(n.icon) + '<span>' + n.label + '</span></a>';
    }).join('');
  }
  function buildSuperAdminLinks(activeId, auditActive) {
    return SUPER_ADMIN_NAV.map(function (n) {
      var isActive = n.id === activeId && (!SHARED_ADMIN_LINKS[n.id] || auditActive);
      return '<a class="s-link' + (isActive ? ' active' : '') + '" href="' + n.href + '"' +
        ' aria-current="' + (isActive ? 'page' : 'false') + '">' + svg(n.icon) + '<span>' + n.label + '</span></a>';
    }).join('');
  }
  function buildStaffShell(activeId, navList, showBadges, homeHref, isAdmin, isSuperAdmin) {
    var links = buildStaffLinks(activeId, navList, showBadges);
    /* Which section's Audit Log link is highlighted: the section the
       user last clicked into (sessionStorage), defaulting to Super
       Admin for direct entry. */
    var from = clickedNav();
    var auditActiveSuper = isSuperAdmin && (!from || from === 'super');
    var auditActiveSystem = isAdmin && from === 'system';
    var superAdminSection = isSuperAdmin
      ? '<div class="s-group" aria-label="Super admin section">Super Admin</div>' + buildSuperAdminLinks(activeId, auditActiveSuper)
      : '';
    /* each tier sees only its own section: a super admin does NOT get
       the System Admin section and vice versa (the mock role choice
       on the login page picks exactly one tier) */
    var adminSection = isAdmin
      ? '<div class="s-group" aria-label="System admin section">System Admin</div>' + buildAdminLinks(activeId, auditActiveSystem)
      : '';

    var sidebar =
      '<aside class="sidebar" id="sidebar" aria-label="Staff navigation">' +
        '<a class="s-brand" href="' + homeHref + '" aria-label="KUNCI staff home — Dashboard">' +
          '<img class="nav-logo" src="assets/kunci-logo-reversed.svg" width="106" height="34" alt="KUNCI">' +
        '</a>' +
        '<nav class="flex flex-col gap-1" aria-label="Staff pages">' + links + '</nav>' +
        (superAdminSection ? '<nav class="flex flex-col gap-1" aria-label="Super admin pages">' + superAdminSection + '</nav>' : '') +
        (adminSection ? '<nav class="flex flex-col gap-1" aria-label="System admin pages">' + adminSection + '</nav>' : '') +
        '<div class="s-footer">' +
          '<div class="s-version">© 2026 Ranhill SAJ · v2.6</div>' +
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
            wireSkeleton(document.getElementById('sidebar'));
      firstEntrySkeleton(document.querySelector('.shell-body'));
      wireNavSectionMemory(document.getElementById('sidebar'));
    }
    return mount;
  }

  /* Mock demo account: the staff tier picked on the login role screen
     (normal / system admin / super admin — sessionStorage, cleared on
     sign-out) decides which admin sections show:
       · superadmin → Super Admin section only
       · systemadmin → System Admin section only
       · staff (default) → no admin section (approver nav only)
     The default when no tier is stored is both sections (the demo
     account is both an admin and a super admin — e.g. direct page
     opens). TODO(integration): pass the real isAdmin / isSuperAdmin
     flags resolved from the Entra ID token. */
  function buildStaff(activeId) {
    var tier = 'both';
    try { tier = sessionStorage.getItem('kunci-staff-tier') || 'both'; } catch (e) {}
    var isAdmin = tier === 'both' || tier === 'systemadmin';
    var isSuperAdmin = tier === 'both' || tier === 'superadmin';
    return buildStaffShell(activeId, STAFF_NAV, true, 'staff-dashboard.html', isAdmin, isSuperAdmin);
  }

  /* Skeleton loading: when a sidebar link is clicked, swap the page
     content for a full-page skeleton that mirrors the destination
     layout — heading + CTA, filter card, and content rows that fill
     the remaining body height — then navigate after a short mock
     buffer (~800ms). A real deployment shows this while the next
     page's data loads; slow networks read as loading, not frozen. */
  function showSkeleton() {
    var body = document.querySelector('.shell-body');
    if (!body || body.querySelector('.skeleton')) return;
    // clear the page content so the skeleton is the whole layout
    Array.prototype.slice.call(body.children).forEach(function (el) {
      if (el.classList.contains('skeleton')) return;
      el.style.display = 'none';
    });
    var sk = document.createElement('div');
    sk.className = 'skeleton';
    sk.setAttribute('role', 'status');
    sk.setAttribute('aria-label', 'Loading page');
    sk.innerHTML =
      '<div class="sk-head">' +
        '<div><div class="sk-title" data-sk></div><div class="sk-sub" data-sk></div></div>' +
        '<div class="sk-cta" data-sk></div>' +
      '</div>' +
      '<div class="sk-filter" data-sk></div>' +
      '<div class="sk-rows">' +
        '<div class="sk-row" data-sk></div>' +
        '<div class="sk-row" data-sk></div>' +
        '<div class="sk-row" data-sk></div>' +
        '<div class="sk-row" data-sk></div>' +
      '</div>';
    body.appendChild(sk);
  }
  /* the mock buffer: navigation is held ~800ms so the skeleton is
     visible in the mockup; wireSkeleton delays the actual jump */
  var SK_NAV_MS = 800;

  /* post-sign-in entry: the first page the user lands on buffers with
     the same skeleton while the profile + first data "load" (~900ms
     mock). One-shot — the flag clears after the first page, so
     ordinary navigation and reloads render immediately. */
  function firstEntrySkeleton(body) {
    if (!body) return;
    var flag = null;
    try { flag = sessionStorage.getItem('kunci-signed-in'); } catch (e) {}
    if (!flag) return;
    try { sessionStorage.removeItem('kunci-signed-in'); } catch (e) {}
    // hide the page content and show the skeleton for the entry buffer
    var hidden = [];
    Array.prototype.slice.call(body.children).forEach(function (el) {
      if (el.classList.contains('skeleton')) return;
      var prev = el.style.display;
      el.style.display = 'none';
      hidden.push({ el: el, prev: prev });
    });
    showSkeleton();
    setTimeout(function () {
      var sk = body.querySelector('.skeleton');
      if (sk) sk.remove();
      hidden.forEach(function (h) { h.el.style.display = h.prev; });
    }, 900);
  }
  function wireSkeleton(root) {
    if (!root) return;
    root.querySelectorAll('a[href]').forEach(function (a) {
      a.addEventListener('click', function (e) {
        var href = a.getAttribute('href');
        if (!href || href.charAt(0) === '#' || a.target === '_blank') return;
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.defaultPrevented) return;
        /* one-shot: only the FIRST sidebar navigation of the session
           buffers with the skeleton (mock demo of the load state);
           every later click navigates immediately */
        var first = null;
        try { first = sessionStorage.getItem('kunci-nav-shown'); } catch (err) {}
        if (first) return; // plain navigation — no skeleton
        try { sessionStorage.setItem('kunci-nav-shown', '1'); } catch (err) {}
        showSkeleton();
        e.preventDefault();
        setTimeout(function () { window.location.href = href; }, SK_NAV_MS);
      });
    });
  }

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

  window.KUNCI_SHELL = { build: build, buildGuard: buildGuard, buildStaff: buildStaff, NAV: NAV, GUARD_NAV: GUARD_NAV, STAFF_NAV: STAFF_NAV, ADMIN_NAV: ADMIN_NAV, SUPER_ADMIN_NAV: SUPER_ADMIN_NAV, APPROVER_ONLY: APPROVER_ONLY, ADMIN_ONLY: ADMIN_ONLY, SUPER_ADMIN_ONLY: SUPER_ADMIN_ONLY };
})();
