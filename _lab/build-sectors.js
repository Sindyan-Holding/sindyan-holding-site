#!/usr/bin/env node
/*
 * Builds the Sectors partial (and the lab page around it) from assets/content/data.json.
 *   node "_lab/build-sectors.js"
 * Writes:
 *   assets/partials/sectors.html   <section class="ssx" id="sectors"> … </section>
 *   _lab/sectors.html              lab page: filler + partial + Lenis + theme toggle
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/content/data.json'), 'utf8'));
const cats = data.categories;
const TOTAL = String(cats.length).padStart(2, '0');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pad = (n) => String(n).padStart(2, '0');

function icon(name, cls) {
  const fd = (data.iconsFilled || {})[name];
  if (fd) return `<svg class="${cls}" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path fill-rule="evenodd" d="${fd}"/></svg>`;
  const paths = data.icons[name] || [];
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths.map((d) => `<path d="${d}"/>`).join('')}</svg>`;
}

function listJoin(items) {
  if (items.length < 2) return items.join('');
  return items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1];
}

// Placeholder copy; the lead swaps it via the data-copy keys.
function brief(cat) {
  const specs = cat.platforms.map((p) => p.specialization.split(' ').map((w) => (/^[A-Z][a-z]+(-[A-Z][a-z]+)*$/.test(w) ? w.toLowerCase() : w)).join(' '));
  return `${cat.platforms.length} platforms working in ${listJoin(specs)}.`;
}
const MANDATE = 'Build durable category leaders with patient capital, regional depth and long-term governance.';

function platformBox(p, i) {
  return `
            <li class="ssx-plat" data-platform="${esc(p.id)}"><div class="ssx-plat-in">
              <span class="ssx-plat-idx">${pad(i + 1)}</span>
              <h4 class="ssx-plat-name"><a class="ssx-plat-open" href="platform.html?id=${esc(p.id)}" data-platform="${esc(p.id)}">${esc(p.name)}</a></h4>
              <p class="ssx-plat-tag" data-copy="platforms.${esc(p.id)}.tagline">${esc(p.specialization)}</p>
              <p class="ssx-plat-desc" data-copy="platforms.${esc(p.id)}.desc">${esc(p.desc)}</p>
              <a class="ssx-plat-link" href="platform.html?id=${esc(p.id)}"><span>${esc(p.domain)}</span><svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M5 11 11 5M6 5h5v5"/></svg></a>
            </div></li>`;
}

const _cp = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/content/copy.json'), 'utf8')).categories || {};
function copyShort(cat) { return (_cp[cat.id] && _cp[cat.id].short) || ''; }
function card(cat, i) {
  const n = pad(cat.n || i + 1);
  const count = cat.platforms.length;
  return `
      <article class="ssx-card" id="sector-${esc(cat.id)}" data-index="${i}" aria-label="${esc(cat.name)}">
        <button class="ssx-face" type="button" tabindex="-1" aria-label="Show ${esc(cat.name)}">
          <img class="ssx-face-img" src="${esc(cat.img)}" alt="" loading="lazy" decoding="async">
          <span class="ssx-face-shade"></span>
          <span class="ssx-face-veil" aria-hidden="true"></span>
          <span class="ssx-face-ui">
            <span class="ssx-face-num">${n}</span>
            <span class="ssx-face-icon">${icon(cat.icon, 'ssx-ico')}</span>
            <span class="ssx-face-text">
              <span class="ssx-face-name">${esc(cat.name)}</span>
              <span class="ssx-face-rule"></span>
              <span class="ssx-face-count" data-copy="categories.${esc(cat.id)}.short">${esc(copyShort(cat))}</span>
            </span>
            <span class="ssx-face-hint" data-copy="sectors.openHint">Click to open</span>
          </span>
        </button>
        <div class="ssx-detail">
          <div class="ssx-d-main">
            <div class="ssx-d-top">
              <figure class="ssx-d-pic"><img src="${esc(cat.img)}" alt="" loading="lazy" decoding="async"></figure>
              <div class="ssx-d-meta">
                <span class="ssx-d-label">Category ${n}</span>
                <span class="ssx-d-count"><span class="ssx-d-ico">${icon(cat.icon, 'ssx-ico')}</span><span data-copy="categories.${esc(cat.id)}.short">${esc(copyShort(cat))}</span></span>${cat.site ? `
                <a class="ssx-d-site" href="platform.html?id=${esc(cat.site.id)}"><span data-copy="sectors.groupSite">Group site</span><b>${esc(cat.site.domain)}</b><svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M5 11 11 5M6 5h5v5"/></svg></a>` : ''}
              </div>
            </div>
            <h3 class="ssx-d-title">${esc(cat.name)}</h3>
            <p class="ssx-d-brief" data-copy="categories.${esc(cat.id)}.brief">${esc(brief(cat))}</p>
            <div class="ssx-d-mandate">
              <span class="ssx-d-mlabel" data-copy="ui.common.mandate">Our commitment</span>
              <p data-copy="categories.${esc(cat.id)}.mandate">${esc(MANDATE)}</p>
            </div>
          </div>
          <ul class="ssx-plats ssx-plats--n${count}" aria-label="${esc(cat.name)} companies">${cat.platforms.map(platformBox).join('')}
          </ul>
        </div>
      </article>`;
}

const dots = cats
  .map((c, i) => `<button class="ssx-dot${i === 0 ? ' is-active' : ''}" type="button" data-goto="${i}" aria-label="${pad(i + 1)} ${esc(c.name)}"><span></span></button>`)
  .join('');

const partial = `<!-- Sectors: generated by _lab/build-sectors.js from assets/content/data.json. Edit the script, not this file. -->
<section class="ssx" id="sectors" aria-labelledby="ssx-title">
  <div class="ssx-pin">
    <header class="ssx-head">
      <p class="ssx-eyebrow" data-copy="sectors.eyebrow">Categories</p>
      <h2 class="ssx-title" id="ssx-title" data-copy="sectors.title">Nine categories, one root system</h2>
      <p class="ssx-sub ssx-sub--ring" data-copy="sectors.sub">Scroll to walk through each category.</p>
      <p class="ssx-sub ssx-sub--static" data-copy="sectors.subStatic">Each category lists its platforms. Select one to learn more.</p>
    </header>
    <div class="ssx-stage">
      <div class="ssx-ring">${cats.map(card).join('')}
      </div>
      <div class="ssx-edge ssx-edge--l" aria-hidden="true"></div>
      <div class="ssx-edge ssx-edge--r" aria-hidden="true"></div>
    </div>
    <nav class="ssx-progress" aria-label="Categories">
      <span class="ssx-p-num"><b class="ssx-p-cur">01</b></span>
      <span class="ssx-p-name">${esc(cats[0].name)}</span>
      <span class="ssx-p-track">
        <span class="ssx-dots">${dots}</span>
        <span class="ssx-p-line"><span class="ssx-p-fill"></span></span>
      </span>
    </nav>
  </div>
</section>
`;

fs.mkdirSync(path.join(ROOT, 'assets/partials'), { recursive: true });
fs.writeFileSync(path.join(ROOT, 'assets/partials/sectors.html'), partial);

const filler = (title, n) =>
  Array.from({ length: n }, (_, i) => `<p>${title} filler paragraph ${i + 1}. The landing page story continues here; this block only gives the lab page some scroll before and after the pinned section.</p>`).join('\n      ');

const lab = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Sectors lab</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Bodoni+Moda:opsz,wght@6..96,400..700&family=Hanken+Grotesk:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="../assets/css/sectors.css">
  <style>
    :root { --ink:#1E2D2D; --ink-soft:#5E6B69; --page:#F7F5F0; --card:#FFFFFF; --card-soft:#EFECE4; --line:rgba(30,45,45,.12); --brass:#1E2D2D; }
    html.dark { --ink:#F2EFE8; --ink-soft:#A3ADA9; --page:#0B1312; --card:#121C1B; --card-soft:#182322; --line:rgba(242,239,232,.12); --brass:#F2EFE8; }
    html.lenis, html.lenis body { height: auto; }
    .lenis.lenis-smooth { scroll-behavior: auto !important; }
    * { box-sizing: border-box; }
    body { margin:0; background:var(--page); color:var(--ink); font-family:Inter, system-ui, sans-serif; overflow-x: clip; }
    .lab-nav { position:fixed; top:0; left:0; right:0; height:72px; display:flex; align-items:center; justify-content:space-between; padding:0 28px; z-index:50; }
    .lab-nav b { font:600 .8rem Inter; letter-spacing:.14em; text-transform:uppercase; }
    .lab-nav button { font:600 .72rem Inter; letter-spacing:.14em; text-transform:uppercase; color:var(--ink); background:var(--card); border:1px solid var(--line); border-radius:999px; padding:10px 16px; cursor:pointer; }
    .filler { max-width: 760px; margin: 0 auto; padding: 18vh 24px; }
    .filler h1 { font:600 clamp(2.4rem,5vw,4rem)/1.04 "Inter Tight"; letter-spacing:-.04em; margin:0 0 1.5rem; }
    .filler p { color:var(--ink-soft); font-size:1.0625rem; line-height:1.6; }
  </style>
</head>
<body>
  <header class="lab-nav"><b>Sindyan Holding · sectors lab</b><button type="button" id="lab-theme">Toggle theme</button></header>
  <main>
    <section class="filler">
      <h1>Above the sectors</h1>
      ${filler('Above', 6)}
    </section>
${partial.replace(/^/gm, '    ')}
    <section class="filler">
      <h1>Below the sectors</h1>
      ${filler('Below', 8)}
    </section>
  </main>
  <script src="../lenis.min.js"></script>
  <script src="../assets/js/sectors.js"></script>
  <script>
    // Same Lenis setup as index.html; one master loop calls lenis.raf then SindyanSectors.update().
    let lenisInstance = null;
    if (typeof Lenis !== 'undefined' && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
      lenisInstance = new Lenis({ wrapper: window, content: document.documentElement, eventsTarget: window, smoothWheel: true, syncTouch: false, lerp: 0.085,
        easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)), orientation: 'vertical', gestureOrientation: 'vertical', autoResize: true, overscroll: true, autoRaf: false });
      window.lenis = lenisInstance;
    }
    window.openDetailPageById = (id) => { console.log('[lab] openDetailPageById', id); };
    function masterFrame(time) {
      requestAnimationFrame(masterFrame);
      if (lenisInstance) lenisInstance.raf(time);
      window.SindyanSectors && window.SindyanSectors.update();
    }
    requestAnimationFrame(masterFrame);
    document.getElementById('lab-theme').addEventListener('click', () => {
      document.documentElement.classList.toggle('dark');
      window.dispatchEvent(new CustomEvent('sindyan:theme', { detail: { dark: document.documentElement.classList.contains('dark') } }));
    });
    if (new URLSearchParams(location.search).get('theme') === 'dark') document.documentElement.classList.add('dark');
  </script>
</body>
</html>
`;
fs.writeFileSync(path.join(__dirname, 'sectors.html'), lab);
console.log('wrote assets/partials/sectors.html (' + partial.length + ' bytes) and _lab/sectors.html');
