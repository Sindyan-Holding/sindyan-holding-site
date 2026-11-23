/* =====================================================================
   Sindyan Holding: Sectors (pinned 3D carousel)
   Plain script, self-initialising. Exposes:
     window.SindyanSectors = { update(), goTo(index), refresh() }

   Interaction (round 8, after the reference video):
   - While the visitor scrolls, the ring simply turns: scroll position maps
     straight to rotation, like a 3D carousel. Nothing zooms mid-scroll.
   - When the visitor stops, the nearest card glides to the centre and opens
     to full size with every detail. Any new scroll closes it and the ring
     turns on from there.
   - Coming down from the hero, a stop inside the hand-over zone finishes the
     move, so the sectors always fill the whole screen (no half-covered logo).
   The ring position is a pure function of the smoothed scroll (Lenis); only
   the open/close animation is time-based.
   ===================================================================== */
(function () {
  'use strict';

  // ---- scroll distances, in viewport heights ----
  var LEAD = 0.5;    // overview (heading + ring) before the first card
  var STEP = 0.55;   // scroll per card
  var TAIL = 0.22;   // after the last card, before the section unpins
  var IDLE_MS = 160; // how long the scroll must rest before a card opens
  var SLOW = 0.42;   // viewport heights per second: below this, cards open one by one as they pass
  var FAST = 1.15;   // above this, an open card closes at once and nothing opens
  var OPEN_S = 0.78, CLOSE_S = 0.42;

  var STATIC_MQ = '(max-width: 899px), (max-height: 639px), (prefers-reduced-motion: reduce)';

  var root, pin, head, ring, edges, cards = [], dots = [], pCur, pName, pFill, progress;
  var N = 0, names = [];
  var geo = { W: 0, H: 0, s: .3, R: 1200, step: .3, cy: 0, offY: 0, lead: 0, stepPx: 0, len: 0, top: 0, vh: 0 };
  var isStatic = false, ready = false, external = false, loopId = 0;
  var tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  var shown = { active: -1, open: -1, live: null };
  var io = null;

  // zoom / snap state
  var zp = 0, zT = 0, zoomIdx = 0, anchorS = 0;
  var prevS = NaN, lastMove = 0, lastDir = 1, lastNow = 0, vel = 0, dirSign = 1;
  var snapping = false, snapTarget = 0, snapZoom = false, snapStarted = 0;
  var pointerDown = false;
  var lastDraw = { S: NaN, z: NaN, tx: NaN, ty: NaN };

  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeIO(t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function easeOut(t) { return 1 - Math.pow(1 - t, 3); }
  function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function scrollPos() {
    var l = window.lenis;
    return (l && isFinite(l.scroll)) ? l.scroll : (window.scrollY || window.pageYOffset || 0);
  }
  function cardPos(i) { return geo.lead + i * geo.stepPx; }   // rel scroll where card i is centred

  // ---- geometry ----
  function measure() {
    var vw = window.innerWidth, vh = window.innerHeight;
    geo.vh = vh;
    var cs = getComputedStyle(root);
    var top = parseFloat(cs.getPropertyValue('--ssx-top')) || 96;
    var bottom = parseFloat(cs.getPropertyValue('--ssx-bottom')) || 88;
    var W = Math.round(Math.min(1240, vw - Math.max(64, vw * .08)));
    var H = Math.round(Math.min(760, vh - top - bottom, W * .6));
    W = Math.min(W, Math.round(H * 2.05));
    geo.W = W; geo.H = H;
    geo.cy = Math.round(top + (vh - top - bottom) / 2);
    var ringW = clamp(vw * .34, 300, 560);
    geo.s = ringW / W;
    var ringH = H * geo.s;
    // heading and ring read as one group, centred between the nav and the progress pill
    var headH = head ? head.offsetHeight : 160;
    var gap = clamp(vh * .055, 32, 60);
    var groupH = headH + gap + ringH;
    var headTop = Math.max(top - 8, Math.round(top + (vh - top - bottom - groupH) * .45));   // a little above centre: no empty band over the heading
    if (head) head.style.top = headTop + 'px';
    var ringCy = headTop + headH + gap + ringH / 2;
    geo.offY = ringCy - geo.cy;
    geo.R = Math.max(640, vw * .56);                 // tighter cylinder: side cards turn in, as in the reference
    geo.persp = Math.round(Math.max(1400, vw * 1.15));
    geo.step = (ringW * .9 + clamp(vw * .02, 20, 36)) / geo.R;
    dirSign = document.documentElement.dir === 'rtl' ? -1 : 1;
    geo.lead = Math.round(vh * LEAD);
    geo.stepPx = Math.round(vh * STEP);
    geo.len = geo.lead + (N - 1) * geo.stepPx + Math.round(vh * TAIL);

    root.style.setProperty('--ssx-w', W + 'px');
    root.style.setProperty('--ssx-h', H + 'px');
    root.style.setProperty('--ssx-k', (1 / geo.s).toFixed(4));
    root.style.setProperty('--ssx-cy', geo.cy + 'px');
    root.style.setProperty('--ssx-persp', geo.persp + 'px');
    root.style.height = (vh + geo.len) + 'px';
    if (window.lenis && typeof window.lenis.resize === 'function') window.lenis.resize();
    measureTop();
    fitBoxes();
  }
  // platform boxes: keep tagline + description when they fit whole; otherwise drop the tagline,
  // then fall back to the tagline alone. Nothing is ever cut mid-sentence.
  // One level per sector, so the boxes of a sector always match.
  var FIT_LEVELS = [[], ['is-notag'], ['is-nodesc'], ['is-notag', 'is-nodesc']];
  function fitBoxes() {
    [].forEach.call(root.querySelectorAll('.ssx-plats'), function (list) {
      var boxes = [].slice.call(list.querySelectorAll('.ssx-plat'));
      for (var lv = 0; lv < FIT_LEVELS.length; lv++) {
        var cls = FIT_LEVELS[lv], over = false;
        boxes.forEach(function (b) {
          b.classList.remove('is-notag', 'is-nodesc');
          cls.forEach(function (c) { b.classList.add(c); });
          var inner = b.firstElementChild;
          if (inner.scrollHeight > inner.clientHeight + 1) over = true;
        });
        if (!over) break;
      }
    });
  }
  function clearFit() {
    [].forEach.call(root.querySelectorAll('.ssx-plat'), function (b) { b.classList.remove('is-notag', 'is-nodesc'); });
  }
  function measureTop() {
    var r = root.getBoundingClientRect();
    geo.top = r.top + (window.scrollY || window.pageYOffset || 0);
  }

  var primed = false;
  function primeImages() {
    primed = true;
    [].forEach.call(root.querySelectorAll('img[loading="lazy"]'), function (im) { im.loading = 'eager'; });
  }

  // ---- snapping ----
  function scrollToY(y, dur) {
    if (window.lenis && window.lenis.scrollTo) window.lenis.scrollTo(y, { duration: dur, easing: easeIO });
    else window.scrollTo({ top: y, behavior: 'smooth' });
  }
  function startSnap(relTarget, zoom) {
    var y = Math.round(geo.top + relTarget);
    var dist = Math.abs(y - scrollPos());
    snapping = true; snapTarget = y; snapZoom = zoom; snapStarted = performance.now();
    scrollToY(y, clamp(dist / (geo.vh * 1.1), .5, 1.1));
  }
  // where should a resting scroll settle? returns { rel, zoom } or null
  function restingTarget(rel) {
    var vh = geo.vh;
    if (rel < -vh * .98) return null;                       // still in the hero
    if (rel < -1) {                                        // hand-over from the hero
      if (lastDir < 0) return { rel: -vh, zoom: false };
      return { rel: rel > -vh * .88 ? 0 : -vh, zoom: false };
    }
    if (rel <= geo.lead * .5) return { rel: 0, zoom: false };       // overview
    var last = cardPos(N - 1);
    if (rel > last + geo.stepPx * .5) return null;                  // leaving: let it go
    var i = clamp(Math.round((rel - geo.lead) / geo.stepPx), 0, N - 1);
    return { rel: cardPos(i), zoom: true, i: i };
  }
  function think(S, rel, now) {
    var speed = Math.abs(vel) / geo.vh;
    // an open card closes on a fast scroll, or once the visitor has moved well past it
    if (zT === 1 && (speed > FAST || Math.abs(S - anchorS) > geo.stepPx * .42)) zT = 0;
    if (snapping) {
      var arrived = Math.abs(S - snapTarget) < 1.5;
      if (arrived && now - lastMove > 50) {
        snapping = false;
        if (snapZoom) open(S, rel);
      } else if (now - snapStarted > 2600) snapping = false;   // safety
      return;
    }
    if (zT === 1 || pointerDown) return;
    var moving = now - lastMove < IDLE_MS;
    if (moving) {
      // slow scrolling: each card opens as it reaches the centre, one by one
      if (speed < SLOW && rel > geo.lead * .5 && rel < cardPos(N - 1) + geo.stepPx * .3) {
        var i = clamp(Math.round((rel - geo.lead) / geo.stepPx), 0, N - 1);
        if (Math.abs(rel - cardPos(i)) < geo.stepPx * .12) open(S, rel);
      }
      return;
    }
    var t = restingTarget(rel);
    if (!t) return;
    var y = geo.top + t.rel;
    if (Math.abs(S - y) > 1.5) startSnap(t.rel, t.zoom);
    else if (t.zoom) open(S, rel);
  }
  function open(S, rel) {
    zoomIdx = clamp(Math.round((rel - geo.lead) / geo.stepPx), 0, N - 1);
    anchorS = S;
    zT = 1;
  }
  function cancelSnap() { snapping = false; }

  // ---- frame ----
  function frame(force) {
    if (!ready || isStatic) return;
    var now = performance.now();
    var dt = lastNow ? Math.min(.05, (now - lastNow) / 1000) : 0;
    lastNow = now;
    var S = scrollPos();
    var inst = (isFinite(prevS) && dt > 0) ? (S - prevS) / dt : 0;
    vel += (inst - vel) * (dt > 0 ? Math.min(1, dt * 9) : 0);     // smoothed px/s
    if (S !== prevS) {
      if (isFinite(prevS) && Math.abs(S - prevS) > .25) { lastMove = now; lastDir = S > prevS ? 1 : -1; }
      prevS = S;
    }
    if (now - lastMove > 120) vel *= .5;
    var rel = S - geo.top;
    var near = rel > -geo.vh * 1.2 && rel < geo.len + geo.vh * 1.2;
    if (!primed && rel > -geo.vh * 3) primeImages();

    if (near) think(S, rel, now);
    else { zT = 0; snapping = false; }

    // time-based open/close
    if (zT > zp) zp = Math.min(1, zp + dt / OPEN_S);
    else if (zT < zp) zp = Math.max(0, zp - dt / CLOSE_S);
    var z = zT ? easeOut(zp) * .15 + easeIO(zp) * .85 : easeIO(zp);

    // pointer tilt
    tilt.x += (tilt.tx - tilt.x) * .08;
    tilt.y += (tilt.ty - tilt.y) * .08;
    if (Math.abs(tilt.tx - tilt.x) < .0005) tilt.x = tilt.tx;
    if (Math.abs(tilt.ty - tilt.y) < .0005) tilt.y = tilt.ty;

    // progress pill only while the section is pinned
    var live = rel > -6 && rel < geo.len + 6;
    if (live !== shown.live) { shown.live = live; root.classList.toggle('ssx--live', live); }

    if (!force && !near && lastDraw.near === false) return;
    lastDraw.near = near;
    if (!force && S === lastDraw.S && z === lastDraw.z && tilt.x === lastDraw.tx && tilt.y === lastDraw.ty) return;
    lastDraw.S = S; lastDraw.z = z; lastDraw.tx = tilt.x; lastDraw.ty = tilt.y;

    var rot = clamp((rel - geo.lead) / geo.stepPx, 0, N - 1);
    var active = Math.round(rot);
    var zc0 = zp > 0 ? zoomIdx : active;

    // heading, veils
    var hz = smooth(0, .45, z);
    head.style.opacity = (1 - hz).toFixed(3);
    head.style.transform = 'translate3d(0,' + (-24 * hz).toFixed(2) + 'px,0)';
    var eo = (1 - smooth(0, .5, z)).toFixed(3);
    edges[0].style.opacity = eo; edges[1].style.opacity = eo;

    var spread = 1 + z * 1.1;
    for (var j = 0; j < N; j++) {
      var c = cards[j];
      var k = j - rot;
      k = ((k + N / 2) % N + N) % N - N / 2;               // the ring is a closed cylinder
      var ak = Math.abs(k);
      var isC = (j === zc0);
      var focus = clamp(1 - ak, 0, 1);
      var zc = isC ? z : 0;
      // depth of field: the centred card is in focus, the rest recede (smaller, veiled)
      var recede = 1 - .14 * Math.min(ak, 1) - .1 * clamp(ak - 1, 0, 1.6);
      var scale = lerp(geo.s * recede, 1, zc);
      var y = geo.offY * (1 - zc);
      var th = -dirSign * k * geo.step * spread * (1 - zc);  // the opening card comes to the centre
      var op = 1 - smooth(1.7, 2.9, ak);
      if (!isC) op *= 1 - smooth(0, .55, z);
      var tf = 'translate3d(0,' + y.toFixed(2) + 'px,0) translateZ(' + geo.R.toFixed(1) + 'px) rotateY(' + th.toFixed(5) + 'rad) translateZ(' + (-geo.R).toFixed(1) + 'px)';
      var tw = focus * (1 - z);
      if (tw > .001 && (tilt.x || tilt.y)) tf += ' rotateX(' + (-tilt.y * 5 * tw).toFixed(3) + 'deg) rotateY(' + (tilt.x * 7 * tw).toFixed(3) + 'deg)';
      tf += ' scale(' + scale.toFixed(5) + ')';
      if (isC && zc >= .999) tf = 'none';                    // fully open: flat layer, crisp text
      var vis = op > .004;
      if (c._vis !== vis) { c._vis = vis; c.el.style.visibility = vis ? '' : 'hidden'; }
      if (vis) {
        c.el.style.transform = tf;
        c.el.style.opacity = op.toFixed(3);
        c.el.style.zIndex = isC && zc > 0 ? 5 : '';
        var fu = isC ? 1 - smooth(0, .2, z) : 1;
        var fo = isC ? 1 - smooth(.12, .42, z) : 1;
        var dO = isC ? smooth(0, .16, z) : 0;
        var vl = clamp(ak * .5, 0, .78) * (1 - zc);
        var hn = focus * focus * (1 - smooth(0, .15, z));
        if (c._vl !== vl && c.veil) { c._vl = vl; c.veil.style.opacity = vl.toFixed(3); }
        if (c._hn !== hn && c.hint) { c._hn = hn; c.hint.style.opacity = hn.toFixed(3); }
        if (c._fu !== fu) { c._fu = fu; c.ui.style.opacity = fu.toFixed(3); }
        if (c._fo !== fo) { c._fo = fo; c.face.style.opacity = fo.toFixed(3); c.face.style.visibility = fo > .004 ? '' : 'hidden'; }
        if (c._do !== dO) { c._do = dO; c.detail.style.opacity = dO.toFixed(3); c.detail.style.visibility = dO > .004 ? '' : 'hidden'; }
      }
    }

    var openI = z > .88 ? zc0 : -1;
    if (openI !== shown.open) {
      for (var m = 0; m < N; m++) {
        var on = m === openI;
        cards[m].el.classList.toggle('is-open', on);
        if (on) cards[m].detail.removeAttribute('inert'); else cards[m].detail.setAttribute('inert', '');
      }
      shown.open = openI;
    }
    root.classList.toggle('ssx--zoomed', z > .02);

    if (active !== shown.active) {
      shown.active = active;
      pCur.textContent = pad(active + 1);
      pName.textContent = names[active];
      for (var d = 0; d < dots.length; d++) {
        var a = d === active;
        dots[d].classList.toggle('is-active', a);
        if (a) dots[d].setAttribute('aria-current', 'step'); else dots[d].removeAttribute('aria-current');
      }
    }
    pFill.style.transform = 'scaleX(' + (N > 1 ? rot / (N - 1) : 1).toFixed(4) + ')';
  }

  function loop() {
    if (external) { loopId = 0; return; }
    frame(false);
    loopId = requestAnimationFrame(loop);
  }

  // ---- navigation ----
  function goTo(index) {
    if (!ready) return;
    index = clamp(Math.round(+index || 0), 0, N - 1);
    if (isStatic) {
      var el = cards[index].el;
      var y0 = el.getBoundingClientRect().top + (window.scrollY || 0) - 96;
      if (window.lenis && window.lenis.scrollTo) window.lenis.scrollTo(y0, { duration: 1.2 });
      else window.scrollTo({ top: y0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      return;
    }
    measureTop();
    var y = Math.round(geo.top + cardPos(index));
    var dist = Math.abs(y - scrollPos());
    zT = 0;
    snapping = true; snapTarget = y; snapZoom = true; snapStarted = performance.now();
    if (window.lenis && window.lenis.scrollTo) window.lenis.scrollTo(y, { duration: clamp(dist / (geo.vh * 2.2), .9, 2.4), easing: easeIO });
    else window.scrollTo({ top: y, behavior: 'smooth' });
  }

  // ---- modes ----
  function clearInline() {
    root.style.height = '';
    head.style.opacity = ''; head.style.transform = '';
    edges.forEach(function (e) { e.style.opacity = ''; });
    cards.forEach(function (c) {
      c.el.style.transform = ''; c.el.style.opacity = ''; c.el.style.visibility = ''; c.el.style.zIndex = '';
      c.face.style.opacity = ''; c.face.style.visibility = ''; if (c.ui) c.ui.style.opacity = '';
      c.detail.style.opacity = ''; c.detail.style.visibility = '';
      c.detail.removeAttribute('inert');
      c.el.classList.remove('is-open');
      if (c.veil) c.veil.style.opacity = ''; if (c.hint) c.hint.style.opacity = '';
      c._vis = c._fo = c._do = c._fu = c._vl = c._hn = undefined;
    });
    shown.open = -1;
  }
  function setStatic(on) {
    isStatic = on;
    root.classList.toggle('ssx--static', on);
    clearInline();
    if (on) clearFit();
    if (on) {
      zT = 0; zp = 0; snapping = false;
      if ('IntersectionObserver' in window) {
        if (!io) io = new IntersectionObserver(function (es) {
          es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); } });
        }, { rootMargin: '0px 0px -8% 0px', threshold: .08 });
        cards.forEach(function (c) { if (!c.el.classList.contains('is-in')) io.observe(c.el); });
      } else root.classList.add('ssx--no-io');
    } else {
      if (io) { io.disconnect(); }
      measure();
      lastDraw.S = NaN;
      frame(true);
    }
  }
  function refresh() {
    if (!ready) return;
    var want = matchMedia(STATIC_MQ).matches;
    if (want !== isStatic) setStatic(want);
    else if (!isStatic) { measure(); lastDraw.S = NaN; frame(true); }
  }

  // ---- init ----
  function init() {
    root = document.querySelector('.ssx');
    if (!root || root._ssx) return;
    root._ssx = true;
    pin = root.querySelector('.ssx-pin');
    head = root.querySelector('.ssx-head');
    ring = root.querySelector('.ssx-ring');
    progress = root.querySelector('.ssx-progress');
    edges = [root.querySelector('.ssx-edge--l'), root.querySelector('.ssx-edge--r')];
    pCur = root.querySelector('.ssx-p-cur');
    pName = root.querySelector('.ssx-p-name');
    pFill = root.querySelector('.ssx-p-fill');
    dots = [].slice.call(root.querySelectorAll('.ssx-dot'));
    [].slice.call(root.querySelectorAll('.ssx-card')).forEach(function (el) {
      cards.push({ el: el, face: el.querySelector('.ssx-face'), ui: el.querySelector('.ssx-face-ui'), detail: el.querySelector('.ssx-detail'), veil: el.querySelector('.ssx-face-veil'), hint: el.querySelector('.ssx-face-hint') });
      var t = el.querySelector('.ssx-d-title');
      names.push(t ? t.textContent.trim() : el.getAttribute('aria-label') || '');
    });
    N = cards.length;
    if (!N) return;

    root.addEventListener('click', function (e) {
      var t = e.target;
      var face = t.closest && t.closest('.ssx-face');
      if (face) { goTo(+face.parentNode.getAttribute('data-index')); return; }
      var dot = t.closest && t.closest('.ssx-dot');
      if (dot) { goTo(+dot.getAttribute('data-goto')); return; }
    });
    pin.addEventListener('pointermove', function (e) {
      if (isStatic || e.pointerType === 'touch') return;
      tilt.tx = clamp((e.clientX / window.innerWidth) * 2 - 1, -1, 1);
      tilt.ty = clamp(((e.clientY - geo.cy - geo.offY) / (geo.vh * .5)), -1, 1);
    }, { passive: true });
    pin.addEventListener('pointerleave', function () { tilt.tx = 0; tilt.ty = 0; }, { passive: true });

    // a new gesture always wins over an automatic glide
    ['wheel', 'touchstart', 'keydown'].forEach(function (ev) {
      window.addEventListener(ev, function (e) {
        if (ev === 'keydown' && !/^(ArrowUp|ArrowDown|PageUp|PageDown|Home|End| |Spacebar)$/.test(e.key)) return;
        cancelSnap(); lastMove = performance.now();
      }, { passive: true });
    });
    window.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse' || e.clientX > document.documentElement.clientWidth - 2) pointerDown = true; }, { passive: true });
    window.addEventListener('pointerup', function () { pointerDown = false; lastMove = performance.now(); }, { passive: true });
    window.addEventListener('pointercancel', function () { pointerDown = false; }, { passive: true });

    var rT = 0;
    window.addEventListener('resize', function () { clearTimeout(rT); rT = setTimeout(refresh, 120); }, { passive: true });
    var mq = matchMedia(STATIC_MQ);
    if (mq.addEventListener) mq.addEventListener('change', refresh); else if (mq.addListener) mq.addListener(refresh);
    if ('ResizeObserver' in window) {
      var roT = 0;
      new ResizeObserver(function () { clearTimeout(roT); roT = setTimeout(function () { if (!isStatic) { measureTop(); lastDraw.S = NaN; } }, 60); }).observe(document.body);
    }
    window.addEventListener('load', refresh);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
    window.addEventListener('sindyan:theme', function () { lastDraw.S = NaN; });
    window.addEventListener('sindyan:lang', function () { refresh(); });

    ready = true;
    setStatic(matchMedia(STATIC_MQ).matches);
    if (!isStatic) { measure(); frame(true); }
    loopId = requestAnimationFrame(loop);
  }

  window.SindyanSectors = {
    update: function () {
      if (!external) { external = true; if (loopId) { cancelAnimationFrame(loopId); loopId = 0; } }
      frame(false);
    },
    goTo: goTo,
    refresh: refresh,
    _state: function () { return { zp: zp, zT: zT, snapping: snapping, zoomIdx: zoomIdx, top: geo.top, lead: geo.lead, stepPx: geo.stepPx, len: geo.len }; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
