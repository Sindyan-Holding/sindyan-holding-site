// Sindyan dashboard service. Reads the content from the GitHub repo and publishes changes as one commit.
// Only categories, websites, and the About and Founder text can change; everything else is taken from the repo.
// Needs, in the Vercel project: ADMIN_PASSWORD (12+ characters) and GITHUB_TOKEN (Contents: read and write on this repo).
const crypto = require('crypto');
const REPO = 'Sindyan-Holding/sindyan-holding-site';
const AUTHOR = { name: 'Sindyan Holding', email: '362328843+sindyanholding07-stack@users.noreply.github.com' };
const FILES = { data: 'assets/content/data.json', en: 'assets/content/copy.json', ar: 'assets/content/copy.ar.json' };
const FOUNDER_PHOTO = 'assets/team/founder-team.webp';
const HOURS = 8;

const fail = (code, message) => Object.assign(new Error(message), { code });
const sign = (v) => crypto.createHmac('sha256', process.env.ADMIN_PASSWORD + '|' + process.env.GITHUB_TOKEN).update(v).digest('base64url');
const same = (a, b) => { const h = (v) => crypto.createHash('sha256').update(String(v)).digest(); return crypto.timingSafeEqual(h(a), h(b)); };
const makeToken = () => { const exp = String(Date.now() + HOURS * 3600e3); return exp + '.' + sign(exp); };
const validToken = (t) => { const [exp, mac] = String(t).split('.'); return !!mac && same(mac, sign(exp)) && Number(exp) > Date.now(); };

async function gh(path, body, method, raw) {
  const r = await fetch(`https://api.github.com/repos/${REPO}/${path}`, {
    method: method || (body ? 'POST' : 'GET'),
    headers: { authorization: 'Bearer ' + process.env.GITHUB_TOKEN, accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'user-agent': 'sindyan-dashboard' },
    body: body && JSON.stringify(body)
  });
  if (!r.ok) throw fail(502, r.status === 401 || r.status === 403 ? 'GitHub refused the key. Check GITHUB_TOKEN in Vercel.' : 'GitHub did not accept the request (' + r.status + '). Try again.');
  return r.json();
}
const head = async () => (await gh('git/ref/heads/main')).object.sha;
async function content(sha) {
  const entries = await Promise.all(Object.entries(FILES).map(async ([k, f]) => [k, await gh(`contents/${f}?ref=${sha}`, null, 'GET', true)]));
  return Object.fromEntries(entries);
}

