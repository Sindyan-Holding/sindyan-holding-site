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

  // Traced from assets/brand/sindyan-logo.png (viewBox 0 0 1484 1484).
  // Slab: rounded square r=240. Ring: rounded square inset 40, r=200.
  var LOGO = {
    size: 1484,
    slabRadius: 240,
    ringInset: 40,
    ringRadius: 200,
    mountain: 'M1444 993.5C1434 985.9 1410.6 976 1398.3 969.6L1229 883.6C1208.4 873 1187 863.6 1166.9 852.1C1163.5 850.1 1160.2 847.8 1157.3 845.1C1152.2 840.4 1148 834.5 1145.2 828.2C1138.6 813.1 1123.6 759.3 1117.5 739.8L1039.1 487L1012.6 401.4C1008.9 389.4 1005.5 377.2 1001.3 365.3C999.9 361.2 998.1 357.4 995.5 353.8C991.7 348.4 986.6 343.8 980.8 340.6C968.9 334 896.9 312 878.3 305.9C859.3 299.6 823.2 286 805.6 282.3C800 281.1 794.3 280.7 788.6 281.2C780.7 281.9 772.9 284.4 765.9 288.3C752.7 295.7 711.5 332.3 697 344.4C658.9 376 607.9 413.9 577.3 451.4C562.6 469.3 549.8 489 539.5 509.8C523.9 541.2 506 590.3 492.3 624.4L397.4 859.7C385.5 888.7 375.8 921.3 357.9 947.3C352.4 955.2 346.3 962.7 339.5 969.5C330.1 978.9 319.8 987.6 310.1 996.6L251.1 1050.5C181.1 1115.1 110.2 1178.7 40 1244L40 1244A200 200 0 0 0 240 1444L1244 1444A200 200 0 0 0 1444 1244Z',
    facet: 'M1348.9 1000.9L1348.7 1001.9C1348 1003.4 1347 1003.5 1345.6 1003.9C1344.6 1004.2 978.3 949.9 950.3 943.6C936.1 940.4 922.3 935.2 909.5 928.3C896.1 921.1 883.6 911.9 872.8 901.2C857.9 886.5 846 868.7 833.3 852.2L787 792.2C773.6 774.9 759.1 758.1 750.1 738C742.9 722 738.8 704.4 738.1 686.8C737.2 662.8 742.8 636.4 745.8 612.4L758.7 510.5C761.5 488.1 774.3 374.3 777.9 362.1C779.8 355.7 783.5 350 788.6 345.7C794.4 340.7 801.8 337.8 809.4 337.6L812.4 337.7L820.2 339C844.7 345.9 881.4 359.6 906.7 368.3C921.3 373.3 945.5 379.9 958.5 385.8C960.6 386.8 962.5 388 964.1 389.8C965.7 391.6 966.5 393.7 967.3 395.9C972 408.9 975.2 422.7 979.1 436L1001.4 511.4L1076.6 766.2L1094.7 827.3C1097.3 836.5 1099.6 846 1103 854.9C1105.9 862.4 1110.2 869.3 1115.6 875.1C1119.7 879.5 1124.5 883.3 1129.6 886.3C1152.1 899.5 1176.4 910 1199.6 921.9L1335.3 990.9C1338.2 992.4 1346.6 995.6 1348.2 998.1C1348.9 999.1 1348.6 999.9 1348.9 1000.9Z'
  };

  // Category icons (24x24 stroke paths) in category order, from assets/content/data.json.
  var ICONS = [
    { id: 'manufacturing', icon: 'factory', paths: ['M2 21V10.5l6 3.2V10.5l6 3.2V3h5v18H2Z M4.5 16h2.5v2.5H4.5Z M9.5 16H12v2.5H9.5Z M15.25 16h2.5v2.5h-2.5Z'] },
    { id: 'education', icon: 'graduation-cap', paths: ['M5 13.18v4L12 21l7-3.82v-4L12 17l-7-3.82z M12 3L1 9l11 6 9-4.91V17h2V9L12 3z'] },
    { id: 'entrepreneurship', icon: 'rocket', paths: ['M12 2.5c2.9 2.3 4.4 5.6 4.4 9.6V16H7.6v-3.9c0-4 1.5-7.3 4.4-9.6Z M12 7.2a1.9 1.9 0 1 0 0 3.8a1.9 1.9 0 1 0 0-3.8Z M7.6 11.6 4.6 14.8V19l3-1.8Z M16.4 11.6l3 3.2V19l-3-1.8Z M9.8 17.2h4.4L12 21.8Z'] },
    { id: 'technology', icon: 'cpu', paths: ['M15 9H9v6h6V9zm-2 4h-2v-2h2v2zm8-2V9h-2V7c0-1.1-.9-2-2-2h-2V3h-2v2h-2V3H9v2H7c-1.1 0-2 .9-2 2v2H3v2h2v2H3v2h2v2c0 1.1.9 2 2 2h2v2h2v-2h2v2h2v-2h2c1.1 0 2-.9 2-2v-2h2v-2h-2v-2h2zm-4 6H7V7h10v10z'] },
    { id: 'human-capital', icon: 'users', paths: ['M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5c-1.66 0-3 1.34-3 3s1.34 3 3 3zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5C6.34 5 5 6.34 5 8s1.34 3 3 3zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5c0-2.33-4.67-3.5-7-3.5zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5z'] },
    { id: 'hospitality', icon: 'concierge-bell', paths: ['M2 17h20v2H2z M13.84 7.79c.1-.24.16-.51.16-.79 0-1.1-.9-2-2-2s-2 .9-2 2c0 .28.06.55.16.79C6.25 8.6 3.27 11.93 3 16h18c-.27-4.07-3.25-7.4-7.16-8.21z'] },
    { id: 'investment', icon: 'trending-up', paths: ['M16 6l2.29 2.29-4.88 4.88-4-4L2 16.59 3.41 18l6-6 4 4 6.3-6.29L22 12V6z'] }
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
    g.strokeStyle = dark ? 'rgba(201,169,110,0.95)' : 'rgba(168,139,90,0.75)';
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
        '  vec3 top = vec3(0.92,0.92,0.90);',
        '  vec3 hor = vec3(0.42,0.41,0.38);',
        '  vec3 bot = vec3(0.05,0.06,0.06);',
        '  vec3 c = y > 0.0 ? mix(hor, top, smoothstep(0.0, 0.9, y)) : mix(hor, bot, smoothstep(0.0, 0.55, -y));',
        // keep the direction the flat faces mirror (toward the viewer) calm and dim
        '  float front = smoothstep(0.55, 1.0, vDir.z);',
        '  c *= mix(1.0, 0.45, front);',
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
    function toWorld(p) { return new THREE.Vector2((p[0] - LOGO.size / 2) * S, (LOGO.size / 2 - p[1]) * S); }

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
    var M = {
      slab: track(new THREE.MeshPhysicalMaterial({ color: 0x1E2D2D, roughness: 0.46, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.2, envMap: envMap, envMapIntensity: 1.0 })),
      facet: track(new THREE.MeshPhysicalMaterial({ color: 0x15201F, roughness: 0.72, metalness: 0.0, clearcoat: 0.35, clearcoatRoughness: 0.5, envMap: envMap, envMapIntensity: 0.6 })),
      ring: track(new THREE.MeshPhysicalMaterial({ color: 0x31413F, roughness: 0.3, metalness: 0.35, clearcoat: 1.0, clearcoatRoughness: 0.12, envMap: envMap, envMapIntensity: 1.2 })),
      mountain: track(new THREE.MeshPhysicalMaterial({ color: 0xEDEAE3, roughness: 0.36, metalness: 0.0, clearcoat: 0.6, clearcoatRoughness: 0.22, envMap: envMap, envMapIntensity: 0.9 }))
    };
    var logoMats = [M.slab, M.facet, M.ring, M.mountain];
    logoMats.forEach(function (m) { m.transparent = true; m.opacity = 1; m.depthWrite = true; });

    /* ---------- slab ---------- */
    var SLAB_DEPTH = 4.6, SLAB_BEVEL = 2.2;
    var slabShape = new THREE.Shape(roundedRectPoints(WIDTH / 2, LOGO.slabRadius * S, 14).map(function (p) { return new THREE.Vector2(p[0], p[1]); }));
    var slabGeo = track(new THREE.ExtrudeGeometry(slabShape, {
      depth: SLAB_DEPTH, bevelEnabled: true, bevelThickness: SLAB_BEVEL, bevelSize: SLAB_BEVEL, bevelOffset: -SLAB_BEVEL, bevelSegments: 6, curveSegments: 1
    }));
    slabGeo.translate(0, 0, -(SLAB_DEPTH + SLAB_BEVEL));      // front cap at z = 0
    smoothNormals(THREE, slabGeo, 42);
    var slab = new THREE.Mesh(slabGeo, M.slab); slab.renderOrder = 10;
    logo.add(slab);

    /* ---------- inner ring (raised hairline rim) ---------- */
    var ringHalf = (LOGO.size / 2 - LOGO.ringInset) * S, ringR = LOGO.ringRadius * S, RW = 0.55;
    var ringShape = new THREE.Shape(roundedRectPoints(ringHalf + RW, ringR + RW, 18).map(function (p) { return new THREE.Vector2(p[0], p[1]); }));
    ringShape.holes.push(new THREE.Path(roundedRectPoints(ringHalf - RW, ringR - RW, 18).map(function (p) { return new THREE.Vector2(p[0], p[1]); })));
    var RING_BEVEL = 0.32;
    var ringGeo = track(new THREE.ExtrudeGeometry(ringShape, {
      depth: 0.4, bevelEnabled: true, bevelThickness: RING_BEVEL, bevelSize: RING_BEVEL, bevelOffset: -RING_BEVEL, bevelSegments: 4, curveSegments: 1
    }));
    ringGeo.translate(0, 0, -0.35);
    smoothNormals(THREE, ringGeo, 50);
    var ring = new THREE.Mesh(ringGeo, M.ring); ring.renderOrder = 11;
    logo.add(ring);

    /* ---------- mountain (with the facet cut through it) ---------- */
    var mPolys = parsePathToPolylines(LOGO.mountain, 7);
    var fPolys = parsePathToPolylines(LOGO.facet, 5);
    var mountainShape = new THREE.Shape(mPolys[0].map(toWorld));
    var facetPts = fPolys[0].map(toWorld);
    mountainShape.holes.push(new THREE.Path(facetPts));
    var M_DEPTH = 3.3, M_BEVEL_T = 1.5, M_BEVEL_S = 0.95;
    var mountainGeo = track(new THREE.ExtrudeGeometry(mountainShape, {
      depth: M_DEPTH, bevelEnabled: true, bevelThickness: M_BEVEL_T, bevelSize: M_BEVEL_S, bevelOffset: -M_BEVEL_S, bevelSegments: 6, curveSegments: 1
    }));
    mountainGeo.translate(0, 0, -0.25);
    smoothNormals(THREE, mountainGeo, 46);
    var mountain = new THREE.Mesh(mountainGeo, M.mountain); mountain.renderOrder = 13;
    logo.add(mountain);

    // facet floor: a matte cut sitting a hair above the slab face
    var facetGeo = track(new THREE.ShapeGeometry(new THREE.Shape(facetPts)));
    facetGeo.translate(0, 0, 0.03);
    var facet = new THREE.Mesh(facetGeo, M.facet); facet.renderOrder = 12;
    logo.add(facet);

    var MOUNTAIN_TOP = M_DEPTH - 0.25 + M_BEVEL_T;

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
    logo.add(shadow);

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
      { r: 108, tilt: 70, roll: 38, period: 24, phase: 1.9, icons: [1, 4] },
      { r: 88, tilt: 62, roll: 96, period: 19, phase: 3.4, icons: [2, 5] }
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
        M.slab.color.set(0x1E2D2D); M.slab.envMapIntensity = 0.8; M.slab.roughness = 0.42;
        M.facet.color.set(0x162120);
        M.ring.color.set(0xB8975C); M.ring.metalness = 0.95; M.ring.roughness = 0.34; M.ring.envMapIntensity = 0.75;
        M.mountain.color.set(0xE8E9E5); M.mountain.envMapIntensity = 0.5; M.mountain.emissive.set(0x242421);
        hemi.color.set(0xD9E2E0); hemi.groundColor.set(0x0E1514); hemi.intensity = 0.26;
        key.color.set(0xFFF6EA); key.intensity = 0.62;
        rim.color.set(0xE2C48A); rim.intensity = 0.9;
        fill.intensity = 0.1;
        themeK.line = 0.07; themeK.trail = 0.2;
      } else {
        M.slab.color.set(0x1E2D2D); M.slab.envMapIntensity = 0.9; M.slab.roughness = 0.44;
        M.facet.color.set(0x15201F);
        M.ring.color.set(0x56645F); M.ring.metalness = 0.6; M.ring.roughness = 0.24; M.ring.envMapIntensity = 1.3;
        M.mountain.color.set(0xEEF1F0); M.mountain.envMapIntensity = 0.5; M.mountain.emissive.set(0x1C1C1A);
        hemi.color.set(0xFFFFFF); hemi.groundColor.set(0x26302D); hemi.intensity = 0.3;
        key.color.set(0xFFF9F2); key.intensity = 0.64;
        rim.color.set(0xDDE7FF); rim.intensity = 0.55;
        fill.intensity = 0.12;
        themeK.line = 0.055; themeK.trail = 0.18;
      }
      orbits.forEach(function (o) {
        o.line.material.uniforms.uColor.value.set(dark ? 0xC9A96E : 0x1E2D2D);
        o.chips.forEach(function (sp) { sp.material.map = (dark ? chipTex.dark : chipTex.light)[sp.userData.iconIndex]; sp.material.needsUpdate = true; });
      });
    }
    setTheme(!!opts.dark);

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

      // entrance: logo first, orbits slightly after
      var la = easeOutCubic(range(appear, 0.0, 0.62));
      var ls = lerp(0.85, 1, easeOutQuint(range(appear, 0.0, 0.7)));
      logo.scale.setScalar(ls);
      logo.position.z = lerp(-26, 0, easeOutCubic(range(appear, 0, 0.75)));
      logo.rotation.y = lerp(-0.32, 0, easeInOut(range(appear, 0, 0.8)));
      logoMats.forEach(function (m) { m.opacity = la; });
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
      setReducedMotion: function (v) { reduced = !!v; }
    };
  }

  window.SindyanHero3D = { create: create, LOGO_PATHS: { mountain: LOGO.mountain, facet: LOGO.facet } };
})();
