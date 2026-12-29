#!/usr/bin/env node
/* Builds Draft 2/about.html, foundation.html (was csr.html), team.html, founder.html and platform.html from assets/content/copy.json + data.json.
   Also refreshes assets/partials/nav.html (the landing-page navbar) with the same final copy.
   Usage:  node "_lab/build-pages.js"        (re-run after any copy edit)                      */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const copy = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/content/copy.json'), 'utf8'));
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/content/data.json'), 'utf8'));

const e = (s) => String(s == null ? '' : s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pad = (n) => String(n).padStart(2, '0');
// copy may carry one <em> accent: escape everything else
const h = (s) => e(s).replace(/&lt;(\/?)em&gt;/g, '<$1em>');
const strip = (s) => String(s == null ? '' : s).replace(/<\/?em>/g, '');
// data-copy hook, so the Arabic layer (assets/js/i18n.js) can swap the text
const dc = (key) => ` data-copy="${key}"`;
const get = (key) => key.split('.').reduce((o, k) => (o == null ? o : o[k]), copy);
const T = (tag, cls, key, extra = '') => `<${tag}${cls ? ` class="${cls}"` : ''}${dc(key)}${extra}>${h(get(key))}</${tag}>`;
const cats = data.categories;
// start addresses that skip a redirect hop (faster frames); api/_sites.json is generated from these
const URL_FIX = { cfdp: 'https://www.cfdp.co.uk/', balcoona: 'https://www.balcoona.com/', ideas100: 'https://ideas100.com/en' };
const host = (u) => String(u).replace(/^https?:\/\/(www\.)?/, '').split('/')[0];
cats.forEach((c) => c.platforms.forEach((p) => { if (URL_FIX[p.id] && host(p.url) === host(URL_FIX[p.id])) p.url = URL_FIX[p.id]; }));
const N_PL = data.counts.platforms, N_SEC = data.counts.categories || cats.length;
const platformById = {};
cats.forEach((c) => {
  c.platforms.forEach((p) => { platformById[p.id] = Object.assign({ category: c.id }, p); });
  if (c.site) platformById[c.site.id] = Object.assign({ category: c.id, hub: true }, c.site); // the group sites behind the two extra categories (not counted)
});
const catCopy = (id) => (copy.categories && copy.categories[id]) || {};

function icon(name, cls = 'snav__glyph') {
  const d = (data.iconsFilled || {})[name];
  if (d) return `<svg class="${cls} is-filled" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path fill-rule="evenodd" d="${e(d)}"/></svg>`;
  const paths = (data.icons[name] || []).map((d) => `<path d="${e(d)}"/>`).join('');
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`;
}
const ARROW = (cls) => `<svg class="${cls}" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M4 8h8M8.5 4.5 12 8l-3.5 3.5"/></svg>`;
const CHEV = '<svg class="snav__chev" viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="M3 4.5 6 7.5 9 4.5"/></svg>';
const THEME = '<svg class="snav__sun" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4 6 18M18 6l1.4-1.4"/></svg><svg class="snav__moon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z"/></svg>';

/* ------------------------------------------------------------------ navbar
   mode 'landing': in-page anchors (#hero-fold, #sector-x), Log in is a button wired to the modal
   mode 'page'   : links back to index.html, Log in is a link, current page marked             */
function navbar(mode, current) {
  const L = mode === 'landing';
  const home = L ? '#hero-fold' : 'index.html';
  const sec = (id) => (L ? '#sector-' : 'index.html#sector-') + id;
  const cur = (p) => (current === p ? ' aria-current="page"' : '');
  // "Contact us" takes the place of the old Sign in button (sign-in returns when there is something to sign in to)
  const login = (cls, extra) => `<a class="${cls}" href="contact.html"${extra}${cur('contact')}><span${dc('nav.contact')}>${e(copy.nav.contact)}</span>${ARROW('snav__login-arrow')}</a>`;

  const items = cats.map((c, i) => {
    const short = catCopy(c.id).short || '';
    return `          <li><a class="snav__item${i ? '' : ' is-active'}" href="${sec(c.id)}" data-idx="${i}" data-short="${e(short)}">
            <span class="snav__item-icon">${icon(c.icon)}</span>
            <span class="snav__item-text"><span class="snav__item-title">${e(c.name)}</span><span class="snav__item-sub">${e(short)}</span></span>
            ${ARROW('snav__item-arrow')}
          </a></li>`;
  }).join('\n');
  const shots = cats.map((c, i) => `          <img class="snav__shot${i ? '' : ' is-active'}" data-idx="${i}" data-src="${e(c.img)}" alt="" decoding="async">`).join('\n');
  const capsH = cats.map((c, i) => `          <div class="snav__cap${i ? '' : ' is-active'}" data-idx="${i}">
            <p class="snav__cap-meta"><span>${pad(c.n)}</span><span${dc('categories.' + c.id + '.short')}>${e(catCopy(c.id).short || '')}</span></p>
            <p class="snav__cap-title">${e(c.name)}</p>
            <p class="snav__cap-desc" title="${e(c.platforms.map((p) => p.name).join(', '))}">${e(catCopy(c.id).brief || '')}</p>
          </div>`).join('\n');
  const acc = cats.map((c) => `            <li><a class="snav__acc-item" href="${sec(c.id)}"><span class="snav__acc-num">${pad(c.n)}</span><span class="snav__acc-icon">${icon(c.icon)}</span><span class="snav__acc-name">${e(c.name)}</span></a></li>`).join('\n');

  return `<!-- Sindyan Holding navbar. CSS: assets/css/nav.css, JS: assets/js/nav.js (API: window.SindyanNav). Generated by _lab/build-pages.js -->
<header class="snav" id="snav">
  <div class="snav__glass" aria-hidden="true"></div>
  <div class="snav__pill" aria-hidden="true"></div>

  <div class="snav__bar">
    <div class="snav__left">
      <a class="snav__logo" href="${home}" aria-label="${L ? 'Sindyan Holding, back to top' : 'Sindyan Holding, home'}">
        <img class="lg lg--dark" src="assets/brand/sindyan-mark.svg" width="40" height="40" alt=""><img class="lg lg--light" src="assets/brand/sindyan-mark-light.svg" width="40" height="40" alt="">
      </a>
    </div>

    <nav class="snav__links" aria-label="Primary">
      <span class="snav__hl" aria-hidden="true"></span>
      <a class="snav__link" href="about.html"${cur('about')}><span${dc('nav.about')}>${e(copy.nav.about)}</span></a>
      <button class="snav__link snav__trigger" id="snav-sectors" type="button" aria-expanded="false" aria-controls="snav-mega"><span${dc('nav.sectors')}>${e(copy.nav.sectors)}</span> ${CHEV}</button>
      <a class="snav__link" href="foundation.html"${cur('foundation')}><span${dc('nav.foundation')}>${e(copy.nav.foundation)}</span></a>
      <a class="snav__link" href="team.html"${cur('team')}><span${dc('nav.team')}>${e(copy.nav.team)}</span></a>
      <a class="snav__link" href="founder.html"${cur('founder')}><span${dc('nav.founder')}>${e(copy.nav.founder)}</span></a>
    </nav>

    <div class="snav__right">
      <button class="snav__lang snav__mag" type="button" data-lang-toggle lang="ar" aria-label="${e(copy.nav.languageAria)}">${e(copy.nav.language)}</button>
      <button class="snav__icon-btn snav__mag" id="snav-theme" type="button" data-snav-theme aria-label="Switch to dark mode" aria-pressed="false">${THEME}</button>
      ${login('snav__login snav__mag', ' id="snav-login"')}
      <button class="snav__user snav__mag" type="button" data-snav-user hidden aria-label="Your account"><span class="snav__avatar" aria-hidden="true">S</span><span class="snav__user-name"></span></button>
      <button class="snav__burger" id="snav-burger" type="button" aria-expanded="false" aria-controls="snav-sheet" aria-label="Open menu"><span></span><span></span></button>
    </div>
  </div>

  <div class="snav__mega" id="snav-mega" role="region" aria-labelledby="snav-sectors">
    <div class="snav__mega-list">
      <p class="snav__eyebrow"><span data-copy="nav.menuTitle">Our categories</span></p>
      <div class="snav__items-wrap">
        <span class="snav__list-hl" aria-hidden="true"></span>
        <ul class="snav__items">
${items}
        </ul>
      </div>
    </div>
    <div class="snav__preview" aria-hidden="true">
      <div class="snav__shots">
${shots}
      </div>
      <div class="snav__caps">
${capsH}
      </div>
    </div>
    <div class="snav__mega-foot">
      <span${dc('nav.megaFoot')}>${e(copy.nav.megaFoot)}</span>
      <span class="snav__mega-oak" lang="ar">سنديان</span>
    </div>
  </div>

  <div class="snav__sheet" id="snav-sheet" role="dialog" aria-modal="true" aria-label="Menu">
    <nav class="snav__sheet-nav" aria-label="Mobile">
      <a class="snav__sheet-link" href="about.html"${cur('about')}>About</a>
      <button class="snav__sheet-link snav__acc-btn" type="button" aria-expanded="false" aria-controls="snav-acc"><span${dc('nav.sectors')}>${e(copy.nav.sectors)}</span><span class="snav__plus" aria-hidden="true"></span></button>
      <div class="snav__acc" id="snav-acc">
        <div class="snav__acc-inner">
          <ul class="snav__acc-list">
${acc}
          </ul>
        </div>
      </div>
      <a class="snav__sheet-link" href="foundation.html"${cur('foundation')}${dc('nav.foundation')}>${e(copy.nav.foundation)}</a>
      <a class="snav__sheet-link" href="team.html"${cur('team')}${dc('nav.team')}>${e(copy.nav.team)}</a>
      <a class="snav__sheet-link" href="founder.html"${cur('founder')}${dc('nav.founder')}>${e(copy.nav.founder)}</a>
    </nav>
    <div class="snav__sheet-foot">
      <p class="snav__sheet-meta"><span${dc('nav.megaFoot')}>${e(copy.nav.megaFoot)}</span></p>
      <div class="snav__sheet-actions">
        ${login('snav__login snav__login--block', '')}
        <button class="snav__user snav__user--block" type="button" data-snav-user hidden aria-label="Your account"><span class="snav__avatar" aria-hidden="true">S</span><span class="snav__user-name"></span></button>
        <button class="snav__icon-btn" type="button" data-snav-theme aria-label="Switch to dark mode" aria-pressed="false">${THEME}</button>
      </div>
    </div>
  </div>
</header>
`;
}

/* ------------------------------------------------------------------ page pieces */
let TOTAL = 1; // sections on the current page, for the "01 / 04" labels
const label = (n) => `<p class="pg-label rv" aria-hidden="true"><b>${pad(n)}</b><span>/ ${pad(TOTAL)}</span></p>`;

const hero = (k) => `  <section class="pg-hero" id="top">
    <div class="pg-sky" aria-hidden="true"><span class="pg-cloud pg-cloud--a"></span><span class="pg-cloud pg-cloud--b"></span><span class="pg-cloud pg-cloud--c"></span></div>
    <div class="pg-hero__in">
      ${T('p', 'pg-eyebrow rv', k + '.eyebrow')}
      ${T('h1', 'pg-title rv', k + '.title', ' style="--d:1"')}
      ${T('p', 'pg-lede rv', k + '.lede', ' style="--d:2"')}
    </div>
    <span class="pg-cue" aria-hidden="true"></span>
  </section>`;

const split = (n, k, titleKey, parasKey) => `  <section class="pg-sec">
    ${label(n)}
    <div class="pg-split">
      ${T('h2', 'pg-h2 rv', k + '.' + titleKey)}
      <div class="pg-prose">
${get(k + '.' + parasKey).map((p, i) => `        ${T('p', 'rv', k + '.' + parasKey + '.' + i, ` style="--d:${i + 1}"`)}`).join('\n')}
      </div>
    </div>
  </section>`;

const rows = (n, k, titleKey, listKey) => `  <section class="pg-sec">
    ${label(n)}
    ${T('h2', 'pg-h2 pg-h2--wide rv', k + '.' + titleKey)}
    <ol class="pg-rows">
${get(k + '.' + listKey).map((r, i) => `      <li class="pg-row rv" style="--d:${i}"><span class="pg-row__n">${pad(i + 1)}</span>${T('h3', 'pg-row__t', `${k}.${listKey}.${i}.title`)}${T('p', 'pg-row__b', `${k}.${listKey}.${i}.body`)}</li>`).join('\n')}
    </ol>
  </section>`;

const logoFile = (id) => ['png', 'svg'].map((x) => 'assets/logos/' + id + '.' + x).find((f) => fs.existsSync(path.join(ROOT, f)));
const mono = (name) => (name.replace(/[^A-Za-z0-9 ]/g, ' ').trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join('') || name[0]).toUpperCase();
const logoTile = (pl) => { const f = logoFile(pl.id); return f ? `<span class="pg-logo"><img src="${f}" width="56" height="56" alt="" loading="lazy" decoding="async"></span>` : `<span class="pg-logo pg-logo--mono" aria-hidden="true">${e(mono(pl.name))}</span>`; };
const TEAM = JSON.parse(fs.readFileSync(path.join(ROOT, 'assets/content/team.json'), 'utf8'));
const person = (id) => TEAM.find((t) => t[0] === id);
const LI_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.45 20.45h-3.56v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.45v6.29zM5.34 7.43a2.06 2.06 0 110-4.12 2.06 2.06 0 010 4.12zM7.12 20.45H3.56V9h3.56v11.45z"/></svg>';
// exact profile addresses go here once the client has them; until then the icon opens a LinkedIn people search for that name
const LINKEDIN = { abusheikha: 'https://www.linkedin.com/in/abusheikha/' };
const liUrl = (id, enName) => LINKEDIN[id] || ('https://www.linkedin.com/search/results/people/?keywords=' + encodeURIComponent(enName.replace(/^(Prof\.|Dr\.|Eng\.|Mr\.)\s*/i, '')));
const liLink = (id, name, cls = 'pg-li') => `<a class="${cls}" href="${e(liUrl(id, name))}" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn: ${e(name)}">${LI_ICON}<span${dc('team.linkedinShort')}>${e(copy.team.linkedinShort)}</span></a>`;
const personCard = (id, i) => { const t = person(id); return `      <li class="pg-person rv" style="--d:${i % 4}"><img src="assets/team/${t[1]}" width="240" height="240" alt="" loading="lazy" decoding="async"><b${dc('team.people.' + id + '.name')}>${e(t[2])}</b><span${dc('team.people.' + id + '.role')}>${e(t[3])}</span>${liLink(id, t[2])}</li>`; };

const closing = (k) => `  <section class="pg-close sfoot-sheet">
    <div class="pg-close__glow" aria-hidden="true"></div>
    ${T('p', 'pg-eyebrow rv', 'nav.closingEyebrow')}
    ${T('h2', 'pg-close__t rv', k + '.closingTitle', ' style="--d:1"')}
    ${T('p', 'pg-close__b rv', k + '.closingBody', ' style="--d:2"')}
    <a class="pg-btn rv" style="--d:3" href="${(k === 'about' || k === 'founder') ? 'team.html' : 'index.html#sectors'}">${T('span', '', k + '.closingCta')}${ARROW('pg-btn__arrow')}</a>
  </section>`;

/* ------------------------------------------------------------------ shared footer (index, about, csr)
   Revealed from behind the last section (shutter). CSS: assets/css/footer.css  JS: assets/js/footer.js */
const SHORTS = {"manufacturing": "Manufacturing", "education": "Education", "entrepreneurship": "Entrepreneurship", "technology": "Technology", "human-capital": "Human Capital", "hospitality": "Hospitality", "investment": "Investment", "organization": "Organization", "founder": "The Founder"};
const footer = () => `<!-- Shared footer. Generated by _lab/build-pages.js; also written to assets/partials/footer.html for index.html -->
<section class="sfoot" id="landscape" aria-label="Footer">
  <div class="sfoot__layer">
    <div class="sfoot__photo" aria-hidden="true"></div>
    <div class="sfoot__wash" aria-hidden="true"></div>
    <footer class="sfoot__in" id="ls-pond">
      <div class="sfoot__top">
        <div class="sfoot__brand">
          <a class="sfoot__logo" href="index.html" aria-label="Sindyan Holding, home"><img src="assets/brand/sindyan-logo-full-light.svg" width="160" height="52" alt="" loading="lazy" decoding="async"></a>
          ${T('p', 'sfoot__blurb', 'footer.blurb')}
          <form class="sfoot__form" onsubmit="event.preventDefault(); this.classList.add('is-sent'); this.reset();">
            ${T('label', 'sfoot__label', 'footer.newsletterLabel', ' for="sfoot-email"')}
            <div class="sfoot__pill">
              <input class="sfoot__input" id="sfoot-email" type="email" required placeholder="${e(copy.footer.newsletterPlaceholder)}" data-copy-placeholder="footer.newsletterPlaceholder" autocomplete="email">
              ${T('button', 'sfoot__btn', 'footer.newsletterButton', ' type="submit"')}
            </div>
          </form>
        </div>
        <nav class="sfoot__dir" aria-label="${e(copy.footer.directoryLabel)}">
          ${T('p', 'sfoot__h', 'footer.directoryLabel')}
          <div class="sfoot__cols">
${cats.map((c) => `            <div class="sfoot__col">
              <p class="sfoot__col-t">${icon(c.icon, 'sfoot__glyph')}<span${dc('categories.' + c.id + '.shortName')}>${e((catCopy(c.id).shortName) || SHORTS[c.id] || c.name)}</span></p>
              <ul>${c.platforms.map((pl) => `<li><a class="sfoot__a" href="platform.html?id=${e(pl.id)}">${e(pl.name)}</a></li>`).join('')}</ul>
            </div>`).join('\n')}
          </div>
        </nav>
      </div>
      <div class="sfoot__base">
        ${T('p', 'sfoot__legal', 'footer.legal')}
        <nav class="sfoot__links" aria-label="Footer"><a href="about.html"${dc('nav.about')}>${e(copy.nav.about)}</a><a href="index.html#sectors"${dc('nav.sectors')}>${e(copy.nav.sectors)}</a><a href="foundation.html"${dc('nav.foundation')}>${e(copy.nav.foundation)}</a><a href="team.html"${dc('nav.team')}>${e(copy.nav.team)}</a><a href="founder.html"${dc('nav.founder')}>${e(copy.nav.founder)}</a><a href="contact.html"${dc('nav.contact')}>${e(copy.nav.contact)}</a></nav>
        ${T('p', 'sfoot__sign', 'footer.signoff')}
      </div>
      <p class="sfoot__mark" aria-hidden="true"><span${dc('footer.wordmark')}>${e(copy.footer.wordmark)}</span></p>
    </footer>
  </div>
</section>`;

/* ------------------------------------------------------------------ category blocks (About: the seven categories; Foundation: Sindyan Organization; Founder: four categories)
   one template everywhere: header (icon, number, name, brief) + the companies inside, each with its logo, domain and description */
const cc2 = (id) => (copy.platforms && copy.platforms[id]) || {};
function catBlock(c, i, total) {
  const kick = c.kickerKey && get(c.kickerKey) ? `<p class="pg-cat__kicker"${dc(c.kickerKey)}>${e(get(c.kickerKey))}</p>` : '';
  const nameAttr = c.nameKey ? dc(c.nameKey) : '';
  const briefAttr = c.briefKey ? dc(c.briefKey) : '';
  return `      <article class="pg-cat rv" id="cat-${c.id}" style="--d:${i % 2}">
        <header class="pg-cat__head">
          <span class="pg-cat__icon">${c.svg}</span>
          <span class="pg-cat__n">${pad(i + 1)}</span>
          <h3 class="pg-cat__name"${nameAttr}>${e(c.name)}</h3>${kick}
          <p class="pg-cat__brief"${briefAttr}>${e(c.brief || '')}</p>
        </header>
        <ul class="pg-sites">
${c.platforms.map((pl) => {
    const k = cc2(pl.id);
    const more = (k.capabilities && k.capabilities.length && k.overview) ? `<p class="pg-site__more"${dc('platforms.' + pl.id + '.overview')}>${e(k.overview)}</p>` : '';
    return `          <li><a class="pg-site" href="platform.html?id=${e(pl.id)}">${logoTile(pl)}<span class="pg-site__top"><b>${e(pl.name)}</b><i dir="ltr">${e(pl.domain)}</i></span><span class="pg-site__go"><span${dc('catsCommon.visitSite')}>${e(copy.catsCommon.visitSite)}</span>${ARROW('pg-site__arrow')}</span><span class="pg-site__body"><p${dc('platforms.' + pl.id + '.desc')}>${e(k.desc || pl.desc)}</p>${more}</span></a></li>`;
  }).join('\n')}
        </ul>
      </article>`;
}
function catsSection({ n, id, titleKey, introKey, items, siteLink }) {
  const link = siteLink ? `
        <a class="pg-link pg-link--sec rv" style="--d:2" href="platform.html?id=${e(siteLink.id)}"><span${dc(siteLink.key)}>${e(get(siteLink.key))}</span>${ARROW('pg-btn__arrow')}</a>` : '';
  return `  <section class="pg-sec" id="${id}">
    ${label(n)}
    <div class="pg-split pg-split--tight">
      ${T('h2', 'pg-h2 rv', titleKey)}
      <div class="pg-prose">${T('p', 'rv', introKey, ' style="--d:1"')}${link}</div>
    </div>
    <div class="pg-cats">
${items.map((c, i) => catBlock(c, i)).join('\n')}
    </div>
  </section>`;
}
// the group's seven categories (About)
const holdingItems = () => cats.filter((c) => c.id !== 'organization' && c.id !== 'founder').map((c) => ({
  id: c.id, name: c.name, svg: icon(c.icon, 'pg-glyph'), brief: catCopy(c.id).brief, briefKey: 'categories.' + c.id + '.brief', platforms: c.platforms
}));
// Sindyan Organization: one category per initiative, named after its website (Foundation)
const FOUNDATION_CATS = [['thankyoujordan', 'heart'], ['banijordan', 'users'], ['irbidcharter', 'trending-up'], ['ideas100', 'rocket']];
const foundationItems = () => FOUNDATION_CATS.map(([id, ic]) => ({
  id: 'org-' + id, name: copy.foundation.cats[id].name, nameKey: 'foundation.cats.' + id + '.name', svg: icon(ic, 'pg-glyph'),
  brief: copy.foundation.cats[id].brief, briefKey: 'foundation.cats.' + id + '.brief', platforms: [platformById[id]].filter(Boolean)
}));

/* ------------------------------------------------------------------ about */
function aboutMain() {
  const a = copy.about;
  TOTAL = 4;
  const principles = `  <section class="pg-sec">
    ${label(2)}
    ${T('h2', 'pg-h2 pg-h2--wide rv', 'about.principlesTitle')}
    <div class="pg-cards pg-cards--2">
${a.principles.map((p, i) => `      <article class="pg-card rv" style="--d:${i % 2}">
        <span class="pg-card__n">${pad(i + 1)}</span>
        ${T('h3', 'pg-card__t', `about.principles.${i}.title`)}
        ${T('p', 'pg-card__b', `about.principles.${i}.body`)}
      </article>`).join('\n')}
    </div>
  </section>`;
  const f = copy.about;
  // the mark, drawn in four steps from the traced paths (outer frame, bolt, sky opening)
  const markD = fs.readFileSync(path.join(ROOT, 'assets/brand/sindyan-mark.svg'), 'utf8').match(/ d="([^"]+)"/)[1];
  const [mOuter, mBolt, mSky] = markD.split('Z').filter(Boolean).map((x) => x + 'Z');
  const VB = 'viewBox="0 12 636 636"';
  const mtn = (fill) => `<mask id="mk-%ID%"><rect x="0" y="12" width="636" height="636" fill="#fff"/><path d="${mSky}" fill="#000"/></mask><g mask="url(#mk-%ID%)"><rect x="22" y="150" width="592" height="478" rx="26" fill="${fill}"/></g>`;
  const steps = [
    `<svg ${VB} aria-hidden="true">${mtn('#1E2D2F').replace(/%ID%/g, 's1')}</svg>`,
    `<svg ${VB} aria-hidden="true"><defs><linearGradient id="sg2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2E6FDB"/><stop offset="1" stop-color="#A9C8F2"/></linearGradient></defs><path d="${mSky}" fill="url(#sg2)"/>${mtn('#1E2D2F').replace(/%ID%/g, 's2')}</svg>`,
    `<svg ${VB} aria-hidden="true"><defs><linearGradient id="sg3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2E6FDB"/><stop offset="1" stop-color="#A9C8F2"/></linearGradient><linearGradient id="rv3" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#6AA7FF"/></linearGradient></defs><path d="${mSky}" fill="url(#sg3)"/>${mtn('#1E2D2F').replace(/%ID%/g, 's3')}<path d="M352 196 C 328 258 282 286 326 312 C 366 336 336 404 262 468" fill="none" stroke="#6AA7FF" stroke-opacity=".55" stroke-width="22" stroke-linecap="round"/><path d="${mBolt}" fill="url(#rv3)"/></svg>`,
    `<svg ${VB} aria-hidden="true"><defs><linearGradient id="sg4" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2E6FDB"/><stop offset="1" stop-color="#A9C8F2"/></linearGradient></defs><path d="${mSky}" fill="url(#sg4)"/><path fill="#1E2D2F" fill-rule="evenodd" d="${markD}"/><path d="${mBolt}" fill="#DCE8FF"/></svg>`];
  const logoStory = `    <div class="pg-logostory">
      ${T('h3', 'pg-logostory__t rv', 'about.logoTitle')}
      ${T('p', 'pg-logostory__lede rv', 'about.logoLede', ' style="--d:1"')}
      <ol class="pg-logostory__steps">
${steps.map((svg, i) => `        <li class="pg-lstep rv" style="--d:${i}"><span class="pg-lstep__art">${svg}</span><span class="pg-lstep__n">${pad(i + 1)}</span>${T('h4', 'pg-lstep__t', `about.logoSteps.${i}.title`)}${T('p', 'pg-lstep__b', `about.logoSteps.${i}.body`)}</li>`).join('\n')}
      </ol>
    </div>`;
  const story = `  <section class="pg-sec">
    ${label(1)}
    <div class="pg-split">
      ${T('h2', 'pg-h2 rv', 'about.storyTitle')}
      <div class="pg-prose">
        ${T('p', 'rv', 'about.story.0', ' style="--d:1"')}
      </div>
    </div>
${logoStory}
    <div class="pg-prose pg-prose--after">
${[1, 2].map((i) => `      ${T('p', 'rv', 'about.story.' + i, ` style="--d:${i}"`)}`).join('\n')}
    </div>
  </section>`;
  const catsSec = catsSection({ n: 3, id: 'categories', titleKey: 'about.categoriesTitle', introKey: 'about.categoriesIntro', items: holdingItems() });
  return [hero('about'), story, principles, catsSec, rows(4, 'about', 'howTitle', 'how'), closing('about')].join('\n\n');
}

/* ------------------------------------------------------------------ foundation (was csr) */
function foundationMain() {
  const c = copy.foundation;
  TOTAL = 4;
  const pillars = `  <section class="pg-sec">
    ${label(2)}
    ${T('h2', 'pg-h2 pg-h2--wide rv', 'foundation.pillarsTitle')}
    <div class="pg-cards pg-cards--pillars">
${c.pillars.map((p, i) => {
    const plats = (p.platforms || []).map((id) => platformById[id]).filter(Boolean);
    const missing = (p.platforms || []).filter((id) => !platformById[id]);
    if (missing.length) console.warn('foundation pillar "' + p.title + '": unknown platform id(s) ' + missing.join(', '));
    return `      <article class="pg-card pg-card--pillar rv" style="--d:${i % 3}">
        <span class="pg-card__n">${pad(i + 1)}</span>
        ${T('h3', 'pg-card__t', `foundation.pillars.${i}.title`)}
        ${T('p', 'pg-card__b', `foundation.pillars.${i}.body`)}
        <div class="pg-card__foot">
          <p class="pg-card__lab">Companies</p>
          <ul class="pg-chips">
${plats.map((pl) => `            <li><a class="pg-chip" href="platform.html?id=${e(pl.id)}"><span>${e(pl.name)}</span>${ARROW('pg-chip__arrow')}</a></li>`).join('\n')}
          </ul>
        </div>
      </article>`;
  }).join('\n')}
    </div>
  </section>`;
  const orgSec = catsSection({ n: 3, id: 'organization', titleKey: 'foundation.orgTitle', introKey: 'foundation.orgIntro', items: foundationItems(), siteLink: { id: 'sindyan-organization', key: 'foundation.orgSite' } });
  return [hero('foundation'), split(1, 'foundation', 'commitmentTitle', 'commitment'), pillars, orgSec, rows(4, 'foundation', 'approachTitle', 'approach'), closing('foundation')].join('\n\n');
}

/* ------------------------------------------------------------------ team */
function teamMain() {
  TOTAL = 3;
  const founder = person('abusheikha');
  const leaders = ['daoud', 'ahmadabusheikha', 'awad', 'ghazal', 'kamel', 'amoura', 'yahya'];
  const advisers = ['obeini', 'khalifat', 'bataineh', 'zoubi', 'muqabla', 'miqdadi', 'qaraan', 'rashid', 'qudah', 'qawasmeh'];
  return [hero('team'),
`  <section class="pg-sec pg-founder pg-founder--team" id="founder">
    ${label(1)}
    <div class="pg-founder__grid">
      <figure class="pg-founder__pic rv"><img src="assets/team/founder-team.webp" width="900" height="1200" alt="${e(founder[2])}" loading="lazy" decoding="async"></figure>
      <div class="pg-founder__txt">
        ${T('p', 'pg-eyebrow rv', 'team.founderTitle')}
        <h2 class="pg-founder__name rv" style="--d:1"${dc('team.people.abusheikha.name')}>${e(founder[2])}</h2>
        ${T('p', 'pg-founder__role rv', 'team.founderRole', ' style="--d:1"')}
        ${T('p', 'pg-founder__bio rv', 'team.founderBioShort', ' style="--d:2"')}
        <div class="pg-founder__cta rv">
          <a class="pg-btn" href="founder.html">${T('span', '', 'team.founderMore')}${ARROW('pg-btn__arrow')}</a>
          <a class="pg-btn pg-btn--ghost" href="${LINKEDIN.abusheikha}" target="_blank" rel="noopener noreferrer">${LI_ICON}${T('span', '', 'team.linkedin')}</a>
          <a class="pg-btn pg-btn--ghost" href="platform.html?id=the-founder">${T('span', '', 'founder.site')}${ARROW('pg-btn__arrow')}</a>
        </div>
      </div>
    </div>
  </section>`,
`  <section class="pg-sec" id="leaders">
    ${label(2)}
    <div class="pg-split pg-split--tight">
      ${T('h2', 'pg-h2 rv', 'team.leadersTitle')}
      <div class="pg-prose">${T('p', 'rv', 'team.leadersIntro', ' style="--d:1"')}</div>
    </div>
    <ul class="pg-people">
${leaders.map(personCard).join('\n')}
    </ul>
  </section>`,
`  <section class="pg-sec" id="advisers">
    ${label(3)}
    <div class="pg-split pg-split--tight">
      ${T('h2', 'pg-h2 rv', 'team.advisersTitle')}
      <div class="pg-prose">${T('p', 'rv', 'team.advisersIntro', ' style="--d:1"')}</div>
    </div>
    <ul class="pg-people">
${advisers.map(personCard).join('\n')}
    </ul>
    ${T('p', 'pg-note rv', 'team.source')}
  </section>`,
  closing('team')].join('\n\n');
}

/* ------------------------------------------------------------------ founder page */
const SI = (d) => `<svg class="pg-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${d}</svg>`;
const ICO = {
  engineer: SI('<path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 13 9 5 9-5"/>'),
  strategist: SI('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.4"/>'),
  builder: SI('<path d="M4 21V9l8-6 8 6v12"/><path d="M9 21v-6h6v6"/>'),
  citizen: SI('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17.5" cy="9" r="2.5"/><path d="M17 14c2.8.2 4.5 2 4.5 5"/>'),
  run: SI('<circle cx="15" cy="4.5" r="2"/><path d="m9 21 2.5-6 3 2.2 1.5-5.2-4-2.2-3.2 3.2-3 .8M16 11.5l3.5 1"/>'),
  read: SI('<path d="M3 5c3-1.5 6-1.5 9 0v14c-3-1.5-6-1.5-9 0V5Z"/><path d="M21 5c-3-1.5-6-1.5-9 0v14c3-1.5 6-1.5 9 0V5Z"/>'),
  ball: SI('<circle cx="12" cy="12" r="9"/><path d="m12 8 3.5 2.5-1.3 4H9.8l-1.3-4L12 8ZM12 3v5M20 9l-4.5 1.5M17 20l-2.8-5.5M7 20l2.8-5.5M4 9l4.5 1.5"/>'),
  heart: SI('<path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3 .5-4.5 2-1.5-1.5-2.7-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7 7-7Z"/>'),
  flag: SI('<path d="M5 21V4M5 4h11l-2 4 2 4H5"/>'),
  scroll: SI('<path d="M8 3h10a2 2 0 0 1 2 2v12a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-1h10v1a1 1 0 0 0 2 0V5"/><path d="M8 3a2 2 0 0 0-2 2v11"/>'),
  gauge: SI('<path d="M4.5 18A9 9 0 1 1 19.5 18"/><path d="m12 13 4-5"/>'),
  book: SI('<path d="M5 3h12a2 2 0 0 1 2 2v16H7a2 2 0 0 1-2-2V3Z"/><path d="M5 17h14"/>'),
  grow: SI('<path d="M12 21V11"/><path d="M12 11c0-4 3-6 7-6 0 4-3 6-7 6Z"/><path d="M12 14c0-3-2.5-5-6-5 0 3 2.5 5 6 5Z"/>'),
};
// 3D icons (Microsoft Fluent Emoji, MIT; assets/icons3d)
const I3 = (k) => `<img class="i3d" src="assets/icons3d/${k}.webp" width="128" height="128" alt="" loading="lazy" decoding="async">`;
const FOUNDER_CATS = [['books', I3('books'), ['tomorrowandforever', 'thankyoulinda']], ['plan', I3('compass'), ['mapforgood']], ['training', I3('cap'), ['mateenameen']], ['channel', I3('mic'), ['the-founder']]];
const founderItems = () => FOUNDER_CATS.map(([id, svg, ids]) => ({
  id: 'founder-' + id, name: copy.founder.cats[id].name, nameKey: 'founder.cats.' + id + '.name', kickerKey: copy.founder.cats[id].kicker ? 'founder.cats.' + id + '.kicker' : '',
  svg: svg, brief: copy.founder.cats[id].brief, briefKey: 'founder.cats.' + id + '.brief', platforms: ids.map((x) => platformById[x]).filter(Boolean)
}));
function founderMain() {
  const f = copy.founder;
  TOTAL = 9;
  const rolesIco = ['seedling', 'heart', 'flag', 'scroll', 'openbook', 'chart'].map(I3);
  const persIco = ['gear', 'target', 'building', 'people'].map(I3);
  const hobIco = ['run', 'books', 'ball', 'handshake'].map(I3);
  const iniLinks = ['platform.html?id=arabnoor', 'platform.html?id=irbidcharter', 'platform.html?id=sindyan-organization'];
  const iniIco = ['bulb', 'scroll', 'seedling'].map(I3);
  const gal = ['picture-4', 'picture-7', 'picture-5', 'picture-2', 'picture-6'];
  const dim = { 'picture-4': [1600, 1066], 'picture-7': [1600, 1066], 'picture-5': [1600, 858], 'picture-2': [868, 564], 'picture-6': [1600, 1158] };
  return [hero('founder'),
`  <section class="pg-sec pg-founder pg-founder--page" id="story">
    ${label(1)}
    <div class="pg-founder__grid">
      <figure class="pg-founder__pic rv"><img src="assets/team/founder-team.webp" width="900" height="1200" alt="${e(f.title)}" loading="eager" decoding="async"></figure>
      <div class="pg-founder__txt">
        ${T('p', 'pg-founder__role rv', 'founder.role')}
        ${T('h2', 'pg-founder__intro rv', 'founder.introTitle', ' style="--d:1"')}
        ${T('blockquote', 'pg-founder__quote rv', 'founder.quote', ' style="--d:2"')}
${f.bio.map((p, i) => `        ${T('p', 'pg-founder__bio rv', 'founder.bio.' + i, ` style="--d:${i + 2}"`)}`).join('\n')}
        <div class="pg-founder__cta rv">
          <a class="pg-btn pg-btn--ghost" href="${LINKEDIN.abusheikha}" target="_blank" rel="noopener noreferrer">${LI_ICON}${T('span', '', 'founder.linkedin')}</a>
          <a class="pg-btn pg-btn--ghost" href="platform.html?id=the-founder">${T('span', '', 'founder.site')}${ARROW('pg-btn__arrow')}</a>
        </div>
      </div>
    </div>
  </section>`,
catsSection({ n: 2, id: 'categories', titleKey: 'founder.catsTitle', introKey: 'founder.catsIntro', items: founderItems(), siteLink: { id: 'the-founder', key: 'founder.site' } }),
`  <section class="pg-sec" id="lenses">
    ${label(3)}
    <div class="pg-split pg-split--tight">
      ${T('h2', 'pg-h2 rv', 'founder.perspectivesTitle')}
      <div class="pg-prose">${T('p', 'rv', 'founder.perspectivesIntro', ' style="--d:1"')}</div>
    </div>
    <div class="pg-lens rv" data-tabs>
      <div class="pg-lens__tabs" role="tablist" aria-label="${e(f.perspectivesTitle)}">
${f.perspectives.map((x, i) => `        <button class="pg-lens__tab${i ? '' : ' is-on'}" role="tab" id="lens-t${i}" aria-selected="${i ? 'false' : 'true'}" aria-controls="lens-p${i}" tabindex="${i ? '-1' : '0'}"><span${dc('founder.perspectives.' + i + '.t')}>${e(x.t)}</span></button>`).join('\n')}
      </div>
${f.perspectives.map((x, i) => `      <div class="pg-lens__panel${i ? '' : ' is-on'}" role="tabpanel" id="lens-p${i}" aria-labelledby="lens-t${i}"${i ? ' hidden' : ''}><span class="pg-lens__big" aria-hidden="true">${persIco[i]}</span>${T('h3', 'pg-lens__t', 'founder.perspectives.' + i + '.t')}${T('p', 'pg-lens__b', 'founder.perspectives.' + i + '.b')}</div>`).join('\n')}
    </div>
  </section>`,
`  <section class="pg-sec">
    ${label(4)}
    ${T('h2', 'pg-h2 pg-h2--wide rv', 'founder.rolesTitle')}
    <ul class="pg-roles">
${f.roles.map((x, i) => `      <li class="pg-role rv" style="--d:${i % 3}"><span class="pg-role__ico">${rolesIco[i]}</span>${T('h3', 'pg-role__t', 'founder.roles.' + i + '.t')}${T('p', 'pg-role__b', 'founder.roles.' + i + '.b')}</li>`).join('\n')}
    </ul>
  </section>`,
`  <section class="pg-sec">
    ${label(5)}
    <div class="pg-split pg-split--tight">
      ${T('h2', 'pg-h2 rv', 'founder.journeyTitle')}
      <div class="pg-prose">${T('p', 'rv', 'founder.journeyIntro', ' style="--d:1"')}</div>
    </div>
    <ol class="pg-timeline" data-timeline>
${f.journey.map((x, i) => `      <li class="pg-tl rv" style="--d:${i % 2}"><b class="pg-tl__y">${e(x.y)}</b>${T('h3', 'pg-tl__t', 'founder.journey.' + i + '.t')}${T('p', 'pg-tl__b', 'founder.journey.' + i + '.b')}</li>`).join('\n')}
    </ol>
  </section>`,
`  <section class="pg-sec" id="doors">
    ${label(6)}
    <div class="pg-split pg-split--tight">
      ${T('h2', 'pg-h2 rv', 'founder.initiativesTitle')}
      <div class="pg-prose">${T('p', 'rv', 'founder.initiativesIntro', ' style="--d:1"')}</div>
    </div>
    <ul class="pg-doors">
${f.initiatives.map((x, i) => `      <li class="rv" style="--d:${i}"><a class="pg-door" href="${iniLinks[i]}"><span class="pg-door__n">${pad(i + 1)}</span><span class="pg-door__ico">${iniIco[i]}</span>${T('h3', 'pg-door__t', 'founder.initiatives.' + i + '.t')}${T('p', 'pg-door__k', 'founder.initiatives.' + i + '.k')}${T('p', 'pg-door__b', 'founder.initiatives.' + i + '.b')}<span class="pg-door__cta"><span${dc('founder.initiativeCta')}>${e(f.initiativeCta)}</span>${ARROW('pg-btn__arrow')}</span></a></li>`).join('\n')}
    </ul>
  </section>`,
`  <section class="pg-sec" id="gallery">
    ${label(7)}
    <div class="pg-split pg-split--tight">
      ${T('h2', 'pg-h2 rv', 'founder.galleryTitle')}
      <div class="pg-prose">${T('p', 'rv', 'founder.galleryIntro', ' style="--d:1"')}</div>
    </div>
    <div class="pg-gallery" data-gallery>
${gal.map((g, i) => `      <button class="pg-gal pg-gal--${i + 1} rv" style="--d:${i % 3}" type="button" data-full="assets/founder/${g}.webp" data-cap="founder.galleryCaps.${i}"><img src="assets/founder/${g}.webp" width="${dim[g][0]}" height="${dim[g][1]}" alt="" loading="lazy" decoding="async"><span class="pg-gal__cap"${dc('founder.galleryCaps.' + i)}>${e(f.galleryCaps[i])}</span></button>`).join('\n')}
    </div>
    <div class="pg-lightbox" data-lightbox hidden role="dialog" aria-modal="true" aria-label="${e(f.galleryTitle)}">
      <button class="pg-lightbox__x" type="button" data-lb-close aria-label="${e(f.galleryClose)}"${dc('founder.galleryClose')}>×</button>
      <button class="pg-lightbox__nav pg-lightbox__nav--prev" type="button" data-lb-prev aria-label="${e(f.galleryPrev)}"${dc('founder.galleryPrev')}>‹</button>
      <figure class="pg-lightbox__fig"><img alt=""><figcaption></figcaption></figure>
      <button class="pg-lightbox__nav pg-lightbox__nav--next" type="button" data-lb-next aria-label="${e(f.galleryNext)}"${dc('founder.galleryNext')}>›</button>
    </div>
  </section>`,
`  <section class="pg-sec" id="beyond">
    ${label(8)}
    <div class="pg-split pg-split--tight">
      ${T('h2', 'pg-h2 rv', 'founder.beyondTitle')}
      <div class="pg-prose">${T('p', 'rv', 'founder.beyondBody', ' style="--d:1"')}</div>
    </div>
    <div class="pg-beyond2">
      <div class="pg-beyond2__photos rv">
        <figure class="pg-ph pg-ph--a"><img src="assets/founder/offduty-lake.webp" width="1050" height="1400" alt="" loading="lazy" decoding="async"></figure>
        <figure class="pg-ph pg-ph--b"><img src="assets/founder/offduty-pier.webp" width="852" height="1280" alt="" loading="lazy" decoding="async"></figure>
        ${T('p', 'pg-beyond2__cap', 'founder.beyondCaption')}
      </div>
      <div class="pg-hobby rv" data-tabs>
        ${T('p', 'pg-hobby__intro', 'founder.beyondIntro')}
        <div class="pg-hobby__chips" role="tablist" aria-label="${e(f.beyondTitle)}">
${f.hobbies.map((x, i) => `          <button class="pg-chipbtn${i ? '' : ' is-on'}" role="tab" id="hob-t${i}" aria-selected="${i ? 'false' : 'true'}" aria-controls="hob-p${i}" tabindex="${i ? '-1' : '0'}"><span${dc('founder.hobbies.' + i + '.t')}>${e(x.t)}</span></button>`).join('\n')}
        </div>
${f.hobbies.map((x, i) => `        <div class="pg-hobby__panel${i ? '' : ' is-on'}" role="tabpanel" id="hob-p${i}" aria-labelledby="hob-t${i}"${i ? ' hidden' : ''}><span class="pg-hobby__big" aria-hidden="true">${hobIco[i]}</span>${T('h3', 'pg-hobby__t', 'founder.hobbies.' + i + '.t')}${T('p', 'pg-hobby__b', 'founder.hobbies.' + i + '.b')}</div>`).join('\n')}
      </div>
    </div>
  </section>`,
`  <section class="pg-sec">
    ${label(9)}
    <div class="pg-twocol">
      <div>
        ${T('h2', 'pg-h2 rv', 'founder.credTitle')}
        <ul class="pg-creds">
${f.creds.map((x, i) => `          <li class="rv" style="--d:${i % 3}">${T('b', '', 'founder.creds.' + i + '.t')}${T('span', '', 'founder.creds.' + i + '.b')}</li>`).join('\n')}
        </ul>
        ${T('h2', 'pg-h2 pg-h2--sub rv', 'founder.valuesTitle')}
        <ul class="pg-values">
${f.values.map((x, i) => `          <li class="rv" style="--d:${i % 3}">${T('b', '', 'founder.values.' + i + '.t')}${T('span', '', 'founder.values.' + i + '.b')}</li>`).join('\n')}
        </ul>
      </div>
      <div>
        ${T('h2', 'pg-h2 rv', 'founder.voiceTitle')}
        ${T('p', 'pg-founder__bio rv', 'founder.voiceIntro')}
        <ul class="pg-creds">
${f.voice.map((x, i) => `          <li class="rv" style="--d:${i % 3}">${T('b', '', 'founder.voice.' + i + '.t')}${T('span', '', 'founder.voice.' + i + '.b')}</li>`).join('\n')}
        </ul>
        <div class="pg-book rv">
          <img src="assets/team/book-tomorrow-and-forever.webp" width="640" height="360" alt="" loading="lazy" decoding="async">
          ${T('p', 'pg-eyebrow', 'founder.bookTitle')}
          ${T('h3', 'pg-book__t', 'founder.bookName')}
          ${T('p', 'pg-book__s', 'founder.bookSub')}
          ${T('p', 'pg-book__b', 'founder.bookBody')}
          <a class="pg-btn pg-btn--ghost" href="platform.html?id=tomorrowandforever">${T('span', '', 'founder.bookCta')}${ARROW('pg-btn__arrow')}</a>
        </div>
      </div>
    </div>
  </section>`,
  closing('founder')].join('\n\n');
}

/* ------------------------------------------------------------------ contact: pick a company, then send an inquiry */
function contactMain() {
  const c = copy.contact;
  TOTAL = 2;
  const list = []; cats.forEach((cat) => cat.platforms.forEach((p) => list.push({ p, cat })));
  const catName = (cat) => (catCopy(cat.id).shortName) || SHORTS[cat.id] || cat.name;
  const field = (id, key, input, hint) => `<div class="ct-f" data-f="${id}"><label for="ct-${id}"${dc('contact.' + key)}>${e(c[key])}</label>${input}${hint ? T('small', 'ct-hint', 'contact.' + hint) : ''}</div>`;
  return [hero('contact'),
// the sheet: gives the last section a solid page background and a rounded lower edge, so the footer reveals from under it
`  <div class="ct-sheet sfoot-sheet">
  <section class="pg-sec" id="companies">
    ${label(1)}
    <div class="pg-split pg-split--tight">
      ${T('h2', 'pg-h2 rv', 'contact.pickTitle')}
      <div class="pg-prose">${T('p', 'rv', 'contact.pickIntro', ' style="--d:1"')}</div>
    </div>
    <div class="ct-filter" role="group">
      <button type="button" class="ct-fbtn is-on" data-cat="" aria-pressed="true"${dc('contact.all')}>${e(c.all)}</button>
${cats.map((cat) => `      <button type="button" class="ct-fbtn" data-cat="${cat.id}" aria-pressed="false"${dc('categories.' + cat.id + '.shortName')}>${e(catName(cat))}</button>`).join('\n')}
    </div>
    <ul class="ct-grid">
${list.map(({ p, cat }) => { const k = cc2(p.id); return `      <li class="ct-card" data-cat="${cat.id}">
        <div class="ct-card__top">${logoTile(p)}<div><h3>${e(p.name)}</h3><i dir="ltr">${e(p.domain)}</i></div></div>
        <p${dc('platforms.' + p.id + '.desc')}>${e(k.desc || p.desc)}</p>
        <button type="button" class="ct-go" data-pick="${e(p.id)}" aria-label="${e(c.cardCta)}: ${e(p.name)}"><span${dc('contact.cardCta')}>${e(c.cardCta)}</span>${ARROW('pg-btn__arrow')}</button>
      </li>`; }).join('\n')}
    </ul>
  </section>`,
`  <section class="pg-sec" id="enquiry">
    ${label(2)}
    <div class="pg-split pg-split--tight">
      ${T('h2', 'pg-h2 rv', 'contact.formTitle')}
      <div class="pg-prose">${T('p', 'rv', 'contact.formIntro', ' style="--d:1"')}</div>
    </div>
    <form class="ct-form" id="ct-form" novalidate>
      ${field('name', 'name', '<input id="ct-name" name="name" type="text" autocomplete="name" maxlength="120" required>')}
      ${field('phone', 'phone', '<input id="ct-phone" name="phone" type="tel" autocomplete="tel" inputmode="tel" maxlength="40" dir="ltr" required>')}
      ${field('email', 'email', '<input id="ct-email" name="email" type="email" autocomplete="email" maxlength="160" dir="ltr" required>', 'emailHint')}
      ${field('company', 'company', '<input id="ct-company" name="company" type="text" autocomplete="organization" maxlength="160">')}
      ${field('need', 'need', `<select id="ct-need" name="need" required><option value=""${dc('contact.needPick')}>${e(c.needPick)}</option>${c.needs.map((n, i) => `<option value="${e(n)}"${dc('contact.needs.' + i)}>${e(n)}</option>`).join('')}</select>`)}
      ${field('where', 'where', '<input id="ct-where" name="where" type="text" maxlength="120">', 'whereHint')}
      <div class="ct-f ct-f--wide" data-f="products">
        <label for="ct-add"${dc('contact.products')}>${e(c.products)}</label>
        <ul class="ct-chips" id="ct-chips" aria-live="polite"></ul>
        ${T('p', 'ct-none', 'contact.productsNone', ' id="ct-none"')}
        <select id="ct-add"><option value=""${dc('contact.productsAdd')}>${e(c.productsAdd)}</option>${cats.map((cat) => `<optgroup label="${e(catName(cat))}">${cat.platforms.map((p) => `<option value="${e(p.id)}">${e(p.name)}</option>`).join('')}</optgroup>`).join('')}</select>
      </div>
      <div class="ct-f ct-f--wide" data-f="message"><label for="ct-message"${dc('contact.message')}>${e(c.message)}</label><textarea id="ct-message" name="message" rows="5" maxlength="3000"></textarea>${T('small', 'ct-hint', 'contact.messageHint')}</div>
      <div class="ct-hp" aria-hidden="true"><label>Website<input type="text" name="website" tabindex="-1" autocomplete="off"></label></div>
      <label class="ct-consent ct-f--wide" data-f="consent"><input type="checkbox" name="consent" required>${T('span', '', 'contact.consent')}</label>
      <div class="ct-actions ct-f--wide">
        <button type="submit" class="pg-btn ct-send">${T('span', '', 'contact.send')}${ARROW('pg-btn__arrow')}</button>
        <p class="ct-status" id="ct-status" role="status" aria-live="polite"></p>
      </div>
      <p hidden>${T('span', '', 'contact.sending', ' id="ct-t-sending"')}${T('span', '', 'contact.errFields', ' id="ct-t-fields"')}${T('span', '', 'contact.errSend', ' id="ct-t-send"')}${T('span', '', 'contact.remove', ' id="ct-t-remove"')}${T('span', '', 'contact.cardAdded', ' id="ct-t-added"')}${T('span', '', 'contact.cardCta', ' id="ct-t-cta"')}</p>
    </form>
    <div class="ct-done" id="ct-done" hidden tabindex="-1">
      ${T('h3', '', 'contact.okTitle')}
      ${T('p', '', 'contact.okBody')}
      <button type="button" class="pg-btn pg-btn--ghost" id="ct-again">${T('span', '', 'contact.again')}</button>
    </div>
  </section>
  </div>`].join('\n\n');
}

/* ------------------------------------------------------------------ document */
const SCRIPT = `<script>
(function () {
  var html = document.documentElement;
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* theme: same storage key as the landing page; nav.js calls window.toggleTheme() */
  window.toggleTheme = function () {
    var dark = !html.classList.contains('dark');
    html.classList.toggle('dark', dark);
    html.classList.toggle('light', !dark);
    try { localStorage.setItem('sindyan-theme', dark ? 'dark' : 'light'); } catch (e) {}
    window.dispatchEvent(new CustomEvent('sindyan:theme', { detail: { dark: dark } }));
  };

  /* smooth scroll (Lenis), off for reduced motion */
  if (!reduced && typeof Lenis !== 'undefined') {
    var lenis = new Lenis({ lerp: 0.058, wheelMultiplier: 0.82, smoothWheel: true, syncTouch: false });
    window.lenis = lenis;
    (function raf(t) { lenis.raf(t); requestAnimationFrame(raf); })(performance.now());
  }

  /* quiet fade-up reveals */
  var els = document.querySelectorAll('.rv');
  if (!('IntersectionObserver' in window) || reduced) {
    els.forEach(function (el) { el.classList.add('is-in'); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    els.forEach(function (el) { io.observe(el); });
  }
})();
</script>`;

// shared head/tail assets; each is linked only when the file exists
const has = (f) => fs.existsSync(path.join(ROOT, f));
const headExtra = () => (has('assets/js/i18n.js') ? '<script src="assets/js/i18n.js"></script>' : '');
const tailCss = () => ['assets/css/footer.css', 'assets/css/theme.css', 'assets/css/rtl.css', 'assets/css/navbar.css', 'assets/css/round12.css', 'assets/css/round14.css', 'assets/css/round18.css', 'assets/css/round24.css', 'assets/css/round25.css', 'assets/css/motion.css'].filter(has).map((f) => `<link rel="stylesheet" href="${f}">`).join('\n');

function page({ key, current, main, script }) {
  const c = copy[key];
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<script>
  try { var t = localStorage.getItem('sindyan-theme'); if (!t && matchMedia('(prefers-color-scheme: dark)').matches) t = 'dark'; document.documentElement.classList.add(t === 'dark' ? 'dark' : 'light'); } catch(e){}
  document.documentElement.classList.add('js');
</script>
<title>${e(strip(c.metaTitle))}</title>
<meta name="description" content="${e(strip(c.lede))}">
${headExtra()}
<link rel="icon" type="image/svg+xml" href="assets/brand/favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400..800&family=Instrument+Serif:ital@0;1&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/css/nav.css">
<link rel="stylesheet" href="assets/css/pages.css">
${tailCss()}${key === 'contact' ? '\n<link rel="stylesheet" href="assets/css/contact.css">' : ''}
</head>
<body class="pg pg--${key}">
<!-- generated by _lab/build-pages.js from assets/content/copy.json + data.json; edit the copy there and re-run -->
${navbar('page', current)}
<main id="main">
${main}
</main>

${footer()}

<script src="lenis.min.js"></script>
<script src="assets/js/nav.js"></script>
<script src="assets/js/footer.js"></script>
${has('assets/js/motion.js') ? '<script src="assets/js/motion.js"></script>' : ''}
${script ? `<script src="${script}"></script>` : ''}
${SCRIPT}
</body>
</html>
`;
}

/* ------------------------------------------------------------------ platform page
   platform.html?id=<platformId>: details on the left (~20%), the live site in an iframe on the right (~80%).
   No footer. Rendered by assets/js/platform.js from the JSON below.                                      */
// checked with curl (round 9): X-Frame-Options / CSP frame-ancestors, or no response
// round 10, all 28 + 2 group sites re-checked 2026-11-24. blocked = X-Frame-Options / CSP frame-ancestors; offline = no DNS, parked, or no response.
const FRAME = {
  dazzledin: 'blocked', naspire: 'blocked', raknty: 'blocked', irbidcharter: 'blocked', brudertc: 'blocked', addmission: 'blocked', thankyoulinda: 'blocked',
  kingdomexpo: 'offline', rawaahotel: 'offline', passcode: 'offline', mapforgood: 'offline', mateenameen: 'offline', youneer: 'offline'
};
function platformPage() {
  const list = [];
  cats.forEach((c) => c.platforms.forEach((p) => list.push({
    id: p.id, name: p.name, url: p.url, domain: p.domain, cat: c.id, catName: c.name, icon: c.icon,
    copy: (copy.platforms && copy.platforms[p.id]) || {},
    frame: FRAME[p.id] || 'ok'
  })));
  cats.forEach((c) => { if (c.site) list.push({
    id: c.site.id, name: c.site.name, url: c.site.url, domain: c.site.domain, cat: c.id, catName: c.name, icon: c.icon, hub: true,
    copy: (copy.platforms && copy.platforms[c.site.id]) || {}, frame: FRAME[c.site.id] || 'ok'
  }); });
  const json = JSON.stringify({ list, ui: copy.platformPage }).replace(/</g, '\\u003c');
  const BACK = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M12 8H4M7.5 4.5 4 8l3.5 3.5"/></svg>';
  const EXT = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M5 11 11 5M6 5h5v5"/></svg>';
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<script>
  try { var t = localStorage.getItem('sindyan-theme'); if (!t && matchMedia('(prefers-color-scheme: dark)').matches) t = 'dark'; document.documentElement.classList.add(t === 'dark' ? 'dark' : 'light'); } catch(e){}
  document.documentElement.classList.add('js');
</script>
<title>Company · Sindyan Holding</title>
<meta name="description" content="${e(strip(copy.footer.blurb))}">
${headExtra()}
<link rel="icon" type="image/svg+xml" href="assets/brand/favicon.svg">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:opsz,wght@14..32,400..800&family=Instrument+Serif:ital@0;1&display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/css/nav.css">
<link rel="stylesheet" href="assets/css/pages.css">
<link rel="stylesheet" href="assets/css/platform.css">
${['assets/css/theme.css', 'assets/css/rtl.css', 'assets/css/navbar.css', 'assets/css/round12.css', 'assets/css/round14.css', 'assets/css/round18.css', 'assets/css/round24.css', 'assets/css/round25.css', 'assets/css/motion.css'].filter(has).map((f) => `<link rel="stylesheet" href="${f}">`).join('\n')}
</head>
<body class="pg plat-page">
<!-- generated by _lab/build-pages.js -->
${navbar('page', '')}
<main class="plat" id="main">
  <aside class="plat__side" aria-labelledby="plat-name">
    <a class="plat__back" id="plat-back" href="index.html#sectors">${BACK}<span${dc('platformPage.back')}>${e(copy.platformPage.back)}</span></a>
    <div class="plat__id">
      <span class="plat__mono" id="plat-mono" aria-hidden="true"></span>
      <p class="plat__sector"><span class="plat__sector-l"${dc('platformPage.sectorLabel')}>${e(copy.platformPage.sectorLabel)}</span><a class="plat__sector-a" id="plat-sector" href="index.html#sectors"></a></p>
    </div>
    <h1 class="plat__name" id="plat-name"></h1>
    <p class="plat__desc" id="plat-desc"></p>
    <p class="plat__overview" id="plat-overview"></p>
    <h2 class="plat__label"${dc('platformPage.capabilitiesLabel')}>${e(copy.platformPage.capabilitiesLabel)}</h2>
    <ul class="plat__caps" id="plat-caps"></ul>
    <div class="plat__foot">
    <nav class="plat__pager" aria-label="Platforms">
      <a class="plat__pg" id="plat-prev" href="#">${BACK}<span${dc('platformPage.prev')}>${e(copy.platformPage.prev)}</span></a>
      <span class="plat__count" id="plat-count"></span>
      <a class="plat__pg plat__pg--next" id="plat-next" href="#"><span${dc('platformPage.next')}>${e(copy.platformPage.next)}</span>${BACK}</a>
    </nav>
    <a class="plat__visit" id="plat-visit" href="#" target="_blank" rel="noopener noreferrer"><span${dc('platformPage.visit')}>${e(copy.platformPage.visit)}</span>${EXT}</a>
    </div>
  </aside>
  <section class="plat__stage" aria-label="${e(copy.platformPage.liveLabel)}">
    <div class="plat__frame">
      <div class="plat__bar">
        <button class="plat__reload" id="plat-reload" type="button" aria-label="${e(copy.platformPage.reload)}" title="${e(copy.platformPage.reload)}"><svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M13.2 8A5.2 5.2 0 1 1 11.7 4.3"/><path d="M13.3 2.4v3h-3"/></svg></button>
        <span class="plat__url" id="plat-url" dir="ltr"></span>
        <span class="plat__live"><i aria-hidden="true"></i><span${dc('platformPage.liveLabel')}>${e(copy.platformPage.liveLabel)}</span></span>
        <a class="plat__ext" id="plat-ext" href="#" target="_blank" rel="noopener noreferrer" aria-label="${e(copy.platformPage.visit)}">${EXT}</a>
      </div>
      <div class="plat__view">
        <div class="plat__loading" id="plat-loading" aria-hidden="true"><span class="plat__mono plat__mono--lg" id="plat-mono-lg"></span><span class="plat__spin"></span></div>
        <div class="plat__fallback" id="plat-fallback" hidden>
          <span class="plat__mono plat__mono--lg" id="plat-mono-fb" aria-hidden="true"></span>
          <p class="plat__fb-t" id="plat-fb-t"></p>
          <p class="plat__fb-b" id="plat-fb-b"></p>
          <a class="plat__visit" id="plat-fb-a" href="#" target="_blank" rel="noopener noreferrer"><span${dc('platformPage.visit')}>${e(copy.platformPage.visit)}</span>${EXT}</a>
        </div>
        <iframe class="plat__iframe" id="plat-frame" title="" loading="eager" referrerpolicy="strict-origin-when-cross-origin"
          allow="fullscreen; clipboard-write"></iframe>
      </div>
    </div>
    <p class="plat__note"${dc('platformPage.embedNote')}>${e(copy.platformPage.embedNote)}</p>
  </section>
</main>
<script>window.SINDYAN_PLATFORMS = ${json};</script>
<script src="assets/js/nav.js"></script>
<script src="assets/js/platform.js"></script>
${has('assets/js/motion.js') ? '<script src="assets/js/motion.js"></script>' : ''}
${SCRIPT.replace(/\/\* smooth scroll[\s\S]*?\n  }\n/, '')}
</body>
</html>
`;
}

fs.writeFileSync(path.join(ROOT, 'about.html'), page({ key: 'about', current: 'about', main: aboutMain() }));
fs.writeFileSync(path.join(ROOT, 'foundation.html'), page({ key: 'foundation', current: 'foundation', main: foundationMain() }));
fs.writeFileSync(path.join(ROOT, 'contact.html'), page({ key: 'contact', current: 'contact', main: contactMain(), script: 'assets/js/contact.js' }));
// the old address keeps working
fs.writeFileSync(path.join(ROOT, 'csr.html'), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Foundation · Sindyan Holding</title>
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="refresh" content="0; url=foundation.html">
<link rel="canonical" href="foundation.html">
<script>location.replace('foundation.html' + location.search + location.hash);</script>
</head><body><p><a href="foundation.html">Foundation</a></p></body></html>
`);
fs.writeFileSync(path.join(ROOT, 'team.html'), page({ key: 'team', current: 'team', main: teamMain() }));
fs.writeFileSync(path.join(ROOT, 'founder.html'), page({ key: 'founder', current: 'founder', main: founderMain(), script: 'assets/js/founder.js' }));
fs.writeFileSync(path.join(ROOT, 'assets/partials/nav.html'), navbar('landing'));
fs.writeFileSync(path.join(ROOT, 'assets/partials/footer.html'), footer());
fs.writeFileSync(path.join(ROOT, 'platform.html'), platformPage());
// the serverless frame check may only look at the sites listed here (no open proxy)
fs.mkdirSync(path.join(ROOT, 'api'), { recursive: true });
const siteMap = {};
cats.forEach((c) => { c.platforms.forEach((p) => { siteMap[p.id] = p.url; }); if (c.site) siteMap[c.site.id] = c.site.url; });
fs.writeFileSync(path.join(ROOT, 'api/_sites.json'), JSON.stringify(siteMap, null, 2) + '\n');
console.log('wrote about.html, foundation.html, team.html, founder.html, platform.html, partials');
