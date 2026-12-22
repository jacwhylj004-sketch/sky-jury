/* Sky Jury: the animal that walks into the scene. Each one is drawn here in code, facing left, standing on
 * (0, 0) with "up" as negative y, about 30 units tall; sky.js scales and places it.
 *   fox: clear days      sheep: cloudy or foggy days   duck: rainy days
 *   frog: rainy nights and thunder   hedgehog: dry nights   penguin: snow
 */
(function (root) {
  "use strict";

  function pick(scene) {
    if (scene.kind === "snow") return "penguin";
    if (scene.storm || (scene.kind === "rain" && scene.night)) return "frog";
    if (scene.kind === "rain") return "duck";
    if (scene.night) return "hedgehog";
    if (scene.kind === "clear") return "fox";
    return "sheep";
  }
  // how each one moves: walking speed (units a second), steps a second, and whether it hops
  var GAIT = { fox: { v: 26, f: 2.6 }, sheep: { v: 16, f: 1.8 }, duck: { v: 14, f: 3.2 }, frog: { v: 22, f: 1.4, hop: true }, hedgehog: { v: 12, f: 5 }, penguin: { v: 11, f: 2.4 } };

  function ell(g, x, y, rx, ry, rot, fill) { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, 6.283); g.fill(); }
  function circ(g, x, y, r, fill) { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); }
  /*
   * 1.9: the animals are painted like small wildlife illustrations. Each one is built from a few parts (body, head,
   * tail, flipper...) that are painted once, hair by hair, on their own small canvases and then only moved and turned
   * from picture to picture, so the detail costs next to nothing while the animal walks. Legs are drawn afresh each time.
   */
  var parts = {}, partsKey = "", K = 4, NIGHT = false, sd = 1;
  function rnd() { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }
  function col(hex, n) { // [r, g, b], darkened at night
    var v = parseInt(hex.slice(1), 16), r = v >> 16, g = (v >> 8) & 255, b = v & 255;
    return n ? [r * 0.5 + 10, g * 0.5 + 14, b * 0.5 + 28] : [r, g, b];
  }
  function css(c, f, a) { // f: 1 as it is, below 1 darker, above 1 lighter
    f = f == null ? 1 : f;
    var q = c.map(function (v) { return Math.round(f <= 1 ? v * f : v + (255 - v) * (f - 1)); });
    return a == null ? "rgb(" + q.join(",") + ")" : "rgba(" + q.join(",") + "," + a + ")";
  }
  function lerp(a, b, f) { return a + (b - a) * f; }
  function mixc(a, b, f) { return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)]; }
  function ramp(cols, f) { // a colour part of the way down a list of colours
    f = Math.max(0, Math.min(0.9999, f)) * (cols.length - 1);
    return mixc(cols[Math.floor(f)], cols[Math.floor(f) + 1], f % 1);
  }
  /** A smooth closed outline through the points. */
  function blob(g, p) {
    var n = p.length;
    g.beginPath(); g.moveTo(p[0][0], p[0][1]);
    for (var i = 0; i < n; i++) {
      var a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], d = p[(i + 2) % n];
      g.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
    }
    g.closePath();
  }
  function box(p) {
    var x = p.map(function (q) { return q[0]; }), y = p.map(function (q) { return q[1]; });
    return [Math.min.apply(0, x), Math.min.apply(0, y), Math.max.apply(0, x), Math.max.apply(0, y)];
  }
  function vgrad(g, y0, y1, cols) {
    var l = g.createLinearGradient(0, y0, 0, y1);
    cols.forEach(function (c, i) { l.addColorStop(i / (cols.length - 1), css(c)); });
    return l;
  }
  /**
   * A furry (or feathered) shape: coloured from top to bottom, covered in fine hairs that lie along o.dir, with a soft
   * hairy edge. o: { cols, n hairs, len, w, dir (angle or function), v (how much the hairs vary), edge (hair length) }
   */
  function furry(g, p, o) {
    var b = box(p), h = b[3] - b[1], w = b[2] - b[0], i, x, y, a, l;
    var dir = typeof o.dir === "function" ? o.dir : function () { return o.dir || 0; }, v = o.v == null ? 0.16 : o.v;
    g.lineCap = "round";
    if (o.edge) for (i = 0; i < p.length; i++) { // hairs over the edge
      var q = p[(i + 1) % p.length], m = p[i], d = Math.hypot(q[0] - m[0], q[1] - m[1]) || 1, nx = (q[1] - m[1]) / d, ny = -(q[0] - m[0]) / d;
      if (o.ccw) { nx = -nx; ny = -ny; }
      for (var j = 0; j < d * 4; j++) {
        var f = rnd(); x = lerp(m[0], q[0], f); y = lerp(m[1], q[1], f); a = dir(x, y); l = o.edge * (0.5 + rnd() * 0.7);
        if (LIVE && rnd() < (o.live == null ? 0.32 : o.live) * (ny < 0.25 ? 1 : 0.35)) { // 1.11: this hair moves in the wind
          var lc = css(ramp(o.cols, Math.round((y - b[1]) / h * 4) / 4), [0.9, 1.05, 1.18][Math.floor(rnd() * 3)]);
          liveHair(x - nx * 0.6, y - ny * 0.6, (nx * 0.55 + Math.cos(a) * 0.8) * l * 1.08 + nx * 0.6, (ny * 0.55 + Math.sin(a) * 0.8) * l * 1.08 + ny * 0.6, [[0, 1, lc, (o.w || 0.4) * 1.1]], o.stiff || 1);
          continue;
        }
        g.strokeStyle = css(ramp(o.cols, (y - b[1]) / h), 0.85 + rnd() * 0.3); g.lineWidth = (o.w || 0.4) * 1.1;
        g.beginPath(); g.moveTo(x - nx * 0.6, y - ny * 0.6); g.lineTo(x + (nx * 0.55 + Math.cos(a) * 0.8) * l, y + (ny * 0.55 + Math.sin(a) * 0.8) * l); g.stroke();
      }
    }
    blob(g, p); g.fillStyle = vgrad(g, b[1], b[3], o.cols); g.fill();
    g.save(); blob(g, p); g.clip();
    for (i = 0; i < o.n; i++) {
      x = b[0] + rnd() * w; y = b[1] + rnd() * h; a = dir(x, y) + (rnd() - 0.5) * 0.5; l = o.len * (0.6 + rnd() * 0.8);
      g.strokeStyle = css(ramp(o.cols, (y - b[1]) / h), 1 + (rnd() - 0.5) * 2 * v, 0.75); g.lineWidth = (o.w || 0.4) * (0.6 + rnd() * 0.7);
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5 - 0.12, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    g.restore();
  }
  /** Soft light (or shade) laid over what is painted already, inside an oval. */
  function glow(g, x, y, rx, ry, c, a) {
    g.save(); g.globalCompositeOperation = "source-atop"; g.translate(x, y); g.scale(rx, ry);
    var r = g.createRadialGradient(0, 0, 0, 0, 0, 1); r.addColorStop(0, "rgba(" + c + "," + a + ")"); r.addColorStop(1, "rgba(" + c + ",0)");
    g.fillStyle = r; g.beginPath(); g.arc(0, 0, 1, 0, 6.283); g.fill(); g.restore();
  }
  /**
   * Gives a finished part its form: light from above, shade underneath, and soft shading just inside its outline so it
   * looks round. Done once per part, because the blur is far too slow to repeat for every picture.
   */
  function form(c, g, b) {
    var w = c.width, h = c.height, x = g.createLinearGradient(0, b[1], 0, b[3]);
    x.addColorStop(0, NIGHT ? "rgba(170,190,255,.10)" : "rgba(255,248,225,.26)"); x.addColorStop(0.5, "rgba(255,255,255,0)"); x.addColorStop(1, "rgba(10,14,30,.26)");
    g.globalAlpha = 1; g.globalCompositeOperation = "source-atop"; g.fillStyle = x; g.fillRect(b[0], b[1], b[2] - b[0], b[3] - b[1]);
    var s = document.createElement("canvas"), e; s.width = w; s.height = h; e = s.getContext("2d");
    e.fillStyle = NIGHT ? "rgb(4,8,20)" : "rgb(30,18,12)"; e.fillRect(0, 0, w, h);
    e.globalCompositeOperation = "destination-out"; e.filter = "blur(" + Math.max(1, K * 1.1).toFixed(1) + "px)"; e.drawImage(c, 0, 0);
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = NIGHT ? 0.32 : 0.4; g.drawImage(s, 0, 0);
    g.globalAlpha = 1; g.globalCompositeOperation = "source-over";
  }
  /** One part, painted once: b is its box [x0, y0, x1, y1] round its own joint at (0, 0). */
  function part(name, b, paint) {
    var p = parts[name];
    if (!p) {
      p = parts[name] = { b: b, c: document.createElement("canvas") };
      p.c.width = Math.ceil((b[2] - b[0]) * K); p.c.height = Math.ceil((b[3] - b[1]) * K);
      var g = p.c.getContext("2d"); g.setTransform(K, 0, 0, K, -b[0] * K, -b[1] * K);
      sd = 7919 + name.length * 131 + name.charCodeAt(0) * 17;
      LIVE = []; paint(g); form(p.c, g, b);
      p.live = groupLive(LIVE); LIVE = null;
    }
    return p;
  }
  /*
   * 1.11: hair, feathers, wool and spines that move in the wind. While a part is painted, some of the hairs on its
   * outline (mostly the ones on top, where the wind catches them) are kept back and drawn afresh in every picture,
   * bent the way the wind blows (left to right, as the clouds go) and fluttering faster and further as it gets
   * stronger. There is always a little movement, even in a calm. WIND is set by the walker before each picture.
   */
  var LIVE = null, WIND = { f: 0.2, gust: 1, t: 0 };
  function liveHair(x, y, dx, dy, segs, stiff) {
    LIVE.push({ x: x, y: y, a: Math.atan2(dy, dx), l: Math.hypot(dx, dy), ph: rnd() * 6.283, k: stiff, segs: segs });
  }
  function groupLive(list) {
    if (!list || !list.length) return null;
    var groups = {}, order = [];
    list.forEach(function (h, i) {
      h.segs.forEach(function (sg) {
        var key = sg[2] + "|" + sg[3].toFixed(2);
        if (!groups[key]) { groups[key] = { c: sg[2], w: sg[3], list: [] }; order.push(key); }
        groups[key].list.push([i, sg[0], sg[1]]);
      });
    });
    return { hairs: list, groups: order.map(function (k) { return groups[k]; }), ex: new Float32Array(list.length), ey: new Float32Array(list.length) };
  }
  function drawLive(g, lv) {
    var w = WIND, t = w.t, bend = (0.12 + w.f * 0.75) * w.gust, fl = (0.1 + w.f * 0.38) * (0.6 + 0.4 * w.gust), sp = 4 + w.f * 9, H = lv.hairs;
    for (var i = 0; i < H.length; i++) {
      var h = H[i], a = h.a + (Math.sin(-h.a) * bend + Math.sin(t * sp + h.ph) * fl) * h.k;
      lv.ex[i] = Math.cos(a) * h.l; lv.ey[i] = Math.sin(a) * h.l;
    }
    g.lineCap = "round";
    lv.groups.forEach(function (gr) {
      g.strokeStyle = gr.c; g.lineWidth = gr.w; g.beginPath();
      for (var j = 0; j < gr.list.length; j++) {
        var e = gr.list[j], hh = H[e[0]];
        g.moveTo(hh.x + lv.ex[e[0]] * e[1], hh.y + lv.ey[e[0]] * e[1]); g.lineTo(hh.x + lv.ex[e[0]] * e[2], hh.y + lv.ey[e[0]] * e[2]);
      }
      g.stroke();
    });
  }
  function put(g, p, x, y, rot, sx) {
    g.save(); g.translate(x, y); if (rot) g.rotate(rot); if (sx) g.scale(sx, sx);
    g.drawImage(p.c, p.b[0], p.b[1], p.c.width / K, p.c.height / K);
    if (p.live) drawLive(g, p.live);
    g.restore();
  }
  /** A limb through the joints j = [[x, y, half-width], ...], filled with one colour or gradient. */
  function limb(g, j, fill) {
    g.fillStyle = fill;
    for (var i = 0; i < j.length; i++) {
      g.beginPath(); g.arc(j[i][0], j[i][1], j[i][2], 0, 6.283); g.fill();
      if (!i) continue;
      var a = j[i - 1], b = j[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / d, ny = -(b[0] - a[0]) / d;
      g.beginPath(); g.moveTo(a[0] + nx * a[2], a[1] + ny * a[2]); g.lineTo(b[0] + nx * b[2], b[1] + ny * b[2]);
      g.lineTo(b[0] - nx * b[2], b[1] - ny * b[2]); g.lineTo(a[0] - nx * a[2], a[1] - ny * a[2]); g.closePath(); g.fill();
    }
  }
  /** Where a foot is in its step: swept back on the ground, then lifted and brought forward. */
  function step(st, off, reach, up) {
    if (!st.walking) return [0, 0];
    var p = st.phase + off; return [Math.sin(p) * reach, -Math.max(0, -Math.cos(p)) * up];
  }
  // o: { top (height of the joint), w: [shoulder, knee, ankle], fill, paw (colour), pawR }
  function foreLeg(g, x, f, o) {
    var fx = x + f[0], fy = f[1] - o.pawR * 0.6;
    limb(g, [[x, o.top, o.w[0]], [x + f[0] * 0.42 + f[1] * 0.5 - 0.2, o.top * 0.48 + f[1] * 0.3, o.w[1]], [fx + 0.3, fy - 1.6, o.w[2]], [fx, fy, o.w[2]]], o.fill);
    ell(g, fx - o.pawR * 0.5, fy + 0.1, o.pawR * 1.25, o.pawR * 0.62, 0, o.paw);
  }
  function hindLeg(g, x, f, o) { // knee forward, hock back
    var fx = x + f[0], fy = f[1] - o.pawR * 0.6;
    limb(g, [[x + 0.5, o.top - 1, o.w[0] * 1.5], [x - 0.5 + f[0] * 0.35, o.top * 0.64 + f[1] * 0.3, o.w[0] * 0.85], [x + 1.7 + f[0] * 0.75, o.top * 0.35 + f[1] * 0.6, o.w[1] * 0.85], [fx + 0.6, fy - 1, o.w[2]], [fx, fy, o.w[2]]], o.fill);
    ell(g, fx - o.pawR * 0.5, fy + 0.1, o.pawR * 1.25, o.pawR * 0.62, 0, o.paw);
  }
  /** An eye with a coloured iris, a dark rim, a wet highlight and a lid. pup: [width, height] of the pupil. */
  function realEye(g, x, y, r, iris, pup, st, lid) {
    if (st.blink) {
      circ(g, x, y, r * 1.05, lid); g.strokeStyle = "rgba(20,12,8,.9)"; g.lineWidth = r * 0.35; g.lineCap = "round";
      g.beginPath(); g.moveTo(x - r, y + r * 0.1); g.quadraticCurveTo(x, y + r * 0.6, x + r, y); g.stroke(); return;
    }
    circ(g, x, y, r * 1.25, "rgba(18,11,8,.95)");
    var i = g.createRadialGradient(x, y + r * 0.3, r * 0.1, x, y, r); i.addColorStop(0, css(iris, 1.25)); i.addColorStop(1, css(iris, 0.55));
    circ(g, x, y, r * 0.92, i); ell(g, x, y, r * pup[0], r * pup[1], 0, "#0c0908");
    circ(g, x - r * 0.35, y - r * 0.4, r * 0.28, st.night ? "rgba(190,208,245,.9)" : "rgba(255,255,255,.95)");
  }

  // st: { walking, phase (radians of the step cycle), t (seconds), blink, night }
  var DRAW = {
    fox: function (g, st) {
      var n = st.night, red = col("#cf6a2a", n), deep = col("#9c4517", n), pale = col("#e89350", n), white = col("#f4ece0", n), dark = col("#2a1a13", n);
      var bob = st.walking ? Math.abs(Math.sin(st.phase)) * 0.8 : Math.sin(st.t * 1.4) * 0.2, wag = st.walking ? Math.sin(st.phase) * 0.07 : Math.sin(st.t * 1.1) * 0.06;
      var tail = part("tail", [-6, -10, 34, 12], function (c) {
        var o = [[-2, -2.2], [5, -4.4], [13, -5.8], [21, -4.6], [27.5, -0.6], [29.5, 2.6], [25, 4.6], [17, 5], [8, 3.6], [0, 2.4]];
        furry(c, o, { cols: [red, red, deep], n: 900, len: 4, dir: 0.08, edge: 2.4, w: 0.45, v: 0.24 });
        furry(c, [[21.5, -3.6], [26, -1.8], [30.5, 2.8], [26, 4.8], [21, 4.8], [22.8, 1]], { cols: [white, white, mixc(white, deep, 0.25)], n: 220, len: 3.4, dir: 0.2, edge: 2.4, w: 0.45, v: 0.1 });
        glow(c, 12, 5, 16, 4, "60,20,5", 0.4);
      });
      var body = part("body", [-24, -38, 26, -6], function (c) {
        var o = [[-14, -32], [-9, -29], [-2, -26.8], [6, -26.4], [13, -26.2], [18.3, -23.2], [19.6, -18.5], [17.6, -14], [12, -14.2], [6, -15.4], [0, -14.8], [-6, -12.8], [-11, -13.2], [-14.5, -17], [-17.5, -22], [-19, -27]];
        furry(c, o, { cols: [deep, red, red, pale], n: 1500, len: 2.6, dir: function (x, y) { return x < -9 ? 0.9 : 0.12 + (y + 20) * 0.02; }, edge: 1.1, w: 0.38, v: 0.22 });
        furry(c, [[-19, -26.5], [-15.5, -24.5], [-12.6, -19.5], [-9.6, -14.6], [-9, -12.8], [-12, -13], [-15, -17.2], [-18, -22]], { cols: [white, white, mixc(white, pale, 0.2)], n: 330, len: 2.6, dir: 1.15, edge: 1.3, w: 0.4, v: 0.1 });
        glow(c, 1, -14, 17, 3.4, "245,225,200", 0.55); glow(c, 14, -19, 6, 7, "120,45,10", 0.22); glow(c, -9, -19, 4, 8, "90,35,10", 0.22); glow(c, 2, -26, 15, 3, "255,205,150", 0.25);
      });
      var head = part("head", [-20, -20, 12, 12], function (c) {
        furry(c, [[-4.6, -4.4], [-4.2, -9.5], [-2.8, -13.6], [-0.8, -9.6], [0.4, -4.8]], { cols: [dark, deep, deep], n: 80, len: 2, dir: -1.6, w: 0.35, edge: 0.5 }); // far ear
        var o = [[7, 2.2], [3.5, 6.4], [-1.5, 7.4], [-6, 4.8], [-10, 3.4], [-14, 2.5], [-15.2, 1], [-13.6, -0.3], [-9.4, -1.5], [-5.8, -3.4], [-2.6, -5.8], [2.6, -6], [6.4, -2.8]];
        furry(c, o, { cols: [red, red, pale], n: 700, len: 1.9, dir: function (x) { return x < -5 ? 0.1 : 0.5; }, edge: 0.9, w: 0.32, v: 0.2 });
        furry(c, [[-14.6, 1.4], [-10.5, 0.9], [-6.6, 1.7], [-2.6, 1.6], [1.4, 3.4], [2.4, 6.8], [-1.5, 7.4], [-6, 4.8], [-10, 3.4], [-13.8, 2.5]], { cols: [white, white, mixc(white, pale, 0.25)], n: 260, len: 1.8, dir: 0.45, edge: 0.9, w: 0.32, v: 0.08 });
        furry(c, [[-0.6, -4.6], [0.4, -10], [2.8, -15.6], [5, -9.6], [6.4, -3], [3, -2.6]], { cols: [dark, red, red], n: 170, len: 2.2, dir: -1.5, edge: 0.6, w: 0.34 }); // near ear
        furry(c, [[0.9, -5], [1.5, -9.6], [2.7, -13], [3.8, -9], [4.2, -4.6]], { cols: [dark, mixc(dark, white, 0.45), white], n: 90, len: 2.4, dir: -1.4, w: 0.3, v: 0.2 });
        glow(c, -8.6, 0.4, 3.4, 1.3, "70,30,12", 0.4); glow(c, 1.5, -2.6, 5, 4, "255,190,130", 0.22);
        ell(c, -14.7, 0.7, 1.35, 1.1, 0.2, css(dark, 0.6)); ell(c, -15, 0.25, 0.5, 0.25, 0.2, "rgba(255,255,255,.55)");
        c.strokeStyle = css(dark, 0.8, 0.85); c.lineWidth = 0.35; c.beginPath(); c.moveTo(-14.3, 1.7); c.quadraticCurveTo(-11.5, 3, -7.6, 2.7); c.stroke();
        c.strokeStyle = css(dark, 1, 0.45); c.lineWidth = 0.14;
        for (var i = 0; i < 5; i++) { c.beginPath(); c.moveTo(-11.5 + i * 0.4, 1.4 + i * 0.2); c.quadraticCurveTo(-9, 2 + i * 0.9, -5.5 + i * 0.3, 1.6 + i * 1.5); c.stroke(); }
      });
      var legG = vgrad(g, -16, 0, [red, red, mixc(red, dark, 0.75), dark, dark]), farG = vgrad(g, -16, 0, [deep, deep, mixc(deep, dark, 0.8), dark, dark]);
      var F = { top: -15, w: [2.3, 1.25, 0.95], fill: farG, paw: css(dark, 0.8), pawR: 1.35 }, N = { top: -15, w: [2.7, 1.4, 1.05], fill: legG, paw: css(dark), pawR: 1.5 };
      foreLeg(g, -7.4, step(st, 3.14, 6, 2.4), F); hindLeg(g, 12.2, step(st, 0, 6, 2.4), F);
      put(g, tail, 17.6, -21.5 - bob, 0.5 + wag - (0.03 + WIND.f * 0.16) * WIND.gust + Math.sin(WIND.t * (2 + WIND.f * 5)) * WIND.f * 0.05);
      hindLeg(g, 14.6, step(st, 3.14, 6, 2.4), N); foreLeg(g, -10.4, step(st, 0, 6, 2.4), N);
      put(g, body, 0, -bob); // the coat hangs over the tops of the legs
      var hy = -32 - bob + (st.walking ? 0 : Math.sin(st.t * 0.6) * 0.5), hr = st.walking ? 0 : Math.sin(st.t * 0.45) * 0.05;
      g.save(); g.translate(-16, hy); g.rotate(hr); put(g, head, 0, 0);
      realEye(g, -4.8, -0.9, 1.05, col("#c98a2c", n), [0.36, 0.7], st, css(red)); g.restore();
    },
    sheep: function (g, st) {
      var n = st.night, wool = col("#efe9da", n), woolS = col("#a99f8b", n), face = col("#2c2725", n), hoof = col("#171311", n);
      var bob = st.walking ? Math.abs(Math.sin(st.phase)) * 0.7 : Math.sin(st.t * 1.2) * 0.15;
      var graze = st.walking ? 0 : Math.max(0, Math.min(1, Math.sin(st.t * 0.4) * 1.6)); // head down to eat now and then
      function curls(c, list) { // tight woolly curls, each lit from above
        list.forEach(function (q) {
          var x = q[0], y = q[1], r = q[2], cc = ramp([woolS, wool, wool], q[3]), i;
          var rg = c.createRadialGradient(x - r * 0.3, y - r * 0.45, r * 0.1, x, y, r * 1.15); rg.addColorStop(0, css(cc, 1.3)); rg.addColorStop(0.65, css(cc)); rg.addColorStop(1, css(cc, 0.76));
          circ(c, x, y, r, rg);
          c.lineWidth = 0.26; c.lineCap = "round";
          for (i = 0; i < 3; i++) { var a = rnd() * 6.283, rr = r * (0.3 + i * 0.22); c.strokeStyle = css(cc, i % 2 ? 1.35 : 0.78, 0.6); c.beginPath(); c.arc(x, y, rr, a, a + 2 + rnd() * 1.6); c.stroke(); }
        });
      }
      var body = part("body", [-22, -38, 26, -4], function (c) {
        var list = [], o = [[-13, -26], [-7, -31], [2, -32.4], [11, -31], [17.4, -26], [19, -19.5], [16.4, -13], [9, -10.4], [0, -9.8], [-8, -10.6], [-13.6, -14.4], [-15.4, -20]], i, x, y;
        blob(c, o); c.fillStyle = vgrad(c, -32, -10, [wool, mixc(wool, woolS, 0.4), woolS]); c.fill();
        for (i = 0; i < 420; i++) {
          var a = rnd() * 6.283, d = Math.sqrt(rnd()); x = 2 + Math.cos(a) * d * 16.6; y = -21 + Math.sin(a) * d * 10.6;
          list.push([x, y, 1.5 + rnd() * 1.1, Math.max(0, Math.min(1, (-y - 9) / 20 + (rnd() - 0.5) * 0.25))]);
        }
        list.sort(function (p, q) { return q[1] - p[1]; }); // lower ones first, so the upper wool overlaps them
        curls(c, list);
        glow(c, 2, -9.5, 18, 7, "50,42,40", 0.42); glow(c, -2, -29, 14, 6, "255,252,240", 0.35);
        if (LIVE) for (i = 0; i < 110; i++) { // 1.11: loose wisps of wool along the top of the fleece that lift in the wind
          var aa = Math.PI + rnd() * Math.PI, xx = 2 + Math.cos(aa) * 16.4, yy = -21 + Math.sin(aa) * 10.8, ln = 1 + rnd() * 1.4, an = aa + (rnd() - 0.5) * 0.9;
          liveHair(xx, yy, Math.cos(an) * ln, Math.sin(an) * ln, [[0, 1, css(ramp([woolS, wool, wool], 0.8), [0.95, 1.1, 1.25][Math.floor(rnd() * 3)]), 0.55]], 0.8);
        }
      });
      var clump = part("clump", [-7, -7, 7, 7], function (c) {
        var list = [];
        for (var i = 0; i < 46; i++) { var a = rnd() * 6.283, d = Math.sqrt(rnd()) * 4.7, y = Math.sin(a) * d; list.push([Math.cos(a) * d, y, 1.2 + rnd() * 0.8, Math.max(0, Math.min(1, 0.55 - y / 9))]); }
        list.sort(function (p, q) { return q[1] - p[1]; }); curls(c, list);
      });
      var head = part("head", [-14, -10, 12, 12], function (c) {
        furry(c, [[2, -3.4], [6, -4.4], [9.8, -2.2], [8.4, -0.6], [4.4, -0.8]], { cols: [face, face, hoof], n: 70, len: 1.6, dir: 0.2, w: 0.3, edge: 0.4 }); // ear
        furry(c, [[4.6, -0.6], [3, 3], [-0.8, 4.6], [-4.8, 6.2], [-8, 6.8], [-9.8, 5.2], [-9, 2.6], [-5.6, -1.4], [-2, -4.4], [1.8, -4.8]], { cols: [mixc(face, wool, 0.14), face, hoof], n: 420, len: 1.3, dir: 2.3, w: 0.28, edge: 0.35, v: 0.2 });
        glow(c, -4, -1.6, 4, 2.4, "150,135,125", 0.4); glow(c, -8.4, 4.6, 2, 1.6, "120,100,95", 0.45);
        ell(c, -9, 4.5, 0.55, 0.32, 0.9, "#0b0908"); c.strokeStyle = "rgba(8,6,5,.8)"; c.lineWidth = 0.3; c.beginPath(); c.moveTo(-9, 6); c.quadraticCurveTo(-7, 5.6, -5.2, 5.4); c.stroke();
      });
      var lf = vgrad(g, -12, 0, [face, face, hoof]);
      var F = { top: -12, w: [1.9, 1.1, 0.95], fill: css(hoof), paw: css(hoof, 0.8), pawR: 1.2 }, N = { top: -12, w: [2.1, 1.25, 1.05], fill: lf, paw: css(hoof), pawR: 1.3 };
      foreLeg(g, -6, step(st, 3.14, 3.6, 1.6), F); hindLeg(g, 11, step(st, 0, 3.6, 1.6), F);
      foreLeg(g, -9, step(st, 0, 3.6, 1.6), N); hindLeg(g, 13.6, step(st, 3.14, 3.6, 1.6), N);
      var hx = -17.5 - graze * 1.5, hy = -27 - bob + graze * 17;
      for (var i = 0; i < 5; i++) put(g, clump, lerp(-10, hx + 4.5, i / 4), lerp(-22 - bob, hy + 0.5, i / 4), 0, 1 - i * 0.07); // woolly neck
      put(g, body, 0, -bob);
      g.save(); g.translate(hx, hy); g.rotate(-graze * 0.35 + (st.walking ? Math.sin(st.phase) * 0.04 : graze * Math.sin(st.t * 7) * 0.03)); put(g, head, 0, 0);
      put(g, clump, 2.8, -4.2, 0.4, 0.62); // the woolly top of its head
      realEye(g, -2.6, -1.3, 0.95, col("#c9a659", n), [0.75, 0.3], st, css(face)); g.restore();
    },
    duck: function (g, st) {
      var n = st.night, grey = col("#b9b2a6", n), greyD = col("#7f776b", n), brown = col("#6b3f2a", n), brownD = col("#45261a", n), green = col("#146b43", n), greenD = col("#07301f", n), bill = col("#d9b23a", n), feet = col("#e07b25", n), black = col("#1b1c1e", n), white = col("#f3f0e8", n), wing = col("#8a7a68", n);
      var body = part("body", [-18, -24, 28, 0], function (c) {
        var i, r, x, y;
        furry(c, [[12, -15.6], [18, -18.4], [24.4, -20], [22, -16.4], [18, -12], [12, -9]], { cols: [white, white, grey], n: 120, len: 3, dir: -0.35, w: 0.35, edge: 0.5, v: 0.1 }); // tail
        furry(c, [[12, -16.4], [17, -17.6], [19.4, -21], [20.6, -18], [18, -14.6], [15, -9.6], [12, -8]], { cols: [black, black, black], n: 90, len: 2, dir: -0.4, w: 0.35, edge: 0.4 });
        var o = [[-15, -13.6], [-13.6, -18], [-9, -19.6], [-2, -18.8], [6, -18.2], [13, -16.6], [16.4, -13.4], [14, -9], [8, -5.8], [0, -4.4], [-7.6, -5.2], [-13, -8.6]];
        furry(c, o, { cols: [greyD, grey, mixc(grey, white, 0.5), grey], n: 500, len: 1.6, dir: 0.05, w: 0.3, v: 0.1, edge: 0.4 });
        c.save(); blob(c, o); c.clip(); c.lineWidth = 0.17; // the fine wavy lines on a mallard's flanks
        for (y = -13; y < -4; y += 0.62) { c.strokeStyle = css(greyD, 0.85, 0.36); c.beginPath(); for (x = -8; x < 16; x += 0.5) c.lineTo(x, y + Math.sin(x * 2.1 + y * 3) * 0.2 - x * 0.03); c.stroke(); }
        c.restore();
        furry(c, [[-15, -13.6], [-13.6, -18], [-9.4, -19.6], [-6, -17.6], [-5, -12.6], [-6.6, -7.4], [-9, -5.6], [-13, -8.6]], { cols: [brown, brown, brownD], n: 420, len: 1.3, dir: 0.5, w: 0.32, edge: 0.6, v: 0.22 });
        var W = [[-5, -16.6], [2, -18], [9, -17.4], [15, -15], [19, -13.6], [14, -11.6], [7, -10], [0, -10.2], [-4.6, -12.6]];
        furry(c, W, { cols: [mixc(wing, black, 0.25), wing, mixc(wing, white, 0.2)], n: 300, len: 2, dir: 0.12, w: 0.3, edge: 0.3, v: 0.14 });
        c.save(); blob(c, W); c.clip(); // wing feathers in overlapping rows
        for (r = 0; r < 4; r++) for (i = 0; i < 9; i++) {
          x = -4 + i * 2.1 + r * 0.8; y = -16.4 + r * 1.55 + i * 0.12;
          c.strokeStyle = css(black, 1, 0.42); c.lineWidth = 0.26; c.beginPath(); c.ellipse(x, y, 1.5, 0.95, 0.15, -1.1, 1.5); c.stroke();
          c.strokeStyle = css(white, 1, 0.3); c.beginPath(); c.ellipse(x - 0.2, y, 1.45, 0.9, 0.15, -1, 1.3); c.stroke();
        }
        c.restore();
        // the blue wing patch, edged black and white
        [[white, 0, 0.36], [black, 0.4, 0.36], [col("#2f57c4", n), 0.75, 1.3], [black, 2.05, 0.36], [white, 2.4, 0.36]].forEach(function (q) { c.fillStyle = css(q[0]); c.save(); c.translate(3, -12.8 + q[1]); c.rotate(0.03); c.fillRect(0, 0, 6.4, q[2]); c.restore(); });
        glow(c, 5, -11.6, 4, 1.2, "150,200,255", 0.35);
        c.lineCap = "round";
        for (i = 0; i < 4; i++) { c.strokeStyle = css(black, 1 + i * 0.05); c.lineWidth = 0.8 - i * 0.1; c.beginPath(); c.moveTo(10 + i, -12.4 + i * 0.5); c.lineTo(19.4 - i * 0.9, -14.2 + i * 0.8); c.stroke(); } // wing tips
        glow(c, 1, -4.6, 15, 4, "40,30,30", 0.4); glow(c, -10, -16, 4, 3.4, "210,140,100", 0.3); glow(c, 2, -17.6, 12, 2, "255,250,235", 0.25);
      });
      var head = part("head", [-20, -20, 9, 7], function (c) {
        blob(c, [[-7, -11.8], [-10, -10.6], [-13.6, -9.3], [-15.8, -8.7], [-16.2, -7.7], [-14.6, -7.2], [-11, -7.5], [-7, -7.6]]);
        c.fillStyle = vgrad(c, -12, -7, [mixc(bill, white, 0.25), bill, mixc(bill, brown, 0.45)]); c.fill();
        c.strokeStyle = css(brownD, 1, 0.7); c.lineWidth = 0.28; c.beginPath(); c.moveTo(-15.6, -8); c.quadraticCurveTo(-11, -8.1, -7.4, -8.7); c.stroke();
        ell(c, -10, -9.7, 0.6, 0.22, 0.35, css(brownD)); ell(c, -15.7, -8.3, 0.55, 0.4, 0.3, css(black));
        var o = [[-5.8, 2.6], [-5.2, -3.6], [-7.4, -7], [-8.6, -10], [-6.8, -13.2], [-2.6, -14.9], [2, -13], [4, -8], [3.4, -2.6], [4.2, 2.6]];
        furry(c, o, { cols: [mixc(green, white, 0.1), green, green, greenD], n: 800, len: 1.1, dir: function (x, y) { return y < -7 ? 0.7 : 1.45; }, w: 0.28, edge: 0.4, v: 0.26 });
        glow(c, -1.6, -11.8, 4, 2.6, "120,240,170", 0.5); glow(c, 1.6, -6, 2, 4, "90,80,220", 0.4); glow(c, -4.6, -8, 2.6, 2, "0,20,10", 0.4);
        furry(c, [[-5.9, 1.2], [-1, 2.2], [4.3, 1.2], [4.6, 2.7], [-1, 3.8], [-6.2, 2.7]], { cols: [white, white], n: 60, len: 0.9, dir: 1.4, w: 0.3, edge: 0.4, v: 0.06 }); // white collar
      });
      function foot(x, off, f) { // an orange leg and webbed foot
        var s = step(st, off, 2.6, 1.8), k = x + s[0], y = s[1] - 0.6, cc = css(feet, f);
        limb(g, [[x, -6, 1.1], [k + 0.6, y - 2, 0.65], [k, y, 0.7]], cc);
        g.fillStyle = cc; g.beginPath(); g.moveTo(k + 0.8, y - 0.3); g.lineTo(k - 5, y + 0.1); g.quadraticCurveTo(k - 4.2, y + 0.5, k - 4.4, y + 0.9); g.quadraticCurveTo(k - 3, y + 0.8, k - 2.6, y + 1.3); g.lineTo(k + 1, y + 0.6); g.closePath(); g.fill();
        g.strokeStyle = css(feet, f * 0.65); g.lineWidth = 0.25; g.beginPath(); g.moveTo(k, y); g.lineTo(k - 4.6, y + 0.3); g.moveTo(k, y); g.lineTo(k - 3, y + 1); g.stroke();
      }
      g.save(); g.rotate(st.walking ? Math.sin(st.phase) * 0.06 : Math.sin(st.t * 0.8) * 0.015);
      foot(4, 3.14, 0.7);
      var dip = st.walking ? Math.sin(st.phase * 2) * 0.5 : Math.max(0, Math.sin(st.t * 0.7 - 1)) * 1.4;
      foot(0.4, 0, 1); put(g, body, 0, 0);
      g.save(); g.translate(-8.6 - dip * 0.3, -18.6 + dip); g.rotate(st.walking ? 0 : Math.sin(st.t * 0.5) * 0.05); put(g, head, 0, 0);
      realEye(g, -4.6, -10.6, 0.8, col("#5a3516", n), [0.6, 0.6], st, css(green)); g.restore();
      g.restore();
    },
    frog: function (g, st) {
      var n = st.night, skin = col("#5fa63a", n), skinL = col("#93c94f", n), skinD = col("#2f6424", n), belly = col("#e6e6b8", n), spot = col("#2b4a1c", n), h = st.hop || 0;
      function spots(c, list) { list.forEach(function (s) { ell(c, s[0], s[1], s[2] * 1.15, s[2] * 0.85, s[3], css(skinL, 1, 0.45)); ell(c, s[0], s[1], s[2] * 0.85, s[2] * 0.6, s[3], css(spot, 1, 0.8)); }); }
      function wet(c, x, y, l, a) { c.strokeStyle = "rgba(255,255,255," + (n ? 0.3 : 0.6) + ")"; c.lineCap = "round"; c.lineWidth = 0.4; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + l / 2, y - 0.5 + a / 2, x + l, y + a); c.stroke(); }
      var body = part("body", [-20, -22, 18, 2], function (c) {
        var o = [[-15.6, -10.4], [-13.6, -13.2], [-9, -15.4], [-3, -15.8], [3, -14.2], [8.4, -11], [12.4, -6.6], [12, -3], [7, -1.8], [0, -1.8], [-5.6, -2.6], [-10, -5], [-13.6, -7.6]];
        blob(c, o); c.fillStyle = vgrad(c, -16, -1.6, [skinL, skin, skin, skinD]); c.fill();
        c.save(); blob(c, o); c.clip();
        blob(c, [[-15.4, -9.6], [-10, -9], [-5, -7.4], [-1, -4.4], [1, -1], [-8, 0], [-16, -5]]); c.fillStyle = vgrad(c, -10, -1.6, [mixc(belly, skinL, 0.35), belly, mixc(belly, skinD, 0.35)]); c.fill();
        for (var i = 0; i < 260; i++) circ(c, -14 + rnd() * 26, -16 + rnd() * 14, 0.14 + rnd() * 0.24, rnd() < 0.5 ? css(skinD, 1, 0.3) : css(skinL, 1.2, 0.3)); // bumpy skin
        c.restore();
        c.strokeStyle = css(skinL, 1.15, 0.8); c.lineWidth = 0.7; c.lineCap = "round"; c.beginPath(); c.moveTo(-5, -13.6); c.quadraticCurveTo(3, -13, 10, -7.4); c.stroke(); // ridge along the back
        spots(c, [[0, -11.4, 1.5, 0.3], [4.6, -9.6, 1.3, 0.5], [-3, -10, 1, 0.1], [8, -7.2, 1.1, 0.6], [2, -8, 0.9, 0.2], [3, -13, 0.7, 0.4]]);
        circ(c, -4.6, -11.2, 1.25, css(skinD, 1, 0.35)); circ(c, -4.7, -11.3, 0.85, css(skin, 1.08, 0.7)); // eardrum
        c.strokeStyle = css(spot, 0.8, 0.9); c.lineWidth = 0.42; c.beginPath(); c.moveTo(-15.4, -10); c.quadraticCurveTo(-11, -8.6, -6.2, -9.4); c.stroke();
        ell(c, -14.6, -11.2, 0.28, 0.2, 0, css(spot));
        glow(c, 1, -2, 13, 3.4, "10,30,10", 0.45); glow(c, -2, -14.6, 9, 2.4, "240,255,200", 0.4); wet(c, -1, -14.6, 5, 0.9); wet(c, -12.8, -12.6, 2.4, -1);
      });
      function between(a, b) { return a.map(function (p, i) { return [lerp(p[0], b[i][0], h), lerp(p[1], b[i][1], h), p[2]]; }); } // sitting to stretched
      function toes(x, y, l, cc) { g.strokeStyle = cc; g.lineCap = "round"; g.lineWidth = 0.75; for (var i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(x, y); g.lineTo(x - l, y + i * 0.65 + 0.2); g.stroke(); circ(g, x - l, y + i * 0.65 + 0.2, 0.5, cc); } }
      function hind(dx, f) {
        var j = between([[9 + dx, -6, 3.5], [0.8 + dx, -5, 2.3], [10.4 + dx, -1.8, 1.2], [4 + dx, -0.8, 0.8]], [[8 + dx, -7, 2.9], [14.5 + dx, -6, 2.1], [20.5 + dx, -3.4, 1.2], [25 + dx, -1.4, 0.8]]);
        limb(g, j.slice(1), css(skinD, f)); toes(j[3][0], j[3][1], lerp(4, -4, h), css(skinD, f));
        limb(g, j.slice(0, 2), vgrad(g, j[0][1] - 4, j[0][1] + 4, [mixc(skinL, skin, 0.5), skin, skinD].map(function (c) { return c.map(function (v) { return v * f; }); })));
        if (f === 1) for (var i = 0; i < 3; i++) { var q = 0.2 + i * 0.3; ell(g, lerp(j[0][0], j[1][0], q), lerp(j[0][1], j[1][1], q) - 0.6, 0.6, 1.9 - i * 0.3, 0.25, css(spot, 1, 0.6)); } // bars across the thigh
      }
      function fore(dx, f) { var j = between([[-6 + dx, -6, 1.7], [-4 + dx, -3.4, 1.15], [-7 + dx, -0.8, 0.8]], [[-6 + dx, -7, 1.6], [-9 + dx, -5, 1.1], [-13 + dx, -4, 0.8]]); limb(g, j, css(skin, f)); toes(j[2][0], j[2][1], 2.4, css(skin, f)); }
      hind(1.6, 0.7); fore(-3, 0.7);
      g.save(); g.translate(0, -h * 1.5); g.rotate(-h * 0.22);
      circ(g, -11.6, -15, 1.8, css(skinD)); // the far eye, just showing
      put(g, body, 0, 0);
      if (!h) { var p = Math.max(0, Math.sin(st.t * 4)); ell(g, -10.4, -5.9, 3.4 + p * 0.5, 1.9 + p * 0.8, 0.45, css(belly, 1.1, 0.75)); } // throat
      circ(g, -8.4, -15.3, 2.75, css(skin)); ell(g, -8.6, -16.7, 2, 1, -0.15, css(skinL, 1.1, 0.6)); realEye(g, -8.7, -15.3, 1.75, col("#d9a92f", n), [0.72, 0.36], st, css(skin));
      g.restore(); fore(0, 1); hind(0, 1);
    },
    hedgehog: function (g, st) {
      var n = st.night, base = col("#33241a", n), cream = col("#e6d2ac", n), tip = col("#4a3322", n), coat = col("#b08d68", n), pale = col("#d8bd97", n), dark = col("#17100d", n);
      var bob = st.walking ? Math.abs(Math.sin(st.phase)) * 0.5 : Math.sin(st.t * 1.6) * 0.15;
      var body = part("body", [-18, -26, 26, 2], function (c) {
        furry(c, [[-9, -9], [0, -8], [10, -7.6], [16.4, -6.4], [16, -3.2], [10, -1.4], [0, -1.2], [-8, -2]], { cols: [coat, coat, mixc(coat, base, 0.5)], n: 420, len: 2, dir: 0.7, w: 0.32, edge: 1, v: 0.25 }); // furry skirt
        blob(c, [[-10, -9.6], [-7.6, -14.4], [-1.6, -18], [5.4, -18.4], [12, -15.6], [16.4, -10.4], [17, -5.6], [12, -4], [2, -4.4], [-5, -5.4]]); c.fillStyle = vgrad(c, -18, -4, [tip, base, base]); c.fill();
        var Q = [], i;
        for (i = 0; i < 1000; i++) { var a = 3 + rnd() * 3.6, d = Math.sqrt(rnd()), x = 3.6 + Math.cos(a) * d * 13, y = -5.6 + Math.sin(a) * d * 12.2; if (y < -4.6 || x > 8) Q.push([x, Math.min(y, -4.2), d]); }
        Q.sort(function (p, q) { return q[0] - p[0] - (q[1] - p[1]) * 0.3; }); // from the tail forward, like roof tiles
        c.lineCap = "round";
        Q.forEach(function (q) { // each quill: dark root, cream middle, dark band, pale tip, leaning back
          var out = Math.atan2((q[1] + 4) / 12, (q[0] - 3) / 13), a = Math.atan2(Math.sin(out) * q[2] * 1.1 - 0.34, Math.cos(out) * q[2] * 1.1 + 0.94) + (rnd() - 0.5) * 0.5, l = 3 + rnd() * 1.6, dx = Math.cos(a) * l, dy = Math.sin(a) * l, f = 0.75 + rnd() * 0.45;
          var QS = [[0, 0.4, base, 0.5], [0.35, 0.78, cream, 0.44], [0.74, 0.92, tip, 0.34], [0.9, 1, cream, 0.2]];
          if (LIVE && q[2] > 0.82 && rnd() < 0.5) { // 1.11: the outermost spines sway a little in the wind (they are stiff)
            var fq = [0.75, 0.95, 1.15][Math.floor(rnd() * 3)];
            liveHair(q[0], q[1], dx, dy, QS.map(function (s) { return [s[0], s[1], css(s[2], fq), s[3]]; }), 0.3);
            return;
          }
          QS.forEach(function (s) { c.strokeStyle = css(s[2], f); c.lineWidth = s[3]; c.beginPath(); c.moveTo(q[0] + dx * s[0], q[1] + dy * s[0]); c.lineTo(q[0] + dx * s[1], q[1] + dy * s[1]); c.stroke(); });;
        });
        glow(c, 5, -4, 14, 5, "10,6,4", 0.45); glow(c, 1, -18, 12, 5, n ? "170,195,255" : "255,240,205", 0.28);
      });
      var head = part("head", [-16, -9, 8, 8], function (c) {
        furry(c, [[4.6, 3], [0, 4.2], [-5, 3.4], [-9, 1.9], [-12, 0.7], [-11.6, -0.6], [-8.6, -0.7], [-4.4, -2.6], [-0.6, -5], [4, -5.4]], { cols: [coat, pale, mixc(coat, base, 0.3)], n: 520, len: 1.7, dir: function (x) { return x < -5 ? 0.15 : 0.45; }, w: 0.3, edge: 0.7, v: 0.22 });
        glow(c, -5.4, -1.4, 3.4, 1.6, "50,30,18", 0.5); glow(c, -1, 2.4, 4, 2, "255,235,205", 0.25);
        circ(c, 1.4, -3.6, 1.75, css(coat, 0.7)); circ(c, 1.2, -3.4, 1.15, css(mixc(coat, col("#c98b78", n), 0.5), 0.85)); // ear
        c.strokeStyle = css(dark, 1, 0.8); c.lineWidth = 0.3; c.lineCap = "round"; c.beginPath(); c.moveTo(-11, 0.9); c.quadraticCurveTo(-8.4, 1.6, -6, 1.2); c.stroke();
        c.strokeStyle = css(pale, 1.2, 0.5); c.lineWidth = 0.13;
        for (var i = 0; i < 6; i++) { c.beginPath(); c.moveTo(-9 + i * 0.4, 0.4); c.quadraticCurveTo(-8, 2 + i * 0.3, -6.4 + i * 0.6, 3.2 + i * 0.3); c.stroke(); }
      });
      function paw(x, off, f) {
        var s = step(st, off, 2.4, 1), cc = css(mixc(coat, dark, 0.55), f), k = x + s[0], y = s[1];
        limb(g, [[x, -3.6, 1.5], [k, y - 0.7, 0.95]], cc); ell(g, k - 0.8, y - 0.4, 1.5, 0.6, 0, cc);
        g.strokeStyle = css(pale, f, 0.8); g.lineWidth = 0.22; g.beginPath(); for (var i = 0; i < 3; i++) { g.moveTo(k - 1.8, y - 0.6 + i * 0.25); g.lineTo(k - 2.7, y - 0.3 + i * 0.22); } g.stroke();
      }
      paw(-4.4, 3.14, 0.65); paw(8, 0, 0.65);
      var sniff = st.walking ? 0 : Math.sin(st.t * 9) * 0.35 * (Math.sin(st.t * 0.9) > 0.3 ? 1 : 0);
      g.save(); g.translate(-8.6, -5.6 - bob); g.rotate(st.walking ? 0 : Math.sin(st.t * 0.9) * 0.08); put(g, head, 0, 0);
      circ(g, -12.2, -0.5 + sniff, 1.05, css(dark)); circ(g, -12.5, -0.85 + sniff, 0.3, "rgba(255,255,255,.6)");
      realEye(g, -4, -1.7, 0.85, dark, [0.8, 0.8], st, css(coat)); g.restore();
      put(g, body, 0, -bob); paw(-6.6, 0, 1); paw(10.4, 3.14, 1);
    },
    penguin: function (g, st) {
      var n = st.night, black = col("#171a22", n), back = col("#46536a", n), white = col("#fbfaf5", n), dim = col("#c3ccda", n), gold = col("#f3a31c", n), lemon = col("#fbe7a0", n), bill = col("#ee7f45", n), sole = col("#2b2a2e", n);
      var body = part("body", [-18, -42, 16, 2], function (c) {
        furry(c, [[8, -7], [11.6, -3.4], [13, -0.8], [9, -1], [5, -2.4]], { cols: [black, black], n: 60, len: 2, dir: 0.8, w: 0.35, edge: 0.5 }); // tail
        furry(c, [[3, -31.4], [5.6, -28], [9.4, -21], [11, -12.6], [10, -5], [6, -1.4], [0, -0.7], [-6, -1.6], [-9.6, -5.6], [-11, -12.6], [-10, -20], [-7.4, -26.4], [-3.6, -30.5]], { cols: [black, back, back, black], n: 1100, len: 1.5, dir: 1.45, w: 0.3, edge: 0.4, v: 0.2 });
        furry(c, [[0, -26], [2.4, -20], [3.8, -12], [3, -4.6], [0, -0.9], [-6, -1.6], [-9.6, -5.6], [-11, -12.6], [-10, -20], [-7.4, -26.2], [-4, -30]], { cols: [lemon, white, white, white, dim], n: 700, len: 1.4, dir: 1.6, w: 0.28, v: 0.06, edge: 0.3 });
        glow(c, 2.6, -13, 3.4, 13, "90,110,150", 0.4); glow(c, -3.6, -28, 5, 4.4, "250,190,50", 0.6); glow(c, -5, -14, 5, 9, "255,255,255", 0.5); glow(c, 0, -0.6, 10, 5, "70,85,120", 0.4);
        c.strokeStyle = css(black, 1, 0.8); c.lineWidth = 0.7; c.lineCap = "round"; c.beginPath(); c.moveTo(1.4, -25); c.quadraticCurveTo(4.4, -16, 3.6, -7); c.stroke(); // the dark line down its side
        furry(c, [[-0.4, -26.6], [-3.8, -28.4], [-7.2, -30.6], [-8.9, -33.6], [-7.6, -36.8], [-3.6, -38.8], [0.8, -37.8], [3.6, -34.4], [4.2, -30], [2.8, -26.6]], { cols: [mixc(black, back, 0.35), black, black], n: 420, len: 1.1, dir: 0.9, w: 0.28, edge: 0.35, v: 0.3 });
        furry(c, [[-0.6, -33.6], [1.6, -33], [2.6, -30], [1.4, -26.8], [-2, -25.4], [-3.6, -27], [-1, -28.6], [-0.4, -31]], { cols: [gold, gold, lemon], n: 160, len: 1.1, dir: 1.9, w: 0.28, edge: 0.5, v: 0.12 }); // golden ear patch
        glow(c, -3.6, -37, 4, 2.2, "150,175,220", 0.4);
        blob(c, [[-8, -34.9], [-11.6, -34.8], [-15.4, -33.4], [-16.6, -32.2], [-14.6, -32.4], [-11.4, -33], [-7.8, -32.6]]); c.fillStyle = css(black, 0.9); c.fill();
        c.strokeStyle = css(bill); c.lineWidth = 0.7; c.beginPath(); c.moveTo(-8.6, -33); c.quadraticCurveTo(-12, -33.3, -14.8, -32.7); c.stroke();
        c.strokeStyle = "rgba(255,255,255,.35)"; c.lineWidth = 0.3; c.beginPath(); c.moveTo(-9, -34.5); c.lineTo(-13.6, -33.8); c.stroke();
      });
      var flip = part("flip", [-5, -4, 6, 20], function (c) {
        furry(c, [[-2, -1.6], [1.4, -2], [3.2, 3], [3.4, 9], [2, 14.6], [0.4, 17.2], [-0.8, 14], [-2, 8], [-2.8, 2.6]], { cols: [back, back, black], n: 320, len: 1.4, dir: 1.55, w: 0.28, edge: 0.3, v: 0.2 });
        glow(c, -0.6, 5, 1.8, 7, "160,185,225", 0.35); c.strokeStyle = css(white, 1, 0.75); c.lineWidth = 0.35; c.beginPath(); c.moveTo(-2.7, 3); c.quadraticCurveTo(-1.8, 10, 0.2, 16.6); c.stroke();
      });
      var lift = st.walking ? Math.sin(st.phase) : 0;
      function flat(x, up) {
        ell(g, x, -1 - up, 4, 1.3, 0, css(sole)); ell(g, x - 1, -1.5 - up, 2.4, 0.5, 0, css(sole, 1.25));
        g.strokeStyle = css(sole, 0.5); g.lineWidth = 0.55; g.lineCap = "round"; g.beginPath(); for (var i = 0; i < 3; i++) { g.moveTo(x - 3.4 + i * 0.5, -1.2 - up + i * 0.5); g.lineTo(x - 4.8 + i * 0.6, -0.8 - up + i * 0.5); } g.stroke();
      }
      flat(3.6, Math.max(0, lift) * 1.5);
      g.save(); g.translate(0, -1); g.rotate(st.walking ? Math.sin(st.phase) * 0.1 : Math.sin(st.t * 0.9) * 0.02);
      var flap = st.walking ? 0.16 + Math.abs(Math.sin(st.phase)) * 0.2 : 0.06 + Math.max(0, Math.sin(st.t * 2.2)) * 0.4 * (Math.sin(st.t * 0.4) > 0.5 ? 1 : 0);
      put(g, body, 0, 0); put(g, flip, 5.4, -25, -flap);
      realEye(g, -5.4, -34.6, 0.75, col("#6b4326", n), [0.55, 0.55], st, css(black, 1.15)); g.restore();
      flat(-3.4, Math.max(0, -lift) * 1.5);
    }
  };

  /** A walker that comes in from the right edge and stops in the middle of the scene. */
  function Walker(kind, startX, targetX) {
    this.kind = kind; this.x = startX; this.target = targetX; this.phase = 0; this.hopT = 0; this.nextBlink = 2; this.blinkUntil = 0; this.dir = 1;
  }
  Walker.prototype.update = function (dt, t, scale, still) {
    var gait = GAIT[this.kind];
    this.walking = !still && this.x > this.target + 0.5;
    if (still) this.x = this.target;
    if (this.walking) {
      if (gait.hop) { // frogs hop: move only while in the air
        this.hopT = (this.hopT + dt * gait.f) % 1;
        var air = this.hopT < 0.55;
        if (air) this.x -= gait.v * 2.2 * scale * dt;
      } else {
        this.x -= gait.v * scale * dt;
        this.phase += dt * gait.f * 6.283;
      }
      if (this.x < this.target) this.x = this.target;
    } else this.hopT = 0;
    if (t > this.nextBlink) { this.blinkUntil = t + 0.14; this.nextBlink = t + 2.5 + Math.random() * 3; }
  };
  Walker.prototype.draw = function (g, groundY, scale, t, night, wind) {
    WIND = wind || { f: 0.2, gust: 1, t: t };
    var gait = GAIT[this.kind], lift = 0, hop = 0;
    if (gait.hop && this.walking) { var p = this.hopT / 0.55; if (p < 1) { lift = Math.sin(Math.PI * p) * 12; hop = Math.sin(Math.PI * p); } }
    // a soft shadow, darkest right under the animal
    g.save(); g.translate(this.x, groundY + 0.5 * scale); g.scale(19 * scale * (1 - lift * 0.02), 3.4 * scale);
    var sh = g.createRadialGradient(0, 0, 0, 0, 0, 1), sa = (night ? 0.5 : 0.42) - lift * 0.02;
    sh.addColorStop(0, "rgba(8,14,10," + sa.toFixed(3) + ")"); sh.addColorStop(0.55, "rgba(8,14,10," + (sa * 0.6).toFixed(3) + ")"); sh.addColorStop(1, "rgba(8,14,10,0)");
    g.fillStyle = sh; g.beginPath(); g.arc(0, 0, 1, 0, 6.283); g.fill(); g.restore();
    var st = { walking: this.walking, phase: this.phase, t: t, blink: t < this.blinkUntil, night: night, hop: hop };
    // new animal, time of day or size: paint its parts afresh, at the screen's own sharpness
    var k = scale * (g.getTransform ? g.getTransform().a : 2), key = this.kind + (night ? "|n|" : "|d|") + k.toFixed(2);
    if (key !== partsKey) { parts = {}; partsKey = key; K = k; NIGHT = !!night; }
    g.save(); g.translate(this.x, groundY - lift * scale); g.scale(scale, scale); DRAW[this.kind](g, st); g.restore();
  };

  root.SJAnimals = { pick: pick, Walker: Walker, kinds: Object.keys(DRAW) };
})(this);
