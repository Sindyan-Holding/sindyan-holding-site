/* POST /api/contact: receives an inquiry from contact.html and passes it to the private Google Sheet.
 * Switched on by two environment variables set in Vercel (never in the code):
 *   SHEETS_WEBHOOK_URL  the web app address of the Google script (_lab/contact-sheet-script.gs)
 *   SHEETS_SECRET       the shared password that script created; it refuses anything without it
 * The script saves the row and emails the people listed in the sheet's "Recipients" tab.
 * On Vercel without them it answers 503, so a visitor is never told "sent" when nothing was kept.
 * On a developer's computer without them it appends to local-enquiries.jsonl, outside the website folder. */
const fs = require('fs');
const path = require('path');

const LIMITS = { name: 120, phone: 40, email: 160, company: 160, need: 80, where: 120, message: 3000, lang: 5 };
let SITES = {};
try { SITES = require('./_sites.json'); } catch (e) { /* none */ }

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}
function readBody(req) {
  if (req.body !== undefined) return Promise.resolve(typeof req.body === 'string' ? req.body : JSON.stringify(req.body));
  return new Promise((resolve, reject) => {
    let size = 0; const parts = [];
    req.on('data', (c) => { size += c.length; if (size > 20000) { reject(new Error('too large')); req.destroy(); } else parts.push(c); });
    req.on('end', () => resolve(Buffer.concat(parts).toString('utf8')));
    req.on('error', reject);
  });
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') { res.setHeader('Allow', 'POST'); return send(res, 405, { error: 'method' }); }
  if (!/^application\/json/i.test(req.headers['content-type'] || '')) return send(res, 415, { error: 'type' });
  const origin = req.headers.origin;
  if (origin) { let host = ''; try { host = new URL(origin).host; } catch (e) { /* bad */ } if (host !== (req.headers['x-forwarded-host'] || req.headers.host)) return send(res, 403, { error: 'origin' }); }
  let input;
  try { const raw = await readBody(req); if (raw.length > 20000) throw new Error('too large'); input = JSON.parse(raw); } catch (e) { return send(res, 400, { error: 'body' }); }
  if (!input || typeof input !== 'object') return send(res, 400, { error: 'body' });
  if (input.website) return send(res, 200, { ok: true });            // honeypot: bots get a quiet "yes"

  const row = {};
  for (const [k, max] of Object.entries(LIMITS)) row[k] = String(input[k] == null ? '' : input[k]).replace(/[\u0000-\u0008\u000B-\u001F]/g, '').trim().slice(0, max);
  row.companies = (Array.isArray(input.companies) ? input.companies : []).filter((id) => typeof id === 'string' && Object.prototype.hasOwnProperty.call(SITES, id)).slice(0, 30);
  const bad = [];
  if (row.name.length < 2) bad.push('name');
  if ((row.phone.match(/\d/g) || []).length < 6) bad.push('phone');
  if (!/^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]{2,}$/.test(row.email)) bad.push('email');
  if (!row.need) bad.push('need');
  if (input.consent !== true) bad.push('consent');
  if (bad.length) return send(res, 422, { error: 'fields', fields: bad });
  row.consent_at = new Date().toISOString();

  const env = process.env;
  try {
    if (!env.SHEETS_WEBHOOK_URL || !env.SHEETS_SECRET) {
      if (env.VERCEL) return send(res, 503, { error: 'not_configured' });
      fs.appendFileSync(env.CONTACT_DEV_FILE || path.join(__dirname, '..', '..', 'local-enquiries.jsonl'), JSON.stringify(row) + '\n');
      return send(res, 200, { ok: true, stored: 'local' });
    }
    const r = await fetch(env.SHEETS_WEBHOOK_URL, {
      method: 'POST', redirect: 'follow', signal: AbortSignal.timeout(15000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ secret: env.SHEETS_SECRET, row })
    });
    let answer = null;
    try { answer = await r.json(); } catch (e) { /* Google error pages are HTML */ }
    if (!r.ok || !answer || answer.ok !== true) throw new Error('sheet ' + r.status + (answer && answer.error ? ' ' + answer.error : ''));
    return send(res, 200, { ok: true });
  } catch (e) {
    console.error('contact failed:', e.message);                        // never log the visitor's details
    return send(res, 502, { error: 'send' });
  }
};
