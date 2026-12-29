/*!
 * Sindyan Holding: i18n + RTL (round 9). Plain script, no dependencies.
 * Load synchronously in <head> on every page, BEFORE any stylesheet-dependent JS:
 *   <script src="assets/js/i18n.js"></script>
 *   ... <link rel="stylesheet" href="assets/css/rtl.css"> (after theme.css)
 *
 * Language: ?lang=ar|en (wins, saved) > localStorage "sindyan-lang" > "en".
 * Arabic: sets <html lang="ar" dir="rtl"> immediately, loads Arabic fonts, fetches
 * assets/content/copy.ar.json (+ copy.json and data.json as the English source) and translates:
 *   1. [data-copy="a.b.c"]               text (innerHTML only when the value carries <em>)
 *      [data-copy-placeholder|-aria-label|-title|-alt="key"]  attributes
 *   2. everything else by exact English text match (copy.json, data.json, UI_EN below) and a few
 *      patterns ("4 platforms", "Sector 03", "Show X" ...), for text nodes and for
 *      aria-label / title / placeholder / alt / data-short / meta description / document.title
 *   3. a MutationObserver keeps translating text that other scripts write later.
 * API: window.SindyanI18n = { lang, dir, ready (Promise), t(key, vars), tr(english), set(lang), apply(root) }
 * Event: window "sindyan:lang" (detail: { lang, dir }) once the page is translated (also fires for "en").
 */
