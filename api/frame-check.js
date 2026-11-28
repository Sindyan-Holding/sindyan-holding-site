/* GET /api/frame-check?id=<platformId>
 *
 * Decides, live and per site, how the platform page (platform.html?id=<id>) should show a Sindyan site.
 * Only ids from api/_sites.json are accepted (never an arbitrary URL). The answer is JSON:
 *
 *   { id, url, verdict, embeddable, proxyable, bust, reason, status }
 *
 *   verdict "direct"   the site allows being framed by this website: put its own URL in the iframe (most faithful)
 *           "proxy"    the site refuses to be framed and is in the proxy allowlist (api/_embed-config.json): use /embed/<id>/...
 *           "blocked"  it refuses to be framed and cannot be proxied: show the "opens in its own tab" panel
 *           "parked"   a domain-for-sale / parking page, or the start page is a 404: show the panel (never show the placeholder)
 *           "offline"  the domain does not resolve or refuses connections: show the panel
 *           "unknown"  our check timed out or got a 5xx: the page decides from its own hint (proxy for allowlisted, else direct)
 *   bust       true when the page's first 100 KB contain obvious JavaScript frame-busting (top.location = ...). Such a site is
 *              still "direct", but the page must give the frame a sandbox without allow-top-navigation so it cannot navigate us away.
 *
 * What is measured: the start URL is requested the way a browser frames it (Sec-Fetch-Dest: iframe, a browser User-Agent, the visiting
 * site as Referer), redirects are followed (www / language path / other host), then X-Frame-Options and every Content-Security-Policy
 * frame-ancestors of the FINAL response are evaluated against the origin the visitor is on. A <meta http-equiv> CSP or X-Frame-Options is
 * ignored on purpose: browsers ignore frame-ancestors/XFO in <meta>, so such a page frames fine.
 * Bot walls (Cloudflare "Just a moment", 403/429/503 with a challenge) are not treated as a refusal: a real browser passes them.
 */
const SITES = require('./_sites.json');
const CONFIG = require('./_embed-config.json');

const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36';
const BODY_LIMIT = 100 * 1024;
const BODY_MS = 2000;          // how long to wait for the first 100 KB once the headers are in
const BUDGET_MS = 10000;       // the whole check (the page gives up at 12 s; vercel.json allows the function 15 s)
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);

// all enforced policies of a header value (several policies are joined with ", " by fetch); returns the frame-ancestors lists found
function frameAncestorLists(value) {
  const out = [];
  if (!value) return out;
  for (const pol of String(value).split(/,(?=\s*[a-z][a-z-]*(?:\s|;|$))/i)) {
    for (const d of pol.split(';')) {
      const parts = d.trim().split(/\s+/);
      if (parts[0] && parts[0].toLowerCase() === 'frame-ancestors') { out.push(parts.slice(1)); break; }
    }
  }
  return out;
}

function hostMatches(pattern, host) {
  pattern = pattern.toLowerCase(); host = host.toLowerCase();
  if (pattern.startsWith('*.')) return host.endsWith(pattern.slice(1)) && host.length > pattern.length - 1;
  return pattern === host;
}

