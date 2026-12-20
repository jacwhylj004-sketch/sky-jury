/* Sky Jury: the moving picture behind the forecast. Everything is drawn here in code (no pictures are downloaded):
 * a painted sky that follows the weather and the time of day, a lake with hazy islands and a lighthouse, a shore
 * with fields and a cottage, a grassy hill with flowers, stones and a tree, and an animal that walks in to the
 * middle (which animal depends on the weather; see animals.js). Clouds drift, the water glitters, grass and
 * leaves move in the wind, birds fly over, smoke rises from the chimney, and rain, drizzle, snow, fog and
 * lightning come and go. It becomes a still picture when the phone asks for reduced motion, and stops while the
 * app is in the background.
 */
(function (root) {
  "use strict";

  // ---------- scene palettes ----------
  // sky: top, middle and horizon; far: distant hills; shore: the left shore (light, dark); grass: the near hill
  // (light, dark); water: the lake (far edge, near edge); tint: the frosted cards (r,g,b).
  var P = {
    clearDay:   { sky: ["#1d5cc2", "#4a90dc", "#a8d2f1"], far: "#86afc9", shore: ["#77a56e", "#4f8252"], grass: ["#86b85c", "#3e7a3c"], water: ["#8cc2de", "#2f7fb2"], tint: "18,58,110" },
    clearDawn:  { sky: ["#2c3876", "#9c78a2", "#f4b385"], far: "#9a8ba8", shore: ["#707d6a", "#48594a"], grass: ["#728c54", "#35503a"], water: ["#e3ac90", "#56679a"], tint: "60,48,90" },
    clearDusk:  { sky: ["#242e6a", "#97628f", "#ef9867"], far: "#87719b", shore: ["#606d61", "#3d4d43"], grass: ["#647e4b", "#2f4734"], water: ["#d6917a", "#47588a"], tint: "55,40,80" },
    clearNight: { sky: ["#050b1f", "#0e1c40", "#273a6b"], far: "#1e2b4a", shore: ["#1b2a34", "#111d27"], grass: ["#1f3529", "#0c1a14"], water: ["#2c4070", "#0c1830"], tint: "10,18,42" },
    cloudDay:   { sky: ["#5a6e88", "#8597ad", "#bdc8d4"], far: "#90a1b0", shore: ["#6f8c6d", "#4f6d53"], grass: ["#7a975d", "#46653f"], water: ["#a2b3c2", "#5c7389"], tint: "38,52,70" },
    cloudNight: { sky: ["#0d131c", "#19222f", "#2c3646"], far: "#2a3443", shore: ["#1e2721", "#141c18"], grass: ["#202c23", "#101812"], water: ["#2f3b4b", "#131b25"], tint: "16,22,32" },
    rainDay:    { sky: ["#38495d", "#5b6b7f", "#8d9baa"], far: "#71818f", shore: ["#58715a", "#3f5642"], grass: ["#617c4b", "#344d33"], water: ["#7f8f9e", "#44576a"], tint: "28,40,56" },
    rainNight:  { sky: ["#090f18", "#141c27", "#232d3b"], far: "#232c38", shore: ["#19221d", "#111814"], grass: ["#1b251d", "#0d140f"], water: ["#27313d", "#0f151d"], tint: "12,18,28" },
    stormDay:   { sky: ["#1d2330", "#343d4c", "#596373"], far: "#4b5561", shore: ["#3e4e41", "#2b382f"], grass: ["#475b3b", "#253325"], water: ["#56616d", "#29323d"], tint: "20,24,34" },
    fogDay:     { sky: ["#8a95a1", "#a9b2bb", "#ced4da"], far: "#b8c0c7", shore: ["#9ca99e", "#88968b"], grass: ["#91a184", "#6b7d63"], water: ["#c4cbd1", "#9ba6af"], tint: "70,80,92" },
    fogNight:   { sky: ["#192028", "#252d37", "#39424d"], far: "#3b444e", shore: ["#2f3832", "#252d28"], grass: ["#2d372a", "#1d251c"], water: ["#3b444e", "#222931"], tint: "26,32,40" },
    snowDay:    { sky: ["#6d7f97", "#99aabe", "#ced8e3"], far: "#bac7d5", shore: ["#e8eef4", "#c9d5e0"], grass: ["#f0f4f8", "#bfcbd8"], water: ["#a1b2c4", "#61768e"], tint: "52,66,86" },
    snowNight:  { sky: ["#111826", "#1f2939", "#36414f"], far: "#3e4959", shore: ["#5c6979", "#48545f"], grass: ["#687581", "#3f4a56"], water: ["#3b4757", "#1b232f"], tint: "18,24,36" }
  };
  // cloud colours: light top, body, shaded underside
  function cloudCols() {
    var s = scene, n = s.night;
    if (s.kind === "storm") return n ? ["58,64,78", "40,45,56", "22,26,34"] : ["150,156,168", "104,112,126", "56,62,74"];
    if (s.kind === "rain") return n ? ["66,74,88", "46,53,65", "28,33,42"] : ["196,203,212", "156,166,179", "102,112,126"];
    if (s.kind === "snow") return n ? ["92,102,118", "70,79,94", "44,51,63"] : ["240,243,248", "214,221,231", "162,174,190"];
    if (s.kind === "fog") return n ? ["84,92,104", "66,74,86", "46,52,62"] : ["232,236,240", "208,214,220", "172,180,190"];
    if (s.kind === "cloud") return n ? ["70,80,96", "50,58,72", "30,36,46"] : ["236,240,245", "204,212,222", "140,152,170"];
    if (n) return ["96,110,146", "66,78,110", "38,46,70"];
    if (s.phase === "dawn" || s.phase === "dusk") return ["255,228,204", "232,202,206", "136,124,160"];
    return ["255,255,255", "245,248,252", "184,200,224"];
  }

  // ---------- state ----------
  var cv, ctx, W = 0, H = 0, DPR = 1, hz = 0, crest = 0, u = 1, wide = false;
  var scene = null, pal = P.clearDay;
  var L = {}, cloudSprites = [], cirrusSprites = [], fogSprite, leafSprites = [], noise = null, fade = null;
  var clouds = [], cirrus = [], drops = [], flakes = [], stars = [], meteor = null, flash = 0, nextFlash = 0, bolt = null;
  var ripples = [], splashes = [], smoke = [], smokeT = 0, birds = null, birdWait = 4, leaves = [], blades = [], shimmer = [];
  var walker = null;
  var spot = {}; // where things stand for this screen: tree, cottage, lighthouse, sun, animal
  var last = 0, running = false, still = false, raf = 0;
  var seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
  function rr(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function layer(w, h) { var c = document.createElement("canvas"); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function hiLayer() { var c = layer(W * DPR, H * DPR), g = c.getContext("2d"); g.setTransform(DPR, 0, 0, DPR, 0, 0); return { c: c, g: g }; }
  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function shade(hex, f) { // f < 0 darkens, f > 0 lightens
    var c = rgb(hex), t = f < 0 ? 0 : 255, p = Math.abs(f);
    return "rgb(" + Math.round(c[0] + (t - c[0]) * p) + "," + Math.round(c[1] + (t - c[1]) * p) + "," + Math.round(c[2] + (t - c[2]) * p) + ")";
  }
  function mix(a, b, f) { var x = rgb(a), y = rgb(b); return "rgb(" + Math.round(x[0] + (y[0] - x[0]) * f) + "," + Math.round(x[1] + (y[1] - x[1]) * f) + "," + Math.round(x[2] + (y[2] - x[2]) * f) + ")"; }
  function rgba(hex, a) { var c = rgb(hex); return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + a + ")"; }

  // ---------- what to show ----------
  /** opts: { code, isDay, phase ("dawn" | "day" | "dusk" | "night"), sunUp, wind (km/h) } */
  function describe(o) {
    var c = o.code == null ? 2 : o.code, night = o.phase ? o.phase === "night" : o.isDay === false;
    var g = root.SJEngine ? root.SJEngine.group(c) : "dry";
    var s = { code: c, night: night, phase: o.phase || (night ? "night" : "day"), wind: o.wind || 10, kind: "clear", clouds: 0, rain: 0, snow: 0, fog: 0, storm: false, drizzle: false, sunUp: o.sunUp !== false };
    if (g === "thunder") { s.kind = "storm"; s.clouds = 9; s.rain = 3; s.storm = true; }
    else if (g === "snow") { s.kind = "snow"; s.clouds = 7; s.snow = c === 71 || c === 85 || c === 77 ? 1 : c === 75 || c === 86 ? 3 : 2; }
    else if (g === "rain" || g === "showers" || g === "freezing") { s.kind = "rain"; s.clouds = g === "showers" ? 6 : 8; s.rain = c === 61 || c === 80 || c === 66 ? 1 : c === 65 || c === 82 || c === 67 ? 3 : 2; }
    else if (g === "drizzle") { s.kind = "rain"; s.clouds = 8; s.rain = 1; s.drizzle = true; }
    else if (g === "fog") { s.kind = "fog"; s.clouds = 2; s.fog = 1; }
    else if (c === 3) { s.kind = "cloud"; s.clouds = 9; }
    else if (c === 2) { s.kind = "clear"; s.clouds = 5; }
    else if (c === 1) { s.kind = "clear"; s.clouds = 2; }
    else { s.kind = "clear"; s.clouds = night ? 0 : 1; }
    var key;
    if (s.kind === "clear") key = night ? "clearNight" : s.phase === "dawn" ? "clearDawn" : s.phase === "dusk" ? "clearDusk" : "clearDay";
    else if (s.kind === "cloud") key = night ? "cloudNight" : "cloudDay";
    else if (s.kind === "rain") key = night ? "rainNight" : "rainDay";
    else if (s.kind === "storm") key = night ? "rainNight" : "stormDay";
    else if (s.kind === "fog") key = night ? "fogNight" : "fogDay";
    else key = night ? "snowNight" : "snowDay";
    s.key = key;
    return s;
  }
  function grey() { return scene.kind !== "clear"; }
  function lowSun() { return scene.phase === "dawn" || scene.phase === "dusk"; }
  function sunShows() { return scene.kind === "clear" || scene.kind === "cloud" && scene.clouds < 9; }

  // ---------- the shape of the land ----------
  // The hill top sits just above where the first card starts, so the animal stands in view like Samsung's figure.
  var nearH = {}, shoreH = {};
  function layout() {
    wide = W >= 820 && W > H;
    u = clamp(Math.sqrt(W * H) / 600, 0.8, 1.6);
    crest = Math.min(H * 0.4, 420) + 6;
    hz = crest - clamp(H * 0.06, 44, 72);
    seed = 11;
    nearH = { a1: H * 0.008, f1: (5 + rnd() * 3) / W, p1: rnd() * 6.28, a2: H * 0.004, f2: (13 + rnd() * 6) / W, p2: rnd() * 6.28 };
    shoreH = { a: H * 0.004, f: 17 / W, p: rnd() * 6.28 };
    spot = {
      animal: W * (wide ? 0.44 : 0.7),
      tree: W * (wide ? 0.505 : 0.9),
      cottage: W * (wide ? 0.08 : 0.11),
      light: W * (wide ? 0.3 : 0.5),
      shoreEnd: W * (wide ? 0.32 : 0.44),
      sunX: W * (wide ? 0.4 : 0.78)
    };
  }
  function wav(x) { return nearH.a1 * Math.sin(x * nearH.f1 + nearH.p1) + nearH.a2 * Math.sin(x * nearH.f2 + nearH.p2); }
  /** Top of the near hill at x: exactly `crest` where the animal stands, a little higher to the right. */
  function yNear(x) { return crest + wav(x) - wav(spot.animal) + H * 0.022 * (spot.animal - x) / W; }
  /** Top of the left shore: a rounded hill that slopes down to its waterline. */
  function shoreLine() { return hz + (crest - hz) * 0.3; }
  function yShore(x) {
    var f = clamp(x / spot.shoreEnd, 0, 1), base = shoreLine();
    var rise = (Math.cos(Math.PI * f) + 1) / 2; // 1 at the left edge, 0 at the tip
    return base - (base - hz + H * 0.038) * Math.pow(rise, 0.8) + shoreH.a * Math.sin(x * shoreH.f + shoreH.p) * rise;
  }

  // ---------- static layers ----------
  function makeNoise() {
    if (noise) return;
    noise = layer(96, 96);
    var g = noise.getContext("2d"), d = g.createImageData(96, 96);
    for (var i = 0; i < d.data.length; i += 4) { var v = Math.random() < 0.5 ? 0 : 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = Math.random() * 255; }
    g.putImageData(d, 0, 0);
  }
  function grain(g, x, y, w, h, a) {
    g.save(); g.globalAlpha = a; g.fillStyle = g.createPattern(noise, "repeat"); g.fillRect(x, y, w, h); g.restore();
  }

  function paintSky() {
    var o = hiLayer(), g = o.g, s = pal.sky;
    var grad = g.createLinearGradient(0, 0, 0, hz);
    grad.addColorStop(0, s[0]); grad.addColorStop(0.55, s[1]); grad.addColorStop(1, s[2]);
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    if (lowSun()) { // warm glow along the horizon where the sun is
      var warm = g.createRadialGradient(spot.sunX, hz, 10, spot.sunX, hz, Math.max(W, H) * 0.6);
      warm.addColorStop(0, scene.kind === "clear" ? "rgba(255,196,130,.6)" : "rgba(255,190,140,.2)");
      warm.addColorStop(1, "rgba(255,190,120,0)");
      g.fillStyle = warm; g.fillRect(0, 0, W, hz + 4);
    }
    if (!scene.night && grey()) { // brighter patch where the sun is behind the cloud
      var lit = g.createRadialGradient(spot.sunX, H * 0.1, 0, spot.sunX, H * 0.1, W * 0.8);
      lit.addColorStop(0, "rgba(255,255,255,.2)"); lit.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = lit; g.fillRect(0, 0, W, hz);
    }
    if (scene.clouds >= 6 || scene.fog) { // a soft cloud deck with some texture, painted small and stretched
      var cc = cloudCols(), q = layer(W / 6, hz / 6 + 4), qg = q.getContext("2d");
      seed = 41;
      for (var i = 0; i < 46; i++) {
        var x = rnd() * W / 6, y = rnd() * hz / 6 * 0.95, r = (14 + rnd() * 26) * u / 6 * 2.2;
        var col = rnd() < 0.55 ? cc[1] : rnd() < 0.5 ? cc[0] : cc[2];
        var rg = qg.createRadialGradient(x, y, 0, x, y, r);
        rg.addColorStop(0, "rgba(" + col + "," + (0.22 + rnd() * 0.2).toFixed(2) + ")"); rg.addColorStop(1, "rgba(" + col + ",0)");
        qg.fillStyle = rg; qg.beginPath(); qg.ellipse(x, y, r * 1.8, r * 0.7, 0, 0, 6.283); qg.fill();
      }
      g.imageSmoothingQuality = "high"; g.drawImage(q, 0, 0, W, hz + 24);
    }
    grain(g, 0, 0, W, hz, scene.night ? 0.025 : 0.035);
    L.sky = o.c;
  }

  function paintFar() {
    var o = hiLayer(), g = o.g, haze = pal.sky[2];
    // the lake
    var wg = g.createLinearGradient(0, hz, 0, crest + H * 0.04);
    wg.addColorStop(0, pal.water[0]); wg.addColorStop(1, pal.water[1]);
    g.fillStyle = wg; g.fillRect(0, hz, W, H - hz);
    seed = 61; // long faint reflection bands
    for (var b = 0; b < 26; b++) {
      var by = hz + 2 + Math.pow(rnd(), 1.4) * (crest - hz + 20), bx = rnd() * W, bw = (30 + rnd() * 140) * u;
      g.fillStyle = rnd() < 0.6 ? "rgba(255,255,255," + (scene.night ? 0.04 : 0.1).toFixed(2) + ")" : "rgba(0,20,40,.07)";
      g.fillRect(bx, by, bw, 0.8 + rnd() * 1.2);
    }
    // two rows of hazy hills far across the lake
    function row(yb, amp, f, ph, col, from, to) {
      g.fillStyle = col; g.beginPath(); g.moveTo(from, hz + 1);
      for (var x = from; x <= to; x += 4) {
        var e = Math.sin(Math.PI * clamp((x - from) / (to - from), 0, 1)); // tapers into the water at both ends
        g.lineTo(x, yb - amp * e * (0.6 + 0.4 * Math.sin(x * f + ph)) - amp * 0.25 * e * Math.sin(x * f * 3.1 + ph));
      }
      g.lineTo(to, hz + 1); g.closePath(); g.fill();
    }
    row(hz, H * 0.022, 6 / W, 1.3, mix(pal.far, haze, 0.55), W * 0.28, W * 1.15);
    row(hz, H * 0.03, 9 / W, 4.1, mix(pal.far, haze, 0.25), W * 0.62, W * 1.05);
    row(hz, H * 0.014, 20 / W, 2.2, mix(pal.far, haze, 0.35), W * (wide ? 0.18 : 0.36), W * (wide ? 0.27 : 0.47));
    // haze over the far shore
    var hg = g.createLinearGradient(0, hz - H * 0.035, 0, hz + 3);
    hg.addColorStop(0, rgba(haze.length === 7 ? haze : "#ffffff", 0)); hg.addColorStop(1, rgba(haze, scene.fog ? 0.7 : 0.45));
    g.fillStyle = hg; g.fillRect(0, hz - H * 0.035, W, H * 0.035 + 3);
    // a small island with a lighthouse
    var lx = spot.light, ly = hz + (crest - hz) * 0.22, s = u;
    g.fillStyle = mix(pal.shore[1], haze, 0.35); g.beginPath(); g.ellipse(lx, ly, 22 * s, 4.5 * s, 0, Math.PI, 0); g.fill();
    g.fillStyle = mix(pal.shore[0], haze, 0.3); g.beginPath(); g.ellipse(lx - 4 * s, ly, 13 * s, 3 * s, 0, Math.PI, 0); g.fill();
    var tw = 3.4 * s, th = 17 * s, top = ly - 3 * s - th, white = scene.night ? "#9aa6bd" : "#f4f1ea";
    g.fillStyle = white; g.beginPath(); g.moveTo(lx - tw, ly - 3 * s); g.lineTo(lx - tw * 0.7, top); g.lineTo(lx + tw * 0.7, top); g.lineTo(lx + tw, ly - 3 * s); g.closePath(); g.fill();
    g.fillStyle = scene.night ? "#7a3a3a" : "#c8423a"; g.fillRect(lx - tw * 0.85, top + th * 0.35, tw * 1.7, th * 0.2); g.fillRect(lx - tw * 0.78, top + th * 0.05, tw * 1.56, th * 0.13);
    g.fillStyle = "#3a3f4a"; g.fillRect(lx - tw * 0.9, top - 4.5 * s, tw * 1.8, 4.5 * s);
    g.fillStyle = scene.night ? "#2a2f3a" : "#5b6070"; g.beginPath(); g.moveTo(lx - tw, top - 4.5 * s); g.lineTo(lx, top - 8 * s); g.lineTo(lx + tw, top - 4.5 * s); g.closePath(); g.fill();
    spot.lamp = [lx, top - 2.3 * s];
    // its reflection
    g.fillStyle = rgba(scene.night ? "#9aa6bd" : "#ffffff", 0.12); g.fillRect(lx - tw * 0.8, ly + 1, tw * 1.6, th * 0.6);
    L.far = o.c;
  }

  function paintLand() {
    var o = hiLayer(), g = o.g, x, i, snow = scene.kind === "snow", night = scene.night;
    // ---- the left shore: fields, hedges, trees and a cottage
    var sl = shoreLine();
    g.beginPath(); g.moveTo(0, sl);
    for (x = 0; x <= spot.shoreEnd; x += 3) g.lineTo(x, yShore(x));
    g.lineTo(spot.shoreEnd, sl); g.closePath();
    var sg = g.createLinearGradient(0, hz - H * 0.05, 0, sl);
    sg.addColorStop(0, pal.shore[0]); sg.addColorStop(1, pal.shore[1]);
    g.fillStyle = sg; g.fill();
    g.save(); g.clip();
    seed = 71; // fields in bands that follow the slope, split by hedgerows
    var bands = 5, hedge = shade(pal.shore[1], snow ? -0.2 : -0.38);
    for (i = 1; i <= bands; i++) {
      var off = i * (sl - hz + H * 0.04) / (bands + 1), tone = i % 2 ? rgba("#ffffff", snow ? 0.1 : 0.07) : rgba("#2a3a10", 0.07);
      g.fillStyle = tone; g.beginPath();
      for (x = 0; x <= spot.shoreEnd; x += 4) g.lineTo(x, yShore(x) + off);
      for (x = spot.shoreEnd; x >= 0; x -= 4) g.lineTo(x, yShore(x) + off - (sl - hz + H * 0.04) / (bands + 1));
      g.closePath(); g.fill();
      g.strokeStyle = hedge; g.lineWidth = 1.6 * u; g.setLineDash([2 * u, 1.2 * u]); g.beginPath();
      for (x = 0; x <= spot.shoreEnd; x += 4) { var hy = yShore(x) + off; if (x) g.lineTo(x, hy); else g.moveTo(x, hy); }
      g.stroke();
      g.setLineDash([]);
      var cut = spot.shoreEnd * (0.15 + rnd() * 0.6); // a hedge running down the slope
      g.lineWidth = 1.3 * u; g.beginPath(); g.moveTo(cut, yShore(cut) + off - (sl - hz) / bands); g.lineTo(cut - 6 * u, yShore(cut) + off); g.stroke();
    }
    g.fillStyle = rgba(pal.water[0], 0.25); g.fillRect(0, sl - 2, spot.shoreEnd, 2); // wet edge at the waterline
    g.restore();
    for (i = 0; i < 9; i++) { // small round trees dotted over the shore
      x = spot.shoreEnd * (0.18 + rnd() * 0.72); var ty = yShore(x) + 1 + rnd() * (sl - yShore(x)) * 0.6, ts = (0.6 + rnd() * 0.4) * u;
      g.fillStyle = shade(pal.shore[1], -0.45); g.fillRect(x - 0.7 * ts, ty - 6 * ts, 1.4 * ts, 6 * ts);
      g.fillStyle = shade(pal.shore[1], -0.25); g.beginPath(); g.ellipse(x, ty - 8 * ts, 4.5 * ts, 5.5 * ts, 0, 0, 6.283); g.fill();
      g.fillStyle = snow ? "rgba(255,255,255,.7)" : rgba("#ffffff", 0.12); g.beginPath(); g.ellipse(x - 1.3 * ts, ty - 10 * ts, 2.6 * ts, 2.1 * ts, 0, 0, 6.283); g.fill();
    }
    // the cottage
    var cx = spot.cottage, cy = yShore(cx) + 4 * u, cw = 22 * u, ch = 11 * u;
    var wall = night ? "#6f6a68" : snow ? "#ece6dc" : "#efe6d4", roof = night ? "#3b2c2a" : "#7b4a3a";
    g.fillStyle = wall; g.fillRect(cx - cw / 2, cy - ch, cw, ch);
    g.fillStyle = shade(wall.length === 7 ? wall : "#efe6d4", -0.18); g.fillRect(cx + cw * 0.25, cy - ch, cw * 0.25, ch);
    g.fillStyle = roof; g.beginPath(); g.moveTo(cx - cw / 2 - 2 * u, cy - ch); g.lineTo(cx - cw * 0.3, cy - ch - 8 * u); g.lineTo(cx + cw * 0.3, cy - ch - 8 * u); g.lineTo(cx + cw / 2 + 2 * u, cy - ch); g.closePath(); g.fill();
    if (snow) { g.fillStyle = "#ffffff"; g.fillRect(cx - cw * 0.3, cy - ch - 8.5 * u, cw * 0.6, 2.2 * u); }
    g.fillStyle = shade("#7b4a3a", -0.25); g.fillRect(cx + cw * 0.18, cy - ch - 12 * u, 3 * u, 6 * u); // chimney
    spot.chimney = [cx + cw * 0.18 + 1.5 * u, cy - ch - 12 * u];
    var lit = night || scene.phase === "dusk" || scene.kind === "storm";
    spot.windows = lit;
    g.fillStyle = lit ? "#ffd27a" : "#5b6a78";
    g.fillRect(cx - cw * 0.36, cy - ch * 0.68, 3.4 * u, 3.4 * u); g.fillRect(cx - cw * 0.1, cy - ch * 0.68, 3.4 * u, 3.4 * u);
    g.fillStyle = night ? "#3a2a22" : "#6b4a34"; g.fillRect(cx + cw * 0.12, cy - ch * 0.62, 3 * u, ch * 0.62);

    // ---- the near hill
    g.beginPath(); g.moveTo(0, H);
    for (x = 0; x <= W + 4; x += 3) g.lineTo(x, yNear(x));
    g.lineTo(W, H); g.closePath();
    var ng = g.createLinearGradient(0, crest - H * 0.03, 0, H);
    ng.addColorStop(0, pal.grass[0]); ng.addColorStop(0.18, pal.grass[1]); ng.addColorStop(1, shade(pal.grass[1], -0.4));
    g.fillStyle = ng; g.fill();
    g.save(); g.clip();
    // light and shade across the slope
    var lg = g.createLinearGradient(0, 0, W, 0);
    lg.addColorStop(0, "rgba(0,0,0,.12)"); lg.addColorStop(0.6, "rgba(255,255,255,.06)"); lg.addColorStop(1, "rgba(0,0,0,.05)");
    g.fillStyle = lg; g.fillRect(0, crest - H * 0.05, W, H);
    // grass texture: thousands of short strokes, thickest near the top where it can be seen
    seed = 83;
    var light = shade(pal.grass[0], snow ? -0.08 : 0.12), dark = shade(pal.grass[1], -0.25), mid = pal.grass[0];
    var n = Math.round(W * 7 * (wide ? 1 : 1.2));
    g.lineCap = "round";
    [dark, mid, light].forEach(function (col, k) {
      g.strokeStyle = col; g.globalAlpha = k === 2 ? 0.55 : 0.4; g.lineWidth = (k === 2 ? 0.9 : 1.1) * u;
      g.beginPath();
      for (var j = 0; j < n; j++) {
        var gx = rnd() * W, depth = Math.pow(rnd(), 2.2) * (H - crest) * 0.9, gy = yNear(gx) + 2 + depth;
        var len = (3 + rnd() * 5) * u * (1 - depth / H), lean = (rnd() - 0.4) * 0.7;
        g.moveTo(gx, gy); g.lineTo(gx + lean * len, gy - len);
      }
      g.stroke();
    });
    g.globalAlpha = 1;
    grain(g, 0, crest - 20, W, H, 0.05);
    g.restore();
    // rim light along the crest
    g.strokeStyle = rgba(snow ? "#ffffff" : "#f4ffd8", night ? 0.12 : 0.35); g.lineWidth = 1.4 * u;
    g.beginPath(); for (x = 0; x <= W + 4; x += 3) { if (x) g.lineTo(x, yNear(x) + 0.6); else g.moveTo(x, yNear(x) + 0.6); } g.stroke();
    // tufts along the top edge
    g.strokeStyle = shade(pal.grass[1], snow ? -0.1 : -0.1); g.lineWidth = 1 * u; g.beginPath();
    for (x = 0; x < W; x += 2.2) { var by = yNear(x) + 1.5, bh = (2 + rnd() * 5) * u; g.moveTo(x, by); g.lineTo(x + (rnd() - 0.5) * 3 * u, by - bh); }
    g.stroke();
    // wildflowers and stones near the top
    if (!snow) {
      var fc = night ? ["#8a8fb0", "#6c7590", "#9a8fa8"] : ["#ffffff", "#ffe066", "#f7a8c8", "#c9a4ff", "#ffd1a1"];
      for (i = 0; i < Math.round(W / 5); i++) {
        x = rnd() * W; var fy = yNear(x) + 3 + Math.pow(rnd(), 1.6) * H * 0.09, fr = (0.9 + rnd() * 1.1) * u * (1 - (fy - crest) / H);
        g.fillStyle = fc[Math.floor(rnd() * fc.length)]; g.beginPath(); g.arc(x, fy, fr, 0, 6.283); g.fill();
        if (fr > 1.2 * u && !night) { g.fillStyle = "#f2b630"; g.beginPath(); g.arc(x, fy, fr * 0.35, 0, 6.283); g.fill(); }
      }
    } else { // drifts and bumps in the snow
      for (i = 0; i < 18; i++) {
        x = rnd() * W; var sy = yNear(x) + 6 + rnd() * H * 0.12, sr = (14 + rnd() * 26) * u;
        var dg = g.createRadialGradient(x, sy, 0, x, sy, sr); dg.addColorStop(0, rnd() < 0.5 ? (night ? "rgba(255,255,255,.1)" : "rgba(255,255,255,.35)") : "rgba(110,130,160,.12)"); dg.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = dg; g.beginPath(); g.ellipse(x, sy, sr, sr * 0.3, 0, 0, 6.283); g.fill();
      }
    }
    [0.07, 0.29, 0.43, 0.8, 0.97].forEach(function (f, k) {
      var sx = W * f + (k - 2) * 4, sy = yNear(sx) + (4 + k * 3) * u, sw = (5 + (k % 3) * 2.5) * u;
      g.fillStyle = night ? "#3a404c" : "#8d8f8a"; g.beginPath(); g.ellipse(sx, sy, sw, sw * 0.55, 0, 0, 6.283); g.fill();
      g.fillStyle = night ? "rgba(255,255,255,.08)" : "rgba(255,255,255,.35)"; g.beginPath(); g.ellipse(sx - sw * 0.25, sy - sw * 0.2, sw * 0.5, sw * 0.22, -0.2, 0, 6.283); g.fill();
      if (snow) { g.fillStyle = "#ffffff"; g.beginPath(); g.ellipse(sx, sy - sw * 0.35, sw * 0.8, sw * 0.25, 0, 0, 6.283); g.fill(); }
    });
    // the tree's trunk and branches (leaves move, so they are drawn each frame)
    var tx = spot.tree, ty = yNear(tx) + 3 * u, bark = night ? "#2a2420" : "#5a4030", s = u;
    g.fillStyle = "rgba(0,0,0,.18)"; g.beginPath(); g.ellipse(tx + 8 * s, ty, 26 * s, 4 * s, 0, 0, 6.283); g.fill();
    g.fillStyle = bark; g.beginPath();
    g.moveTo(tx - 5 * s, ty); g.quadraticCurveTo(tx - 2 * s, ty - 30 * s, tx - 3 * s, ty - 58 * s); g.lineTo(tx + 3 * s, ty - 58 * s); g.quadraticCurveTo(tx + 2 * s, ty - 30 * s, tx + 6 * s, ty); g.closePath(); g.fill();
    g.strokeStyle = bark; g.lineCap = "round";
    [[-1, -34, -20, -56, 3.2], [1, -40, 18, -60, 2.8], [0, -50, -8, -74, 2.2], [1, -26, 14, -40, 2]].forEach(function (b) {
      g.lineWidth = b[4] * s; g.beginPath(); g.moveTo(tx + b[0] * s, ty + b[1] * s); g.quadraticCurveTo(tx + b[2] * 0.4 * s, ty + (b[1] + b[3]) * 0.55 * s, tx + b[2] * s, ty + b[3] * s); g.stroke();
    });
    g.fillStyle = "rgba(255,255,255,.12)"; g.fillRect(tx - 3 * s, ty - 50 * s, 1.4 * s, 46 * s);
    spot.canopy = [tx, ty - 66 * s];
    L.land = o.c;
  }

  function makeCloudSprites() {
    var cc = cloudCols();
    seed = 5;
    cloudSprites = [0, 1, 2, 3, 4].map(function (k) {
      var w = 420, h = 220, base = 150, t = layer(w, h), g = t.getContext("2d"), puffs = [];
      var nP = 20 + Math.floor(rnd() * 8);
      for (var i = 0; i < nP; i++) {
        var px = 60 + rnd() * 300, mid = 1 - Math.abs(px - 210) / 210;
        var r = 14 + rnd() * 16 + mid * 26, py = base - r * (0.35 + 0.6 * mid) - rnd() * 20 * mid;
        px = clamp(px, r + 16, w - r - 16); py = Math.max(py, r + 16); // keep every puff inside the picture
        puffs.push([px, py, r]);
      }
      puffs.sort(function (a, b) { return a[1] - b[1]; });
      puffs.forEach(function (p) {
        var sg = g.createRadialGradient(p[0], p[1] + p[2] * 0.25, 0, p[0], p[1] + p[2] * 0.25, p[2]);
        sg.addColorStop(0, "rgba(" + cc[2] + ",.9)"); sg.addColorStop(0.75, "rgba(" + cc[2] + ",.6)"); sg.addColorStop(1, "rgba(" + cc[2] + ",0)");
        g.fillStyle = sg; g.beginPath(); g.arc(p[0], p[1] + p[2] * 0.25, p[2], 0, 6.283); g.fill();
      });
      puffs.forEach(function (p) {
        var rg = g.createRadialGradient(p[0] - p[2] * 0.25, p[1] - p[2] * 0.4, p[2] * 0.1, p[0], p[1], p[2]);
        rg.addColorStop(0, "rgba(" + cc[0] + ",.95)"); rg.addColorStop(0.55, "rgba(" + cc[1] + ",.8)"); rg.addColorStop(1, "rgba(" + cc[1] + ",0)");
        g.fillStyle = rg; g.beginPath(); g.arc(p[0], p[1], p[2], 0, 6.283); g.fill();
      });
      for (var wi = 0; wi < 10; wi++) { // ragged wisps round the edge
        var wx = 40 + rnd() * 340, wy = base - 10 - rnd() * 70, wr = 8 + rnd() * 12;
        var wg = g.createRadialGradient(wx, wy, 0, wx, wy, wr); wg.addColorStop(0, "rgba(" + cc[1] + ",.35)"); wg.addColorStop(1, "rgba(" + cc[1] + ",0)");
        g.fillStyle = wg; g.beginPath(); g.ellipse(wx, wy, wr * 1.8, wr * 0.7, 0, 0, 6.283); g.fill();
      }
      // flatter, darker base
      g.globalCompositeOperation = "source-atop";
      var bg = g.createLinearGradient(0, base - 60, 0, base + 30);
      bg.addColorStop(0, "rgba(" + cc[2] + ",0)"); bg.addColorStop(1, "rgba(" + cc[2] + ",.6)");
      g.fillStyle = bg; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = "source-over";
      var c = layer(w, h), cg = c.getContext("2d");
      cg.filter = "blur(3.5px)"; cg.drawImage(t, 0, 0); cg.filter = "none";
      cg.globalAlpha = 0.35; cg.drawImage(t, 0, 0); // a little texture on top of the soft one
      return c;
    });
    cirrusSprites = [0, 1].map(function () {
      var w = 520, h = 140, t = layer(w, h), g = t.getContext("2d"), col = scene.night ? "150,165,200" : lowSun() ? "255,215,190" : "255,255,255";
      g.lineCap = "round";
      for (var i = 0; i < 34; i++) {
        var x = 30 + rnd() * 300, y = 30 + rnd() * 80, len = 60 + rnd() * 170;
        g.strokeStyle = "rgba(" + col + "," + (0.06 + rnd() * 0.16).toFixed(2) + ")"; g.lineWidth = 1 + rnd() * 4;
        g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + len * 0.5, y - 10 - rnd() * 14, Math.min(w - 10, x + len), y + rnd() * 10 - 4); g.stroke();
      }
      var c = layer(w, h), cg = c.getContext("2d"); cg.filter = "blur(1.6px)"; cg.drawImage(t, 0, 0); cg.filter = "none";
      return c;
    });
    fogSprite = layer(400, 80);
    var fg = fogSprite.getContext("2d"), fgrad = fg.createRadialGradient(200, 40, 5, 200, 40, 200);
    var fc = scene.night ? "150,160,175" : "235,238,242";
    fgrad.addColorStop(0, "rgba(" + fc + ",.75)"); fgrad.addColorStop(1, "rgba(" + fc + ",0)");
    fg.setTransform(1, 0, 0, 0.2, 0, 32); fg.fillStyle = fgrad; fg.beginPath(); fg.arc(200, 40, 200, 0, 6.283); fg.fill();
    // leaf clusters for the tree: one in shade, one in light
    var dark = shade(pal.grass[1], scene.night ? -0.2 : -0.3), midc = shade(pal.grass[1], -0.05), lightc = shade(pal.grass[0], 0.06);
    if (scene.kind === "snow") { dark = scene.night ? "#2c3a34" : "#3d5a48"; midc = scene.night ? "#3a4a42" : "#557a5e"; lightc = scene.night ? "#4c5c54" : "#6e9474"; }
    leafSprites = [[dark, midc], [midc, lightc]].map(function (cols, k) {
      var sz = Math.round(44 * u * DPR), c = layer(sz, sz), g = c.getContext("2d"), r = sz / 2;
      for (var i = 0; i < 46; i++) {
        var a = rnd() * 6.283, d = Math.sqrt(rnd()) * r * 0.72, x = r + Math.cos(a) * d, y = r + Math.sin(a) * d * 0.8;
        var upper = y < r; g.fillStyle = upper && k ? cols[1] : cols[upper ? 1 : 0];
        g.beginPath(); g.ellipse(x, y, r * 0.16, r * 0.1, a, 0, 6.283); g.fill();
      }
      if (scene.kind === "snow") { g.fillStyle = "rgba(255,255,255,.85)"; for (var j = 0; j < 9; j++) { g.beginPath(); g.ellipse(r + (rnd() - 0.5) * r, r * 0.45 + rnd() * r * 0.2, r * 0.22, r * 0.08, 0, 0, 6.283); g.fill(); } }
      return c;
    });
  }

  // ---------- moving things ----------
  function makeMovers() {
    var area = W * H / (400 * 800);
    clouds = [];
    var n = scene.clouds ? Math.round(scene.clouds * (W > 700 ? 1.5 : 1)) : 0;
    for (var i = 0; i < n; i++) clouds.push(newCloud(rr(-0.25, 1.05) * W, i / Math.max(1, n)));
    clouds.sort(function (a, b) { return a.s - b.s; });
    cirrus = [];
    if (!scene.fog && scene.kind !== "storm" && scene.clouds < 9) for (var ci = 0; ci < (W > 700 ? 3 : 2); ci++) cirrus.push({ x: rr(-0.3, 0.8) * W, y: rr(0.03, 0.22) * hz, s: rr(0.8, 1.4) * u, v: rr(2, 5), img: cirrusSprites[ci % 2], a: rr(0.5, 0.9) });
    drops = [];
    var nd = scene.rain ? Math.round([0, 70, 150, 260][scene.rain] * (scene.drizzle ? 0.8 : 1) * area) : 0;
    for (var d = 0; d < nd; d++) drops.push(newDrop(true));
    flakes = [];
    var nf = scene.snow ? Math.round([0, 60, 110, 180][scene.snow] * area) : 0;
    for (var f = 0; f < nf; f++) flakes.push(newFlake(true));
    stars = [];
    if (scene.night && (scene.kind === "clear" || scene.kind === "cloud" && scene.clouds < 9)) {
      seed = 99;
      var ns = Math.round(130 * Math.min(2, area));
      for (var s = 0; s < ns; s++) stars.push({ x: rnd() * W, y: Math.pow(rnd(), 1.3) * hz * 0.92, r: 0.4 + rnd() * 1.1, p: rnd() * 6.28, sp: 0.6 + rnd() * 1.8 });
    }
    nextFlash = performance.now() + rr(2500, 6000);
    ripples = []; splashes = []; smoke = []; leaves = []; birds = null; birdWait = rr(2, 6);
    // grass blades that move in the wind, along the crest
    seed = 131; blades = [];
    var nb = Math.round(W / (wide ? 3.2 : 2.6));
    for (var b = 0; b < nb; b++) {
      var bx = rnd() * W, flower = rnd() < 0.07 && scene.kind !== "snow";
      blades.push({ x: bx, y: yNear(bx) + 1 + rnd() * 3 * u, h: (flower ? 10 + rnd() * 6 : 5 + rnd() * 9) * u, ph: rnd() * 6.28, dark: rnd() < 0.5, flower: flower, fc: ["#ffffff", "#ffe066", "#f7a8c8", "#c9a4ff"][Math.floor(rnd() * 4)] });
    }
    // water sparkles
    seed = 151; shimmer = [];
    for (var w = 0; w < 34; w++) shimmer.push({ x: rnd() * W, y: hz + 2 + Math.pow(rnd(), 1.5) * (crest - hz), w: (4 + rnd() * 14) * u, v: 3 + rnd() * 6, p: rnd() * 6.28 });
  }
  function newCloud(x, depth) {
    var big = scene.kind !== "clear" && scene.kind !== "fog";
    var d = depth == null ? Math.random() : depth;
    return { x: x, y: (big ? rr(-0.06, 0.4) : rr(0.02, 0.42)) * hz, s: (big ? rr(1.1, 1.9) : rr(0.55, 1.05)) * u * (0.7 + 0.5 * d),
      v: (5 + scene.wind * 0.45) * (0.4 + 0.8 * d), img: cloudSprites[Math.floor(Math.random() * cloudSprites.length)], a: big ? rr(0.8, 0.98) : rr(0.75, 0.95) };
  }
  function newDrop(anywhere) {
    var len = scene.drizzle ? rr(5, 9) : rr(12, 22);
    return { x: rr(-0.1, 1.1) * W, y: anywhere ? rr(-0.1, 1) * H : rr(-0.2, -0.02) * H, len: len, v: (scene.drizzle ? rr(260, 360) : rr(650, 900)) * (H / 800 * 0.4 + 0.6), a: rr(0.25, 0.55) };
  }
  function newFlake(anywhere) {
    return { x: rr(-0.05, 1.05) * W, y: anywhere ? rr(-0.05, 1) * H : -6, r: rr(1.1, 3.4), v: rr(28, 70), p: rr(0, 6.28), sw: rr(10, 28) };
  }

  // ---------- drawing ----------
  function moonPhase(now) { // 0 new, 0.5 full
    var syn = 29.530588853, ref = Date.UTC(2000, 0, 6, 18, 14) / 1000;
    var age = ((now / 1000 - ref) / 86400) % syn;
    return (age < 0 ? age + syn : age) / syn;
  }
  function sunPos() {
    var r = clamp(W * 0.06, 18, 30) * (wide ? 1.1 : 1);
    if (scene.night) return { x: spot.sunX - W * 0.04, y: H * 0.1, r: r * 0.8 };
    return { x: spot.sunX, y: lowSun() ? hz - H * 0.035 : H * 0.13, r: r };
  }
  function drawSunMoon(g, t) {
    if (!sunShows()) return;
    var sp = sunPos(), x = sp.x, y = sp.y, r = sp.r, low = lowSun();
    if (!scene.night) {
      var pulse = still ? 1 : 1 + 0.04 * Math.sin(t / 1600);
      var glow = g.createRadialGradient(x, y, r * 0.5, x, y, r * 7 * pulse);
      glow.addColorStop(0, low ? "rgba(255,200,130,.75)" : "rgba(255,244,200,.7)"); glow.addColorStop(1, "rgba(255,240,200,0)");
      g.fillStyle = glow; g.beginPath(); g.arc(x, y, r * 7 * pulse, 0, 6.283); g.fill();
      if (scene.sunUp && scene.kind === "clear") { // faint turning rays
        g.save(); g.translate(x, y); g.rotate(still ? 0 : t / 40000);
        for (var k = 0; k < 12; k++) {
          g.rotate(Math.PI / 6);
          var rg = g.createLinearGradient(r, 0, r * 6, 0); rg.addColorStop(0, "rgba(255,248,215,.16)"); rg.addColorStop(1, "rgba(255,248,215,0)");
          g.fillStyle = rg; g.beginPath(); g.moveTo(r, -r * 0.12); g.lineTo(r * 6, -r * (k % 2 ? 0.5 : 0.8)); g.lineTo(r * 6, r * (k % 2 ? 0.5 : 0.8)); g.lineTo(r, r * 0.12); g.closePath(); g.fill();
        }
        g.restore();
      }
      if (scene.sunUp) { g.fillStyle = low ? "#ffcf8a" : "#fff6d6"; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); }
      return;
    }
    var mg = g.createRadialGradient(x, y, r, x, y, r * 5);
    mg.addColorStop(0, "rgba(200,215,255,.28)"); mg.addColorStop(1, "rgba(200,215,255,0)");
    g.fillStyle = mg; g.beginPath(); g.arc(x, y, r * 5, 0, 6.283); g.fill();
    // the lit part of the moon for today's phase
    var ph = moonPhase(Date.now()), lit = "#e9eefb";
    g.save(); g.beginPath(); g.arc(x, y, r, 0, 6.283); g.clip();
    g.fillStyle = "rgba(60,72,100,.55)"; g.fillRect(x - r, y - r, r * 2, r * 2);
    var waxing = ph < 0.5, k2 = Math.cos(ph * 2 * Math.PI); // 1 new, -1 full
    g.fillStyle = lit; g.beginPath();
    g.arc(x, y, r, -Math.PI / 2, Math.PI / 2, !waxing); // the lit edge
    g.ellipse(x, y, Math.abs(k2) * r, r, 0, Math.PI / 2, -Math.PI / 2, k2 > 0 ? waxing : !waxing);
    g.fill();
    g.fillStyle = "rgba(120,130,160,.18)";
    [[-0.3, -0.2, 0.22], [0.25, 0.3, 0.16], [0.1, -0.45, 0.12]].forEach(function (c) { g.beginPath(); g.arc(x + c[0] * r, y + c[1] * r, c[2] * r, 0, 6.283); g.fill(); });
    g.restore();
  }

  function drawWater(g, t, dt) {
    var ts = t / 1000, bottom = crest + 10;
    // moving sparkles
    var sc = scene.night ? "200,215,255" : lowSun() ? "255,220,180" : "255,255,255";
    for (var i = 0; i < shimmer.length; i++) {
      var s = shimmer[i], a = still ? 0.3 : Math.max(0, Math.sin(ts * 1.3 + s.p)) * (scene.night ? 0.25 : 0.45);
      if (a < 0.03) continue;
      var x = (s.x + (still ? 0 : ts * s.v)) % (W + 40) - 20;
      g.fillStyle = "rgba(" + sc + "," + a.toFixed(2) + ")"; g.fillRect(x, s.y, s.w, 1);
    }
    // the sun's or moon's path on the water
    if (sunShows() && (scene.sunUp || scene.night)) {
      var sp = sunPos(), n = 18;
      for (var j = 0; j < n; j++) {
        var f = j / n, y = hz + 2 + f * (bottom - hz), w = (6 + f * 26) * u * (0.6 + 0.4 * Math.sin(ts * 2.1 + j * 1.9));
        var a2 = (still ? 0.35 : 0.25 + 0.3 * Math.abs(Math.sin(ts * 2.6 + j * 2.3))) * (scene.night ? 0.6 : 1);
        g.fillStyle = "rgba(" + sc + "," + a2.toFixed(2) + ")"; g.fillRect(sp.x - w / 2 + Math.sin(j * 7.1) * 6 * u, y, w, 1.2);
      }
    }
    // rings where rain lands on the lake
    if (scene.rain && !still) {
      var rate = [0, 14, 30, 50][scene.rain] * W / 400;
      if (Math.random() < rate * dt) ripples.push({ x: Math.random() * W, y: hz + 3 + Math.random() * (bottom - hz), age: 0 });
      g.lineWidth = 0.8;
      for (var r = ripples.length - 1; r >= 0; r--) {
        var rp = ripples[r]; rp.age += dt;
        if (rp.age > 0.9) { ripples.splice(r, 1); continue; }
        var rad = (1 + rp.age * 9) * u * (0.6 + 0.6 * (rp.y - hz) / (bottom - hz));
        g.strokeStyle = "rgba(230,240,255," + (0.5 * (1 - rp.age / 0.9)).toFixed(2) + ")";
        g.beginPath(); g.ellipse(rp.x, rp.y, rad, rad * 0.28, 0, 0, 6.283); g.stroke();
      }
    }
    // the lighthouse lamp, and its turning beam in the dark or the murk
    if (spot.lamp) {
      var lx = spot.lamp[0], ly = spot.lamp[1], dark = scene.night || scene.phase === "dusk" || scene.fog || scene.kind === "storm" || scene.kind === "rain" && scene.rain > 1;
      if (dark) {
        var ang = still ? 0.6 : ts * 0.9, c = Math.cos(ang), len = W * 0.35 * Math.abs(c), dir = c > 0 ? 1 : -1, bright = 0.12 + 0.2 * Math.abs(c);
        if (len > 4) {
          var bg = g.createLinearGradient(lx, ly, lx + dir * len, ly);
          bg.addColorStop(0, "rgba(255,236,170," + bright.toFixed(2) + ")"); bg.addColorStop(1, "rgba(255,236,170,0)");
          g.fillStyle = bg; g.beginPath(); g.moveTo(lx, ly - 1); g.lineTo(lx + dir * len, ly - 9 * u * Math.abs(c)); g.lineTo(lx + dir * len, ly + 7 * u * Math.abs(c)); g.lineTo(lx, ly + 1); g.closePath(); g.fill();
        }
        var lg = g.createRadialGradient(lx, ly, 0, lx, ly, 9 * u); lg.addColorStop(0, "rgba(255,240,180,.9)"); lg.addColorStop(1, "rgba(255,240,180,0)");
        g.fillStyle = lg; g.beginPath(); g.arc(lx, ly, 9 * u, 0, 6.283); g.fill();
      } else { g.fillStyle = "rgba(255,240,190,.9)"; g.fillRect(lx - 1.2 * u, ly - 1 * u, 2.4 * u, 2 * u); }
    }
  }

  function drawSmoke(g, dt) {
    if (!spot.chimney || scene.kind === "storm") return;
    if (!still) {
      smokeT -= dt;
      if (smokeT <= 0) { smoke.push({ x: spot.chimney[0], y: spot.chimney[1], age: 0, r: 2 * u }); smokeT = 0.45; }
    } else if (!smoke.length) for (var k = 0; k < 6; k++) smoke.push({ x: spot.chimney[0] + k * 3 * u, y: spot.chimney[1] - k * 6 * u, age: k * 0.6, r: (2 + k) * u });
    var col = scene.night ? "150,160,180" : "235,235,238";
    for (var i = smoke.length - 1; i >= 0; i--) {
      var s = smoke[i];
      if (!still) { s.age += dt; s.y -= 7 * u * dt; s.x += (2 + scene.wind * 0.12) * u * dt; s.r += 1.6 * u * dt; }
      if (s.age > 4.5) { smoke.splice(i, 1); continue; }
      g.fillStyle = "rgba(" + col + "," + (0.28 * (1 - s.age / 4.5)).toFixed(3) + ")"; g.beginPath(); g.arc(s.x, s.y, s.r, 0, 6.283); g.fill();
    }
  }

  function drawBirds(g, t, dt) {
    if (scene.night || still || scene.fog || scene.wind > 45 || !(scene.kind === "clear" || scene.kind === "cloud")) return;
    if (!birds) {
      birdWait -= dt;
      if (birdWait > 0) return;
      var n = 3 + Math.floor(Math.random() * 3), y = rr(0.12, 0.6) * hz;
      birds = { x: -40, y: y, v: rr(28, 40) * u, list: [] };
      for (var i = 0; i < n; i++) birds.list.push({ dx: -i * rr(10, 16) * u, dy: (i % 2 ? 1 : -1) * Math.ceil(i / 2) * rr(5, 8) * u, ph: rr(0, 6) });
    }
    birds.x += birds.v * dt; birds.y += Math.sin(t / 900) * 3 * dt;
    g.strokeStyle = lowSun() ? "rgba(60,40,50,.7)" : "rgba(30,40,55,.6)"; g.lineWidth = 1.3 * u; g.lineCap = "round";
    g.beginPath();
    birds.list.forEach(function (b) {
      var x = birds.x + b.dx, y = birds.y + b.dy, f = Math.sin(t / 110 + b.ph) * 3 * u, s = 5 * u;
      g.moveTo(x - s, y - f * 0.6); g.quadraticCurveTo(x - s * 0.4, y - 2 * u - f, x, y); g.quadraticCurveTo(x + s * 0.4, y - 2 * u - f, x + s, y - f * 0.6);
    });
    g.stroke();
    if (birds.x > W + 120) { birds = null; birdWait = rr(10, 25); }
  }

  function drawBlades(g, t) {
    var ts = t / 1000, wf = scene.wind / 60, speed = 1.1 + wf * 1.6;
    var cols = [shade(pal.grass[1], -0.12), shade(pal.grass[0], scene.kind === "snow" ? -0.12 : 0.05)];
    g.lineWidth = 1.1 * u; g.lineCap = "round";
    [0, 1].forEach(function (k) {
      g.strokeStyle = cols[k]; g.beginPath();
      for (var i = 0; i < blades.length; i++) {
        var b = blades[i];
        if (b.dark !== !k) continue;
        var sw = still ? b.h * 0.15 : (Math.sin(ts * speed + b.ph + b.x * 0.015) * (0.12 + wf * 0.25) + wf * 0.35 + 0.08) * b.h;
        g.moveTo(b.x, b.y); g.quadraticCurveTo(b.x + sw * 0.25, b.y - b.h * 0.6, b.x + sw, b.y - b.h + Math.abs(sw) * 0.25);
        b.tip = [b.x + sw, b.y - b.h + Math.abs(sw) * 0.25];
      }
      g.stroke();
    });
    for (var j = 0; j < blades.length; j++) {
      var fb = blades[j];
      if (!fb.flower || !fb.tip) continue;
      g.fillStyle = scene.night ? "rgba(170,175,200,.6)" : fb.fc; g.beginPath(); g.arc(fb.tip[0], fb.tip[1], 1.7 * u, 0, 6.283); g.fill();
    }
  }

  function drawCanopy(g, t, dt) {
    if (!spot.canopy) return;
    var ts = t / 1000, cx = spot.canopy[0], cy = spot.canopy[1], wf = scene.wind / 60;
    var sway = still ? 0 : Math.sin(ts * (0.9 + wf)) * (1 + wf * 4) * u;
    var sz = 44 * u, clusters = [[-26, 4, 0], [24, 2, 0], [-6, 12, 0], [-14, -14, 1], [16, -16, 1], [0, -28, 1], [-28, -6, 1], [28, -4, 1], [2, -6, 1], [-12, 6, 1], [14, 8, 1]];
    for (var i = 0; i < clusters.length; i++) {
      var c = clusters[i], k = (1 + Math.abs(c[1]) / 30) * (c[2] ? 1 : 0.7), dx = sway * k + (still ? 0 : Math.sin(ts * 2.3 + i) * 0.6 * u * (1 + wf));
      g.drawImage(leafSprites[c[2]], cx + c[0] * u - sz / 2 + dx, cy + c[1] * u - sz / 2, sz, sz);
    }
    // leaves blown off in a strong wind
    if (!still && scene.wind > 25 && scene.kind !== "snow") {
      if (leaves.length < 6 && Math.random() < dt * (scene.wind - 20) / 30) leaves.push({ x: cx + rr(-25, 25) * u, y: cy + rr(-10, 15) * u, r: rr(0, 6), vy: rr(10, 22) * u, vx: (scene.wind * 0.7 + rr(-5, 10)) * u, age: 0 });
      g.fillStyle = shade(pal.grass[0], -0.05);
      for (var j = leaves.length - 1; j >= 0; j--) {
        var l = leaves[j]; l.age += dt; l.x += l.vx * dt; l.y += l.vy * dt + Math.sin(l.age * 4) * 0.6; l.r += dt * 5;
        if (l.x > W + 20 || l.y > H || l.age > 8) { leaves.splice(j, 1); continue; }
        g.beginPath(); g.ellipse(l.x, l.y, 2.6 * u, 1.2 * u * Math.abs(Math.cos(l.r)) + 0.3, l.r * 0.5, 0, 6.283); g.fill();
      }
    }
  }

  function frame(t) {
    raf = 0;
    if (!running) return;
    var dt = Math.min(0.1, (t - last) / 1000 || 0.016);
    if (!still && t - last < 30) { raf = requestAnimationFrame(frame); return; } // about 30 pictures a second is plenty
    last = t;
    var g = ctx, ts = t / 1000;
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.drawImage(L.sky, 0, 0, W, H);

    // stars
    if (stars.length) {
      for (var i = 0; i < stars.length; i++) {
        var s = stars[i], a = still ? 0.7 : 0.45 + 0.4 * Math.sin(ts * s.sp + s.p);
        g.fillStyle = "rgba(255,255,255," + a.toFixed(2) + ")";
        g.fillRect(s.x, s.y, s.r * 1.6, s.r * 1.6);
      }
      if (!still) {
        if (!meteor && Math.random() < dt / 9) meteor = { x: rr(0.1, 0.7) * W, y: rr(0.03, 0.25) * H, life: 0 };
        if (meteor) {
          meteor.life += dt;
          var mx = meteor.x + meteor.life * 520, my = meteor.y + meteor.life * 210, ml = Math.max(0, 1 - meteor.life / 0.8);
          var mgr = g.createLinearGradient(mx, my, mx - 70, my - 28);
          mgr.addColorStop(0, "rgba(255,255,255," + (0.8 * ml).toFixed(2) + ")"); mgr.addColorStop(1, "rgba(255,255,255,0)");
          g.strokeStyle = mgr; g.lineWidth = 1.6; g.beginPath(); g.moveTo(mx, my); g.lineTo(mx - 70, my - 28); g.stroke();
          if (meteor.life > 0.8) meteor = null;
        }
      }
    }
    drawSunMoon(g, t);

    // high wispy cloud, then the big clouds
    for (var w = 0; w < cirrus.length; w++) {
      var ci = cirrus[w];
      if (!still) ci.x += ci.v * dt;
      if (ci.x > W + 10) ci.x = -520 * ci.s - rr(0, 100);
      g.globalAlpha = ci.a; g.drawImage(ci.img, ci.x, ci.y, 520 * ci.s, 140 * ci.s);
    }
    for (var c = 0; c < clouds.length; c++) {
      var cl = clouds[c];
      if (!still) cl.x += cl.v * dt;
      var cw = 260 * cl.s, chh = 136 * cl.s;
      if (cl.x > W + 10) { var nc = newCloud(-cw - rr(0, 80)); nc.y = cl.y; nc.s = cl.s; nc.v = cl.v; clouds[c] = cl = nc; cw = 260 * cl.s; chh = 136 * cl.s; }
      g.globalAlpha = cl.a; g.drawImage(cl.img, cl.x, cl.y, cw, chh);
    }
    g.globalAlpha = 1;
    drawBirds(g, t, dt);

    g.drawImage(L.far, 0, 0, W, H);
    drawWater(g, t, dt);
    g.drawImage(L.land, 0, 0, W, H);
    drawSmoke(g, dt);
    drawBlades(g, t);
    drawCanopy(g, t, dt);
    if (walker) {
      var sc = 1.8 * u;
      walker.update(dt, ts, sc, still);
      walker.draw(g, yNear(walker.x) + 2 * u, sc, ts, scene.night);
    }

    // fog banks
    if (scene.fog) {
      for (var f = 0; f < 5; f++) {
        var fy = hz - H * 0.08 + f * H * 0.07, off = still ? 0 : (ts * (8 + f * 3)) % (W + 400);
        g.globalAlpha = 0.55 - f * 0.05;
        g.drawImage(fogSprite, off - 400, fy, W * 0.9 + 400, 90);
        g.drawImage(fogSprite, off - W - 300, fy + 20, W * 0.9 + 400, 90);
      }
      g.globalAlpha = 1;
      g.fillStyle = scene.night ? "rgba(60,70,82,.25)" : "rgba(225,230,235,.28)"; g.fillRect(0, 0, W, H);
    }

    // rain, and small splashes where it hits the hill
    if (drops.length) {
      var slant = Math.min(0.45, scene.wind / 90) + 0.06;
      g.strokeStyle = scene.night ? "rgba(170,190,220,.32)" : "rgba(225,235,250,.42)";
      g.lineWidth = scene.drizzle ? 1 : 1.2; g.lineCap = "round";
      g.beginPath();
      for (var d = 0; d < drops.length; d++) {
        var dr = drops[d];
        if (!still) { dr.y += dr.v * dt; dr.x += dr.v * slant * dt; }
        if (dr.y > H + 20 || dr.x > W + 40) { drops[d] = dr = newDrop(false); }
        g.moveTo(dr.x, dr.y); g.lineTo(dr.x - dr.len * slant, dr.y - dr.len);
      }
      g.stroke();
      if (!still && !scene.drizzle) {
        var sr = [0, 20, 45, 80][scene.rain] * W / 400;
        if (Math.random() < sr * dt) { var sx = Math.random() * W; splashes.push({ x: sx, y: yNear(sx) + 3 + Math.random() * H * 0.12, age: 0 }); }
        g.strokeStyle = "rgba(230,240,255,.55)"; g.lineWidth = 0.9; g.beginPath();
        for (var p = splashes.length - 1; p >= 0; p--) {
          var sp = splashes[p]; sp.age += dt;
          if (sp.age > 0.25) { splashes.splice(p, 1); continue; }
          var e = sp.age / 0.25 * 4 * u;
          g.moveTo(sp.x - e, sp.y - e * 0.6); g.lineTo(sp.x - e * 0.3, sp.y); g.moveTo(sp.x + e, sp.y - e * 0.6); g.lineTo(sp.x + e * 0.3, sp.y);
        }
        g.stroke();
      }
    }
    // snow
    if (flakes.length) {
      g.fillStyle = "rgba(255,255,255,.85)";
      g.beginPath();
      for (var k = 0; k < flakes.length; k++) {
        var fl = flakes[k];
        if (!still) { fl.y += fl.v * dt; fl.p += dt; fl.x += (scene.wind / 6 + Math.cos(fl.p) * fl.sw) * dt; }
        if (fl.y > H + 8 || fl.x > W + 10) flakes[k] = fl = newFlake(false);
        g.moveTo(fl.x + fl.r, fl.y); g.arc(fl.x, fl.y, fl.r, 0, 6.283);
      }
      g.fill();
    }
    // lightning: a bolt with a glow, at most every few seconds
    if (scene.storm && !still) {
      if (t > nextFlash) { flash = 1; nextFlash = t + rr(5000, 11000); bolt = makeBolt(); }
      if (flash > 0) {
        g.fillStyle = "rgba(235,240,255," + (0.3 * flash).toFixed(3) + ")"; g.fillRect(0, 0, W, H);
        if (bolt && flash > 0.5) {
          g.lineJoin = "round";
          g.strokeStyle = "rgba(200,215,255," + (0.35 * flash).toFixed(2) + ")"; g.lineWidth = 7; strokeBolt(g);
          g.strokeStyle = "rgba(255,255,255," + flash.toFixed(2) + ")"; g.lineWidth = 2.2; strokeBolt(g);
        }
        flash -= dt * 2.4;
      }
    }

    // the old scene fading out after a change
    if (fade) {
      fade.a -= dt * 1.2;
      if (fade.a <= 0) fade = null;
      else { g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = fade.a; g.drawImage(fade.img, 0, 0); g.globalAlpha = 1; }
    }
    if (!still) raf = requestAnimationFrame(frame);
  }
  function strokeBolt(g) {
    g.beginPath();
    bolt.forEach(function (seg) { seg.forEach(function (p, j) { if (j) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); });
    g.stroke();
  }
  function makeBolt() {
    var x = rr(0.15, 0.85) * W, y = H * 0.04, main = [[x, y]], segs = [main];
    while (y < hz - 6) {
      y += rr(12, 26); x += rr(-16, 16); main.push([x, y]);
      if (Math.random() < 0.18) { // a fork
        var fx = x, fy = y, fork = [[fx, fy]];
        for (var i = 0; i < 4; i++) { fy += rr(8, 18); fx += rr(6, 18) * (Math.random() < 0.5 ? -1 : 1); fork.push([fx, fy]); }
        segs.push(fork);
      }
    }
    return segs;
  }

  // ---------- setup ----------
  function size(force) {
    if (!cv) return;
    var nW = root.innerWidth, nH = root.innerHeight;
    // the keyboard opening (or a bar sliding) changes only the height: keep the picture as it is
    if (!force && W && nW === W && (nH < H || nH - H < H * 0.12)) return;
    var oldW = W, oldTarget = spot.animal;
    DPR = Math.min(root.devicePixelRatio || 1, 1.75);
    W = nW; H = nH;
    cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
    cv.style.width = W + "px"; cv.style.height = H + "px";
    layout();
    if (walker && oldW) { // keep the animal's progress across a turn of the phone
      var left = Math.max(0, walker.x - oldTarget) * (W / oldW);
      walker.target = spot.animal; walker.x = spot.animal + left;
    }
    if (scene) build();
  }
  function build() {
    makeNoise(); layout();
    paintSky(); paintFar(); paintLand(); makeCloudSprites(); makeMovers();
    var A = root.SJAnimals;
    if (A) {
      var kind = A.pick(scene);
      if (!walker || walker.kind !== kind) walker = new A.Walker(kind, W + 60 * u, spot.animal);
      else walker.target = spot.animal;
    }
  }
  function kick() {
    if (!running || raf) return;
    last = performance.now() - 40;
    raf = requestAnimationFrame(frame);
  }

  var api = {
    start: function (canvas) {
      cv = canvas; ctx = cv.getContext("2d");
      var mq = root.matchMedia ? root.matchMedia("(prefers-reduced-motion: reduce)") : null;
      still = !!(mq && mq.matches);
      if (mq && mq.addEventListener) mq.addEventListener("change", function (e) { still = e.matches; kick(); });
      var rt;
      root.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { size(false); kick(); }, 120); });
      root.addEventListener("orientationchange", function () { setTimeout(function () { size(true); kick(); }, 250); });
      document.addEventListener("visibilitychange", function () { running = document.visibilityState === "visible" && !!scene; if (running) kick(); });
      size(true);
    },
    /** Changes the scene; returns the colours the rest of the page should use. */
    set: function (o) {
      var s = describe(o || {});
      var same = scene && scene.key === s.key && scene.sunUp === s.sunUp && scene.rain === s.rain && scene.snow === s.snow && scene.clouds === s.clouds && Math.abs(scene.wind - s.wind) < 8;
      if (!same && cv) {
        if (scene && W) { var snap = layer(cv.width, cv.height); snap.getContext("2d").drawImage(cv, 0, 0); fade = { img: snap, a: 1 }; }
        scene = s; pal = P[s.key];
        if (W) build();
        running = document.visibilityState !== "hidden";
        kick();
        if (still) setTimeout(function () { fade = null; last = 0; frame(performance.now()); }, 50);
      }
      return api.colours();
    },
    colours: function () {
      return { tint: pal.tint, top: pal.sky[0], bottom: shade(pal.grass[1], -0.35), night: scene ? scene.night : false, kind: scene ? scene.kind : "clear" };
    },
    scene: function () { return scene; },
    animal: function () { return walker ? walker.kind : null; },
    _describe: describe
  };
  root.SJSky = api;
})(this);
