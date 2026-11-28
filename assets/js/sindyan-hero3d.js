/*!
 * Sindyan Holding: 3D hero logo with orbiting category icons.
 * Plain script. Defines window.SindyanHero3D = { create(THREE, opts) }.
 *
 *   const hero = SindyanHero3D.create(THREE, { renderer, pointer, dark });
 *   scene.add(hero.group);
 *   // every frame:
 *   hero.update(timeMs, appear0to1, isDark);
 *   // later: hero.setTheme(isDark); hero.dispose();
 *
 * Built for three r128 with renderer defaults (outputEncoding = LinearEncoding,
 * toneMapping = NoToneMapping). The group is centred at its origin, faces +Z,
 * and the logo slab is 120 world units wide; the orbits reach ~115 units out.
 */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ */
  /* Source vectors                                                      */
  /* ------------------------------------------------------------------ */

  // Traced from the Sindyan Holding symbol (assets/brand/sindyan-mark.svg, viewBox 0 12 636 636).
  // outer: the rounded frame, sky: the white opening above the mountain, facet: the white bolt cut.
  var LOGO = {
    size: 635,
    cx: 317.5,
    cy: 329.5,
    outer: 'M574.5,644.6C608.5,634.3 630.6,608.0 634.0,573.9C634.7,567.0 635.0,482.7 634.8,322.5L634.5,81.5L632.3,73.5C623.6,42.7 598.5,19.1 568.9,14.0C564.4,13.2 491.0,13.0 313.5,13.2L64.5,13.5L57.5,15.8C26.5,26.2 5.9,50.1 1.1,80.8C-0.7,92.2 -0.4,571.1 1.4,581.0C7.1,613.0 32.0,638.4 64.5,645.3C76.3,647.9 566.0,647.2 574.5,644.6Z',
    sky: 'M591.0,364.6C533.0,305.2 517.4,289.3 516.0,288.4C515.2,287.9 505.2,287.3 493.9,287.0L473.3,286.5L460.4,275.1C342.5,170.8 346.4,174.1 341.7,174.0C337.6,174.0 336.7,174.6 312.6,194.4C300.4,204.4 275.4,224.9 257.0,240.0C238.6,255.1 211.8,277.1 197.5,288.8C183.2,300.6 170.2,310.8 168.6,311.7C163.9,314.1 160.4,312.6 144.6,301.5C129.1,290.5 126.7,289.4 122.5,290.4C120.1,291.0 102.6,305.3 46.5,352.8L20.5,374.8L20.2,232.4C20.0,73.3 19.6,82.3 27.0,67.3C36.8,47.4 55.7,35.1 79.5,32.9C85.4,32.3 186.2,32.1 325.0,32.2C546.3,32.5 560.9,32.6 566.5,34.3C589.5,41.0 605.8,57.0 612.6,79.6C614.3,85.1 614.5,94.5 614.7,236.8C614.9,319.9 614.7,387.9 614.3,387.9C613.8,387.8 603.4,377.3 591.0,364.6Z',
    facet: 'M242.0,479.9C242.0,479.2 248.5,468.1 256.4,455.1C341.9,314.4 339.8,318.1 338.6,309.3C337.3,299.4 332.1,293.6 317.8,286.0C303.5,278.4 299.2,272.3 302.2,263.7C304.4,257.4 342.4,192.1 344.2,191.5C347.0,190.5 340.2,184.6 424.9,261.4C457.8,291.1 455.8,288.8 451.8,293.4C448.1,297.5 243.7,481.0 242.8,481.0C242.4,481.0 242.0,480.5 242.0,479.9Z'
  };

  // Category icons (24x24 stroke paths) in category order, from assets/content/data.json.
  var ICONS = [
    { id: 'manufacturing', icon: 'factory', paths: ['M2 21V10.5l6 3.2V10.5l6 3.2V3h5v18H2Z M4.5 16h2.5v2.5H4.5Z M9.5 16H12v2.5H9.5Z M15.25 16h2.5v2.5h-2.5Z'] },
    { id: 'education', icon: 'graduation-cap', paths: ['M5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82z M12 3L1 9l11 6 9-4.91V17h2V9L12 3z'] },
    { id: 'entrepreneurship', icon: 'rocket', paths: ['M12 2.5c2.9 2.3 4.4 5.6 4.4 9.6V16H7.6v-3.9c0-4 1.5-7.3 4.4-9.6Z M12 7.2a1.9 1.9 0 1 0 0 3.8a1.9 1.9 0 1 0 0-3.8Z M7.6 11.6 4.6 14.8V19l3-1.8Z M16.4 11.6l3 3.2V19l-3-1.8Z M9.8 17.2h4.4L12 21.8Z'] },
    { id: 'technology', icon: 'cpu', paths: ['M15 9H9v6h6V9zm-2 4h-2v-2h2v2zm8-2V9h-2V7c0-1.1-.9-2-2-2h-2V3h-2v2h-2V3H9v2H7c-1.1 0-2 .9-2 2v2H3v2h2v2H3v2h2v2c0 1.1.9 2 2 2h2v2h2v-2h2v2h2v-2h2c1.1 0 2-.9 2-2v-2h2v-2h-2v-2h2zm-4 6H7V7h10v10z'] },
    { id: 'human-capital', icon: 'users', paths: ['M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z'] },
    { id: 'hospitality', icon: 'concierge-bell', paths: ['M2 17h20v2H2z M13.84 7.79c.1-.24.16-.51.16-.79 0-1.1-.9-2-2-2s-2 .9-2 2c0 .28.06.55.16.79C6.25 8.6 3.27 11.93 3 16h18c-.27-4.07-3.25-7.4-7.16-8.21z'] },
    { id: 'investment', icon: 'trending-up', paths: ['M16 6l2.29 2.29-4.88 4.88-4-4L2 16.59 3.41 18l6-6 4 4 6.3-6.29L22 12V6z'] },
    { id: 'organization', icon: 'heart', paths: ['M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z'] },
    { id: 'founder', icon: 'user', paths: ['M12 12c2.21 0 4-1.79 4-4s-1.79-4-4-4-4 1.79-4 4 1.79 4 4 4zm0 2c-2.67 0-8 1.34-8 4v2h16v-2c0-2.66-5.33-4-8-4z'] }
  ];

  /* ------------------------------------------------------------------ */
  /* Small helpers                                                       */
  /* ------------------------------------------------------------------ */

  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function easeOutCubic(t) { t = clamp01(t); return 1 - Math.pow(1 - t, 3); }
  function easeOutQuint(t) { t = clamp01(t); return 1 - Math.pow(1 - t, 5); }
  function easeInOut(t) { t = clamp01(t); return t * t * (3 - 2 * t); }
  function easeOutBack(t) { t = clamp01(t); var c1 = 1.4, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }
  function range(v, a, b) { return clamp01((v - a) / (b - a)); }

  /* ------------------------------------------------------------------ */
  /* Minimal SVG path parser -> sampled point lists                      */
  /* Supports M L H V C S Q T A Z (absolute and relative).               */
  /* ------------------------------------------------------------------ */

  function parsePathToPolylines(d, step) {
    step = step || 8;
    var toks = d.match(/[MmLlHhVvCcSsQqTtAaZz]|[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/g) || [];
    var i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, lcx = 0, lcy = 0, lqx = 0, lqy = 0, prev = '';
    var polys = [], cur = null;
    function num() { return parseFloat(toks[i++]); }
    function isNum() { return i < toks.length && !/^[A-Za-z]$/.test(toks[i]); }
    function push(px, py) {
      if (!cur) { cur = []; polys.push(cur); }
      var l = cur[cur.length - 1];
      if (l && Math.abs(l[0] - px) < 0.25 && Math.abs(l[1] - py) < 0.25) return;
      cur.push([px, py]);
    }
    function cubic(x1, y1, x2, y2, x3, y3) {
      var len = Math.hypot(x1 - x, y1 - y) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2);
      var n = Math.max(2, Math.min(24, Math.ceil(len / step)));
      for (var k = 1; k <= n; k++) {
        var t = k / n, m = 1 - t;
        push(m * m * m * x + 3 * m * m * t * x1 + 3 * m * t * t * x2 + t * t * t * x3,
             m * m * m * y + 3 * m * m * t * y1 + 3 * m * t * t * y2 + t * t * t * y3);
      }
    }
    function quad(x1, y1, x2, y2) {
      var len = Math.hypot(x1 - x, y1 - y) + Math.hypot(x2 - x1, y2 - y1);
      var n = Math.max(2, Math.min(24, Math.ceil(len / step)));
      for (var k = 1; k <= n; k++) {
        var t = k / n, m = 1 - t;
        push(m * m * x + 2 * m * t * x1 + t * t * x2, m * m * y + 2 * m * t * y1 + t * t * y2);
      }
    }
    function arc(rx, ry, phi, fa, fs, x2, y2) {
      // SVG spec F.6.5 endpoint -> centre parameterisation
      if (rx === 0 || ry === 0) { push(x2, y2); return; }
      rx = Math.abs(rx); ry = Math.abs(ry);
      var cp = Math.cos(phi * Math.PI / 180), sp = Math.sin(phi * Math.PI / 180);
      var dx = (x - x2) / 2, dy = (y - y2) / 2;
      var x1p = cp * dx + sp * dy, y1p = -sp * dx + cp * dy;
      var lam = (x1p * x1p) / (rx * rx) + (y1p * y1p) / (ry * ry);
      if (lam > 1) { var s = Math.sqrt(lam); rx *= s; ry *= s; }
      var num_ = rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p;
      var den = rx * rx * y1p * y1p + ry * ry * x1p * x1p;
      var co = Math.sqrt(Math.max(0, num_ / den)) * (fa === fs ? -1 : 1);
      var cxp = co * rx * y1p / ry, cyp = -co * ry * x1p / rx;
      var cx = cp * cxp - sp * cyp + (x + x2) / 2, cy = sp * cxp + cp * cyp + (y + y2) / 2;
      function ang(ux, uy, vx, vy) { var a = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy); return a; }
      var t1 = ang(1, 0, (x1p - cxp) / rx, (y1p - cyp) / ry);
      var dt = ang((x1p - cxp) / rx, (y1p - cyp) / ry, (-x1p - cxp) / rx, (-y1p - cyp) / ry);
      if (!fs && dt > 0) dt -= Math.PI * 2; else if (fs && dt < 0) dt += Math.PI * 2;
      var n = Math.max(2, Math.ceil(Math.abs(dt) / (Math.PI / 28)));
      for (var k = 1; k <= n; k++) {
        var t = t1 + dt * k / n, ex = rx * Math.cos(t), ey = ry * Math.sin(t);
        push(cp * ex - sp * ey + cx, sp * ex + cp * ey + cy);
      }
    }
    while (i < toks.length) {
      if (!isNum()) cmd = toks[i++];
      var rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
      var ox = rel ? x : 0, oy = rel ? y : 0;
      if (C === 'M') {
        x = num() + ox; y = num() + oy; sx = x; sy = y; cur = null; push(x, y);
        cmd = rel ? 'l' : 'L';
      } else if (C === 'L') { x = num() + ox; y = num() + oy; push(x, y); }
      else if (C === 'H') { x = num() + ox; push(x, y); }
      else if (C === 'V') { y = num() + oy; push(x, y); }
      else if (C === 'C') {
        var c1x = num() + ox, c1y = num() + oy, c2x = num() + ox, c2y = num() + oy, ex = num() + ox, ey = num() + oy;
        cubic(c1x, c1y, c2x, c2y, ex, ey); lcx = c2x; lcy = c2y; x = ex; y = ey;
      } else if (C === 'S') {
        var rx1 = /[CS]/.test(prev) ? 2 * x - lcx : x, ry1 = /[CS]/.test(prev) ? 2 * y - lcy : y;
        var s2x = num() + ox, s2y = num() + oy, sex = num() + ox, sey = num() + oy;
        cubic(rx1, ry1, s2x, s2y, sex, sey); lcx = s2x; lcy = s2y; x = sex; y = sey;
      } else if (C === 'Q') {
        var qx = num() + ox, qy = num() + oy, qex = num() + ox, qey = num() + oy;
        quad(qx, qy, qex, qey); lqx = qx; lqy = qy; x = qex; y = qey;
      } else if (C === 'T') {
        var tqx = /[QT]/.test(prev) ? 2 * x - lqx : x, tqy = /[QT]/.test(prev) ? 2 * y - lqy : y;
        var tex = num() + ox, tey = num() + oy;
        quad(tqx, tqy, tex, tey); lqx = tqx; lqy = tqy; x = tex; y = tey;
      } else if (C === 'A') {
        var arx = num(), ary = num(), aphi = num(), afa = num(), afs = num(), aex = num() + ox, aey = num() + oy;
        arc(arx, ary, aphi, afa, afs, aex, aey); x = aex; y = aey;
      } else if (C === 'Z') {
        x = sx; y = sy;
        if (cur && cur.length > 2) {
          var f = cur[0], l = cur[cur.length - 1];
          if (Math.abs(f[0] - l[0]) < 0.5 && Math.abs(f[1] - l[1]) < 0.5) cur.pop();
        }
        cur = null;
      } else { i++; }
      prev = C;
    }
    return polys.filter(function (p) { return p.length > 2; });
  }

  /* ------------------------------------------------------------------ */
  /* Geometry helpers                                                    */
  /* ------------------------------------------------------------------ */

  // Recompute normals on a non-indexed geometry, smoothing across faces whose
  // normals are within `creaseDeg` of each other (ExtrudeGeometry is flat-shaded in r128).
  function smoothNormals(THREE, geo, creaseDeg) {
    var pos = geo.attributes.position.array, n = pos.length / 9;
    var fn = new Float32Array(n * 3), fu = new Float32Array(n * 3);
    var i, j, k;
    for (i = 0; i < n; i++) {
      var o = i * 9;
      var ax = pos[o + 3] - pos[o], ay = pos[o + 4] - pos[o + 1], az = pos[o + 5] - pos[o + 2];
      var bx = pos[o + 6] - pos[o], by = pos[o + 7] - pos[o + 1], bz = pos[o + 8] - pos[o + 2];
      var cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
      fn[i * 3] = cx; fn[i * 3 + 1] = cy; fn[i * 3 + 2] = cz;
      var l = Math.hypot(cx, cy, cz) || 1;
      fu[i * 3] = cx / l; fu[i * 3 + 1] = cy / l; fu[i * 3 + 2] = cz / l;
    }
    var map = new Map();
    function key(o) { return Math.round(pos[o] * 1000) + '_' + Math.round(pos[o + 1] * 1000) + '_' + Math.round(pos[o + 2] * 1000); }
    var keys = new Array(n * 3);
    for (i = 0; i < n * 3; i++) {
      var kk = key(i * 3); keys[i] = kk;
      var lst = map.get(kk); if (!lst) { lst = []; map.set(kk, lst); }
      lst.push(i / 3 | 0);
    }
    var cosT = Math.cos(creaseDeg * Math.PI / 180);
    var out = new Float32Array(pos.length);
    for (i = 0; i < n * 3; i++) {
      var f = i / 3 | 0, list = map.get(keys[i]);
      if (Math.abs(fu[f * 3 + 2]) > 0.99999) { out[i * 3] = fu[f * 3]; out[i * 3 + 1] = fu[f * 3 + 1]; out[i * 3 + 2] = fu[f * 3 + 2]; continue; }
      var sx = 0, sy = 0, sz = 0;
      for (j = 0; j < list.length; j++) {
        k = list[j];
        if (fu[f * 3] * fu[k * 3] + fu[f * 3 + 1] * fu[k * 3 + 1] + fu[f * 3 + 2] * fu[k * 3 + 2] >= cosT) {
          sx += fn[k * 3]; sy += fn[k * 3 + 1]; sz += fn[k * 3 + 2];
        }
      }
      var ll = Math.hypot(sx, sy, sz) || 1;
      out[i * 3] = sx / ll; out[i * 3 + 1] = sy / ll; out[i * 3 + 2] = sz / ll;
    }
    geo.setAttribute('normal', new THREE.BufferAttribute(out, 3));
    return geo;
  }

  function roundedRectPoints(half, r, seg) {
    var pts = [], corners = [[half - r, half - r, 0], [-half + r, half - r, 0.5], [-half + r, -half + r, 1], [half - r, -half + r, 1.5]];
    for (var c = 0; c < 4; c++) {
      var cc = corners[c];
      for (var s = 0; s <= seg; s++) {
        var a = (cc[2] + s / seg * 0.5) * Math.PI;
        pts.push([cc[0] + Math.cos(a) * r, cc[1] + Math.sin(a) * r]);
      }
    }
    return pts;
  }

  /* ------------------------------------------------------------------ */
  /* Icon chip textures                                                  */
  /* ------------------------------------------------------------------ */

  function drawChip(icon, dark, px) {
    var cv = document.createElement('canvas');
    cv.width = cv.height = px;
    var g = cv.getContext('2d');
    var c = px / 2, R = px * 0.40;
    // soft contact shadow
    g.save();
    g.shadowColor = dark ? 'rgba(0,0,0,0.55)' : 'rgba(30,45,45,0.28)';
    g.shadowBlur = px * 0.07; g.shadowOffsetY = px * 0.028;
    g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2);
    g.fillStyle = dark ? '#E4DCCB' : '#FBF9F4'; g.fill();
    g.restore();
    // body: warm ivory, lit from the top
    var grd = g.createLinearGradient(0, c - R, 0, c + R);
    if (dark) { grd.addColorStop(0, '#F1EBDD'); grd.addColorStop(1, '#D5CBB6'); }
    else { grd.addColorStop(0, '#FFFFFF'); grd.addColorStop(1, '#ECE7DC'); }
    g.beginPath(); g.arc(c, c, R, 0, Math.PI * 2); g.fillStyle = grd; g.fill();
    // brass hairline
    g.lineWidth = px * 0.012;
    g.strokeStyle = dark ? 'rgba(242, 239, 232,0.95)' : 'rgba(30, 45, 45,0.75)';
    g.beginPath(); g.arc(c, c, R - px * 0.012, 0, Math.PI * 2); g.stroke();
    // inner top highlight
    g.lineWidth = px * 0.008; g.strokeStyle = 'rgba(255,255,255,0.9)';
    g.beginPath(); g.arc(c, c, R - px * 0.035, Math.PI * 1.15, Math.PI * 1.85); g.stroke();
    // icon
    // filled glyph: reads clearly at orbit size, bolder than a hairline outline
    var size = R * 1.08, s = size / 24;
    g.save();
    g.translate(c - size / 2, c - size / 2);
    g.scale(s, s);
    g.fillStyle = '#1E2D2D';
    for (var i = 0; i < icon.paths.length; i++) g.fill(new Path2D(icon.paths[i]), 'evenodd');
    g.restore();
    return cv;
  }

  /* ------------------------------------------------------------------ */
  /* Studio environment for reflections                                  */
  /* ------------------------------------------------------------------ */

  function buildEnvironment(THREE, renderer) {
    var envScene = new THREE.Scene();
    var disposables = [];
    var skyGeo = new THREE.SphereGeometry(60, 32, 16);
    var skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: [
        'varying vec3 vDir;',
        'void main(){',
        '  float y = vDir.y;',
        '  vec3 top = vec3(0.16,0.42,0.88);',
        '  vec3 mid = vec3(0.52,0.73,0.97);',
        '  vec3 hor = vec3(0.96,0.92,0.84);',
        '  vec3 bot = vec3(0.14,0.26,0.44);',
        '  vec3 c = y > 0.0 ? mix(hor, mix(mid, top, smoothstep(0.35,0.95,y)), smoothstep(0.0,0.4,y)) : mix(hor, bot, smoothstep(0.0,0.42,-y));',
        // soft cloud banks so the metal picks up white shapes as it turns
        '  float cl = smoothstep(0.55,1.0, sin(vDir.x*5.0+1.3)*sin(vDir.y*7.0+vDir.z*3.0)*0.5+0.5);',
        '  c = mix(c, vec3(1.0), cl*0.22*smoothstep(-0.1,0.45,y));',
        '  float front = smoothstep(0.6,1.0,vDir.z);',
        '  c *= mix(1.0,0.9,front);',
        '  gl_FragColor = vec4(c, 1.0);',
        '  #include <encodings_fragment>',
        '}'
      ].join('\n')
    });
    envScene.add(new THREE.Mesh(skyGeo, skyMat));
    disposables.push(skyGeo, skyMat);
    function box(w, h, x, y, z, intensity, tint) {
      var geo = new THREE.PlaneGeometry(w, h);
      var mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
      mat.color.setRGB(intensity * tint[0], intensity * tint[1], intensity * tint[2]);
      var m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z); m.lookAt(0, 0, 0);
      envScene.add(m); disposables.push(geo, mat);
    }
    box(36, 18, -10, 36, 16, 4.0, [1, 0.97, 0.92]);   // overhead key softbox: top bevels
    box(8, 46, -42, 5, 13, 2.6, [1, 0.98, 0.95]);   // left strip: left bevels
    box(7, 40, 42, 9, -5, 1.8, [0.95, 0.97, 1]);   // right strip, slightly cool
    box(30, 5, 0, -20, 36, 0.9, [1, 0.95, 0.88]);    // low warm bounce
    var pmrem = new THREE.PMREMGenerator(renderer);
    var rt = pmrem.fromScene(envScene, 0.035);
    pmrem.dispose();
    disposables.forEach(function (d) { d.dispose(); });
    return rt;
  }

  /* ------------------------------------------------------------------ */
  /* create()                                                            */
  /* ------------------------------------------------------------------ */

  function create(THREE, opts) {
    opts = opts || {};
    var WIDTH = 120;
    var S = WIDTH / LOGO.size;
    var renderer = opts.renderer || null;
    var pointer = opts.pointer || null;
    var disposeList = [];
    function track(o) { disposeList.push(o); return o; }
    function toWorld(p) { return new THREE.Vector2((p[0] - LOGO.cx) * S, (LOGO.cy - p[1]) * S); }

    var group = new THREE.Group();
    group.name = 'SindyanHero3D';
    var rig = new THREE.Group();      // lights, never tilted
    var pivot = new THREE.Group();    // idle float + tilt + parallax
    var logo = new THREE.Group();     // entrance scale / push
    var atom = new THREE.Group();     // orbits
    group.add(rig); group.add(pivot); pivot.add(logo); pivot.add(atom);

    /* ---------- environment ---------- */
    var envRT = null;
    if (renderer) {
      try { envRT = buildEnvironment(THREE, renderer); } catch (e) { envRT = null; }
    }
    var envMap = envRT ? envRT.texture : null;

    /* ---------- materials ---------- */
    // slab = the polished chrome frame and mountain; mountain = the glass face behind it (names kept from earlier rounds)
    var M = {
      slab: track(new THREE.MeshPhysicalMaterial({ color: 0xE4E9F0, roughness: 0.14, metalness: 1.0, clearcoat: 0.25, clearcoatRoughness: 0.1, envMap: envMap, envMapIntensity: 1.25 })),
      facet: track(new THREE.MeshPhysicalMaterial({ color: 0x15201F, roughness: 0.72, metalness: 0.0, envMap: envMap, envMapIntensity: 0.6 })),
      ring: track(new THREE.MeshPhysicalMaterial({ color: 0x31413F, roughness: 0.3, metalness: 0.35, envMap: envMap, envMapIntensity: 1.2 })),
      mountain: track(new THREE.MeshPhysicalMaterial({ color: 0xFFF4E6, roughness: 0.06, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.04, envMap: envMap, envMapIntensity: 1.7 }))
    };
    M.mountain.userData.maxOp = 0.5;
    var logoMats = [M.slab, M.facet, M.ring, M.mountain];
    logoMats.forEach(function (m) { m.transparent = true; m.opacity = 1; m.depthWrite = true; });
    M.mountain.depthWrite = false;   // glass: never hides what is behind or inside it

    /* ---------- plate: the white face behind the frame ---------- */
    var SLAB_DEPTH = 5.4, SLAB_BEVEL = 2.2;
    var spin = new THREE.Group(); logo.add(spin);   // drag-to-rotate turns this, about the middle of the logo
    var outerPts = parsePathToPolylines(LOGO.outer, 7)[0].map(toWorld);
    var skyPts = parsePathToPolylines(LOGO.sky, 7)[0].map(toWorld);
    var facetPts = parsePathToPolylines(LOGO.facet, 5)[0].map(toWorld);
    var slabGeo = track(new THREE.ExtrudeGeometry(new THREE.Shape(outerPts), {
      depth: SLAB_DEPTH, bevelEnabled: true, bevelThickness: SLAB_BEVEL, bevelSize: SLAB_BEVEL, bevelOffset: -SLAB_BEVEL, bevelSegments: 10, curveSegments: 1
    }));
    slabGeo.translate(0, 0, -(SLAB_DEPTH + SLAB_BEVEL));      // front cap at z = 0
    smoothNormals(THREE, slabGeo, 42);
    var slab = new THREE.Mesh(slabGeo, M.mountain); slab.renderOrder = 10;
    spin.add(slab);

    /* ---------- frame + mountain: one raised dark piece, sky and bolt cut out ---------- */
    var mountainShape = new THREE.Shape(outerPts);
    mountainShape.holes.push(new THREE.Path(skyPts));
    mountainShape.holes.push(new THREE.Path(facetPts));
    var M_DEPTH = 6.2, M_BEVEL_T = 2.5, M_BEVEL_S = 0.95;
    var mountainGeo = track(new THREE.ExtrudeGeometry(mountainShape, {
      depth: M_DEPTH, bevelEnabled: true, bevelThickness: M_BEVEL_T, bevelSize: M_BEVEL_S, bevelOffset: -M_BEVEL_S, bevelSegments: 12, curveSegments: 1
    }));
    mountainGeo.translate(0, 0, -0.25);
    smoothNormals(THREE, mountainGeo, 46);
    // the flat chrome faces get a slight dome, so the sky above and the dark ground below slide across them like polished metal
    (function (geo) {
      var pos = geo.attributes.position, nor = geo.attributes.normal;
      for (var i = 0; i < nor.count; i++) {
        var nz = nor.getZ(i);
        if (nz > 0.8) {
          var nx = nor.getX(i) + pos.getX(i) * 0.0055, ny = nor.getY(i) + pos.getY(i) * 0.0105;
          var len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
          nor.setXYZ(i, nx / len, ny / len, nz / len);
        }
      }
      nor.needsUpdate = true;
    })(mountainGeo);
    var mountain = new THREE.Mesh(mountainGeo, M.slab); mountain.renderOrder = 13;
    spin.add(mountain);

    var MOUNTAIN_TOP = M_DEPTH - 0.25 + M_BEVEL_T;
    var ZMIN = -(SLAB_DEPTH + SLAB_BEVEL * 2), ZMID = (ZMIN + MOUNTAIN_TOP) / 2;
    slab.position.z = -ZMID; mountain.position.z = -ZMID; spin.position.z = ZMID;   // front of the glass still sits at z = 0

    // soft shadow cast on the page behind the slab (grounds the object)
    var shCv = document.createElement('canvas');
    shCv.width = shCv.height = 256;
    (function (g) {
      var w = 150, r = 34, x = (256 - w) / 2 - 2000, y = (256 - w) / 2;
      g.shadowColor = 'rgba(0,0,0,1)'; g.shadowBlur = 38; g.shadowOffsetX = 2000;
      g.beginPath();
      g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
      g.lineTo(x + w, y + w - r); g.quadraticCurveTo(x + w, y + w, x + w - r, y + w);
      g.lineTo(x + r, y + w); g.quadraticCurveTo(x, y + w, x, y + w - r);
      g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath();
      g.fillStyle = '#000'; g.fill();
    })(shCv.getContext('2d'));
    var shTex = track(new THREE.CanvasTexture(shCv));
    var shMat = track(new THREE.MeshBasicMaterial({ map: shTex, color: 0x0E1A19, transparent: true, depthWrite: false, opacity: 0.2 }));
    var shadow = new THREE.Mesh(track(new THREE.PlaneGeometry(WIDTH * 1.75, WIDTH * 1.75)), shMat);
    shadow.position.set(3, -9, -SLAB_DEPTH - SLAB_BEVEL * 2 - 10);
    shadow.renderOrder = 5;
    pivot.add(shadow);   // the shadow stays behind the logo while the logo turns

    /* ---------- lights ---------- */
    var hemi = new THREE.HemisphereLight(0xFFFFFF, 0x26302D, 0.55);
    var key = new THREE.DirectionalLight(0xFFF9F2, 0.64);
    key.position.set(-70, 110, 150);
    var rim = new THREE.DirectionalLight(0xDDE7FF, 0.7);
    rim.position.set(120, 70, -110);
    var fill = new THREE.DirectionalLight(0xFFFFFF, 0.25);
    fill.position.set(90, -40, 120);
    var target = new THREE.Object3D();
    rig.add(target);
    [key, rim, fill].forEach(function (l) { l.target = target; rig.add(l); });
    rig.add(hemi);

    /* ---------- orbits ---------- */
    var orbitDefs = [
      { r: 98, tilt: 66, roll: -24, period: 21, phase: 0.15, icons: [0, 3, 6] },
      { r: 108, tilt: 70, roll: 38, period: 24, phase: 1.9, icons: [1, 4, 7] },
      { r: 88, tilt: 62, roll: 96, period: 19, phase: 3.4, icons: [2, 5, 8] }
    ];
    var CHIP = 20.5;
    var chipTex = { light: [], dark: [] };
    var maxAniso = renderer && renderer.capabilities ? Math.min(8, renderer.capabilities.getMaxAnisotropy()) : 4;
    function makeTex(cv) {
      var t = new THREE.CanvasTexture(cv);
      t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
      t.generateMipmaps = true; t.anisotropy = maxAniso;
      return track(t);
    }
    ICONS.forEach(function (ic) {
      chipTex.light.push(makeTex(drawChip(ic, false, 256)));
      chipTex.dark.push(makeTex(drawChip(ic, true, 256)));
    });

    var lineVS = [
      'attribute float aAng;',
      'varying float vAng;',
      'varying float vDepth;',
      'void main(){',
      '  vAng = aAng;',
      '  vec4 mv = modelViewMatrix * vec4(position, 1.0);',
      '  vDepth = mv.z;',
      '  gl_Position = projectionMatrix * mv;',
      '}'
    ].join('\n');
    var lineFS = [
      'uniform vec3 uColor;',
      'uniform float uOpacity;',
      'uniform float uBase;',
      'uniform float uTrail;',
      'uniform vec3 uIcons;',
      'uniform float uReveal;',
      'uniform float uCenterDepth;',
      'uniform float uRadius;',
      'varying float vAng;',
      'varying float vDepth;',
      'const float TAU = 6.2831853;',
      'float tail(float ic){ if(ic < -50.0) return 0.0; float d = mod(ic - vAng, TAU); return exp(-d / 0.85); }',
      'void main(){',
      '  float a = uBase + uTrail * (tail(uIcons.x) + tail(uIcons.y) + tail(uIcons.z));',
      '  float front = clamp((vDepth - uCenterDepth) / uRadius * 0.5 + 0.5, 0.0, 1.0);',
      '  a *= mix(0.3, 1.0, front);',
      '  a *= smoothstep(uReveal * TAU, uReveal * TAU - 0.35, vAng);',
      '  gl_FragColor = vec4(uColor, a * uOpacity);',
      '}'
    ].join('\n');

    var orbits = orbitDefs.map(function (def, oi) {
      var plane = new THREE.Group();     // orientation of the orbit plane
      plane.rotation.order = 'ZXY';
      plane.rotation.z = def.roll * Math.PI / 180;
      plane.rotation.x = def.tilt * Math.PI / 180;
      var spin = new THREE.Group();      // expands in on appear
      plane.add(spin);
      atom.add(plane);

      var N = 220, pos = new Float32Array(N * 3), angs = new Float32Array(N);
      for (var k = 0; k < N; k++) {
        var a = k / (N - 1) * Math.PI * 2;
        pos[k * 3] = Math.cos(a) * def.r; pos[k * 3 + 1] = Math.sin(a) * def.r; pos[k * 3 + 2] = 0;
        angs[k] = a;
      }
      var lg = track(new THREE.BufferGeometry());
      lg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      lg.setAttribute('aAng', new THREE.BufferAttribute(angs, 1));
      var lm = track(new THREE.ShaderMaterial({
        vertexShader: lineVS, fragmentShader: lineFS, transparent: true, depthWrite: false, depthTest: true,
        uniforms: {
          uColor: { value: new THREE.Color(0x1E2D2D) }, uOpacity: { value: 0 }, uBase: { value: 0.16 }, uTrail: { value: 0.5 },
          uIcons: { value: new THREE.Vector3(-100, -100, -100) }, uReveal: { value: 1 }, uCenterDepth: { value: 0 }, uRadius: { value: def.r }
        }
      }));
      var line = new THREE.Line(lg, lm);
      line.renderOrder = 20;
      line.frustumCulled = false;
      spin.add(line);

      var chips = def.icons.map(function (iconIndex, j) {
        var mat = track(new THREE.SpriteMaterial({ map: chipTex.light[iconIndex], transparent: true, depthWrite: false, depthTest: true }));
        var sp = new THREE.Sprite(mat);
        sp.scale.set(CHIP, CHIP, 1);
        sp.renderOrder = 30;
        sp.userData = { iconIndex: iconIndex, offset: j / def.icons.length * Math.PI * 2, id: ICONS[iconIndex].id };
        spin.add(sp);
        return sp;
      });
      return { def: def, plane: plane, spin: spin, line: line, chips: chips, index: oi };
    });

    /* ---------- theme ---------- */
    var isDark = null;
    var themeK = { chipDim: 1, line: 0.055, trail: 0.18 };
    function setTheme(dark) {
      dark = !!dark;
      if (dark === isDark) return;
      isDark = dark;
      if (dark) {
        M.slab.color.set(0xD8D3CB); M.slab.envMapIntensity = 1.05; M.slab.roughness = 0.17;
        M.facet.color.set(0x162120);
        M.mountain.color.set(0xFFE3C2); M.mountain.envMapIntensity = 1.2; M.mountain.emissive.set(0x1C1006); M.mountain.userData.maxOp = 0.4;
        hemi.color.set(0xD9E2E0); hemi.groundColor.set(0x0E1514); hemi.intensity = 0.26;
        key.color.set(0xFFF6EA); key.intensity = 0.62;
        rim.color.set(0xE2C48A); rim.intensity = 0.9;
        fill.intensity = 0.1;
        themeK.line = 0.07; themeK.trail = 0.2;
      } else {
        M.slab.color.set(0xE4E9F0); M.slab.envMapIntensity = 1.25; M.slab.roughness = 0.15;
        M.facet.color.set(0x15201F);
        M.mountain.color.set(0xFFF4E6); M.mountain.envMapIntensity = 1.7; M.mountain.emissive.set(0x000000); M.mountain.userData.maxOp = 0.5;
        hemi.color.set(0xFFFFFF); hemi.groundColor.set(0x26302D); hemi.intensity = 0.3;
        key.color.set(0xFFF9F2); key.intensity = 0.64;
        rim.color.set(0xDDE7FF); rim.intensity = 0.55;
        fill.intensity = 0.12;
        themeK.line = 0.055; themeK.trail = 0.18;
      }
      orbits.forEach(function (o) {
        o.line.material.uniforms.uColor.value.set(dark ? 0xF2EFE8 : 0x1E2D2D);
        o.chips.forEach(function (sp) { sp.material.map = (dark ? chipTex.dark : chipTex.light)[sp.userData.iconIndex]; sp.material.needsUpdate = true; });
      });
    }
    setTheme(!!opts.dark);

    /* ---------- drag to turn the logo: up to a half turn each way, tilt limited so it never goes upside down ---------- */
    var drag = { active: false, yaw: 0, pitch: 0, vy: 0, vp: 0, idle: 0, lx: 0, ly: 0, lt: 0, touch: null };
    var curAppear = 0, camRef = null, hovering = false;
    var raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2();
    mountain.onBeforeRender = function (r, sc, cam) { camRef = cam; };
    var canvasEl = renderer && renderer.domElement;
    function hitLogo(cx, cy) {
      if (!canvasEl || !camRef || curAppear < 0.88 || !logo.visible) return false;
      var rc = canvasEl.getBoundingClientRect();
      if (!rc.width || !rc.height) return false;
      ndc.set(((cx - rc.left) / rc.width) * 2 - 1, -((cy - rc.top) / rc.height) * 2 + 1);
      raycaster.setFromCamera(ndc, camRef);
      return raycaster.intersectObjects([mountain, slab], false).length > 0;
    }
    function setCursor(c) { if (canvasEl) canvasEl.style.cursor = c; }
    function dragBy(dx, dy, ts, yawOnly) {
      var dts = Math.max(0.008, (ts - drag.lt) / 1000); drag.lt = ts;
      var ay = dx * 0.012, ap = yawOnly ? 0 : dy * 0.006;
      drag.yaw += ay; drag.pitch += ap; drag.idle = 0;
      drag.vy = drag.vy * 0.5 + (ay / dts) * 0.5; drag.vp = drag.vp * 0.5 + (ap / dts) * 0.5;
    }
    if (canvasEl && !opts.noDrag) {
      canvasEl.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'touch' || (e.pointerType === 'mouse' && e.button !== 0)) return;
        if (!hitLogo(e.clientX, e.clientY)) return;
        drag.active = true; drag.lx = e.clientX; drag.ly = e.clientY; drag.lt = e.timeStamp; drag.vy = drag.vp = 0;
        setCursor('grabbing');
      });
      window.addEventListener('pointermove', function (e) {
        if (e.pointerType === 'touch') return;
        if (drag.active) {
          dragBy(e.clientX - drag.lx, e.clientY - drag.ly, e.timeStamp, false);
          drag.lx = e.clientX; drag.ly = e.clientY;
        } else if (curAppear >= 0.88) {
          var h = hitLogo(e.clientX, e.clientY);
          if (h !== hovering) { hovering = h; setCursor(h ? 'grab' : ''); }
        } else if (hovering) { hovering = false; setCursor(''); }
      }, { passive: true });
      var endDrag = function () { if (drag.active) { drag.active = false; setCursor(hovering ? 'grab' : ''); } };
      window.addEventListener('pointerup', endDrag);
      window.addEventListener('pointercancel', endDrag);
      // touch: a sideways swipe that starts on the logo turns it; a vertical swipe still scrolls the page
      canvasEl.addEventListener('touchstart', function (e) {
        var t0 = e.touches[0];
        drag.touch = (e.touches.length === 1 && hitLogo(t0.clientX, t0.clientY)) ? { x: t0.clientX, y: t0.clientY, on: false } : null;
        if (drag.touch) { drag.lt = e.timeStamp; drag.vy = drag.vp = 0; }
      }, { passive: true });
      canvasEl.addEventListener('touchmove', function (e) {
        var d = drag.touch; if (!d) return;
        var t0 = e.touches[0], dx = t0.clientX - d.x, dy = t0.clientY - d.y;
        if (!d.on) {
          if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
          if (Math.abs(dx) < Math.abs(dy) * 1.1) { drag.touch = null; return; }
          d.on = true; drag.active = true;
        }
        e.preventDefault();
        dragBy(dx, 0, e.timeStamp, true);
        d.x = t0.clientX; d.y = t0.clientY;
      }, { passive: false });
      var endTouch = function () { drag.touch = null; drag.active = false; };
      canvasEl.addEventListener('touchend', endTouch);
      canvasEl.addEventListener('touchcancel', endTouch);
    }

    /* ---------- per-frame ---------- */
    var par = { x: 0, y: 0 }, lastT = null;
    var tmpV = new THREE.Vector3(), tmpC = new THREE.Vector3(), camInv = new THREE.Matrix4();
    var reduced = !!opts.reducedMotion;

    function update(timeMs, appear, dark) {
      if (dark !== undefined && dark !== null) setTheme(dark);
      appear = clamp01(appear === undefined ? 1 : appear);
      var t = (timeMs || 0) / 1000;
      var dt = lastT === null ? 0 : Math.min(0.1, Math.max(0, t - lastT));
      lastT = t;

      curAppear = appear;
      group.visible = appear > 0.001;
      if (!group.visible) return;

      // pointer parallax (damped, frame-rate independent)
      var px = 0, py = 0;
      if (pointer) { px = Math.max(-1, Math.min(1, pointer.x || 0)); py = Math.max(-1, Math.min(1, pointer.y || 0)); }
      var k = dt > 0 ? 1 - Math.exp(-dt * 3.2) : 1;
      par.x += (px - par.x) * k; par.y += (py - par.y) * k;

      var motion = reduced ? 0 : 1;
      // idle float + gentle tilt (base tilt shows the depth of the bevels)
      pivot.position.y = Math.sin(t * Math.PI * 2 / 7.5) * 1.6 * motion;
      pivot.rotation.x = -0.10 + Math.sin(t * Math.PI * 2 / 11) * 0.035 * motion - par.y * 0.12;
      pivot.rotation.y = 0.16 + Math.sin(t * Math.PI * 2 / 14) * 0.07 * motion + par.x * 0.2;
      pivot.rotation.z = Math.sin(t * Math.PI * 2 / 17) * 0.012 * motion;

      // drag-to-rotate: inertia after release, then a slow return to the resting pose
      if (!drag.active) {
        if (Math.abs(drag.vy) > 1e-4 || Math.abs(drag.vp) > 1e-4) {
          drag.yaw += drag.vy * dt; drag.pitch += drag.vp * dt;
          var fr = Math.exp(-dt * 3.6); drag.vy *= fr; drag.vp *= fr;
        } else drag.idle += dt;
        if (drag.idle > 3.2) {
          var kb = 1 - Math.exp(-dt * 1.4);
          drag.yaw += (0 - drag.yaw) * kb; drag.pitch += (0 - drag.pitch) * kb;
        }
      }
      drag.yaw = Math.max(-Math.PI, Math.min(Math.PI, drag.yaw));
      drag.pitch = Math.max(-0.5, Math.min(0.5, drag.pitch));
      spin.rotation.y = drag.yaw; spin.rotation.x = drag.pitch;

      // entrance: logo first, orbits slightly after
      var la = easeOutCubic(range(appear, 0.0, 0.62));
      var ls = lerp(0.85, 1, easeOutQuint(range(appear, 0.0, 0.7)));
      logo.scale.setScalar(ls);
      logo.position.z = lerp(-26, 0, easeOutCubic(range(appear, 0, 0.75)));
      logo.rotation.y = lerp(-0.32, 0, easeInOut(range(appear, 0, 0.8)));
      logoMats.forEach(function (m) { m.opacity = la * (m.userData.maxOp || 1); });
      shMat.opacity = la * (isDark ? 0.5 : 0.24);
      logo.visible = la > 0.001;

      // depth reference for line fading (view space of the group origin)
      var cam = null;
      group.updateMatrixWorld(true);

      var revBase = t * (reduced ? 0.3 : 1);
      orbits.forEach(function (o, oi) {
        var d = o.def;
        var oa = easeOutCubic(range(appear, 0.32 + oi * 0.08, 0.82 + oi * 0.06));
        o.spin.scale.setScalar(lerp(0.78, 1, easeOutQuint(range(appear, 0.3 + oi * 0.08, 0.95))));
        o.plane.visible = oa > 0.001;
        // slow precession of each orbit plane
        o.plane.rotation.z = (d.roll * Math.PI / 180) + Math.sin(t * Math.PI * 2 / (90 + oi * 23)) * 0.08 * motion;

        var base = d.phase + revBase * Math.PI * 2 / d.period;
        var u = o.line.material.uniforms;
        u.uOpacity.value = oa;
        u.uBase.value = themeK.line;
        u.uTrail.value = themeK.trail;
        u.uReveal.value = 1.06 * easeInOut(range(appear, 0.32 + oi * 0.08, 0.9 + oi * 0.03)) + 0.0;
        var icA = [-100, -100, -100];

        o.chips.forEach(function (sp, j) {
          var a = base + sp.userData.offset;
          var wrapped = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
          icA[j] = wrapped;
          sp.position.set(Math.cos(a) * d.r, Math.sin(a) * d.r, 0);
          // chips pop in one after another
          var ci = range(appear, 0.45 + oi * 0.07 + j * 0.05, 0.8 + oi * 0.06 + j * 0.05);
          var pop = easeOutBack(ci);
          // depth cue: chips behind the logo are smaller and softer
          sp.getWorldPosition(tmpV);
          group.worldToLocal(tmpV);
          var front = clamp01(tmpV.z / d.r * 0.5 + 0.5);
          var sc = CHIP * pop * lerp(0.86, 1.06, front);
          sp.scale.set(sc, sc, 1);
          var dim = lerp(0.84, 1, front);
          sp.material.color.setRGB(dim, dim, dim);
          sp.material.opacity = clamp01(ci * 1.6) * lerp(0.62, 1, front);
          sp.visible = ci > 0.001;
        });
        u.uIcons.value.set(icA[0], icA[1], icA[2]);
      });
    }

    // fade the orbit lines towards the back relative to the group centre, using the camera at render time
    orbits.forEach(function (o) {
      o.line.onBeforeRender = function (r, scene, camera) {
        tmpC.setFromMatrixPosition(group.matrixWorld).applyMatrix4(camera.matrixWorldInverse);
        var ws = new THREE.Vector3(); group.getWorldScale(ws);
        o.line.material.uniforms.uCenterDepth.value = tmpC.z;
        o.line.material.uniforms.uRadius.value = o.def.r * ws.x * o.spin.scale.x;
      };
    });

    function dispose() {
      if (group.parent) group.parent.remove(group);
      disposeList.forEach(function (d) { if (d && d.dispose) d.dispose(); });
      disposeList.length = 0;
      if (envRT) { envRT.dispose(); envRT = null; }
    }

    update(0, opts.appear === undefined ? 0 : opts.appear, !!opts.dark);

    return {
      group: group,
      update: update,
      setTheme: setTheme,
      dispose: dispose,
      // extras for tuning
      icons: ICONS.map(function (i) { return i.id; }),
      logoTopZ: MOUNTAIN_TOP,
      setReducedMotion: function (v) { reduced = !!v; },
      isDragging: function () { return drag.active; }
    };
  }

  window.SindyanHero3D = { create: create, LOGO_PATHS: { outer: LOGO.outer, sky: LOGO.sky, facet: LOGO.facet } };
})();
