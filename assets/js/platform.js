/* =====================================================================
   Sindyan Holding: platform page (platform.html?id=<platformId>)
   Details on one side, the live website in an iframe on the other.
   Data: window.SINDYAN_PLATFORMS = { list: [...], ui: copy.platformPage }
   Text nodes get data-copy keys, so assets/js/i18n.js can translate them.
   ===================================================================== */
(function () {
  'use strict';
  var D = window.SINDYAN_PLATFORMS;
  if (!D || !D.list || !D.list.length) return;
  var $ = function (id) { return document.getElementById(id); };
  var list = D.list;

  var params = new URLSearchParams(location.search);
  var id = params.get('id') || (location.hash.match(/^#([\w-]+)$/) || [])[1];
  var idx = 0;
  for (var i = 0; i < list.length; i++) if (list[i].id === id) { idx = i; break; }
  var p = list[idx];
  var c = p.copy || {};

  function initials(name) {
    var w = name.replace(/[^A-Za-z0-9 ]/g, ' ').trim().split(/\s+/);
    return ((w[0] || '')[0] + ((w[1] || '')[0] || (w[0] || '')[1] || '')).toUpperCase();
  }
  function setText(el, text, key) {
    if (!el) return;
    el.textContent = text || '';
    if (key) el.setAttribute('data-copy', key); else el.removeAttribute('data-copy');
  }
  var pool = list.filter(function (x) { return !!x.hub === !!list[idx].hub; });   // the 28 platforms, or the two group sites
  var pos = 0;
  for (var j = 0; j < pool.length; j++) if (pool[j].id === list[idx].id) pos = j;
  function counterText() {
    var tpl = (window.SindyanI18n && window.SindyanI18n.t && window.SindyanI18n.t('platformPage.counter')) || (D.ui && D.ui.counter) || '{n} of 28';
    return '';
  }
  function href(pl) { return 'platform.html?id=' + encodeURIComponent(pl.id); }

  // details
  document.title = p.name + ' · Sindyan Holding';
  setText($('plat-name'), p.name);
  setText($('plat-desc'), c.desc || '', c.desc ? 'platforms.' + p.id + '.desc' : null);
  setText($('plat-overview'), c.overview || '', c.overview ? 'platforms.' + p.id + '.overview' : null);
  var mono = initials(p.name);
  setText($('plat-mono'), mono); setText($('plat-mono-lg'), mono);
  var sec = $('plat-sector');
  sec.textContent = p.catName;
  sec.href = 'index.html#sector-' + p.cat;
  $('plat-back').href = 'index.html#sector-' + p.cat;
  var caps = $('plat-caps');
  caps.innerHTML = '';
  (c.capabilities || []).forEach(function (cap, k) {
    var li = document.createElement('li');
    li.textContent = cap;
    li.setAttribute('data-copy', 'platforms.' + p.id + '.capabilities.' + k);
    caps.appendChild(li);
  });
  if (!caps.children.length) { caps.hidden = true; var lab = document.querySelector('.plat__label'); if (lab) lab.hidden = true; }
  $('plat-visit').href = p.url;
  $('plat-ext').href = p.url;
  setText($('plat-url'), p.domain);

  // pager
  var prev = pool[(pos - 1 + pool.length) % pool.length], next = pool[(pos + 1) % pool.length];
  $('plat-prev').href = href(prev); $('plat-prev').title = prev.name;
  $('plat-next').href = href(next); $('plat-next').title = next.name;
  setText($('plat-count'), counterText());
  window.addEventListener('sindyan:lang', function () { setText($('plat-count'), counterText()); });

  // the live site
  // How a site is shown is decided at RUNTIME. Four ways, in the order a visitor is most likely to need them:
  //   proxy   (the 7 sites of PROXY_IDS, which refuse to be framed): this website's own /embed/<id>/... proxy (api/embed.js), same origin
  //   remote  (a copy of this website on the visitor's own machine with no proxy: python -m http.server, Live Server, file://):
  //           the PRODUCTION proxy, https://sindyan-holding.vercel.app/embed/<id>/..., which allows localhost and file: as framing parents
  //   direct  (every other site): its own address in the frame
  //   panel   (a calm "opens in its own tab" panel) ONLY when the site truly cannot be shown: after two retries of the proxy, an
  //           offline or parked domain, or a site that refuses framing and cannot be proxied.
  // Slow or blank is never the panel: a small notice with Reload and "Open site in new tab" floats over the frame, which stays in place.
  // /api/frame-check (api/frame-check.js) reads each site's real headers; for the 7 proxied sites it is only a hint (a failed, slow or
  // odd answer never decides anything). p.frame (written by the build) is a hint for the first moment.
  // Every decision is traced; one line "[sindyan-frame] ..." is written to the console at the start and at every end state.
  var frame = $('plat-frame'), loading = $('plat-loading'), stage = document.querySelector('.plat__stage'), reload = $('plat-reload');
  frame.title = p.name;
  var REMOTE = 'https://sindyan-holding.vercel.app';
  // test switch: &remote=http://localhost:3333 uses another local server's proxy instead of production (localhost addresses only)
  var rt = location.search.match(/[?&]remote=(http:\/\/(?:localhost|127\.0\.0\.1):\d{2,5})(?:&|$)/);
  if (rt) REMOTE = rt[1];
  // = "sites" in api/_embed-config.json. Kept here too so an old cached platform.html (older build hints) still goes through the proxy.
  var PROXY_IDS = ['brudertc', 'raknty', 'thankyoulinda', 'naspire', 'addmission', 'dazzledin', 'irbidcharter'];
  var proxied = PROXY_IDS.indexOf(p.id) >= 0 || p.frame === 'blocked';
  var HOST = location.hostname.replace(/^\[|\]$/g, '');
  var isFile = location.protocol === 'file:';
  var isLocalHost = isFile || HOST === 'localhost' || HOST === '127.0.0.1' || HOST === '::1' || /\.localhost$/.test(HOST);
  var done = false, started = false, optimistic = false, pendingLoad = false;
  var frameSrc = p.url;       // what the iframe shows: the real site, or a proxy address
  var viaProxy = false;       // same-origin proxy (the frame can be read)
  var remote = false;         // production proxy from another origin (the frame cannot be read; it reports through postMessage)
  var mode = 'pending', directOk = '', stage0 = Date.now(), remoteReady = false;
  var slowTimer = 0, stallTimer = 0, readyPoll = 0, blankTimer = 0, loadedAt = 0;
  var STALL_MS = 20000;       // no load by then: a notice (and one more try for the proxy), never the panel
  // Frames of other sites may not send us anywhere: no allow-top-navigation, so a frame-busting script ("if (top != self) top.location = ...")
  // cannot replace this page. A click on a link that targets the top window still works (by user activation).
  var SANDBOX_DIRECT = 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads allow-presentation allow-top-navigation-by-user-activation';
  // The proxied site runs on this origin (or on the production one), so it must not be able to navigate us either. See _lab/embed-fixes.md.
  var SANDBOX_PROXY = 'allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-modals allow-downloads';

  var trace = [];
  function note(step) { trace.push(step); }
  function say(state) {
    var line = '[sindyan-frame] ' + p.id + ' ' + state + ' | mode=' + mode + ' | page=' + (isFile ? 'file' : location.host) + ' | hint=' + (p.frame || '-') +
      ' | proxied=' + (proxied ? 1 : 0) + ' | path=' + trace.join('>') + ' | ' + (Date.now() - stage0) + 'ms | ' + String(navigator.userAgent).slice(0, 90);
    try { window.__sindyanFrame = { id: p.id, state: state, mode: mode, path: trace.slice() }; console.info(line); } catch (e) { /* no console */ }
  }
  function ui(k, d) { return (D.ui && D.ui[k]) || d; }
  function i18n(root) { try { if (window.SindyanI18n && window.SindyanI18n.apply) window.SindyanI18n.apply(root); } catch (e) { /* ignore */ } }

  // ---- the small notice over the frame (slow or blank): never replaces the frame ----
  var soft = null, softKind = '';
  function softEl() {
    if (soft) return soft;
    var view = document.querySelector('.plat__view');
    if (!view) return null;
    soft = document.createElement('div');
    soft.setAttribute('role', 'status');
    soft.style.cssText = 'display:none;position:absolute;left:50%;bottom:16px;transform:translateX(-50%);z-index:3;box-sizing:border-box;max-width:calc(100% - 24px);flex-wrap:wrap;gap:8px 14px;align-items:center;justify-content:center;padding:10px 16px;border-radius:16px;background:var(--card,#fff);color:var(--ink,#111);border:1px solid var(--line,rgba(0,0,0,.15));box-shadow:0 10px 30px rgba(0,0,0,.18);font:500 .875rem/1.4 var(--font-body,system-ui,sans-serif);text-align:center';
    var t = document.createElement('span');
    t.setAttribute('data-copy', 'platformPage.softNote');
    t.textContent = ui('softNote', 'This page is taking a while to appear.');
    var btn = 'cursor:pointer;font:600 .8125rem/1 var(--font-body,system-ui,sans-serif);padding:8px 14px;border-radius:999px;border:1px solid var(--line,rgba(0,0,0,.25));background:transparent;color:inherit;text-decoration:none;white-space:nowrap';
    var r = document.createElement('button');
    r.type = 'button'; r.style.cssText = btn;
    r.setAttribute('data-copy', 'platformPage.reloadBtn');
    r.textContent = ui('reloadBtn', 'Reload');
    r.addEventListener('click', function () { if (reload) reload.click(); });
    var o = document.createElement('a');
    o.href = p.url; o.target = '_blank'; o.rel = 'noopener noreferrer';
    o.style.cssText = btn + ';background:var(--ink,#111);color:var(--card,#fff);border-color:var(--ink,#111)';
    o.setAttribute('data-copy', 'platformPage.openTab');
    o.textContent = ui('openTab', 'Open site in new tab');
    soft.appendChild(t); soft.appendChild(r); soft.appendChild(o);
    view.appendChild(soft);
    i18n(soft);
    return soft;
  }
  function showSoft(kind) {
    var el = softEl();
    if (!el || softKind === kind) return;
    softKind = kind; el.style.display = 'flex';
    note('notice:' + kind); say('notice-' + kind);
  }
  function hideSoft() {
    if (!softKind) return;
    softKind = ''; if (soft) soft.style.display = 'none';
  }

  function loaded() {
    if (done) return;
    done = true; clearTimeout(stallTimer); loadedAt = Date.now();
    if (softKind === 'slow') hideSoft();
    stage.classList.add('is-loaded');
    if (reload) reload.classList.remove('is-spin');
    note('shown'); say('shown');
    if (viaProxy) watchBlank();
  }
  // The proxied site's own scripts may fail to build the page (blank body): the frame stays, with a notice.
  function frameBlank() {
    try {
      var d = frame.contentDocument;
      if (!d || !d.body) return null;
      var t = String(d.body.innerText || '').replace(/\s+/g, '');
      return t.length < 20 && !d.body.querySelector('img,canvas,video,svg,iframe');
    } catch (e) { return null; }
  }
  function watchBlank() {
    clearInterval(blankTimer);
    var n = 0;
    blankTimer = setInterval(function () {
      if (!viaProxy || !frame.parentNode || ++n > 14) { clearInterval(blankTimer); return; }
      if (!done || Date.now() - loadedAt < 6000) return;
      var b = frameBlank();
      if (b === null) return;
      if (b) showSoft('blank'); else { if (softKind === 'blank') hideSoft(); clearInterval(blankTimer); }
    }, 3000);
  }
  // A proxied page announces itself (window.__SINDYAN_EMBED, set by the shim api/embed.js injects). Without that flag the proxy is
  // missing, or answered with its marked error page (502/504/bot wall): retry, then the panel.
  function proxyAlive() {
    try { return !!(frame.contentWindow && frame.contentWindow.__SINDYAN_EMBED === p.id && !frame.contentDocument.querySelector('meta[name="sindyan-embed-error"]')); }
    catch (e) { return false; }
  }
  function onFrameLoad() {
    if (!started || !frame.src || /^about:blank/.test(frame.src)) return;
    if (optimistic) { pendingLoad = true; return; }              // the verdict is not in yet: it decides what this load means
    note('load');
    if (remote) {                                                 // another origin: nothing to read; the shim's "ready" message tells that the page is really there
      loaded();
      setTimeout(function () {
        if (remoteReady || !remote || !frame.parentNode) return;
        // no word from the frame: the production proxy refuses this page as a parent (not deployed yet, or a browser that ignores file: parents)
        if (isFile) showFallback('noserver', 'no-ready-from-frame'); else showSoft('slow');
      }, 12000);
      return;
    }
    if (viaProxy) {
      if (proxyAlive()) { loaded(); return; }
      if (healFrame()) return;
      if (!done) failProxy('no-shim');                            // later navigations inside a shown frame are the site's business
      return;
    }
    loaded();
  }
  frame.addEventListener('load', onFrameLoad);
  // A frame that was already navigated is never navigated again (that would add a history entry, and Back would then show the old or a blank
  // frame): it is replaced by a new <iframe> that has the new address from the start, so the history stays as the visitor left it.
  function replaceFrame(src, sandbox) {
    var nf = frame.cloneNode(false);
    nf.removeAttribute('src');
    nf.setAttribute('sandbox', sandbox || frame.getAttribute('sandbox') || SANDBOX_DIRECT);
    nf.addEventListener('load', onFrameLoad);
    nf.src = src;
    frame.parentNode.replaceChild(nf, frame);
    frame = nf;
  }
  // Back (or Forward) after a reload can make the browser request a page at the address the site showed (a Next.js site shows /en/about,
  // not /embed/<id>/en/about; see api/_embed-shim.js), which is a page of THIS website, not of the site. Put the prefix back, at most twice.
  var heals = 0;
  function healFrame() {
    try {
      var L = frame.contentWindow.location, pre = '/embed/' + encodeURIComponent(p.id);
      if (heals >= 2 || L.origin !== location.origin || L.pathname === pre || L.pathname.indexOf(pre + '/') === 0) return false;
      heals++;
      L.replace(pre + L.pathname + L.search + L.hash);
      return true;
    } catch (e) { return false; }
  }
  // The proxy can fail (a slow upstream, a 502/504, a bot wall): try the proxied start page again, twice at most, before anything else.
  var retries = 0, bonus = false;
  function retryProxy() {
    if (!viaProxy || retries >= 2 || !frame.parentNode) return false;
    retries++; done = false;
    note('retry' + retries);
    armTimers();
    setTimeout(function () {
      if (!viaProxy || !frame.parentNode) return;
      try { frame.contentWindow.location.replace(frameSrc); } catch (e) { replaceFrame(frameSrc, SANDBOX_PROXY); }
    }, retries === 1 ? 800 : 3000);
    return true;
  }
  // The proxy failed for good (retries used up). Find out why in one request, then pick the last honest option.
  function failProxy(why) {
    note('fail:' + why);
    if (retryProxy()) return;
    var dead = false;
    function end(kind) {
      if (dead) return; dead = true;
      note('diag:' + kind);
      if (kind === 'proxy-200' && !bonus) { bonus = true; retries = 1; if (retryProxy()) return; }     // the proxy answers now: one more try
      if (kind === 'noserver') {
        if (isLocalHost) { startRemote('no-local-proxy'); return; }
        showFallback('noserver', 'no-proxy-on-this-server'); return;
      }
      if (directOk) { note('direct-fallback'); viaProxy = false; mode = 'direct'; done = false; startFrame(directOk, SANDBOX_DIRECT); return; }
      showFallback('blocked', 'proxy-failed-' + kind);
    }
    var ctl = window.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { if (ctl) ctl.abort(); end('timeout'); }, 8000);
    try {
      fetch(proxyUrl(), { method: 'HEAD', cache: 'no-store', signal: ctl ? ctl.signal : undefined })
        .then(function (r) { clearTimeout(t); end(r.status === 404 && !r.headers.get('x-robots-tag') ? 'noserver' : 'proxy-' + r.status); })
        .catch(function () { clearTimeout(t); end('network'); });
    } catch (e) { clearTimeout(t); end('network'); }
  }
  function armTimers() {
    clearTimeout(slowTimer); clearTimeout(stallTimer);
    slowTimer = setTimeout(function () { stage.classList.add('is-slow'); }, 6000);
    stallTimer = setTimeout(function () {
      if (done) return;
      showSoft('slow');                                           // the frame stays; the notice has Reload and Open site in new tab
      if (viaProxy) retryProxy();
    }, STALL_MS);
  }
  function startFrame(src, sandbox) {
    started = true;
    if (!viaProxy && !remote) mode = 'direct';
    var sb = sandbox || SANDBOX_DIRECT;
    armTimers();
    frameSrc = src || p.url;
    note('frame:' + mode);
    if (frame.parentNode && frame.getAttribute('src')) replaceFrame(frameSrc, sb);
    else { frame.setAttribute('sandbox', sb); frame.src = frameSrc; }
  }
  function proxyUrl() {
    var u; try { u = new URL(p.url); } catch (e) { u = { pathname: '/', search: '' }; }
    return '/embed/' + encodeURIComponent(p.id) + (u.pathname || '/') + (u.search || '');
  }
  function startProxy() {
    optimistic = false; pendingLoad = false; done = false;
    viaProxy = true; remote = false; retries = 0; bonus = false; mode = 'proxy';
    startFrame(proxyUrl(), SANDBOX_PROXY);
    // The proxied page is same-origin, so its readiness can be read: do not wait for the load event, which a single hung
    // third-party request can delay by many seconds although the page is already showing.
    clearInterval(readyPoll);
    var since = 0;
    readyPoll = setInterval(function () {
      if (done || !viaProxy || !frame.parentNode) { clearInterval(readyPoll); return; }
      try {
        var d = frame.contentDocument;
        if (!(proxyAlive() && d && d.body && d.body.children.length)) return;
        if (d.readyState === 'complete') since = since || 1;                    // the load event will follow at once
        else if (d.readyState === 'interactive') since = since || Date.now();   // DOM is ready, still fetching: give it 2.5 s, then show it
        if (since && (since === 1 || Date.now() - since > 2500)) { clearInterval(readyPoll); loaded(); }
      } catch (e) { /* not ready yet */ }
    }, 400);
  }
  // The same proxy, but the PRODUCTION one, for a copy of this website that has no proxy of its own (a plain static server or file://).
  // The frame is on another origin: it cannot be read, so readiness is the load event (or the shim's "ready" message) and the
  // blank check is the shim's message too. api/embed.js allows localhost and file: as framing parents.
  function startRemote(why) {
    optimistic = false; pendingLoad = false; done = false;
    viaProxy = false; remote = true; mode = 'remote'; remoteReady = false;
    clearInterval(readyPoll);
    note('remote:' + why);
    startFrame(REMOTE + proxyUrl(), SANDBOX_PROXY);
  }
  window.addEventListener('message', function (ev) {
    var m = ev.data;
    if (!m || typeof m !== 'object' || m.sindyanEmbed !== p.id || !started) return;
    try { if (!frame.contentWindow || ev.source !== frame.contentWindow) return; } catch (e) { return; }
    if (ev.origin !== (remote ? REMOTE : location.origin)) return;
    if (m.state === 'ready') { note('msg:ready'); remoteReady = true; if (remote) { loaded(); if (softKind === 'slow') hideSoft(); } }
    else if (m.state === 'blank') { if (done || remote) showSoft('blank'); }
    else if (m.state === 'content') { if (softKind === 'blank') hideSoft(); }
  });

  // the panel: only for a site that truly cannot be shown
  function showFallback(kind, why) {
    var ui2 = D.ui || {};
    var texts = {
      blocked: [ui2.blockedTitle, ui2.blockedNote, 'blocked'],
      offline: [ui2.offlineTitle, ui2.offlineNote, 'offline'],
      noserver: [ui2.noServerTitle || 'This preview needs the Sindyan local server',
        ui2.noServerNote || 'Open this preview with the Sindyan local server (double-click "Start Local Preview.command" in the project folder), or use https://sindyan-holding.vercel.app. Visit website opens this company in its own tab.', 'noServer']
    }[kind] || [];
    setText($('plat-fb-t'), texts[0] || '', 'platformPage.' + texts[2] + 'Title');
    setText($('plat-fb-b'), texts[1] || '', 'platformPage.' + texts[2] + 'Note');
    setText($('plat-mono-fb'), mono);
    $('plat-fb-a').href = p.url; $('plat-fb-a').hidden = kind === 'offline';
    $('plat-fallback').hidden = false;
    stage.classList.add('is-loaded', 'is-fallback');
    clearTimeout(slowTimer); clearTimeout(stallTimer); clearInterval(readyPoll); clearInterval(blankTimer);
    hideSoft(); done = true;
    if (frame.parentNode) frame.remove();
    if (reload) reload.hidden = true;
    i18n($('plat-fallback'));
    note('panel:' + (why || kind)); say('PANEL-' + kind + ' (' + (why || kind) + ')');
  }
  // reload: only the site inside the frame, never the Sindyan page around it, and no new history entry (never via about:blank)
  if (reload) reload.addEventListener('click', function () {
    if (!started || !frame.parentNode) return;
    done = false; retries = 0; heals = 0; bonus = false;
    clearInterval(blankTimer); loadedAt = Date.now();
    hideSoft();
    stage.classList.remove('is-loaded', 'is-slow');
    reload.classList.add('is-spin');
    armTimers();
    note('reload');
    if (viaProxy) {
      // same origin: reload the page the visitor is on. Sites that route on the path (Next.js) show a "spoofed" address without the
      // /embed/<id> prefix (see api/_embed-shim.js), which must not be requested as it is: the prefix is put back first.
      try {
        var L = frame.contentWindow.location, pre = '/embed/' + encodeURIComponent(p.id);
        if (L.pathname === pre || L.pathname.indexOf(pre + '/') === 0) { L.reload(); return; }
        L.replace(pre + L.pathname + L.search + L.hash); return;
      } catch (e) { /* use a new frame */ }
    }
    // another origin: the current page cannot be read, so the frame is replaced by a new one at the address this page gave it
    replaceFrame(frameSrc, viaProxy || remote ? SANDBOX_PROXY : SANDBOX_DIRECT);
  });

  function bare(h) { return String(h || '').toLowerCase().replace(/^www\./, ''); }
  function directUrl(j) {
    // api/_sites.json is the single list of start URLs; take the checked URL when it is the same site (it may be newer than the page)
    try {
      var a = new URL(j.url), b = new URL(p.url);
      if (a.protocol === 'https:' && bare(a.hostname) === bare(b.hostname)) return a.href;
    } catch (e) { /* use p.url */ }
    return p.url;
  }
  function samePage(a, b) {
    try { var x = new URL(a), y = new URL(b); return bare(x.hostname) === bare(y.hostname) && x.pathname + x.search === y.pathname + y.search; }
    catch (e) { return a === b; }
  }
  function onVerdict(j) {
    optimistic = false;
    var v = j && j.verdict;
    note('check:' + (v || 'none'));
    if (proxied) {
      // The 7 proxied sites: the check never decides what the visitor sees. Its only use: a site that now allows framing (status 200, no
      // bot wall) is the fallback if the proxy itself fails.
      if (v === 'direct' && j.status === 200 && /allows this site|no framing restriction/.test(j.reason || '') && !/challenge/i.test(j.reason || '')) directOk = directUrl(j);
      return;
    }
    if (v === 'direct') {
      var u = directUrl(j);
      if (!started) startFrame(u);
      else if (!samePage(u, frameSrc) && !done) { pendingLoad = false; startFrame(u); }      // the page's own start URL is outdated
      else if (pendingLoad) { pendingLoad = false; loaded(); }
    } else if (v === 'proxy') { if (!viaProxy) startProxy(); }
    else if (v === 'blocked') showFallback('blocked', 'check-blocked');
    else if (v === 'parked' || v === 'offline') showFallback('offline', 'check-' + v);
    else onNoVerdict();
  }
  function onNoVerdict() {
    // the check timed out, errored or said "unknown": keep what the build's hint started
    optimistic = false;
    note('check:none');
    if (proxied || viaProxy) return;
    if (p.frame === 'offline') showFallback('offline', 'hint-offline');
    else if (!started) startFrame();
    else if (pendingLoad) { pendingLoad = false; loaded(); }
  }
  // /api/frame-check of this server; on a plain static server (404, not JSON, or a file:// page) the PRODUCTION one is asked instead,
  // which a local page may read (it sends CORS headers for localhost). If that is refused too, the build's hint decides.
  function askCheck(base, cb) {
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 12000);
    var finish = function (j) { clearTimeout(timer); cb(j); };
    try {
      fetch(base + '/api/frame-check?id=' + encodeURIComponent(p.id), ctl ? { signal: ctl.signal } : undefined)
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) { finish(j && j.verdict ? j : null); })
        .catch(function () { finish(null); });
    } catch (e) { finish(null); }
  }

  // ---- go ----
  var qs = location.search;
  say('start');
  if (/[?&]embed=proxy\b/.test(qs)) startProxy();                  // test switch: force the proxy
  else if (/[?&]embed=remote\b/.test(qs)) startRemote('forced');   // test switch: force the production proxy
  else if (/[?&]embed=1\b/.test(qs)) startFrame();                 // test switch: force the direct frame
  else {
    if (proxied) {
      // A page on this machine may have no proxy behind it. File pages never do. A local server is asked once (instant when it is a
      // plain static server, which has no /embed): no proxy there means the production proxy.
      if (isFile) startRemote('file');
      else if (isLocalHost) {
        var pc = window.AbortController ? new AbortController() : null;
        var pt = setTimeout(function () { if (pc) pc.abort(); }, 5000), answered = false;
        var go = function (hasProxy, why) {
          if (answered) return; answered = true; clearTimeout(pt);
          note('probe:' + why);
          if (hasProxy) startProxy(); else startRemote('no-local-proxy');
        };
        try {
          fetch(proxyUrl(), { method: 'HEAD', cache: 'no-store', signal: pc ? pc.signal : undefined })
            .then(function (r) { go(!!r.headers.get('x-robots-tag') || r.status !== 404, r.status); })
            .catch(function (e) { go(e && e.name === 'AbortError', e && e.name === 'AbortError' ? 'slow' : 'error'); });   // slow = a server that is busy: assume it is ours
        } catch (e) { go(false, 'throw'); }
      } else startProxy();
    } else if (p.frame === 'ok') { optimistic = true; startFrame(); }
    if (!isFile) {
      askCheck('', function (j) {
        if (j) { onVerdict(j); return; }
        if (isLocalHost && !proxied) askCheck(REMOTE, function (k) { if (k) onVerdict(k); else onNoVerdict(); });
        else onNoVerdict();
      });
    } else if (!proxied) onNoVerdict();
  }
  if (loading) loading.setAttribute('aria-hidden', 'true');

  // keyboard: [ and ] step through platforms (not while typing)
  document.addEventListener('keydown', function (e) {
    if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
    if (e.key === '[') location.href = href(prev);
    if (e.key === ']') location.href = href(next);
  });
})();
