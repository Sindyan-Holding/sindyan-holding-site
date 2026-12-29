// Each page of the live website calls this once. It always answers quietly.
const visits = require('./_visits');
const BOTS = /bot|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|headless|lighthouse|curl|wget|python/i;
module.exports = async (req, res) => {
  try {
    const agent = req.headers['user-agent'] || '';
    let origin = ''; try { origin = new URL(req.headers.origin).host; } catch {}
    if (req.method === 'POST' && origin === req.headers.host && agent && !BOTS.test(agent)) {
      const page = String(typeof req.body === 'string' ? req.body : '').replace(/\.html$/, '').replace(/^\/index$/, '/');
      await visits.record(page, String(req.headers['x-forwarded-for'] || '').split(',')[0].trim(), agent);
    }
  } catch (e) { console.error(e.message); }
  res.statusCode = 204; res.end();
};
