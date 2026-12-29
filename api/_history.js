// "Who changed what": compares the content before and after a change and returns one row per difference.
const KEEP_DAYS = 30, KEEP_ROWS = 2000;
const short = (v) => { const s = String(v ?? '').replace(/<\/?em>/g, ''); return s.length > 220 ? s.slice(0, 217) + '…' : s; };
const ROLE = { en: 'English text font', enAccent: 'English accent font', ar: 'Arabic text font', arAccent: 'Arabic accent font' };

function index(data) {
  const cats = new Map(), sites = new Map();
  for (const [c, hidden] of [...data.categories.map((c) => [c, false]), ...(data.hiddenCategories || []).map((h) => [h.category, true])]) {
    cats.set(c.id, { c, hidden });
    for (const p of c.platforms) sites.set(p.id, { p, cat: c.id, hidden: false });
  }
  for (const h of data.hidden || []) sites.set(h.platform.id, { p: h.platform, cat: h.category, hidden: true });
  return { cats, sites };
}

function diff(a, b) {
  const rows = [], A = index(a.data), B = index(b.data);
  const add = (section, item, field, before, after) => { if (short(before) !== short(after) || String(before ?? '') !== String(after ?? '')) rows.push({ section, item, field, before: short(before), after: short(after) }); };
  const shown = (h) => (h ? 'Hidden' : 'On website');
  for (const [id, y] of B.cats) {
    const x = A.cats.get(id), name = y.c.name;
    if (!x) { add('Category', name, 'Added', '', name); continue; }
    add('Category', name, 'Visibility', shown(x.hidden), shown(y.hidden));
    add('Category', name, 'Heading (English)', x.c.name, y.c.name);
    add('Category', name, 'Heading (Arabic)', a.ar.categories?.[id]?.name, b.ar.categories?.[id]?.name);
    add('Category', name, 'Subheading (English)', a.en.categories?.[id]?.brief, b.en.categories?.[id]?.brief);
    add('Category', name, 'Subheading (Arabic)', a.ar.categories?.[id]?.brief, b.ar.categories?.[id]?.brief);
    if (x.c.img !== y.c.img) rows.push({ section: 'Category', item: name, field: 'Picture', before: '', after: 'New picture' });
  }
  for (const [id, y] of B.sites) {
    const x = A.sites.get(id), name = y.p.name, cat = (i, ix) => ix.cats.get(i)?.c.name || i;
    if (!x) { add('Website', name, 'Added', '', cat(y.cat, B)); continue; }
    if (x.cat !== y.cat) add('Website', name, 'Category', cat(x.cat, A), cat(y.cat, B));
    add('Website', name, 'Visibility', shown(x.hidden), shown(y.hidden));
    add('Website', name, 'Name', x.p.name, y.p.name);
    add('Website', name, 'Website address', x.p.url, y.p.url);
    for (const [key, label] of [['tagline', 'Heading'], ['desc', 'Subheading']]) {
      add('Website', name, label + ' (English)', a.en.platforms?.[id]?.[key], b.en.platforms?.[id]?.[key]);
      add('Website', name, label + ' (Arabic)', a.ar.platforms?.[id]?.[key], b.ar.platforms?.[id]?.[key]);
    }
    if (x.p.img !== y.p.img) rows.push({ section: 'Website', item: name, field: 'Picture', before: '', after: 'New picture' });
  }
  const NAMES = { title: 'Heading', lede: 'Subheading', storyTitle: 'Story heading', story: 'Story' };
  for (const [key, page] of [['about', 'About Sindyan']]) {
    for (const [lang, label] of [['en', 'English'], ['ar', 'Arabic']]) {
      for (const [f, n] of Object.entries(NAMES)) {
        const x = a[lang][key]?.[f], y = b[lang][key]?.[f];
        if (Array.isArray(y)) y.forEach((v, i) => add('Page', page, `${n} ${i + 1} (${label})`, x?.[i], v));
        else if (typeof y === 'string') add('Page', page, `${n} (${label})`, x, y);
      }
    }
  }
  for (const [lang, word] of [['en', 'English'], ['ar', 'Arabic']]) {
    const x = a[lang].founder, y = b[lang].founder;
    add('Founder page', 'Hero section', `Name (${word})`, x.title, y.title);
    add('Founder page', 'Hero section', `Subheading (${word})`, x.lede, y.lede);
    for (const [f, n] of [['role', 'Role'], ['introTitle', 'Introduction heading'], ['quote', 'Quote']]) add('Founder page', 'Profile', `${n} (${word})`, x[f], y[f]);
    y.bio.forEach((v, i) => add('Founder page', 'Profile', `Content paragraph ${i + 1} (${word})`, x.bio[i], v));
  }
  for (const k of Object.keys(ROLE)) if (a.fonts && b.fonts) add('Fonts', ROLE[k], 'Font', a.fonts[k], b.fonts[k]);
  return rows;
}

// newest first; old and excess rows fall away
function record(log, who, rows) {
  const at = new Date().toISOString(), oldest = Date.now() - KEEP_DAYS * 864e5;
  return [...rows.map((r) => ({ at, who, ...r })), ...log].filter((r) => Date.parse(r.at) > oldest).slice(0, KEEP_ROWS);
}
module.exports = { diff, record, KEEP_DAYS };
