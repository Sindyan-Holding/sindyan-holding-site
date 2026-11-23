/* =====================================================================
   Sindyan Holding: platform page (platform.html?id=<platformId>)
   Details on one side, the live website in an iframe on the other.
   Data: window.SINDYAN_PLATFORMS = { list: [...], ui: copy.platformPage }
   Text nodes get data-copy keys, so assets/js/i18n.js can translate them.
   ===================================================================== */
(function () {
  'use strict';
  var D = window.SINDYAN_PLATFORMS;
  if (!D || !D.list || !D.list.length) return;
  var $ = function (id) { return document.getElementById(id); };
  var list = D.list;

  var params = new URLSearchParams(location.search);
  var id = params.get('id') || (location.hash.match(/^#([\w-]+)$/) || [])[1];
  var idx = 0;
  for (var i = 0; i < list.length; i++) if (list[i].id === id) { idx = i; break; }
  var p = list[idx];
  var c = p.copy || {};

  function initials(name) {
    var w = name.replace(/[^A-Za-z0-9 ]/g, ' ').trim().split(/\s+/);
    return ((w[0] || '')[0] + ((w[1] || '')[0] || (w[0] || '')[1] || '')).toUpperCase();
  }
  function setText(el, text, key) {
    if (!el) return;
    el.textContent = text || '';
    if (key) el.setAttribute('data-copy', key); else el.removeAttribute('data-copy');
  }
  function counterText() {
    var tpl = (window.SindyanI18n && window.SindyanI18n.t && window.SindyanI18n.t('platformPage.counter')) || (D.ui && D.ui.counter) || '{n} of 21';
    return tpl.replace('{n}', String(idx + 1)).replace('21', String(list.length));
  }
  function href(pl) { return 'platform.html?id=' + encodeURIComponent(pl.id); }

  // details
  document.title = p.name + ' · Sindyan Holding';
  setText($('plat-name'), p.name);
  setText($('plat-desc'), c.desc || '', c.desc ? 'platforms.' + p.id + '.desc' : null);
  setText($('plat-overview'), c.overview || '', c.overview ? 'platforms.' + p.id + '.overview' : null);
  var mono = initials(p.name);
  setText($('plat-mono'), mono); setText($('plat-mono-lg'), mono);
  var sec = $('plat-sector');
  sec.textContent = p.catName;
  sec.href = 'index.html#sector-' + p.cat;
  $('plat-back').href = 'index.html#sector-' + p.cat;
  var caps = $('plat-caps');
  caps.innerHTML = '';
  (c.capabilities || []).forEach(function (cap, k) {
    var li = document.createElement('li');
    li.textContent = cap;
    li.setAttribute('data-copy', 'platforms.' + p.id + '.capabilities.' + k);
    caps.appendChild(li);
  });
  if (!caps.children.length) { caps.hidden = true; var lab = document.querySelector('.plat__label'); if (lab) lab.hidden = true; }
  $('plat-visit').href = p.url;
  $('plat-ext').href = p.url;
  setText($('plat-url'), p.domain);

  // pager
  var prev = list[(idx - 1 + list.length) % list.length], next = list[(idx + 1) % list.length];
  $('plat-prev').href = href(prev); $('plat-prev').title = prev.name;
  $('plat-next').href = href(next); $('plat-next').title = next.name;
  setText($('plat-count'), counterText());
  window.addEventListener('sindyan:lang', function () { setText($('plat-count'), counterText()); });

  // the live site
  var frame = $('plat-frame'), loading = $('plat-loading'), stage = document.querySelector('.plat__stage');
  frame.title = p.name;
  var done = false;
  function loaded() { if (done) return; done = true; stage.classList.add('is-loaded'); }
  frame.addEventListener('load', function () { if (frame.src && frame.src !== 'about:blank') loaded(); });
  // some sites refuse to be framed; after a while, make the new-tab note stand out
  if (p.frame === 'blocked' || p.frame === 'offline') {
    // the site refuses to be framed (or does not answer): a calm panel instead of a blank frame
    var key = p.frame === 'blocked' ? 'blocked' : 'offline';
    var ui = D.ui || {};
    setText($('plat-fb-t'), ui[key + 'Title'] || '', 'platformPage.' + key + 'Title');
    setText($('plat-fb-b'), ui[key + 'Note'] || '', 'platformPage.' + key + 'Note');
    setText($('plat-mono-fb'), mono);
    $('plat-fb-a').href = p.url;
    $('plat-fallback').hidden = false;
    frame.remove();
    stage.classList.add('is-loaded', 'is-fallback');
  } else {
    setTimeout(function () { stage.classList.add('is-slow'); }, 6000);
    frame.src = p.url;
  }
  if (loading) loading.setAttribute('aria-hidden', 'true');

  // keyboard: [ and ] step through platforms (not while typing)
  document.addEventListener('keydown', function (e) {
    if (e.target && /input|textarea|select/i.test(e.target.tagName)) return;
    if (e.key === '[') location.href = href(prev);
    if (e.key === ']') location.href = href(next);
  });
})();
