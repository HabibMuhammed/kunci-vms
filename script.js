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

  /* ---------------- shared helpers ---------------- */
  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };
  var toastsEl = $('#toasts');
  /* the working-prototype API layer (api.js) — pages use either name */
  var API = window.KUNCI_API || null;
  /* Sasaran Tinggi shield glyph — shared by approvals, workflow,
     configuration and guard pages */
  var ST_SHIELD2 = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/></svg>';
  function stTag2() {
    return '<span class="st-tag" title="Sasaran Tinggi — high-security location, requires two approvers">' + ST_SHIELD2 + 'Sasaran Tinggi</span>';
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
    // working prototype: end the server session, then back to login
    if (window.KUNCI_API) window.KUNCI_API.signOut();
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
     Working prototype: no OAuth — the picked role signs in as its
     Abu activity account on the local server. Any role can then be
     exercised end-to-end (new visit → approvals → guard).
     ============================================================ */
  if (document.body.contains($('#step-role'))) {

    var currentRole = 'visitor';
    var STAFF_TIERS = { staff: 'staff', approver2: 'approver2', systemadmin: 'systemadmin', superadmin: 'superadmin' };
    var ROLE_TEXT = {
      visitor:     { sub: 'Continue to your visitor account.', account: 'Abu Visitor' },
      staff:       { sub: 'Continue as the approver.', account: 'Abu Approver 1' },
      approver2:   { sub: 'Continue as the second approver.', account: 'Abu Approver 2' },
      systemadmin: { sub: 'Continue as the system admin.', account: 'Abu System Admin' },
      superadmin:  { sub: 'Continue as the super admin.', account: 'Abu Super Admin' },
      guard:       { sub: 'Continue to the guard post.', account: 'Abu Guard' }
    };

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
        // Internal staff: pick the approver tier first
        if (currentRole === 'internalstaff') { showStep('step-staff-tier'); return; }
        $('#signin-sub').textContent = ROLE_TEXT[currentRole].sub;
        $('#signin-account').textContent = 'Prototype account: ' + ROLE_TEXT[currentRole].account + ' — every role is usable in this prototype.';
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

    /* auth sub-views: staff gets its own card; others the shared one */
    var authViews = {
      signin: $('#auth-signin'),
      'signin-staff': $('#auth-signin-staff')
    };
    function switchAuth(name) {
      Object.keys(authViews).forEach(function (k) { authViews[k].classList.toggle('hidden', k !== name); });
      animateIn(authViews[name]);
    }
    // login-page helpdesk links → helpdesk ticket modal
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
        window.KUNCI_API.post('/api/tickets', { email: email.value.trim(), detail: detail.value.trim() })
          .then(function (d) {
            $('#hd-modal-ref').textContent = d.ref;
            $('#hd-modal-done').classList.remove('hidden');
            detail.value = '';
            toast('Ticket submitted — admin will follow up by email', 'ok');
          })
          .catch(function (e) { toast(e.message, 'err'); });
      });
    }

    /* HERO PADLOCK — swing the shackle open on sign-in. */
    function playUnlock() {
      var padlocks = ['#padlock-hero', '#padlock-hero-mobile']
        .map(function (sel) { return $(sel); })
        .filter(Boolean);
      if (!padlocks.length) return Promise.resolve();
      padlocks.forEach(function (padlock) {
        padlock.classList.add('padlock-open');
        padlock.classList.add('padlock-unlocking');
      });
      var done = new Promise(function (resolve) { setTimeout(resolve, 800); });
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        return Promise.resolve();
      }
      return done;
    }

    /* busy state for auth buttons */
    function setAuthBusy(btn, busy) {
      if (!btn) return;
      if (busy) {
        btn.dataset.label = btn.innerHTML;
        btn.innerHTML = '<span class="spin" aria-hidden="true"></span>Signing in…';
      } else if (btn.dataset.label) {
        btn.innerHTML = btn.dataset.label;
      }
    }

    /* marks the post-sign-in entry: the first page shows its skeleton
       buffer while it loads */
    function markSignedIn() {
      try {
        sessionStorage.setItem('kunci-signed-in', '1');
        sessionStorage.removeItem('kunci-nav-shown');
      } catch (e) {}
    }

    function doSignIn(btn, roleKey, dest) {
      btn.disabled = true; btn.setAttribute('aria-busy', 'true');
      setAuthBusy(btn, true);
      window.KUNCI_API.signIn(roleKey).then(function () {
        setAuthBusy(btn, false);
        btn.disabled = false; btn.setAttribute('aria-busy', 'false');
        try { sessionStorage.setItem('kunci-staff-tier', STAFF_TIERS[roleKey] || 'staff'); } catch (e) {}
        playUnlock().then(function () {
          markSignedIn();
          window.location.href = dest;
        });
      }).catch(function (e) {
        setAuthBusy(btn, false);
        btn.disabled = false; btn.removeAttribute('aria-busy');
        toast('Sign-in failed — ' + e.message + '. Is server.py running?', 'err');
      });
    }

    /* GOOGLE/SHARED SIGN IN (Visitor / Guard) */
    var btnGoogle = $('#btn-google');
    if (btnGoogle) {
      btnGoogle.addEventListener('click', function () {
        doSignIn(btnGoogle, currentRole,
          currentRole === 'guard' ? 'guard-checkin.html' : 'visitor-dashboard.html');
      });
    }

    /* STAFF SIGN IN (Approver 1 / System Admin / Super Admin) */
    var btnEntra = $('#btn-entra');
    if (btnEntra) {
      btnEntra.addEventListener('click', function () {
        doSignIn(btnEntra, STAFF_TIERS[currentRole] || currentRole, 'staff-dashboard.html');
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
      'superadmin-guards.html':  { nav: 'superadmin-guards', shell: 'staff' },
      'superadmin-workflow.html': { nav: 'superadmin-workflow', shell: 'staff' },
      'superadmin-configuration.html': { nav: 'superadmin-configuration', shell: 'staff' },
      'admin-tickets.html':     { nav: 'admin-tickets', shell: 'staff' },
      'admin-audit.html':       { nav: 'admin-audit', shell: 'staff' },
      'helpdesk.html':          { nav: null, shell: 'helpdesk' } // role-aware below
    };
    var thisFile = (location.pathname.split('/').pop() || 'visitor-dashboard.html');
    var page = PAGE_NAV[thisFile] || { nav: 'dashboard', shell: 'visitor' };
    /* Approval Workflow is shared by both admin sections: the active
       nav id follows the section the user entered from (sessionStorage
       nav-section memory set by the sidebar click), defaulting to the
       Super Admin copy on direct entry — same rule as the Audit Log. */
    if (thisFile === 'superadmin-workflow.html') {
      var wfFrom = null;
      try { wfFrom = sessionStorage.getItem('kunci-nav-section'); } catch (e) {}
      page.nav = wfFrom === 'system' ? 'systemadmin-workflow' : 'superadmin-workflow';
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

    /* My Account (visitor + staff pages) — prefilled from the signed-in
       session; saving updates the local database user record. */
    function accountInit() {
      if (!$('#ac-name')) return;
      API.me().then(function (me) {
        if (!me) { window.location.href = 'login.html'; return; }
        $('#ac-name').value = me.name || '';
        if ($('#ac-email')) $('#ac-email').value = me.email || '';
        if ($('#ac-tel')) $('#ac-tel').value = me.tel || '';
        if ($('#ac-mykad')) $('#ac-mykad').value = '000000-00-0000';
      }).catch(function () { window.location.href = 'login.html'; });
    }
    function accountSave() {
      var fields = [
        { el: $('#ac-name'), test: function (v) { return v.trim().length >= 2; } }
      ];
      if ($('#ac-tel')) fields.push({ el: $('#ac-tel'), test: function (v) { return v.trim().length >= 7; } });
      var bad = null;
      fields.forEach(function (x) { var f = x.el.closest('.field'); if (f) clearInvalid(f); });
      fields.forEach(function (x) {
        if (!bad && !x.test(x.el.value)) { bad = x; var f = x.el.closest('.field'); if (f) markInvalid(f, x.el); }
      });
      if (bad) { toast('Please complete the highlighted fields', 'err'); return; }
      API.me().then(function (me) {
        return API.patch('/api/users/' + encodeURIComponent(me.id),
            { name: $('#ac-name').value.trim(), tel: $('#ac-tel') ? $('#ac-tel').value.trim() : undefined });
      }).then(function () {
        toast('Account changes saved', 'ok');
        return API.me(true);
      }).catch(function (e) { toast(e.message, 'err'); });
    }
    var saveBtn = $('#btn-save-account');
    if (saveBtn) { saveBtn.addEventListener('click', accountSave); accountInit(); }
    var staffSaveBtn = $('#btn-save-staff-account');
    if (staffSaveBtn) { staffSaveBtn.addEventListener('click', accountSave); accountInit(); }

    /* Helpdesk ticket (helpdesk.html) */
    var hdBtn = $('#btn-helpdesk');
    if (hdBtn) hdBtn.addEventListener('click', function () {
      if (!$('#hd-detail').value.trim()) { toast('Please describe your issue', 'err'); return; }
      API.post('/api/tickets', { detail: $('#hd-detail').value.trim() }).then(function (d) {
        toast('Ticket ' + d.ref + ' submitted — admin will follow up', 'ok');
        $('#hd-detail').value = '';
      }).catch(function (e) { toast(e.message, 'err'); });
    });
    /* Helpdesk tickets — super admin (admin-tickets.html).
       Working prototype: tickets live in db/vms.json via /api/tickets;
       resolving persists the remark + notifies the submitter. */
    var tkList = $('#tickets-body');
    if (tkList) {
      var TICKETS = [];
      var tkFilter = { q: '', sort: 'newest' };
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
          '<td class="t-meta">' + (t.submitted_disp || '') + resolverLine + '</td>' +
          '<td class="t-status">' + tkBadge(t) + '</td>' +
          '<td class="t-act"><div class="t-act-row">' +
            '<button type="button" class="btn btn-sm" data-ticket-detail>View details</button>' +
            (t.status === 'open' ? '<button type="button" class="btn btn-primary btn-sm" data-resolve-ticket="' + t.ref + '" data-resolve-email="' + t.email + '">Resolve</button>' : '') +
          '</div></td>' +
        '</tr>';
      }
      function tkApplyFilter() {
        var q = tkFilter.q.toLowerCase();
        var visible = TICKETS.filter(function (t) {
          if (q && (t.ref + ' ' + t.email + ' ' + t.detail).toLowerCase().indexOf(q) < 0) return false;
          return true;
        });
        visible.sort(function (a, b) {
          return tkFilter.sort === 'oldest'
            ? (a.submitted_at || '') < (b.submitted_at || '') ? -1 : 1
            : (a.submitted_at || '') > (b.submitted_at || '') ? -1 : 1;
        });
        tkList.innerHTML = visible.map(tkRow).join('') ||
          '<tr><td colspan="6" style="padding:14px; color:var(--k-ink-3); font-size:13px">No tickets match the current filter.</td></tr>';
        var filtered = !!tkFilter.q;
        $('#tf-count').textContent = 'Showing ' + visible.length + ' of ' + TICKETS.length + ' tickets' +
          (filtered ? ' (filtered)' : '');
      }
      function tkReload() {
        return API.get('/api/tickets').then(function (d) {
          TICKETS = d.tickets || [];
          tkApplyFilter();
        });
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

      /* view details — rows re-render, so delegate */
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
        $('#tk-submitted').textContent = t.submitted_disp || '—';
        $('#tk-resolvedat').textContent = t.resolved_disp || '—';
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

      /* resolve — modal with optional remark */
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
        var remark = $('#rs-remark').value.trim();
        API.post('/api/tickets/' + encodeURIComponent(rsRef) + '/resolve', { remark: remark })
          .then(function () {
            closeResolve();
            tkReload();
            toast('Ticket ' + rsRef + ' resolved — ' + rsEmail + ' will be notified' + (remark ? ' with your remark' : ''), 'ok');
          }).catch(function (e) { toast(e.message, 'err'); });
      });

      tkReload();
    }

    /* Audit log — system admin (admin-audit.html). Working prototype:
       events come from db/vms.json (audit_logs), with search,
       date-range filter, action chips, sort and CSV export. */
    var afBody = $('#af-body');
    if (afBody) {
      var AUDIT_EVENTS = [];
      var afFilter = { q: '', from: '', to: '', actions: [], sort: 'newest' };
      var afVisible = [];

      function afRow(ev) {
        return '<tr data-date="' + (ev.ts || '').split('T')[0] + '">' +
          '<td class="t-meta">' + (ev.ts_disp || '—') + '</td>' +
          '<td>' + (ev.actor || '—') + '</td>' +
          '<td>' + (ev.action === 'approved' ? 'Visit approved' :
                    ev.action === 'rejected' ? 'Visit rejected' :
                    ev.action === 'checkin' ? 'Visitor checked in' :
                    ev.action === 'checkout' ? 'Visitor checked out' :
                    ev.action === 'ticket' ? 'Helpdesk ticket' :
                    ev.action === 'role' ? 'Configuration / role change' :
                    ev.action === 'submitted' ? 'Visit submitted' : ev.action) + '</td>' +
          '<td class="t-meta">' + (ev.detail || '') + '</td>' +
        '</tr>';
      }
      function afApplyFilter() {
        var q = afFilter.q.toLowerCase();
        afVisible = AUDIT_EVENTS.filter(function (ev) {
          var date = (ev.ts || '').split('T')[0];
          if (q && (ev.actor + ' ' + ev.action + ' ' + ev.detail).toLowerCase().indexOf(q) < 0) return false;
          if (afFilter.from && date < afFilter.from) return false;
          if (afFilter.to && date > afFilter.to) return false;
          if (afFilter.actions.length && afFilter.actions.indexOf(ev.action) < 0) return false;
          return true;
        });
        afVisible.sort(function (a, b) {
          return afFilter.sort === 'oldest' ? a.log_id - b.log_id : b.log_id - a.log_id;
        });
        afBody.innerHTML = afVisible.map(afRow).join('') ||
          '<tr><td colspan="4" style="padding:14px; color:var(--k-ink-3); font-size:13px">No audit events match the current filter.</td></tr>';
        var filtered = !!(afFilter.q || afFilter.from || afFilter.to || afFilter.actions.length);
        $('#af-count').textContent = 'Showing ' + afVisible.length + ' of ' + AUDIT_EVENTS.length + ' events' +
          (filtered ? ' (filtered)' : '');
      }
      function afReload() {
        return API.get('/api/audit').then(function (d) {
          AUDIT_EVENTS = d.logs || [];
          afApplyFilter();
        });
      }

      $('#af-search').addEventListener('input', function () { afFilter.q = this.value.trim(); afApplyFilter(); });
      $('#af-from').addEventListener('change', function () { afFilter.from = this.value; afApplyFilter(); });
      $('#af-to').addEventListener('change', function () { afFilter.to = this.value; afApplyFilter(); });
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

      $('#btn-audit-export').addEventListener('click', function () {
        var HEAD = ['Timestamp', 'Actor', 'Action', 'Detail'];
        function cell(v) {
          v = String(v == null ? '' : v);
          return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
        }
        var lines = [HEAD.join(',')];
        afVisible.forEach(function (ev) {
          lines.push([ev.ts_disp, ev.actor, ev.action, ev.detail].map(cell).join(','));
        });
        var blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
        var a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = 'kunci-audit-log-' + new Date().toISOString().slice(0, 10) + '.csv';
        document.body.appendChild(a);
        a.click();
        a.remove();
        toast('Exported ' + afVisible.length + ' audit event(s) to CSV', 'ok');
      });

      afReload();
    }

    /* User Management — system admin (systemadmin-users.html).
       Working prototype: the staff roster comes from /api/users; only
       the Approver checkbox is editable here (Admin / S. Admin are
       read-only) and toggling persists via /api/users/<id>. */
    var dfList = $('#delegation-list');
    if (dfList) {
      var dfFilter = { q: '', dept: '' };
      function dfRow(u) {
        return '<div class="user-row" data-staff="' + u.id + '" data-name="' + u.name + '" data-email="' + u.email + '" data-dept="' + (u.dept || '') + '">' +
          '<div class="ur-line1">' +
            '<span class="ur-name">' + u.name + '</span>' +
            '<span class="ur-email">' + u.email + '</span>' +
            '<span class="ur-dept">' + (u.dept || '—') + '</span>' +
          '</div>' +
          '<div class="ur-line2">' +
            '<label class="check ur-priv"><input type="checkbox" data-priv="approver"' + (u.flags.approver ? ' checked' : '') + '><span>Approver</span></label>' +
            '<label class="check ur-priv ur-priv-ro" title="Managed by a super admin — read-only"><input type="checkbox" data-priv="admin" disabled><span>Admin</span></label>' +
            '<label class="check ur-priv ur-priv-ro" title="Super admin flag is fixed for the prototype accounts"><input type="checkbox" data-priv="superadmin"' + (u.flags.superadmin ? ' checked' : '') + ' disabled><span>S. Admin</span></label>' +
          '</div>' +
        '</div>';
      }
      function dfApplyFilter() {
        var q = dfFilter.q.toLowerCase();
        var rows = $$('#delegation-list .user-row[data-staff]').filter(function (row) {
          var hay = ((row.getAttribute('data-name') || '') + ' ' + (row.getAttribute('data-email') || '') + ' ' + (row.getAttribute('data-dept') || '')).toLowerCase();
          if (q && hay.indexOf(q) < 0) return false;
          if (dfFilter.dept && row.getAttribute('data-dept') !== dfFilter.dept) return false;
          return true;
        });
        $$('#delegation-list .user-row[data-staff]').forEach(function (row) {
          row.style.display = rows.indexOf(row) >= 0 ? '' : 'none';
        });
        var filtered = !!(dfFilter.q || dfFilter.dept);
        $('#df-count').textContent = 'Showing ' + rows.length + ' of ' + $$('#delegation-list .user-row[data-staff]').length + ' staff' +
          (filtered ? ' (filtered)' : '');
      }
      function dfReload() {
        return API.get('/api/users').then(function (d) {
          dfList.innerHTML = (d.users || []).map(dfRow).join('');
          dfApplyFilter();
        });
      }
      $('#df-search').addEventListener('input', function () { dfFilter.q = this.value.trim(); dfApplyFilter(); });
      $('#df-dept').addEventListener('change', function () { dfFilter.dept = this.value; dfApplyFilter(); });
      $('#df-clear').addEventListener('click', function () {
        dfFilter = { q: '', dept: '' };
        $('#df-search').value = ''; $('#df-dept').value = '';
        dfApplyFilter();
        toast('Filters cleared', 'info');
      });
      dfList.addEventListener('change', function (e) {
        var box = e.target;
        if (!box.matches || !box.matches('input[type="checkbox"][data-priv="approver"]')) return;
        var row = box.closest('.user-row');
        var uid = row.getAttribute('data-staff');
        API.patch('/api/users/' + encodeURIComponent(uid), { approver: box.checked })
          .then(function () {
            toast('Approver ' + (box.checked ? 'granted to ' : 'removed from ') + row.getAttribute('data-name'), 'ok');
          }).catch(function (e) { toast(e.message, 'err'); });
      });
      dfReload();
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
        // persist to db (super admin flag is fixed on the Abu accounts)
        API.patch('/api/users/' + encodeURIComponent(row.getAttribute('data-user')),
            { approver: privs.approver, admin: privs.admin })
          .catch(function (e) { toast(e.message, 'err'); });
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
        API.post('/api/users', { name: name.value.trim(), email: email.value.trim(), dept: dept.value })
          .then(function () {
            closeAddUser();
            ufReload();
            toast('User added — ' + name.value.trim() + ' can now sign in', 'ok');
          }).catch(function (e) { toast(e.message, 'err'); });
      });

      /* render the roster from the server (privilege checkboxes reflect
         the stored flags; tier coherence enforced server-side) */
      function ufUserRow(u) {
        return '<div class="user-row" data-user="' + u.id + '" data-name="' + u.name + '" data-email="' + u.email + '" data-dept="' + (u.dept || '') + '">' +
          '<div class="ur-line1">' +
            '<span class="ur-name">' + u.name + '</span>' +
            '<span class="ur-email">' + u.email + '</span>' +
            '<span class="ur-dept">' + (u.dept || '—') + '</span>' +
          '</div>' +
          '<div class="ur-line2">' +
            '<label class="check ur-priv"><input type="checkbox" data-priv="approver"' + (u.flags.approver ? ' checked' : '') + '><span>Approver</span></label>' +
            '<label class="check ur-priv"><input type="checkbox" data-priv="admin"' + (u.flags.admin ? ' checked' : '') + '><span>Admin</span></label>' +
            '<label class="check ur-priv ur-priv-ro" title="Super admin flag is fixed for the prototype accounts"><input type="checkbox" data-priv="superadmin"' + (u.flags.superadmin ? ' checked' : '') + ' disabled><span>S. Admin</span></label>' +
          '</div>' +
        '</div>';
      }
      function ufReload() {
        return API.get('/api/users').then(function (d) {
          usersList.innerHTML = (d.users || []).map(ufUserRow).join('');
          ufApplyFilter();
        });
      }
      ufReload();
    }

    /* Guard Management — super admin (superadmin-guards.html).
       Working prototype: the roster lives in db/vms.json via
       /api/guards; "Assigned location" pickers read the server
       configuration. Manage Location edits the same configuration. */
    var guardsList = $('#guards-list');
    if (guardsList) {
      var gfFilter = { q: '', post: '' };
      var GF_LOCS = [];

      function gfLocOptions(selected) {
        return '<option value="">Select location</option>' +
          GF_LOCS.map(function (l) {
            return '<option' + (l.name === selected ? ' selected' : '') + '>' + l.name + '</option>';
          }).join('');
      }
      function gfPopulateLocFilter() {
        var cur = $('#gf-post').value;
        $('#gf-post').innerHTML = '<option value="">All locations</option>' +
          GF_LOCS.map(function (l) {
            return '<option' + (l.name === cur ? ' selected' : '') + '>' + l.name + '</option>';
          }).join('');
      }

      function guardRowHtml(g) {
        var duty = [g.loc].concat(g.extraLocs || []).filter(function (x) { return !!x; });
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

      function guardRenderRows() {
        return Promise.all([API.get('/api/guards'), API.config()]).then(function (rs) {
          var guards = rs[0].guards || [];
          GF_LOCS = rs[1].locations || [];
          guardsList.innerHTML = guards.map(guardRowHtml).join('') ||
            '<div class="user-row"><div class="ur-line1"><span class="ur-name">No guards yet — use Add guard.</span></div></div>';
          gfPopulateLocFilter();
          gfApplyFilter();
        });
      }

      /* ---- add guard ---- */
      var agModal = $('#addguard-modal');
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
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) { markInvalid($('#f-ag-email'), email); if (!bad) bad = email; }
        if (!post.value) { markInvalid($('#f-ag-post'), post); if (!bad) bad = post; }
        if (bad) { toast('Please complete the highlighted fields', 'err'); return; }
        API.post('/api/guards', { name: name.value.trim(), email: email.value.trim(), loc: post.value, extraLocs: [] })
          .then(function () {
            guardRenderRows();
            closeAddGuard();
            toast('Guard added — ' + name.value.trim() + ' can now sign in as guard at ' + post.value, 'ok');
          }).catch(function (e) { toast(e.message, 'err'); });
      });

      /* ---- edit guard ---- */
      var egModal = $('#editguard-modal');
      var pendingEdit = null;
      function closeEditGuard() { egModal.classList.add('hidden'); pendingEdit = null; }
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
      guardsList.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('.guard-edit') : null;
        if (!btn) return;
        pendingEdit = btn.closest('.user-row[data-guard]');
        if (!pendingEdit) return;
        clearInvalid($('#f-eg-email')); clearInvalid($('#f-eg-post'));
        $('#eg-name').value = pendingEdit.getAttribute('data-name') || '';
        $('#eg-email').value = pendingEdit.getAttribute('data-email') || '';
        $('#eg-post').innerHTML = gfLocOptions(pendingEdit.getAttribute('data-post'));
        $('#eg-add-locs').innerHTML = '';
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
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())) { markInvalid($('#f-eg-email'), email); bad = email; }
        if (!post.value) { markInvalid($('#f-eg-post'), post); if (!bad) bad = post; }
        var extras = $$('#eg-add-locs .eg-add-loc-select')
          .map(function (s) { return s.value; })
          .filter(function (v, i, arr) { return v && v !== post.value && arr.indexOf(v) === i; });
        if (bad) { toast('Please complete the highlighted fields', 'err'); return; }
        API.patch('/api/guards/' + encodeURIComponent(pendingEdit.getAttribute('data-guard')),
            { name: $('#eg-name').value.trim(), email: email.value.trim(), loc: post.value, extraLocs: extras })
          .then(function () {
            guardRenderRows();
            closeEditGuard();
            toast('Guard updated — ' + pendingEdit.getAttribute('data-name'), 'ok');
          }).catch(function (e) { toast(e.message, 'err'); });
      });

      /* ---- remove guard ---- */
      var rgModal = $('#removeguard-modal');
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
          var id = pendingRemove.getAttribute('data-guard');
          var name = pendingRemove.getAttribute('data-name');
          API.del('/api/guards/' + encodeURIComponent(id)).then(function () {
            toast('Guard access removed — ' + name, 'ok');
            guardRenderRows();
          }).catch(function (e) { toast(e.message, 'err'); });
        }
        closeRemoveGuard();
      });

      /* ---- Manage Location — edits the server configuration ---- */
      var mlModal = $('#manageloc-modal');
      function closeManageLoc() { mlModal.classList.add('hidden'); }
      function mlFillDistricts(selDistrict) {
        $('#ml-district').innerHTML = '<option value="">Select district</option>' +
          (window.KUNCI_CFG_DISTRICTS || []).map(function (d) {
            return '<option' + (d === selDistrict ? ' selected' : '') + '>' + d + '</option>';
          }).join('');
      }
      $('#btn-manage-loc').addEventListener('click', function () {
        ['f-ml-name', 'f-ml-type', 'f-ml-district'].forEach(function (f) { clearInvalid($('#' + f)); });
        $('#ml-name').value = '';
        API.config(true).then(function (c) {
          window.KUNCI_CFG_DISTRICTS = c.district || [];
          $('#ml-type').innerHTML = '<option value="">Select type</option>' +
            (c.location_type || []).map(function (t) { return '<option>' + t + '</option>'; }).join('');
          $('#ml-type').value = '';
          mlFillDistricts('');
          $('#ml-st').checked = false;
          $('#ml-list').innerHTML = (c.locations || []).map(function (l, i) {
            var idx = i;
            return '<div class="user-row" data-ml="' + idx + '" data-ml-name="' + l.name + '">' +
              '<div class="ur-line1">' +
                '<span class="ur-name">' + l.name + (l.st ? ' ' + stTag2() : '') + '</span>' +
                '<span class="ur-dept">' + l.type + ' · ' + (l.district || '—') + '</span>' +
              '</div>' +
              '<div class="ur-line2">' +
                '<button type="button" class="btn btn-sm" data-ml-edit="' + idx + '">Modify</button>' +
                '<button type="button" class="btn btn-reject btn-sm" data-ml-del="' + idx + '">Remove</button>' +
              '</div>' +
            '</div>';
          }).join('') || '<div class="user-row"><span class="ur-name">No locations — add one below.</span></div>';
          mlModal.classList.remove('hidden');
          $('#ml-name').focus();
        });
      });
      var mlEditing = null;
      $('#ml-save').addEventListener('click', function () {
        var name = $('#ml-name'), type = $('#ml-type'), district = $('#ml-district');
        clearInvalid($('#f-ml-name')); clearInvalid($('#f-ml-type')); clearInvalid($('#f-ml-district'));
        var bad = false;
        if (name.value.trim().length < 2) { markInvalid($('#f-ml-name'), name); bad = true; }
        if (!type.value) { markInvalid($('#f-ml-type'), type); bad = true; }
        if (!district.value) { markInvalid($('#f-ml-district'), district); bad = true; }
        if (bad) { toast('Please complete the highlighted fields', 'err'); return; }
        var payload = {
          name: name.value.trim(),
          type: type.value,
          district: district.value,
          st: $('#ml-st').checked
        };
        var p = mlEditing
          ? API.patch('/api/config/location', Object.assign({ old: mlEditing }, payload))
          : API.post('/api/config/location', payload);
        p.then(function () {
          toast((mlEditing ? 'Location saved — ' : 'Location added — ') + payload.name, 'ok');
          mlEditing = null;
          $('#ml-save').textContent = 'Add location';
          $('#ml-editor-title').textContent = 'Add a location';
          $('#ml-name').value = ''; $('#ml-type').value = ''; $('#ml-st').checked = false;
          mlFillDistricts('');
          guardRenderRows();
        }).catch(function (e) { toast(e.message, 'err'); });
      });
      $('#ml-list').addEventListener('click', function (e) {
        var editBtn = e.target.closest ? e.target.closest('[data-ml-edit]') : null;
        if (editBtn) {
          var row = editBtn.closest('.user-row');
          mlEditing = row.getAttribute('data-ml-name');
          $('#ml-editor-title').textContent = 'Modify — ' + mlEditing;
          $('#ml-save').textContent = 'Save changes';
          $('#ml-name').value = mlEditing;
          var l = GF_LOCS.filter(function (x) { return x.name === mlEditing; })[0] || {};
          $('#ml-type').value = l.type || '';
          mlFillDistricts(l.district || '');
          $('#ml-st').checked = !!l.st;
          $('#ml-name').focus();
          return;
        }
        var delBtn = e.target.closest ? e.target.closest('[data-ml-del]') : null;
        if (delBtn) {
          var name = delBtn.closest('.user-row').getAttribute('data-ml-name');
          API.del('/api/config/location', { name: name }).then(function () {
            toast(name + ' removed', 'ok');
            guardRenderRows();
            delBtn.closest('.user-row').remove();
          }).catch(function (e) { toast(e.message, 'err'); });
        }
      });
      $('#ml-close').addEventListener('click', closeManageLoc);
      mlModal.addEventListener('click', function (e) { if (e.target === mlModal) closeManageLoc(); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !mlModal.classList.contains('hidden')) closeManageLoc();
      });

      guardRenderRows();
    }

    /* Configuration — super admin (superadmin-configuration.html).
       Working prototype: the reference lists live in db/vms.json and
       are edited through the /api/config endpoints. Chip tabs switch
       lists; add / rename / remove hit the server; reorder persists. */
    var cfgBody = $('#cfg-body');
    if (cfgBody) {
      var CFG_LISTS = null;
      var cfgList = null;
      var cfgEditIdx = -1, cfgDelIdx = -1;
      var cfgAddModal = $('#cfg-add-modal'), cfgEditModal = $('#cfg-edit-modal'), cfgDelModal = $('#cfg-del-modal');
      var cfgDragSrc = -1;

      function cfgRefreshLists(c) {
        CFG_LISTS = {
          'loc-type':   { label: 'Type of Location', items: (c.location_type || []).slice(), plain: true },
          'district':   { label: 'District', items: (c.district || []).slice(), plain: true },
          'location':   { label: 'Location', items: (c.locations || []).map(function (l) {
            return { name: l.name, parent: l.type, district: l.district, st: !!l.st };
          }) },
          'department': { label: 'Department', items: (c.department || []).slice(), plain: true },
          'purpose':    { label: 'Purpose of Visit', items: (c.purpose || []).slice(), plain: true },
          'visit-type': { label: 'Type of Visitor', items: (c.visit_type || []).slice(), plain: true }
        };
      }

      function cfgIsLocation() { return cfgList === 'location'; }

      function cfgRender() {
        if (!cfgList || !CFG_LISTS) return;
        var list = CFG_LISTS[cfgList];
        $('#cfg-hint').textContent = list.label + ' — ' + list.items.length + ' item' + (list.items.length === 1 ? '' : 's') +
          (list.plain ? '. Drag the grip or use the arrows to reorder.' : '. Type of location · District per location.');
        $('#cfg-th-name').textContent = cfgIsLocation() ? 'Location' : list.label;
        $('#cfg-th-meta').textContent = cfgIsLocation() ? 'Type of location · District' : 'Used in';
        var rows = list.items.map(function (item, i) {
          var name = cfgIsLocation() ? item.name : item;
          var meta = cfgIsLocation()
            ? item.parent + ' · ' + (item.district || '—') + (item.st ? ' · ' + stTag2() : '')
            : (cfgList === 'purpose' ? 'Purpose dropdown (step 2)' :
              cfgList === 'department' ? 'Department dropdown (step 2)' :
              cfgList === 'district' ? 'District dropdown (step 2)' :
              cfgList === 'visit-type' ? 'Type of visitor dropdown (step 2)' :
              cfgList === 'loc-type' ? 'Type of location dropdown (step 2)' : 'Location dropdown (step 2)');
          return '<tr data-cfg-index="' + i + '" draggable="true">' +
            '<td class="cfg-cell"><span class="cfg-grip" title="Drag to reorder" aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="5" r="1.6"/><circle cx="15" cy="5" r="1.6"/><circle cx="9" cy="12" r="1.6"/><circle cx="15" cy="12" r="1.6"/><circle cx="9" cy="19" r="1.6"/><circle cx="15" cy="19" r="1.6"/></svg></span>' + name + (cfgIsLocation() && item.st ? ' ' + stTag2() : '') + '</td>' +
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
      }

      function cfgReload() {
        return API.config(true).then(function (c) {
          cfgRefreshLists(c);
          cfgRender();
        });
      }

      function cfgMove(from, to) {
        if (from === to || from < 0 || to < 0 || !CFG_LISTS) return;
        var items = CFG_LISTS[cfgList].items;
        if (from >= items.length || to >= items.length) return;
        var item = items[from];
        var name = cfgIsLocation() ? item.name : item;
        API.post('/api/config/' + cfgList + '/reorder', { from: from, to: to }).then(function () {
          return cfgReload();
        }).then(function () { toast(name + ' moved to position ' + (to + 1), 'ok'); })
          .catch(function (e) { toast(e.message, 'err'); });
      }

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

      /* HTML5 drag & drop on the table rows */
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

      /* ---- add ---- */
      function openCfgAdd() {
        if (!cfgList) { toast('Select a list first', 'err'); return; }
        clearInvalid($('#f-cfg-name')); clearInvalid($('#f-cfg-parent')); clearInvalid($('#f-cfg-district'));
        $('#cfg-input-name').value = '';
        $('#cfg-input-name').placeholder = cfgIsLocation() ? 'e.g. WTP Senai' : 'New ' + CFG_LISTS[cfgList].label.toLowerCase();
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
        $('#f-cfg-email').classList.add('hidden');
        $('#f-cfg-dept').classList.add('hidden');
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
        var bad = false;
        if (name.value.trim().length < 2) { markInvalid($('#f-cfg-name'), name); bad = true; }
        if (cfgIsLocation() && !parent.value) { markInvalid($('#f-cfg-parent'), parent); bad = true; }
        if (cfgIsLocation() && !district.value) { markInvalid($('#f-cfg-district'), district); bad = true; }
        if (bad) return;
        var payload = { name: name.value.trim() };
        if (cfgIsLocation()) {
          payload.type = parent.value;
          payload.district = district.value;
          payload.st = $('#cfg-input-add-st').checked;
        }
        API.post('/api/config/' + cfgList, payload).then(function () {
          closeCfgAdd();
          cfgReload();
          toast(payload.name + ' added to ' + CFG_LISTS[cfgList].label, 'ok');
        }).catch(function (e) { toast(e.message, 'err'); });
      });

      /* ---- rename / remove ---- */
      document.addEventListener('click', function (e) {
        var editBtn = e.target.closest ? e.target.closest('[data-cfg-edit]') : null;
        if (editBtn && CFG_LISTS) {
          cfgEditIdx = parseInt(editBtn.getAttribute('data-cfg-edit'), 10);
          var item = CFG_LISTS[cfgList].items[cfgEditIdx];
          $('#cfg-input-rename').value = cfgIsLocation() ? item.name : item;
          clearInvalid($('#f-cfg-rename'));
          $('#cfg-edit-title').textContent = 'Modify — ' + CFG_LISTS[cfgList].label;
          var parkWrap = $('#f-cfg-edit-park');
          var parkSel = $('#cfg-input-edit-park');
          var parkLabel = $('#cfg-edit-park-label');
          var parkSrc = null, parkCur = '';
          if (cfgList === 'district') {
            parkSrc = CFG_LISTS['loc-type'].items; parkCur = '';
            parkLabel.textContent = 'Parked under : Type of Location *';
          } else if (cfgIsLocation()) {
            parkSrc = CFG_LISTS['district'].items; parkCur = item.district || '';
            parkLabel.textContent = 'Parked under : District *';
          } else {
            parkSrc = null;
          }
          parkWrap.classList.toggle('hidden', !parkSrc);
          $('#f-cfg-edit-st').classList.toggle('hidden', !cfgIsLocation());
          if (parkSrc) {
            parkSel.innerHTML = '<option value="">Select</option>' +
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
        if (delBtn && CFG_LISTS) {
          cfgDelIdx = parseInt(delBtn.getAttribute('data-cfg-del'), 10);
          var dItem = CFG_LISTS[cfgList].items[cfgDelIdx];
          var dName = cfgIsLocation() ? dItem.name : dItem;
          $('#cfg-del-text').textContent = 'Remove "' + dName + '" from ' + CFG_LISTS[cfgList].label + '? This affects new visit applications.';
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
        var old = CFG_LISTS[cfgList].items[cfgEditIdx];
        var oldName = cfgIsLocation() ? old.name : old;
        var payload = { old: oldName, name: input.value.trim() };
        if (cfgIsLocation()) {
          payload.type = old.parent;
          payload.district = $('#cfg-input-edit-park').value || old.district;
          payload.st = $('#cfg-input-edit-st').checked;
        } else if (cfgList === 'district') {
          payload.district = oldName;
          payload.st = false;
        }
        API.patch('/api/config/' + cfgList, payload).then(function () {
          closeCfgEdit();
          cfgReload();
          toast('Saved — ' + payload.name, 'ok');
        }).catch(function (e) { toast(e.message, 'err'); });
      });
      function closeCfgDel() { cfgDelModal.classList.add('hidden'); }
      $('#cfg-del-close').addEventListener('click', closeCfgDel);
      $('#cfg-del-cancel').addEventListener('click', closeCfgDel);
      cfgDelModal.addEventListener('click', function (e) { if (e.target === cfgDelModal) closeCfgDel(); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !cfgDelModal.classList.contains('hidden')) closeCfgDel();
      });
      $('#cfg-del-ok').addEventListener('click', function () {
        var dTarget = CFG_LISTS[cfgList].items[cfgDelIdx];
        var dName = cfgIsLocation() ? dTarget.name : dTarget;
        API.del('/api/config/' + cfgList, { name: dName }).then(function () {
          closeCfgDel();
          cfgReload();
          toast(dName + ' removed', 'ok');
        }).catch(function (e) {
          closeCfgDel();
          cfgReload();
          toast(e.message, 'err');
        });
      });

      cfgList = 'loc-type';
      cfgReload();
    }

    /* ============================================================
       VISIT DETAIL + QR PASS modals — shared by the visitor and
       staff dashboards / My Visit lists. Data comes live from the
       server; the QR pass is a real scannable code encoding
       "KUNCI-VISIT:<ref>".
       ============================================================ */
    var dModal = $('#detail-modal');
    if (dModal) {
    function myDetailHtml(v) {
      var isRejected = v.status === 'rejected';
      var when = API.fmtDate(v.date_from) + (v.date_to && v.date_to !== v.date_from ? ' → ' + API.fmtDate(v.date_to) : '') +
        ' · ' + (v.time_from || '—') + ' – ' + (v.time_to || '—');
      var rows = [
        ['Visitor', v.visitor_name || '—'],
        ['Type of visitor', (v.type_of_visit || '—') + (v.type_specify ? ' — ' + v.type_specify : '')],
        ['Person to visit', (v.host || '—') + (v.dept ? ' (' + v.dept + ')' : '')],
        ['Purpose', v.purpose || '—'],
        ['Location', (v.location || '—') + ' · ' + (v.loc_type || '') + (v.st ? ' ' + stTag2() : '')],
        ['FROM date &amp; time', when],
      ];
      if (v.date_to && v.date_to !== v.date_from) rows.push(['TO date &amp; time', API.fmtDate(v.date_to)]);
      rows.push(['TO time', (v.time_to || '—')]);
      rows.push(['' + (isRejected ? 'Rejected by' : 'Approved by'), (isRejected ? (v.rejected_by || '—') : (v.approved_by || '—') + (v.approved_by_2 ? ' · Approver 2: ' + v.approved_by_2 : ''))]);
      rows.push(['Checked in', v.checked_in_disp || '—']);
      rows.push(['Checked out', v.checked_out_disp || '—']);
      if (v.remark) rows.push(['Remark', v.remark]);
      return '<dl class="review-dl" aria-label="Visit details">' +
        rows.map(function (r) { return '<dt>' + r[0] + '</dt><dd>' + r[1] + '</dd>'; }).join('') +
      '</dl>' + myChronologyHtml(v);
    }
    function myChronologyHtml(v) {
      var events = v.events || [];
      if (!events.length) return '';
      var items = events.map(function (ev, i) {
        var last = i === events.length - 1;
        return '<li class="' + (last ? 'done' : '') + '">' +
          '<div class="c-t">' + ev.label + '</div>' +
          '<div class="c-d">' + (ev.ts || 'Pending') + '</div>' +
          '<div class="c-m">' + (ev.by || '') + '</div>' +
        '</li>';
      }).join('');
      return '<div class="chrono-section" aria-label="Visit chronology">' +
        '<div class="chrono-h">Chronology</div>' +
        '<ol class="chrono">' + items + '</ol>' +
      '</div>';
    }
    function openDetail(title, v) {
      $('#detail-title').textContent = title;
      $('#detail-body').innerHTML = '<div style="margin-bottom:14px">' + API.statusBadge(v.status) + '</div>' + myDetailHtml(v);
      dModal.classList.remove('hidden');
      $('#detail-close').focus();
    }
    function closeDetail() { dModal.classList.add('hidden'); }
    $('#detail-close').addEventListener('click', closeDetail);
    dModal.addEventListener('click', function (e) { if (e.target === dModal) closeDetail(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !dModal.classList.contains('hidden')) closeDetail(); });
    $$('[data-detail]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var row = btn.closest('[data-visit]');
        var ref = row ? row.getAttribute('data-visit') : null;
        if (!ref) return;
        API.visit(ref).then(function (v) { openDetail('Visit details — ' + ref, v); })
          .catch(function (e) { toast(e.message, 'err'); });
      });
    });

    /* QR PASS — full-screen real QR code */
    var qrModal = $('#qr-modal');
    if (qrModal) {
      function openQrPass(ref, v) {
        $('#qr-modal-title').textContent = 'QR Pass';
        var when = API.fmtDate(v.date_from) + ' · ' + (v.time_from || '') + ' – ' + (v.time_to || '');
        $('#qr-modal-body').innerHTML =
          '<div class="qr-pass">' +
            '<div class="qr-ref-line">' + ref + '</div>' +
            '<div class="qr-stage">' +
              '<div class="qr-big" id="qr-code-stage" aria-label="QR pass code"></div>' +
              '<div class="qr-line"><b>' + (v.location || '—') + '</b> · ' + when + (v.st ? ' ' + stTag2() : '') + '</div>' +
              API.statusBadge('approved') +
              '<p class="qr-hint">Show this pass to the guard at the post for scanning.</p>' +
            '</div>' +
            '<div class="qr-details">' + myDetailHtml(v) + '</div>' +
          '</div>';
        qrModal.classList.remove('hidden');
        API.renderQr($('#qr-code-stage'), ref);
        $('#qr-modal-close').focus();
      }
      function closeQrPass() { qrModal.classList.add('hidden'); }
      $('#qr-modal-close').addEventListener('click', closeQrPass);
      qrModal.addEventListener('click', function (e) { if (e.target === qrModal) closeQrPass(); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !qrModal.classList.contains('hidden')) closeQrPass();
      });
      /* delegated: My Visit / dashboard rows render asynchronously */
      document.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('[data-qr]') : null;
        if (!btn) return;
        var row = btn.closest('[data-visit]');
        var ref = row ? row.getAttribute('data-visit') : null;
        if (!ref) return;
        API.visit(ref).then(function (v) { openQrPass(ref, v); })
          .catch(function (err) { toast(err.message, 'err'); });
      });
    }

    /* ---------------- VISITOR DASHBOARD (visitor-dashboard.html) ----------------
       Empty until this account has activities; everything from the DB. */
    var dashRows = $('#dash-rows');
    if (dashRows) {
      function dashAction(v) {
        if (v.status === 'approved') return '<button type="button" class="btn btn-primary btn-sm" data-qr>QR Pass</button>';
        return '<button type="button" class="btn btn-sm" data-detail>View</button>';
      }
      window.KUNCI_DASH = {
        load: function () {
          return API.me().then(function (me) {
            if (!me) { window.location.href = 'login.html'; return null; }
            var hour = new Date().getHours();
            var salam = hour < 12 ? 'Selamat pagi' : (hour < 18 ? 'Selamat tengah hari' : 'Selamat petang');
            $('#greet').textContent = salam + ', ' + me.name;
            $('#greet-sub').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ' · Ranhill SAJ Visitor Management System';
            return API.visits('mine').then(function (visits) {
              var c = { pending: 0, approved: 0, onsite: 0, completed: 0, rejected: 0 };
              visits.forEach(function (v) { c[v.status] = (c[v.status] || 0) + 1; });
              var hasAny = visits.length > 0;
              $('#dash-kpis').hidden = !hasAny;
              $('#dash-grid').hidden = !hasAny;
              $('#dash-empty').hidden = hasAny;
              $('#k-pending').textContent = c.pending || 0;
              $('#k-approved').textContent = (c.approved || 0);
              $('#k-completed').textContent = (c.completed || 0);
              $('#k-rejected').textContent = (c.rejected || 0);
              /* banner: latest approved visit */
              var approved = visits.filter(function (v) { return v.status === 'approved'; })[0];
              if (approved) {
                $('#dash-banner').hidden = false;
                $('#dash-banner-text').innerHTML = 'Your visit to <b>' + approved.location + '</b> on ' + API.fmtDate(approved.date_from) +
                  ' (' + (approved.time_from || '') + ' – ' + (approved.time_to || '') + ') has been approved' +
                  (approved.approved_by ? ' by ' + approved.approved_by : '') + '. Your QR pass is ready —';
              } else {
                $('#dash-banner').hidden = true;
              }
              /* recent applications, newest first */
              dashRows.innerHTML = visits.slice(0, 6).map(function (v) {
                var b = { pending: 'badge-pending|Pending', approved: 'badge-approved|Approved', onsite: 'badge-checkedin|On site', completed: 'badge-completed|Completed', rejected: 'badge-rejected|Rejected' }[v.status].split('|');
                return '<tr data-visit="' + v.ref + '">' +
                  '<td class="t-ref">' + v.ref + '</td>' +
                  '<td>' + v.location + '</td>' +
                  '<td class="t-meta">' + API.fmtDate(v.date_from) + '</td>' +
                  '<td class="t-status"><span class="badge ' + b[0] + '">' + b[1] + '</span></td>' +
                  '<td class="t-act">' + dashAction(v) + '</td>' +
                '</tr>';
              }).join('') || '<tr><td colspan="5" style="padding:14px; color:var(--k-ink-3); font-size:13px">No visits yet.</td></tr>';
              return visits;
            });
          });
        }
      };
      window.KUNCI_DASH.load();
    }

    /* ---------------- MY VISIT (visitor-my-visit.html) ----------------
       Every visit this account has submitted, all statuses, newest
       first — rendered from the DB. */
    var mvList = $('#mv-list');
    if (mvList) {
      var MV_BADGE = {
        pending: 'badge-pending|Pending Approval',
        approved: 'badge-approved|Approved',
        onsite: 'badge-checkedin|On Site',
        completed: 'badge-completed|Completed',
        rejected: 'badge-rejected|Rejected'
      };
      API.me().then(function (me) {
        if (!me) { window.location.href = 'login.html'; return; }
        return API.visits('mine').then(function (visits) {
          $('#mv-empty').hidden = visits.length > 0;
          mvList.innerHTML = visits.map(function (v) {
            var b = (MV_BADGE[v.status] || MV_BADGE.pending).split('|');
            var meta = (v.purpose || '—') + ' · ' + API.fmtDate(v.date_from) + ' · ' + (v.time_from || '') + '–' + (v.time_to || '');
            var action = v.status === 'approved'
              ? '<button type="button" class="btn btn-primary btn-sm" data-qr>View QR pass</button>'
              : '<button type="button" class="btn btn-sm" data-detail>View details</button>';
            return '<div class="visit-row" data-visit="' + v.ref + '">' +
              '<div class="flex-1 min-w-[200px]">' +
                '<div class="v-ref">' + v.ref + '</div>' +
                '<div class="v-site">' + v.location + (v.st ? ' · Sasaran Tinggi' : '') + '</div>' +
                '<div class="v-meta">' + meta + '</div>' +
              '</div>' +
              '<span class="badge ' + b[0] + '">' + b[1] + '</span>' +
              action +
            '</div>';
          }).join('');
        });
      }).catch(function (e) { toast(e.message, 'err'); });
    }
    } // end detail-modal guard

    /* ---------------- STAFF DASHBOARD (staff-dashboard.html) ----------------
       Greeting + KPIs + latest pending requests, all from the DB. */
    var sdRows = $('#dash-rows');
    if (sdRows) {
      API.me().then(function (me) {
        if (!me) { window.location.href = 'login.html'; return; }
        var hour = new Date().getHours();
        var salam = hour < 12 ? 'Selamat pagi' : (hour < 18 ? 'Selamat tengah hari' : 'Selamat petang');
        $('#greet').textContent = salam + ', ' + me.name;
        $('#greet-sub').textContent = new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) + ' · Ranhill SAJ Visitor Management System';
        return API.stats().then(function (st) {
          var pending = st.approvals ? st.approvals.pending : 0;
          var mine = st.mine || {};
          var hasAny = pending > 0 || mine.total > 0;
          $('#dash-kpis').hidden = !hasAny;
          $('#k-pending').textContent = pending;
          $('#k-approved').textContent = mine.approved || 0;
          $('#k-completed').textContent = mine.completed || 0;
          $('#k-rejected').textContent = mine.rejected || 0;
          if (!pending) {
            sdRows.closest('.tbl-wrap').innerHTML =
              '<div style="padding:14px; color:var(--k-ink-3); font-size:13px">No applications awaiting approval right now — new submissions will appear here.</div>';
            return;
          }
          return API.visits('approvals').then(function (pendingVisits) {
            sdRows.innerHTML = pendingVisits.slice(0, 5).map(function (v) {
              return '<tr>' +
                '<td class="t-ref">' + v.ref + '</td>' +
                '<td>' + v.visitor_name + '</td>' +
                '<td class="t-meta">' + API.fmtDate(v.date_from) + '</td>' +
                '<td class="t-status"><span class="badge badge-pending">Pending</span></td>' +
                '<td class="t-act"><a class="btn btn-primary btn-sm" href="staff-approvals.html">Review</a></td>' +
              '</tr>';
            }).join('');
          });
        });
      }).catch(function (e) { toast(e.message, 'err'); });
    }
  }

  /* ============================================================
     NEW VISIT (visitor-new-visit.html) — 3-stage wizard
     Stage 1 Visitor Details · Stage 2 Visit Details ·
     Stage 3 Review & Acknowledgement (gates Submit)
     (the shell for this page is built by the shared block above)
     ============================================================ */
  if (document.body.contains($('#nv-loc-type'))) {

    /* ---- working-prototype bootstrap ----
       Prefills the visitor profile from the signed-in Abu account and
       fills the reference dropdowns (type of location, department,
       purpose, type of visitor) from the server configuration seeded
       with the Location List DEMO workbook. */
    (function nvBootstrap() {
      window.KUNCI_API.me().then(function (me) {
        if (!me) { window.location.href = 'login.html'; return; }
        $('#nv-name').value = me.name;
        $('#nv-email').value = me.email;
        $('#nv-tel').value = me.tel || '';
        $('#nv-mykad').value = '000000-00-0000';
      }).catch(function () {
        window.location.href = 'login.html';
      });
      window.KUNCI_API.config().then(function (c) {
        CFG = c;
        CFG_LOC = c.locations || [];
        function fill(sel, items) {
          items.forEach(function (it) {
            var op = document.createElement('option');
            op.textContent = it;
            sel.appendChild(op);
          });
        }
        fill($('#nv-loc-type'), c.location_type || []);
        fill($('#nv-dept'), c.department || []);
        var purposeSel = $('#nv-purpose');
        (c.purpose || []).forEach(function (p) {
          var op = document.createElement('option');
          if (p === 'Other') op.value = 'other';
          op.textContent = p;
          purposeSel.appendChild(op);
        });
        var typeSel = $('#nv-type');
        (c.visit_type || []).forEach(function (t) {
          var op = document.createElement('option');
          if (t === 'Other') op.value = 'other';
          op.textContent = t;
          typeSel.appendChild(op);
        });
      }).catch(function (e) { toast('Configuration unavailable — ' + e.message, 'err'); });
    })();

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
      // working prototype: a real captured photo is required
      if (!nvPhotoData) {
        markInvalid($('#f-photo'));
        if (!firstBad) firstBad = $('#btn-photo-take');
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
        ['Name of ' + typeSpecifyWhat(), $('#nv-type-specify').value],
        ['Visitor photo', nvPhotoData ? 'Captured ✓' : '—']
      ];
      $('#review-list').innerHTML = rows.map(function (r) {
        return '<dt>' + r[0] + '</dt><dd>' + (r[1] || '—') + '</dd>';
      }).join('');
    }

    /* dependent dropdowns — three-level location cascade:
       type of location → district → location, driven by the server
       configuration (db/vms.json — seeded from Location List DEMO).
       Districts per type and locations per type+district are derived
       from the locations list, never duplicated. */
    var CFG = null;      // server config snapshot
    var CFG_LOC = [];    // locations rows {name,type,district,st}
    var CFG_EMPS = [];   // employees for the host combobox (dept-filtered)

    function districtsForType(type) {
      var seen = [];
      CFG_LOC.forEach(function (l) {
        if (l.type === type && seen.indexOf(l.district) < 0) seen.push(l.district);
      });
      return seen;
    }
    function locationsFor(type, district) {
      return CFG_LOC.filter(function (l) {
        return l.type === type && (!district || l.district === district);
      }).map(function (l) { return l.name; });
    }
    function isSasaranTinggi(locString) {
      if (!locString || !CFG_LOC.length) return false;
      var name = String(locString).split(' · ')[0].trim();
      var l = CFG_LOC.filter(function (x) { return x.name === name; })[0];
      return !!(l && l.st);
    }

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
      /* host options follow the department — real employees from the
         Location List DEMO workbook (server /api/employees). The combo
         input keeps id nv-host so .value reads work unchanged. */
      var dept = this.value;
      hostInput.value = '';
      hostInput.disabled = !dept;
      hostInput.setAttribute('placeholder', dept ? 'Type to search or browse hosts' : 'Select department first');
      $('#f-host').classList.toggle('locked', !dept);
      clearInvalid($('#f-host'));
      if (dept) {
        window.KUNCI_API.employees(dept).then(function (emps) {
          CFG_EMPS = emps;
          hostOptions = emps.map(function (e) { return e.name; });
          hostInput.disabled = hostOptions.length === 0;
          if (!hostOptions.length) hostInput.setAttribute('placeholder', 'No employees in this department');
        }).catch(function () { hostOptions = []; });
      } else {
        hostOptions = [];
        CFG_EMPS = [];
      }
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

    /* ---- camera photo (stage 2) ----
       Working capture: getUserMedia + canvas grab; the JPEG is stored
       server-side as "visitor picture/<Visit ID>.jpg" on submit. The
       button flips to the uploaded tick and the preview fills the
       Visitor Photo area. */
    var nvPhotoData = null;      // captured JPEG dataURL
    var nvStream = null;
    var nvPhotoBtn = $('#btn-photo-take');
    var nvVideo = null, nvCanvas = null, nvCtx = null;
    function nvPhotoEls() {
      return {
        preview: $('#nv-photo-preview'),
        img: $('#nv-photo-img'),
        empty: $('#nv-photo-empty'),
        cam: $('#nv-photo-cam'),
        retake: $('#nv-photo-retake')
      };
    }
    function nvStopCam() {
      if (nvStream) { nvStream.getTracks().forEach(function (t) { t.stop(); }); nvStream = null; }
      var e = nvPhotoEls();
      if (e.cam) e.cam.classList.add('hidden');
    }
    function nvMarkUploaded() {
      var e = nvPhotoEls();
      if (nvPhotoBtn) {
        (nvPhotoBtn.querySelector('.btn-ic') || nvPhotoBtn).innerHTML =
          '<svg class="tick-success" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
      }
      if (e.empty) e.empty.classList.add('hidden');
      if (e.img && nvPhotoData) { e.img.src = nvPhotoData; e.img.classList.remove('hidden'); }
      clearInvalid($('#f-photo'));
    }
    function nvStartCam() {
      var e = nvPhotoEls();
      window.KUNCI_API.cameraCapture().then(function (stream) {
        nvStream = stream;
        e.cam.classList.remove('hidden');
        nvVideo = $('#nv-photo-video');
        if (nvVideo) {
          nvVideo.srcObject = stream;
          return nvVideo.play();
        }
      }).catch(function (err) {
        toast('Camera unavailable — ' + err.message, 'err');
      });
    }
    function nvSnap() {
      nvVideo = $('#nv-photo-video');
      if (!nvVideo || !nvVideo.videoWidth) return;
      nvCanvas = nvCanvas || document.createElement('canvas');
      var w = Math.min(nvVideo.videoWidth, 960);
      var scale = w / nvVideo.videoWidth;
      nvCanvas.width = nvVideo.videoWidth * scale;
      nvCanvas.height = nvVideo.videoHeight * scale;
      nvCtx = nvCanvas.getContext('2d');
      nvCtx.drawImage(nvVideo, 0, 0, nvCanvas.width, nvCanvas.height);
      nvPhotoData = nvCanvas.toDataURL('image/jpeg', 0.85);
      nvStopCam();
      nvMarkUploaded();
      toast('Photo captured — saved with your application', 'ok');
    }
    if (nvPhotoBtn) {
      nvPhotoBtn.addEventListener('click', function () {
        var e = nvPhotoEls();
        if (nvPhotoData && e.cam && !e.cam.classList.contains('hidden')) { nvSnap(); return; }
        if (nvPhotoData) { nvStartCam(); return; } // retake
        nvStartCam();
      });
      // wire the shutter/cancel inside the live camera box if present
      var snapBtn = $('#nv-photo-snap');
      if (snapBtn) snapBtn.addEventListener('click', nvSnap);
      var cancelBtn = $('#nv-photo-cancel');
      if (cancelBtn) cancelBtn.addEventListener('click', nvStopCam);
    }

    /* acknowledgement gating + submit (stage 3) */
    var ackDnd = $('#ack-dnd'), ackPdpa = $('#ack-pdpa'), btnSubmit = $('#btn-submit-visit');
    function refreshAck() {
      // Both checkboxes must be ticked before the Submit button is enabled.
      btnSubmit.disabled = !(ackDnd.checked && ackPdpa.checked);
    }
    [ackDnd, ackPdpa].forEach(function (cb) { cb.addEventListener('change', refreshAck); });

    /* submit → POST /api/visits (photo stored as visitor picture/<ref>.jpg)
       → success pop-up with the real reference number, then redirect. */
    var sModal = $('#submit-modal');
    btnSubmit.addEventListener('click', function () {
      var isStaff = location.pathname.indexOf('staff-new-visit.html') >= 0;
      var hostEmail = '';
      var hostSel = CFG_EMPS.filter(function (e) { return e.name === $('#nv-host').value; })[0];
      if (hostSel) hostEmail = hostSel.email;
      var payload = {
        visitor_name: $('#nv-name').value,
        mykad: $('#nv-mykad').value,
        visitor_tel: $('#nv-tel').value,
        visitor_address: $('#nv-address').value,
        visitor_org: ($('#nv-type-specify') && $('#nv-type-specify').value) || '',
        type_of_visit: $('#nv-type').value,
        type_specify: ($('#nv-type-specify') && $('#nv-type-specify').value) || '',
        location: $('#nv-loc').value,
        dept: $('#nv-dept').value,
        host: hostEmail,
        date_from: $('#nv-date-from').value,
        date_to: $('#nv-date-to').value,
        time_from: $('#nv-time-from').value,
        time_to: $('#nv-time-to').value,
        purpose: $('#nv-purpose').value === 'other' ? $('#nv-purpose-other').value : $('#nv-purpose').value,
        ack_pdpa: $('#ack-pdpa').checked,
        ack_dnd: $('#ack-dnd').checked,
        photo: nvPhotoData
      };
      btnSubmit.disabled = true;
      window.KUNCI_API.submitVisit(payload).then(function (v) {
        $('#submit-modal-ref').textContent = v.ref;
        sModal.classList.remove('hidden');
        $('#submit-modal-ok').focus();
      }).catch(function (e) {
        btnSubmit.disabled = false;
        toast('Submission failed — ' + e.message, 'err');
      });
    });
    function closeSubmitModal() {
      sModal.classList.add('hidden');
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
     Working prototype: step 1 scans the visitor QR pass with the
     DEVICE CAMERA (getUserMedia + jsQR decode of "KUNCI-VISIT:<ref>");
     step 2 shows the visit details + the visitor photo stored with
     the application; step 3 captures the guard's evidence photo with
     the device camera ("visitor evidence picture/<Visit ID>.jpg")
     and checks the visitor in — status becomes On Site.
     ============================================================ */
  if (document.body.contains($('#btn-scan'))) {

    var gStage = 1;
    var G_STAGES = 3;
    var gStages = { 1: $('#stage-1'), 2: $('#stage-2'), 3: $('#stage-3') };
    var G_STAGE_NAMES = { 1: 'Scan QR', 2: 'Review visit details', 3: 'Photo & check-in' };
    var gLive = $('#stage-live');
    var gVisit = null;         // scanned visit (server payload)
    var gEvidence = null;      // captured evidence photo dataURL
    var gScanStream = null;
    var gScanning = false;

    function gRenderStepper() {
      $$('#stepper .st-step').forEach(function (el) {
        var n = parseInt(el.getAttribute('data-stage'), 10);
        el.classList.toggle('current', n === gStage);
        el.classList.toggle('done', n < gStage);
        el.querySelector('.st-dot').textContent = n < gStage ? '\u2713' : String(n);
      });
      $$('#stepper .st-link').forEach(function (el) {
        el.classList.toggle('done', parseInt(el.getAttribute('data-link'), 10) < gStage);
      });
    }
    function gGoStage(n) {
      if (n < 1 || n > G_STAGES) return;
      gStages[gStage].classList.add('hidden');
      gStage = n;
      gStages[n].classList.remove('hidden', 'wz-stage', 'back');
      void gStages[n].offsetWidth;
      gStages[n].classList.add('wz-stage');
      gRenderStepper();
      if (gLive) gLive.textContent = 'Step ' + gStage + ' of ' + G_STAGES + ': ' + G_STAGE_NAMES[gStage];
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    function gGoBack(n) {
      gStages[gStage].classList.add('hidden');
      gStage = n;
      gStages[n].classList.remove('hidden', 'wz-stage', 'back');
      void gStages[n].offsetWidth;
      gStages[n].classList.add('wz-stage', 'back');
      gRenderStepper();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    /* ---- guard identity + duty locations (from the session/guard roster) */
    var GUARD_ME = null;
    function guardDuty() {
      if (!GUARD_ME || !GUARD_ME.guard) return [];
      return [GUARD_ME.guard.loc].concat(GUARD_ME.guard.extraLocs || []);
    }
    function renderGuardState() {
      var g = GUARD_ME;
      var duty = guardDuty();
      var dutyTxt = duty.length > 1 ? duty.join(', ') : (duty[0] || 'no location assigned');
      var name = g ? g.name : '—';
      var el = $('#rv-guard-state');
      if (el) el.innerHTML = 'Signed in: <b>' + name + '</b> — assigned location: <b>' + (duty[0] || '—') + '</b>';
      var line = $('#scan-guard-line');
      if (line) line.textContent = 'Guard: ' + name + ' · ' + dutyTxt;
      var dutyMsg = $('#scan-duty-msg');
      if (dutyMsg) {
        dutyMsg.innerHTML = duty.length
          ? 'You are on duty at <b>' + dutyTxt + '</b>. You may only scan QR passes issued for your own duty location' +
            (duty.length > 1 ? 's' : '') + ' — passes for other locations will be denied.'
          : 'You are on duty but have <b>no location assigned</b> — no QR pass can be scanned.';
      }
    }
    API.me().then(function (me) {
      if (!me) { window.location.href = 'login.html'; return; }
      GUARD_ME = me;
      $('#guard-sub').textContent = 'Guard ' + me.name + ' · scan the visitor QR pass, verify, and check in.';
      renderGuardState();
    }).catch(function () { window.location.href = 'login.html'; });

    /* ---- stage 1: DEVICE-CAMERA QR SCAN ----
       Live getUserMedia video; each frame is decoded with jsQR.
       A decoded "KUNCI-VISIT:<ref>" payload is validated against the
       guard's duty locations server-side before the wizard advances. */
    var scanVideo = $('#scan-video');
    var scanRAF = null, scanLocked = false;
    function stopScanCam() {
      gScanning = false;
      if (scanRAF) { cancelAnimationFrame(scanRAF); scanRAF = null; }
      if (gScanStream) { gScanStream.getTracks().forEach(function (t) { t.stop(); }); gScanStream = null; }
      var b = $('#btn-scan');
      if (b) b.textContent = 'Start camera';
      var sb = $('#btn-scan-stop');
      if (sb) sb.hidden = true;
    }
    function scanLoop() {
      if (!gScanning) return;
      if (!scanVideo.videoWidth) { scanRAF = requestAnimationFrame(scanLoop); return; }
      var c = document.createElement('canvas');
      c.width = scanVideo.videoWidth; c.height = scanVideo.videoHeight;
      var ctx = c.getContext('2d');
      ctx.drawImage(scanVideo, 0, 0);
      var img = ctx.getImageData(0, 0, c.width, c.height);
      var code = window.jsQR ? window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' }) : null;
      if (code && code.data && !scanLocked) {
        scanLocked = true;
        handleScan(code.data);
        return;
      }
      scanRAF = requestAnimationFrame(scanLoop);
    }
    function startScanCam() {
      $('#scan-state').textContent = 'Scanning…';
      $('#scan-state').classList.remove('hidden');
      $('#scan-mismatch').classList.add('hidden');
      API.cameraCapture({ facingMode: 'environment' }).then(function (stream) {
        gScanStream = stream;
        scanVideo.srcObject = stream;
        return scanVideo.play();
      }).then(function () {
        gScanning = true; scanLocked = false;
        $('#btn-scan').textContent = 'Scanning…';
        $('#btn-scan-stop').hidden = false;
        scanRAF = requestAnimationFrame(scanLoop);
      }).catch(function (err) {
        $('#scan-state').classList.add('hidden');
        toast('Camera unavailable — ' + err.message, 'err');
      });
    }
    function showScanMismatch(passLoc, dutyLocs) {
      var box = $('#scan-mismatch');
      if (!box) return;
      $('#scan-mismatch-msg').innerHTML =
        'Location mismatch — this pass is for <b>' + passLoc + '</b>, but you are on duty at <b>' +
        ((dutyLocs || []).join(', ') || 'no location') + '</b>. Check-in denied. Only passes for your own duty location can be scanned.';
      box.classList.remove('hidden');
    }
    function handleScan(code) {
      stopScanCam();
      $('#scan-state').textContent = 'Verifying…';
      $('#scan-state').classList.remove('hidden');
      API.scan(code).then(function (d) {
        $('#scan-state').classList.add('hidden');
        if (d.denied === 'location') {
          showScanMismatch(d.pass_loc, d.duty);
          toast('Check-in denied — pass is for ' + d.pass_loc, 'err');
          return;
        }
        if (d.visit.status !== 'approved') {
          toast('Pass ' + d.visit.ref + ' is ' + d.visit.status + ' — only approved passes can check in', 'err');
          scanLocked = false;
          return;
        }
        gVisit = d.visit;
        toast('QR pass scanned — ' + gVisit.ref + ' (Approved) · ' + gVisit.location, 'ok');
        fillReview();
        gGoStage(2);
      }).catch(function (e) {
        $('#scan-state').classList.add('hidden');
        scanLocked = false;
        toast('Scan failed — ' + e.message, 'err');
      });
    }
    $('#btn-scan').addEventListener('click', function () {
      if (gScanning) { stopScanCam(); $('#scan-state').classList.add('hidden'); return; }
      startScanCam();
    });
    $('#btn-scan-stop').addEventListener('click', stopScanCam);

    /* ---- stage 2: review ---- */
    function fillReview() {
      var v = gVisit;
      $('#rv-ref').textContent = v.ref;
      $('#rv-name').textContent = v.visitor_name + (v.org ? ' · ' + v.org : '') + ' · ' + (v.type_of_visit || '');
      $('#rv-host').textContent = v.host + (v.dept ? ' (' + v.dept + ')' : '');
      $('#rv-purpose').textContent = v.purpose || '—';
      $('#rv-loc').textContent = v.location + (v.st ? ' · Sasaran Tinggi' : '');
      $('#rv-when').textContent = API.fmtDate(v.date_from) + ' · ' + (v.time_from || '') + ' – ' + (v.time_to || '');
      $('#rv-status').className = 'badge badge-approved';
      $('#rv-status').textContent = 'Approved';
      $('#rv-approver').textContent = v.approved_by || '—';
      /* visitor photo — the real file captured with the application */
      var img = $('#rv-photo-img'), empty = $('#rv-photo-empty');
      if (v.has_visitor_photo) {
        img.src = '/photos/visitor/' + v.ref + '.jpg?' + Date.now();
        img.hidden = false; empty.style.display = 'none';
      } else {
        img.hidden = true; empty.style.display = '';
      }
      $('#vr-ref').textContent = v.ref;
      $('#vr-name').textContent = v.visitor_name;
      $('#vr-meta').textContent = 'MyKad ' + (v.mykad || '—') + ' · ' + (v.type_of_visit || '');
    }
    $('#btn-back-2').addEventListener('click', function () { gGoBack(1); });
    $('#btn-next-2').addEventListener('click', function () { gGoStage(3); });

    /* ---- stage 2: visitor photo expand ---- */
    var gPhModal = $('#photo-modal');
    var gPhotoBtn = $('#btn-visitor-photo');
    if (gPhModal && gPhotoBtn) {
      gPhotoBtn.addEventListener('click', function () {
        $('#photo-modal-title').textContent = 'Visitor photo';
        $('#photo-modal-sub').textContent = ($('#rv-ref').textContent || '—') + ' · from the application';
        var img = $('#rv-photo-img');
        $('#photo-view-body').innerHTML = img && !img.hidden
          ? '<img src="' + img.src + '" alt="Visitor photo" style="max-width:100%; border-radius:10px">'
          : '<svg viewBox="0 0 24 24" width="110" height="110" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="4"/><path d="M4.5 21v-1a7.5 7.5 0 0 1 15 0v1"/></svg>';
        gPhModal.classList.remove('hidden');
        $('#photo-modal-close').focus();
      });
      $('#photo-modal-close').addEventListener('click', function () { gPhModal.classList.add('hidden'); });
      gPhModal.addEventListener('click', function (e) { if (e.target === gPhModal) gPhModal.classList.add('hidden'); });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && !gPhModal.classList.contains('hidden')) gPhModal.classList.add('hidden');
      });
    }

    /* ---- stage 3: evidence photo (device camera) + check in ---- */
    var gvStream = null;
    function gvStop() {
      if (gvStream) { gvStream.getTracks().forEach(function (t) { t.stop(); }); gvStream = null; }
      $('#gv-photo-cam').classList.add('hidden');
    }
    function gvStart() {
      API.cameraCapture().then(function (s) {
        gvStream = s;
        $('#gv-photo-video').srcObject = s;
        $('#gv-photo-cam').classList.remove('hidden');
        return $('#gv-photo-video').play();
      }).catch(function (e) { toast('Camera unavailable — ' + e.message, 'err'); });
    }
    var gvBtn = $('#btn-photo-checkin');
    if (gvBtn) {
      gvBtn.addEventListener('click', gvStart);
      $('#gv-photo-snap').addEventListener('click', function () {
        var vid = $('#gv-photo-video');
        if (!vid || !vid.videoWidth) return;
        var c = document.createElement('canvas');
        var w = Math.min(vid.videoWidth, 960);
        c.width = w; c.height = vid.videoHeight * (w / vid.videoWidth);
        c.getContext('2d').drawImage(vid, 0, 0, c.width, c.height);
        gEvidence = c.toDataURL('image/jpeg', 0.85);
        gvStop();
        gvBtn.querySelector('.btn-ic').innerHTML = '<svg class="tick-success" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
        $('#gv-photo-empty').classList.add('hidden');
        var im = $('#gv-photo-img');
        im.src = gEvidence; im.classList.remove('hidden');
        clearInvalid($('#f-photo-checkin'));
        toast('Evidence photo captured — stored as ' + (gVisit ? gVisit.ref : '') + '.jpg', 'ok');
      });
      $('#gv-photo-cancel').addEventListener('click', gvStop);
    }
    $('#btn-back-3').addEventListener('click', function () { gGoBack(2); });

    $('#btn-checkin').addEventListener('click', function () {
      if (!gVisit) return;
      if (!gEvidence) {
        markInvalid($('#f-photo-checkin'));
        toast('Take the evidence photo before checking in', 'err');
        return;
      }
      var btn = this;
      btn.disabled = true;
      API.checkin(gVisit.ref, gEvidence).then(function (d) {
        $('#guard-modal-title').textContent = 'Checked in — On Site';
        $('#guard-modal-msg').innerHTML = 'Visitor <b>' + d.visit.visitor_name + '</b> checked in at <b>' +
          (d.visit.checked_in_disp || '') + '</b> — evidence photo recorded. Status is now <b>On Site</b>; the visit appears in <b>Visits</b> until check-out.';
        $('#guard-modal').classList.remove('hidden');
        $('#guard-modal-ok').focus();
      }).catch(function (e) {
        toast('Check-in failed — ' + e.message, 'err');
      }).then(function () { btn.disabled = false; });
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
     GUARD POST — visits list (guard-visits.html). Working prototype:
     On-site visits (from check-in) + completed history, both from
     db/vms.json. Check-out (pass-returned confirm) hits
     /api/visits/<ref>/checkout; chronology comes from visit_events.
     ============================================================ */
  if (document.body.contains($('#checkout-modal'))) {

    var GV_ONSITE = [];
    var GV_DONE = [];
    var coRef = null;

    var coModal = $('#checkout-modal');
    var gModal = $('#guard-modal');
    var crModal = $('#chronology-modal');
    var listEl = $('#visits-list');
    var histEl = $('#history-list');

    var GV_PERSON = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="4"/><path d="M4.5 21v-1a7.5 7.5 0 0 1 15 0v1"/></svg>';
    var GV_CAR = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17h14M3 17v-5l2-5h11l4 5v5a1 1 0 0 1-1 1h-1"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/><path d="M7 12h9"/></svg>';

    function gvThumb(kind, ref, v) {
      var src = kind === 'vehicle'
        ? (v.has_evidence_photo ? '/photos/evidence/' + ref + '.jpg' : null)
        : (v.has_visitor_photo ? '/photos/visitor/' + ref + '.jpg' : null);
      if (src) {
        return '<button type="button" class="history-photo" data-photo="' + kind + '" aria-label="View ' + (kind === 'vehicle' ? 'vehicle' : 'visitor') + ' photo"><img src="' + src + '" alt="" style="width:100%; height:100%; object-fit:cover; border-radius:inherit"></button>';
      }
      return '<button type="button" class="history-photo" data-photo="' + kind + '" aria-label="View ' + (kind === 'vehicle' ? 'vehicle' : 'visitor') + ' photo">' + (kind === 'vehicle' ? GV_CAR : GV_PERSON) + '</button>';
    }

    function gvOnsiteRow(v) {
      return '<div class="visit-row" data-visit="' + v.ref + '">' +
        gvThumb('visitor', v.ref, v) +
        gvThumb('vehicle', v.ref, v) +
        '<div class="flex-1 min-w-[200px]">' +
          '<div class="v-ref">' + v.ref + '</div>' +
          '<div class="v-site">' + v.visitor_name + ' · ' + v.location + '</div>' +
          '<div class="v-meta">' + API.fmtDate(v.date_from) + ' · window ' + (v.time_from || '') + ' – ' + (v.time_to || '') + '</div>' +
          '<div class="v-meta">Checked in ' + (v.checked_in_disp ? v.checked_in_disp.split('·')[1] || v.checked_in_disp : '—') + '</div>' +
        '</div>' +
        '<span class="badge badge-checkedin">On site</span>' +
        '<button type="button" class="btn btn-primary btn-sm" data-checkout>Check out</button>' +
      '</div>';
    }
    function gvDoneRow(v) {
      return '<div class="visit-row" data-visit="' + v.ref + '">' +
        gvThumb('visitor', v.ref, v) +
        gvThumb('vehicle', v.ref, v) +
        '<div class="flex-1 min-w-[200px]">' +
          '<div class="v-ref">' + v.ref + '</div>' +
          '<div class="v-site">' + v.visitor_name + ' · ' + v.location + '</div>' +
          '<div class="v-meta">' + API.fmtDate(v.date_from) + ' · Checked in ' + (v.checked_in_disp || '—') + ' · Checked out ' + (v.checked_out_disp || '—') + '</div>' +
        '</div>' +
        '<span class="badge badge-completed">Checked out</span>' +
        '<button type="button" class="btn btn-sm" data-chronology>Chronology</button>' +
      '</div>';
    }

    function gvRender() {
      if (listEl) listEl.innerHTML = GV_ONSITE.map(gvOnsiteRow).join('') ||
        '<div class="notice info" role="status" style="padding:14px"><div>No visitors on site right now — check-ins appear here.</div></div>';
      if (histEl) histEl.innerHTML = GV_DONE.map(gvDoneRow).join('') ||
        '<div class="notice info" role="status" style="padding:14px"><div>No completed visits in this shift yet.</div></div>';
      var count = $('#gv-count');
      if (count) count.textContent = GV_ONSITE.length + ' on site · ' + GV_DONE.length + ' completed';
    }

    function gvReload() {
      return Promise.all([API.visits('guard'), API.visits('history-guard')]).then(function (rs) {
        GV_ONSITE = rs[0].filter(function (v) { return v.status === 'onsite'; });
        GV_DONE = rs[1];
        gvRender();
      });
    }

    /* ---- sorting: applies to both sections by ref/time/visitor ---- */
    $$('.sort-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        $$('.sort-btn').forEach(function (b) { b.classList.remove('active'); });
        btn.classList.add('active');
        var mode = btn.getAttribute('data-sort');
        [[listEl, GV_ONSITE], [histEl, GV_DONE]].forEach(function (pair) {
          var section = pair[0];
          if (!section) return;
          var data = pair[1].slice();
          if (mode === 'visitor') data.sort(function (a, b) { return String(a.visitor_name).localeCompare(String(b.visitor_name)); });
          else if (mode === 'ref') data.sort(function (a, b) { return a.ref < b.ref ? -1 : 1; });
          else if (mode === 'oldest') data.reverse();
          var order = {};
          data.forEach(function (v, i) { order[v.ref] = i; });
          var rows = $$('#' + section.id + ' .visit-row');
          rows.sort(function (a, b) {
            return (order[a.getAttribute('data-visit')] || 0) - (order[b.getAttribute('data-visit')] || 0);
          });
          rows.forEach(function (r) { section.appendChild(r); });
        });
      });
    });

    /* ---- visit chronology (history rows) ---- */
    function openChronology(ref) {
      var v = GV_DONE.filter(function (x) { return x.ref === ref; })[0] ||
             GV_ONSITE.filter(function (x) { return x.ref === ref; })[0] || {};
      $('#cr-ref').textContent = ref;
      $('#cr-visitor').textContent = v.visitor_name || '—';
      var crLoc = $('#cr-loc');
      if (crLoc) crLoc.innerHTML = (v.location || '—') + (v.st ? ' ' + stTag2() : '');
      $('#chrono-list').innerHTML = (v.events || []).map(function (e, i, arr) {
        return '<li class="' + (i === arr.length - 1 ? 'done' : '') + '">' +
          '<div class="c-t">' + e.label + '</div>' +
          '<div class="c-d">' + (e.ts || '') + '</div>' +
          '<div class="c-m">' + (e.by || '') + '</div>' +
        '</li>';
      }).join('');
      crModal.classList.remove('hidden');
      $('#chronology-close').focus();
    }
    function closeChronology() { crModal.classList.add('hidden'); }
    /* delegated: the history list renders asynchronously from the DB */
    document.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-chronology]') : null;
      if (!btn) return;
      var row = btn.closest('.visit-row');
      if (row) openChronology(row.getAttribute('data-visit'));
    });
    $('#chronology-close').addEventListener('click', closeChronology);
    crModal.addEventListener('click', function (e) { if (e.target === crModal) closeChronology(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !crModal.classList.contains('hidden')) closeChronology();
    });

    /* ---- photo viewer (visitor + evidence thumbs, delegated) ---- */
    var phModal = $('#photo-modal');
    document.addEventListener('click', function (e) {
      var thumb = e.target.closest ? e.target.closest('[data-photo]') : null;
      if (!thumb) return;
      var row = thumb.closest('.visit-row');
      var ref = row ? row.getAttribute('data-visit') : '—';
      var v = GV_DONE.concat(GV_ONSITE).filter(function (x) { return x.ref === ref; })[0] || {};
      var kind = thumb.getAttribute('data-photo');
      var src = kind === 'vehicle'
        ? (v.has_evidence_photo ? '/photos/evidence/' + ref + '.jpg' : null)
        : (v.has_visitor_photo ? '/photos/visitor/' + ref + '.jpg' : null);
      $('#photo-modal-title').textContent = kind === 'vehicle' ? 'Evidence photo' : 'Visitor photo';
      $('#photo-modal-sub').textContent = (v.visitor_name || ref) + (kind === 'vehicle' ? ' · at check-in' : ' · from the application');
      $('#photo-view-body').innerHTML = src
        ? '<img src="' + src + '" alt="Photo" style="max-width:100%; border-radius:10px">'
        : (kind === 'vehicle' ? GV_CAR.replace('width="30" height="30"', 'width="110" height="110"') : GV_PERSON.replace('width="30" height="30"', 'width="110" height="110"'));
      phModal.classList.remove('hidden');
      $('#photo-modal-close').focus();
    });
    $('#photo-modal-close').addEventListener('click', function () { phModal.classList.add('hidden'); });
    phModal.addEventListener('click', function (e) { if (e.target === phModal) phModal.classList.add('hidden'); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !phModal.classList.contains('hidden')) phModal.classList.add('hidden');
    });

    /* ---- check-out (on-site rows) ----
       The guard confirms the pass was returned, then the server
       closes the visit (status → completed, notified to visitor). */
    var coPassReturned = $('#co-pass-returned');
    var coBtnTimeout = $('#btn-timeout');
    function openCheckout(ref) {
      coRef = ref;
      var v = GV_ONSITE.filter(function (x) { return x.ref === ref; })[0] || {};
      $('#co-ref').textContent = ref;
      $('#co-visitor').textContent = v.visitor_name || '—';
      $('#co-in').textContent = v.checked_in_disp || '—';
      $('#co-window').textContent = (v.time_from || '') + ' – ' + (v.time_to || '');
      if (coPassReturned) {
        coPassReturned.checked = false;
        if (coBtnTimeout) coBtnTimeout.disabled = true;
      }
      coModal.classList.remove('hidden');
      if (coPassReturned) coPassReturned.focus();
    }
    function closeCheckout() { coModal.classList.add('hidden'); }
    if (coPassReturned && coBtnTimeout) {
      coPassReturned.addEventListener('change', function () {
        coBtnTimeout.disabled = !coPassReturned.checked;
      });
    }

    /* delegated: the on-site list renders asynchronously from the DB */
    document.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-checkout]') : null;
      if (!btn) return;
      var row = btn.closest('.visit-row');
      if (row) openCheckout(row.getAttribute('data-visit'));
    });
    $('#checkout-close').addEventListener('click', closeCheckout);
    coModal.addEventListener('click', function (e) { if (e.target === coModal) closeCheckout(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !coModal.classList.contains('hidden')) closeCheckout();
    });

    $('#btn-timeout').addEventListener('click', function () {
      if (!coRef) return;
      var ref = coRef;
      closeCheckout();
      API.checkout(ref).then(function (d) {
        $('#guard-modal-msg').innerHTML = 'Visit <b>' + ref + '</b> closed — <b>' + d.visit.visitor_name + '</b> checked out at <b>' +
          (d.visit.checked_out_disp || '') + '</b>.';
        gModal.classList.remove('hidden');
        $('#guard-modal-ok').focus();
        return gvReload();
      }).catch(function (e) { toast(e.message, 'err'); });
    });

    $('#guard-modal-ok').addEventListener('click', function () {
      gModal.classList.add('hidden');
    });
    gModal.addEventListener('click', function (e) { if (e.target === gModal) gModal.classList.add('hidden'); });

    gvReload();
  }

  /* ============================================================
     GUARD POST — visit history (guard-visit-history.html).
     Working prototype: the full checked-out archive from the DB
     with real photos (click to expand), chronology, search and
     date-range filter.
     ============================================================ */
  if (document.body.contains($('#gh-list'))) {

    var GH_ALL = [];
    var ghList = $('#gh-list');
    var ghFilter = { q: '', from: '', to: '' };

    var GH_PERSON = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="4"/><path d="M4.5 21v-1a7.5 7.5 0 0 1 15 0v1"/></svg>';
    var GH_CAR = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 17h14M3 17v-5l2-5h11l4 5v5a1 1 0 0 1-1 1h-1"/><circle cx="7.5" cy="17" r="2"/><circle cx="16.5" cy="17" r="2"/><path d="M7 12h9"/></svg>';

    function ghRow(v) {
      var vSrc = v.has_visitor_photo ? '/photos/visitor/' + v.ref + '.jpg' : null;
      var cSrc = v.has_evidence_photo ? '/photos/evidence/' + v.ref + '.jpg' : null;
      return '<div class="visit-row" data-visit="' + v.ref + '">' +
        '<button type="button" class="history-photo" data-photo="visitor" aria-label="View visitor photo (from application)">' +
          (vSrc ? '<img src="' + vSrc + '" alt="" style="width:100%; height:100%; object-fit:cover; border-radius:inherit">' : GH_PERSON) +
        '</button>' +
        '<button type="button" class="history-photo" data-photo="vehicle" aria-label="View evidence photo (at check-in)">' +
          (cSrc ? '<img src="' + cSrc + '" alt="" style="width:100%; height:100%; object-fit:cover; border-radius:inherit">' : GH_CAR) +
        '</button>' +
        '<div class="flex-1 min-w-[200px]">' +
          '<div class="v-ref">' + v.ref + '</div>' +
          '<div class="v-site">' + v.visitor_name + (v.org ? ' · ' + v.org : '') + '</div>' +
          '<div class="v-meta">' + (v.purpose || '') + ' · ' + v.location + '</div>' +
          '<div class="v-meta">' + API.fmtDate(v.date_from) + ' · Checked in ' + (v.checked_in_disp || '—') + ' · Checked out ' + (v.checked_out_disp || '—') + '</div>' +
        '</div>' +
        '<span class="badge badge-completed">Checked out</span>' +
        '<button type="button" class="btn btn-sm" data-gh-chronology>Chronology</button>' +
      '</div>';
    }

    function ghApplyFilter() {
      var q = ghFilter.q.toLowerCase();
      var visible = GH_ALL.filter(function (v) {
        if (q && ((v.visitor_name || '') + ' ' + (v.org || '') + ' ' + v.ref + ' ' + (v.purpose || '') + ' ' + (v.location || '')).toLowerCase().indexOf(q) < 0) return false;
        if (ghFilter.from && v.date_from < ghFilter.from) return false;
        if (ghFilter.to && v.date_from > ghFilter.to) return false;
        return true;
      });
      ghList.innerHTML = visible.map(ghRow).join('') ||
        '<div class="notice info" role="status" style="padding:14px"><div>No visits match the current filter.</div></div>';
      var filtered = !!(ghFilter.q || ghFilter.from || ghFilter.to);
      $('#gh-count').textContent = 'Showing ' + visible.length + ' of ' + GH_ALL.length + ' visits' +
        (filtered ? ' (filtered)' : '');
    }
    function ghReload() {
      return API.visits('history-guard').then(function (done) {
        GH_ALL = done;
        ghApplyFilter();
      });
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
      var v = GH_ALL.filter(function (x) { return x.ref === ref; })[0];
      if (!v) return;
      $('#cr-ref').textContent = ref;
      $('#cr-visitor').textContent = v.visitor_name + (v.org ? ' · ' + v.org : '');
      var crLoc = $('#cr-loc');
      if (crLoc) crLoc.innerHTML = (v.location || '—') + (v.st ? ' ' + stTag2() : '');
      $('#chrono-list').innerHTML = (v.events || []).map(function (ev, i, arr) {
        return '<li class="' + (i === arr.length - 1 ? 'done' : '') + '">' +
          '<div class="c-t">' + ev.label + '</div>' +
          '<div class="c-d">' + (ev.ts || '') + '</div>' +
          '<div class="c-m">' + (ev.by || '') + '</div>' +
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

    /* ---- photo viewer (visitor + evidence, delegated) ---- */
    var ghPhModal = $('#photo-modal');
    document.addEventListener('click', function (e) {
      var thumb = e.target.closest ? e.target.closest('[data-photo]') : null;
      if (!thumb) return;
      var row = thumb.closest('.visit-row');
      var ref = row ? row.getAttribute('data-visit') : '—';
      var v = GH_ALL.filter(function (x) { return x.ref === ref; })[0] || {};
      var kind = thumb.getAttribute('data-photo');
      var src = kind === 'vehicle'
        ? (v.has_evidence_photo ? '/photos/evidence/' + ref + '.jpg' : null)
        : (v.has_visitor_photo ? '/photos/visitor/' + ref + '.jpg' : null);
      $('#photo-modal-title').textContent = kind === 'vehicle' ? 'Evidence photo' : 'Visitor photo';
      $('#photo-modal-sub').textContent = (v.visitor_name || '—') + (kind === 'vehicle' ? ' · at check-in' : ' · from the application');
      $('#photo-view-body').innerHTML = src
        ? '<img src="' + src + '" alt="Photo" style="max-width:100%; border-radius:10px">'
        : (kind === 'vehicle' ? GH_CAR.replace('width="30" height="30"', 'width="110" height="110"') : GH_PERSON.replace('width="30" height="30"', 'width="110" height="110"'));
      ghPhModal.classList.remove('hidden');
      $('#photo-modal-close').focus();
    });
    $('#photo-modal-close').addEventListener('click', function () { ghPhModal.classList.add('hidden'); });
    ghPhModal.addEventListener('click', function (e) { if (e.target === ghPhModal) ghPhModal.classList.add('hidden'); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !ghPhModal.classList.contains('hidden')) ghPhModal.classList.add('hidden');
    });

    ghReload();
  }
  /* ============================================================
     SUPER ADMIN — Approval Workflow (superadmin-workflow.html).
     Working prototype: assignments live in db/vms.json via
     /api/workflow. Two collapsible sections:
       · Sasaran Tinggi Approvers — one card per ST location with its
         Approver 1 / Approver 2 pair (searchable comboboxes).
       · All Approvers — one card per regular location with a single
         Approver slot.
     ============================================================ */
  if (document.body.contains($('#wf-locations'))) {

    var wfSub = $('#wf-sub');
    if (wfSub) {
      var wfFromSub = null;
      try { wfFromSub = sessionStorage.getItem('kunci-nav-section'); } catch (e) {}
      if (wfFromSub === 'system') wfSub.textContent = 'System admin — assign the Approver 1 / Approver 2 pair for every Sasaran Tinggi location.';
    }
    var wfSummary = $('#wf-summary');
    if (wfSummary) {
      var wfSumFrom = null;
      try { wfSumFrom = sessionStorage.getItem('kunci-nav-section'); } catch (e) {}
      if (wfSumFrom === 'system') wfSummary.style.display = 'none';
    }

    var wfLocList = $('#wf-locations');
    var wfApproversList = $('#wf-approvers');
    var WF_DATA = null;        // { st:[{name,type,district,pair}], regular:[...], names:{id:name} }
    var WF_APPROVER_POOL = []; // users with the approver privilege

    /* ---- collapsible sections ---- */
    document.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-wf-toggle]') : null;
      if (!btn) return;
      var bodyId = btn.getAttribute('data-wf-toggle');
      var body = document.getElementById(bodyId);
      if (!body) return;
      var section = body.closest('.wf-section');
      var nowOpen = (section || body).classList.contains('collapsed');
      (section || body).classList.toggle('collapsed', !nowOpen);
      btn.setAttribute('aria-expanded', String(nowOpen));
    });

    /* ---- searchable combobox ---- */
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
      var name = WF_DATA && WF_DATA.names[id];
      return name || id || 'Not assigned';
    }
    function wfComboFiltered(combo, q) {
      var other = combo.getAttribute('data-other');
      q = (q || '').toLowerCase();
      return WF_APPROVER_POOL.filter(function (a) { return a.id !== other; })
        .filter(function (a) {
          if (!q) return true;
          return (a.name + ' ' + a.email).toLowerCase().indexOf(q) >= 0;
        });
    }
    function wfComboRenderList(combo, q) {
      var list = combo.querySelector('.wf-combo-list');
      if (!list && combo._wfPop) list = combo._wfPop.querySelector('.wf-combo-list');
      var value = combo.getAttribute('data-value');
      var items = wfComboFiltered(combo, q);
      var hl = parseInt(combo.getAttribute('data-hl') || '0', 10);
      if (hl >= items.length) hl = items.length ? items.length - 1 : 0;
      var html = '<li role="option" data-id="" data-label="Not assigned" class="wf-combo-opt' + (!value ? ' sel' : '') + '">Not assigned</li>';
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
      var rect = combo.querySelector('.wf-combo-btn').getBoundingClientRect();
      var width = rect.width;
      pop._wfCombo = combo;
      combo._wfPop = pop;
      pop.classList.add('wf-combo-pop-portal');
      document.body.appendChild(pop);
      pop.style.left = rect.left + 'px';
      pop.style.top = (rect.bottom + 6) + 'px';
      pop.style.width = Math.max(width, 240) + 'px';
      combo.querySelector('.wf-combo-btn').setAttribute('aria-expanded', 'true');
      search.value = '';
      wfComboRenderList(combo, '');
      search.focus();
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
      var pop = combo.querySelector('.wf-combo-pop') || combo._wfPop;
      if (!pop) return;
      combo.classList.remove('open');
      pop.hidden = true;
      if (combo._wfReposition) {
        window.removeEventListener('scroll', combo._wfReposition, true);
        window.removeEventListener('resize', combo._wfReposition);
        combo._wfReposition = null;
      }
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
      if (id === combo.getAttribute('data-value')) return;
      combo.setAttribute('data-value', id);
      combo.classList.toggle('has-value', !!id);
      combo.querySelector('.wf-combo-val').textContent = label;
      if (combo.getAttribute('data-wf-lap')) {
        wfAssign(combo.getAttribute('data-wf-lap'), null, id);
      } else {
        wfAssign(combo.getAttribute('data-wf-slot'), combo.getAttribute('data-wf-pos'), id);
      }
    }
    function wfComboOf(el) {
      var pop = el.closest('.wf-combo-pop');
      return pop && pop._wfCombo ? pop._wfCombo : el.closest('.wf-combo');
    }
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
      var open = e.target.closest ? e.target.closest('.wf-combo.open') : null;
      var inPop = e.target.closest ? e.target.closest('.wf-combo-pop') : null;
      if (!open && !inPop) $$('.wf-combo.open').forEach(wfComboClose);
    });

    /* ---- assignment → PUT /api/workflow ---- */
    function wfAssign(locName, slot, id) {
      var body = slot ? { kind: 'st', location: locName, slot: slot, userId: id }
                      : { kind: 'loc', location: locName, userId: id };
      API.put('/api/workflow', body).then(function () {
        if (id) {
          toast(wfApproverLabel(id) + ' assigned' + (slot ? ' as ' + (slot === '1' ? 'Approver 1' : 'Approver 2') : ' as Approver') + ' for ' + locName, 'ok');
        } else {
          toast('Unassigned from ' + locName, 'ok');
        }
        wfRenderAll();
      }).catch(function (e) { toast(e.message, 'err'); });
    }

    /* ---- cards + overview ---- */
    function wfLocCard(l) {
      var pair = l.pair || {};
      var complete = pair['1'] && pair['2'];
      var a1 = pair['1'] ? wfApproverLabel(pair['1']) : null;
      var a2 = pair['2'] ? wfApproverLabel(pair['2']) : null;
      return '<div class="card wf-loc" data-wf-loc="' + l.name + '">' +
        '<div class="wf-loc-head">' +
          '<div class="wf-loc-title">' +
            stTag2() +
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
            '<span class="wf-slot-lab">' + ST_SHIELD2 + ' Approver 1</span>' +
            wfComboHtml(l.name, '1', pair['1'], pair['2']) +
          '</div>' +
          '<div class="wf-chain" aria-hidden="true">' +
            '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>' +
          '</div>' +
          '<div class="wf-slot">' +
            '<span class="wf-slot-lab">' + ST_SHIELD2 + ' Approver 2</span>' +
            wfComboHtml(l.name, '2', pair['2'], pair['1']) +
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
      var stLocs = WF_DATA.st || [];
      wfLocList.innerHTML = stLocs.length
        ? stLocs.map(wfLocCard).join('')
        : '<div class="card p-6" style="text-align:center">' +
            '<div style="display:flex; justify-content:center; margin-bottom:10px" aria-hidden="true">' + ST_SHIELD2 + '</div>' +
            '<h3 class="font-display font-bold text-[16px]" style="margin:0 0 6px">No Sasaran Tinggi locations</h3>' +
            '<p class="text-[13px] text-ink-3" style="margin:0 0 14px">Tick <b>Sasaran Tinggi</b> on a location in Configuration — it will appear here for approver-pair assignment.</p>' +
            '<a class="btn btn-primary btn-lg" href="superadmin-configuration.html" style="display:inline-flex">Open Configuration</a>' +
          '</div>';
      var complete = stLocs.filter(function (l) { return l.pair && l.pair['1'] && l.pair['2']; }).length;
      $('#wf-count').innerHTML = '<b>' + complete + ' of ' + stLocs.length + '</b> Sasaran Tinggi location' +
        (stLocs.length === 1 ? '' : 's') + ' have both approvers assigned.';
      var locCount = $('#wf-section-locations-count');
      if (locCount) locCount.textContent = stLocs.length
        ? complete + ' of ' + stLocs.length + ' locations paired'
        : 'no locations flagged';
    }

    function wfLocApproverCard(l) {
      var uid = l.approver;
      var a = uid ? wfApproverLabel(uid) : null;
      var combo = '<div class="wf-combo' + (uid ? ' has-value' : '') + '" data-wf-lap="' + l.name + '" data-value="' + (uid || '') + '">' +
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
      var locs = WF_DATA.regular || [];
      wfApproversList.innerHTML = locs.length
        ? '<div class="flex flex-col gap-3">' + locs.map(wfLocApproverCard).join('') + '</div>'
        : '<div class="card p-6" style="text-align:center">' +
            '<h3 class="font-display font-bold text-[16px]" style="margin:0 0 6px">No regular locations</h3>' +
            '<p class="text-[13px] text-ink-3" style="margin:0 0 14px">Every location is flagged <b>Sasaran Tinggi</b> — they are managed in the section above with two approvers each.</p>' +
          '</div>';
      var assigned = locs.filter(function (l) { return l.approver; }).length;
      var appCount = $('#wf-section-approvers-count');
      if (appCount) appCount.textContent = assigned + ' of ' + locs.length + ' locations have an approver';
    }

    function wfRenderAll() {
      if (!WF_DATA) return;
      wfRenderLocations();
      wfRenderApprovers();
      wfApplySearch();
    }

    function wfLoad() {
      return Promise.all([API.get('/api/workflow'), API.get('/api/users')]).then(function (rs) {
        WF_DATA = rs[0];
        WF_APPROVER_POOL = (rs[1].users || []).filter(function (u) { return u.flags && u.flags.approver; });
        wfRenderAll();
      });
    }
    wfLoad();

    /* ---- location search (filters cards in both sections) ---- */
    var wfSearch = $('#wf-search');
    var wfSearchHint = $('#wf-search-hint');
    function wfCardMatches(card, q) {
      var loc = card.querySelector('.wf-loc-name');
      var meta = card.querySelector('.wf-loc-meta');
      var hay = ((loc ? loc.textContent : '') + ' ' + (meta ? meta.textContent : '')).toLowerCase();
      return hay.indexOf(q) >= 0;
    }
    function wfApplySearch() {
      var q = (wfSearch && wfSearch.value || '').trim().toLowerCase();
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
    if (wfSearch) wfSearch.addEventListener('input', wfApplySearch);
  }

  /* ============================================================
     STAFF (APPROVER) — visit applications (staff-approvals.html).
     Working prototype: the pending queue is every pending visit in
     db/vms.json (prototype: the signed-in account works the whole
     queue). Sasaran Tinggi visits approve in two steps — Approver 1
     first, then Approver 2 (the server enforces the chain; the
     response stage tells the UI which step completed). Approve (with
     confirmation) and reject (with a remark) hit the server, which
     notifies the visitor. Visitor photo expands (real file).
     ============================================================ */
  if (document.body.contains($('#reject-modal'))) {

    var rjRef = null;
    var bulkRejectRefs = [];
    var rjModal = $('#reject-modal');
    var stModal = $('#staff-modal');
    var AP_QUEUE = [];

    function apVisitorsLine(v) {
      return (v.visitor_name || '—') + (v.org ? ' · ' + v.org : '');
    }
    function apWhen(v) {
      return API.fmtDate(v.date_from) + ' · ' + (v.time_from || '') + ' – ' + (v.time_to || '');
    }
    function apStageNote(v) {
      if (v.status !== 'pending') return '';
      if (v.st && v.approved_by && !v.approved_by_2) return ' · Awaiting Approver 2';
      return '';
    }

    /* ---- visitor photo viewer (click thumb to expand) ---- */
    var phModal2 = $('#photo-modal');
    document.addEventListener('click', function (e) {
      var thumb = e.target.closest ? e.target.closest('[data-photo]') : null;
      if (!thumb) return;
      var row = thumb.closest('.visit-row');
      var ref = row ? (row.getAttribute('data-req') || row.getAttribute('data-visit')) : '—';
      var v = AP_QUEUE.filter(function (x) { return x.ref === ref; })[0] || {};
      $('#photo-modal-title').textContent = 'Visitor photo';
      $('#photo-modal-sub').textContent = (v.visitor_name || ref) + ' · from the application';
      $('#photo-view-body').innerHTML = v.has_visitor_photo
        ? '<img src="/photos/visitor/' + ref + '.jpg" alt="Visitor photo" style="max-width:100%; border-radius:10px">'
        : '<svg viewBox="0 0 24 24" width="110" height="110" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="4"/><path d="M4.5 21v-1a7.5 7.5 0 0 1 15 0v1"/></svg>';
      phModal2.classList.remove('hidden');
      $('#photo-modal-close').focus();
    });
    $('#photo-modal-close').addEventListener('click', function () { phModal2.classList.add('hidden'); });
    phModal2.addEventListener('click', function (e) { if (e.target === phModal2) phModal2.classList.add('hidden'); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !phModal2.classList.contains('hidden')) phModal2.classList.add('hidden');
    });

    /* ---- request detail modal ---- */
    var rqModal = $('#request-modal');
    var rqRef = null;
    function rqChronologyHtml(v) {
      var events = v.events || [];
      if (!events.length) return '';
      var items = events.map(function (ev, i) {
        var last = i === events.length - 1;
        return '<li class="' + (last ? 'done' : '') + '">' +
          '<div class="c-t">' + ev.label + '</div>' +
          '<div class="c-d">' + (ev.ts || 'Pending') + '</div>' +
          '<div class="c-m">' + (ev.by || '') + '</div>' +
        '</li>';
      }).join('');
      return '<div class="chrono-section" aria-label="Approval chronology">' +
        '<div class="chrono-h">Chronology</div>' +
        '<ol class="chrono">' + items + '</ol>' +
      '</div>';
    }
    function rqStApproversHtml(v) {
      if (!v.st) return '';
      function slotLine(name) { return name || '—'; }
      return '<dt style="display:flex; align-items:center; gap:8px">' +
          stTag2() + ' Approver 1' +
        '</dt><dd>' + slotLine(v.approved_by) + '</dd>' +
        '<dt style="display:flex; align-items:center; gap:8px">' +
          stTag2() + ' Approver 2' +
        '</dt><dd>' + slotLine(v.approved_by_2) + '</dd>';
    }
    function openRequestDetail(ref) {
      rqRef = ref;
      var v = AP_QUEUE.filter(function (x) { return x.ref === ref; })[0];
      if (!v) return;
      $('#rq-ref').textContent = ref;
      $('#rq-visitor').textContent = apVisitorsLine(v);
      $('#rq-type').textContent = (v.type_of_visit || '—') + (v.type_specify ? ' — ' + v.type_specify : '');
      $('#rq-mykad').textContent = v.mykad || '—';
      $('#rq-host').textContent = (v.host || '—') + (v.dept ? ' (' + v.dept + ')' : '');
      $('#rq-purpose').textContent = v.purpose || '—';
      $('#rq-loc').innerHTML = (v.location || '—') + (v.st ? ' ' + stTag2() : '');
      $('#rq-when').textContent = apWhen(v);
      $('#rq-requested').textContent = v.submitted_disp || '—';
      var stBlock = $('#rq-st-approvers');
      if (stBlock) {
        var stHtml = rqStApproversHtml(v);
        stBlock.innerHTML = stHtml;
        stBlock.style.display = stHtml ? 'contents' : 'none';
      }
      var rqStatus = $('#rq-status');
      if (v.status === 'pending') {
        rqStatus.className = 'badge badge-pending';
        rqStatus.textContent = 'Pending approval' + apStageNote(v);
        $('#rq-approve').classList.remove('hidden');
        $('#rq-reject').classList.remove('hidden');
      } else if (v.status === 'approved') {
        rqStatus.className = 'badge badge-approved';
        rqStatus.textContent = 'Approved';
        $('#rq-approve').classList.add('hidden');
        $('#rq-reject').classList.add('hidden');
      } else {
        rqStatus.className = 'badge badge-rejected';
        rqStatus.textContent = 'Rejected';
        $('#rq-approve').classList.add('hidden');
        $('#rq-reject').classList.add('hidden');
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

    /* ---- queue rendering ---- */
    function apRenderQueue() {
      var pending = AP_QUEUE.filter(function (v) { return v.status === 'pending'; });
      var history = AP_QUEUE.filter(function (v) { return v.status !== 'pending'; });
      function rowHtml(v, isPending) {
        var photo = v.has_visitor_photo
          ? '<button type="button" class="history-photo" data-photo="visitor" aria-label="View visitor photo"><img src="/photos/visitor/' + v.ref + '.jpg" alt="" style="width:100%; height:100%; object-fit:cover; border-radius:inherit"></button>'
          : '<button type="button" class="history-photo" data-photo="visitor" aria-label="View visitor photo"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="4"/><path d="M4.5 21v-1a7.5 7.5 0 0 1 15 0v1"/></svg></button>';
        var check = isPending
          ? '<label class="check req-check-wrap"><input type="checkbox" class="req-check" aria-label="Select ' + v.ref + '"></label>'
          : '';
        var badge = v.status === 'pending'
          ? '<span class="badge badge-pending">Pending approval' + apStageNote(v) + '</span>'
          : v.status === 'approved'
            ? '<span class="badge badge-approved">Approved</span>'
            : '<span class="badge badge-rejected">Rejected</span>';
        var actions = isPending
          ? '<div class="row-actions"><button type="button" class="btn btn-sm" data-request-detail>View details</button><button type="button" class="btn btn-approve btn-sm" data-approve>Approve</button><button type="button" class="btn btn-reject btn-sm" data-reject>Reject</button></div>'
          : '<div class="row-actions"><button type="button" class="btn btn-sm" data-request-detail>View details</button></div>';
        return '<div class="visit-row" data-req="' + v.ref + '"' + (isPending ? '' : ' data-approved="1"') + '>' +
          check + photo +
          '<div class="flex-1 min-w-[200px]">' +
            '<div class="v-ref">' + v.ref + (isPending ? ' · Pending approval' + apStageNote(v) : '') + '</div>' +
            '<div class="v-site">' + apVisitorsLine(v) + '</div>' +
            '<div class="v-meta">' + (v.location || '') + (v.st ? ' ' + stTag2() : '') + '</div>' +
            '<div class="v-meta">' + apWhen(v) + '</div>' +
          '</div>' +
          badge + actions +
        '</div>';
      }
      var list = $('#requests-list');
      var html = pending.map(function (v) { return rowHtml(v, true); }).join('');
      if (history.length) html += '<div class="approvals-divider" role="separator"><span>Approved / rejected — history</span></div>' +
        history.map(function (v) { return rowHtml(v, false); }).join('');
      /* keep the empty-state card (rendered server-independently) if present */
      var emptyCard = list.querySelector('#approvals-empty');
      list.innerHTML = '';
      if (emptyCard) list.appendChild(emptyCard);
      list.insertAdjacentHTML('beforeend', html);
      wireQueueHandlers();
      checkApprovalsEmpty();
    }

    function checkApprovalsEmpty() {
      var remaining = AP_QUEUE.filter(function (v) { return v.status === 'pending'; }).length;
      var empty = $('#approvals-empty');
      if (empty) empty.classList.toggle('hidden', remaining > 0);
    }

    /* ---- decision handlers (delegated, rows re-render) ---- */
    function wireQueueHandlers() {
      var list = $('#requests-list');
      list.onchange = function (e) {
        if (e.target.matches && e.target.matches('.req-check')) refreshBulkBar();
      };
      list.onclick = function (e) {
        var t = e.target;
        var approveBtn = t.closest ? t.closest('[data-approve]') : null;
        if (approveBtn) {
          var ref = approveBtn.closest('.visit-row').getAttribute('data-req');
          confirmApprove([ref]);
          return;
        }
        var rejectBtn = t.closest ? t.closest('[data-reject]') : null;
        if (rejectBtn) {
          rjRef = rejectBtn.closest('.visit-row').getAttribute('data-req');
          bulkRejectRefs = [];
          var v = AP_QUEUE.filter(function (x) { return x.ref === rjRef; })[0] || {};
          $('#rj-ref').textContent = rjRef;
          $('#rj-visitor').textContent = v.visitor_name || '—';
          clearInvalid($('#f-rj-remark'));
          $('#rj-remark').value = '';
          rjModal.classList.remove('hidden');
          $('#rj-remark').focus();
        }
      };
      var master = $('#select-all-check');
      if (master) {
        master.onchange = function () {
          $$('.req-check').forEach(function (cb) { cb.checked = master.checked; });
          refreshBulkBar();
        };
      }
    }

    /* ---- approve: confirmation modal (single and bulk) ---- */
    var cfModal = $('#confirm-modal');
    var approveTargets = [];
    function confirmApprove(refs) {
      approveTargets = refs.slice();
      if (!approveTargets.length) return;
      if (approveTargets.length === 1) {
        var v = AP_QUEUE.filter(function (x) { return x.ref === approveTargets[0]; })[0] || {};
        $('#confirm-msg').innerHTML = 'Approve application <b>' + approveTargets[0] + '</b> — <b>' + (v.visitor_name || '') + '</b> for ' + apWhen(v) + '? The visitor will receive the QR pass.';
      } else {
        $('#confirm-msg').innerHTML = 'Approve <b>' + approveTargets.length + '</b> selected applications? Each visitor will receive their QR pass.';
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
      var refs = approveTargets.slice();
      approveTargets = [];
      var chain = Promise.resolve();
      var results = [];
      refs.forEach(function (ref) {
        chain = chain.then(function () { return API.approve(ref); }).then(function (d) {
          results.push({ ref: ref, stage: d.stage });
        }).catch(function (e) {
          results.push({ ref: ref, error: e.message });
        });
      });
      chain.then(function () {
        return apReload();
      }).then(function () {
        var ok = results.filter(function (r) { return !r.error; });
        var awaiting2 = ok.filter(function (r) { return r.stage === 'awaiting-approver2'; });
        var done = ok.filter(function (r) { return r.stage === 'approved'; });
        var errs = results.filter(function (r) { return r.error; });
        var msg = '';
        if (done.length === 1) msg = 'Application <b>' + done[0].ref + '</b> approved — the visitor will receive the QR pass.';
        else if (done.length > 1) msg = '<b>' + done.length + '</b> applications approved — each visitor will receive their QR pass.';
        if (awaiting2.length) {
          msg += (msg ? '<br>' : '') + '<b>' + awaiting2.length + '</b> application' + (awaiting2.length === 1 ? '' : 's') +
            ' cleared Approver 1 — now waiting for <b>Approver 2</b> (Sasaran Tinggi).';
        }
        if (errs.length) {
          msg += (msg ? '<br>' : '') + errs.map(function (r) { return '<b>' + r.ref + '</b>: ' + r.error; }).join('<br>');
        }
        $('#staff-modal-title').textContent = errs.length && !done.length && !awaiting2.length ? 'Not approved' : 'Approved';
        $('#staff-modal-msg').innerHTML = msg || 'No changes.';
        refreshBulkBar();
        stModal.classList.remove('hidden');
        $('#staff-modal-ok').focus();
      });
    });

    /* ---- multi-select bulk bar ---- */
    function selectedRefs() {
      return $$('.req-check').filter(function (cb) { return cb.checked; })
        .map(function (cb) { return cb.closest('.visit-row').getAttribute('data-req'); });
    }
    function refreshBulkBar() {
      var bar = $('#bulk-bar');
      var n = selectedRefs().length;
      bar.classList.toggle('hidden', n === 0);
      bar.style.display = n === 0 ? 'none' : 'block';
      $('#bulk-count').textContent = n;
      var master = $('#select-all-check');
      if (master) master.checked = n > 0 && n === $$('#requests-list .req-check').length;
    }
    $('#bulk-approve').addEventListener('click', function () {
      var refs = selectedRefs();
      if (refs.length) confirmApprove(refs);
    });
    $('#bulk-reject').addEventListener('click', function () {
      var refs = selectedRefs();
      if (!refs.length) return;
      bulkRejectRefs = refs;
      $('#rj-ref').textContent = refs.length + ' applications';
      $('#rj-visitor').textContent = refs.map(function (r) {
        var v = AP_QUEUE.filter(function (x) { return x.ref === r; })[0] || {};
        return v.visitor_name || r;
      }).join(', ');
      clearInvalid($('#f-rj-remark'));
      $('#rj-remark').value = '';
      rjModal.classList.remove('hidden');
      $('#rj-remark').focus();
    });

    /* ---- reject: remark modal ---- */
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
      var refs = bulkRejectRefs && bulkRejectRefs.length ? bulkRejectRefs : [rjRef];
      bulkRejectRefs = [];
      var chain = Promise.resolve();
      refs.forEach(function (ref) {
        chain = chain.then(function () { return API.reject(ref, remark); }).catch(function (e) {
          toast(ref + ': ' + e.message, 'err');
        });
      });
      chain.then(function () { return apReload(); }).then(function () {
        closeReject();
        $('#staff-modal-title').textContent = 'Rejected';
        $('#staff-modal-msg').innerHTML = '<b>' + refs.length + '</b> application' + (refs.length === 1 ? '' : 's') +
          ' rejected — each visitor will be notified with your remark.';
        refreshBulkBar();
        stModal.classList.remove('hidden');
        $('#staff-modal-ok').focus();
      });
    });

    $('#staff-modal-ok').addEventListener('click', function () { stModal.classList.add('hidden'); });
    stModal.addEventListener('click', function (e) { if (e.target === stModal) stModal.classList.add('hidden'); });

    /* ---- load the live queue ---- */
    function apReload() {
      return API.visits('approvals').then(function (visits) {
        return API.visits('all-history').catch(function () { return []; }).then(function (hist) {
          AP_QUEUE = visits.concat(hist);
          apRenderQueue();
        });
      });
    }
    apReload();
  }

  /* ============================================================
     STAFF — visits list (staff-visits.html). Working prototype:
     every visit in db/vms.json across all statuses, with search,
     date-range + status filters and CSV export honouring the
     current filtration. Detail modal is live; the visitor photo
     thumb shows the real captured file.
     ============================================================ */
  if (document.body.contains($('#sv-list'))) {

    var SV_BADGE = {
      pending:   ['badge-pending', 'Pending approval'],
      approved:  ['badge-approved', 'Approved'],
      onsite:    ['badge-checkedin', 'On site'],
      completed: ['badge-completed', 'Checked out'],
      rejected:  ['badge-rejected', 'Rejected']
    };
    var SV_ALL = [];
    var svList = $('#sv-list');
    var svFilter = { q: '', from: '', to: '', statuses: [] };
    var svVisible = [];

    var PHOTO_SVG = '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="4"/><path d="M4.5 21v-1a7.5 7.5 0 0 1 15 0v1"/></svg>';

    function svRow(v) {
      var b = SV_BADGE[v.status] || SV_BADGE.pending;
      var photo = v.has_visitor_photo
        ? '<button type="button" class="history-photo" data-photo="visitor" aria-label="View visitor photo"><img src="/photos/visitor/' + v.ref + '.jpg" alt="" style="width:100%; height:100%; object-fit:cover; border-radius:inherit"></button>'
        : '<button type="button" class="history-photo" data-photo="visitor" aria-label="View visitor photo">' + PHOTO_SVG + '</button>';
      return '<div class="visit-row" data-visit="' + v.ref + '" data-date="' + v.date_from + '">' +
        photo +
        '<div class="flex-1 min-w-[200px]">' +
          '<div class="v-ref">' + v.ref + '</div>' +
          '<div class="v-site">' + (v.visitor_name || '') + (v.org ? ' · ' + v.org : '') + '</div>' +
          '<div class="v-meta">' + API.fmtDate(v.date_from) + ' · ' + (v.time_from || '') + ' – ' + (v.time_to || '') + '</div>' +
        '</div>' +
        '<span class="badge ' + b[0] + '">' + b[1] + '</span>' +
        '<button type="button" class="btn btn-sm" data-sv-detail>View details</button>' +
      '</div>';
    }

    function svApplyFilter() {
      var q = svFilter.q.toLowerCase();
      svVisible = SV_ALL.filter(function (v) {
        if (q && ((v.visitor_name || '') + ' ' + (v.org || '') + ' ' + v.ref + ' ' + (v.purpose || '') + ' ' + (v.location || '')).toLowerCase().indexOf(q) < 0) return false;
        if (svFilter.from && v.date_from < svFilter.from) return false;
        if (svFilter.to && v.date_from > svFilter.to) return false;
        if (svFilter.statuses.length && svFilter.statuses.indexOf(v.status) < 0) return false;
        return true;
      });
      svList.innerHTML = svVisible.map(svRow).join('') ||
        '<div class="notice info" role="status" style="padding:14px"><div>No visits match the current filter.</div></div>';
      var filtered = !!(svFilter.q || svFilter.from || svFilter.to || svFilter.statuses.length);
      $('#vf-count').textContent = 'Showing ' + svVisible.length + ' of ' + SV_ALL.length + ' visits' +
        (filtered ? ' (filtered)' : '');
    }

    function svReload() {
      return Promise.all([API.visits('all-history'), API.visits('guard')]).then(function (rs) {
        var seen = {};
        SV_ALL = rs[0].concat(rs[1]).filter(function (v) {
          if (seen[v.ref]) return false;
          seen[v.ref] = true;
          return true;
        });
        SV_ALL.sort(function (a, b) { return (b.submitted_at || '') < (a.submitted_at || '') ? -1 : 1; });
        svApplyFilter();
      });
    }

    /* ---- visit detail modal (rows are re-rendered, so delegate) ---- */
    var svdModal = $('#sv-detail-modal');
    var svdVehicleRef = null;
    document.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-sv-detail]') : null;
      if (!btn) return;
      var ref = btn.closest('.visit-row').getAttribute('data-visit');
      var v = SV_ALL.filter(function (x) { return x.ref === ref; })[0];
      if (!v) return;
      var b = SV_BADGE[v.status] || SV_BADGE.pending;
      $('#svd-ref').textContent = v.ref;
      var badge = $('#svd-status');
      badge.className = 'badge ' + b[0];
      badge.textContent = b[1];
      $('#svd-visitor').textContent = (v.visitor_name || '') + (v.org ? ' · ' + v.org : '');
      $('#svd-type').textContent = (v.type_of_visit || '—') + (v.type_specify ? ' — ' + v.type_specify : '');
      $('#svd-host').textContent = (v.host || '—') + (v.dept ? ' (' + v.dept + ')' : '');
      $('#svd-purpose').textContent = v.purpose || '—';
      $('#svd-loc').innerHTML = (v.location || '—') + (v.st ? ' ' + stTag2() : '');
      $('#svd-when').textContent = API.fmtDate(v.date_from) + ' · ' + (v.time_from || '') + ' – ' + (v.time_to || '');
      $('#svd-in').textContent = v.checked_in_disp || '—';
      $('#svd-out').textContent = v.checked_out_disp || '—';
      $('#svd-remark').textContent = v.remark || '—';

      /* evidence photo block: recorded by the guard at check-in */
      var hasVehicle = !!v.has_evidence_photo;
      var canAdd = v.status === 'onsite' || v.status === 'completed';
      svdVehicleRef = v.ref;
      $('#svd-vehicle-empty').classList.toggle('hidden', hasVehicle);
      $('#svd-vehicle-photo').classList.toggle('hidden', !hasVehicle);
      var addBtn = $('#svd-vehicle-add');
      if (addBtn) addBtn.disabled = !canAdd;
      var emptyNote = $('#svd-vehicle-empty .notice');
      if (emptyNote) {
        emptyNote.querySelector('div').innerHTML = canAdd
          ? 'No evidence photo on record yet — the guard captures it at check-in.'
          : 'The evidence photo is captured by the guard post at check-in.';
      }
      var photoWrap = $('#svd-vehicle-photo');
      if (photoWrap && hasVehicle) {
        photoWrap.innerHTML = '<img src="/photos/evidence/' + v.ref + '.jpg" alt="Evidence photo" style="max-width:280px; border-radius:10px; border:1px solid var(--k-line)">';
      }

      /* chronology timeline */
      var chrono = $('#svd-chrono');
      if (chrono) {
        var events = v.events || [];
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

    document.addEventListener('click', function (e) {
      var addBtn = e.target.closest ? e.target.closest('#svd-vehicle-add') : null;
      if (!addBtn || addBtn.disabled) return;
      toast('The evidence photo is captured by the guard at check-in (Check-in → Photo & Check-in).', 'info');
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
          v.ref, API.fmtDate(v.date_from), v.visitor_name, v.org, v.type_of_visit, v.host, v.purpose, v.location,
          (v.time_from || '') + ' – ' + (v.time_to || ''),
          (SV_BADGE[v.status] || SV_BADGE.pending)[1],
          v.checked_in_disp || '', v.checked_out_disp || '', v.remark || ''
        ].map(cell).join(','));
      });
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
      var ref = row ? row.getAttribute('data-visit') : '—';
      var v = SV_ALL.filter(function (x) { return x.ref === ref; })[0] || {};
      $('#photo-modal-title').textContent = 'Visitor photo';
      $('#photo-modal-sub').textContent = (v.visitor_name || ref) + ' · from the application';
      $('#photo-view-body').innerHTML = v.has_visitor_photo
        ? '<img src="/photos/visitor/' + ref + '.jpg" alt="Visitor photo" style="max-width:100%; border-radius:10px">'
        : '<svg viewBox="0 0 24 24" width="110" height="110" fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8.5" r="4"/><path d="M4.5 21v-1a7.5 7.5 0 0 1 15 0v1"/></svg>';
      svPhModal.classList.remove('hidden');
      $('#photo-modal-close').focus();
    });
    $('#photo-modal-close').addEventListener('click', function () { svPhModal.classList.add('hidden'); });
    svPhModal.addEventListener('click', function (e) { if (e.target === svPhModal) svPhModal.classList.add('hidden'); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !svPhModal.classList.contains('hidden')) svPhModal.classList.add('hidden');
    });

    svReload();
  }
})();