(function () {
  'use strict';
  var KEY = 'sindyan-lang';
  var doc = document, root = doc.documentElement;

  /* ------------------------------------------------------------------ language */
  function store(get, v) {
    try { if (get) return localStorage.getItem(KEY); localStorage.setItem(KEY, v); return true; } catch (e) { return get ? null : false; }
  }
  var lang = 'en', q = null;
  try { q = new URLSearchParams(location.search).get('lang'); } catch (e) {}
  if (q === 'ar' || q === 'en') { lang = q; store(false, q); }
  else { var s = store(true); if (s === 'ar' || s === 'en') lang = s; }
  var AR = lang === 'ar';

  root.lang = lang;
  root.dir = AR ? 'rtl' : 'ltr';
  root.classList.add('lang-' + lang);

  /* ------------------------------------------------------------------ early head work (Arabic only) */
  var HIDE_MS = 1800;
  if (AR) {
    root.classList.add('i18n-wait');
    var st = doc.createElement('style');
    st.id = 'sindyan-i18n-wait';
    st.textContent = 'html.i18n-wait body{opacity:0!important}html.i18n-ready body{transition:opacity .35s ease}';
    (doc.head || root).appendChild(st);
    var fl = doc.createElement('link');
    fl.rel = 'stylesheet';
    fl.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@300;400;500;600;700&family=Aref+Ruqaa:wght@400;700&display=swap';
    fl.id = 'sindyan-ar-fonts';
    var fontCss = new Promise(function (res) { fl.onload = fl.onerror = res; });
    (doc.head || root).appendChild(fl);
    setTimeout(reveal, HIDE_MS); // never leave the page hidden if a fetch stalls
  }
  else {
    // English pages: load only the glyphs of the toggle label "العربية" (a few hundred bytes)
    var tl = doc.createElement('link');
    tl.rel = 'stylesheet';
    tl.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@500;600&text=' + encodeURIComponent('العربية') + '&display=swap';
    (doc.head || root).appendChild(tl);
  }
  function reveal() {
    if (!root.classList.contains('i18n-wait')) return;
    root.classList.remove('i18n-wait');
    root.classList.add('i18n-ready');
  }

  /* ------------------------------------------------------------------ English sources for UI strings that are not in copy.json */
  // key in copy.ar.json "ui" section -> English text(s) as it appears in the markup / scripts
  var UI_EN = {
    'ui.meta.homeTitle': ['Sindyan Holding', 'Sindyan Holding'],
    'ui.nav.login': ['Log in', 'Login', 'Sign in'],
    'ui.nav.home': ['Sindyan Holding, home', 'Sindyan Holding home', 'Home'],
    'ui.nav.top': ['Sindyan Holding, back to top', 'Back to top'],
    'ui.nav.toDark': ['Switch to dark mode'],
    'ui.nav.toLight': ['Switch to light mode'],
    'ui.nav.account': ['Your account'],
    'ui.nav.openMenu': ['Open menu'],
    'ui.nav.closeMenu': ['Close menu'],
    'ui.nav.menu': ['Menu'],
    'ui.nav.primary': ['Primary', 'Main'],
    'ui.nav.mobile': ['Mobile'],
    'ui.common.close': ['Close', '✕ Close'],
    'ui.common.back': ['Back'],
    'ui.common.explore': ['Explore'],
    'ui.common.footer': ['Footer'],
    'ui.common.all': ['All'],
    'ui.common.mandate': ['Mandate', 'Our aim', 'Our commitment'],
    'ui.common.sector': ['Sector'],
    'ui.common.guest': ['Guest'],
    'ui.common.thanks': ['Thank you. We will keep you posted.'],
    'ui.hero.canvasHint': ['Click a card to open it. Drag to revolve. Scroll to descend.', 'Drag the logo to turn it. Scroll to go on.'],
    'ui.detail.prev': ['Previous platform'],
    'ui.detail.next': ['Next platform'],
    'ui.detail.sector': ['Holding Sector'],
    'ui.detail.specialization': ['Specialization'],
    'ui.detail.index': ['Portfolio Index'],
    'ui.detail.visit': ['Visit Official Website', 'Visit website'],
    'ui.detail.overview': ['Platform Overview'],
    'ui.detail.capabilities': ['Key Strategic Capabilities', 'Capabilities'],
    'ui.detail.exploreAll': ['Explore our companies'],
    'ui.detail.exploreAllSub': ['Head back to see the rest.'],
    'ui.detail.backToSectors': ['← Back to the sectors', 'Back to the sectors'],
    'ui.sectorNames.manufacturing.short': ['Manufacturing'],
    'ui.sectorNames.education.short': ['Education'],
    'ui.sectorNames.technology.short': ['Technology'],
    'ui.sectorNames.human-capital.short': ['Human Capital'],
    'ui.sectorNames.hospitality.short': ['Hospitality'],
    'ui.sectorNames.investment.short': ['Investment'],
    'ui.sectorNames.organization.short': ['Organization'],
    'ui.sectorNames.founder.short': ['Founder']
  };
  // pure symbols: arrows point the other way in RTL
  var SYMBOLS = { '→': '←', '←': '→', '›': '‹', '‹': '›', '»': '«', '«': '»', '↗': '↖', '↖': '↗' };

  // elements whose text must never be touched
  var SKIP = 'script,style,noscript,svg,canvas,iframe,code,pre,textarea,[data-i18n-skip],[translate="no"],body [lang="ar"]';

  /* ------------------------------------------------------------------ state */
  var AR_COPY = null, EN_INDEX = Object.create(null), observer = null, applying = false;
  var api = {
    lang: lang,
    dir: AR ? 'rtl' : 'ltr',
    t: t,
    tr: function (s) { var r = translateString(s); return r == null ? s : r; },
    set: set,
    apply: function (r) { if (AR && AR_COPY) applyAll(r || doc.body); }
  };
  window.SindyanI18n = api;

  /* ------------------------------------------------------------------ helpers */
  function get(obj, path) {
    if (!obj || !path) return undefined;
    var parts = String(path).split('.'), o = obj;
    for (var i = 0; i < parts.length; i++) {
      if (o == null) return undefined;
      o = o[parts[i]];
    }
    return o;
  }
  function fill(str, vars) {
    if (!vars) return str;
    return str.replace(/\{(\w+)\}/g, function (m, k) { return vars[k] != null ? vars[k] : m; });
  }
  // t(key, vars): Arabic value on Arabic pages, English (from copy.json) otherwise; falls back to the key
  var EN_COPY = null;
  function t(key, vars) {
    var v = AR ? get(AR_COPY, key) : undefined;
    if (typeof v !== 'string') v = get(EN_COPY, key);
    if (typeof v !== 'string') v = AR ? undefined : undefined;
    if (typeof v !== 'string') return vars && vars.fallback != null ? vars.fallback : key;
    return fill(v, vars);
  }
  function norm(s) {
    return String(s).replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/[\s ]+/g, ' ').trim();
  }
  function hasTags(s) { return /<\/?(em|br|strong|b|i)\b/i.test(s); }
  function strip(s) { return String(s).replace(/<[^>]+>/g, ''); }

  function plural(word, n) {
    var p = get(AR_COPY, 'ui.plural.' + word); if (!p) return null;
    var k = n === 1 ? 'one' : n === 2 ? 'two' : (n % 100 >= 3 && n % 100 <= 10) ? 'few' : 'many';
    return fill(p[k], { n: n });
  }

  // English (normalised) -> Arabic value; patterns for counts and composed labels
  function translateString(raw) {
    if (raw == null) return null;
    var s = norm(raw);
    if (!s) return null;
    if (SYMBOLS[s]) return SYMBOLS[s];
    var key = EN_INDEX[s];
    if (key) { var v = get(AR_COPY, key); if (typeof v === 'string') return v; }
    if (!/[A-Za-z]/.test(s)) return null;
    var m;
    if ((m = s.match(/^(\d+) (?:platforms?|compan(?:y|ies))$/i))) return plural('platform', +m[1]);
    if ((m = s.match(/^(\d+) sectors?$/i))) return plural('sector', +m[1]);
    if ((m = s.match(/^(\d+) categor(?:y|ies)$/i))) return plural('category', +m[1]);
    if ((m = s.match(/^(\d+) platforms? · (\d+) sectors?$/i))) return plural('platform', +m[1]) + ' · ' + plural('sector', +m[2]);
    if ((m = s.match(/^(\d+) platforms? · (\d+) categor(?:y|ies)$/i))) return plural('platform', +m[1]) + ' · ' + plural('category', +m[2]);
    if ((m = s.match(/^(?:Sector|Category) (\d+)$/))) return fill(get(AR_COPY, 'ui.common.sectorN'), { n: m[1] });
    if ((m = s.match(/^(\d+) of 2[18] platforms$/))) return fill(get(AR_COPY, 'ui.detail.indexOf'), { n: m[1] });
    if ((m = s.match(/^(\d+) of (\d+)$/))) return m[1] + ' من ' + m[2];
    if ((m = s.match(/^Account: (.+)$/))) return fill(get(AR_COPY, 'ui.nav.accountOf'), { name: m[1] });
    if ((m = s.match(/^Show (.+)$/))) { var x = translateString(m[1]); if (x) return fill(get(AR_COPY, 'ui.common.show'), { x: strip(x) }); }
    if ((m = s.match(/^(.+) platforms$/))) { var y = translateString(m[1]); if (y) return fill(get(AR_COPY, 'ui.common.platformsOf'), { x: strip(y) }); }
    if ((m = s.match(/^(\d+) (.+)$/))) { var z = translateString(m[2]); if (z) return m[1] + ' ' + strip(z); }
    if ((m = s.match(/^(.+) [—·|-] Sindyan Holding$/))) return fill(get(AR_COPY, 'ui.meta.platformTitle'), { name: m[1] });
    return null;
  }

  function buildIndex(en, data) {
    function walk(o, path) {
      if (typeof o === 'string') {
        if (/\.platforms\.\d+$/.test(path)) return; // csr pillar platform ids
        var k = norm(o);
        if (k && !EN_INDEX[k]) EN_INDEX[k] = path;
      } else if (Array.isArray(o)) {
        for (var i = 0; i < o.length; i++) walk(o[i], path + '.' + i);
      } else if (o && typeof o === 'object') {
        for (var p in o) if (Object.prototype.hasOwnProperty.call(o, p) && p !== 'ui') walk(o[p], path ? path + '.' + p : p);
      }
    }
    walk(en, '');
    for (var uk in UI_EN) UI_EN[uk].forEach(function (s) { var k = norm(s); if (!EN_INDEX[k]) EN_INDEX[k] = uk; });
    // data.json: full sector names, and the older platform desc / specialization strings
    if (data && data.categories) data.categories.forEach(function (c) {
      var nk = norm(c.name); if (!EN_INDEX[nk]) EN_INDEX[nk] = 'ui.sectorNames.' + c.id + '.name';
      (c.platforms || []).forEach(function (p) {
        ['desc', 'specialization', 'tagline', 'overview'].forEach(function (f) {
          if (p[f]) { var k = norm(p[f]); if (!EN_INDEX[k]) EN_INDEX[k] = 'platforms.' + p.id + '.' + f; }
        });
      });
    });
    // never translate the Latin platform names, even where they equal a copy string
    if (data && data.categories) data.categories.forEach(function (c) {
      (c.platforms || []).forEach(function (p) { delete EN_INDEX[norm(p.name)]; });
    });
  }

  /* ------------------------------------------------------------------ apply */
  function setText(el, val) {
    if (hasTags(val)) { if (el.innerHTML !== val) el.innerHTML = val; }
    else if (el.textContent !== val) el.textContent = val;
  }
  var ATTRS = ['aria-label', 'title', 'placeholder', 'alt', 'data-short'];
  var INLINE = { EM: 1, I: 1, B: 1, STRONG: 1, BR: 1 };

  function skipped(el) { return !!(el.closest && el.closest(SKIP)); }

  function applyDataCopy(scope) {
    var list = scope.querySelectorAll ? scope.querySelectorAll('[data-copy],[data-copy-placeholder],[data-copy-aria-label],[data-copy-title],[data-copy-alt]') : [];
    var all = [].slice.call(list);
    if (scope.nodeType === 1 && scope.matches && scope.matches('[data-copy],[data-copy-placeholder],[data-copy-aria-label],[data-copy-title],[data-copy-alt]')) all.unshift(scope);
    all.forEach(function (el) {
      var k = el.getAttribute('data-copy');
      if (k) { var v = get(AR_COPY, k); if (typeof v === 'string') setText(el, v); }
      ['placeholder', 'aria-label', 'title', 'alt'].forEach(function (a) {
        var ak = el.getAttribute('data-copy-' + a);
        if (ak) { var av = get(AR_COPY, ak); if (typeof av === 'string' && el.getAttribute(a) !== strip(av)) el.setAttribute(a, strip(av)); }
      });
    });
  }

  function translateAttrs(el) {
    for (var i = 0; i < ATTRS.length; i++) {
      var a = ATTRS[i];
      if (!el.hasAttribute(a)) continue;
      if (el.hasAttribute('data-copy-' + a)) continue;
      var v = el.getAttribute(a), r = translateString(v);
      if (r != null && strip(r) !== v) el.setAttribute(a, strip(r));
    }
  }

  // an element with only text + inline formatting children is matched as a whole (keeps <em>)
  function leafish(el) {
    var c = el.childNodes, txt = false;
    if (!c.length) return false;
    for (var i = 0; i < c.length; i++) {
      var n = c[i];
      if (n.nodeType === 3) { if (n.nodeValue.trim()) txt = true; }
      else if (n.nodeType === 1) { if (!INLINE[n.tagName] || n.children.length) return false; }
    }
    return txt || el.querySelector('em,b,strong,i') != null;
  }

  function translateElement(el) {
    if (el.hasAttribute('data-copy') && typeof get(AR_COPY, el.getAttribute('data-copy')) === 'string') return;
    if (leafish(el)) {
      var r = translateString(el.textContent);
      if (r != null) {
        if (hasTags(r) && el.querySelector('em,i,b,strong')) setText(el, r);
        else if (hasTags(r) && el.tagName !== 'TITLE') setText(el, r);
        else if (el.textContent.trim() !== strip(r)) {
          // keep surrounding whitespace of a single text node
          if (el.childNodes.length === 1) el.firstChild.nodeValue = el.firstChild.nodeValue.replace(/\S[\s\S]*\S|\S/, strip(r));
          else el.textContent = strip(r);
        }
        return;
      }
    }
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType !== 3 || !n.nodeValue.trim()) continue;
      var tr = translateString(n.nodeValue);
      if (tr != null) {
        var plain = strip(tr);
        var nv = n.nodeValue.replace(/\S[\s\S]*\S|\S/, plain);
        if (nv !== n.nodeValue) n.nodeValue = nv;
      }
    }
  }

  function applyAll(scope) {
    if (!scope) return;
    applying = true;
    try {
      applyDataCopy(scope);
      var els = scope.nodeType === 1 ? [scope].concat([].slice.call(scope.querySelectorAll('*'))) : [];
      for (var i = 0; i < els.length; i++) {
        var el = els[i];
        if (skipped(el)) continue;
        translateAttrs(el);
        translateElement(el);
      }
    } finally { applying = false; }
  }

  function applyHead() {
    var tt = translateString(doc.title);
    if (tt != null) doc.title = strip(tt);
    var md = doc.querySelector('meta[name="description"]');
    if (md) { var d = translateString(md.content); if (d != null) md.content = strip(d); }
  }

  function wireToggles(scope) {
    var btns = (scope || doc).querySelectorAll('[data-lang-toggle]');
    for (var i = 0; i < btns.length; i++) {
      var b = btns[i];
      if (AR) {
        b.textContent = get(AR_COPY, 'nav.language') || 'English';
        b.setAttribute('aria-label', get(AR_COPY, 'nav.languageAria') || 'English');
        b.setAttribute('lang', 'en');
      } else {
        b.textContent = (EN_COPY && get(EN_COPY, 'nav.language')) || 'العربية';
        b.setAttribute('aria-label', (EN_COPY && get(EN_COPY, 'nav.languageAria')) || 'Switch to Arabic');
        b.setAttribute('lang', 'ar');
      }
      b.setAttribute('data-i18n-skip', '');
      if (!b.__sindyanLang) {
        b.__sindyanLang = true;
        b.addEventListener('click', function (e) { e.preventDefault(); set(AR ? 'en' : 'ar'); });
      }
    }
  }

  function set(next) {
    if (next !== 'ar' && next !== 'en') return;
    var saved = store(false, next);
    var url = new URL(location.href);
    if (saved) url.searchParams.delete('lang'); else url.searchParams.set('lang', next);
    if (next === lang && url.href === location.href) return;
    try { sessionStorage.setItem('sindyan-lang-y', String(window.scrollY || 0)); } catch (e) {}
    location.href = url.href; // reload: simplest and robust (3D scene, carousel, fitted wordmark all re-init)
  }

  function observe() {
    if (observer || !window.MutationObserver) return;
    var queue = [], scheduled = false;
    function flush() {
      scheduled = false;
      var q2 = queue; queue = [];
      for (var i = 0; i < q2.length; i++) {
        var n = q2[i];
        if (!n.isConnected) continue;
        var el = n.nodeType === 1 ? n : n.parentElement;
        if (!el || skipped(el)) continue;
        applyAll(el);
      }
      if (doc.title) applyHead();
    }
    observer = new MutationObserver(function (muts) {
      if (applying) return;
      for (var i = 0; i < muts.length; i++) {
        var m = muts[i];
        if (m.type === 'childList') { for (var j = 0; j < m.addedNodes.length; j++) queue.push(m.addedNodes[j]); if (m.target.nodeType === 1) queue.push(m.target); }
        else queue.push(m.target);
      }
      if (!scheduled) { scheduled = true; setTimeout(flush, 0); }
    });
    observer.observe(doc.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    var ti = doc.querySelector('title');
    if (ti) observer.observe(ti, { childList: true, characterData: true, subtree: true });
  }

  // alert() texts written in the page (newsletter thanks)
  if (AR && window.alert) {
    var _alert = window.alert;
    window.alert = function (msg) { var r = translateString(msg); return _alert.call(window, r != null ? strip(r) : msg); };
  }

  /* ------------------------------------------------------------------ boot */
  function fetchJSON(u) {
    return fetch(u, { cache: 'no-cache' }).then(function (r) { if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); });
  }
  var base = 'assets/content/';
  var loading = AR
    ? Promise.all([fetchJSON(base + 'copy.ar.json'), fetchJSON(base + 'copy.json').catch(function () { return {}; }), fetchJSON(base + 'data.json').catch(function () { return null; })])
    : fetchJSON(base + 'copy.json').then(function (en) { return [null, en, null]; }).catch(function () { return [null, null, null]; });

  var domReady = new Promise(function (res) {
    if (doc.readyState !== 'loading') res(); else doc.addEventListener('DOMContentLoaded', res, { once: true });
  });

  // wait (max ~1.2 s) for the Arabic faces, so the page reveals once, and code that measures
  // text on "sindyan:lang" (fitted wordmark, carousel) measures the final glyphs
  function arabicFonts() {
    if (!AR || !doc.fonts || !doc.fonts.load) return Promise.resolve();
    var cap = new Promise(function (res) { setTimeout(res, 1200); });
    var load = fontCss.then(function () {
      return Promise.all([
        doc.fonts.load('400 16px "IBM Plex Sans Arabic"', 'سنديان'),
        doc.fonts.load('600 16px "IBM Plex Sans Arabic"', 'سنديان'),
        doc.fonts.load('700 16px "IBM Plex Sans Arabic"', 'سنديان'),
        doc.fonts.load('700 16px "Aref Ruqaa"', 'سنديان')
      ]);
    }).catch(function () {});
    return Promise.race([load, cap]);
  }

  api.ready = Promise.all([loading, domReady]).then(function (r) {
    var ar = r[0][0], en = r[0][1], data = r[0][2];
    EN_COPY = en;
    if (AR && ar) {
      AR_COPY = ar;
      buildIndex(en || {}, data);
      applyHead();
      applyAll(doc.body);
      observe();
    }
    wireToggles();
    return arabicFonts().then(function () {
      reveal();
      try { window.dispatchEvent(new CustomEvent('sindyan:lang', { detail: { lang: lang, dir: api.dir } })); } catch (e) {}
      return api;
    });
  }).catch(function (err) {
    if (window.console) console.warn('[i18n]', err);
    domReady.then(function () { wireToggles(); reveal(); });
    return api;
  });

  // wire the toggle as soon as the DOM exists, even before copy arrives
  domReady.then(function () { wireToggles(); });
})();
/* lead (round 9 QA): after a language switch, return to the same place on the page */
(function () {
  var y = null;
  try { y = sessionStorage.getItem('sindyan-lang-y'); sessionStorage.removeItem('sindyan-lang-y'); } catch (e) {}
  if (y == null) return;
  y = +y || 0;
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.addEventListener('load', function () {
    setTimeout(function () {
      if (window.lenis && window.lenis.scrollTo) window.lenis.scrollTo(y, { immediate: true, force: true });
      else window.scrollTo(0, y);
    }, 400);
  });
})();

// one anonymous count per page view, on the live website only
if (/(^|\.)sindyanholding\.com$/.test(location.hostname) && window.top === window && navigator.sendBeacon) navigator.sendBeacon('/api/visit', location.pathname);
