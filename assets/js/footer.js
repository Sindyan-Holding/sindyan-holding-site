/* =====================================================================
   Sindyan Holding: shared footer behaviour (index, about, csr)
   - wordmark fitted edge to edge
   - shutter only when the footer fits one screen (else normal flow)
   - on About / CSR: the nav turns to its on-water style over the footer
     (index.html does this in its own story loop)
   ===================================================================== */
(function () {
  'use strict';
  function init() {
    var root = document.querySelector('.sfoot');
    if (!root) return;
    var inner = root.querySelector('.sfoot__in');
    var mark = root.querySelector('.sfoot__mark');
    var word = mark && mark.querySelector('span');
    // spotlight: a soft circle of neon blue follows the pointer and shows only inside the letters (idea: melius.com footer)
    if (word && !word.querySelector('.glow')) {
      var glow = document.createElement('span'); glow.className = 'glow'; glow.setAttribute('aria-hidden', 'true');
      // The language layer replaces the wordmark's text (Arabic), which would wipe the glow clone: keep it in step.
      var ownText = function () { var t = ''; for (var i = 0; i < word.childNodes.length; i++) if (word.childNodes[i].nodeType === 3) t += word.childNodes[i].nodeValue; return t; };
      var syncGlow = function () {
        var t = ownText();
        if (glow.parentNode !== word) word.appendChild(glow);
        if (glow.textContent !== t) glow.textContent = t;
      };
      syncGlow();
      if (window.MutationObserver) new MutationObserver(function () { syncGlow(); }).observe(word, { childList: true, characterData: true, subtree: false });
      window.addEventListener('sindyan:lang', syncGlow);
      var fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
      var calm = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (fine && !calm) {
        var st = { x: 0, y: 0, r: 0, tx: 0, ty: 0, tr: 0, on: false, raf: 0 };
        var step = function () {
          st.x += (st.tx - st.x) * 0.22; st.y += (st.ty - st.y) * 0.22; st.r += (st.tr - st.r) * 0.14;
          glow.style.setProperty('--x', st.x.toFixed(1) + 'px'); glow.style.setProperty('--y', st.y.toFixed(1) + 'px'); glow.style.setProperty('--r', Math.max(0, st.r).toFixed(1) + 'px');
          if (st.tr === 0 && st.r < 0.5) { st.raf = 0; glow.style.setProperty('--r', '0px'); return; }
          st.raf = requestAnimationFrame(step);
        };
        var move = function (e) {
          var r = word.getBoundingClientRect(); st.tx = e.clientX - r.left; st.ty = e.clientY - r.top;
          if (!st.on) { st.on = true; st.x = st.tx; st.y = st.ty; st.r = 0; }
          st.tr = Math.max(120, Math.min(240, r.width * 0.12));
          if (!st.raf) st.raf = requestAnimationFrame(step);
        };
        mark.addEventListener('pointerenter', move);
        mark.addEventListener('pointermove', move);
        mark.addEventListener('pointerleave', function () { st.on = false; st.tr = 0; if (!st.raf) st.raf = requestAnimationFrame(step); });
      }
    }

    function fitWord() {
      if (!word) return;
      word.style.wordSpacing = '0px';
      word.style.fontSize = '100px';
      var w = word.getBoundingClientRect().width;
      var cs = getComputedStyle(mark);
      var avail = mark.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      if (w > 0 && avail > 0) word.style.fontSize = (100 * avail / w * 0.995).toFixed(2) + 'px';
    }
    function fitShutter() {
      var tall = inner.offsetHeight > window.innerHeight * 0.995;
      root.classList.toggle('sfoot--static', tall);
    }
    function fit() { fitWord(); fitShutter(); }
    fit();
    var t = 0;
    window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(fit, 80); }, { passive: true });
    window.addEventListener('load', fit);
    window.addEventListener('sindyan:lang', fit);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fit);

    // nav over the footer photo (pages without the landing-page story loop)
    if (!document.body.classList.contains('pg')) return;
    var last = null;
    function onScroll() {
      var top = root.getBoundingClientRect().top;
      var dark = top < 44;
      if (dark !== last && window.SindyanNav && window.SindyanNav.setOnDark) { last = dark; window.SindyanNav.setOnDark(dark ? true : null); }
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