function ancestorAllowed(list, origin) {
  if (!list || !list.length) return false;
  const o = new URL(origin);
  for (const raw of list) {
    const t = raw.replace(/^['"]|['"]$/g, '');
    const low = t.toLowerCase();
    if (low === 'none' || low === 'self') continue;     // 'self' is the framed site itself, not us
    if (low === '*') return true;
    if (/^[a-z]+:$/.test(low)) { if (low === o.protocol) return true; continue; }
    let host = low.replace(/^[a-z]+:\/\//, '').replace(/\/.*$/, '');
    const port = host.match(/:(\d+|\*)$/);
    host = host.replace(/:(\d+|\*)$/, '');
    if (port && port[1] !== '*' && port[1] !== (o.port || (o.protocol === 'https:' ? '443' : '80'))) continue;
    if (hostMatches(host, o.hostname)) return true;
  }
  return false;
}

// "SAMEORIGIN, SAMEORIGIN" / "deny" block us; ALLOW-FROM is obsolete and ignored by current browsers
function xfoBlocks(value) {
  return String(value || '').toLowerCase().split(',').some((v) => { v = v.trim(); return v === 'deny' || v === 'sameorigin'; });
}

const PARKED_RE = /location\.href\s*=\s*["']\/lander|parked free|domain is parked|this domain (is|may be) for sale|buy this domain|domain for sale|sedoparking|parkingcrew|hugedomains\.com|dan\.com\/buy/i;
const CHALLENGE_RE = /just a moment|cf-browser-verification|cf-challenge|attention required|checking your browser|_cf_chl_opt/i;
// obvious frame-busters only: a script that sends the TOP window somewhere when it is framed
const BUST_RE = [
  /(?:window\.)?(?:self|window)\s*!==?\s*(?:window\.)?top\b/,
  /(?:window\.)?top\s*!==?\s*(?:window\.)?(?:self|window)\b/,
  /(?:window\.)?top\.location(?:\.href)?\s*=(?!=)/,
  /(?:window\.)?top\.location\.(?:replace|assign)\s*\(/,
  /(?:window\.)?parent\.location(?:\.href)?\s*=(?!=)/
];

// reads up to `limit` bytes, but never waits longer than `ms` for them: the headers already decided most things
async function readHead(r, limit, ms) {
  if (!r.body) return '';
  const reader = r.body.getReader();
  const chunks = [];
  let total = 0, over = false;
  const timer = setTimeout(() => { over = true; try { reader.cancel(); } catch (e) { /* ignore */ } }, ms);
  try {
    while (!over) {
      const { done, value } = await reader.read();
      if (done) break;
      chunks.push(Buffer.from(value.buffer, value.byteOffset, value.byteLength));
      total += value.length;
      if (total >= limit) break;
    }
  } catch (e) { /* a body that stalls or is cut off: judge by what arrived */ }
  finally { clearTimeout(timer); try { await reader.cancel(); } catch (e) { /* ignore */ } }
  return Buffer.concat(chunks).toString('utf8').slice(0, limit);
}

async function fetchOnce(url, origin, headerMs) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), headerMs);      // covers connecting and the response headers only
  let r;
  try {
    r = await fetch(url, {
      redirect: 'follow', signal: ctl.signal,
      headers: {
        'user-agent': UA, accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'accept-language': 'en-US,en;q=0.9', referer: origin + '/',
        'sec-fetch-dest': 'iframe', 'sec-fetch-mode': 'navigate', 'sec-fetch-site': 'cross-site'
      }
    });
  } finally { clearTimeout(timer); }
  const body = await readHead(r, BODY_LIMIT, BODY_MS);
  return { r, body };
}

function netCode(e) { return (e && e.cause && e.cause.code) || (e && e.code) || ''; }
const DEAD = /^(ENOTFOUND|EAI_AGAIN|ECONNREFUSED|ENETUNREACH|EHOSTUNREACH|CERT_|ERR_TLS|UNABLE_TO_|DEPTH_ZERO|SELF_SIGNED|ERR_SSL)/;

async function evaluate(id, url, origin) {
  const out = { id, url, verdict: 'unknown', embeddable: false, proxyable: own(CONFIG.sites || {}, id), bust: false, reason: '', status: 0 };
  let res = null, lastErr = null;
  const t0 = Date.now();
  for (let attempt = 0; attempt < 2 && !res; attempt++) {
    const left = BUDGET_MS - (Date.now() - t0) - BODY_MS;
    if (left < 1500) break;
    try { res = await fetchOnce(url, origin, attempt ? left : Math.min(left, 8000)); } catch (e) {
      lastErr = e;
      if (DEAD.test(netCode(e))) break;     // no point retrying a missing domain
    }
  }
  if (!res) {
    const code = netCode(lastErr);
    if (DEAD.test(code)) { out.verdict = 'offline'; out.reason = 'no response (' + code + ')'; } else { out.verdict = 'unknown'; out.reason = 'check timed out'; }
    return out;
  }
  const { r, body } = res;
  out.status = r.status;
  const finalUrl = r.url || url;
  const csp = r.headers.get('content-security-policy');
  const challenge = [403, 429, 503].includes(r.status) && (r.headers.get('cf-mitigated') || CHALLENGE_RE.test(body));

  if (/\/lander\b/.test(finalUrl) || PARKED_RE.test(body.slice(0, 20000))) { out.verdict = 'parked'; out.reason = 'parked domain'; return out; }
  if (r.status === 404 || r.status === 410) { out.verdict = 'parked'; out.reason = 'page not found'; return out; }
  if (r.status >= 500 && !challenge) { out.verdict = 'unknown'; out.reason = 'server error ' + r.status; return out; }
  if (r.status >= 400 && !challenge) { out.verdict = 'unknown'; out.reason = 'status ' + r.status; return out; }

  // refusal to be framed: every enforced policy that has frame-ancestors must list us; X-Frame-Options applies only when no policy decided
  const lists = frameAncestorLists(csp);
  let blocked = false;
  if (lists.length) { blocked = lists.some((l) => !ancestorAllowed(l, origin)); out.reason = blocked ? 'frame-ancestors does not list this site' : 'frame-ancestors allows this site'; }
  else if (xfoBlocks(r.headers.get('x-frame-options'))) { blocked = true; out.reason = 'X-Frame-Options: ' + r.headers.get('x-frame-options'); }
  else out.reason = challenge ? 'bot challenge only (a browser passes it)' : 'no framing restriction';

  out.bust = !blocked && BUST_RE.some((re) => re.test(body));
  if (out.bust) out.reason += '; page contains frame-busting script';
  if (blocked) { out.verdict = out.proxyable ? 'proxy' : 'blocked'; }
  else { out.verdict = 'direct'; out.embeddable = true; }
  return out;
}

module.exports = async (req, res) => {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  // A copy of the Sindyan website running on a developer's own machine (localhost, any port) may read this answer; nobody else cross-origin.
  const org = String(req.headers.origin || '');
  res.setHeader('Vary', 'Origin');
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(org)) res.setHeader('Access-Control-Allow-Origin', org);
  const id = String((req.query && req.query.id) || '');
  const url = own(SITES, id) ? SITES[id] : '';
  if (!url) { res.statusCode = 404; res.setHeader('Cache-Control', 'no-store'); return res.end(JSON.stringify({ error: 'unknown id' })); }
  const first = (v) => String(v || '').split(',')[0].trim().toLowerCase();
  const host = first(req.headers['x-forwarded-host']) || first(req.headers.host) || 'localhost';
  const local = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  const proto = first(req.headers['x-forwarded-proto']) || (local ? 'http' : 'https');
  const origin = (proto === 'http' && !local ? 'https' : proto) + '://' + host;
  let out;
  try { out = await evaluate(id, url, /^[a-z0-9.:-]+$/.test(host) ? origin : 'https://localhost'); }
  catch (e) { out = { id, url, verdict: 'unknown', embeddable: false, proxyable: own(CONFIG.sites || {}, id), bust: false, reason: 'check failed', status: 0 }; }
  // a settled answer is cached at the edge for 5 minutes; a doubtful one only briefly so a recovered site is picked up soon
  const settled = out.verdict === 'direct' || out.verdict === 'proxy' || out.verdict === 'blocked' || out.verdict === 'parked';
  res.setHeader('Cache-Control', settled ? 's-maxage=300, stale-while-revalidate=600' : 's-maxage=20, stale-while-revalidate=60');
  res.statusCode = 200;
  res.end(JSON.stringify(out));
};
module.exports._test = { ancestorAllowed, frameAncestorLists, xfoBlocks, BUST_RE, PARKED_RE };
