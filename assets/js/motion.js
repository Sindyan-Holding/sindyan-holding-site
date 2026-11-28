/* Round 18: motion layer. Pairs with assets/css/motion.css.
   - adds html.m-js (the CSS only hides things for the entrance once this script is running)
   - marks .pg-cat cards and their .pg-sites rows as .m-in when they enter the viewport (once)
   - limits the page cross-fade to navigations that involve platform.html (decided in pageswap)
   Never touches footer.js, founder.js, nav or Lenis. */
(function () {
  "use strict";
  var doc = document.documentElement;

  /* ---- page cross-fade only between a page and platform.html (company rows, back link, pager).
     Decided on the way out (pageswap), the only moment this script is certain to be listening. Every
     navigation that does not touch platform.html is told to skip the transition. */
  function isPlatform(url) { return /\/platform(?:\.html)?(?:[?#]|$)/.test(url || ""); }
  function quiet(vt) {
    ["ready", "finished", "updateCallbackDone"].forEach(function (k) { if (vt[k] && vt[k].catch) vt[k].catch(function () {}); });
  }
  window.addEventListener("pageswap", function (e) {
    var vt = e.viewTransition;
    if (!vt) return;
    var to = e.activation && e.activation.entry && e.activation.entry.url;
    if (!isPlatform(location.href) && !isPlatform(to)) { quiet(vt); try { vt.skipTransition(); } catch (err) {} }
  });
  /* a transition that starts while the tab is hidden rejects its promises; nobody needs to see that */
  window.addEventListener("pagereveal", function (e) { if (e.viewTransition) quiet(e.viewTransition); });

  /* anything scrolled past in one jump (End key, scroll restoration, scrollbar drag) never "intersects", so the observers
     below never fire for it. Settle those elements here so nothing stays hidden above the viewport. */
  var pending = function () { return document.querySelectorAll(".rv:not(.is-in), .pg-cat:not(.m-in), .pg-sites > li:not(.m-in)"); };
  var tick = 0;
  window.addEventListener("scroll", function () {
    if (tick) return;
    tick = requestAnimationFrame(function () {
      tick = 0;
      Array.prototype.forEach.call(pending(), function (el) {
        if (el.getBoundingClientRect().bottom < 0) { if (el.classList.contains("rv")) el.classList.add("is-in"); if (!el.classList.contains("rv") || el.matches(".pg-cat, .pg-sites > li")) el.classList.add("m-in"); }
      });
    });
  }, { passive: true });

  /* ---- category entrance */
  var cats = Array.prototype.slice.call(document.querySelectorAll(".pg-cat"));
  if (!cats.length) return;
  doc.classList.add("m-js");

  var rows = [];
  cats.forEach(function (c) {
    Array.prototype.forEach.call(c.querySelectorAll(".pg-sites > li"), function (li) { rows.push(li); });
  });

  if (!("IntersectionObserver" in window)) {
    cats.concat(rows).forEach(function (el) { el.classList.add("m-in"); });
    return;
  }

  /* the badge settles with its card (same trigger as the .rv reveal) */
  var ioCat = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      /* also settle cards that were scrolled past in one jump, so nothing is left hidden above the viewport */
      if (en.isIntersecting || en.boundingClientRect.bottom < 0) { en.target.classList.add("m-in"); ioCat.unobserve(en.target); }
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
  cats.forEach(function (c) { ioCat.observe(c); });

  /* rows: each one enters as it reaches the viewport; rows arriving in the same batch step 50ms apart */
  var ioRow = new IntersectionObserver(function (entries) {
    var batch = entries.filter(function (en) { return en.isIntersecting || en.boundingClientRect.bottom < 0; })
      .sort(function (a, b) { return rows.indexOf(a.target) - rows.indexOf(b.target); });
    batch.forEach(function (en, k) {
      en.target.style.setProperty("--m-i", Math.min(k, 5));
      en.target.classList.add("m-in");
      ioRow.unobserve(en.target);
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.2 });
  rows.forEach(function (li) { ioRow.observe(li); });
})();

/* ---- navbar current-page marker: one blue pill that slides to the current link (page), or to "Categories" while the
   category carousel (index) or a company page is in view. Same idea as the side nav on ayushwanjari.com. */
(function () {
  "use strict";
  var links = document.querySelector(".snav__links");
  if (!links) return;
  var cur = document.createElement("span");
  cur.className = "snav__cur"; cur.setAttribute("aria-hidden", "true");
  links.insertBefore(cur, links.firstChild);
  var spy = false;
  var isCompany = document.body.classList.contains("plat-page");
  function target() {
    if (spy || isCompany) return links.querySelector(".snav__trigger");
    return links.querySelector('.snav__link[aria-current="page"]');
  }
  var last = null;
  function place() {
    var t = target();
    Array.prototype.forEach.call(links.querySelectorAll(".snav__link.is-cur"), function (a) { if (a !== t) a.classList.remove("is-cur"); });
    if (!t) { cur.classList.remove("is-on"); last = null; return; }
    t.classList.add("is-cur");
    /* geometry comes from the link's own rendered box, measured against .snav__links: the pill is the link's exact box */
    var tr = t.getBoundingClientRect(), lr = links.getBoundingClientRect();
    cur.style.width = tr.width + "px";
    cur.style.height = tr.height + "px";
    cur.style.top = (tr.top - lr.top - links.clientTop) + "px";
    cur.style.transform = "translateX(" + (tr.left - lr.left - links.clientLeft) + "px)";
    if (!cur.classList.contains("is-on")) {
      if (last === null) { var tx = cur.style.transition; cur.style.transition = "opacity .3s ease"; requestAnimationFrame(function () { cur.style.transition = tx; }); }
      cur.classList.add("is-on");
    }
    last = t;
  }
  var raf = 0;
  function soon() { if (raf) return; raf = requestAnimationFrame(function () { raf = 0; place(); }); }
  place();
  window.addEventListener("resize", soon, { passive: true });
  window.addEventListener("load", soon);
  window.addEventListener("sindyan:lang", soon);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(soon);
  if (window.ResizeObserver) new ResizeObserver(soon).observe(links);
  /* the bar collapses into the pill on scroll: re-place after it settles */
  var snav = document.getElementById("snav");
  if (window.MutationObserver && snav) new MutationObserver(function () { soon(); setTimeout(soon, 650); }).observe(snav, { attributes: true, attributeFilter: ["class"] });
  /* index: the carousel section lights "Categories" */
  var sec = document.getElementById("sectors");
  if (sec && "IntersectionObserver" in window) {
    new IntersectionObserver(function (es) { es.forEach(function (e) { spy = e.isIntersecting; soon(); }); }, { threshold: 0, rootMargin: "-40% 0px -40% 0px" }).observe(sec);
  }
})();