/* ---- checks: plain text only (one <em> accent is allowed), http addresses, known pictures ---- */
function text(v, max = 4000) {
  if (typeof v !== 'string' || v.length > max) throw fail(400, 'A text field is too long or missing.');
  if (/[<>]/.test(v.replace(/<\/?em>/g, ''))) throw fail(400, 'Text cannot contain < or >.');
  return v;
}
function label(v) {
  text(v, 120);
  if (/["\\<>\n\r]/.test(v) || !v.trim()) throw fail(400, 'Names cannot be empty or contain quotes (") or backslashes.');
  return v.trim();
}
function address(v) {
  let u; try { u = new URL(v); } catch { throw fail(400, 'A website address is not valid: ' + String(v).slice(0, 80)); }
  if (!/^https?:$/.test(u.protocol) || /["'<>\s\\]/.test(v)) throw fail(400, 'A website address is not valid: ' + v.slice(0, 80));
  return v;
}
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const list = (v) => { if (!Array.isArray(v)) throw fail(400, 'Incomplete content. Reload and try again.'); return v; };

/* Take only the editable fields from what was sent and lay them over what is in the repo. Nothing can be removed. */
function merge(cur, inc, uploads) {
  const data = structuredClone(cur.data), en = structuredClone(cur.en), ar = structuredClone(cur.ar);
  const cats = new Map([...data.categories, ...(data.hiddenCategories || []).map((h) => h.category)].map((c) => [c.id, c]));
  const sites = new Map([...[...cats.values()].flatMap((c) => c.platforms), ...(data.hidden || []).map((h) => h.platform)].map((p) => [p.id, p]));
  const seenC = new Set(), seenS = new Set();
  const picture = (v, old) => { if (v === old || (typeof v === 'string' && uploads[v])) return v; throw fail(400, 'Unknown picture.'); };

  const site = (p) => {
    if (!p || !ID.test(p.id) || seenS.has(p.id)) throw fail(400, 'Incomplete content. Reload and try again.');
    seenS.add(p.id);
    const old = sites.get(p.id), out = old ? structuredClone(old) : { id: p.id, specialization: '', img: '' };
    out.name = label(p.name);
    if (!old || p.url !== old.url) { out.url = address(p.url); out.domain = new URL(p.url).hostname.replace(/^www\./, ''); }
    const e = inc.en.platforms?.[p.id] || {}, a = inc.ar.platforms?.[p.id] || {};
    en.platforms[p.id] ??= { tagline: '', desc: '', specialization: '', overview: '', capabilities: [] };
    ar.platforms[p.id] ??= { tagline: '', desc: '', specialization: '', overview: '', capabilities: [] };
    for (const [to, from] of [[en.platforms[p.id], e], [ar.platforms[p.id], a]]) for (const k of ['tagline', 'desc']) if (from[k] !== undefined) to[k] = text(from[k], 600);
    out.desc = en.platforms[p.id].desc ?? out.desc ?? '';
    out.img = old ? picture(p.img, old.img) : p.img && uploads[p.img] ? p.img : null;
    return out;
  };
  const category = (c) => {
    if (!c || !ID.test(c.id) || seenC.has(c.id)) throw fail(400, 'Incomplete content. Reload and try again.');
    seenC.add(c.id);
    const old = cats.get(c.id), out = old ? structuredClone(old) : { id: c.id, n: cats.size + seenC.size, icon: 'users', img: data.categories[0].img };
    out.name = label(c.name);
    out.img = picture(c.img, old ? old.img : out.img);
    out.platforms = list(c.platforms).map(site);
    out.platforms.forEach((p) => { if (p.img === null) p.img = out.img; });
    const e = inc.en.categories?.[c.id] || {}, a = inc.ar.categories?.[c.id] || {};
    en.categories[c.id] ??= { shortName: out.name, short: '', brief: '', mandate: '' };
    ar.categories[c.id] ??= { name: '', shortName: '', short: '', brief: '', mandate: '' };
    if (e.brief !== undefined) en.categories[c.id].brief = text(e.brief, 800);
    if (a.brief !== undefined) ar.categories[c.id].brief = text(a.brief, 800);
    if (a.name !== undefined) ar.categories[c.id].name = text(a.name, 120);
    if (ar.ui?.sectorNames?.[c.id] && a.name) ar.ui.sectorNames[c.id].name = a.name;
    return out;
  };

  data.categories = list(inc.data.categories).map(category);
  data.hiddenCategories = list(inc.data.hiddenCategories || []).map((h) => ({ index: h.index | 0, category: category(h.category) }));
  data.hidden = list(inc.data.hidden || []).map((h) => {
    const p = site(h.platform);
    if (!seenC.has(h.category)) throw fail(400, 'Incomplete content. Reload and try again.');
    if (p.img === null) p.img = data.categories[0].img;
    return { category: h.category, index: h.index | 0, platform: p };
  });
  if (!data.categories.length) throw fail(400, 'At least one category must stay on the website.');
  if ([...cats.keys()].some((id) => !seenC.has(id)) || [...sites.keys()].some((id) => !seenS.has(id))) throw fail(400, 'Nothing can be removed, only hidden. Reload and try again.');
  data.counts.platforms = data.categories.reduce((n, c) => n + c.platforms.length, 0);
  data.counts.categories = data.categories.length;

  const PAGES = { about: ['title', 'lede', 'storyTitle', 'story'], founder: ['title', 'lede', 'role', 'introTitle', 'quote', 'bio'] };
  for (const [page, keys] of Object.entries(PAGES)) for (const [to, from] of [[en[page], inc.en[page]], [ar[page], inc.ar[page]]]) for (const k of keys) {
    const v = from?.[k];
    if (v === undefined) continue;
    if (Array.isArray(to[k])) { if (!Array.isArray(v) || v.length !== to[k].length) throw fail(400, 'Incomplete content. Reload and try again.'); to[k] = v.map((x) => text(x)); }
    else to[k] = text(v);
  }
  return { data, en, ar };
}

async function publish(body) {
  const sha = await head();
  if (body.base !== sha) throw fail(409, 'The website was changed by someone else. Reload this page, then make your change again.');
  if (!body.data || !body.en || !body.ar) throw fail(400, 'Incomplete content. Reload and try again.');
  const uploads = body.uploads || {};
  const pictures = Object.entries(uploads).map(([path, url]) => {
    const m = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(url);
    if (!m || !(path === FOUNDER_PHOTO || /^assets\/uploads\/[a-z0-9-]+\.(png|jpg|webp)$/.test(path))) throw fail(400, 'Unknown picture.');
    return { path, base64: m[2] };
  });
  const cur = await content(sha);
  const next = merge(cur, body, uploads);
  const commit = await gh('git/commits/' + sha);
  const tree = [];
  for (const [k, f] of Object.entries(FILES)) {
    const out = JSON.stringify(next[k], null, k === 'data' ? 1 : 2);
    if (JSON.stringify(next[k]) !== JSON.stringify(cur[k])) tree.push({ path: f, mode: '100644', type: 'blob', content: out });
  }
  for (const p of pictures) tree.push({ path: p.path, mode: '100644', type: 'blob', sha: (await gh('git/blobs', { content: p.base64, encoding: 'base64' })).sha });
  if (!tree.length) return { message: 'Nothing to publish.', base: sha };
  const made = await gh('git/trees', { base_tree: commit.tree.sha, tree });
  const who = { ...AUTHOR, date: new Date().toISOString() };
  const c = await gh('git/commits', { message: 'Dashboard publish', tree: made.sha, parents: [sha], author: who, committer: who });
  await gh('git/refs/heads/main', { sha: c.sha, force: false }, 'PATCH');
  return { message: 'Published. The website updates in about 2 minutes.', base: c.sha };
}

module.exports = async (req, res) => {
  const send = (code, obj) => { res.statusCode = code; res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify(obj)); };
  try {
    const { ADMIN_PASSWORD, GITHUB_TOKEN } = process.env;
    if (!ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12 || !GITHUB_TOKEN) throw fail(503, 'The dashboard is not set up yet. Add ADMIN_PASSWORD (12 or more characters) and GITHUB_TOKEN in Vercel, then redeploy.');
    if (req.method !== 'GET' && req.method !== 'POST') throw fail(405, 'Not allowed');
    let body = {};
    if (req.method === 'POST') {
      if (!/^application\/json/.test(req.headers['content-type'] || '')) throw fail(415, 'Not allowed');
      body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
    }
    if (body.action === 'login') {
      await new Promise((r) => setTimeout(r, 800)); // slows down guessing
      if (!same(body.password || '', ADMIN_PASSWORD)) throw fail(401, 'Wrong password.');
      return send(200, { token: makeToken() });
    }
    if (!validToken((req.headers.authorization || '').replace(/^Bearer /, ''))) throw fail(401, 'Please sign in again. Reload the page.');
    if (req.method === 'POST' && body.action === 'publish') return send(200, await publish(body));
    const sha = await head();
    return send(200, { ...(await content(sha)), team: [], base: sha });
  } catch (e) { send(e.code || 500, { error: e.code ? e.message : 'Something went wrong. Try again.' }); if (!e.code) console.error(e); }
};
module.exports.merge = merge;
