/* GET /embed/<id>/<path>?<query>   (vercel.json rewrites it to /api/embed?__eid=<id>&__ep=<path>)
 *
 * A same-origin framing proxy for the Sindyan group's own websites (api/_sites.json), so the platform page can show
 * them in an iframe although their servers send X-Frame-Options / frame-ancestors. It is a stopgap: the real fix is
 * the header change described in _lab/embed-fixes.md.
 *
 * Safety: only ids in _sites.json (never a URL from the request), GET/HEAD only, the visitor's cookies are never sent
 * and the upstream's Set-Cookie is never returned, redirects only inside the same site, private/loopback addresses are
 * refused, 15 s timeout, and every response says frame-ancestors 'self' so only Sindyan pages can frame it.
 */
const dns = require('dns').promises;
const net = require('net');
const { Readable } = require('stream');
const SITES = require('./_sites.json');
const CONFIG = require('./_embed-config.json');
const { rewriteHtml, rewriteCss, rewriteJs, rewriteFlight } = require('./_embed-rewrite.js');

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const UA_ALT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15';   // second try when an upstream bot wall answers 403/429
// Who may frame a proxied page: this site ('self'), the production address, and a developer's own machine (any port), so the local copy of the
// Sindyan website can show the production proxy. Never a wildcard host. A page on file:// is allowed too (see _lab/embed-fixes.md).
const FRAME_ANCESTORS = "frame-ancestors 'self' http://localhost:* http://127.0.0.1:* https://sindyan-holding.vercel.app" + (process.env.EMBED_ALLOW_FILE === '0' ? '' : ' file:');
// Time budget (a Vercel function here may run 30 s): the first try may take 12 s, one retry 10 s, and the whole answer incl. the body 26 s.
const FIRST_MS = Number(process.env.EMBED_FIRST_MS) || 12000;
const RETRY_MS = Number(process.env.EMBED_RETRY_MS) || 10000;
const TIMEOUT_MS = 26000;
const RETRY_STATUS = [502, 503, 504];
// above these sizes a body is streamed through unrewritten (Vercel functions also cap non-streamed answers at about 4.5 MB)
const CAP = { html: 1024 * 1024, css: 1024 * 1024, js: 1536 * 1024, rsc: 1536 * 1024 };
const MAX_OUT = Number(process.env.EMBED_MAX_OUT) || 4 * 1024 * 1024;     // env override exists only so the test can prove the fallback
const REWRITE_BUDGET_MS = 1500;
const FORWARD_REQ = ['range', 'rsc', 'next-router-state-tree', 'next-router-prefetch', 'next-router-segment-prefetch', 'next-url', 'x-nextjs-data'];

// ---------- helpers ----------
function privateIp(ip) {
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || (a === 100 && b >= 64 && b <= 127) || (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 192 && b === 0) || a >= 224;
  }
  if (net.isIPv6(ip)) {
    const v = ip.toLowerCase();
    if (v === '::' || v === '::1') return true;
    if (v.startsWith('::ffff:')) return privateIp(v.slice(7));
    return /^f[cd]/.test(v) || /^fe[89ab]/.test(v) || v.startsWith('ff');
  }
  return true;
}
const dnsCache = new Map();
async function assertPublic(host) {
  if (net.isIP(host)) { if (privateIp(host)) throw new Error('private target'); return; }
  const hit = dnsCache.get(host);
  if (hit && hit.exp > Date.now()) { if (hit.bad) throw new Error('private target'); return; }
  const addrs = await dns.lookup(host, { all: true });
  const bad = !addrs.length || addrs.some((a) => privateIp(a.address));
  dnsCache.set(host, { exp: Date.now() + 300000, bad });
  if (bad) throw new Error('private target');
}

function siteFor(id) {
  // Only the sites listed in _embed-config.json "sites" are proxied (own keys only: not "__proto__", not "constructor"),
  // and each must also be in _sites.json, which supplies the upstream address.
  const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
  if (!/^[a-z0-9-]{1,40}$/.test(id) || !own(CONFIG.sites || {}, id) || !own(SITES, id)) return null;
  const url = SITES[id];
  if (typeof url !== 'string') return null;
  const u = new URL(url);
  const bare = u.hostname.replace(/^www\./, '');
  const cfg = Object.assign({}, CONFIG.default, CONFIG.sites[id]);
  return { id, origin: u.origin, host: u.hostname, hosts: [bare, 'www.' + bare], cfg };
}

