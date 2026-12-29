// Visitor counting for the dashboard. Only daily totals are stored: no cookies, no names, no IP addresses.
// Storage is a free Upstash Redis database connected to the project in Vercel.
const crypto = require('crypto');
const URL_ = () => process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = () => process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const KEEP_DAYS = 400, SHOW_DAYS = 365, TTL = KEEP_DAYS * 86400;
const PAGES = ['/', '/about', '/founder', '/foundation', '/team', '/contact', '/platform'];
const ready = () => !!(URL_() && TOKEN());
// days are counted on Jordan time
const day = (ago = 0) => new Date(Date.now() + 3 * 36e5 - ago * 864e5).toISOString().slice(0, 10);

async function run(commands) {
  const r = await fetch(URL_() + '/pipeline', { method: 'POST', headers: { authorization: 'Bearer ' + TOKEN() }, body: JSON.stringify(commands) });
  if (!r.ok) throw new Error('Visitor storage answered ' + r.status);
  return (await r.json()).map((x) => x.result);
}
async function record(page, ip, agent) {
  if (!ready() || !PAGES.includes(page)) return false;
  const d = day();
  // a one-way code that changes every day, so a person is counted once a day and cannot be followed
  const who = crypto.createHmac('sha256', TOKEN()).update(`${d}|${ip}|${agent}`).digest('hex').slice(0, 24);
  const [first] = await run([['SET', `v:seen:${d}:${who}`, 1, 'NX', 'EX', 172800], ['INCR', `v:views:${d}`], ['EXPIRE', `v:views:${d}`, TTL], ['HINCRBY', `v:pages:${d}`, page, 1], ['EXPIRE', `v:pages:${d}`, TTL]]);
  if (first === 'OK') await run([['INCR', `v:people:${d}`], ['EXPIRE', `v:people:${d}`, TTL]]);
  return true;
}
async function read() {
  if (!ready()) return { off: 'Visitor counting is not switched on yet. It needs a free database connected in Vercel.' };
  const dates = Array.from({ length: SHOW_DAYS }, (_, i) => day(SHOW_DAYS - 1 - i));
  const [views, people, ...hashes] = await run([['MGET', ...dates.map((d) => 'v:views:' + d)], ['MGET', ...dates.map((d) => 'v:people:' + d)], ...dates.slice(-30).map((d) => ['HGETALL', 'v:pages:' + d])]);
  const pages = {};
  for (const h of hashes) for (let i = 0; i < (h || []).length; i += 2) pages[h[i]] = (pages[h[i]] || 0) + Number(h[i + 1]);
  return { days: dates.map((d, i) => ({ d, people: Number(people[i]) || 0, views: Number(views[i]) || 0 })), pages: Object.entries(pages).map(([page, n]) => ({ page, views: n })).sort((a, b) => b.views - a.views) };
}
module.exports = { record, read, PAGES };
