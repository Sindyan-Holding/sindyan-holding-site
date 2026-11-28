/* ==========================================================================
   Sindyan Holding · navbar behaviour (markup: assets/partials/nav.html)
   Plain script, no dependencies. Only global: window.SindyanNav
   ========================================================================== */
(function () {
  'use strict';

  var COLLAPSE_AT = 40;   // px scrolled before the bar folds into the pill
  var EXPAND_AT = 24;     // hysteresis on the way back up
  var OPEN_DELAY = 120;   // hover intent
  var CLOSE_DELAY = 220;
  var MOBILE = '(max-width: 859.98px)';

  var api = window.SindyanNav = window.SindyanNav || {};
  var root, bar, glass, pill, links, hl, trigger, mega, items, shots, caps, listHl;
  var burger, sheet, accBtn, acc;
  var st = { collapsed: false, mega: false, sheet: false, onDark: false, forceDark: null, active: 0, user: null };
  var openT, closeT, openedBy = '', openedAt = 0, ticking = false, imgsLoaded = false;
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var mq = window.matchMedia ? window.matchMedia(MOBILE) : { matches: false };

  function $(s, el) { return (el || root).querySelector(s); }
  function $$(s, el) { return Array.prototype.slice.call((el || root).querySelectorAll(s)); }
  function lenis() {
    if (window.lenis) return window.lenis;
    try { /* eslint-disable-next-line no-undef */ if (typeof lenisInstance !== 'undefined' && lenisInstance) return lenisInstance; } catch (e) {}
    return null;
  }
  function scrollY() {
    var l = lenis();
    return (l && typeof l.scroll === 'number' && isFinite(l.scroll)) ? l.scroll : (window.pageYOffset || document.documentElement.scrollTop || 0);
  }

  /* ---------- geometry ---------- */
  function measure() {
    var w = document.documentElement.clientWidth || window.innerWidth;
    var pillW = Math.min(1160, w * 0.95);
    root.style.setProperty('--snav-inset', ((w - pillW) / 2).toFixed(1) + 'px');
    if (st.mega) placeListHl(true);
    if (!mq.matches && st.sheet) closeSheet();
  }

  /* ---------- scroll: collapse + dark detection ---------- */
  function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
  function update() {
    ticking = false;
    var y = scrollY();
    var c = st.collapsed ? y > EXPAND_AT : y > COLLAPSE_AT;
    if (c !== st.collapsed) {
      st.collapsed = c;
      root.classList.toggle('is-collapsed', c);
      if (st.mega) closeMega();
    }
    detectDark();
  }
  function detectDark() {
    var dark = st.forceDark;
    if (dark === null) {
      dark = false;
      if (document.elementsFromPoint) {
        var x = window.innerWidth / 2, y = 44;
        var els = document.elementsFromPoint(x, y);
        for (var i = 0; i < els.length; i++) {
          if (root.contains(els[i])) continue;
          var m = els[i].closest('[data-snav-dark], [data-snav-light]');
          dark = !!(m && m.hasAttribute('data-snav-dark'));
          break;
        }
      }
    }
    if (dark !== st.onDark) { st.onDark = dark; root.classList.toggle('is-on-dark', dark); }
  }

  /* ---------- sliding highlight under the centre links ---------- */
  function moveHl(el) {
    if (!hl || !el) return;
    var first = !hl.classList.contains('is-on');
    if (first) hl.style.transition = 'none';
    hl.style.width = el.offsetWidth + 'px';
    hl.style.transform = 'translateX(' + el.offsetLeft + 'px)';
    if (first) { void hl.offsetWidth; hl.style.transition = ''; }
    hl.classList.add('is-on');
  }
  function hideHl() { if (hl) hl.classList.remove('is-on'); }

  /* ---------- mega menu ---------- */
  function loadImages() {
    if (imgsLoaded) return; imgsLoaded = true;
    shots.forEach(function (img) { if (img.dataset.src && !img.src) img.src = img.dataset.src; });
  }
  function placeListHl(instant) {
    var it = items[st.active]; if (!it || !listHl) return;
    if (instant) listHl.style.transition = 'none';
    listHl.style.height = it.offsetHeight + 'px';
    listHl.style.setProperty('--snav-ly', it.parentNode.offsetTop + 'px');
    if (instant) { void listHl.offsetWidth; listHl.style.transition = ''; }
  }
  function setActive(i, instant) {
    if (i < 0 || i >= items.length) return;
    st.active = i;
    items.forEach(function (el, k) { el.classList.toggle('is-active', k === i); });
    shots.forEach(function (el, k) { el.classList.toggle('is-active', k === i); });
    caps.forEach(function (el, k) { el.classList.toggle('is-active', k === i); });
    placeListHl(instant);
  }
  function openMega(by) {
    clearTimeout(closeT); clearTimeout(openT);
    if (st.mega || mq.matches) return;
    st.mega = true; openedBy = by; openedAt = Date.now();
    loadImages();
    root.classList.add('is-mega-open');
    trigger.setAttribute('aria-expanded', 'true');
    setActive(st.active, true);
    moveHl(trigger);
  }
  function closeMega(refocus) {
    clearTimeout(openT); clearTimeout(closeT);
    if (!st.mega) return;
    var hadFocus = mega.contains(document.activeElement);
    st.mega = false;
    root.classList.remove('is-mega-open');
    trigger.setAttribute('aria-expanded', 'false');
    if (!links.matches(':hover')) hideHl();
    if (refocus || hadFocus) trigger.focus({ preventScroll: true });
  }
  function scheduleClose() { clearTimeout(openT); clearTimeout(closeT); closeT = setTimeout(function () { closeMega(); }, CLOSE_DELAY); }

  function bindMega() {
    trigger.addEventListener('pointerenter', function (e) {
      if (e.pointerType !== 'mouse') return;
      clearTimeout(closeT); loadImages();
      if (!st.mega) openT = setTimeout(function () { openMega('hover'); }, OPEN_DELAY);
    });
    trigger.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') scheduleClose(); });
    mega.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') clearTimeout(closeT); });
    mega.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') scheduleClose(); });

    trigger.addEventListener('click', function (e) {
      if (st.mega) {
        // a click right after hover-open pins it instead of closing it
        if (openedBy === 'hover' && Date.now() - openedAt < 900) { openedBy = 'click'; return; }
        closeMega();
      } else {
        openMega(e.detail === 0 ? 'key' : 'click');
        if (e.detail === 0) focusItem(0);
      }
    });
    trigger.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') { e.preventDefault(); openMega('key'); focusItem(st.active || 0); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); openMega('key'); focusItem(items.length - 1); }
    });

    items.forEach(function (it, i) {
      it.addEventListener('pointerenter', function () { setActive(i); });
      it.addEventListener('focus', function () { setActive(i); });
    });
    mega.addEventListener('keydown', function (e) {
      var i = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); focusItem((i + 1) % items.length); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); focusItem((i - 1 + items.length) % items.length); }
      else if (e.key === 'Home') { e.preventDefault(); focusItem(0); }
      else if (e.key === 'End') { e.preventDefault(); focusItem(items.length - 1); }
      else if (e.key === 'Tab') {
        // the panel lives after the bar in the DOM: stitch the tab order back to the bar
        if (!e.shiftKey && i === items.length - 1) { e.preventDefault(); closeMega(); var nx = trigger.nextElementSibling; (nx || trigger).focus(); }
        else if (e.shiftKey && i === 0) { e.preventDefault(); closeMega(true); }
      }
    });
    mega.addEventListener('focusout', function (e) {
      var to = e.relatedTarget;
      if (to && !mega.contains(to) && to !== trigger) closeMega();
    });
  }
  function focusItem(i) { var it = items[i]; if (it) { setActive(i); it.focus({ preventScroll: true }); } }

  /* ---------- mobile sheet ---------- */
  function openSheet() {
    if (st.sheet) return;
    closeMega();
    st.sheet = true;
    root.classList.add('is-sheet-open');
    burger.setAttribute('aria-expanded', 'true');
    burger.setAttribute('aria-label', 'Close menu');
    document.documentElement.classList.add('snav-lock');
    var l = lenis(); if (l && l.stop) l.stop();
    setTimeout(function () { var f = $('.snav__sheet-link', sheet); if (f) f.focus({ preventScroll: true }); }, 80);
  }
  function closeSheet(refocus) {
    if (!st.sheet) return;
    st.sheet = false;
    root.classList.remove('is-sheet-open');
    burger.setAttribute('aria-expanded', 'false');
    burger.setAttribute('aria-label', 'Open menu');
    document.documentElement.classList.remove('snav-lock');
    var l = lenis(); if (l && l.start) l.start();
    if (refocus) burger.focus({ preventScroll: true });
  }
  function trapSheet(e) {
    if (!st.sheet || e.key !== 'Tab') return;
    var f = [$('.snav__logo'), burger].concat($$('a[href], button:not([hidden])', sheet)).filter(function (el) {
      return el && el.offsetParent !== null && !(el.closest('.snav__acc') && !acc.classList.contains('is-open'));
    });
    var first = f[0], last = f[f.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  /* ---------- theme, login, user ---------- */
  function syncTheme() {
    var dark = document.documentElement.classList.contains('dark');
    $$('[data-snav-theme]').forEach(function (b) {
      b.setAttribute('aria-pressed', dark ? 'true' : 'false');
      b.setAttribute('aria-label', dark ? 'Switch to light mode' : 'Switch to dark mode');
    });
  }
  function toggleTheme() {
    if (typeof window.toggleTheme === 'function') window.toggleTheme();
    else document.documentElement.classList.toggle('dark');
    syncTheme();
  }
  function login() {
    closeSheet();
    var b = document.getElementById('login-open-btn');
    if (b && !root.contains(b)) b.click();
    window.dispatchEvent(new CustomEvent('sindyan:login'));
  }
  function setUser(name) {
    name = (name == null ? '' : String(name)).trim();
    st.user = name || null;
    var initial = name ? Array.from(name)[0].toUpperCase() : '';
    $$('[data-snav-login]').forEach(function (b) { b.hidden = !!name; });
    $$('[data-snav-user]').forEach(function (b) {
      b.hidden = !name;
      var a = $('.snav__avatar', b), n = $('.snav__user-name', b);
      if (a) a.textContent = initial;
      if (n) n.textContent = name;
      b.setAttribute('aria-label', name ? 'Account: ' + name : 'Your account');
    });
    root.classList.toggle('has-user', !!name);
    return api;
  }

  /* ---------- magnetic buttons + pill specular ---------- */
  function bindMagnet(el) {
    if (reduced) return;
    el.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var r = el.getBoundingClientRect();
      var dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
      var dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
      el.style.setProperty('--snav-tx', (dx * 3).toFixed(2) + 'px');
      el.style.setProperty('--snav-ty', (dy * 2.5).toFixed(2) + 'px');
    });
    el.addEventListener('pointerleave', function () { el.style.removeProperty('--snav-tx'); el.style.removeProperty('--snav-ty'); });
  }

  /* ---------- anchors: close menus, glide with Lenis when nobody else did ---------- */
  function bindAnchors() {
    // capture: close the sheet (and restart Lenis) before the page's own anchor handlers run
    root.addEventListener('click', function (e) {
      if (e.target.closest('a[href]')) { closeSheet(); clearTimeout(openT); }
    }, true);
    root.addEventListener('click', function (e) {
      var a = e.target.closest('a[href]'); if (!a) return;
      closeMega();
      var href = a.getAttribute('href') || '';
      if (href.charAt(0) !== '#' || e.defaultPrevented) return;
      var id = href.slice(1), l = lenis(), t = id && document.getElementById(id);
      if (id === 'hero-fold' || !id) {
        e.preventDefault();
        if (l) l.scrollTo(0, { duration: 1.5 }); else window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
        return;
      }
      if (!t) return;
      e.preventDefault();
      if (l) l.scrollTo(t, { offset: -96, duration: 1.5 });
      else t.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    });
  }

  /* ---------- init ---------- */
  function init() {
    root = document.getElementById('snav');
    if (!root || root.__snav) return api;
    root.__snav = true;
    bar = $('.snav__bar'); glass = $('.snav__glass'); pill = $('.snav__pill');
    links = $('.snav__links'); hl = $('.snav__hl'); trigger = $('.snav__trigger');
    mega = $('.snav__mega'); listHl = $('.snav__list-hl');
    items = $$('.snav__item'); shots = $$('.snav__shot'); caps = $$('.snav__cap');
    burger = $('.snav__burger'); sheet = $('.snav__sheet'); accBtn = $('.snav__acc-btn'); acc = $('.snav__acc');

    // subtitles come from data-short so copy can be swapped in one place
    items.forEach(function (it) { var s = $('.snav__item-sub', it); if (s && it.dataset.short) s.textContent = it.dataset.short; });

    measure();
    st.collapsed = scrollY() > COLLAPSE_AT;
    root.classList.toggle('is-collapsed', st.collapsed);
    detectDark();
    syncTheme();
    try { var savedUser = localStorage.getItem('sindyan-user'); if (savedUser) setUser(savedUser); } catch (e) {}
    window.addEventListener('sindyan:account', function () { if (!document.getElementById('login-modal-overlay')) location.href = 'index.html#account'; });

    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', function () { measure(); onScroll(); });
    if (mq.addEventListener) mq.addEventListener('change', function () { closeMega(); if (!mq.matches) closeSheet(); });

    // centre link highlight
    links.addEventListener('pointerover', function (e) { var l = e.target.closest('.snav__link'); if (l) moveHl(l); });
    links.addEventListener('pointerleave', function () { if (st.mega) moveHl(trigger); else hideHl(); });

    bindMega();
    bindAnchors();

    burger.addEventListener('click', function () { st.sheet ? closeSheet(true) : openSheet(); });
    accBtn.addEventListener('click', function () {
      var open = !acc.classList.contains('is-open');
      acc.classList.toggle('is-open', open);
      accBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    $$('[data-snav-theme]').forEach(function (b) { b.addEventListener('click', toggleTheme); });
    $$('[data-snav-login]').forEach(function (b) { b.addEventListener('click', login); });
    $$('[data-snav-user]').forEach(function (b) {
      b.addEventListener('click', function () { window.dispatchEvent(new CustomEvent('sindyan:account', { detail: { name: st.user } })); });
    });
    $$('.snav__mag').forEach(bindMagnet);

    // specular highlight follows the pointer along the pill
    if (!reduced) bar.addEventListener('pointermove', function (e) {
      if (!st.collapsed || e.pointerType !== 'mouse') return;
      var r = pill.getBoundingClientRect();
      pill.style.setProperty('--snav-mx', (e.clientX - r.left).toFixed(0) + 'px');
    });

    // theme kept in sync with whoever changes it
    new MutationObserver(syncTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    window.addEventListener('sindyan:theme', syncTheme);

    // Esc, click outside, sheet focus trap
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' || e.key === 'Esc') {
        if (st.sheet) closeSheet(true);
        else if (st.mega) closeMega(true);
      }
      trapSheet(e);
    });
    document.addEventListener('pointerdown', function (e) {
      if (st.mega && !mega.contains(e.target) && !trigger.contains(e.target)) closeMega();
    });

    // preload the preview photos when the browser is idle
    var idle = window.requestIdleCallback || function (f) { return setTimeout(f, 1500); };
    window.addEventListener('load', function () { idle(loadImages, { timeout: 4000 }); });

    requestAnimationFrame(function () { requestAnimationFrame(function () { root.classList.add('is-ready'); }); });
    return api;
  }

  api.init = init;
  api.setUser = setUser;
  api.getUser = function () { return st.user; };
  /** true / false forces the light-on-dark look; null returns to auto-detect ([data-snav-dark] under the bar) */
  api.setOnDark = function (v) { st.forceDark = (v === null || v === undefined) ? null : !!v; detectDark(); return api; };
  api.openMenu = function () { openMega('api'); return api; };
  api.closeMenu = function () { closeMega(); return api; };
  api.openSheet = function () { openSheet(); return api; };
  api.closeSheet = function () { closeSheet(); return api; };
  api.refresh = function () { if (root) { measure(); update(); syncTheme(); } return api; };
  api.__ready = true;

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