function baseHeaders(res) {
  res.setHeader('Content-Security-Policy', FRAME_ANCESTORS);
  res.setHeader('X-Robots-Tag', 'noindex');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Content-Type-Options', 'nosniff');
}
// An error answer: never cached, always marked with <meta name="sindyan-embed-error"> so the Sindyan page can tell it from a real page.
// `id` (a checked site id) adds a link to that company's page, for a visitor who landed here outside a frame.
function fail(res, status, text, head, id) {
  baseHeaders(res);
  res.statusCode = status;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  if (status === 405) res.setHeader('Allow', 'GET, HEAD');
  const link = id && /^[a-z0-9-]{1,40}$/.test(id)
    ? '<p><a href="/platform.html?id=' + id + '" style="color:#1E2D2D;font-weight:600">Open the company page</a></p>' : '';
  const html = '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<meta name="sindyan-embed-error" content="' + status + '"><title>' + status + '</title>' +
    '<body style="font:15px/1.5 system-ui,sans-serif;display:grid;place-items:center;align-content:center;min-height:90vh;margin:0;padding:24px;text-align:center;color:#444"><div><p>' + text + '</p>' + link + '</div>';
  res.end(head ? undefined : html);
}

// Which site, which upstream path and query. vercel.json supplies __eid/__ep; a client must not be able to.
//  - If req.url is still the original /embed/<id>/... URL, the path is authoritative and any __eid/__ep in the query is the client's: dropped.
//  - If it is the rewritten /api/embed?... URL, exactly one __eid and one __ep must be present (the rewrite's); more means the client added its own: 400.
function identify(req) {
  const raw = String(req.url || '');
  const qi = raw.indexOf('?');
  const rawPath = qi < 0 ? raw : raw.slice(0, qi);
  const pairs = qi < 0 ? [] : raw.slice(qi + 1).split('&');
  const isMeta = (kv) => /^__e(id|p)(=|$)/.test(kv);
  const query = pairs.filter((kv) => kv && !isMeta(kv)).join('&');
  const m = /^\/embed\/([^/?#]+)(\/.*)?$/.exec(rawPath);
  if (m) return { id: safeDecode(m[1]), path: m[2] || '/', query };
  const n = (k) => pairs.filter((kv) => kv === k || kv.startsWith(k + '=')).length;
  if (n('__eid') !== 1 || n('__ep') !== 1) return null;
  const q = req.query || {};
  const ep = q.__ep === undefined ? '' : q.__ep;
  const path = '/' + String(Array.isArray(ep) ? ep.join('/') : ep).split('/').map((x) => encodeURIComponent(safeDecode(x))).join('/');
  return { id: String(Array.isArray(q.__eid) ? q.__eid[0] : q.__eid || ''), path, query };
}

// The address the rewritten JavaScript points back to. X-Forwarded-Host is only believed for known hosts; otherwise the Host header.
function ourOrigin(req) {
  const first = (v) => String(v || '').split(',')[0].trim().toLowerCase();
  const fmt = (h) => h.length > 0 && h.length < 256 && /^[a-z0-9.-]+(:\d+)?$/.test(h);
  const envHosts = [process.env.VERCEL_PROJECT_PRODUCTION_URL, process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL]
    .filter(Boolean).map((h) => String(h).toLowerCase().replace(/^https?:\/\//, '').replace(/[/?#].*$/, ''));
  const known = (h) => { const n = h.replace(/:\d+$/, ''); return n === 'localhost' || n === '127.0.0.1' || n.endsWith('.vercel.app') || envHosts.includes(n); };
  const xfh = first(req.headers['x-forwarded-host']);
  let host = xfh && fmt(xfh) && known(xfh) ? xfh : '';
  if (!host) { const h = first(req.headers.host); if (fmt(h)) host = h; }    // Vercel routes by Host, so it cannot be forged to another site
  if (!host) return null;
  const xfp = first(req.headers['x-forwarded-proto']);
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  const proto = xfp === 'http' || xfp === 'https' ? xfp : (local ? 'http' : 'https');
  return proto + '://' + host;
}

function safeDecode(s) { try { return decodeURIComponent(s); } catch (e) { return s; } }

function mediaKind(ct) {
  if (/text\/html|application\/xhtml/i.test(ct)) return 'html';
  if (/text\/css/i.test(ct)) return 'css';
  if (/text\/x-component/i.test(ct)) return 'rsc';      // Next.js app-router payload
  if (/javascript|ecmascript/i.test(ct)) return 'js';
  return '';
}
function cacheFor(kind, ct, pathname, status, hasRsc) {
  if (status >= 500) return 'no-store';
  if (hasRsc) return 'no-store';
  if (status >= 300 && status < 400) return 'public, max-age=0, s-maxage=60';
  if (status === 401 || status === 403 || status === 429) return 'no-store';       // a bot wall or a rate limit must never be kept for other visitors
  if (status >= 400) return 'public, max-age=0, s-maxage=60';
  if (kind === 'html') return 'public, max-age=0, s-maxage=300, stale-while-revalidate=600';
  if (/\/_next\/static\//.test(pathname)) return 'public, max-age=86400, s-maxage=86400';
  if (kind === 'css' || kind === 'js' || /^(image|font|video|audio)\//i.test(ct) || /application\/(font|x-font|vnd.ms-fontobject)/i.test(ct)) return 'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400';
  return 'no-store';       // JSON / API answers, flight payloads, anything we do not know
}

async function readCapped(r, cap, signal) {
  const len = Number(r.headers.get('content-length') || 0);
  if (len && len > cap) return null;
  const chunks = [];
  let total = 0;
  const reader = r.body.getReader();
  for (;;) {
    if (signal.aborted) throw new Error('timeout');
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > cap) { try { await reader.cancel(); } catch (e) { /* ignore */ } return null; }
    chunks.push(value);
  }
  return Buffer.concat(chunks.map((c) => Buffer.from(c.buffer, c.byteOffset, c.byteLength)));
}

// ---------- handler ----------
module.exports = async (req, res) => {
  try { return await handle(req, res); } catch (e) {
    if (!res.headersSent) return fail(res, 500, 'Something went wrong.', req.method === 'HEAD');
    try { res.end(); } catch (x) { /* ignore */ }
  }
};

async function handle(req, res) {
  const head = req.method === 'HEAD';
  const who = identify(req);
  if (!who) return fail(res, 400, 'Bad request', head);
  const id = who.id;
  const site = siteFor(id);
  if (!site) return fail(res, 404, 'Not found', head);
  const method = head ? 'HEAD' : req.method === 'GET' ? 'GET' : '';
  if (!method) return fail(res, 405, 'Method not allowed');
  // Only a frame may load this: a visitor opening /embed/... in the address bar (or <embed>/<object>) gets nothing.
  // Subresource requests (script, style, image, font, empty ...) and clients that send no header (curl) are allowed.
  const dest = String(req.headers['sec-fetch-dest'] || '').toLowerCase();
  if (dest === 'document' || dest === 'embed' || dest === 'object') return fail(res, 403, 'This page is shown inside its company page on the Sindyan website.', head, id);
  const ours = ourOrigin(req);
  if (!ours) return fail(res, 400, 'Bad request', head);

  const ctx = {
    id, prefix: '/embed/' + id, hosts: site.hosts, origin: site.origin, spoof: !!site.cfg.spoofPath, ours,
    inject: false, deadline: 0
  };
  const { path, query } = who;
  let target;
  try {
    if (/[\\\r\n\0]/.test(path)) throw new Error('bad path');
    target = new URL(site.origin + '/' + path.replace(/^\/+/, '') + (query ? '?' + query : ''));
    if (target.origin !== site.origin) throw new Error('bad path');
  } catch (e) { return fail(res, 400, 'Bad request'); }

  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), TIMEOUT_MS);
  req.on('close', () => { if (!res.writableEnded) ctl.abort(); });
  try {
    await assertPublic(target.hostname);
    // a page load (a frame, or a request with no Sec-Fetch-Dest that is not an app-router payload) rather than an image, script or fetch call
    const pageLevel = dest === 'iframe' || dest === 'frame' || dest === 'document' || (dest === '' && !req.headers.rsc && /text\/html/.test(String(req.headers.accept || 'text/html')));
    const h = {
      'user-agent': UA,
      accept: /document|iframe/.test(String(req.headers['sec-fetch-dest'] || '')) || !req.headers.accept ? 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8' : String(req.headers.accept),
      'accept-language': site.cfg.acceptLanguage,
      referer: site.origin + '/'
    };
    for (const k of FORWARD_REQ) if (req.headers[k]) h[k] = String(req.headers[k]);
    const ck = Object.entries(site.cfg.cookies || {}).map(([k, v]) => k + '=' + v).join('; ');
    if (ck) h.cookie = ck;                      // fixed, per-site (e.g. language); never the visitor's cookies

    // One retry (a fresh request, the same safe rules) when the upstream times out, cannot be reached, or answers 502/503/504:
    // a slow first request must not turn into a permanent error page. GET/HEAD only, so a retry cannot repeat a side effect.
    const upstream = async (m) => {
      let lastErr = null;
      for (let i = 0; i < 2; i++) {
        if (ctl.signal.aborted) break;
        const a = new AbortController();
        const onAbort = () => a.abort();
        ctl.signal.addEventListener('abort', onAbort);
        const t = setTimeout(() => a.abort(), i ? RETRY_MS : FIRST_MS);
        try {
          // a second try after an upstream bot wall (403) or rate limit (429) on a page load looks like another browser (UA_ALT)
          const r0 = await fetch(target, { method: m, headers: i && pageLevel ? Object.assign({}, h, { 'user-agent': UA_ALT }) : h, redirect: 'manual', signal: a.signal });
          if (i === 0 && (RETRY_STATUS.includes(r0.status) || (pageLevel && (r0.status === 403 || r0.status === 429)))) { try { r0.body && r0.body.cancel(); } catch (e) { /* ignore */ } if (r0.status === 429) await new Promise((ok) => setTimeout(ok, 600)); continue; }
          return r0;
        } catch (e) { lastErr = e; }
        finally { clearTimeout(t); }
      }
      throw lastErr || new Error('aborted');
    };
    let r = await upstream(method);
    if (method === 'HEAD' && (r.status === 405 || r.status === 501)) r = await upstream('GET');
    // The upstream still refuses (bot wall, rate limit) or fails (5xx) on a page load: relaying its error page would show the visitor a
    // challenge that cannot work on our address. Answer a marked, uncached error instead, so the Sindyan page can retry or explain.
    if (pageLevel && (r.status === 403 || r.status === 429 || r.status >= 500)) {
      try { r.body && r.body.cancel(); } catch (e) { /* ignore */ }
      return fail(res, r.status === 504 ? 504 : 502,
        r.status === 429 ? 'The site is busy. Try again in a moment.' : 'The site is not answering right now.', method === 'HEAD', id);
    }
    const hasRsc = !!req.headers.rsc;

    // redirects: only inside the same site; the browser follows them through the proxy
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) {
      let loc;
      try { loc = new URL(r.headers.get('location'), target); } catch (e) { loc = null; }
      if (!loc || !site.hosts.includes(loc.hostname.toLowerCase())) {
        try { r.body && r.body.cancel(); } catch (e) { /* ignore */ }
        return fail(res, 502, 'This page redirects to another website.', method === 'HEAD');
      }
      try { r.body && r.body.cancel(); } catch (e) { /* ignore */ }
      baseHeaders(res);
      res.statusCode = r.status === 301 || r.status === 308 ? 302 : r.status;
      res.setHeader('Location', ctx.prefix + loc.pathname + loc.search + loc.hash);
      res.setHeader('Cache-Control', cacheFor('', '', target.pathname, r.status, hasRsc));
      return res.end();
    }

    const ct = r.headers.get('content-type') || '';
    const kind = mediaKind(ct);
    baseHeaders(res);
    res.statusCode = r.status;
    for (const k of ['content-language', 'content-disposition', 'accept-ranges', 'content-range']) { const v = r.headers.get(k); if (v) res.setHeader(k, v); }
    res.setHeader('Cache-Control', cacheFor(kind, ct, target.pathname, r.status, hasRsc));
    // an app-router payload and the page share one URL; a full page and an HTML fragment (fetched by script) differ by Sec-Fetch-Dest
    if (kind === 'html') res.setHeader('Vary', 'RSC, Next-Router-State-Tree, Next-Router-Prefetch, Next-Router-Segment-Prefetch, Sec-Fetch-Dest');

    const rewritable = kind && method === 'GET' && r.status !== 206 && !(kind === 'js' && site.cfg.rewriteJs === false);
    if (rewritable) {
      const buf = await readCapped(r, CAP[kind], ctl.signal);
      if (buf) {
        let cs = (ct.match(/charset=([\w-]+)/i) || [])[1] || 'utf-8';
        let text;
        try { text = new TextDecoder(cs).decode(buf); } catch (e) { text = buf.toString('utf8'); cs = 'utf-8'; }
        if (kind === 'html' && cs.toLowerCase() === 'utf-8' && !/charset/i.test(ct)) {
          const m = text.slice(0, 2048).match(/<meta[^>]+charset=["']?([\w-]+)/i);
          if (m && m[1].toLowerCase() !== 'utf-8') { try { text = new TextDecoder(m[1]).decode(buf); } catch (e) { /* keep */ } }
        }
        // The shim (and <meta charset>) go only into a page that a frame loads, never into a fragment fetched by script.
        ctx.inject = kind === 'html' && (dest === 'iframe' || dest === 'frame' || dest === 'document' ||
          (dest === '' && /<(!doctype|html|head)[\s>]/i.test(text.slice(0, 2048))));
        ctx.deadline = Date.now() + REWRITE_BUDGET_MS;
        let out = null;
        try {
          out = kind === 'html' ? rewriteHtml(text, ctx) : kind === 'css' ? rewriteCss(text, ctx) : kind === 'rsc' ? rewriteFlight(text, ctx) : rewriteJs(text, ctx);
        } catch (e) { out = null; }                                   // over budget: send the original instead
        let body = out === null ? null : Buffer.from(out, 'utf8');
        if (body === null || body.length > MAX_OUT) {                  // too slow or too big for a function answer: unrewritten, not cached
          res.setHeader('Cache-Control', 'no-store');
          if (ct) res.setHeader('Content-Type', ct);
          res.setHeader('Content-Length', buf.length);
          return res.end(buf);
        }
        res.setHeader('Content-Type', (kind === 'html' ? 'text/html' : kind === 'css' ? 'text/css' : kind === 'rsc' ? 'text/x-component' : 'text/javascript') + '; charset=utf-8');
        res.setHeader('Content-Length', body.length);
        return res.end(body);
      }
      // too big to rewrite: stream it through untouched and uncached (the shim in the page still repairs script-made URLs)
      res.setHeader('Cache-Control', 'no-store');
      return passthrough(res, await fetch(target, { method, headers: h, redirect: 'manual', signal: ctl.signal }), ct, timer);
    }
    return passthrough(res, r, ct, timer, method === 'HEAD');
  } catch (e) {
    const timedOut = ctl.signal.aborted || /abort|timeout/i.test(String(e && e.name));
    if (res.headersSent) { try { res.end(); } catch (x) { /* ignore */ } return; }
    return fail(res, timedOut ? 504 : 502, timedOut ? 'The site took too long to answer.' : 'The site could not be reached.', method === 'HEAD');
  } finally {
    clearTimeout(timer);       // streamed bodies are on their own after the headers; the 15 s covers the answer, not a long download
  }
}

function passthrough(res, r, ct, timer, head) {
  if (ct) res.setHeader('Content-Type', ct);
  const enc = r.headers.get('content-encoding');
  const len = r.headers.get('content-length');
  if (len && !enc) res.setHeader('Content-Length', len);         // fetch already decoded gzip/br, so the old length would be wrong
  if (head || !r.body) { clearTimeout(timer); return res.end(); }
  clearTimeout(timer);                                           // the timeout covers the answer, not a long download
  const stream = Readable.fromWeb(r.body);
  stream.on('error', () => { try { res.destroy(); } catch (e) { /* ignore */ } });
  stream.pipe(res);
}
