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
  // Painted in the soft, bright, airy colours of the pictures Jac sent (own colours, not taken from them).
  // sky: top, middle and horizon; far: distant hills; shore: the left shore (light, dark); grass: the near hill
  // (lit top, body); water: the lake (far edge, middle, near edge); deep: the colour the page fades to below the
  // hill (top, bottom); tint: the frosted cards (r,g,b).
  var P = {
    clearDay:   { sky: ["#2a78e2", "#58a4ee", "#bfe4f8"], far: "#8fb6d6", shore: ["#86b89a", "#5f9a82"], grass: ["#b4e09a", "#6db584"], water: ["#a6dcf2", "#45b9e2", "#8fdcef"], deep: ["#4996e4", "#2f72d6"], tint: "52,128,206" },
    clearDawn:  { sky: ["#34478a", "#a885b0", "#f7c09a"], far: "#a99bb8", shore: ["#8a9a8e", "#65786e"], grass: ["#b8c98e", "#6f9474"], water: ["#f0c2a8", "#8e9cc8", "#d8b2b0"], deep: ["#7c76ac", "#4f5592"], tint: "96,88,150" },
    clearDusk:  { sky: ["#2c3678", "#a06c98", "#f3a676"], far: "#9783a8", shore: ["#7c8a80", "#56685e"], grass: ["#a9b97f", "#61866a"], water: ["#e6a88e", "#7a83b8", "#c99aa0"], deep: ["#6c5f9c", "#423f82"], tint: "86,72,140" },
    clearNight: { sky: ["#07112e", "#13265a", "#2d467e"], far: "#26385e", shore: ["#21384a", "#162838"], grass: ["#2c4a46", "#18302e"], water: ["#34528a", "#1a3264", "#2a4678"], deep: ["#132650", "#0a1636"], tint: "24,40,84" },
    cloudDay:   { sky: ["#6b84a2", "#97abc2", "#cdd9e4"], far: "#a3b4c4", shore: ["#8aa894", "#6a8c78"], grass: ["#a6c896", "#6f9a7e"], water: ["#bccbd8", "#7f9db6", "#aac0d0"], deep: ["#6f8fb2", "#4f6f96"], tint: "70,98,132" },
    cloudNight: { sky: ["#0f1620", "#1c2634", "#2f3a4b"], far: "#2e394a", shore: ["#243028", "#18221c"], grass: ["#2a3a30", "#18241e"], water: ["#34425a", "#1c2638", "#2a3648"], deep: ["#18222f", "#0e141d"], tint: "28,38,54" },
    rainDay:    { sky: ["#47596e", "#6e8094", "#a2b0be"], far: "#8494a3", shore: ["#6f8a76", "#526c5c"], grass: ["#8eaa82", "#5d806a"], water: ["#98a8b8", "#5f7890", "#889cae"], deep: ["#536a84", "#3a4e66"], tint: "52,70,94" },
    rainNight:  { sky: ["#0b1119", "#171f2b", "#27313f"], far: "#283240", shore: ["#1d2722", "#131b17"], grass: ["#223028", "#121c17"], water: ["#2c3848", "#161e2a", "#222c3a"], deep: ["#141b26", "#0a0f16"], tint: "22,30,42" },
    stormDay:   { sky: ["#232a37", "#3d4656", "#687282"], far: "#5a6472", shore: ["#4c5e50", "#36463a"], grass: ["#5f7458", "#3b5040"], water: ["#6a7684", "#3a4654", "#56626f"], deep: ["#3b4454", "#252c38"], tint: "36,42,56" },
    fogDay:     { sky: ["#94a0ac", "#b4bec7", "#d8dee3"], far: "#c4cbd2", shore: ["#a9b6ad", "#93a299"], grass: ["#a9b9a2", "#82967f"], water: ["#cfd6dc", "#aab6c0", "#c2cad1"], deep: ["#a1acb8", "#7f8b98"], tint: "92,104,118" },
    fogNight:   { sky: ["#1b2229", "#27303a", "#3b444f"], far: "#3d4650", shore: ["#323b35", "#272f2a"], grass: ["#334030", "#222c22"], water: ["#3f4852", "#262e36", "#353e48"], deep: ["#2b343e", "#1b2129"], tint: "38,46,56" },
    snowDay:    { sky: ["#7489a4", "#a2b4c9", "#d6e0ea"], far: "#c2cfdc", shore: ["#eef3f8", "#cfdae5"], grass: ["#f4f8fb", "#c9d6e3"], water: ["#b0c2d4", "#7890aa", "#a0b4c8"], deep: ["#8aa2c0", "#5f7896"], tint: "78,98,128" },
    snowNight:  { sky: ["#121a28", "#212b3c", "#384453"], far: "#404c5c", shore: ["#5e6c7c", "#4a5664"], grass: ["#6c7a88", "#44505e"], water: ["#3e4a5c", "#1e2634", "#323e4e"], deep: ["#2c3748", "#1a2230"], tint: "30,40,56" }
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

  /** The sky's own colour, which fills cloud shadows a little (1.8). */
  function skyAmb() { var c = rgb(pal.sky[1]); return c.join(","); }

  // ---------- state ----------
  var cv, ctx, W = 0, H = 0, DPR = 1, hz = 0, crest = 0, u = 1, wide = false;
  var scene = null, pal = P.clearDay;
  var L = {}, cloudSprites = [], cirrusSprites = [], fogSprite, leafSprites = [], canopy = [], noise = null, fade = null;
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
    crest = Math.min(H * 0.55, 600) + 6; // the hill top sits just above the first card (style.css .hero, 1.6)
    hz = crest - clamp(H * 0.09, 60, 110);
    seed = 11;
    nearH = { a1: H * 0.008, f1: (5 + rnd() * 3) / W, p1: rnd() * 6.28, a2: H * 0.004, f2: (13 + rnd() * 6) / W, p2: rnd() * 6.28 };
    shoreH = { a: H * 0.004, f: 17 / W, p: rnd() * 6.28 };
    spot = {
      animal: W * (wide ? 0.44 : 0.74),
      tree: W * (wide ? 0.64 : 0.92),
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

  // ---------- painting helpers ----------
  // Value noise and fractal noise, for clouds, water and grass that look painted rather than flat.
  var PERM = null;
  function makePerm() {
    if (PERM) return;
    PERM = new Uint8Array(512);
    var p = [], i, s = 1234567;
    for (i = 0; i < 256; i++) p.push(i);
    for (i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; var j = s % (i + 1), t = p[i]; p[i] = p[j]; p[j] = t; }
    for (i = 0; i < 512; i++) PERM[i] = p[i & 255];
  }
  function hash(x, y) { return PERM[(PERM[x & 255] + (y & 255)) & 511] / 255; }
  function vnoise(x, y) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, oct) {
    var s = 0, a = 0.5, f = 1, n = 0;
    for (var i = 0; i < oct; i++) { s += a * vnoise(x * f + i * 17.3, y * f - i * 9.1); n += a; a *= 0.5; f *= 2.03; }
    return s / n;
  }
  function col3(s) { return s.split(",").map(Number); }
  /**
   * Paints cloud texture pixel by pixel. o: { w, h, scale (px per noise unit), stretch (x), env(u, v) 0..1 (where
   * cloud may be), th (how much of the noise shows), soft, alpha, cols [light, body, shade] "r,g,b", seed }
   * 1.8, for realism: the noise is "warped" so edges billow and curl like real cumulus rather than blot, and each
   * point is lit by looking a few steps towards the sun (o.lx, o.ly, in noise units) and dimming by how much cloud is
   * in the way, so clouds get bright sunlit sides, soft self-shadow, darker flat bases and a thin bright rim where they
   * are thin. o.amb: the sky colour that fills the shadows; o.absorb: how dark thick cloud gets; o.warp; o.billow.
   */
  function noiseClouds(o) {
    makePerm();
    var c = layer(o.w, o.h), g = c.getContext("2d"), img = g.createImageData(c.width, c.height), d = img.data;
    var Lc = col3(o.cols[0]), B = col3(o.cols[1]), S = col3(o.cols[2]), A = o.amb ? col3(o.amb) : S;
    var sx = o.seed * 13.7, sy = o.seed * 7.3, k = 0, cw = c.width, ch = c.height;
    var base = o.base == null ? 0.18 : o.base, warp = o.warp == null ? 0.55 : o.warp, absorb = o.absorb == null ? 5 : o.absorb, billow = !!o.billow;
    var lx = o.lx == null ? 0.22 : o.lx, ly = o.ly == null ? -0.3 : o.ly, ll = Math.sqrt(lx * lx + ly * ly) || 1;
    lx /= ll; ly /= ll;
    var stepU = [0.07, 0.16, 0.3], du = o.scale * o.stretch / cw, dv = o.scale / ch; // noise units to picture fractions
    function shape(x, y, oct) { // fractal noise, optionally with rounded "billows"
      if (!billow) return fbm(x, y, oct);
      var s = 0, a = 0.5, f = 1, n = 0;
      for (var i = 0; i < oct; i++) { var v = vnoise(x * f + i * 17.3, y * f - i * 9.1); s += a * (i ? 1 - Math.abs(2 * v - 1) * 0.9 : v); n += a; a *= 0.5; f *= 2.03; }
      return s / n;
    }
    for (var y = 0; y < ch; y++) {
      for (var x = 0; x < cw; x++, k += 4) {
        var u = x / cw, v = y / ch, e = o.env(u, v);
        if (e <= 0) { d[k + 3] = 0; continue; }
        var nx = x / o.scale / o.stretch + sx, ny = y / o.scale + sy;
        var wx = nx, wy = ny;
        if (warp) { wx += warp * (fbm(nx * 0.55 + 3.1, ny * 0.55 - 1.7, 3) - 0.5) * 2; wy += warp * (fbm(nx * 0.55 - 4.3, ny * 0.55 + 2.9, 3) - 0.5) * 2; }
        var dens = shape(wx, wy, o.oct || 5) * 0.65 + e * 0.6 - o.th;
        var a = clamp(dens / o.soft, 0, 1) * clamp(e / 0.15, 0, 1); // fades out before the edge of where cloud may be
        if (a <= 0) { d[k + 3] = 0; continue; }
        // how much cloud lies between this point and the sun
        var od = 0;
        for (var j = 0; j < 3; j++) {
          var su = stepU[j], ox = lx * su, oy = ly * su;
          var dd = fbm(wx + ox, wy + oy, 3) * 0.65 + o.env(clamp(u + ox * du, 0, 1), clamp(v + oy * dv, 0, 1)) * 0.6 - o.th;
          if (dd > 0) od += dd * su;
        }
        var T = Math.exp(-od * absorb * 6);
        var lit = clamp(base + T * 0.95 - v * 0.22 + (1 - a) * T * 0.35, 0, 1); // + a bright rim where the cloud is thin
        var r, gg, b;
        if (lit > 0.5) { var f = (lit - 0.5) * 2; r = B[0] + (Lc[0] - B[0]) * f; gg = B[1] + (Lc[1] - B[1]) * f; b = B[2] + (Lc[2] - B[2]) * f; }
        else { var f2 = lit * 2; r = S[0] + (B[0] - S[0]) * f2; gg = S[1] + (B[1] - S[1]) * f2; b = S[2] + (B[2] - S[2]) * f2; }
        var am = (1 - lit) * 0.25; // shadows pick up a little of the sky's colour
        d[k] = r + (A[0] - r) * am; d[k + 1] = gg + (A[1] - gg) * am; d[k + 2] = b + (A[2] - b) * am; d[k + 3] = 255 * a * o.alpha;
      }
    }
    g.putImageData(img, 0, 0);
    return c;
  }
  function makeNoise() {
    if (noise) return;
    noise = layer(128, 128);
    var g = noise.getContext("2d"), d = g.createImageData(128, 128);
    for (var i = 0; i < d.data.length; i += 4) { var v = Math.random() < 0.5 ? 0 : 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = Math.random() * 255; }
    g.putImageData(d, 0, 0);
  }
  /** Fine film grain at the screen's own pixels, so the picture looks painted rather than flat. */
  function grain(g, x, y, w, h, a) {
    var p = g.createPattern(noise, "repeat");
    if (p.setTransform && root.DOMMatrix) p.setTransform(new DOMMatrix().scale(1 / DPR));
    g.save(); g.globalAlpha = a; g.fillStyle = p; g.fillRect(x, y, w, h); g.restore();
  }

  /**
   * 1.8: a texture of light and shade from fractal noise, painted at half the screen's size and laid over a layer.
   * fn(x, y) gives [noise x, noise y] for a point (so patches can shrink with distance); cols: [dark "r,g,b", light
   * "r,g,b"]; a: strength; top/bottom: the band to cover.
   */
  function mottle(g, top, bottom, fn, cols, a, oct) {
    makePerm();
    var q = 2, w = Math.ceil(W / q), h = Math.ceil((bottom - top) / q);
    if (h <= 0) return;
    var c = layer(w, h), cg = c.getContext("2d"), img = cg.createImageData(w, h), d = img.data, Dk = col3(cols[0]), Lt = col3(cols[1]), k = 0;
    for (var y = 0; y < h; y++) for (var x = 0; x < w; x++, k += 4) {
      var p = fn(x * q, top + y * q), n = fbm(p[0], p[1], oct || 4) - 0.5, C = n < 0 ? Dk : Lt;
      d[k] = C[0]; d[k + 1] = C[1]; d[k + 2] = C[2]; d[k + 3] = clamp(Math.abs(n) * 2.4, 0, 1) * 255 * a;
    }
    cg.putImageData(img, 0, 0);
    g.save(); g.imageSmoothingQuality = "high"; g.drawImage(c, 0, top, w * q, h * q); g.restore();
  }

  // ---------- static layers ----------
  function paintSky() {
    var o = hiLayer(), g = o.g, s = pal.sky;
    var grad = g.createLinearGradient(0, 0, 0, hz);
    // 1.8: like a real sky, the blue deepens overhead and pales quickly in the last stretch above the horizon
    grad.addColorStop(0, shade(s[0], -0.06)); grad.addColorStop(0.3, s[0]); grad.addColorStop(0.62, s[1]); grad.addColorStop(0.88, s[2]);
    grad.addColorStop(1, scene.night ? s[2] : mix(s[2], "#ffffff", grey() ? 0.15 : 0.35));
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    if (!scene.night && scene.kind === "clear" && !lowSun()) { // the bright haze around the sun (sunlight scattered by the air)
      var sp0 = sunPos(), mie = g.createRadialGradient(sp0.x, sp0.y, 0, sp0.x, sp0.y, Math.max(W, hz) * 0.95);
      mie.addColorStop(0, "rgba(255,252,236,.55)"); mie.addColorStop(0.18, "rgba(240,248,255,.22)"); mie.addColorStop(1, "rgba(220,236,255,0)");
      g.fillStyle = mie; g.fillRect(0, 0, W, hz + 4);
    }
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
    // painted cloud texture across the sky: a wispy, dappled patch on fair days, a full textured deck when grey
    var cc = cloudCols(), half = DPR >= 2 ? 1 : 1.25, tw = Math.ceil(W / half), th = Math.ceil((hz + 10) / half), tex = null; // 1.8: finer than before (was 2)
    if (scene.clouds >= 6 || scene.fog) {
      tex = noiseClouds({ w: tw, h: th, scale: 70 / half * u, stretch: 2.2, th: scene.kind === "storm" ? 0.05 : 0.18, soft: 0.35, alpha: scene.fog ? 0.7 : 0.95, cols: cc, seed: 3, amb: skyAmb(), absorb: scene.kind === "storm" ? 6 : 4,
        lx: (spot.sunX / W - 0.5) * 0.6, ly: -1,
        env: function (a, b) { return 1 - b * 0.55; } });
    } else if (scene.clouds >= 1 || !scene.night) {
      var cx = wide ? 0.62 : 0.55;
      tex = noiseClouds({ w: tw, h: th, scale: 26 / half * u, stretch: 2.6, th: 0.56, soft: 0.22, alpha: scene.night ? 0.35 : 0.85, cols: cc, seed: 5, absorb: 1.2, warp: 0.8, amb: skyAmb(),
        env: function (a, b) { // a soft diagonal streak from the top towards the right, like high fair-weather cloud
          var dx = a - (cx + (0.42 - b) * 0.55), band = 1 - Math.abs(dx) / 0.32;
          return clamp(band, 0, 1) * clamp(1 - b * 1.15, 0, 1) * (scene.clouds >= 2 ? 1 : 0.8);
        } });
    }
    if (tex) { g.imageSmoothingQuality = "high"; g.drawImage(tex, 0, 0, tw * half, th * half); }
    if (!scene.night) { // a gentle shade behind the big white text at the top left, so it stays readable over bright cloud
      var sc = g.createRadialGradient(W * 0.18, H * 0.16, 0, W * 0.18, H * 0.16, Math.max(W * 0.6, H * 0.3));
      sc.addColorStop(0, "rgba(14,40,80,.2)"); sc.addColorStop(1, "rgba(14,40,80,0)");
      g.fillStyle = sc; g.fillRect(0, 0, W, hz);
    }
    grain(g, 0, 0, W, hz, 0.012);
    L.sky = o.c;
  }

  function paintFar() {
    var o = hiLayer(), g = o.g, haze = pal.sky[2], wa = pal.water, x;
    // the lake: light at the far edge, a bright band in the middle, paler again near the shore
    var bottom = crest + H * 0.04;
    var wg = g.createLinearGradient(0, hz, 0, bottom);
    wg.addColorStop(0, wa[0]); wg.addColorStop(0.45, wa[1]); wg.addColorStop(1, wa[2]);
    g.fillStyle = wg; g.fillRect(0, hz, W, H - hz);
    // long streaks of light and shade, closer together near the horizon
    seed = 61;
    var nS = Math.round(W * 0.9), streakDark = shade(wa[1], -0.3);
    for (var b = 0; b < nS; b++) {
      var f = Math.pow(rnd(), 1.7), by = hz + 1 + f * (bottom - hz), bx = rnd() * W * 1.2 - W * 0.1, bw = (20 + rnd() * 160) * u * (0.4 + f);
      var light = rnd() < 0.62;
      g.fillStyle = light ? "#ffffff" : streakDark; g.globalAlpha = light ? (scene.night ? 0.05 : 0.16) * (0.4 + rnd()) : 0.06 + rnd() * 0.08;
      g.fillRect(bx, by, bw, (0.5 + f * 1.6) * Math.max(1, u * 0.8));
    }
    g.globalAlpha = 1;
    // 1.8: wind ripples on the lake, long and thin far away and broader close up, like real water seen low down
    mottle(g, hz + 1, bottom, function (x, y) { var p = clamp((y - hz) / (bottom - hz), 0.02, 1); return [x / (90 * p + 12) / u, (y - hz) / (2.2 * p + 0.5) / u]; },
      [scene.night ? "8,16,40" : shade(wa[1], -0.35).replace(/^rgb\(|\)$/g, ""), scene.night ? "120,140,190" : "255,255,255"], scene.night ? 0.2 : 0.22, 4);
    // distant hazy hills: a long low coast on the left and islands on the right
    var hills = hiLayer(), mainG = g;
    g = hills.g; // 1.9: the hills go on their own layer so the lake can mirror them
    function row(yb, amp, f, ph, col, from, to) {
      g.fillStyle = col; g.beginPath(); g.moveTo(from, hz + 1);
      for (var xx = from; xx <= to; xx += 3) {
        var e = Math.sin(Math.PI * clamp((xx - from) / (to - from), 0, 1));
        g.lineTo(xx, yb - amp * e * (0.6 + 0.4 * Math.sin(xx * f + ph)) - amp * 0.25 * e * Math.sin(xx * f * 3.1 + ph));
      }
      g.lineTo(to, hz + 1); g.closePath(); g.fill();
    }
    var farCol = mix(pal.far, haze, 0.35);
    row(hz, H * 0.02, 6 / W, 1.3, mix(pal.far, haze, 0.6), W * 0.25, W * 1.15);
    row(hz, H * 0.028, 9 / W, 4.1, farCol, W * 0.66, W * 1.08);
    row(hz, H * 0.012, 20 / W, 2.2, mix(pal.far, haze, 0.45), W * (wide ? 0.18 : 0.33), W * (wide ? 0.27 : 0.45));
    row(hz, H * 0.016, 11 / W, 0.4, mix(pal.far, haze, 0.5), -W * 0.05, W * 0.3);
    // light on the hills from above, haze thickening towards their feet
    g.globalCompositeOperation = "source-atop";
    var hl = g.createLinearGradient(0, hz - H * 0.035, 0, hz);
    hl.addColorStop(0, rgba("#ffffff", scene.night ? 0.02 : 0.1)); hl.addColorStop(1, rgba(haze, 0.35));
    g.fillStyle = hl; g.fillRect(0, hz - H * 0.05, W, H * 0.05 + 1);
    g.globalCompositeOperation = "source-over";
    g = mainG;
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(hills.c, 0, 0);
    // their reflection in the lake: upside down, squashed, blurred and faint, broken up by the ripples drawn later
    if (!scene.fog) {
      var kk = 0.7;
      g.save(); g.beginPath(); g.rect(0, hz * DPR, W * DPR, H * 0.06 * DPR); g.clip();
      g.globalAlpha = scene.rain ? 0.12 : 0.22; g.filter = "blur(" + (1.2 * DPR) + "px)";
      g.setTransform(1, 0, 0, -kk, 0, hz * DPR * (1 + kk)); g.drawImage(hills.c, 0, 0);
      g.restore(); g.filter = "none"; g.globalAlpha = 1;
    }
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    // the far shore's reflection and the haze over it
    g.fillStyle = rgba(haze, 0.25); g.fillRect(0, hz, W, 2);
    var hg = g.createLinearGradient(0, hz - H * 0.04, 0, hz + 6);
    hg.addColorStop(0, rgba(haze, 0)); hg.addColorStop(1, rgba(haze, scene.fog ? 0.75 : 0.5));
    g.fillStyle = hg; g.fillRect(0, hz - H * 0.04, W, H * 0.04 + 6);
    // a small island with a lighthouse
    var lx = spot.light, ly = hz + (crest - hz) * 0.2, s = u;
    g.fillStyle = mix(pal.shore[1], haze, 0.4); g.beginPath(); g.ellipse(lx, ly, 22 * s, 4.5 * s, 0, Math.PI, 0); g.fill();
    g.fillStyle = mix(pal.shore[0], haze, 0.3); g.beginPath(); g.ellipse(lx - 4 * s, ly, 13 * s, 3 * s, 0, Math.PI, 0); g.fill();
    var tw = 3.4 * s, th = 17 * s, top = ly - 3 * s - th, white = scene.night ? "#9aa6bd" : "#f6f3ec";
    var tg = g.createLinearGradient(lx - tw, 0, lx + tw, 0); tg.addColorStop(0, white); tg.addColorStop(1, shade(scene.night ? "#9aa6bd" : "#f6f3ec", -0.18));
    g.fillStyle = tg; g.beginPath(); g.moveTo(lx - tw, ly - 3 * s); g.lineTo(lx - tw * 0.7, top); g.lineTo(lx + tw * 0.7, top); g.lineTo(lx + tw, ly - 3 * s); g.closePath(); g.fill();
    g.fillStyle = scene.night ? "#7a3a3a" : "#c8423a"; g.fillRect(lx - tw * 0.85, top + th * 0.35, tw * 1.7, th * 0.2); g.fillRect(lx - tw * 0.78, top + th * 0.05, tw * 1.56, th * 0.13);
    g.fillStyle = "#3a3f4a"; g.fillRect(lx - tw * 0.9, top - 4.5 * s, tw * 1.8, 4.5 * s);
    g.fillStyle = scene.night ? "#2a2f3a" : "#5b6070"; g.beginPath(); g.moveTo(lx - tw, top - 4.5 * s); g.lineTo(lx, top - 8 * s); g.lineTo(lx + tw, top - 4.5 * s); g.closePath(); g.fill();
    spot.lamp = [lx, top - 2.3 * s];
    g.fillStyle = rgba(scene.night ? "#9aa6bd" : "#ffffff", 0.14); g.fillRect(lx - tw * 0.8, ly + 1, tw * 1.6, th * 0.6);
    grain(g, 0, hz - H * 0.05, W, bottom - hz + H * 0.05, 0.015);
    L.far = o.c; L.farBand = [hz - H * 0.1, crest + H * 0.07]; // below that the land covers the lake
  }

  /**
   * 1.9: the far shore as real countryside: fields of slightly different greens (a few of straw or bare earth), each
   * with its own crop texture, edged by dark hedgerows with trees along them, and a few small woods. Worked out pixel
   * by pixel at the screen's own resolution, in rows that follow the hill's shape and get narrower towards the top.
   */
  function fields(g, sl, snow, night) {
    makePerm();
    var top = Math.floor(hz - H * 0.07), x1 = Math.ceil(spot.shoreEnd) + 2, w = Math.ceil(x1 * DPR), h = Math.ceil((sl - top) * DPR);
    if (w < 2 || h < 2) return;
    var c = layer(w, h), cg = c.getContext("2d"), img = cg.createImageData(w, h), d = img.data;
    var A = col3(rgb(pal.shore[0]).join(",")), B = col3(rgb(pal.shore[1]).join(","));
    var hedgeC = col3(shade(pal.shore[1], snow ? -0.4 : -0.38).replace(/^rgb\(|\)$/g, ""));
    var nx = wide ? 7 : 5, ny = 5, cellW = x1 / nx, hw = 0.75 * Math.max(1, u), k = 0;
    var tones = snow ? [[0, 0], [0.04, 0], [-0.04, 0], [0.02, 0]] : night ? [[0, 0], [0.05, 0], [-0.05, 0], [0.03, 0.02]] :
      [[0, 0], [0.1, 0.05], [-0.09, 0], [0.15, 0.12], [-0.14, -0.02], [0.2, 0.3], [0.06, 0.18], [-0.04, 0.34], [0.04, -0.03]]; // [lighter, warmer]
    var ys = [];
    for (var px = 0; px < w; px++) ys[px] = yShore(px / DPR);
    for (var py = 0; py < h; py++) for (px = 0; px < w; px++, k += 4) {
      var x = px / DPR, y = top + py / DPR, yt = ys[px];
      if (y < yt - 1) { d[k + 3] = 0; continue; }
      var depth = Math.max(4, sl - yt), v = clamp((y - yt) / depth, 0, 1), vv = Math.pow(v, 0.75), uu = x / x1;
      var fx = uu * nx + (fbm(uu * 3 + 1.7, vv * 2.2, 3) - 0.5) * 0.9, cx = Math.floor(fx);
      var fy = vv * ny + (fbm(uu * 2.3 + 8.1, vv * 3.1, 3) - 0.5) * 0.7 + hash(cx, 3) * 0.6, cy = Math.floor(fy);
      var cellH = depth / ny * (0.75 * Math.pow(Math.max(v, 0.05), -0.25)), ex = Math.min(fx - cx, cx + 1 - fx) * cellW, ey = Math.min(fy - cy, cy + 1 - fy) * cellH;
      var r = hash(cx * 7 + 3, cy * 13 + 5), tree = fbm(x * 0.22 / u, y * 0.32 / u, 3), edge = Math.min(ex, ey);
      var width = hw * (tree > 0.68 ? 1 + (tree - 0.68) * 26 : 0.7); // trees along the hedges
      var C, lit = 1 - v * 0.16 + (fbm(x * 0.05 / u, y * 0.12 / u, 3) - 0.5) * 0.16;
      if (r < 0.09 && !snow) { // a small wood: bumpy dark canopy
        var bump = fbm(x * 0.6 / u, y * 0.9 / u, 4);
        C = [hedgeC[0] * (0.8 + bump * 0.6), hedgeC[1] * (0.8 + bump * 0.6), hedgeC[2] * (0.8 + bump * 0.6)];
      } else if (edge < width) {
        var sh = tree > 0.68 ? 0.85 + (fbm(x * 0.9 / u, y * 0.9 / u, 2) - 0.5) * 0.5 : 1;
        C = [hedgeC[0] * sh, hedgeC[1] * sh, hedgeC[2] * sh];
      } else {
        var t = tones[Math.floor(r * tones.length)], base = [A[0] + (B[0] - A[0]) * v, A[1] + (B[1] - A[1]) * v, A[2] + (B[2] - A[2]) * v];
        var f = lit * (1 + t[0] + (fbm(x * 0.7 / u, y * 1.4 / u, 2) - 0.5) * 0.06); // a little texture inside each field
        C = [base[0] * f + t[1] * 60, base[1] * f + t[1] * 40, base[2] * f - t[1] * 10];
        if (edge < width + 1.2 * u && ey < ex && fy - cy < 0.5) C = [C[0] * 0.9, C[1] * 0.9, C[2] * 0.9]; // the hedge's shadow below it
      }
      d[k] = clamp(C[0], 0, 255); d[k + 1] = clamp(C[1], 0, 255); d[k + 2] = clamp(C[2], 0, 255); d[k + 3] = 255;
    }
    cg.putImageData(img, 0, 0);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(c, 0, top * DPR); g.restore();
  }

  function paintLand() {
    var o = hiLayer(), g = o.g, x, i, snow = scene.kind === "snow", night = scene.night, haze = pal.sky[2];
    // ---- the left shore, hazy with distance: fields, hedgerows, small trees and a cottage
    var sl = shoreLine();
    g.save();
    g.beginPath(); g.moveTo(0, sl);
    for (x = 0; x <= spot.shoreEnd; x += 3) g.lineTo(x, yShore(x));
    g.lineTo(spot.shoreEnd, sl); g.closePath();
    var sg = g.createLinearGradient(0, hz - H * 0.05, 0, sl);
    sg.addColorStop(0, pal.shore[0]); sg.addColorStop(1, pal.shore[1]);
    g.fillStyle = sg; g.fill();
    g.clip();
    fields(g, sl, snow, night); // 1.9: a patchwork of fields, hedgerows and hedgerow trees instead of plain stripes
    // the cottage
    var cx = spot.cottage, cy = yShore(cx) + 15 * u, cw = 20 * u, ch = 10 * u;
    var wall = night ? "#6f6a68" : snow ? "#ece6dc" : "#f2ebdc", roof = night ? "#3b2c2a" : "#8a5644";
    g.fillStyle = wall; g.fillRect(cx - cw / 2, cy - ch, cw, ch);
    g.fillStyle = "rgba(0,0,0,.12)"; g.fillRect(cx + cw * 0.25, cy - ch, cw * 0.25, ch);
    g.fillStyle = roof; g.beginPath(); g.moveTo(cx - cw / 2 - 2 * u, cy - ch); g.lineTo(cx - cw * 0.3, cy - ch - 7.5 * u); g.lineTo(cx + cw * 0.3, cy - ch - 7.5 * u); g.lineTo(cx + cw / 2 + 2 * u, cy - ch); g.closePath(); g.fill();
    if (snow) { g.fillStyle = "#ffffff"; g.fillRect(cx - cw * 0.3, cy - ch - 8 * u, cw * 0.6, 2.2 * u); }
    g.fillStyle = shade("#7b4a3a", -0.25); g.fillRect(cx + cw * 0.18, cy - ch - 11 * u, 2.8 * u, 5.5 * u);
    spot.chimney = [cx + cw * 0.18 + 1.4 * u, cy - ch - 11 * u];
    var litW = night || scene.phase === "dusk" || scene.kind === "storm";
    g.fillStyle = litW ? "#ffd27a" : "#5b6a78";
    g.fillRect(cx - cw * 0.36, cy - ch * 0.68, 3.2 * u, 3.2 * u); g.fillRect(cx - cw * 0.1, cy - ch * 0.68, 3.2 * u, 3.2 * u);
    g.fillStyle = night ? "#3a2a22" : "#6b4a34"; g.fillRect(cx + cw * 0.12, cy - ch * 0.62, 2.8 * u, ch * 0.62);
    g.fillStyle = rgba(haze, night ? 0.12 : 0.28); g.fillRect(0, hz - H * 0.08, spot.shoreEnd, sl - hz + H * 0.08); // distance haze
    g.restore();

    // ---- the near hill, painted on its own so its lower part can be softened like a camera's depth of field
    var hill = hiLayer(), h = hill.g;
    h.beginPath(); h.moveTo(0, H);
    for (x = 0; x <= W + 3; x += 3) h.lineTo(x, yNear(x));
    h.lineTo(W, H); h.closePath();
    var ng = h.createLinearGradient(0, crest - H * 0.03, 0, crest + H * 0.3);
    ng.addColorStop(0, pal.grass[0]); ng.addColorStop(0.3, pal.grass[1]); ng.addColorStop(1, shade(pal.grass[1], -0.12));
    h.fillStyle = ng; h.fill();
    h.save(); h.clip();
    // rolling mounds: lit tops and soft hollows
    seed = 97;
    var mounds = [[0.12, 0.05, 0.5], [0.55, 0.035, 0.6], [0.92, 0.06, 0.45], [0.3, 0.12, 0.7], [0.78, 0.14, 0.6]];
    mounds.forEach(function (m, k) {
      var mx = W * m[0], my = crest + H * m[1], r = W * m[2];
      var lg = h.createRadialGradient(mx - r * 0.2, my - r * 0.12, 0, mx, my, r);
      lg.addColorStop(0, rgba(snow ? "#ffffff" : "#e8f7b0", night ? 0.06 : 0.3)); lg.addColorStop(1, "rgba(255,255,255,0)");
      h.fillStyle = lg; h.beginPath(); h.ellipse(mx, my, r, r * 0.22, 0, 0, 6.283); h.fill();
      var dg = h.createRadialGradient(mx + r * 0.3, my + r * 0.16, 0, mx + r * 0.3, my + r * 0.16, r * 0.8);
      dg.addColorStop(0, rgba("#1f5a52", night ? 0.15 : 0.18)); dg.addColorStop(1, "rgba(31,90,82,0)");
      h.fillStyle = dg; h.beginPath(); h.ellipse(mx + r * 0.3, my + r * 0.16, r * 0.8, r * 0.16, 0, 0, 6.283); h.fill();
    });
    // 1.8: patches of lighter and darker grass that shrink into the distance, as in a real meadow
    mottle(h, crest - 4, Math.min(H, crest + H * 0.36), function (x, y) { var d = Math.max(8, y - hz) / u; return [(x - W / 2) / d * 1.6, 1.6 * 0.9 * H / u / d + 50]; }, // ground-plane perspective (1.9: no longer stretched into rays): patches flatten and shrink towards the horizon
      [night ? "6,18,14" : snow ? "120,140,170" : "34,80,40", night ? "90,120,110" : snow ? "255,255,255" : "236,250,170"], night ? 0.35 : 0.42, 5);
    // fine grass texture: many thin short strokes at the screen's own resolution
    seed = 83;
    var light = shade(pal.grass[0], snow ? -0.06 : 0.18), dark = shade(pal.grass[1], -0.22), mid = mix(pal.grass[0], pal.grass[1], 0.5), warmG = night ? dark : snow ? "#dfe8f0" : "#d8e48c";
    var n = Math.round(W * 28); // 1.8: denser (was 16 per pixel of width)
    h.lineCap = "round";
    [[dark, 0.32, 0.7], [mid, 0.4, 0.7], [light, 0.45, 0.6], [warmG, 0.35, 0.55]].forEach(function (cfg, k) {
      h.strokeStyle = cfg[0]; h.globalAlpha = cfg[1]; h.lineWidth = cfg[2] * Math.max(1, u);
      h.beginPath();
      for (var j = 0; j < n / 4; j++) {
        var gx = rnd() * W, depth = Math.pow(rnd(), 1.8) * (H - crest) * 0.5, gy = yNear(gx) + 1 + depth;
        var len = (2.5 + rnd() * 4.5) * u * (1 + depth / H), lean = (rnd() - 0.45) * 0.8;
        h.moveTo(gx, gy); h.lineTo(gx + lean * len, gy - len);
      }
      h.stroke();
    });
    h.globalAlpha = 1;
    // wildflowers and rocks near the top
    if (!snow) {
      var fc = night ? ["#8a8fb0", "#6c7590", "#9a8fa8"] : ["#ffffff", "#ffe066", "#ffd08a", "#f7b8d0", "#e9e2a0"];
      for (i = 0; i < Math.round(W / 6); i++) {
        x = rnd() * W; var fy = yNear(x) + 3 + Math.pow(rnd(), 1.8) * H * 0.07, fr = (0.7 + rnd() * 0.9) * u;
        h.fillStyle = fc[Math.floor(rnd() * fc.length)]; h.globalAlpha = 0.85; h.beginPath(); h.arc(x, fy, fr, 0, 6.283); h.fill();
      }
      h.globalAlpha = 1;
    } else {
      for (i = 0; i < 18; i++) {
        x = rnd() * W; var sy = yNear(x) + 6 + rnd() * H * 0.12, sr = (14 + rnd() * 26) * u;
        var dg2 = h.createRadialGradient(x, sy, 0, x, sy, sr); dg2.addColorStop(0, rnd() < 0.5 ? (night ? "rgba(255,255,255,.1)" : "rgba(255,255,255,.35)") : "rgba(110,130,160,.12)"); dg2.addColorStop(1, "rgba(255,255,255,0)");
        h.fillStyle = dg2; h.beginPath(); h.ellipse(x, sy, sr, sr * 0.3, 0, 0, 6.283); h.fill();
      }
    }
    [0.06, 0.2, 0.27, 0.83, 0.97].forEach(function (f, k) {
      var sx = W * f + (k - 2) * 4, sy = yNear(sx) + (3 + k * 2) * u, sw = (5 + (k % 3) * 3) * u;
      var rg = h.createLinearGradient(0, sy - sw * 0.5, 0, sy + sw * 0.4);
      rg.addColorStop(0, night ? "#4a4e58" : "#c4a782"); rg.addColorStop(1, night ? "#2c3038" : "#8a6a4c");
      h.fillStyle = rg; h.beginPath(); h.ellipse(sx, sy, sw, sw * 0.42, 0, Math.PI, 0); h.lineTo(sx + sw, sy + sw * 0.1); h.lineTo(sx - sw, sy + sw * 0.1); h.fill();
      if (snow) { h.fillStyle = "#ffffff"; h.beginPath(); h.ellipse(sx, sy - sw * 0.3, sw * 0.8, sw * 0.2, 0, 0, 6.283); h.fill(); }
    });
    h.restore();
    // a light edge along the top, then clumps of tall wild grass in greens, straw and rust
    h.strokeStyle = rgba(snow ? "#ffffff" : "#f6ffd8", night ? 0.12 : 0.5); h.lineWidth = 1.2 * u;
    h.beginPath(); for (x = 0; x <= W + 3; x += 3) { if (x) h.lineTo(x, yNear(x) + 0.6); else h.moveTo(x, yNear(x) + 0.6); } h.stroke();
    var tuftCols = night ? ["#3e5a4e", "#4a5e48", "#56604a", "#2f4a40"] : snow ? ["#c8d2da", "#b8a888", "#d8dee4", "#a6b0a0"] : ["#8cc276", "#c8d36a", "#dcb860", "#d99a5a", "#a9cf7e", "#e8dc98"];
    h.lineWidth = 0.9 * Math.max(1, u); h.lineCap = "round";
    var clumps = Math.round(W / 22);
    for (i = 0; i < clumps; i++) {
      var edge = rnd(), cxp = edge < 0.35 ? rnd() * W * 0.3 : edge < 0.7 ? W * (0.7 + rnd() * 0.3) : rnd() * W; // thicker at both sides
      var tu = Math.min(u, 1.15), cw2 = (8 + rnd() * 18) * u, tall = (8 + rnd() * 14) * tu;
      for (var b = 0; b < 26; b++) {
        var bx = cxp + (rnd() - 0.5) * cw2, by = yNear(bx) + 2 + rnd() * 2, bh = tall * (0.4 + rnd() * 0.6), lean = (rnd() - 0.5) * 0.9;
        h.strokeStyle = tuftCols[Math.floor(rnd() * tuftCols.length)]; h.globalAlpha = 0.85;
        h.beginPath(); h.moveTo(bx, by); h.quadraticCurveTo(bx + lean * bh * 0.2, by - bh * 0.6, bx + lean * bh * 0.5, by - bh); h.stroke();
        if (rnd() < 0.12 && !snow) { h.fillStyle = night ? "#6a7060" : "#e6d6a0"; h.beginPath(); h.ellipse(bx + lean * bh * 0.5, by - bh - 1.5 * u, 0.9 * u, 2.2 * u, lean * 0.5, 0, 6.283); h.fill(); }
      }
    }
    h.globalAlpha = 1;
    grain(h, 0, crest - 20, W, H, 0.02);
    // soften the hill below the top like a photo focused on the animal, then fade into the page colour
    var q = 3, soft = layer(W * DPR / q, H * DPR / q), sgc = soft.getContext("2d");
    sgc.filter = "blur(" + (2.2 * u) + "px)"; sgc.drawImage(hill.c, 0, 0, soft.width, soft.height); sgc.filter = "none";
    sgc.globalCompositeOperation = "destination-in";
    var mg = sgc.createLinearGradient(0, (crest + H * 0.05) * DPR / q, 0, (crest + H * 0.16) * DPR / q);
    mg.addColorStop(0, "rgba(0,0,0,0)"); mg.addColorStop(1, "rgba(0,0,0,1)");
    sgc.fillStyle = mg; sgc.fillRect(0, 0, soft.width, soft.height);
    h.setTransform(1, 0, 0, 1, 0, 0); h.imageSmoothingQuality = "high"; h.drawImage(soft, 0, 0, hill.c.width, hill.c.height); h.setTransform(DPR, 0, 0, DPR, 0, 0);
    var fadeTop = crest + H * 0.1, fadeEnd = Math.max(fadeTop + 60, crest + H * 0.5), fd = h.createLinearGradient(0, fadeTop, 0, fadeEnd);
    [0, 0.2, 0.4, 0.6, 0.8, 1].forEach(function (t) { fd.addColorStop(t, rgba(pal.deep[0], (t * t * (3 - 2 * t)).toFixed(3))); }); // eased, so no band shows
    h.fillStyle = fd; h.fillRect(0, fadeTop, W, fadeEnd - fadeTop);
    var fd2 = h.createLinearGradient(0, fadeEnd, 0, H);
    fd2.addColorStop(0, pal.deep[0]); fd2.addColorStop(1, pal.deep[1]);
    h.fillStyle = fd2; h.fillRect(0, fadeEnd, W, H - fadeEnd + 1);
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(hill.c, 0, 0); g.setTransform(DPR, 0, 0, DPR, 0, 0);

    // the tree's trunk and branches (leaves move, so they are drawn each frame)
    var tx = spot.tree, tyy = yNear(tx) + 3 * u, bark = night ? "#2a2420" : "#6a4c38", s = u;
    g.fillStyle = "rgba(20,50,40,.18)"; g.beginPath(); g.ellipse(tx + 8 * s, tyy, 26 * s, 4 * s, 0, 0, 6.283); g.fill();
    var bgd = g.createLinearGradient(tx - 5 * s, 0, tx + 6 * s, 0); bgd.addColorStop(0, shade(night ? "#2a2420" : "#6a4c38", 0.15)); bgd.addColorStop(1, shade(night ? "#2a2420" : "#6a4c38", -0.3));
    g.fillStyle = bgd; g.beginPath();
    g.moveTo(tx - 5 * s, tyy); g.quadraticCurveTo(tx - 2 * s, tyy - 30 * s, tx - 3 * s, tyy - 58 * s); g.lineTo(tx + 3 * s, tyy - 58 * s); g.quadraticCurveTo(tx + 2 * s, tyy - 30 * s, tx + 6 * s, tyy); g.closePath(); g.fill();
    g.strokeStyle = bark; g.lineCap = "round";
    [[-1, -34, -20, -56, 3.2], [1, -40, 18, -60, 2.8], [0, -50, -8, -74, 2.2], [1, -26, 14, -40, 2]].forEach(function (bb) {
      g.lineWidth = bb[4] * s; g.beginPath(); g.moveTo(tx + bb[0] * s, tyy + bb[1] * s); g.quadraticCurveTo(tx + bb[2] * 0.4 * s, tyy + (bb[1] + bb[3]) * 0.55 * s, tx + bb[2] * s, tyy + bb[3] * s); g.stroke();
    });
    spot.canopy = [tx, tyy - 66 * s];
    L.land = o.c; L.landBand = [Math.min(hz - H * 0.1, crest - 140 * u), H];
  }

  var spriteCache = {};
  function makeCloudSprites() {
    var cc = cloudCols(), fair = scene.kind === "clear" || scene.kind === "cloud"; // billowy heaps in fair weather, softer in rain
    var q = clamp(DPR * 0.52, 1, 1.35), key = cc.join("|") + "|" + q; // 1.9: sprites up to 1.35 times finer on sharp screens
    if (!spriteCache[key]) {
      spriteCache[key] = [0, 1, 2, 3].map(function (k) {
        return noiseClouds({ w: Math.round(520 * q), h: Math.round(272 * q), scale: 60 * q, oct: q > 1.25 ? 6 : 5, stretch: 1.5, th: 0.42, soft: fair ? 0.24 : 0.32, alpha: 1, cols: cc, seed: 11 + k * 5, billow: fair, absorb: fair ? 2.2 : 3.5, base: fair ? 0.3 : 0.2, warp: 0.45, amb: skyAmb(),
          env: function (a, b) { // a rounded heap with a flatter base, kept inside the picture
            var ex = (a - 0.5) / 0.44, ey = b < 0.68 ? (b - 0.68) / 0.6 : (b - 0.68) / 0.2;
            return clamp(1 - Math.sqrt(ex * ex + ey * ey), 0, 1) * 1.3;
          } });
      });
      spriteCache[key + "c"] = [0, 1].map(function (k) {
        return noiseClouds({ w: Math.round(480 * q), h: Math.round(128 * q), scale: 25.6 * q, stretch: 4, th: 0.5, soft: 0.25, alpha: scene.night ? 0.5 : 0.8, cols: [cc[0], cc[0], cc[1]], seed: 31 + k * 3, absorb: 1, warp: 0.9,
          env: function (a, b) { var ex = (a - 0.5) / 0.47, ey = (b - 0.5) / 0.42; return clamp(1 - (ex * ex + ey * ey), 0, 1); } });
      });
    }
    cloudSprites = spriteCache[key]; cirrusSprites = spriteCache[key + "c"];
    fogSprite = layer(400, 80);
    var fg = fogSprite.getContext("2d"), fgrad = fg.createRadialGradient(200, 40, 5, 200, 40, 200);
    var fc = scene.night ? "150,160,175" : "235,238,242";
    fgrad.addColorStop(0, "rgba(" + fc + ",.75)"); fgrad.addColorStop(1, "rgba(" + fc + ",0)");
    fg.setTransform(1, 0, 0, 0.2, 0, 32); fg.fillStyle = fgrad; fg.beginPath(); fg.arc(200, 40, 200, 0, 6.283); fg.fill();
    // leaf clusters for the tree: one in shade, one in light
    seed = 5;
    var dark = shade(pal.grass[1], scene.night ? -0.3 : -0.35), midc = shade(pal.grass[1], -0.1), lightc = shade(pal.grass[0], -0.05);
    if (scene.kind === "snow") { dark = scene.night ? "#2c3a34" : "#3d5a48"; midc = scene.night ? "#3a4a42" : "#557a5e"; lightc = scene.night ? "#4c5c54" : "#6e9474"; }
    // 1.9: fuller clusters of many small leaves, lit from above on the sun's side, darker underneath and inside
    var deep = shade(pal.grass[1], scene.night ? -0.45 : -0.5), hi = shade(pal.grass[0], scene.night ? -0.1 : 0.12);
    if (scene.kind === "snow") { deep = scene.night ? "#1f2a26" : "#2e4638"; hi = scene.night ? "#56665e" : "#83a688"; }
    var tones4 = [[deep, dark, midc, lightc], [dark, midc, lightc, hi]];
    leafSprites = [0, 1].map(function (k) {
      var sz = Math.round(48 * u * DPR), c = layer(sz, sz), g = c.getContext("2d"), r = sz / 2, cols = tones4[k];
      g.fillStyle = cols[0]; g.globalAlpha = 0.55; // a soft dark core so the cluster has volume
      g.beginPath(); g.ellipse(r, r * 1.05, r * 0.6, r * 0.5, 0, 0, 6.283); g.fill();
      for (var i = 0; i < 240; i++) {
        var a = rnd() * 6.283, dd = Math.sqrt(rnd()), d = dd * r * 0.78, x = r + Math.cos(a) * d, y = r + Math.sin(a) * d * 0.82;
        var light = clamp(0.55 - (y - r) / r * 0.55 - (x - r) / r * 0.2 + (rnd() - 0.5) * 0.5 + (dd > 0.75 ? 0.12 : -0.1), 0, 0.999);
        g.fillStyle = cols[Math.floor(light * 4)]; g.globalAlpha = 0.92;
        var lr = r * (0.06 + rnd() * 0.05);
        g.beginPath(); g.ellipse(x, y, lr, lr * 0.55, a + rnd(), 0, 6.283); g.fill();
      }
      g.globalAlpha = 1;
      if (scene.kind === "snow") { g.fillStyle = "rgba(255,255,255,.85)"; for (var j = 0; j < 9; j++) { g.beginPath(); g.ellipse(r + (rnd() - 0.5) * r, r * 0.45 + rnd() * r * 0.2, r * 0.22, r * 0.08, 0, 0, 6.283); g.fill(); } }
      return c;
    });
    // where the clusters sit in the crown: back and lower ones in shade first, then the lit ones in front
    canopy = [];
    for (var q = 0; q < 22; q++) {
      var aa = rnd() * 6.283, rd = Math.sqrt(rnd()), sn = Math.sin(aa), cy2 = sn * rd * 26 - 10, cx2 = Math.cos(aa) * rd * 36 * (1 - 0.3 * Math.max(0, -sn) * rd); // a rounded dome
      canopy.push([cx2, cy2, cy2 < -4 || q > 15 ? 1 : 0, 0.75 + rnd() * 0.4]);
    }
    canopy.sort(function (a, b) { return a[2] - b[2] || b[1] - a[1]; });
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
      blades.push({ x: bx, y: yNear(bx) + 1 + rnd() * 3 * u, h: (flower ? 10 + rnd() * 6 : 5 + rnd() * 9) * Math.min(u, 1.15), ph: rnd() * 6.28, dark: rnd() < 0.5, flower: flower, fc: ["#ffffff", "#ffe066", "#f7a8c8", "#c9a4ff"][Math.floor(rnd() * 4)] });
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
      // 1.8: drawn like a camera sees it: a white-hot disc, a tight bloom, a wide soft glare, faint fine rays and
      // a few lens ghosts along the line through the middle of the screen, all added as light
      var pulse = still ? 1 : 1 + 0.03 * Math.sin(t / 1600), clear = scene.kind === "clear";
      g.save(); g.globalCompositeOperation = "lighter";
      var wide2 = g.createRadialGradient(x, y, r * 0.5, x, y, r * 9 * pulse);
      wide2.addColorStop(0, low ? "rgba(255,190,120,.4)" : "rgba(255,246,214,.3)"); wide2.addColorStop(0.35, low ? "rgba(255,170,100,.1)" : "rgba(255,244,220,.07)"); wide2.addColorStop(1, "rgba(255,240,210,0)");
      g.fillStyle = wide2; g.beginPath(); g.arc(x, y, r * 9 * pulse, 0, 6.283); g.fill();
      if (scene.sunUp) {
        var bloom = g.createRadialGradient(x, y, r * 0.7, x, y, r * 2);
        bloom.addColorStop(0, low ? "rgba(255,226,170,.6)" : "rgba(255,255,244,.62)"); bloom.addColorStop(1, "rgba(255,250,230,0)");
        g.fillStyle = bloom; g.beginPath(); g.arc(x, y, r * 2, 0, 6.283); g.fill();
      }
      if (scene.sunUp && clear) {
        g.translate(x, y); g.rotate(still ? 0.2 : t / 90000);
        for (var k = 0; k < 28; k++) { // fine rays of uneven length, like a lens's starburst
          var len = r * (3 + ((k * 37) % 11) / 2.2), wdt = r * (k % 4 ? 0.035 : 0.07);
          var rg = g.createLinearGradient(r * 0.9, 0, len, 0); rg.addColorStop(0, "rgba(255,250,230," + (k % 4 ? 0.1 : 0.18) + ")"); rg.addColorStop(1, "rgba(255,250,230,0)");
          g.fillStyle = rg; g.beginPath(); g.moveTo(r * 0.9, -wdt); g.lineTo(len, 0); g.lineTo(r * 0.9, wdt); g.closePath(); g.fill();
          g.rotate(Math.PI * 2 / 28);
        }
        g.setTransform(DPR, 0, 0, DPR, 0, 0);
        var mx = W / 2, my = H * 0.42, vx = mx - x, vy = my - y;
        [[0.55, 0.5, "120,190,255", 0.045], [0.85, 0.22, "160,255,200", 0.04], [1.25, 0.9, "255,200,140", 0.035], [1.6, 0.35, "190,160,255", 0.04]].forEach(function (gh) {
          var gx = x + vx * gh[0], gy = y + vy * gh[0], gr = r * gh[1];
          var gg = g.createRadialGradient(gx, gy, gr * 0.2, gx, gy, gr);
          gg.addColorStop(0, "rgba(" + gh[2] + "," + gh[3] * 0.4 + ")"); gg.addColorStop(0.8, "rgba(" + gh[2] + "," + gh[3] + ")"); gg.addColorStop(1, "rgba(" + gh[2] + ",0)");
          g.fillStyle = gg; g.beginPath(); g.arc(gx, gy, gr, 0, 6.283); g.fill();
        });
      }
      g.restore();
      if (scene.sunUp) {
        var disc = g.createRadialGradient(x, y, 0, x, y, r);
        disc.addColorStop(0, "#ffffff"); disc.addColorStop(0.7, low ? "#fff0d0" : "#fffdf2"); disc.addColorStop(1, low ? "#ffd59a" : "#fff6d6");
        g.fillStyle = disc; g.beginPath(); g.arc(x, y, r * 0.86, 0, 6.283); g.fill();
      }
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
    var cols = [mix(pal.grass[0], pal.grass[1], 0.55), shade(pal.grass[0], scene.kind === "snow" ? -0.12 : 0.12)];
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
    var clusters = canopy;
    for (var i = 0; i < clusters.length; i++) {
      var c = clusters[i], sz = 40 * u * c[3], k = (1 + Math.abs(c[1]) / 30) * (c[2] ? 1 : 0.7), dx = sway * k + (still ? 0 : Math.sin(ts * 2.3 + i) * 0.6 * u * (1 + wf));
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
    // 1.9: up to 60 pictures a second (Jac asked for smooth 60); on a 120 Hz screen every other refresh is skipped.
    // If the phone cannot keep up, it simply draws as many as it can: nothing is drawn in less detail.
    if (!still && t - last < 1000 / 60 - 3) { raf = requestAnimationFrame(frame); return; }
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

    band(g, L.far, L.farBand);
    drawWater(g, t, dt);
    band(g, L.land, L.landBand);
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
  /** 1.9: copies only the rows of a still layer that have anything in them (less to copy, so more pictures a second). */
  function band(g, img, b) {
    var y0 = Math.max(0, Math.floor((b ? b[0] : 0) * DPR)), y1 = Math.min(img.height, Math.ceil((b ? b[1] : H) * DPR));
    if (y1 <= y0) return;
    g.drawImage(img, 0, y0, img.width, y1 - y0, 0, y0 / DPR, W, (y1 - y0) / DPR);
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
    DPR = Math.min(root.devicePixelRatio || 1, 3); // the phone's full sharpness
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
      return { tint: pal.tint, top: pal.sky[0], bottom: pal.deep[1], night: scene ? scene.night : false, kind: scene ? scene.kind : "clear" };
    },
    scene: function () { return scene; },
    animal: function () { return walker ? walker.kind : null; },
    _describe: describe
  };
  root.SJSky = api;
})(this);
