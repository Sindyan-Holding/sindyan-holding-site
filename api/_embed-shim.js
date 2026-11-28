/* The script api/embed.js injects as the first thing in <head> of every proxied page.
 * It runs inside the iframe only. It makes the framed site's own JavaScript talk to /embed/<id>/... instead of to "/",
 * keeps its storage and cookies apart from the other proxied sites (they all share the Sindyan origin), and
 * stops service workers, frame-busting and links that would take the visitor out of the frame.
 * C = { id, prefix: "/embed/<id>", hosts: [upstream host names], origin: "https://upstream", spoof: bool }
 */
function shimBody() {
  return function (C) {
    'use strict';
    var w = window, d = document, L = w.location, P = C.prefix, hist = w.history;
    if (w.__SINDYAN_EMBED) return;
    w.__SINDYAN_EMBED = C.id;
    // Turbopack (Next.js 15+) derives chunk ids by cutting this base path off the script URLs; the HTML now says /embed/<id>/_next/...
    w.TURBOPACK_CHUNK_BASE_PATH = P + '/_next/';
    w.__embedErrors = [];
    function note(m) { if (w.__embedErrors.length < 100) w.__embedErrors.push(m); }
    // every patch below runs in its own guard: an engine that lacks or locks one API (Safari, Firefox, an old WebView) loses that patch only, never the page
    function guard(name, fn) { try { fn(); } catch (e) { note('patch ' + name + ' failed: ' + String(e && e.message || e).slice(0, 120)); } }
    w.addEventListener('error', function (e) { note(String(e.message) + ' @' + String(e.filename || '').slice(-60) + ':' + e.lineno + (e.error && e.error.stack ? ' ' + String(e.error.stack).slice(0, 500) : '')); });
    ['error', 'warn'].forEach(function (k) { var o = console[k]; console[k] = function () { try { note(k + ': ' + Array.prototype.slice.call(arguments).map(String).join(' ').slice(0, 400)); } catch (e) { /* ignore */ } return o.apply(console, arguments); }; });
    w.addEventListener('unhandledrejection', function (e) { note('rejection: ' + String(e.reason && (e.reason.stack || e.reason.message) || e.reason).slice(0, 300)); });

    // 1. Apps that route on location.pathname (Next.js) must see "/en", not "/embed/naspire/en".
    //    Only the visible URL of this iframe changes; every network call below still goes to the prefix.
    var nPush = hist.pushState, nRepl = hist.replaceState;
    function hasPrefix(p) { return p === P || p.indexOf(P + '/') === 0; }
    guard('spoof', function () {
      if (C.spoof && hasPrefix(L.pathname)) nRepl.call(hist, hist.state, '', (L.pathname.slice(P.length) || '/') + L.search + L.hash);
    });

    function sameSite(host) { return C.hosts.indexOf(String(host).toLowerCase()) >= 0; }
    // strings, URL objects, and Trusted Types script URLs (webpack hands those to script.src)
    function str(u) {
      if (typeof u === 'string') return u;
      if (u && typeof u === 'object') {
        if (typeof u.href === 'string') return u.href;
        if (w.TrustedScriptURL && u instanceof w.TrustedScriptURL) return String(u);
      }
      return null;
    }

    // fix(): root-absolute, relative and same-upstream URLs -> /embed/<id>/... ; everything else untouched
    function fix(u) {
      var s = str(u);
      if (s === null || s === '' || s.charAt(0) === '#' || /^(data|blob|javascript|mailto|tel|about):/i.test(s)) return u;
      var a;
      try { a = new URL(s, L.href); } catch (e) { return u; }
      if (a.protocol !== 'http:' && a.protocol !== 'https:') return u;
      var path = a.pathname + a.search + a.hash;
      if (a.host === L.host) return hasPrefix(a.pathname) ? u : P + path;
      if (sameSite(a.hostname)) return P + path;
      return u;
    }
    function fixSet(v) {
      if (typeof v !== 'string' || v.indexOf(',') < 0 && !/\s/.test(v.trim())) return fix(v);
      return v.split(',').map(function (part) {
        var m = part.match(/^(\s*)(\S+)([\s\S]*)$/);
        return m ? m[1] + fix(m[2]) + m[3] : part;
      }).join(',');
    }
    // the real address of a page of the framed site (for links that open in a new tab, where the proxy is not wanted)
    function real(u) {
      var s = str(u);
      if (s === null) return u;
      try {
        var a = new URL(s, L.href);
        if (a.host === L.host) return C.origin + (hasPrefix(a.pathname) ? a.pathname.slice(P.length) || '/' : a.pathname) + a.search + a.hash;
      } catch (e) { /* ignore */ }
      return u;
    }

    // 2. network
    var NReq = w.Request, nFetch = w.fetch, nOpen = w.open;
    guard('fetch', function () {
      if (!nFetch) return;
      w.fetch = function (i, init) {
        try {
          if (typeof i === 'string' || (typeof URL !== 'undefined' && i instanceof URL)) i = fix(i);
          else if (i && typeof i.url === 'string') { var f = fix(i.url); if (f !== i.url) i = new NReq(f, i); }
        } catch (e) { /* ignore */ }
        return nFetch.call(w, i, init);
      };
    });
    guard('Request', function () {
      if (!NReq) return;
      var R = function (i, init) { return new NReq(typeof i === 'string' || (typeof URL !== 'undefined' && i instanceof URL) ? fix(i) : i, init); };
      R.prototype = NReq.prototype;
      try { Object.setPrototypeOf(R, NReq); } catch (e) { /* ignore */ }
      w.Request = R;
    });
    guard('XMLHttpRequest', function () {
      var xo = w.XMLHttpRequest && w.XMLHttpRequest.prototype.open;
      if (xo) w.XMLHttpRequest.prototype.open = function (m, u) { var a = Array.prototype.slice.call(arguments); a[1] = fix(u); return xo.apply(this, a); };
    });
    guard('sendBeacon', function () {
      if (navigator.sendBeacon) { var nb = navigator.sendBeacon; navigator.sendBeacon = function (u, data) { return nb.call(navigator, fix(u), data); }; }
    });
    ['EventSource', 'Worker', 'SharedWorker'].forEach(function (name) {
      guard(name, function () {
        var N = w[name];
        if (!N) return;
        var W = function (u, o) { return new N(fix(u), o); };
        W.prototype = N.prototype;
        try { Object.setPrototypeOf(W, N); } catch (e) { /* ignore */ }
        w[name] = W;
      });
    });
    guard('open', function () {
      w.open = function (u) { var a = Array.prototype.slice.call(arguments); if (u) a[0] = real(u); return nOpen.apply(w, a); };
    });
    guard('serviceWorker', function () {
      if (navigator.serviceWorker && navigator.serviceWorker.register) {
        navigator.serviceWorker.register = function () { return Promise.reject(new DOMException('Service workers are switched off inside the Sindyan frame', 'SecurityError')); };
      }
    });

    // 3. attributes and properties set from script
    var URLATTR = { src: 1, href: 1, action: 1, poster: 1, formaction: 1, data: 1, 'xlink:href': 1 };
    var SETATTR = { srcset: 1, imagesrcset: 1, 'data-srcset': 1 };
    var nSet = Element.prototype.setAttribute;
    guard('setAttribute', function () {
      Element.prototype.setAttribute = function (n, v) {
        try {
          var ln = String(n).toLowerCase();
          if (typeof v === 'string' || typeof v === 'object' && v) {
            if (URLATTR[ln]) v = fix(v);
            else if (SETATTR[ln]) v = fixSet(v);
            else if (ln.indexOf('data-') === 0 && /(src|href|url|bg|background|image|poster)/.test(ln)) v = fix(v);
          }
        } catch (e) { /* ignore */ }
        return nSet.call(this, n, v);
      };
    });
    function hook(ctor, prop, many) {
      guard(ctor + '.' + prop, function () {
        var proto = w[ctor] && w[ctor].prototype, desc = proto && Object.getOwnPropertyDescriptor(proto, prop);
        if (!desc || !desc.set || desc.configurable === false) return;
        Object.defineProperty(proto, prop, {
          configurable: true, enumerable: desc.enumerable, get: desc.get,
          set: function (v) { desc.set.call(this, many ? fixSet(v) : fix(v)); }
        });
      });
    }
    [['HTMLScriptElement', 'src'], ['HTMLLinkElement', 'href'], ['HTMLImageElement', 'src'], ['HTMLIFrameElement', 'src'],
     ['HTMLSourceElement', 'src'], ['HTMLMediaElement', 'src'], ['HTMLTrackElement', 'src'], ['HTMLEmbedElement', 'src'],
     ['HTMLObjectElement', 'data'], ['HTMLInputElement', 'src'], ['HTMLAnchorElement', 'href'], ['HTMLAreaElement', 'href'],
     ['HTMLFormElement', 'action'], ['HTMLBaseElement', 'href']].forEach(function (x) { hook(x[0], x[1], false); });
    [['HTMLImageElement', 'srcset'], ['HTMLSourceElement', 'srcset'], ['HTMLLinkElement', 'imageSrcset']].forEach(function (x) { hook(x[0], x[1], true); });

    // 4. history: keep the visible URL consistent with the chosen mode
    function hfix(u) {
      if (u === null || u === undefined) return u;
      try {
        var a = new URL(String(u), L.href);
        if (a.host !== L.host) return u;
        if (!C.spoof) return fix(u);
        return hasPrefix(a.pathname) ? (a.pathname.slice(P.length) || '/') + a.search + a.hash : u;
      } catch (e) { return u; }
    }
    guard('pushState', function () { hist.pushState = function (s, t, u) { return nPush.call(hist, s, t, hfix(u)); }; });
    guard('replaceState', function () { hist.replaceState = function (s, t, u) { return nRepl.call(hist, s, t, hfix(u)); }; });

    // 5. storage and cookies: all proxied sites share the Sindyan origin, so each gets its own namespace
    var KP = '__e_' + C.id + '__';
    function nsStorage(real) {
      var methods = {
        getItem: function (k) { return real.getItem(KP + k); },
        setItem: function (k, v) { real.setItem(KP + k, v); },
        removeItem: function (k) { real.removeItem(KP + k); },
        key: function (i) { var ks = keys(); return i < ks.length ? ks[i] : null; },
        clear: function () { keys().forEach(function (k) { real.removeItem(KP + k); }); }
      };
      function keys() {
        var out = [];
        for (var i = 0; i < real.length; i++) { var k = real.key(i); if (k && k.indexOf(KP) === 0) out.push(k.slice(KP.length)); }
        return out;
      }
      return new Proxy({}, {
        get: function (t, p) {
          if (p === 'length') return keys().length;
          if (typeof p === 'string' && methods.hasOwnProperty(p)) return methods[p];
          if (p === Symbol.toStringTag) return 'Storage';
          if (typeof p !== 'string') return undefined;
          var v = real.getItem(KP + p); return v === null ? undefined : v;
        },
        set: function (t, p, v) { if (typeof p === 'string') real.setItem(KP + p, String(v)); return true; },
        has: function (t, p) { return typeof p === 'string' && (methods.hasOwnProperty(p) || p === 'length' || real.getItem(KP + p) !== null); },
        deleteProperty: function (t, p) { if (typeof p === 'string') real.removeItem(KP + p); return true; },
        ownKeys: function () { return keys(); },
        getOwnPropertyDescriptor: function (t, p) {
          if (typeof p !== 'string') return undefined;
          var v = real.getItem(KP + p);
          return v === null ? undefined : { value: v, writable: true, enumerable: true, configurable: true };
        }
      });
    }
    ['localStorage', 'sessionStorage'].forEach(function (n) {
      guard(n, function () {         // storage blocked (Safari private mode, "block all cookies"): reading w[n] throws, and the site then sees what it would see without us
        var real = w[n], ns = nsStorage(real);
        Object.defineProperty(w, n, { configurable: true, enumerable: true, get: function () { return ns; } });
      });
    });
    guard('cookie', function () {
      var cd = Object.getOwnPropertyDescriptor(Document.prototype, 'cookie');
      if (cd && cd.get && cd.set) {
        Object.defineProperty(d, 'cookie', {
          configurable: true,
          get: function () {
            return cd.get.call(d).split(/;\s*/).filter(function (c) { return c.indexOf(KP) === 0; })
              .map(function (c) { return c.slice(KP.length); }).join('; ');
          },
          set: function (v) {
            var parts = String(v).split(';');
            parts[0] = KP + parts[0].replace(/^\s+/, '');
            var rest = parts.slice(1).filter(function (x) { return !/^\s*(path|domain)\s*=/i.test(x); });
            cd.set.call(d, parts[0] + ';' + rest.join(';') + '; path=/');
          }
        });
      }
    });

    // 6. links and forms that would leave the frame or miss the prefix
    // a link opened in a new tab with a modifier key or the middle button goes to the real site: a tab of its own is not a frame, so the proxy would refuse it
    function newTabLink(e) {
      if (e.defaultPrevented) return false;
      var el = e.target;
      while (el && el.nodeType === 1 && el.tagName !== 'A' && el.tagName !== 'AREA') el = el.parentNode;
      if (!el || el.nodeType !== 1) return false;
      var h = el.getAttribute('href');
      if (!h || h.charAt(0) === '#') return false;
      var a;
      try { a = new URL(el.href); } catch (x) { return false; }
      if (a.protocol !== 'http:' && a.protocol !== 'https:') return false;
      e.preventDefault(); nOpen.call(w, real(a.href), '_blank', 'noopener');
      return true;
    }
    guard('auxclick', function () {
      d.addEventListener('auxclick', function (e) { if (e.button === 1) newTabLink(e); }, false);
    });
    guard('click', function () { d.addEventListener('click', function (e) {
      if (e.defaultPrevented) return;
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey) { if (!e.button) newTabLink(e); return; }
      if (e.altKey) return;
      var el = e.target;
      while (el && el.nodeType === 1 && el.tagName !== 'A' && el.tagName !== 'AREA') el = el.parentNode;
      if (!el || el.nodeType !== 1) return;
      var h = el.getAttribute('href');
      if (!h || h.charAt(0) === '#') return;
      var a;
      try { a = new URL(el.href); } catch (x) { return; }
      if (a.protocol !== 'http:' && a.protocol !== 'https:') return;
      var tgt = (el.getAttribute('target') || '').toLowerCase();
      if (a.host !== L.host && !sameSite(a.hostname)) {          // another website: new tab
        e.preventDefault(); nOpen.call(w, a.href, '_blank', 'noopener'); return;
      }
      if (tgt === '_blank') { e.preventDefault(); nOpen.call(w, real(a.href), '_blank', 'noopener'); return; }
      if (a.host !== L.host || !hasPrefix(a.pathname)) { e.preventDefault(); L.assign(fix(a.href)); }
    }, false); });
    guard('submit', function () { d.addEventListener('submit', function (e) {
      var f = e.target;
      if (f && f.tagName === 'FORM' && !e.defaultPrevented) { try { nSet.call(f, 'action', fix(f.getAttribute('action') || L.href)); } catch (x) { /* ignore */ } }
    }, true); });

    // 7. tell the Sindyan page around us how we are doing. Needed when that page is on another origin (a local copy showing the production
    //    proxy), where it cannot read this document. Only the site id and a state word are sent.
    guard('status', function () {
      var up = w.parent;
      if (!up || up === w) return;
      function post(state) { try { up.postMessage({ sindyanEmbed: C.id, state: state }, '*'); } catch (e) { /* ignore */ } }
      function blank() {
        var b = d.body;
        if (!b) return true;
        var t = String(b.innerText || '').replace(/\s+/g, '');
        return t.length < 20 && !b.querySelector('img, canvas, video, svg, iframe');
      }
      var n = 0, started = false;
      function check() {
        var bl = blank();
        post(bl ? 'blank' : 'content');
        if (bl && n++ < 10) setTimeout(check, 3000);
      }
      function start() { if (started) return; started = true; setTimeout(check, 6000); }
      post('ready');
      if (d.readyState === 'complete') start(); else w.addEventListener('load', start);
      setTimeout(start, 15000);
    });
  };
}

module.exports = function shimSource(cfg) {
  const src = shimBody().toString().split('\n').filter((l) => !/^\s*\/\/ /.test(l)).map((l) => l.replace(/^\s+/, '')).join('\n');
  return '(' + src + ')(' + JSON.stringify(cfg).replace(/</g, '\\u003c') + ');';
};
