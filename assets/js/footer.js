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

    function fitWord() {
      if (!word) return;
      word.style.fontSize = '100px';
      var w = word.getBoundingClientRect().width;
      var cs = getComputedStyle(mark);
      var avail = mark.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      if (w > 0 && avail > 0) word.style.fontSize = (100 * avail / w * 0.995).toFixed(2) + 'px';
    }
    function fitShutter() {
      var tall = inner.offsetHeight > window.innerHeight * 0.97;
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
