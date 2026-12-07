/* ============================================================
   KUNCI · theme (light/dark) + language (BM/ENG) — runs before
   body renders. Applies <html data-theme> from localStorage or
   system preference; the toggle buttons are injected on every
   page.
   ============================================================ */
(function () {
  'use strict';

  var KEY = 'kunci-theme';

  function initialTheme() {
    try {
      var saved = localStorage.getItem(KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch (e) { /* storage unavailable */ }
    return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function apply(theme) {
    if (theme === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
  }

  apply(initialTheme());

  function toggle() {
    var next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    apply(next);
    try { localStorage.setItem(KEY, next); } catch (e) { /* ignore */ }
    // animate the swap when supported
    if (document.startViewTransition && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // re-apply inside a transition for a smooth cross-fade
      document.startViewTransition(function () { apply(next); });
    }
  }

  var SUN = '<svg class="ic-sun" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  var MOON = '<svg class="ic-moon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>';

  document.addEventListener('DOMContentLoaded', function () {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'theme-toggle';
    btn.id = 'theme-toggle';
    btn.setAttribute('aria-label', 'Toggle dark mode');
    // sun = "switch to light" shown while dark; moon = "switch to dark" while light
    btn.innerHTML = MOON + SUN;
    btn.addEventListener('click', toggle);
    document.body.appendChild(btn);
  });

  /* ---------------- language toggle (BM/ENG) ----------------
     UI only for now — the button sits beside the theme toggle
     and remembers its state, but no content is translated yet.
     TODO(i18n): wire the dictionary + swap text per data-lang. */
  var LANG_KEY = 'kunci-lang';
  var lang = 'en';
  try { lang = localStorage.getItem(LANG_KEY) === 'bm' ? 'bm' : 'en'; } catch (e) {}

  document.addEventListener('DOMContentLoaded', function () {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'lang-toggle';
    btn.id = 'lang-toggle';
    btn.setAttribute('aria-label', 'Toggle language — Bahasa Melayu / English');
    btn.setAttribute('aria-pressed', lang === 'bm' ? 'true' : 'false');
    btn.textContent = lang === 'bm' ? 'BM' : 'EN';
    btn.addEventListener('click', function () {
      lang = lang === 'bm' ? 'en' : 'bm';
      try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* ignore */ }
      btn.textContent = lang === 'bm' ? 'BM' : 'EN';
      btn.setAttribute('aria-pressed', lang === 'bm' ? 'true' : 'false');
    });
    document.body.appendChild(btn);
  });

  // login page: swap the wordmark to the reversed logo in dark mode
  document.querySelectorAll('.logo-flip').forEach(function (img) {
      var original = img.getAttribute('src');
      var reversed = 'assets/kunci-logo-reversed.svg';
      function syncLogo() {
        var dark = document.documentElement.getAttribute('data-theme') === 'dark';
        img.setAttribute('src', dark ? reversed : original);
      }
      syncLogo();
      // keep in sync if the theme changes later on this page
      new MutationObserver(syncLogo).observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    });
})();
