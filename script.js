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

  function toast(message, kind) {
    if (!toastsEl) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (kind || 'info');
    el.setAttribute('role', 'status');
    var tt = document.createElement('div');
    tt.className = 't-tt';
    tt.textContent = message;
    el.appendChild(tt);
    toastsEl.appendChild(el);
    setTimeout(function () {
      el.classList.add('out');
      setTimeout(function () { el.remove(); }, 300);
    }, 3200);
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
  function enhanceLinks() {
    $$('a[href$=".html"], a[href*=".html#"]').forEach(function (a) {
      // only same-site page links, never the sign-out button (handled separately)
      if (a.id === 'btn-signout') return;
      a.addEventListener('click', function (e) {
        var href = a.getAttribute('href');
        if (!href || href.charAt(0) === '#' || a.target === '_blank') return;
        if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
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
    var go = function () { window.location.href = 'login.html'; };
    if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.startViewTransition(go);
    } else {
      go();
    }
  });

  /* ---------------- policy modals (shared) ---------------- */
  var POLICIES = {
    dnd: {
      title: 'Do & Don\u2019ts Policy',
      body: '<p><b>Do:</b></p><ul><li>Wear your visitor pass at all times.</li><li>Follow the host\u2019s instructions and site signage.</li><li>Check in and check out at the guard post.</li></ul><p><b>Don\u2019t:</b></p><ul><li>Enter restricted areas without an escort.</li><li>Photograph site equipment or documents.</li><li>Remove any site property.</li></ul><p><i>Mock content — replace with the approved Ranhill SAJ policy text at integration.</i></p>'
    },
    pdpa: {
      title: 'PDPA Policy',
      body: '<p>Your personal data (name, MyKad, email, telephone, photo) is collected and processed solely for visitor access management and site safety at Ranhill SAJ premises, in accordance with the Personal Data Protection Act 2010.</p><p><i>Mock content — replace with the approved Ranhill SAJ policy text at integration.</i></p>'
    }
  };

  var modal = $('#policy-modal');
  if (modal) {
    function openPolicy(kind) {
      $('#policy-title').textContent = POLICIES[kind].title;
      $('#policy-body').innerHTML = POLICIES[kind].body;
      modal.classList.remove('hidden');
      $('#policy-close').focus();
    }
    function closePolicy() { modal.classList.add('hidden'); }
    $$('[data-policy]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.preventDefault(); e.stopPropagation();
        openPolicy(btn.getAttribute('data-policy'));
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
    var ROLE_TEXT = {
      guard:   { sub: 'Sign in with your Google account to continue to the guard post.' },
      visitor: { sub: 'Sign in to continue to your visitor account.' },
      staff:   { sub: 'Internal SAJ staff sign in with Microsoft Entra ID.' }
    };

    $$('.role-card').forEach(function (card) {
      card.addEventListener('click', function () {
        currentRole = card.getAttribute('data-role');
        $('#signin-sub').textContent = ROLE_TEXT[currentRole].sub;
        // Staff: Entra ID. Visitor/Guard: Google.
        switchAuth(currentRole === 'staff' ? 'signin-staff' : 'signin');
        $('#step-role').classList.add('hidden');
        $('#step-auth').classList.remove('hidden');
        animateIn($('#step-auth'));
        window.scrollTo(0, 0);
      });
    });

    $$('[data-back]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        smoothNavigate(function () {
          $('#step-auth').classList.add('hidden');
          $('#step-role').classList.remove('hidden');
          animateIn($('#step-role'));
          window.scrollTo(0, 0);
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

    /* HERO PADLOCK — swing the shackle open on verified sign-in
       (desktop brand panel only; the element is absent on mobile).
       Returns a promise that resolves when the unlock has played,
       so the redirect waits for it. */
    function playUnlock() {
      var padlock = $('#padlock-hero');
      if (!padlock) return Promise.resolve();
      padlock.classList.add('padlock-open');
      // pause the idle float while the unlock plays so the two
      // transforms don't fight on the same element
      padlock.classList.add('padlock-unlocking');
      var done = new Promise(function (resolve) { setTimeout(resolve, 800); });
      // honour prefers-reduced-motion: CSS collapses the transition,
      // so don't make the user wait for an animation they won't see
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return Promise.resolve();
      }
      return done;
    }

    /* GOOGLE SIGN IN (Visitor / Guard) */
    var btnGoogle = $('#btn-google');
    if (btnGoogle) {
      btnGoogle.addEventListener('click', function () {
        btnGoogle.disabled = true; btnGoogle.setAttribute('aria-busy', 'true');
        AuthAdapter.googleSignIn().then(function () {
          btnGoogle.disabled = false; btnGoogle.setAttribute('aria-busy', 'false');
          if (currentRole === 'visitor') {
            toast('Signed in with Google — redirecting to VISITOR page…', 'ok');
            playUnlock().then(function () {
              window.location.href = 'visitor-dashboard.html';
            });
          } else {
            toast('Signed in with Google — redirecting to GUARD page…', 'ok');
            playUnlock().then(function () {
              window.location.href = 'guard-checkin.html';
            });
          }
        });
      });
    }

    /* Microsoft Entra ID (Internal Staff SAJ) — single sign-in path.
       In production the staff vs approver role is resolved from the Entra
       account after sign-in; the shell always shows the full staff nav
       (Approvals/Visits marked "approver only"). */
    var btnEntra = $('#btn-entra');
    if (btnEntra) {
      btnEntra.addEventListener('click', function () {
        btnEntra.disabled = true; btnEntra.setAttribute('aria-busy', 'true');
        AuthAdapter.entraSignIn().then(function () {
          btnEntra.disabled = false; btnEntra.setAttribute('aria-busy', 'false');
          toast('Microsoft Entra ID — verified, redirecting…', 'ok');
          playUnlock().then(function () {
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
      'helpdesk.html':          { nav: null, shell: 'helpdesk' } // role-aware below
    };
    var thisFile = (location.pathname.split('/').pop() || 'visitor-dashboard.html');
    var page = PAGE_NAV[thisFile] || { nav: 'dashboard', shell: 'visitor' };
    if (page.shell === 'guard') {
      window.KUNCI_SHELL.buildGuard(page.nav || 'guard-checkin');
    } else if (page.shell === 'staff') {
      window.KUNCI_SHELL.buildStaff(page.nav || 'staff-dashboard');
    } else if (page.shell === 'helpdesk') {
      // helpdesk is shared by every role: pick the shell from the referrer
      // (falls back to the visitor shell when opened directly).
      var refFile = (document.referrer || '').split('/').pop() || '';
      if (/^staff/.test(refFile)) {
        window.KUNCI_SHELL.buildStaff(null);
      } else if (/^guard-/.test(refFile)) {
        window.KUNCI_SHELL.buildGuard(null);
      } else {
        window.KUNCI_SHELL.build(null);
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

    /* QR / detail modal — dashboard + my-visit pages (visitor & staff).
       Row-level visit data keyed by the row's data-visit ref; the QR view
       for approved visits, full details otherwise. */
    var dModal = $('#detail-modal');
    if (dModal) {
      var MY_VISITS = {
        'KUNCI-DEMO-001': { status: 'approved', visitor: 'Sample Visitor', type: 'School / University — SMK Taman Universiti 2', host: 'Sample Approver (Operations)', dept: 'Operations', purpose: 'Meeting', loc: 'WTP Sg Layang · LRA/WTP', when: '17 Nov 2026 · 09:00 – 12:00', approvedBy: 'Sample Approver (HSE)' },
        'KUNCI-DEMO-002': { status: 'pending', visitor: 'Sample Visitor', type: 'School / University — SMK Taman Universiti 2', host: 'Sample Staff A (Operations)', dept: 'Operations', purpose: 'Site visit', loc: 'WTP Semangar · LRA/WTP', when: '21 Nov 2026 · 14:00 – 17:00' },
        'KUNCI-DEMO-003': { status: 'completed', visitor: 'Sample Visitor', type: 'School / University — SMK Taman Universiti 2', host: 'Sample Staff C (Finance)', dept: 'Finance', purpose: 'Document drop-off', loc: 'FMD Office, HQ · HQ', when: '03 Nov 2026 · 10:00 – 11:00', approvedBy: 'Sample Staff C (Finance) (delegated)', checkedIn: '10:05', checkedOut: '10:52' },
        'KUNCI-DEMO-004': { status: 'rejected', visitor: 'Sample Visitor', type: 'Contractor — XYZ Works Sdn Bhd', host: 'Sample Approver (Engineering)', dept: 'Engineering', purpose: 'Construction', loc: 'WTP Congok · LRA/WTP', when: '28 Oct 2026 · 08:00 – 17:00', rejectedBy: 'Sample Approver (Engineering)', remark: 'Visit window clashes with scheduled shutdown works' },
        'KUNCI-DEMO-020': { status: 'approved', visitor: 'Sample Staff A (Operations)', type: 'SAJ / Group — Ranhill SAJ', host: 'Sample Approver (Operations)', dept: 'Operations', purpose: 'Meeting', loc: 'WTP Sg Layang · LRA/WTP', when: '02 Dec 2026 · 09:00 – 12:00', approvedBy: 'Sample Approver (HSE)' },
        'KUNCI-DEMO-021': { status: 'pending', visitor: 'Sample Staff A (Operations)', type: 'SAJ / Group — Ranhill SAJ', host: 'Sample Staff C (Finance)', dept: 'Finance', purpose: 'Meeting', loc: 'HQ Johor Bahru · HQ', when: '05 Dec 2026 · 10:00 – 11:00' },
        'KUNCI-DEMO-022': { status: 'rejected', visitor: 'Sample Staff A (Operations)', type: 'SAJ / Group — Ranhill SAJ', host: 'Sample Staff B (Engineering)', dept: 'Engineering', purpose: 'Site visit', loc: 'Depot Parit Raja · Depot', when: '20 Nov 2026 · 14:00 – 17:00', rejectedBy: 'Sample Staff B (Engineering)', remark: 'Visit window clashing with shutdown works' }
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
          '<dt>Location</dt><dd>' + (v.loc || '—') + '</dd>' +
          '<dt>Visit date &amp; time</dt><dd>' + (v.when || '—') + '</dd>' +
          '<dt>' + (isRejected ? 'Rejected by' : 'Approved by') + '</dt><dd>' + (isRejected ? (v.rejectedBy || '—') : (v.approvedBy || '—')) + '</dd>' +
          '<dt>Checked in</dt><dd>' + (v.checkedIn || '—') + '</dd>' +
          '<dt>Checked out</dt><dd>' + (v.checkedOut || '—') + '</dd>' +
          (v.remark ? '<dt>Remark</dt><dd>' + v.remark + '</dd>' : '') +
        '</dl>';
      }
      function openDetail(title, bodyHtml) {
        $('#detail-title').textContent = title;
        $('#detail-body').innerHTML = bodyHtml;
        dModal.classList.remove('hidden');
        $('#detail-close').focus();
      }
      function closeDetail() { dModal.classList.add('hidden'); }
      $$('[data-qr]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var ref = (btn.closest('.visit-row') || {}).getAttribute ? btn.closest('.visit-row').getAttribute('data-visit') : null;
          var v = MY_VISITS[ref] || MY_VISITS['KUNCI-DEMO-001'];
          openDetail('QR Pass — ' + (ref || 'KUNCI-DEMO-001'),
            '<div style="display:flex; flex-direction:column; align-items:center; gap:12px">' +
            '<div class="qr-box" aria-label="Mock QR code">' +
            '<svg viewBox="0 0 21 21" width="100" height="100" shape-rendering="crispEdges">' +
            Array.from({ length: 21 }, function (_, r) {
              return Array.from({ length: 21 }, function (_, c) {
                var on = (r < 7 && c < 7) || (r < 7 && c > 13) || (r > 13 && c < 7) ? (r % 6 === 0 || c % 6 === 0 || (r > 1 && r < 5 && c > 1 && c < 5)) : ((r * 7 + c * 13) % 5 < 2);
                return on ? '<rect x="' + c + '" y="' + r + '" width="1" height="1" fill="#1E293B"/>' : '';
              }).join('');
            }).join('') +
            '</svg></div>' +
            '<div><b>' + (v.loc || '—') + '</b> · ' + (v.when || '—') + '</div>' +
            myStatusBadge('approved') +
            '</div>' +
            '<div style="margin-top:14px">' + myDetailHtml(v) + '</div>');
        });
      });
      $$('[data-detail]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var row = btn.closest('.visit-row');
          var ref = row ? (row.getAttribute('data-visit') || row.querySelector('.v-ref').textContent.trim()) : null;
          var v = MY_VISITS[ref];
          if (v) {
            openDetail('Visit details — ' + ref,
              '<div style="margin-bottom:14px">' + myStatusBadge(v.status) + '</div>' + myDetailHtml(v));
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
      stages[stage].classList.add('hidden');
      stage = n;
      var target = stages[stage];
      // directional slide animation
      target.classList.remove('wz-stage', 'back');
      void target.offsetWidth;
      target.classList.add('wz-stage');
      if (direction === 'back') target.classList.add('back');
      target.classList.remove('hidden');
      renderStepper();
      if (liveEl) liveEl.textContent = 'Step ' + stage + ' of ' + TOTAL_STAGES + ': ' + STAGE_NAMES[stage];
      window.scrollTo({ top: 0, behavior: 'smooth' });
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
        $('#nv-loc-type'), $('#nv-loc'), $('#nv-dept'), $('#nv-host'),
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
    $('#btn-back-2').addEventListener('click', function () { goToStage(1, 'back'); });
    $('#btn-back-3').addEventListener('click', function () { goToStage(2, 'back'); });

    /* ---- stage 3: review summary ---- */
    function buildReview() {
      var rows = [
        ['Name', $('#nv-name').value],
        ['MyKad', $('#nv-mykad').value],
        ['Email', $('#nv-email').value],
        ['Tel no', $('#nv-tel').value],
        ['Address', $('#nv-address').value],
        ['Type of location', $('#nv-loc-type').value],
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

    /* dependent dropdowns */
    var LOCATIONS = {
      'LRA/WTP':    ['WTP Sg Layang', 'WTP Semangar', 'WTP Congok'],
      'HQ':         ['HQ Johor Bahru'],
      'Depot':      ['Depot Parit Raja', 'Depot Senai'],
      'Pump House': ['Pump House Kulai', 'Pump House Ulu Tiram'],
      'Agency':     ['Agency Johor Bahru', 'Agency Batu Pahat']
    };
    var STAFF = {
      'Operations':  ['Sample Approver (Operations)', 'Sample Staff A (Operations)'],
      'Engineering': ['Sample Approver (Engineering)', 'Sample Staff B (Engineering)'],
      'Finance':     ['Sample Staff C (Finance)'],
      'HR':          ['Sample Staff D (HR)'],
      'HSE':         ['Sample Approver (HSE)']
    };

    function fillDependent(selectEl, fieldId, map, key, placeholder) {
      var opts = map[key] || [];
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
      clearInvalid($('#' + fieldId));
    }

    $('#nv-loc-type').addEventListener('change', function () {
      fillDependent($('#nv-loc'), 'f-loc-2', LOCATIONS, this.value, this.value ? 'Select location' : 'Select type of location first');
    });
    $('#nv-dept').addEventListener('change', function () {
      fillDependent($('#nv-host'), 'f-host', STAFF, this.value, this.value ? 'Select host' : 'Select department first');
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

    /* photo buttons — mock only */
    ['btn-photo-take', 'btn-photo-upload'].forEach(function (id) {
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
      gStages[gStage].classList.add('hidden');
      gStage = n;
      var target = gStages[gStage];
      target.classList.remove('wz-stage', 'back');
      void target.offsetWidth;
      target.classList.add('wz-stage');
      if (direction === 'back') target.classList.add('back');
      target.classList.remove('hidden');
      gRenderStepper();
      if (gLive) gLive.textContent = 'Step ' + gStage + ' of ' + G_STAGES + ': ' + G_STAGE_NAMES[gStage];
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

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

    $('#btn-scan').addEventListener('click', function () {
      var btn = this;
      $('#scan-state').classList.remove('hidden');
      btn.disabled = true; btn.setAttribute('aria-busy', 'true');
      // TODO(integration): real camera + QR decode (getUserMedia + BarcodeDetector).
      setTimeout(function () {
        btn.disabled = false; btn.setAttribute('aria-busy', 'false');
        $('#scan-state').classList.add('hidden');
        toast('QR pass scanned — KUNCI-DEMO-001 (Approved)', 'ok');
        gGoStage(2);
      }, 1200);
    });

    /* ---- stage 2 → 3 ---- */
    $('#btn-back-2').addEventListener('click', function () { gGoStage(1, 'back'); });
    $('#btn-next-2').addEventListener('click', function () { gGoStage(3); });

    /* ---- stage 3: vehicle photo (in-app camera), then check in ---- */
    $('#btn-photo-checkin').addEventListener('click', function () {
      // TODO(integration): in-app camera capture.
      gPhotoIn = true;
      this.querySelector('.btn-ic').innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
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

    $('#btn-back-3').addEventListener('click', function () { gGoStage(2, 'back'); });

    $('#btn-checkin').addEventListener('click', function () {
      if (!gCheckinValid()) return;
      // TODO(integration): POST /api/guard/checkin — check-in time + vehicle photo.
      $('#guard-modal-title').textContent = 'Checked in';
      $('#guard-modal-msg').innerHTML = 'Visitor checked in at <b>09:04</b> — vehicle photo recorded. The visit now appears in <b>Visits</b> until check-out.';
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
      'KUNCI-DEMO-001': { visitor: 'Sample Visitor', date: '17 Nov 2026', mins: 9 * 60 + 4,  checkedIn: '09:04', window: '09:00 – 12:00' },
      'KUNCI-DEMO-007': { visitor: 'Ahmad bin Sample', date: '17 Nov 2026', mins: 14 * 60 + 12, checkedIn: '14:12', window: '14:00 – 17:00' },
      'KUNCI-DEMO-008': { visitor: 'Chong Mei Sample', date: '17 Nov 2026', mins: 10 * 60 + 22, checkedIn: '10:22', window: '10:00 – 11:00' },
      // history (checked out)
      'KUNCI-DEMO-004': { visitor: 'Ravi a/l Sample', date: '17 Nov 2026', mins: 8 * 60 + 12, checkedIn: '08:12', window: '08:00 – 17:00', checkedOut: '16:48',
        events: [
          { t: 'Visit application submitted', d: '16 Nov 2026 · 15:20', m: 'By visitor via web' },
          { t: 'Approved', d: '16 Nov 2026 · 17:02', m: 'By <b>Sample Approver (Engineering)</b>' },
          { t: 'QR pass scanned at guard post', d: '17 Nov 2026 · 08:12', m: 'By <b>Sample Guard</b>' },
          { t: 'Checked in', d: '17 Nov 2026 · 08:12', m: 'Visitor photo taken at the guard post' },
          { t: 'Checked out', d: '17 Nov 2026 · 16:48', m: 'By <b>Sample Guard</b>' }
        ] },
      'KUNCI-DEMO-003': { visitor: 'Aisyah binti Sample', date: '16 Nov 2026', mins: 10 * 60 + 5, checkedIn: '10:05', window: '10:00 – 11:00', checkedOut: '10:52',
        events: [
          { t: 'Visit application submitted', d: '15 Nov 2026 · 09:40', m: 'By visitor via web' },
          { t: 'Approved', d: '15 Nov 2026 · 11:15', m: 'By <b>Sample Staff D (HR)</b> (delegated)' },
          { t: 'QR pass scanned at guard post', d: '16 Nov 2026 · 10:05', m: 'By <b>Sample Guard</b>' },
          { t: 'Checked in', d: '16 Nov 2026 · 10:05', m: 'Visitor photo taken at the guard post' },
          { t: 'Checked out', d: '16 Nov 2026 · 10:52', m: 'By <b>Sample Guard</b>' }
        ] },
      'KUNCI-DEMO-002': { visitor: 'Lim Wei Sample', date: '15 Nov 2026', mins: 9 * 60 + 28, checkedIn: '09:28', window: '09:30 – 11:30', checkedOut: '11:40',
        events: [
          { t: 'Visit application submitted', d: '14 Nov 2026 · 14:05', m: 'By visitor via web' },
          { t: 'Approved', d: '14 Nov 2026 · 16:30', m: 'By <b>Sample Approver (HSE)</b>' },
          { t: 'QR pass scanned at guard post', d: '15 Nov 2026 · 09:28', m: 'By <b>Sample Guard</b>' },
          { t: 'Checked in', d: '15 Nov 2026 · 09:28', m: 'Visitor photo taken at the guard post' },
          { t: 'Checked out', d: '15 Nov 2026 · 11:40', m: 'By <b>Sample Guard</b>' }
        ] }
    };
    var coRef = null;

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

    /* ---- check-out (checked-in rows) ---- */
    function openCheckout(ref) {
      coRef = ref;
      var v = VISITS[ref] || { visitor: '—', date: '', checkedIn: '—', window: '—' };
      $('#co-ref').textContent = ref;
      $('#co-visitor').textContent = v.visitor;
      $('#co-in').textContent = (v.date ? v.date + ' · ' : '') + v.checkedIn;
      $('#co-window').textContent = v.window;
      coModal.classList.remove('hidden');
      $('#btn-timeout').focus();
    }
    function closeCheckout() { coModal.classList.add('hidden'); }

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
      // TODO(integration): POST /api/guard/checkout — close the visit,
      // move it to history with its full chronology + photos.
      var v = VISITS[coRef] || { visitor: 'Visitor' };
      closeCheckout();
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
      $('#guard-modal-msg').innerHTML = 'Visit <b>' + coRef + '</b> closed — <b>' + v.visitor + '</b> checked out.';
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
      { ref: 'KUNCI-DEMO-004', date: '2026-11-17', disp: '17 Nov 2026', visitor: 'Ravi a/l Sample', org: 'XYZ Works Sdn Bhd', purpose: 'Construction', loc: 'WTP Congok', window: '08:00 – 17:00', checkedIn: '08:12', checkedOut: '16:48',
        events: [
          { t: 'Visit application submitted', d: '16 Nov 2026 · 15:20', m: 'By visitor via web' },
          { t: 'Approved', d: '16 Nov 2026 · 17:02', m: 'By <b>Sample Approver (Engineering)</b>' },
          { t: 'QR pass scanned at guard post', d: '17 Nov 2026 · 08:12', m: 'By <b>Sample Guard</b>' },
          { t: 'Checked in', d: '17 Nov 2026 · 08:12', m: 'Vehicle photo taken at the guard post' },
          { t: 'Checked out', d: '17 Nov 2026 · 16:48', m: 'By <b>Sample Guard</b>' }
        ] },
      { ref: 'KUNCI-DEMO-003', date: '2026-11-16', disp: '16 Nov 2026', visitor: 'Aisyah binti Sample', org: 'FMD Office, HQ', purpose: 'Document drop-off', loc: 'HQ Johor Bahru', window: '10:00 – 11:00', checkedIn: '10:05', checkedOut: '10:52',
        events: [
          { t: 'Visit application submitted', d: '15 Nov 2026 · 09:40', m: 'By visitor via web' },
          { t: 'Approved', d: '15 Nov 2026 · 11:15', m: 'By <b>Sample Staff D (HR)</b> (delegated)' },
          { t: 'QR pass scanned at guard post', d: '16 Nov 2026 · 10:05', m: 'By <b>Sample Guard</b>' },
          { t: 'Checked in', d: '16 Nov 2026 · 10:05', m: 'Vehicle photo taken at the guard post' },
          { t: 'Checked out', d: '16 Nov 2026 · 10:52', m: 'By <b>Sample Guard</b>' }
        ] },
      { ref: 'KUNCI-DEMO-002', date: '2026-11-15', disp: '15 Nov 2026', visitor: 'Lim Wei Sample', org: 'Depot Senai', purpose: 'Meeting', loc: 'Depot Senai', window: '09:30 – 11:30', checkedIn: '09:28', checkedOut: '11:40',
        events: [
          { t: 'Visit application submitted', d: '14 Nov 2026 · 14:05', m: 'By visitor via web' },
          { t: 'Approved', d: '14 Nov 2026 · 16:30', m: 'By <b>Sample Approver (HSE)</b>' },
          { t: 'QR pass scanned at guard post', d: '15 Nov 2026 · 09:28', m: 'By <b>Sample Guard</b>' },
          { t: 'Checked in', d: '15 Nov 2026 · 09:28', m: 'Vehicle photo taken at the guard post' },
          { t: 'Checked out', d: '15 Nov 2026 · 11:40', m: 'By <b>Sample Guard</b>' }
        ] },
      { ref: 'KUNCI-DEMO-006', date: '2026-11-12', disp: '12 Nov 2026', visitor: 'Kavitha a/p Sample', org: 'Agency Johor Bahru', purpose: 'Meeting', loc: 'Agency Johor Bahru', window: '09:00 – 10:30', checkedIn: '09:02', checkedOut: '10:35',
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
        loc: 'WTP Sg Layang · LRA/WTP', when: '02 Dec 2026 · 09:00 – 12:00',
        requested: '30 Nov 2026', time: '09:00 – 12:00'
      },
      'KUNCI-DEMO-011': {
        visitor: 'Tan Weng Choon', org: 'ABC Construction Sdn Bhd',
        type: 'Contractor — ABC Construction Sdn Bhd', mykad: '000000-00-0001',
        host: 'me (Operations)', purpose: 'Contractor site visit',
        loc: 'WTP Semangar · LRA/WTP', when: '03 Dec 2026 · 14:00 – 17:00',
        requested: '29 Nov 2026', time: '14:00 – 17:00'
      },
      'KUNCI-DEMO-012': {
        visitor: 'Siti Rahmah binti Omar', org: 'Jabatan Kerja Raya',
        type: 'Government — Jabatan Kerja Raya', mykad: '000000-00-0002',
        host: 'me (Operations)', purpose: 'Government — agency / department visit',
        loc: 'HQ Johor Bahru · HQ', when: '04 Dec 2026 · 10:00 – 11:00',
        requested: '28 Nov 2026', time: '10:00 – 11:00'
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
    function openRequestDetail(ref) {
      rqRef = ref;
      var v = REQUESTS[ref] || {};
      $('#rq-ref').textContent = ref;
      $('#rq-visitor').textContent = (v.visitor || '—') + (v.org ? ' · ' + v.org : '');
      $('#rq-type').textContent = v.type || '—';
      $('#rq-mykad').textContent = v.mykad || '—';
      $('#rq-host').textContent = v.host || '—';
      $('#rq-purpose').textContent = v.purpose || '—';
      $('#rq-loc').textContent = v.loc || '—';
      $('#rq-when').textContent = v.when || '—';
      $('#rq-requested').textContent = v.requested || '—';
      rqModal.classList.remove('hidden');
      $('#request-modal-close').focus();
    }
    function closeRequestDetail() { rqModal.classList.add('hidden'); }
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
        var row = $('.visit-row[data-req="' + ref + '"]');
        if (row) row.remove();
      });
      if (approveTargets.length === 1) {
        var v = REQUESTS[approveTargets[0]] || { visitor: 'Visitor', when: '—' };
        $('#staff-modal-title').textContent = 'Approved';
        $('#staff-modal-msg').innerHTML = 'Application <b>' + approveTargets[0] + '</b> approved — <b>' + v.visitor + '</b> will receive the QR pass by email for ' + v.when + '.';
      } else {
        $('#staff-modal-title').textContent = 'Approved';
        $('#staff-modal-msg').innerHTML = '<b>' + approveTargets.length + '</b> applications approved — each visitor will receive their QR pass by email.';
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
    }
    $$('.req-check').forEach(function (cb) {
      cb.addEventListener('change', refreshBulkBar);
    });
    $('#bulk-select-all').addEventListener('click', function () {
      $$('.req-check').forEach(function (cb) { cb.checked = true; });
      refreshBulkBar();
    });
    $('#bulk-clear').addEventListener('click', function () {
      $$('.req-check').forEach(function (cb) { cb.checked = false; });
      refreshBulkBar();
    });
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
        var row = $('.visit-row[data-req="' + ref + '"]');
        if (row) row.remove();
      });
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
    var SV_VISITS = [
      { ref: 'KUNCI-DEMO-010', date: '2026-12-02', disp: '02 Dec 2026', visitor: 'Nurul Aina binti Hassan', org: 'SMK Taman Universiti 2', type: 'School / University visit', host: 'me (Operations)', purpose: 'School / University visit', loc: 'WTP Sg Layang', time: '09:00 – 12:00', status: 'pending' },
      { ref: 'KUNCI-DEMO-011', date: '2026-12-03', disp: '03 Dec 2026', visitor: 'Tan Weng Choon', org: 'ABC Construction Sdn Bhd', type: 'Contractor', host: 'me (Operations)', purpose: 'Contractor site visit', loc: 'WTP Semangar', time: '14:00 – 17:00', status: 'pending' },
      { ref: 'KUNCI-DEMO-012', date: '2026-12-04', disp: '04 Dec 2026', visitor: 'Siti Rahmah binti Omar', org: 'Jabatan Kerja Raya', type: 'Government', host: 'me (Operations)', purpose: 'Agency / department visit', loc: 'HQ Johor Bahru', time: '10:00 – 11:00', status: 'pending' },
      { ref: 'KUNCI-DEMO-013', date: '2026-12-01', disp: '01 Dec 2026', visitor: 'Faizal bin Karim', org: 'Ranhill Utilities', type: 'SAJ / Group', host: 'me (Operations)', purpose: 'Meeting', loc: 'HQ Johor Bahru', time: '09:00 – 10:30', status: 'approved' },
      { ref: 'KUNCI-DEMO-014', date: '2026-12-01', disp: '01 Dec 2026', visitor: 'Mei Ling Sample', org: 'Pump House Kulai', type: 'SAJ / Group', host: 'Sample Staff B (Engineering)', purpose: 'Site visit', loc: 'Pump House Kulai', time: '11:00 – 12:00', status: 'approved' },
      { ref: 'KUNCI-DEMO-001', date: '2026-12-01', disp: '01 Dec 2026', visitor: 'Sample Visitor', org: 'SMK Taman Universiti 2', type: 'School / University visit', host: 'Sample Approver (Operations)', purpose: 'Meeting', loc: 'WTP Sg Layang', time: '09:00 – 12:00', status: 'checkedin', checkedIn: '09:04' },
      { ref: 'KUNCI-DEMO-008', date: '2026-11-30', disp: '30 Nov 2026', visitor: 'Chong Mei Sample', org: 'Depot Parit Raja', type: 'Contractor', host: 'Sample Staff C (Finance)', purpose: 'Document drop-off', loc: 'Depot Parit Raja', time: '10:00 – 11:00', status: 'checkedin', checkedIn: '10:22' },
      { ref: 'KUNCI-DEMO-004', date: '2026-11-17', disp: '17 Nov 2026', visitor: 'Ravi a/l Sample', org: 'XYZ Works Sdn Bhd', type: 'Contractor', host: 'Sample Approver (Engineering)', purpose: 'Construction', loc: 'WTP Congok', time: '08:00 – 17:00', status: 'completed', checkedIn: '08:12', checkedOut: '16:48' },
      { ref: 'KUNCI-DEMO-003', date: '2026-11-16', disp: '16 Nov 2026', visitor: 'Aisyah binti Sample', org: 'FMD Office, HQ', type: 'Government', host: 'Sample Staff D (HR)', purpose: 'Document drop-off', loc: 'HQ Johor Bahru', time: '10:00 – 11:00', status: 'completed', checkedIn: '10:05', checkedOut: '10:52' },
      { ref: 'KUNCI-DEMO-002', date: '2026-11-15', disp: '15 Nov 2026', visitor: 'Lim Wei Sample', org: 'Depot Senai', type: 'SAJ / Group', host: 'Sample Approver (HSE)', purpose: 'Meeting', loc: 'Depot Senai', time: '09:30 – 11:30', status: 'completed', checkedIn: '09:28', checkedOut: '11:40' },
      { ref: 'KUNCI-DEMO-009', date: '2026-11-10', disp: '10 Nov 2026', visitor: 'Gopal a/l Sample', org: 'Agency Batu Pahat', type: 'Government', host: 'me (Operations)', purpose: 'Site visit', loc: 'Agency Batu Pahat', time: '11:00 – 13:00', status: 'rejected', remark: 'Visit window clashes with scheduled maintenance' },
      { ref: 'KUNCI-DEMO-005', date: '2026-11-08', disp: '08 Nov 2026', visitor: 'Wan Ahmad Sample', org: 'Agency Johor Bahru', type: 'Government', host: 'me (Operations)', purpose: 'Meeting', loc: 'Agency Johor Bahru', time: '15:00 – 16:00', status: 'rejected', remark: 'Incomplete supporting documents' }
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
      $('#svd-loc').textContent = v.loc;
      $('#svd-when').textContent = v.disp + ' · ' + v.time;
      $('#svd-in').textContent = v.checkedIn || '—';
      $('#svd-out').textContent = v.checkedOut || '—';
      $('#svd-remark').textContent = v.remark || '—';
      svdModal.classList.remove('hidden');
      $('#sv-detail-close').focus();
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
