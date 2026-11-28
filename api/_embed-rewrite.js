/* HTML / CSS / JS rewriting for api/embed.js.
 * ctx = { id, prefix: "/embed/<id>", hosts: [upstream host names], origin: "https://upstream", ours: "https://sindyan-host",
 *         spoof: bool, inject: bool (add the shim + <meta charset>; false for HTML fragments fetched by script), deadline: ms timestamp }
 *
 * Everything here is a single forward pass (indexOf / charCode scanning, no nested regex quantifiers), so hostile input
 * such as "<a x " x 100000 stays linear. A deadline in ctx makes the caller fall back to the unrewritten body anyway.
 * Attribute text is left byte-for-byte as sent unless a URL value really changes; then only its head is replaced
 * (a safe "/embed/<id>" is put in front), so entities such as &lt; &copy; &#39; &amp; round-trip unchanged.
 */
const shimSource = require('./_embed-shim.js');

const SKIP = /^(#|data:|blob:|javascript:|mailto:|tel:|sms:|about:|cid:)/i;
const ABS = /^(?:https?:)?\/\/([^/?#:\\]+)(?::\d+)?/i;

function join(prefix, rest) { return prefix + (rest === '' ? '/' : rest[0] === '/' ? rest : '/' + rest); }

// URL text -> new URL text pointing into /embed/<id>/..., or null to leave it alone
function mapUrl(raw, ctx) {
  const t = raw.trim();
  if (!t || SKIP.test(t)) return null;
  if (t.charCodeAt(0) === 47) {                                  // "/"
    if (t.charCodeAt(1) === 47) {                                // "//host/..."
      const m = ABS.exec(t);
      return m && ctx.hosts.includes(m[1].toLowerCase()) ? join(ctx.prefix, t.slice(m[0].length)) : null;
    }
    if (t === ctx.prefix || t.startsWith(ctx.prefix + '/')) return null;
    return ctx.prefix + t;
  }
  if (/^https?:\/\//i.test(t)) {
    const m = ABS.exec(t);
    return m && ctx.hosts.includes(m[1].toLowerCase()) ? join(ctx.prefix, t.slice(m[0].length)) : null;
  }
  return null;
}
function isExternalHost(raw, ctx) {
  const m = ABS.exec(raw.trim());
  return !!m && !ctx.hosts.includes(m[1].toLowerCase());
}
function absoluteOnUpstream(raw, ctx) {                          // links that open in a new tab get the real site, not the proxy
  const t = raw.trim();
  if (t[0] === '/' && t[1] !== '/') return ctx.origin + t;
  const m = ABS.exec(t);
  if (t.startsWith('//') && m && ctx.hosts.includes(m[1].toLowerCase())) return 'https:' + t;
  return null;
}
function mapSrcset(raw, ctx) {
  return raw.split(',').map((part) => {
    let a = 0; while (a < part.length && part.charCodeAt(a) <= 32) a++;
    let b = a; while (b < part.length && part.charCodeAt(b) > 32) b++;
    if (b === a) return part;
    const n = mapUrl(part.slice(a, b), ctx);
    return n ? part.slice(0, a) + n + part.slice(b) : part;
  }).join(',');
}

// first position >= from where `needle` occurs; remembers the last answer so repeated calls stay linear overall
function finder(s, needle) {
  let at = -2, since = 0;
  return (from) => {
    if (at === -1 && from >= since) return -1;
    if (at >= from && from >= since) return at;
    at = s.indexOf(needle, from); since = from;
    return at;
  };
}
const isWs = (c) => c === 32 || c === 9 || c === 10 || c === 13 || c === 12;

function checkBudget(ctx, n) { if ((n & 255) === 0 && ctx.deadline && Date.now() > ctx.deadline) throw new Error('rewrite budget exceeded'); }

// ---------- CSS ----------
function rewriteCss(css, ctx, inAttr) {
  const low = css.toLowerCase();
  const apply = (marker, onHit) => {
    const out = []; let pos = 0, from = 0, n = 0;
    for (;;) {
      const k = low.indexOf(marker, from);
      if (k < 0) break;
      checkBudget(ctx, ++n);
      from = k + marker.length;
      const r = onHit(k + marker.length);        // -> [valueStart, valueEnd, newValue] or null
      if (r) { out.push(css.slice(pos, r[0]), r[2]); pos = r[1]; from = Math.max(from, r[1]); }
    }
    if (!pos) return css;
    out.push(css.slice(pos));
    return out.join('');
  };
  const quotes = inAttr ? ['"', "'", '&quot;', '&#39;', '&apos;'] : ['"', "'"];
  const closers = {};
  const closer = (q) => closers[q] || (closers[q] = finder(css, q));
  const paren = finder(css, ')');
  const afterUrl = (j) => {
    while (j < css.length && isWs(css.charCodeAt(j))) j++;
    let q = null;
    for (const c of quotes) if (css.startsWith(c, j)) { q = c; break; }
    let start = j, end;
    if (q) {
      start = j + q.length; end = closer(q)(start);
      if (end < 0 || end - start > 2048) return null;
      let p = end + q.length; while (p < css.length && isWs(css.charCodeAt(p))) p++;
      if (css.charCodeAt(p) !== 41) return null;
    } else {
      end = paren(start);
      if (end < 0 || end - start > 2048) return null;
      const body = css.slice(start, end);
      if (/["'(]/.test(body)) return null;
      end = start + body.trimEnd().length;
    }
    const v = css.slice(start, end), n = mapUrl(v, ctx);
    return n ? [start, end, n] : null;
  };
  let out = apply('url(', afterUrl);
  // @import "x"
  const low2 = out.toLowerCase();
  if (low2.indexOf('@import') < 0) return out;
  css = out;
  const l2 = low2; const parts = []; let pos = 0, from = 0, n = 0;
  const closers2 = {};
  for (;;) {
    const k = l2.indexOf('@import', from);
    if (k < 0) break;
    checkBudget(ctx, ++n);
    from = k + 7;
    let j = from; while (j < css.length && isWs(css.charCodeAt(j))) j++;
    const q = css[j];
    if (q !== '"' && q !== "'") continue;
    const f = closers2[q] || (closers2[q] = finder(css, q));
    const e = f(j + 1);
    if (e < 0 || e - j > 2048) continue;
    const nv = mapUrl(css.slice(j + 1, e), ctx);
    if (nv) { parts.push(css.slice(pos, j + 1), nv); pos = e; from = e; }
  }
  if (!pos) return css;
  parts.push(css.slice(pos));
  return parts.join('');
}

function rewriteJs(js, ctx) {
  const to = ctx.ours + ctx.prefix;
  const toEsc = to.replace(/\//g, '\\/');
  const hostRe = '(?:' + ctx.hosts.map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')';
  return js
    .replace(new RegExp('https?:\\\\/\\\\/' + hostRe + '(?![\\w-]|\\.[a-z])', 'gi'), () => toEsc)
    .replace(new RegExp('https?://' + hostRe + '(?![\\w-]|\\.[a-z])', 'gi'), () => to);
}

// Next.js app-router payload: chunk file names written as "/_next/..." get the prefix
function rewriteFlight(text, ctx) {
  return text.replace(/(?<![\w./-])\/_next\//g, ctx.prefix + '/_next/');
}

// ---------- HTML ----------
const URL_ATTRS = new Set(['src', 'href', 'action', 'poster', 'formaction', 'data', 'background', 'xlink:href']);
const SET_ATTRS = new Set(['srcset', 'imagesrcset', 'data-srcset', 'data-lazy-srcset']);
const DATA_URL = /^data-.*(src|href|url|bg|background|image|img|poster|link|video|file)/;

// attribute text of one tag -> [{ lead, name, eq, q, val }]  (val === null: no value)
function parseAttrs(t) {
  const out = []; const L = t.length; let i = 0, tail = '';
  while (i < L) {
    const s = i;
    while (i < L && (isWs(t.charCodeAt(i)) || t.charCodeAt(i) === 47)) i++;
    if (i >= L) { tail = t.slice(s); break; }
    const ns = i;
    while (i < L && !isWs(t.charCodeAt(i)) && t.charCodeAt(i) !== 61) i++;
    const a = { lead: t.slice(s, ns), name: t.slice(ns, i), eq: '', q: '', val: null };
    let k = i; while (k < L && isWs(t.charCodeAt(k))) k++;
    if (t.charCodeAt(k) === 61) {
      let v = k + 1; while (v < L && isWs(t.charCodeAt(v))) v++;
      a.eq = t.slice(i, v);
      const c = t[v];
      if (c === '"' || c === "'") {
        let e = t.indexOf(c, v + 1); if (e < 0) e = L;
        a.q = c; a.val = t.slice(v + 1, e); i = Math.min(L, e + 1);
      } else {
        let e = v; while (e < L && !isWs(t.charCodeAt(e))) e++;
        a.val = t.slice(v, e); i = e;
      }
    }
    out.push(a);
  }
  out.tail = tail;
  return out;
}
function buildAttrs(attrs) {
  return attrs.map((a) => a.lead + a.name + (a.val === null ? '' : a.eq + a.q + a.val + a.q)).join('') + attrs.tail;
}

// returns the new tag text, '' to drop the tag, or null when nothing changed
function rewriteTag(name, lname, attrText, ctx) {
  const attrs = parseAttrs(attrText);
  let changed = false;
  const find = (ln) => attrs.find((a) => a.name.toLowerCase() === ln);
  const getv = (ln) => { const a = find(ln); return a && a.val !== null ? a.val : null; };
  const setv = (ln, v) => {
    const a = find(ln);
    if (a) { a.val = v; if (!a.q) a.q = '"'; if (!a.eq) a.eq = '='; }
    else attrs.push({ lead: ' ', name: ln, eq: '=', q: '"', val: v });
    changed = true;
  };
  const drop = (ln) => { const i = attrs.findIndex((a) => a.name.toLowerCase() === ln); if (i >= 0) { attrs.splice(i, 1); changed = true; } };

  if (lname === 'meta') {
    const he = (getv('http-equiv') || '').toLowerCase();
    if (he === 'content-security-policy' || he === 'content-security-policy-report-only' || he === 'x-frame-options') return '';
    if (ctx.inject && find('charset')) return '';
    if (he === 'refresh') {
      const c = getv('content');
      if (c && c.length < 2000) {
        const k = c.toLowerCase().indexOf('url');
        if (k >= 0) {
          let j = k + 3; while (isWs(c.charCodeAt(j))) j++;
          if (c[j] === '=') {
            j++; while (isWs(c.charCodeAt(j))) j++;
            const q = c[j] === '"' || c[j] === "'" ? c[j] : ''; if (q) j++;
            const e = q ? c.indexOf(q, j) : -1, end = e < 0 ? c.length : e;
            const n = mapUrl(c.slice(j, end), ctx);
            if (n) { find('content').val = c.slice(0, j) + n + c.slice(end); changed = true; }
          }
        }
      }
    }
  } else {
    const blank = lname === 'a' && /^_blank$/i.test(getv('target') || '');
    for (const a of attrs) {
      if (a.val === null) continue;
      const ln = a.name.toLowerCase();
      let nv = null;
      if (ln === 'style') nv = rewriteCss(a.val, ctx, true);
      else if (SET_ATTRS.has(ln)) nv = mapSrcset(a.val, ctx);
      else if (URL_ATTRS.has(ln) || (ln.length < 100 && ln.startsWith('data-') && DATA_URL.test(ln) && /^\s*(\/|https?:)/.test(a.val))) {
        nv = blank && ln === 'href' ? absoluteOnUpstream(a.val, ctx) : mapUrl(a.val, ctx);
      }
      if (nv !== null && nv !== a.val) { a.val = nv; changed = true; }
    }
    if (lname === 'a' || lname === 'area') {
      const href = getv('href');
      if (href && isExternalHost(href, ctx)) { setv('target', '_blank'); setv('rel', 'noopener noreferrer'); }
      else if (/^_(top|parent)$/i.test(getv('target') || '')) setv('target', '_self');
    }
    if ((lname === 'form' || lname === 'base') && /^_(top|parent)$/i.test(getv('target') || '')) setv('target', '_self');
    if (lname === 'script' || lname === 'link') drop('integrity');
  }
  return changed ? '<' + name + buildAttrs(attrs) + '>' : null;
}

function rewriteHtml(html, ctx) {
  const L = html.length;
  const low = html.toLowerCase();
  const shim = ctx.inject ? '<meta charset="utf-8"><script>' + shimSource({ id: ctx.id, prefix: ctx.prefix, hosts: ctx.hosts, origin: ctx.origin, spoof: !!ctx.spoof }) + '</script>' : '';
  const fDq = finder(html, '"'), fSq = finder(html, "'"), fCom = finder(html, '-->');
  const fClose = { script: finder(low, '</script'), style: finder(low, '</style') };
  const out = []; let pos = 0, i = 0, n = 0, injected = false;

  const tagEnd = (k) => {
    while (k < L) {
      const c = html.charCodeAt(k);
      if (c === 62) return k;
      if (c === 34) { const e = fDq(k + 1); if (e < 0) return -1; k = e + 1; continue; }
      if (c === 39) { const e = fSq(k + 1); if (e < 0) return -1; k = e + 1; continue; }
      k++;
    }
    return -1;
  };
  const flush = (to) => { if (to > pos) out.push(html.slice(pos, to)); };

  for (;;) {
    const lt = html.indexOf('<', i);
    if (lt < 0) break;
    checkBudget(ctx, ++n);
    if (low.startsWith('<!--', lt)) {
      const e = fCom(lt + 4);
      if (e < 0) break;                                  // unterminated comment: the rest stays as sent
      i = e + 3;
      if (low.startsWith('<!--[if', lt)) { flush(lt); pos = i; }
      continue;
    }
    const c1 = low.charCodeAt(lt + 1);
    if (!(c1 >= 97 && c1 <= 122)) { i = lt + 1; continue; }
    let j = lt + 2;
    while (j < L) { const c = low.charCodeAt(j); if ((c >= 97 && c <= 122) || (c >= 48 && c <= 58) || c === 45 || c === 95) j++; else break; }
    const name = html.slice(lt + 1, j), lname = low.slice(lt + 1, j);
    const end = tagEnd(j);
    if (end < 0) break;                                  // unterminated tag: the rest stays as sent
    let tag = rewriteTag(name, lname, html.slice(j, end), ctx);
    const original = tag === null;
    if (original) tag = html.slice(lt, end + 1);
    i = end + 1;

    if (lname === 'script' || lname === 'style') {
      const ce = fClose[lname](i);
      const bodyEnd = ce < 0 ? L : ce;
      let body = html.slice(i, bodyEnd);
      if (lname === 'style') body = rewriteCss(body, ctx, false);
      // Next.js streams its component tree as self.__next_f.push(...) strings that name chunks as "/_next/...";
      // the runtime compares them with the <script src> in the page, so they get the prefix too.
      else if (body.length < 4000000 && body.indexOf('__next_f') >= 0) body = rewriteFlight(body, ctx);
      flush(lt); out.push(tag, body); pos = bodyEnd; i = bodyEnd;
      continue;
    }
    if (!original || (ctx.inject && lname === 'head' && !injected)) {
      flush(lt); out.push(tag); pos = end + 1;
    }
    if (ctx.inject && lname === 'head' && !injected) { injected = true; out.push(shim); }
  }
  flush(L);
  let res = out.join('');
  if (ctx.inject && !injected) {
    const m = /<html\b[^>]*>/i.exec(res.slice(0, 4096));
    res = m ? res.slice(0, m.index + m[0].length) + '<head>' + shim + '</head>' + res.slice(m.index + m[0].length) : shim + res;
  }
  return res;
}

module.exports = { mapUrl, rewriteHtml, rewriteCss, rewriteJs, rewriteFlight };
