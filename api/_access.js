// People with access to the dashboard. Invite -> they choose a password -> the owner approves.
const crypto = require('crypto');
const fail = (code, message) => Object.assign(new Error(message), { code });
const hash = (v, salt) => crypto.scryptSync(String(v), salt, 32).toString('hex');
const digest = (v) => crypto.createHash('sha256').update(String(v)).digest('hex');
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const view = (users) => users.map(({ name, email, status }) => ({ name, email, status }));

// few people, so two are unlikely to publish over each other: the owner and 3 invited
const MAX_INVITED = 3;
function manage(users, { do: what, name, email }) {
  const mail = String(email || '').trim().toLowerCase();
  if (!/^[^@\s<>"]+@[^@\s<>"]+\.[^@\s<>"]+$/.test(mail) || mail.length > 120) throw fail(400, 'Enter a valid email address.');
  let u = users.find((x) => x.email === mail);
  if (what === 'invite') {
    const n = String(name || '').trim();
    if (!n || n.length > 80 || /[<>]/.test(n)) throw fail(400, 'Enter their name.');
    if (u && u.status !== 'invited') throw fail(400, 'This person is already on the list.');
    if (!u && users.length >= MAX_INVITED) throw fail(400, `Only ${MAX_INVITED} people can be invited. Remove someone first.`);
    if (!u) { u = { email: mail }; users.push(u); }
    const code = crypto.randomBytes(24).toString('base64url');
    Object.assign(u, { name: n, status: 'invited', invite: digest(code), until: Date.now() + 7 * 864e5 });
    return { invite: code };
  }
  if (!u) throw fail(400, 'This person is not on the list.');
  if (what === 'remove') users.splice(users.indexOf(u), 1);
  else if (what === 'approve' && u.hash) u.status = 'active';
  else if (what === 'stop') u.status = 'stopped';
  else throw fail(400, 'They need to open their invite link first.');
  return {};
}
function accept(users, code, password) {
  const u = users.find((x) => x.status === 'invited' && x.invite === digest(code));
  if (!u || u.until < Date.now()) throw fail(400, 'This invite link has expired or was already used.');
  if (String(password || '').length < 12) throw fail(400, 'Use at least 12 characters.');
  const salt = crypto.randomBytes(16).toString('hex');
  Object.assign(u, { salt, hash: hash(password, salt), status: 'waiting' });
  delete u.invite; delete u.until;
}
function signIn(users, email, password) {
  const u = users.find((x) => x.email === email);
  if (!u || !u.hash || !same(hash(password, u.salt), u.hash)) throw fail(401, 'Wrong email or password.');
  if (u.status !== 'active') throw fail(403, u.status === 'waiting' ? 'The owner has not approved you yet.' : 'Your access has been stopped.');
  return u;
}
module.exports = { fail, view, manage, accept, signIn };
