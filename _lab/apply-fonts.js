// Puts the fonts chosen in the dashboard (assets/content/fonts.json) on every page. With the original fonts, pages are left as built.
const fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '..');
const F = require(path.join(ROOT, 'assets/js/font-list.js'));
const file = path.join(ROOT, 'assets/content/fonts.json');
const f = F.clean(fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : {});
const changed = Object.keys(f).filter((k) => f[k] !== F.DEFAULTS[k]);
const stack = (family) => `--font-sans:${family};--font-body:var(--font-sans);--font-display:var(--font-sans);--font-heading:var(--font-sans);--font-serif:var(--font-sans);`;
const block = changed.length ? `<!--site-fonts--><link rel="stylesheet" href="${F.url([...new Set(Object.values(f))]).replace(/&/g, '&amp;')}"><style>
html:root{${stack(`"${f.en}","Noto Sans Arabic",system-ui,sans-serif`)}--font-accent:"${f.enAccent}",Georgia,serif}
html[dir="rtl"]:root{--font-script:"${f.ar}";${stack(`"${f.en}","${f.ar}","Noto Sans Arabic",Tahoma,sans-serif`)}--font-accent:"${f.arAccent}","Amiri",serif}
</style><!--/site-fonts-->
` : '';
for (const name of fs.readdirSync(ROOT).filter((n) => n.endsWith('.html') && n !== 'admin.html')) {
  const before = fs.readFileSync(path.join(ROOT, name), 'utf8');
  let after = before.replace(/<!--site-fonts-->[\s\S]*?<!--\/site-fonts-->\n/g, '');
  if (block) after = after.replace('</head>', () => block + '</head>');
  if (after !== before) fs.writeFileSync(path.join(ROOT, name), after);
}
