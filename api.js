/* ============================================================
   KUNCI · working prototype — API + session layer.
   Talks to the local application server (server.py). The signed-in
   session lives in a cookie; KUNCI_API.me() resolves the current
   Abu account. QR passes are real codes rendered in-browser with
   the vendored qrcode-generator library (assets/qrcode.min.js).
   ============================================================ */
(function () {
  'use strict';

  function req(method, url, body) {
    return fetch(url, {
      method: method,
      headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
      body: body !== undefined ? JSON.stringify(body) : undefined,
      credentials: 'same-origin'
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) throw new Error(d.error || ('HTTP ' + r.status));
        return d;
      });
    });
  }

  var cache = { me: null, config: null };

  window.KUNCI_API = {
    get: function (url) { return req('GET', url); },
    post: function (url, body) { return req('POST', url, body || {}); },
    put: function (url, body) { return req('PUT', url, body || {}); },
    patch: function (url, body) { return req('PATCH', url, body || {}); },
    del: function (url, body) { return req('DELETE', url, body || {}); },

    /* ---- session ---- */
    signIn: function (role) {
      return req('POST', '/api/session', { role: role }).then(function (d) {
        cache.me = d.user;
        try { sessionStorage.setItem('kunci-signin-role', d.role); } catch (e) {}
        return d;
      });
    },
    signOut: function () {
      return req('DELETE', '/api/session').then(function () {
        cache.me = null;
        try { sessionStorage.removeItem('kunci-signin-role'); } catch (e) {}
      });
    },
    me: function (force) {
      if (!force && cache.me) return Promise.resolve(cache.me);
      return req('GET', '/api/session').then(function (d) {
        cache.me = d.user;
        return d.user;
      });
    },

    /* ---- reference config (single fetch per page load) ---- */
    config: function (force) {
      if (!force && cache.config) return Promise.resolve(cache.config);
      return req('GET', '/api/config').then(function (d) {
        cache.config = d;
        return d;
      });
    },

    /* ---- visits ---- */
    visits: function (scope) { return req('GET', '/api/visits?scope=' + encodeURIComponent(scope || 'mine')).then(function (d) { return d.visits; }); },
    visit: function (ref) { return req('GET', '/api/visits/' + encodeURIComponent(ref)).then(function (d) { return d.visit; }); },
    submitVisit: function (payload) { return req('POST', '/api/visits', payload).then(function (d) { return d.visit; }); },
    approve: function (ref) { return req('POST', '/api/visits/' + encodeURIComponent(ref) + '/approve', {}); },
    reject: function (ref, remark) { return req('POST', '/api/visits/' + encodeURIComponent(ref) + '/reject', { remark: remark }); },
    checkin: function (ref, photoDataUrl) { return req('POST', '/api/visits/' + encodeURIComponent(ref) + '/checkin', { photo: photoDataUrl || null }); },
    checkout: function (ref) { return req('POST', '/api/visits/' + encodeURIComponent(ref) + '/checkout', {}); },
    scan: function (code) { return req('GET', '/api/scan?code=' + encodeURIComponent(code)); },
    employees: function (dept, q) {
      var u = '/api/employees?limit=200';
      if (dept) u += '&dept=' + encodeURIComponent(dept);
      if (q) u += '&q=' + encodeURIComponent(q);
      return req('GET', u).then(function (d) { return d.employees; });
    },
    stats: function () { return req('GET', '/api/stats'); },

    /* ---- helpers shared across pages ---- */
    statusBadge: function (s) {
      var map = {
        pending: ['badge-pending', 'Pending approval'],
        approved: ['badge-approved', 'Approved'],
        onsite: ['badge-checkedin', 'On site'],
        completed: ['badge-completed', 'Checked out'],
        rejected: ['badge-rejected', 'Rejected']
      };
      var b = map[s] || map.pending;
      return '<span class="badge ' + b[0] + '">' + b[1] + '</span>';
    },

    /* real QR code — payload "KUNCI-VISIT:<ref>", exactly what the
       guard's camera decodes */
    renderQr: function (el, ref) {
      var qr = window.qrcode ? window.qrcode(0, 'M') : null;
      if (!qr) return;
      qr.addData('KUNCI-VISIT:' + ref);
      qr.make();
      var n = qr.getModuleCount();
      var cell = 6;
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + (n * cell) + ' ' + (n * cell) + '" shape-rendering="crispEdges" width="100%" height="100%">';
      for (var r = 0; r < n; r++) {
        for (var c = 0; c < n; c++) {
          if (qr.isDark(r, c)) {
            svg += '<rect x="' + (c * cell) + '" y="' + (r * cell) + '" width="' + cell + '" height="' + cell + '" fill="#1E293B"/>';
          }
        }
      }
      svg += '</svg>';
      el.innerHTML = svg;
    },

    fmtDate: function (isoDate) {
      if (!isoDate) return '—';
      var p = isoDate.split('-');
      var months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
      return parseInt(p[2], 10) + ' ' + months[parseInt(p[1], 10) - 1] + ' ' + p[0];
    },

    /* camera capture helper: opens getUserMedia, resolves a JPEG dataURL.
       Used by the visitor photo step and the guard evidence photo. */
    cameraCapture: function (videoEl, opts) {
      opts = opts || {};
      var constraints = { video: { facingMode: opts.facingMode || 'environment', width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false };
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        return navigator.mediaDevices.getUserMedia(constraints);
      }
      return Promise.reject(new Error('Camera is not available in this browser'));
    }
  };
})();
