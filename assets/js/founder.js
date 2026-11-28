/* Sindyan Holding: founder page interactions
   tabs (lenses, hobbies), photo lightbox, timeline that lights up as you read it.
   Motion: transform and opacity only, CSS does the animating, reduced motion handled in CSS. */
(function () {
  'use strict';
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---- tabs: click or arrow keys, one panel visible at a time */
  $$('[data-tabs]').forEach(function (box) {
    var tabs = $$('[role="tab"]', box), panels = $$('[role="tabpanel"]', box);
    function show(i, focus) {
      tabs.forEach(function (t, k) { var on = k === i; t.classList.toggle('is-on', on); t.setAttribute('aria-selected', on ? 'true' : 'false'); t.tabIndex = on ? 0 : -1; });
      panels.forEach(function (p, k) {
        var on = k === i;
        if (on) { p.hidden = false; void p.offsetWidth; p.classList.add('is-on'); } else { p.classList.remove('is-on'); p.hidden = true; }
      });
      if (focus) tabs[i].focus();
    }
    tabs.forEach(function (t, i) {
      t.addEventListener('click', function () { show(i); });
      t.addEventListener('keydown', function (e) {
        var rtl = document.documentElement.dir === 'rtl', k = e.key, n = tabs.length;
        if (k === 'ArrowRight' || k === 'ArrowLeft') { e.preventDefault(); var d = (k === 'ArrowRight') !== rtl ? 1 : -1; show((i + d + n) % n, true); }
        if (k === 'Home') { e.preventDefault(); show(0, true); }
        if (k === 'End') { e.preventDefault(); show(n - 1, true); }
      });
    });
  });

  /* ---- lightbox */
  var gal = document.querySelector('[data-gallery]'), lb = document.querySelector('[data-lightbox]');
  if (gal && lb) {
    var items = $$('.pg-gal', gal), img = lb.querySelector('img'), cap = lb.querySelector('figcaption'), cur = 0, opener = null;
    function paint(i) {
      cur = (i + items.length) % items.length;
      img.src = items[cur].getAttribute('data-full');
      cap.textContent = items[cur].querySelector('.pg-gal__cap').textContent;
    }
    function open(i, from) {
      opener = from || null; paint(i); lb.hidden = false; void lb.offsetWidth; lb.classList.add('is-open');
      document.documentElement.classList.add('lb-open'); if (window.lenis) window.lenis.stop();
      lb.querySelector('[data-lb-close]').focus();
    }
    function close() {
      lb.classList.remove('is-open'); document.documentElement.classList.remove('lb-open'); if (window.lenis) window.lenis.start();
      setTimeout(function () { lb.hidden = true; }, 200); if (opener) opener.focus();
    }
    items.forEach(function (b, i) { b.addEventListener('click', function () { open(i, b); }); });
    lb.querySelector('[data-lb-close]').addEventListener('click', close);
    lb.querySelector('[data-lb-prev]').addEventListener('click', function () { paint(cur - 1); });
    lb.querySelector('[data-lb-next]').addEventListener('click', function () { paint(cur + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) close(); });
    document.addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      var rtl = document.documentElement.dir === 'rtl';
      if (e.key === 'Escape') close();
      if (e.key === 'ArrowRight') paint(cur + (rtl ? -1 : 1));
      if (e.key === 'ArrowLeft') paint(cur + (rtl ? 1 : -1));
    });
  }

  /* ---- timeline: each step lights up when it reaches the middle of the screen, and the rail fills behind it */
  var tl = document.querySelector('[data-timeline]');
  if (tl && 'IntersectionObserver' in window) {
    var steps = $$('.pg-tl', tl);
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { en.target.classList.toggle('is-live', en.isIntersecting || en.boundingClientRect.top < 0); });
      var last = -1; steps.forEach(function (s, i) { if (s.classList.contains('is-live')) last = i; });
      tl.style.setProperty('--fill', steps.length ? ((last + 1) / steps.length).toFixed(3) : 0);
    }, { rootMargin: '-45% 0px -45% 0px', threshold: 0 });
    steps.forEach(function (s) { io.observe(s); });
  } else if (tl) { $$('.pg-tl', tl).forEach(function (s) { s.classList.add('is-live'); }); tl.style.setProperty('--fill', 1); }
})();
