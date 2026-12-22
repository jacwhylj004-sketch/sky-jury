/* Sky Jury: the moving picture behind the forecast. Everything is drawn here in code (no pictures are downloaded):
 * a painted sky that follows the weather and the time of day, a lake with hazy islands and a lighthouse, a shore
 * with fields and a cottage, a grassy hill with flowers, stones and a tree, and an animal that walks in to the
 * middle (which animal depends on the weather; see animals.js). Clouds drift, the water glitters, grass and
 * leaves move in the wind, birds fly over, smoke rises from the chimney, and rain, drizzle, snow, fog and
 * lightning come and go. It becomes a still picture when the phone asks for reduced motion, and stops while the
 * app is in the background.
 * 1.11: twelve landscapes chosen by where you are (see LANDS), seasons, real tide and waves, everything that grows
 * moving with the real wind and gusts, photo-like wildflower drifts, and the sun and moon where they really are.
 * 1.12: the land is real 3D ground seen in perspective (relief), the town and city are built house by house with
 * windows that light up by the clock (houses, tower, litShare), and each place grows only what belongs there (wild).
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
  var L = {}, cloudSprites = [], cirrusSprites = [], fogSprite, noise = null, fade = null;
  var clouds = [], cirrus = [], drops = [], flakes = [], stars = [], meteor = null, flash = 0, nextFlash = 0, bolt = null;
  var ripples = [], splashes = [], smoke = [], smokeT = 0, birds = null, birdWait = 4, leaves = [], blades = [], shimmer = [];
  var walker = null;
  var spot = {}; // where things stand for this screen: tree, cottage, lighthouse, sun, animal
  var last = 0, running = false, still = false, raf = 0, lastSunCheck = 0;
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
    // 1.11: the kind of place, the season, the tide and the sea, from app.js
    s.land = o.land && LANDS[o.land] ? o.land : "lake";
    s.lat = o.lat; s.lon = o.lon;
    s.season = o.season || seasonOf(new Date(), o.lat);
    s.tide = o.tide == null ? 0.55 : clamp(o.tide, 0, 1); s.tideUp = !!o.tideUp;
    s.waveH = o.waveH; s.waveP = o.waveP; s.temp = o.temp;
    if (s.temp != null && s.temp >= 25 && s.season === "summer" && !night) s.parched = true;
    return s;
  }
  function grey() { return scene.kind !== "clear"; }
  function lowSun() { return scene.phase === "dawn" || scene.phase === "dusk"; }
  function sunShows() { return (scene.kind === "clear" || scene.kind === "cloud" && scene.clouds < 9) && sunPos().alt > -0.03; }

  // ---------- the shape of the land ----------
  // The hill top sits just above where the first card starts, so the animal stands in view like Samsung's figure.
  var nearH = {}, shoreH = {};
  function layout() {
    wide = W >= 820 && W > H;
    u = clamp(Math.sqrt(W * H) / 600, 0.8, 1.6);
    crest = Math.min(H * 0.55, 600) + 6; // the hill top sits just above the first card (style.css .hero, 1.6)
    hz = crest - clamp(H * 0.09, 60, 110);
    seed = 11;
    var fl = scene && (scene.land === "beach" || scene.land === "flat" || scene.land === "wetland") ? 0.4 : scene && (scene.land === "moor" || scene.land === "mountains") ? 1.5 : 1;
    nearH = { a1: H * 0.008 * fl, f1: (5 + rnd() * 3) / W, p1: rnd() * 6.28, a2: H * 0.004 * fl, f2: (13 + rnd() * 6) / W, p2: rnd() * 6.28 };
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
  function paintSky(again) {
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
      var warm = g.createRadialGradient(spot.sunX, Math.max(spot.sunY || hz, hz - H * 0.1), 10, spot.sunX, hz, Math.max(W, H) * 0.6);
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
    if (again && L.skyTex) tex = L.skyTex;
    else if (scene.clouds >= 6 || scene.fog) {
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
    L.skyTex = tex;
    if (tex) { g.imageSmoothingQuality = "high"; g.drawImage(tex, 0, 0, tw * half, th * half); }
    if (!scene.night) { // a gentle shade behind the big white text at the top left, so it stays readable over bright cloud
      var sc = g.createRadialGradient(W * 0.18, H * 0.16, 0, W * 0.18, H * 0.16, Math.max(W * 0.6, H * 0.3));
      sc.addColorStop(0, "rgba(14,40,80,.2)"); sc.addColorStop(1, "rgba(14,40,80,0)");
      g.fillStyle = sc; g.fillRect(0, 0, W, hz);
    }
    grain(g, 0, 0, W, hz, 0.012);
    L.sky = o.c;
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
      for (var s = 0; s < ns * 1.5; s++) stars.push({ x: rnd() * W, y: Math.pow(rnd(), 1.3) * hz * 0.92, r: 0.34 + Math.pow(rnd(), 4) * 0.95, p: rnd() * 6.28, sp: 0.6 + rnd() * 1.8 });
      if (L.skyTex) { // cloud hides the stars behind it
        var tx = L.skyTex, td = tx.getContext("2d").getImageData(0, 0, tx.width, tx.height).data;
        stars = stars.filter(function (q) { var ix = clamp(Math.floor(q.x / W * tx.width), 0, tx.width - 1), iy = clamp(Math.floor(q.y / (hz + 10) * tx.height), 0, tx.height - 1); return td[(iy * tx.width + ix) * 4 + 3] < 70; });
      }
    }
    nextFlash = performance.now() + rr(2500, 6000);
    ripples = []; splashes = []; smoke = []; leaves = []; bugs = []; fluff = []; flyer = null; flyWait = rr(2, 6); craft = null; craftWait = rr(4, 12); trails = [];
    makeShade(); makeGrade();
    makeBlades();
    seed = 151; shimmer = []; fallers = [];
    var sw = spot.water;
    if (sw) for (var w = 0; w < 34; w++) shimmer.push({ x: rnd() * W, y: sw.y0 + 1 + Math.pow(rnd(), 1.5) * (sw.y1 - sw.y0), w: (4 + rnd() * 14) * u, v: 3 + rnd() * 6, p: rnd() * 6.28 });
  }
  function newCloud(x, depth) {
    var big = scene.kind !== "clear" && scene.kind !== "fog";
    var d = depth == null ? Math.random() : depth;
    return { x: x, y: (big ? rr(-0.06, 0.4) : rr(0.02, 0.42)) * hz, s: (big ? rr(1.1, 1.9) : rr(0.55, 1.05)) * u * (0.7 + 0.5 * d),
      v: (5 + scene.wind * 0.45) * (0.4 + 0.8 * d), img: cloudSprites[Math.floor(Math.random() * cloudSprites.length)], a: scene.night ? 0.98 : big ? rr(0.8, 0.98) : rr(0.75, 0.95) };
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
  /** 1.11: where the sun (or at night the moon) really is in the sky now. */
  function sunPos() {
    var r = clamp(W * 0.06, 18, 30) * (wide ? 1.1 : 1), b = bodies(), p = scene.night ? b.moon : b.sun;
    return { x: p.x, y: p.y, r: scene.night ? r * 0.8 : r, alt: p.alt };
  }
  function drawSunMoon(g, t) {
    if (!scene.night && scene.clouds < 8 && !scene.fog) { // 1.11: the moon is often up in daylight too: pale, as you would see it
      var bm = bodies().moon;
      if (bm.alt > 0.04 && bm.frac > 0.08) drawMoonDisc(g, bm.x, bm.y, clamp(W * 0.06, 18, 30) * 0.7, lowSun() ? 0.45 : 0.32);
    }
    if (!sunShows()) return;
    var sp = sunPos(), x = sp.x, y = sp.y, r = sp.r, low = lowSun() || sp.alt < 0.14;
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
    drawMoonDisc(g, x, y, r, 1);
  }

  function drawSmoke(g, dt) {
    var many = spot.chimneys && spot.chimneys.length ? spot.chimneys : null;
    if (many && (scene.temp != null ? scene.temp > 12 : scene.season === "summer")) return;
    if (!spot.chimney && !many || scene.kind === "storm") return;
    if (!still) {
      smokeT -= dt;
      if (smokeT <= 0 && many) { var ch = many[(spot.puff = (spot.puff || 0) + 1) % Math.min(7, many.length)]; smoke.push({ x: ch[0], y: ch[1], age: 0, r: 0.8 * ch[2], k: ch[2] * 0.4 / u }); smokeT = 0.16; }
      else if (smokeT <= 0) { smoke.push({ x: spot.chimney[0], y: spot.chimney[1], age: 0, r: 2 * u }); smokeT = 0.45; }
    } else if (!smoke.length && !many) for (var k = 0; k < 6; k++) smoke.push({ x: spot.chimney[0] + k * 3 * u, y: spot.chimney[1] - k * 6 * u, age: k * 0.6, r: (2 + k) * u });
    var col = scene.night ? "150,160,180" : "235,235,238";
    for (var i = smoke.length - 1; i >= 0; i--) {
      var s = smoke[i];
      if (!still) { s.age += dt; var kk = s.k || 1; s.y -= 7 * u * dt * (s.k ? 0.7 : 1); s.x += (2 + scene.wind * 0.12) * u * dt * (s.k ? 0.7 : 1); s.r += 1.6 * u * dt * kk; }
      if (s.age > 4.5) { smoke.splice(i, 1); continue; }
      g.fillStyle = "rgba(" + col + "," + (0.28 * (1 - s.age / 4.5)).toFixed(3) + ")"; g.beginPath(); g.arc(s.x, s.y, s.r, 0, 6.283); g.fill();
    }
  }

  // ---------- 1.13: life in the sky ----------
  // Birds and aircraft that suit the place, the season, the weather and the time: gulls by the sea and in towns,
  // rooks and starling flocks over farmland, a buzzard or a raven circling over hills and moors, geese in a V and a
  // heron over wetland, pigeons over towns, swifts on summer days; airliners crossing high up with a white trail (only
  // their blinking lights at night, hidden when the cloud is thick), small planes and a helicopter lower down. One bird
  // group and one aircraft at a time, with quiet spells in between. All drawn in code.
  var SKYLIFE = { // [kind, how often] for each land
    birds: {
      lake: [["flock", 3], ["gull", 2], ["geese", 1], ["heron", 1], ["swift", 2]],
      beach: [["gull", 6], ["flock", 1], ["swift", 1]],
      cliffs: [["gull", 6], ["raptor", 1], ["flock", 1]],
      moor: [["raptor", 4], ["raven", 2], ["flock", 1]],
      dales: [["raptor", 3], ["flock", 3], ["raven", 1]],
      mountains: [["raptor", 3], ["raven", 3]],
      downs: [["flock", 3], ["raptor", 3], ["swift", 1]],
      flat: [["flock", 4], ["geese", 2], ["raptor", 1], ["swift", 1]],
      forest: [["raptor", 2], ["flock", 2], ["raven", 1]],
      wetland: [["geese", 3], ["heron", 3], ["flock", 1], ["gull", 1]],
      town: [["pigeon", 3], ["gull", 2], ["swift", 2], ["flock", 1]],
      city: [["pigeon", 4], ["gull", 3], ["swift", 1]]
    },
    planes: {
      lake: [["jet", 4], ["light", 2], ["heli", 1]], beach: [["jet", 3], ["light", 2], ["heli", 2]], cliffs: [["jet", 3], ["light", 1], ["heli", 2]],
      moor: [["jet", 4], ["heli", 1], ["light", 1]], dales: [["jet", 4], ["light", 1], ["heli", 1]], mountains: [["jet", 4], ["heli", 2]],
      downs: [["jet", 4], ["light", 3], ["heli", 1]], flat: [["jet", 4], ["light", 3], ["heli", 1]], forest: [["jet", 4], ["light", 1], ["heli", 1]],
      wetland: [["jet", 4], ["light", 2]], town: [["jet", 5], ["heli", 2], ["light", 1]], city: [["jet", 6], ["heli", 3]]
    }
  };
  var flyer = null, flyWait = 3, craft = null, craftWait = 6, trails = [];
  function pickKind(list) {
    var tot = 0, i; list.forEach(function (k) { tot += k[1]; });
    var r = Math.random() * tot;
    for (i = 0; i < list.length; i++) { r -= list[i][1]; if (r <= 0) return list[i][0]; }
    return list[0][0];
  }
  /** Birds keep out of storms, heavy rain, fog and gales, and roost at night. */
  function birdWeather() { return !scene.night && !still && !scene.fog && scene.kind !== "storm" && scene.rain < 2 && scene.snow < 2 && (scene.wind || 0) < 55; }
  function newFlyer() {
    var list = (SKYLIFE.birds[scene.land] || SKYLIFE.birds.lake).filter(function (k) {
      if (k[0] === "swift") return scene.season === "summer" && scene.kind === "clear";
      if (k[0] === "geese") return scene.season !== "summer";
      return true;
    });
    if (!list.length) return null;
    var kind = pickKind(list), dir = Math.random() < 0.75 ? 1 : -1, n, i, f = { kind: kind, dir: dir, list: [], t: 0 };
    f.y = rr(0.12, 0.55) * hz; f.x = dir > 0 ? -60 * u : W + 60 * u;
    var spd = { flock: 34, gull: 26, geese: 30, heron: 16, swift: 70, raptor: 0, raven: 24, pigeon: 38 }[kind];
    f.v = spd * u * rr(0.85, 1.15) * (1 + Math.min(1, (scene.wind || 0) / 60) * 0.4 * dir);
    if (kind === "raptor") { // circles on a thermal, drifting slowly downwind
      f.cx = rr(0.2, 0.8) * W; f.cy = rr(0.15, 0.45) * hz; f.r = rr(30, 60) * u; f.a = rr(0, 6); f.life = rr(18, 30); f.x = f.cx; f.y = f.cy;
      f.list.push({ dx: 0, dy: 0, ph: 0 });
      if (Math.random() < 0.4) { f.list.push({ dx: 0, dy: 0, ph: 2.6, off: rr(0.6, 1.2) }); } // a pair
      return f;
    }
    n = { flock: 9 + Math.floor(Math.random() * 14), gull: 1 + Math.floor(Math.random() * 3), geese: 7 + Math.floor(Math.random() * 8), heron: 1, swift: 3 + Math.floor(Math.random() * 4), raven: 1 + (Math.random() < 0.5 ? 1 : 0), pigeon: 5 + Math.floor(Math.random() * 8) }[kind];
    for (i = 0; i < n; i++) {
      if (kind === "geese") { var side = i % 2 ? 1 : -1, rank = Math.ceil(i / 2); f.list.push({ dx: -rank * 11 * u, dy: side * rank * 6 * u, ph: rr(0, 6) }); }
      else if (kind === "flock" || kind === "pigeon") f.list.push({ dx: -rr(0, 70) * u, dy: rr(-18, 18) * u, ph: rr(0, 6), w: rr(0.4, 1.6) });
      else f.list.push({ dx: -i * rr(25, 50) * u, dy: rr(-14, 14) * u, ph: rr(0, 6), w: rr(0.4, 1.6) });
    }
    return f;
  }
  /** One bird: wings flap (or glide) with its own beat; s is its size. */
  function bird(g, x, y, s, kind, beat, dir) {
    var night = scene.night, low = lowSun(), dark = low ? "rgba(52,38,48,.85)" : "rgba(28,36,48,.8)";
    if (kind === "gull") { // white body, grey bent wings with dark tips, mostly gliding
      var up = Math.sin(beat) * 0.6 * s;
      g.strokeStyle = low ? "#c8b4b0" : "#b8c2cc"; g.lineWidth = 1.5 * u * s / 6; g.lineCap = "round"; g.beginPath();
      g.moveTo(x - s * 1.6, y - up * 0.4); g.quadraticCurveTo(x - s * 0.9, y - s * 0.5 - up, x - s * 0.35, y - s * 0.05); g.lineTo(x, y);
      g.lineTo(x + s * 0.35, y - s * 0.05); g.quadraticCurveTo(x + s * 0.9, y - s * 0.5 - up, x + s * 1.6, y - up * 0.4); g.stroke();
      g.fillStyle = "#3a3e46"; g.fillRect(x - s * 1.65, y - up * 0.4 - 0.6 * u, s * 0.3, 1.1 * u); g.fillRect(x + s * 1.35, y - up * 0.4 - 0.6 * u, s * 0.3, 1.1 * u);
      g.fillStyle = low ? "#f4e4dc" : "#ffffff"; g.beginPath(); g.ellipse(x + dir * s * 0.1, y + 0.4 * u, s * 0.45, s * 0.16, 0, 0, 6.283); g.fill();
      return;
    }
    if (kind === "raptor") { // broad wings held in a shallow V, fingered tips, fanned tail: soaring
      g.fillStyle = low ? "rgba(70,46,40,.9)" : "rgba(58,44,36,.88)"; g.beginPath();
      g.moveTo(x, y - s * 0.15); g.lineTo(x - s * 1.9, y - s * 0.35); g.lineTo(x - s * 2.05, y - s * 0.1); g.lineTo(x - s * 1.7, y + s * 0.12); g.lineTo(x - s * 0.3, y + s * 0.25);
      g.lineTo(x - s * 0.3, y + s * 0.75); g.lineTo(x + s * 0.3, y + s * 0.75); g.lineTo(x + s * 0.3, y + s * 0.25); g.lineTo(x + s * 1.7, y + s * 0.12); g.lineTo(x + s * 2.05, y - s * 0.1); g.lineTo(x + s * 1.9, y - s * 0.35); g.closePath(); g.fill();
      g.fillStyle = "rgba(230,214,190,.35)"; g.beginPath(); g.ellipse(x - s * 0.9, y + s * 0.05, s * 0.5, s * 0.1, 0.1, 0, 6.283); g.ellipse(x + s * 0.9, y + s * 0.05, s * 0.5, s * 0.1, -0.1, 0, 6.283); g.fill(); // pale wing patches
      return;
    }
    if (kind === "heron") { // slow deep beats, neck tucked, legs trailing
      var hb = Math.sin(beat) * s * 0.7;
      g.strokeStyle = "rgba(96,104,118,.9)"; g.lineWidth = 2.2 * u * s / 8; g.lineCap = "round"; g.beginPath();
      g.moveTo(x - s * 1.5, y - hb); g.quadraticCurveTo(x - s * 0.6, y - s * 0.3 - hb * 0.5, x, y); g.quadraticCurveTo(x + s * 0.6, y - s * 0.3 - hb * 0.5, x + s * 1.5, y - hb); g.stroke();
      g.lineWidth = 1.4 * u * s / 8; g.beginPath(); g.moveTo(x + dir * s * 0.5, y + s * 0.05); g.lineTo(x - dir * s * 1.2, y + s * 0.15); g.stroke(); // body and trailing legs
      return;
    }
    var flap = Math.sin(beat), wy = flap * s * (kind === "swift" ? 0.25 : 0.6);
    g.strokeStyle = kind === "pigeon" ? (low ? "rgba(70,64,80,.85)" : "rgba(80,88,104,.85)") : dark; g.lineWidth = (kind === "geese" ? 1.6 : 1.3) * u * s / 5; g.lineCap = "round"; g.beginPath();
    if (kind === "swift") { g.moveTo(x - s * 1.3, y + s * 0.3); g.quadraticCurveTo(x - s * 0.5, y - s * 0.4 - wy, x, y); g.quadraticCurveTo(x + s * 0.5, y - s * 0.4 - wy, x + s * 1.3, y + s * 0.3); } // sickle wings
    else { g.moveTo(x - s, y - wy * 0.6); g.quadraticCurveTo(x - s * 0.4, y - 2 * u * s / 5 - wy, x, y); g.quadraticCurveTo(x + s * 0.4, y - 2 * u * s / 5 - wy, x + s, y - wy * 0.6); }
    g.stroke();
    if (kind === "geese") { g.beginPath(); g.moveTo(x, y); g.lineTo(x + dir * s * 0.9, y - s * 0.1); g.stroke(); } // the long neck
  }
  function drawBirds(g, t, dt) {
    var ts = t / 1000;
    if (!flyer) {
      if (!birdWeather()) return;
      flyWait -= dt;
      if (flyWait > 0) return;
      flyer = newFlyer();
      if (!flyer) { flyWait = 20; return; }
    }
    var f = flyer, i, b;
    f.t += dt;
    if (f.kind === "raptor") {
      f.a += dt * 0.55; f.cx += (scene.wind || 8) * 0.12 * u * dt;
      f.list.forEach(function (b2, k) {
        var a = f.a + b2.ph, rr2 = f.r * (b2.off || 1);
        bird(g, f.cx + Math.cos(a) * rr2, f.cy + Math.sin(a) * rr2 * 0.32 + k * 14 * u, 5.5 * u * (0.9 + 0.1 * Math.sin(a)), "raptor", 0, 1);
      });
      if (f.t > f.life || f.cx > W + 100 * u) { flyer = null; flyWait = rr(12, 30); }
      return;
    }
    f.x += f.v * dt * f.dir; f.y += Math.sin(ts * 0.6) * 4 * u * dt;
    var size = { flock: 3.4, gull: 7.5, geese: 5.5, heron: 9.5, swift: 4.5, raven: 6, pigeon: 4.5 }[f.kind] * u;
    for (i = 0; i < f.list.length; i++) {
      b = f.list[i];
      var bx = f.x + b.dx * f.dir, by = f.y + b.dy, speed = { flock: 13, gull: 3, geese: 7, heron: 3, swift: 16, raven: 6, pigeon: 12 }[f.kind];
      if (f.kind === "flock" || f.kind === "pigeon" || f.kind === "swift") { bx += Math.sin(ts * 1.3 * b.w + b.ph) * 8 * u; by += Math.cos(ts * 1.1 * b.w + b.ph) * 6 * u; } // the flock shifts and swirls
      var beat = f.kind === "gull" && Math.sin(ts * 0.7 + b.ph) < 0.3 ? 0.4 : ts * speed + b.ph; // gulls glide, then flap a few times
      bird(g, bx, by, size, f.kind, beat, f.dir);
    }
    var gone = f.dir > 0 ? f.x - 120 * u > W : f.x + 120 * u < 0;
    if (gone) { flyer = null; flyWait = rr(8, 26); }
  }

  /** Aircraft: airliners high up (drawn behind the clouds), small planes and helicopters lower down. */
  function newCraft() {
    var list = (SKYLIFE.planes[scene.land] || SKYLIFE.planes.lake).filter(function (k) {
      if (scene.fog) return false;
      if (k[0] === "jet") return scene.clouds < 9 || scene.night; // above thick cloud only their sound passes
      if (k[0] === "light") return !scene.night && scene.kind === "clear" || scene.kind === "cloud" && scene.clouds < 9;
      return scene.kind !== "storm" && (scene.wind || 0) < 60; // helicopters fly in most weather, day and night
    });
    if (!list.length) return null;
    var kind = pickKind(list), dir = Math.random() < 0.5 ? 1 : -1, c = { kind: kind, dir: dir, t: 0 };
    c.x = dir > 0 ? -80 * u : W + 80 * u;
    if (kind === "jet") { c.y = rr(0.05, 0.3) * hz; c.v = rr(14, 22) * u; c.climb = rr(-0.6, 0.6) * u; c.s = rr(0.8, 1.2); c.trail = !scene.night && Math.random() < (scene.kind === "clear" ? 0.75 : 0.5); c.last = 0; }
    else if (kind === "light") { c.y = rr(0.35, 0.65) * hz; c.v = rr(26, 34) * u; c.climb = rr(-0.3, 0.3) * u; c.s = 1; c.col = ["#c8323a", "#2a5aa8", "#e0a020", "#2a8a5a"][Math.floor(Math.random() * 4)]; }
    else { c.y = rr(0.45, 0.75) * hz; c.v = rr(30, 42) * u; c.climb = 0; c.s = 1; c.col = scene.land === "beach" || scene.land === "cliffs" || scene.land === "mountains" ? "#d8d8d4" : ["#e8c020", "#1e3a6a", "#d8d8d4"][Math.floor(Math.random() * 3)]; c.band = c.col === "#d8d8d4" ? "#c83a2e" : "#20242c"; }
    return c;
  }
  function navLights(g, x, y, ts, dir, wing) {
    var str = (ts * 1.3) % 1 < 0.08;
    g.fillStyle = "rgba(255,70,60,.95)"; g.fillRect(x - dir * wing - 1 * u, y - 0.7 * u, 1.6 * u, 1.4 * u);
    g.fillStyle = "rgba(80,255,140,.9)"; g.fillRect(x + dir * wing * 0.6 - 0.8 * u, y - 0.7 * u, 1.6 * u, 1.4 * u);
    if (str) { var gr = g.createRadialGradient(x, y, 0, x, y, 6 * u); gr.addColorStop(0, "rgba(255,255,255,.95)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.beginPath(); g.arc(x, y, 6 * u, 0, 6.283); g.fill(); }
    if ((ts * 0.9) % 1 < 0.15) { g.fillStyle = "rgba(255,60,50,.95)"; g.beginPath(); g.arc(x, y - 1.6 * u, 1.3 * u, 0, 6.283); g.fill(); } // the red beacon
  }
  function jet(g, c, ts) {
    var x = c.x, y = c.y, s = 4.2 * u * c.s, d = c.dir;
    if (scene.night) { navLights(g, x, y, ts, d, s * 1.6); return; }
    var body = lowSun() ? "#f4dcc8" : "#f2f4f8", shadow = lowSun() ? "#a88a86" : "#a4acb8";
    g.fillStyle = body; g.beginPath(); g.ellipse(x, y, s * 2.2, s * 0.26, 0, 0, 6.283); g.fill(); // fuselage, seen from below and far away
    g.fillStyle = shadow; g.beginPath(); g.moveTo(x - d * s * 0.2, y); g.lineTo(x - d * s * 1.0, y + s * 0.9); g.lineTo(x - d * s * 0.6, y + s * 0.9); g.lineTo(x + d * s * 0.5, y); g.closePath(); g.fill(); // swept wing
    g.beginPath(); g.moveTo(x - d * s * 1.7, y); g.lineTo(x - d * s * 2.2, y - s * 0.75); g.lineTo(x - d * s * 2.0, y); g.closePath(); g.fill(); // tail fin
  }
  function lightPlane(g, c, ts) {
    var x = c.x, y = c.y + Math.sin(ts * 0.8) * 1.5 * u, s = 4.4 * u, d = c.dir;
    if (scene.night) { navLights(g, x, y, ts, d, s * 1.6); return; }
    g.fillStyle = tone("#f2f2ee"); g.beginPath(); g.ellipse(x, y, s * 1.6, s * 0.32, 0, 0, 6.283); g.fill(); // fuselage
    g.fillStyle = tone(c.col); g.fillRect(x - s * 1.3, y - 0.2 * u, s * 2.4, 0.7 * u); // a coloured stripe
    g.fillStyle = tone("#e8e8e2"); g.fillRect(x - s * 1.1, y - s * 0.55, s * 2.2, s * 0.18); // high wing, seen edge-on
    g.beginPath(); g.moveTo(x - d * s * 1.3, y); g.lineTo(x - d * s * 1.7, y - s * 0.8); g.lineTo(x - d * s * 1.5, y); g.closePath(); g.fill(); // fin
    g.fillStyle = "rgba(60,80,100,.7)"; g.fillRect(x + d * s * 0.3 - (d < 0 ? s * 0.5 : 0), y - s * 0.3, s * 0.5, s * 0.25); // window
    g.fillStyle = "rgba(200,200,200,.35)"; g.beginPath(); g.ellipse(x + d * s * 1.65, y, 0.6 * u, s * 0.6, 0, 0, 6.283); g.fill(); // the propeller's blur
  }
  function heli(g, c, ts) {
    var x = c.x, y = c.y + Math.sin(ts * 1.1) * 2 * u, s = 3.6 * u, d = c.dir;
    if (scene.night) { navLights(g, x, y, ts, d, s); g.fillStyle = "rgba(255,250,220,.5)"; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 10 * u, y + 40 * u); g.lineTo(x + 10 * u, y + 40 * u); g.closePath(); if (scene.land === "city" || scene.land === "town") { var sl = g.createLinearGradient(0, y, 0, y + 40 * u); sl.addColorStop(0, "rgba(255,250,220,.25)"); sl.addColorStop(1, "rgba(255,250,220,0)"); g.fillStyle = sl; g.fill(); } return; }
    var lean = d * 0.12;
    g.save(); g.translate(x, y); g.rotate(lean);
    g.fillStyle = tone(c.col); g.beginPath(); g.ellipse(0, 0, s * 1.2, s * 0.62, 0, 0, 6.283); g.fill(); // cabin
    g.fillStyle = tone(c.band); g.fillRect(-s * 1.1, s * 0.05, s * 2.2, s * 0.18);
    g.fillStyle = "rgba(40,60,80,.75)"; g.beginPath(); g.ellipse(d * s * 0.6, -s * 0.12, s * 0.45, s * 0.32, 0, 0, 6.283); g.fill(); // windscreen
    g.strokeStyle = tone(c.col); g.lineWidth = s * 0.28; g.lineCap = "round"; g.beginPath(); g.moveTo(-d * s * 0.9, -s * 0.1); g.lineTo(-d * s * 2.6, -s * 0.3); g.stroke(); // tail boom
    g.strokeStyle = "rgba(60,60,64,.8)"; g.lineWidth = 0.7 * u; g.beginPath(); g.moveTo(-s * 0.8, s * 0.85); g.lineTo(s * 0.8, s * 0.85); g.moveTo(-s * 0.4, s * 0.6); g.lineTo(-s * 0.45, s * 0.85); g.moveTo(s * 0.4, s * 0.6); g.lineTo(s * 0.45, s * 0.85); g.stroke(); // skids
    g.lineWidth = 0.8 * u; g.beginPath(); g.moveTo(0, -s * 0.6); g.lineTo(0, -s * 0.85); g.stroke(); // rotor mast
    var bl = still ? 0.5 : Math.abs(Math.sin(ts * 40)); // the main rotor: a flickering blur
    g.strokeStyle = "rgba(50,50,56," + (0.35 + 0.3 * bl).toFixed(2) + ")"; g.lineWidth = 0.9 * u; g.beginPath(); g.moveTo(-s * 2.6 * (0.6 + 0.4 * bl), -s * 0.86); g.lineTo(s * 2.6 * (0.6 + 0.4 * bl), -s * 0.86); g.stroke();
    g.fillStyle = "rgba(60,60,66,.3)"; g.beginPath(); g.arc(-d * s * 2.6, -s * 0.3, s * 0.45, 0, 6.283); g.fill(); // tail rotor
    g.restore();
  }
  /** high: airliners (before the clouds); low: everything else (after them). */
  function drawCraft(g, t, dt, high) {
    var ts = t / 1000;
    if (high) {
      for (var k = trails.length - 1; k >= 0; k--) { // contrails: a white line that spreads and fades over about half a minute
        var tr = trails[k], age = ts - tr.t;
        if (age > 35) { trails.splice(k, 1); continue; }
        if (!still) tr.x += ((scene.wind || 8) * 0.06) * u * dt;
        var a = (0.55 - age / 64) * (scene.kind === "clear" ? 1 : 0.7), w = (0.9 + age * 0.22) * u;
        if (a <= 0) continue;
        g.fillStyle = "rgba(255,255,255," + a.toFixed(3) + ")"; g.fillRect(tr.x - 3 * u, tr.y - w / 2, 6.5 * u, w);
      }
      if (!craft && !still) {
        craftWait -= dt;
        if (craftWait <= 0) { craft = newCraft(); craftWait = craft ? 0 : 20; }
      }
    }
    if (!craft) return;
    var c = craft, isHigh = c.kind === "jet";
    if (isHigh !== high) return;
    if (!still) { c.x += c.v * dt * c.dir; c.y += c.climb * dt; c.t += dt; }
    if (c.kind === "jet") {
      if (c.trail && !still && ts - c.last > 0.12) { c.last = ts; trails.push({ x: c.x - c.dir * 9 * u * c.s, y: c.y + 0.3 * u, t: ts }); }
      jet(g, c, ts);
    } else if (c.kind === "light") lightPlane(g, c, ts);
    else heli(g, c, ts);
    if (c.dir > 0 ? c.x > W + 90 * u : c.x < -90 * u) { craft = null; craftWait = rr(c.kind === "jet" ? 15 : 30, c.kind === "jet" ? 45 : 90); }
  }

  // ---------- 1.13: light shafts, morning mist and insects ----------
  /** Shafts of sunlight fanning down from a low or partly hidden sun, slowly shifting as the clouds move. */
  function drawRays(g, ts) {
    if (scene.night || scene.fog || !(scene.kind === "clear" && scene.clouds >= 5 || scene.kind === "cloud" && scene.clouds < 9)) return; // only with broken cloud for the light to stream through
    var sp = sunPos();
    if (sp.alt < 0 || sp.alt > 0.7) return;
    var low = sp.alt < 0.2, warm = low ? "255,214,160" : "255,248,226", len = H * 0.6;
    g.save(); g.globalCompositeOperation = "lighter";
    for (var k = 0; k < 7; k++) {
      var a = Math.PI / 2 + (k - 3) * 0.16 + Math.sin(ts * 0.05 + k * 1.7) * 0.04, w = 0.035 + 0.02 * Math.sin(k * 2.3), al = (0.022 + 0.02 * Math.sin(ts * 0.13 + k * 2.1)) * (low ? 1.4 : 1);
      if (al <= 0.005) continue;
      var ex = sp.x + Math.cos(a) * len, ey = sp.y + Math.sin(a) * len, gr = g.createLinearGradient(sp.x, sp.y, ex, ey);
      gr.addColorStop(0, "rgba(" + warm + "," + al.toFixed(3) + ")"); gr.addColorStop(1, "rgba(" + warm + ",0)");
      g.fillStyle = gr; g.beginPath(); g.moveTo(sp.x, sp.y); g.lineTo(sp.x + Math.cos(a - w) * len, sp.y + Math.sin(a - w) * len); g.lineTo(sp.x + Math.cos(a + w) * len, sp.y + Math.sin(a + w) * len); g.closePath(); g.fill();
    }
    g.restore();
  }
  /** Low mist lying in the valleys on still, fair mornings, thinning as it drifts. */
  function drawMist(g, ts) {
    if (scene.phase !== "dawn" || scene.rain || scene.snow || scene.fog || (scene.wind || 0) > 20 || scene.land === "beach" || scene.land === "city" || !fogSprite) return;
    g.save(); g.globalAlpha = scene.kind === "clear" ? 0.32 : 0.2;
    for (var k = 0; k < 3; k++) {
      var y = hz + (crest - hz) * (0.15 + k * 0.22), off = still ? k * 90 : (ts * (3 + k * 2) + k * 160) % (W + 500);
      g.drawImage(fogSprite, off - 450, y - 20 * u, W * 0.8 + 300, 44 * u);
      g.drawImage(fogSprite, off - W - 380, y - 14 * u, W * 0.8 + 300, 40 * u);
    }
    g.restore();
  }
  var fluff = [];
  /**
   * 1.13: thistle and dandelion seeds drifting on the breeze in late spring, summer and early autumn, faster and
   * further when it is windy; specks of light in low sun. Not in rain, snow, fog or at night.
   */
  function drawFluff(g, ts, dt) {
    var ok = !scene.night && !still && !scene.rain && !scene.snow && !scene.fog && scene.season !== "winter" && scene.land !== "city" && scene.land !== "beach";
    if (!ok) { fluff.length = 0; return; }
    var want = scene.season === "summer" ? 7 : 4, wv = (6 + (scene.wind || 10) * 1.1) * u;
    while (fluff.length < want) fluff.push({ x: fluff.length < want && fluff.init ? -10 : rr(-0.1, 1) * W, y: crest + rr(-110, 60) * u, ph: rr(0, 6), r: rr(1.6, 2.6) * u, v: rr(0.6, 1.3) });
    fluff.init = true;
    var low = lowSun(), col = low ? "255,236,200" : "255,255,255";
    g.save(); g.lineCap = "round";
    for (var i = fluff.length - 1; i >= 0; i--) {
      var f = fluff[i], gust = gustAt(ts - f.x / W);
      f.x += wv * f.v * (0.6 + 0.6 * gust) * dt; f.y += (Math.sin(ts * 0.8 + f.ph) * 8 - 2) * u * dt;
      if (f.x > W + 12 || f.y < hz) { fluff.splice(i, 1); continue; }
      var a = 0.75, rr2 = f.r, tw = Math.sin(ts * 2 + f.ph) * 0.4;
      g.strokeStyle = "rgba(" + col + "," + (a * 0.55).toFixed(2) + ")"; g.lineWidth = 0.5 * u; g.beginPath();
      for (var k = 0; k < 7; k++) { var an = -Math.PI * 0.9 + k * 0.3 + tw * 0.2; g.moveTo(f.x, f.y); g.lineTo(f.x + Math.cos(an) * rr2, f.y + Math.sin(an) * rr2); }
      g.stroke();
      g.fillStyle = "rgba(" + col + "," + a + ")"; g.beginPath(); g.arc(f.x, f.y - rr2 * 0.35, rr2 * 0.55, 0, 6.283); g.fill(); // the soft head of the pappus
      g.strokeStyle = "rgba(120,100,70,.6)"; g.lineWidth = 0.6 * u; g.beginPath(); g.moveTo(f.x, f.y); g.lineTo(f.x + 0.4 * u, f.y + rr2 * 0.9); g.stroke(); // the seed hanging below
    }
    g.restore();
  }
  var bugs = [];
  /** Butterflies over flowery ground in spring and summer, dragonflies over the wetland. */
  function drawBugs(g, ts, dt) {
    var ok = !scene.night && !still && scene.rain === 0 && !scene.fog && (scene.kind === "clear" || scene.kind === "cloud") && (scene.wind || 0) < 30 &&
      (scene.season === "summer" || scene.season === "spring" && scene.temp == null || scene.season === "spring" && scene.temp >= 12) && scene.land !== "city" && scene.land !== "mountains" && scene.land !== "beach";
    if (!ok) { bugs.length = 0; return; }
    var wet = scene.land === "wetland" || scene.land === "lake";
    while (bugs.length < (wet ? 4 : 3)) {
      var dragon = wet && bugs.length % 2 === 0;
      bugs.push({ x: rr(0.05, 0.95) * W, y: crest + rr(-30, 30) * u, vx: 0, vy: 0, ph: rr(0, 6), dragon: dragon,
        c: dragon ? "#3a7ad0" : ["#f2f0e6", "#f2a43a", "#f4e070", "#c86ad0", "#ffffff"][Math.floor(Math.random() * 5)] });
    }
    var wx = (scene.wind || 0) * 0.3 * u;
    bugs.forEach(function (b) {
      var tgx = Math.sin(ts * 0.3 + b.ph) * 40 * u, tgy = Math.cos(ts * 0.47 + b.ph * 1.3) * 18 * u;
      if (b.dragon) { b.x += (Math.sin(ts * 0.9 + b.ph) > 0.8 ? 120 : 8) * u * dt * Math.sign(Math.sin(ts * 0.21 + b.ph) || 1); b.y = crest - 18 * u + tgy * 0.6; } // darting, then hovering
      else { b.x += (Math.sin(ts * 2.7 + b.ph) * 30 * u + wx) * dt + tgx * dt * 0.3; b.y = crest - 10 * u + tgy + Math.sin(ts * 7 + b.ph) * 3 * u; }
      if (b.x > W + 20) b.x = -20; if (b.x < -20) b.x = W + 20;
      var x = b.x, y = b.y;
      if (b.dragon) {
        g.strokeStyle = tone(b.c); g.lineWidth = 1.2 * u; g.beginPath(); g.moveTo(x - 5 * u, y); g.lineTo(x + 3 * u, y); g.stroke();
        var fl = Math.sin(ts * 60) * 0.6 + 0.6;
        g.fillStyle = "rgba(220,235,255,.55)"; g.beginPath(); g.ellipse(x + 1 * u, y - 1.5 * u * fl, 4 * u, 1 * u, -0.3, 0, 6.283); g.ellipse(x + 1 * u, y + 1.5 * u * fl, 4 * u, 1 * u, 0.3, 0, 6.283); g.fill();
        return;
      }
      var open = Math.abs(Math.sin(ts * 14 + b.ph)), s = 2.2 * u;
      g.fillStyle = tone(b.c); g.beginPath(); g.ellipse(x - s * 0.6 * open, y, s * open + 0.3, s * 0.8, 0, 0, 6.283); g.ellipse(x + s * 0.6 * open, y, s * open + 0.3, s * 0.8, 0, 0, 6.283); g.fill();
      g.fillStyle = "rgba(40,30,30,.8)"; g.fillRect(x - 0.3 * u, y - s * 0.6, 0.6 * u, s * 1.2);
    });
  }

  // ---------- 1.13: cloud shadows sliding over the land ----------
  // On a day of sunshine and broken cloud, the shadows of the clouds drift across the fields and hills with the wind,
  // the way they do in Jac's photo and on any real hillside. They are drawn small (a quarter size) and only where
  // there is land in the distant picture, so they cost very little.
  var cshade = null;
  function makeShade() {
    cshade = null;
    var sp = sunPos();
    if (scene.night || scene.kind !== "clear" || scene.clouds < 2 || scene.fog || !L.far || sp.alt < 0.06) return;
    var y0 = Math.max(0, L.farBand[0]), y1 = Math.min(H, L.farBand[1]), q = 4, cw = Math.ceil(W / q), ch = Math.ceil((y1 - y0) / q);
    if (ch < 4) return;
    var mask = layer(cw, ch), mg = mask.getContext("2d");
    mg.drawImage(L.far, 0, y0 * DPR, L.far.width, (y1 - y0) * DPR, 0, 0, cw, ch);
    var blob = layer(64, 32), bg = blob.getContext("2d"), gr = bg.createRadialGradient(32, 32, 2, 32, 32, 32); // 1.15: centred, so a shadow no longer has a straight top edge
    gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(0.55, "rgba(0,0,0,0.85)"); gr.addColorStop(1, "rgba(0,0,0,0)");
    bg.setTransform(1, 0, 0, 0.5, 0, 0); bg.fillStyle = gr; bg.fillRect(0, 0, 64, 64);
    var out = layer(cw, ch), list = [], n = scene.clouds >= 5 ? 7 : 4;
    for (var i = 0; i < n; i++) {
      var d = (i + rr(0.1, 0.9)) / n; // 0 = far away at the horizon, 1 = close
      list.push({ d: d, x: rr(-0.2, 1.1) * W, w: rr(0.6, 1.2) });
    }
    cshade = { y0: y0, y1: y1, cw: cw, ch: ch, mask: mask, blob: blob, out: out, list: list, a: scene.clouds >= 5 ? 0.27 : 0.2 };
  }
  function drawShade(g, dt) {
    if (!cshade) return;
    var s = cshade, og = s.out.getContext("2d"), v = (3 + (scene.wind || 10) * 0.55) * u, top = Math.max(s.y0, hz - H * 0.03);
    og.globalCompositeOperation = "source-over"; og.clearRect(0, 0, s.cw, s.ch);
    for (var i = 0; i < s.list.length; i++) {
      var c = s.list[i], p = Math.pow(c.d, 1.5), y = top + (s.y1 - top) * p, ww = W * (0.12 + 0.75 * p) * c.w, hh = ww * (0.06 + 0.16 * p);
      if (!still) c.x += v * (0.25 + 0.9 * p) * dt;
      if (c.x - ww / 2 > W) { c.x = -ww / 2 - rr(0, W * 0.4); c.w = rr(0.6, 1.2); }
      og.drawImage(s.blob, (c.x - ww / 2) / 4, (y - hh / 2 - s.y0) / 4, ww / 4, hh / 4);
    }
    og.globalCompositeOperation = "destination-in"; og.drawImage(s.mask, 0, 0);
    og.globalCompositeOperation = "source-in"; og.fillStyle = "rgb(22,40,64)"; og.fillRect(0, 0, s.cw, s.ch);
    g.save(); g.globalAlpha = s.a; g.drawImage(s.out, 0, s.y0, s.cw * 4, s.ch * 4); g.restore();
  }

  // ---------- 1.13: golden-hour light on the land ----------
  // At sunrise and sunset the sky turned gold but the land stayed as green and bright as at noon, which looked off
  // next to a real evening photo. Now the land (and everything on it) is toned warmer and a little darker towards the
  // foreground, the way low light falls, and glows gold on the side where the sun is going down or coming up.
  var grade = null;
  function makeGrade() {
    grade = null;
    if (scene.night || !lowSun() || scene.fog || scene.kind === "storm" || scene.kind === "rain" || scene.kind === "snow") return;
    var dawn = scene.phase === "dawn", dull = scene.kind === "cloud" ? 0.55 : 1, sp = sunPos(), top = hz - H * 0.03;
    var m = ctx.createLinearGradient(0, top, 0, H), c1 = dawn ? [246, 222, 220] : [250, 218, 192], c2 = dawn ? [206, 182, 196] : [212, 168, 150];
    function mc(c, f) { f *= dull; return "rgb(" + Math.round(255 - (255 - c[0]) * f) + "," + Math.round(255 - (255 - c[1]) * f) + "," + Math.round(255 - (255 - c[2]) * f) + ")"; }
    m.addColorStop(0, "rgb(255,255,255)"); m.addColorStop(0.08, mc(c1, 1)); m.addColorStop(0.5, mc(c2, 0.8)); m.addColorStop(1, mc(c2, 1));
    var gx = clamp(sp.x, -W * 0.2, W * 1.2), glow = ctx.createRadialGradient(gx, hz, 0, gx, hz, W * 0.9);
    glow.addColorStop(0, "rgba(255," + (dawn ? 196 : 176) + ",110," + (0.3 * dull).toFixed(2) + ")"); glow.addColorStop(0.45, "rgba(255,170,100," + (0.1 * dull).toFixed(2) + ")"); glow.addColorStop(1, "rgba(255,160,90,0)");
    // 1.15: the glow fades in above the horizon instead of starting on a hard line across the trees (painted once, small, then stretched)
    var g0 = hz - H * 0.17, gl = layer(Math.ceil(W / 4), Math.ceil((H - g0) / 4)), gg = gl.getContext("2d"), fd = gg.createLinearGradient(0, g0, 0, hz + H * 0.02);
    gg.setTransform(0.25, 0, 0, 0.25, 0, -g0 / 4); gg.fillStyle = glow; gg.fillRect(0, g0, W + 4, H - g0 + 4);
    fd.addColorStop(0, "rgba(0,0,0,0)"); fd.addColorStop(0.5, "rgba(0,0,0,.4)"); fd.addColorStop(1, "#000"); gg.globalCompositeOperation = "destination-in"; gg.fillStyle = fd; gg.fillRect(0, g0, W + 4, H - g0 + 4);
    grade = { m: m, glow: gl, g0: g0, top: top };
  }
  function drawGrade(g) {
    if (!grade) return;
    g.save();
    g.globalCompositeOperation = "multiply"; g.fillStyle = grade.m; g.fillRect(0, grade.top, W, H - grade.top);
    g.globalCompositeOperation = "screen"; g.drawImage(grade.glow, 0, grade.g0, grade.glow.width * 4, grade.glow.height * 4);
    g.restore();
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
    if (t - lastSunCheck > 5000) { // 1.11: the sun creeps across the sky; repaint its glow when it has moved
      lastSunCheck = t;
      var sp1 = sunPos();
      if (Math.abs(sp1.x - spot.sunX) > W * 0.015 || Math.abs(sp1.y - spot.sunY) > H * 0.01) { spot.sunX = sp1.x; spot.sunY = sp1.y; paintSky(true); }
    }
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

    drawCraft(g, t, dt, true); // 1.13: airliners and their trails, behind the clouds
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
    drawRays(g, ts);
    drawBirds(g, t, dt);
    drawCraft(g, t, dt, false);

    band(g, L.far, L.farBand);
    if (LAND.anim) LAND.anim(g, ts, dt);
    drawWater(g, t, dt);
    drawShade(g, dt);
    band(g, L.land, L.landBand);
    if (LAND.near) LAND.near(g, ts, dt);
    if (L.dune && scene.land === "beach") band(g, L.dune, [crest - 70 * u, crest + 6 * u]);
    drawMist(g, ts);
    drawSmoke(g, dt);
    drawBlades(g, t);
    drawTrees(g, ts, dt);
    drawBugs(g, ts, dt);
    drawFluff(g, ts, dt);
    if (walker) {
      var sc = 1.8 * u;
      walker.update(dt, ts, sc, still);
      walker.draw(g, yNear(walker.x) + 2 * u, sc, ts, scene.night, { f: windF(), gust: still ? 1 : gustAt(ts - walker.x / W * 1.6), t: ts });
    }
    drawGrade(g);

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

  // =====================================================================================================
  // 1.11: the place, the season and the wind
  // The picture now changes with where you are (beach, cliffs, moor, mountains, downs, flat farmland, forest,
  // wetland, town or city, or the lakeside it always had), with the season (fresh greens and blossom in spring,
  // summer greens, autumn colours and falling leaves, bare trees and frosty grass in winter), and everything that
  // grows moves with the real wind: never less than before, and more as it gets windier, in gusts.
  // =====================================================================================================
  function seasonOf(d, lat) {
    var m = d.getMonth();
    if (lat != null && lat < 0) m = (m + 6) % 12; // the southern half of the world
    return m === 11 || m <= 1 ? "winter" : m <= 4 ? "spring" : m <= 7 ? "summer" : "autumn";
  }
  /** How hard the wind is blowing, from 0.17 (calm: the same gentle movement as before) to about 1.5 (a gale). */
  function windF() { return Math.max(scene.wind || 0, 10) / 60; }
  /** Gusts: the wind rises and falls every few seconds. About 0.5 to 1.1. */
  function gustAt(ts) { return 0.78 + 0.22 * Math.sin(ts * 0.53) * Math.sin(ts * 0.21 + 1.3) + 0.08 * Math.sin(ts * 1.7 + 0.4); }
  function toHex(c) { return "#" + c.map(function (v) { v = Math.round(clamp(v, 0, 255)); return (v < 16 ? "0" : "") + v.toString(16); }).join(""); }
  function mixH(a, b, f) { var x = rgb(a), y = rgb(b); return toHex([x[0] + (y[0] - x[0]) * f, x[1] + (y[1] - x[1]) * f, x[2] + (y[2] - x[2]) * f]); }
  function shadeH(hex, f) { var c = rgb(hex), t = f < 0 ? 0 : 255, p = Math.abs(f); return toHex([c[0] + (t - c[0]) * p, c[1] + (t - c[1]) * p, c[2] + (t - c[2]) * p]); }
  /** Any daylight colour under this scene's light: night, dawn and dusk glow, grey skies, rain, fog and snow light. */
  function tone(hex, k) {
    var s = scene, t = null, a = 0;
    k = k == null ? 1 : k;
    if (s.night) { t = s.kind === "clear" ? "#16243f" : "#151c27"; a = 0.76; }
    else if (s.fog) { t = "#cdd3d9"; a = 0.45; }
    else if (s.kind === "storm") { t = "#3a4452"; a = 0.5; }
    else if (s.kind === "rain") { t = "#66727f"; a = 0.33; }
    else if (s.kind === "snow") { t = "#b9c6d4"; a = 0.28; }
    else if (s.kind === "cloud") { t = "#8995a3"; a = 0.22; }
    else if (lowSun()) { t = s.phase === "dawn" ? "#d4998c" : "#dc8c66"; a = 0.26; }
    return t ? mixH(hex, t, a * k) : hex;
  }
  // grass and far fields through the year (a colour to lean towards, and how far), for the lit tops and the body
  var SEASON_TINT = {
    spring: [["#c6f088", 0.3], ["#74c47a", 0.18]],
    summer: [["#e8e48a", 0.16], ["#6aa866", 0.06]],
    autumn: [["#d8bc6a", 0.46], ["#8c8e54", 0.4]],
    winter: [["#a6ae90", 0.4], ["#5e705f", 0.36]]
  };
  function seasonal(p, s) {
    var q = {}, k;
    for (k in p) q[k] = p[k];
    if (s.kind === "snow") return q;
    var st = SEASON_TINT[s.season], f = s.night ? 0.45 : 1;
    if (st) {
      q.grass = [mixH(p.grass[0], st[0][0], st[0][1] * f), mixH(p.grass[1], st[1][0], st[1][1] * f)];
      q.shore = [mixH(p.shore[0], st[0][0], st[0][1] * f * 0.8), mixH(p.shore[1], st[1][0], st[1][1] * f * 0.8)];
    }
    if (s.land === "moor") { // tussocky moor grass: olive and straw rather than meadow green
      q.grass = [mixH(q.grass[0], s.night ? "#3b3b31" : "#b8ab78", 0.5), mixH(q.grass[1], s.night ? "#272720" : "#6f6449", 0.48)];
    }
    if (s.land === "mountains") q.grass = [mixH(q.grass[0], s.night ? "#384036" : "#a9b487", 0.3), mixH(q.grass[1], s.night ? "#20281f" : "#5c7356", 0.3)];
    return q;
  }
  var DECIDUOUS = { oak: 1, hawthorn: 1, bush: 1, birch: 1, willow: 1, poplar: 1, beech: 1 };
  /** Leaf colours for the season: [deep, shade, mid, lit, highlight]. */
  function leafCols(ever) {
    var s = scene, n = s.night;
    if (s.kind === "snow") return n ? ["#1d2925", "#2a3a33", "#3a4a42", "#4b5b53", "#5a6a62"] : ["#2a4335", "#3b5a47", "#527a5e", "#6e9474", "#86a888"];
    var c;
    if (ever) c = ["#1c3524", "#264a30", "#33603c", "#467a4a", "#5c8f58"];
    else if (s.season === "spring") c = ["#2f5a2a", "#477f34", "#68a43e", "#93c653", "#bce07a"];
    else if (s.season === "autumn") c = ["#5a2c16", "#8e4420", "#c46a24", "#e0a03a", "#efc85c"];
    else if (s.season === "winter") c = ["#3a2e26", "#54443a", "#6e5c4e", "#8a7868", "#a39282"]; // bare twigs
    else c = ["#1f4a2c", "#2f6438", "#457f42", "#64a050", "#88bb62"];
    return c.map(function (x) { return tone(x); });
  }

  // ---------- trees and bushes ----------
  // Each has a fixed trunk and branches (painted with the land) and a crown of leaf clusters that is drawn afresh in
  // every picture so it can sway: further and faster as the wind rises, leaning downwind in gusts. In winter the
  // broadleaved ones are bare twigs (which still move); pines and gorse stay green.
  var trees = [], treeSprites = null, fallers = [];
  function makeTreeSprites() {
    var key = [scene.key, scene.season, scene.kind, Math.round(u * DPR * 10)].join("|");
    if (treeSprites && treeSprites.key === key) return;
    seed = 5;
    function sprite(cols, opts) {
      var sz = Math.round(48 * u * DPR), c = layer(sz, sz), g = c.getContext("2d"), r = sz / 2, i;
      if (opts.twig) { // bare winter twigs: fine branching lines, darker inside
        g.lineCap = "round";
        for (i = 0; i < 26; i++) {
          var a0 = rnd() * 6.283, x = r + Math.cos(a0) * r * 0.15, y = r + Math.sin(a0) * r * 0.12, a = a0, len = r * (0.25 + rnd() * 0.3);
          for (var sgm = 0; sgm < 4; sgm++) {
            var nx = x + Math.cos(a) * len, ny = y + Math.sin(a) * len * 0.8;
            g.strokeStyle = cols[1 + Math.floor(rnd() * 3)]; g.globalAlpha = 0.75; g.lineWidth = Math.max(0.6, (4 - sgm) * 0.35 * u * DPR / 2);
            g.beginPath(); g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
            x = nx; y = ny; a += (rnd() - 0.5) * 0.9; len *= 0.7;
          }
        }
        g.globalAlpha = 1;
        if (opts.berries) for (i = 0; i < 10; i++) { g.fillStyle = scene.night ? "#5a2a2a" : "#b8322c"; g.beginPath(); g.arc(r + (rnd() - 0.5) * r * 1.2, r + (rnd() - 0.5) * r, r * 0.035, 0, 6.283); g.fill(); }
        return c;
      }
      g.fillStyle = cols[0]; g.globalAlpha = 0.55; // a soft dark core so the cluster has volume
      g.beginPath(); g.ellipse(r, r * 1.05, r * 0.6, r * 0.5, 0, 0, 6.283); g.fill();
      var n = opts.needles ? 460 : 240;
      for (i = 0; i < n; i++) {
        var a = rnd() * 6.283, dd = Math.sqrt(rnd()), d = dd * r * 0.78, x = r + Math.cos(a) * d, y = r + Math.sin(a) * d * (opts.needles ? 0.62 : 0.82);
        var light = clamp(0.55 - (y - r) / r * 0.55 - (x - r) / r * 0.2 + (rnd() - 0.5) * 0.5 + (dd > 0.75 ? 0.12 : -0.1) + opts.lift, 0, 0.999);
        g.fillStyle = cols[Math.floor(light * 4)]; g.globalAlpha = 0.92;
        if (opts.needles) { // pine needles: fine dark strokes in tufts
          g.strokeStyle = cols[Math.floor(light * 4)]; g.lineWidth = Math.max(0.6, r * 0.025); g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * 0.12, y + Math.sin(a) * r * 0.05); g.stroke();
        } else {
          var lr = r * (0.06 + rnd() * 0.05);
          g.beginPath(); g.ellipse(x, y, lr, lr * 0.55, a + rnd(), 0, 6.283); g.fill();
        }
      }
      g.globalAlpha = 1;
      if (opts.flowers) for (i = 0; i < opts.flowers.n; i++) { // blossom or gorse flowers on the lit side
        var fa = rnd() * 6.283, fd = Math.sqrt(rnd()) * r * 0.75, fx = r + Math.cos(fa) * fd, fy = r + Math.sin(fa) * fd * 0.8 - r * 0.1;
        g.fillStyle = opts.flowers.c[Math.floor(rnd() * opts.flowers.c.length)]; g.globalAlpha = 0.95;
        g.beginPath(); g.arc(fx, fy, r * (0.035 + rnd() * 0.03), 0, 6.283); g.fill();
      }
      g.globalAlpha = 1;
      if (scene.kind === "snow") { g.fillStyle = "rgba(255,255,255,.85)"; for (var j = 0; j < 9; j++) { g.beginPath(); g.ellipse(r + (rnd() - 0.5) * r, r * 0.45 + rnd() * r * 0.2, r * 0.22, r * 0.08, 0, 0, 6.283); g.fill(); } }
      if (scene.season === "winter" && scene.kind !== "snow" && !scene.night && opts.frost) { g.fillStyle = "rgba(235,242,250,.5)"; for (j = 0; j < 30; j++) { g.beginPath(); g.arc(r + (rnd() - 0.5) * r * 1.3, r * 0.5 + rnd() * r * 0.5, r * 0.02, 0, 6.283); g.fill(); } }
      return c;
    }
    var dc = leafCols(false), ec = leafCols(true), bare = scene.season === "winter" && scene.kind !== "snow";
    var blossom = scene.season === "spring" && !scene.night ? { n: 70, c: [tone("#fbf6f0"), tone("#f6d8e4"), tone("#ffffff")] } : null;
    var gorseF = { n: scene.season === "spring" ? 90 : scene.season === "winter" ? 25 : 50, c: [tone("#f2c81e"), tone("#f8dc4a"), tone("#e8b012")] };
    treeSprites = {
      key: key,
      leaf: [0, 1].map(function (k) { return bare ? sprite(dc, { twig: true }) : sprite(k ? dc.slice(1) : dc.slice(0, 4), { lift: 0 }); }),
      bloom: [0, 1].map(function (k) { return bare ? sprite(dc, { twig: true, berries: true }) : sprite(k ? dc.slice(1) : dc.slice(0, 4), { lift: 0, flowers: blossom }); }),
      ever: [0, 1].map(function (k) { return sprite(k ? ec.slice(1) : ec.slice(0, 4), { lift: 0, frost: true }); }),
      pine: [0, 1].map(function (k) { return sprite(k ? ec.slice(1) : ec.slice(0, 4), { lift: 0.05, needles: true, frost: true }); }),
      gorse: [0, 1].map(function (k) { return sprite(k ? ec.slice(1) : ec.slice(0, 4), { lift: 0, flowers: gorseF, frost: true }); })
    };
  }
  /**
   * Adds a tree or bush standing at (x, y). s: its size (1 = the lakeside oak). type: oak, beech, hawthorn, bush,
   * gorse, pine, birch, willow or poplar. The crown's clusters are laid out here; the trunk is painted by trunk().
   */
  function addTree(x, y, s, type) {
    var t = { x: x, y: y, s: s, type: type, ph: rnd() * 6.28, cl: [], strands: null }, i, a, rd, sn;
    var shape = { oak: [36, 26, 22, -66], beech: [40, 30, 24, -70], hawthorn: [30, 13, 15, -34], bush: [20, 10, 9, -9], gorse: [19, 10, 10, -8],
      pine: [0, 0, 0, -92], birch: [17, 32, 15, -64], willow: [40, 22, 20, -48], poplar: [10, 44, 15, -70] }[type];
    t.cx = x; t.cy = y + shape[3] * s * u;
    if (type === "hawthorn") t.cx = x + 10 * s * u; // bent by the wind off the hills: the crown streams downwind
    if (type === "pine") { // a Scots pine: rounded clouds of needles high on a bare, orange-topped trunk
      [[-24, 10, 0.62], [-14, 5, 0.6], [22, 4, 0.62], [13, 8, 0.6], [15, 22, 0.5], [-20, -4, 0.66], [-6, -2, 0.74], [9, -5, 0.74], [22, -8, 0.6], [-13, -14, 0.72], [2, -16, 0.82], [15, -18, 0.66], [-6, -25, 0.66], [7, -28, 0.62], [0, -34, 0.5]].forEach(function (b, k) { t.cl.push([b[0] + (rnd() - 0.5) * 5, b[1] + (rnd() - 0.5) * 4, k > 4 ? 1 : 0, b[2] + rnd() * 0.12, 1.42]); });
    } else {
      for (i = 0; i < shape[2]; i++) {
        a = rnd() * 6.283; rd = Math.sqrt(rnd()); sn = Math.sin(a);
        var cy = sn * rd * shape[1] - (type === "bush" || type === "gorse" ? 0 : 10), cx = Math.cos(a) * rd * shape[0] * (1 - 0.3 * Math.max(0, -sn) * rd);
        if (type === "hawthorn") cx += (cy + 10) * -0.35; // flag-shaped: swept to the right at the top
        t.cl.push([cx, cy, cy < -4 || i > shape[2] * 0.7 ? 1 : 0, (type === "bush" || type === "gorse" ? 0.6 : type === "birch" || type === "poplar" ? 0.55 : 0.75) + rnd() * 0.4, 1]);
      }
    }
    t.cl.sort(function (p, q) { return p[2] - q[2] || q[1] - p[1]; });
    if (type === "willow") { // long hanging strands that stream in the wind
      t.strands = [];
      for (i = 0; i < 46; i++) t.strands.push({ x: (rnd() - 0.5) * 70, y: -rnd() * 16, l: 18 + rnd() * 26, ph: rnd() * 6.28, c: rnd() < 0.5 ? 2 : 3 });
    }
    t.spr = type === "pine" ? "pine" : type === "gorse" ? "gorse" : (type === "hawthorn" || type === "bush") && scene.season === "spring" ? "bloom" : type === "hawthorn" && scene.season === "winter" ? "bloom" : "leaf";
    t.stiff = { pine: 0.45, gorse: 0.3, bush: 0.4, hawthorn: 0.55, poplar: 1.25, birch: 1.15, willow: 1, oak: 1, beech: 0.95 }[type];
    if (scene.season === "winter" && DECIDUOUS[type]) t.bare = bareTree(t);
    trees.push(t);
    return t;
  }
  /** The fixed parts of a tree: its shadow, trunk and branches. */
  function trunk(g, t) {
    var s = t.s * u, x = t.x, y = t.y, night = scene.night, bark = tone(t.type === "birch" ? "#e8e4dc" : t.type === "pine" ? "#7a4a30" : "#6a4c38"), i;
    g.fillStyle = "rgba(20,40,30," + (night ? 0.12 : 0.18) + ")"; g.beginPath(); g.ellipse(x + 8 * s, y, (t.type === "bush" || t.type === "gorse" ? 20 : 26) * s, 4 * s, 0, 0, 6.283); g.fill();
    if (t.type === "bush" || t.type === "gorse" || t.bare) return;
    var gr = g.createLinearGradient(x - 5 * s, 0, x + 6 * s, 0); gr.addColorStop(0, shade(bark, 0.15)); gr.addColorStop(1, shade(bark, -0.3));
    g.fillStyle = gr; g.strokeStyle = bark; g.lineCap = "round";
    if (t.type === "pine") {
      g.beginPath(); g.moveTo(x - 4 * s, y); g.quadraticCurveTo(x - 1 * s, y - 50 * s, x - 2 * s, y - 100 * s); g.lineTo(x + 2 * s, y - 100 * s); g.quadraticCurveTo(x + 2 * s, y - 50 * s, x + 4.5 * s, y); g.closePath(); g.fill();
      g.fillStyle = tone("#c0703e"); g.globalAlpha = 0.6; g.fillRect(x - 1.6 * s, y - 98 * s, 3 * s, 40 * s); g.globalAlpha = 1; // the orange upper bark
      [[-1, -72, -22, -80, 1.6], [1, -78, 20, -86, 1.4], [-1, -84, -16, -92, 1.2], [1, -64, 14, -70, 1.3]].forEach(function (b) {
        g.lineWidth = b[4] * s; g.beginPath(); g.moveTo(x + b[0] * s, y + b[1] * s); g.quadraticCurveTo(x + b[2] * 0.5 * s, y + (b[1] + b[3]) * 0.5 * s, x + b[2] * s, y + b[3] * s); g.stroke();
      });
      return;
    }
    if (t.type === "hawthorn") { // a crooked trunk leaning away from the prevailing wind
      g.beginPath(); g.moveTo(x - 4 * s, y); g.bezierCurveTo(x - 2 * s, y - 14 * s, x + 6 * s, y - 20 * s, x + 9 * s, y - 32 * s); g.lineTo(x + 13 * s, y - 31 * s); g.bezierCurveTo(x + 9 * s, y - 18 * s, x + 3 * s, y - 12 * s, x + 4 * s, y); g.closePath(); g.fill();
      [[6, -24, 22, -36, 2], [8, -28, -4, -40, 1.6], [10, -30, 26, -32, 1.4]].forEach(function (b) { g.lineWidth = b[4] * s; g.beginPath(); g.moveTo(x + b[0] * s, y + b[1] * s); g.quadraticCurveTo(x + (b[0] + b[2]) * 0.5 * s, y + (b[1] + b[3]) * 0.55 * s, x + b[2] * s, y + b[3] * s); g.stroke(); });
      return;
    }
    var hgt = t.type === "poplar" ? 64 : t.type === "birch" ? 58 : t.type === "willow" ? 34 : 58, wd = t.type === "birch" || t.type === "poplar" ? 0.55 : t.type === "willow" ? 1.5 : 1;
    g.beginPath(); g.moveTo(x - 5 * s * wd, y); g.quadraticCurveTo(x - 2 * s * wd, y - hgt * 0.5 * s, x - 3 * s * wd, y - hgt * s); g.lineTo(x + 3 * s * wd, y - hgt * s); g.quadraticCurveTo(x + 2 * s * wd, y - hgt * 0.5 * s, x + 6 * s * wd, y); g.closePath(); g.fill();
    if (t.type === "birch") { g.fillStyle = tone("#2c2622"); for (i = 0; i < 9; i++) g.fillRect(x - 2.4 * s + rnd() * 2 * s, y - rnd() * hgt * s, (1 + rnd() * 2.2) * s, 0.8 * s); } // dark marks on the white bark
    var br = t.type === "willow" ? [[-1, -24, -26, -40, 3.4], [1, -26, 26, -42, 3.2], [0, -30, -6, -50, 2.6]] : t.type === "poplar" ? [[0, -40, -4, -80, 1.6], [0, -50, 4, -86, 1.4]] :
      [[-1, -34, -20, -56, 3.2], [1, -40, 18, -60, 2.8], [0, -50, -8, -74, 2.2], [1, -26, 14, -40, 2]];
    br.forEach(function (b) { g.lineWidth = b[4] * s * (t.type === "birch" ? 0.6 : 1); g.beginPath(); g.moveTo(x + b[0] * s, y + b[1] * s); g.quadraticCurveTo(x + b[2] * 0.4 * s, y + (b[1] + b[3]) * 0.55 * s, x + b[2] * s, y + b[3] * s); g.stroke(); });
    if (scene.season === "winter" && DECIDUOUS[t.type] && scene.kind !== "snow") { // bare: the finer branches show
      g.lineWidth = 0.8 * s; g.globalAlpha = 0.8;
      for (i = 0; i < 14; i++) { var bx = x + (rnd() - 0.5) * 50 * s, by = t.cy + (rnd() - 0.2) * 30 * s; g.beginPath(); g.moveTo(x + (bx - x) * 0.2, y - hgt * 0.8 * s); g.quadraticCurveTo((x + bx) / 2, by + 6 * s, bx, by); g.stroke(); }
      g.globalAlpha = 1;
    }
  }
  /** Every tree's crown, swaying, plus falling leaves (autumn, strong wind) and blossom petals (spring). */
  function drawTrees(g, ts, dt) {
    if (!treeSprites || !trees.length) return;
    var wf = windF(), gu = still ? 1 : gustAt(ts);
    for (var n = 0; n < trees.length; n++) {
      var t = trees[n], set = treeSprites[t.spr], s = t.s * u;
      var sway = still ? 0 : (Math.sin(ts * (0.9 + wf) + t.ph) * (1 + wf * 4) + wf * 2.6 * (gu - 0.6)) * u * t.stiff * Math.min(1.3, t.s);
      if (t.bare) { // the whole tree leans and springs back from its foot
        g.save(); g.translate(t.x, t.y + 1.5 * s); g.transform(1, 0, -sway * 1.9 / (100 * s), 1, 0, 0); g.drawImage(t.bare.c, -t.bare.w / 2, -t.bare.h, t.bare.w, t.bare.h); g.restore();
        continue;
      }
      for (var i = 0; i < t.cl.length; i++) {
        var c = t.cl[i], sz = 40 * s * c[3], hk = (1 + Math.max(0, -c[1]) / 30) * (c[2] ? 1 : 0.7);
        var dx = sway * hk + (still ? 0 : Math.sin(ts * (2.3 + wf * 2) + i + t.ph) * 0.6 * u * (1 + wf * 1.5) * t.stiff);
        g.drawImage(set[c[2]], t.cx + c[0] * s - sz * c[4] / 2 + dx, t.cy + c[1] * s - sz / 2, sz * c[4], sz * (c[4] > 1 ? 0.9 : 1));
      }
      if (t.strands) { // willow: strands hang from the crown and stream downwind
        var lc = leafCols(false);
        g.lineWidth = 1.2 * u; g.lineCap = "round";
        [2, 3].forEach(function (ci) {
          g.strokeStyle = lc[ci]; g.beginPath();
          t.strands.forEach(function (st) {
            if (st.c !== ci) return;
            var x0 = t.cx + st.x * s + sway, y0 = t.cy + st.y * s, l = st.l * s, b = still ? 0 : (wf * 0.9 * gu + Math.sin(ts * (1.6 + wf * 3) + st.ph) * (0.12 + wf * 0.3));
            g.moveTo(x0, y0); g.quadraticCurveTo(x0 + b * l * 0.3, y0 + l * 0.55, x0 + b * l * 0.75, y0 + l * (1 - Math.abs(b) * 0.25));
          });
          g.stroke();
        });
      }
    }
    // leaves blown off: in a strong wind, or drifting down in autumn; petals in spring
    if (still || scene.kind === "snow") return;
    var autumn = scene.season === "autumn", spring = scene.season === "spring", rate = (scene.wind > 25 ? (scene.wind - 20) / 30 : 0) + (autumn ? 0.5 + wf : spring ? 0.25 : 0);
    var dec = trees.filter(function (t) { return DECIDUOUS[t.type] && !(scene.season === "winter"); });
    if (dec.length && fallers.length < 14 && Math.random() < dt * rate) {
      var src = dec[Math.floor(Math.random() * dec.length)], lcs = leafCols(false);
      fallers.push({ x: src.cx + rr(-25, 25) * u * src.s, y: src.cy + rr(-10, 15) * u * src.s, r: rr(0, 6), vy: rr(10, 22) * u, vx: (scene.wind * 0.6 + rr(-4, 8)) * u, age: 0,
        c: spring && src.spr === "bloom" ? tone(Math.random() < 0.5 ? "#fbf6f0" : "#f6d8e4") : lcs[2 + Math.floor(Math.random() * 3)], petal: spring && src.spr === "bloom" });
    }
    for (var j = fallers.length - 1; j >= 0; j--) {
      var l = fallers[j]; l.age += dt; l.x += l.vx * dt * (0.6 + 0.4 * gu); l.y += l.vy * dt + Math.sin(l.age * 4) * 0.6; l.r += dt * 5;
      if (l.x > W + 20 || l.y > H || l.age > 9) { fallers.splice(j, 1); continue; }
      g.fillStyle = l.c; g.beginPath(); g.ellipse(l.x, l.y, (l.petal ? 1.6 : 2.6) * u, (l.petal ? 1.2 : 1.2) * u * Math.abs(Math.cos(l.r)) + 0.3, l.r * 0.5, 0, 6.283); g.fill();
    }
  }

  // ---------- distant countryside ----------
  function smooth(v) { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); }
  /** A skyline of hills: base - amp * fractal noise. f: bumps across the screen; sharp: ridged (mountain) noise. */
  function rline(base, amp, f, ph, oct, sharp) {
    return function (x) {
      var n = fbm(x / W * f + ph, ph * 0.37, oct || 4);
      if (sharp) { var r = vnoise(x / W * f * 0.7 + ph * 2, 3.3); n = 0.35 * n + 0.65 * Math.pow(1 - Math.abs(2 * r - 1), 1.6) * (0.6 + 0.4 * fbm(x / W * f * 3 + ph, 1.1, 3)); }
      return base - amp * n;
    };
  }
  /** Limits a skyline to a stretch of the screen (outside it, nothing). */
  function only(fn, x0, x1, soft) {
    return function (x) {
      if (x < x0 || x > x1) return 1e9;
      var e = Math.min(x - x0, x1 - x) / soft, y = fn(x);
      return e >= 1 ? y : y + (1 - Math.sqrt(Math.max(0, 1 - (1 - e) * (1 - e)))) * soft * 0.6;
    };
  }
  /**
   * Paints distant land pixel by pixel, one pixel per point (softened slightly, as distance does): ridges one behind
   * another, each lit on the side facing the sun by its own slope, darker and mistier towards its foot, hazier the
   * further away it is; an optional lake or sea reflects them upside down. ridges: [{ top(x), depth, haze, lit, dark,
   * tex(x, y, d, v, out) }] from the back to the front. opt.water: { top(x) (the water line), bottom(x), col, rip }.
   */
  function terrain(g, ridges, top, bottom, opt) {
    makePerm(); opt = opt || {};
    var q = DPR >= 2 ? 1.6 : DPR > 1.2 ? 1.25 : 1; // 1.12: finer on sharp screens (it was one point per pixel of the page)
    var w = Math.ceil(W * q), h = Math.max(1, Math.ceil((bottom - top) * q)), c = layer(w, h), cg = c.getContext("2d"), img = cg.createImageData(w, h), d = img.data, pad = Math.ceil(3 * q) + 40;
    var sunDir = (spot.sunX > W / 2 ? 1 : -1) * (scene.night ? 0.35 : scene.kind === "clear" ? 1 : 0.55), Hz = rgb(pal.sky[2]), Sk = rgb(pal.sky[1]);
    var R = ridges.map(function (r) { var ys = new Float32Array(w + 2 * pad); for (var x = 0; x < w + 2 * pad; x++) ys[x] = r.top((x - pad) / q); return { r: r, ys: ys }; });
    var out = [0, 0, 0], k = 0, wt = opt.water ? new Float32Array(w) : null, wb = opt.water ? new Float32Array(w) : null, x, p3 = Math.round(3 * q);
    var snow = scene.kind === "snow", Sc = rgb(scene.night ? "#6e7c8e" : "#eef3f8"), lo = snow ? lum(rgb(tone("#3f5c38"))) : 0, span = snow ? Math.max(6, lum(rgb(tone("#86a85c"))) - lo) : 1; // snow covers the open ground, less so woods and hedges
    if (wt) for (x = 0; x < w; x++) { wt[x] = opt.water.top(x / q); wb[x] = opt.water.bottom(x / q); }
    function at(ix, y) {
      for (var i = R.length - 1; i >= 0; i--) {
        var Ri = R[i], t0 = Ri.ys[ix + pad];
        if (y < t0) continue;
        if (Ri.r.bottom != null && y > Ri.r.bottom) continue;
        var r = Ri.r, dep = y - t0, v = clamp(dep / r.depth, 0, 1), xx = ix / q;
        r.tex(xx, y, dep, v, out);
        if (snow && r.snow !== 0) { var sk = 0.2 + 0.68 * clamp((lum(out) - lo) / span, 0, 1), sn = 0.95 + (vnoise(xx * 0.05 / u, y * 0.12 / u) - 0.5) * 0.12; out[0] += (Sc[0] * sn - out[0]) * sk; out[1] += (Sc[1] * sn - out[1]) * sk; out[2] += (Sc[2] * sn - out[2]) * sk; }
        var lf = r.lit == null ? 1.6 : r.lit, lit = 0;
        if (lf) { // lit by the slope of the skyline above, the light and shade wandering down the hill as spurs do
          var o = ix + pad + Math.round(clamp((vnoise(xx * 0.022 / u + i * 7, dep * 0.05 / u) - 0.5) * dep * 1.9 * q, -36, 36));
          lit = clamp((Ri.ys[o + p3] - Ri.ys[o - p3]) / 6 * sunDir * lf, -0.3, 0.3) * (1 - v * 0.6) * (dep > 2 ? 0.85 : 1);
        }
        var f = 1 + lit - smooth(v) * (r.dark == null ? 0.12 : r.dark) + (dep < 1.2 && !scene.night ? 0.06 : 0);
        var hzF = clamp((r.haze || 0) + smooth(v) * (r.mist || 0), 0, 0.95);
        out[0] = out[0] * f; out[1] = out[1] * f; out[2] = out[2] * f;
        out[0] += (Hz[0] - out[0]) * hzF; out[1] += (Hz[1] - out[1]) * hzF; out[2] += (Hz[2] - out[2]) * hzF;
        return i;
      }
      return -1;
    }
    var W2 = opt.water ? rgb(opt.water.col) : null;
    for (var py = 0; py < h; py++) {
      var y = top + py / q;
      for (x = 0; x < w; x++, k += 4) {
        if (wt && y >= wt[x] && y < wb[x]) { // water: the sky and the hills above, mirrored and broken up by ripples
          var cx = x / q, dd = y - wt[x], ym = wt[x] - dd * 1.2 - 1, rip = (fbm(cx * 0.05 / u, y * 0.9 / u, 2) - 0.5) * (opt.water.rip || 3) * (1 + dd * 0.05);
          var ri = at(clamp(Math.round(x + rip * 0.6 * q), 0, w - 1), ym + rip);
          if (ri < 0) { var sf = clamp((wt[x] - ym) / (hz * 0.7), 0, 1); out[0] = Hz[0] + (Sk[0] - Hz[0]) * sf; out[1] = Hz[1] + (Sk[1] - Hz[1]) * sf; out[2] = Hz[2] + (Sk[2] - Hz[2]) * sf; }
          var m = 0.42 + clamp(dd / 60, 0, 0.3), sh = 1 + (fbm(cx * 0.012 / u, y * 0.6 / u, 3) - 0.5) * 0.16;
          d[k] = clamp((out[0] + (W2[0] - out[0]) * m) * sh, 0, 255); d[k + 1] = clamp((out[1] + (W2[1] - out[1]) * m) * sh, 0, 255); d[k + 2] = clamp((out[2] + (W2[2] - out[2]) * m) * sh, 0, 255); d[k + 3] = 255;
          continue;
        }
        var hit = at(x, y);
        if (hit < 0) { var ib = at(x, y + 1 / q); d[k + 3] = ib < 0 ? 0 : clamp((y + 1 / q - R[ib].ys[x + pad]) * q, 0, 1) * 255; } else d[k + 3] = 255;
        d[k] = clamp(out[0], 0, 255); d[k + 1] = clamp(out[1], 0, 255); d[k + 2] = clamp(out[2], 0, 255);
      }
    }
    cg.putImageData(img, 0, 0);
    g.save(); g.imageSmoothingQuality = "high"; g.drawImage(c, 0, top, w / q, h / q); g.restore();
  }
  // textures for terrain(): each fills out[] with a colour for a point
  function texSmooth(col, amt, sc) {
    var C = rgb(col);
    return function (x, y, dep, v, out) { var n = (fbm(x * 0.012 / u * (sc || 1), y * 0.03 / u * (sc || 1), 3) - 0.5) * (amt == null ? 0.14 : amt); out[0] = C[0] * (1 + n); out[1] = C[1] * (1 + n); out[2] = C[2] * (1 + n); };
  }
  /** Fields: a patchwork in rows that narrow towards the top of the slope, with dark hedges and a few small woods. */
  function texFields(cols, hedge, cellsX, rowsY, persp) {
    var C = cols.map(rgb), Hd = rgb(hedge);
    return function (x, y, dep, v, out) {
      var uu = x / W, vv = persp ? 1 - 12 / (dep + 12) : Math.pow(v, 0.75);
      var fx = uu * cellsX * (persp ? 1 + 2.5 * (1 - vv) : 1) + (fbm(uu * 3 + 1.7, vv * 2.2, 3) - 0.5) * 0.9, cx = Math.floor(fx);
      var fy = vv * rowsY + (fbm(uu * 2.3 + 8.1, vv * 3.1, 3) - 0.5) * 0.7 + hash(cx, 3) * 0.6, cy = Math.floor(fy);
      var ex = Math.min(fx - cx, cx + 1 - fx) * (W / cellsX), ey = Math.min(fy - cy, cy + 1 - fy) * (14 + dep * 0.6) / rowsY * 2, edge = Math.min(ex, ey);
      var r = hash(cx * 7 + 3, cy * 13 + 5), hw = 0.55 + v * 0.9 + (fbm(x * 0.2 / u, y * 0.3 / u, 2) > 0.66 ? 1.2 : 0);
      if (r < 0.07) { var b = 0.8 + fbm(x * 0.5 / u, y * 0.8 / u, 3) * 0.6; out[0] = Hd[0] * b; out[1] = Hd[1] * b; out[2] = Hd[2] * b; return; } // a small wood
      if (edge < hw) { out[0] = Hd[0]; out[1] = Hd[1]; out[2] = Hd[2]; return; }
      var Cc = C[Math.floor(r * C.length * 0.999)], t = 1 + (fbm(x * 0.6 / u, y * 1.3 / u, 2) - 0.5) * 0.08 + (hash(cx, cy * 3 + 1) - 0.5) * 0.1;
      if (Cc === C[C.length - 1] && C.length > 3) t *= 1 + Math.sin(x * 1.3 / u + y * 0.4) * 0.04; // crop rows in the ploughed or golden fields
      out[0] = Cc[0] * t; out[1] = Cc[1] * t; out[2] = Cc[2] * t;
    };
  }
  /** Moorland: grass and sedge with patches of heather and bracken, peaty hollows and grey granite clitter. */
  function texMoor(sc) {
    var season = scene.season, G = rgb(tone(season === "winter" ? "#a39a70" : season === "spring" ? "#8e9a5a" : "#909060"));
    var Hh = rgb(tone(season === "summer" ? "#7d5a86" : season === "autumn" ? "#6e4c5a" : "#5e4a42")), Br = rgb(tone(season === "summer" || season === "spring" ? "#6f8a3e" : "#a4592c"));
    var Pt = rgb(tone("#4a4234")), Rk = rgb(tone("#a7a7a0"));
    return function (x, y, dep, v, out) {
      var s = (sc || 1) / u, n1 = fbm(x * 0.03 * s, y * 0.08 * s, 3), n2 = fbm(x * 0.09 * s + 5, y * 0.24 * s, 2), n3 = fbm(x * 0.5 * s, y * 1.1 * s, 2), C = G, f;
      if (n1 > 0.6) { f = clamp((n1 - 0.6) * 5, 0, 1); C = [G[0] + (Hh[0] - G[0]) * f, G[1] + (Hh[1] - G[1]) * f, G[2] + (Hh[2] - G[2]) * f]; }
      else if (n2 > 0.64) { f = clamp((n2 - 0.64) * 6, 0, 1); C = [G[0] + (Br[0] - G[0]) * f, G[1] + (Br[1] - G[1]) * f, G[2] + (Br[2] - G[2]) * f]; }
      else if (n1 < 0.36) { f = clamp((0.36 - n1) * 4, 0, 0.7); C = [G[0] + (Pt[0] - G[0]) * f, G[1] + (Pt[1] - G[1]) * f, G[2] + (Pt[2] - G[2]) * f]; }
      if (n3 > 0.82 && n1 > 0.45) C = Rk; // scattered boulders
      var t = 1 + (n3 - 0.5) * 0.14;
      out[0] = C[0] * t; out[1] = C[1] * t; out[2] = C[2] * t;
    };
  }
  /**
   * Mountainside (1.12: drawn from a made-up height map, so ribs and gullies catch the light and fall into shadow):
   * bare rock and scree on the ribs, grass and heather lower down, and snow lying in the gullies and on the ledges.
   */
  function texRock(snowDepth, green) {
    var Rk = rgb(tone("#989690")), Rd = rgb(tone("#56535a")), Gr = rgb(tone(green || "#7e8a58")), Gd = rgb(tone(mixH(green || "#7e8a58", "#4a4a34", 0.45))), Sn = rgb(scene.night ? "#8492a8" : "#fbfdff"), Sb = rgb(scene.night ? "#4e5a74" : "#9fb4d4");
    var s = 1 / u, side = spot.sunX > W / 2 ? 1 : -1;
    function rib(px, py) { return 1 - Math.abs(2 * fbm(px, py, 4) - 1); }
    return function (x, y, dep, v, out) {
      var py = dep * 0.017 * s, wv = (vnoise(x * 0.016 * s + 9, dep * 0.03 * s) - 0.5) * 1.1, px = x * 0.034 * s + wv, h0 = rib(px, py + 5), h1 = rib(px + 0.07 * side, py + 4.97);
      var sun = clamp((h0 - h1) * 3.4, -0.45, 0.4) * (scene.night ? 0.5 : scene.kind === "clear" ? 1 : 0.6), fine = vnoise(x * 0.5 * s, y * 0.42 * s), crag = fbm(x * 0.025 * s + 7, dep * 0.04 * s, 3);
      var f = clamp((h0 - 0.45) * 1.9, 0, 1), t = 1 + sun + (fine - 0.5) * 0.16, veg = smooth((v - 0.1 + (0.55 - crag) * 1.25) * 2.4 - f * 0.45), i, C;
      for (i = 0; i < 3; i++) { C = Rd[i] + (Rk[i] - Rd[i]) * f; out[i] = (C + (Gd[i] + (Gr[i] - Gd[i]) * clamp(0.5 + sun * 1.4 + (fine - 0.5) * 0.5, 0, 1) - C) * veg) * t; }
      if (snowDepth) {
        var c = smooth((snowDepth * (0.55 + crag * 0.85) - dep) / (snowDepth * 0.5) + 0.5) - smooth((h0 - 0.74) * 4.5 + (fine - 0.5) * 0.7) * 0.85;
        if (c > 0) { c = smooth(c * 1.7); var l = clamp(0.62 + sun * 1.7, 0, 1); for (i = 0; i < 3; i++) out[i] += (Sb[i] + (Sn[i] - Sb[i]) * l - out[i]) * c; }
      }
    };
  }
  /** Woodland seen from afar: a bumpy roof of tree crowns, mixed colours in autumn, bare and purple-grey in winter. */
  function texForest(mixd) {
    var cs = (scene.season === "autumn" ? ["#7a4a22", "#a8682a", "#c8902e", "#5e6a34", "#3e5a32"] : scene.season === "winter" ? ["#6a5e5a", "#5a5050", "#7a6e66", "#304a36", "#2c4232"] :
      scene.season === "spring" ? ["#4e7a34", "#6a9a3e", "#8ab84e", "#3a6232", "#5a8a42"] : ["#2f5a30", "#3e6c36", "#4f7e3c", "#28482c", "#3a6034"]).map(function (c) { return rgb(tone(c)); });
    if (!mixd) cs = cs.slice(3);
    return function (x, y, dep, v, out) {
      var s = 1 / u, crown = fbm(x * 0.35 * s, y * 0.5 * s, 3), pick = fbm(x * 0.06 * s + 3, y * 0.1 * s, 2), C = cs[Math.floor(clamp(pick * 1.6 - 0.3, 0, 0.999) * cs.length)];
      var t = 0.62 + crown * 0.75;
      out[0] = C[0] * t; out[1] = C[1] * t; out[2] = C[2] * t;
    };
  }
  /** A small cottage or farmhouse with a smoking chimney (1.12: tiles, stonework, glazing bars, a hedge, lit rooms). */
  function cottage(g, cx, cy, s, wallC) {
    var cw = 20 * s, ch = 10 * s, snow = scene.kind === "snow", night = scene.night, i, near = s * DPR > 1.5;
    var wall = night ? "#6f6a68" : snow ? "#ece6dc" : tone(wallC || "#f2ebdc"), roof = night ? "#3b2c2a" : tone("#8a5644"), white = night ? "#8a8c94" : tone("#ffffff");
    g.fillStyle = "rgba(14,30,20,.22)"; g.beginPath(); g.ellipse(cx + 2 * s, cy + 0.2 * s, cw * 0.66, 1.3 * s, 0, 0, 6.283); g.fill();
    var wg = g.createLinearGradient(0, cy - ch, 0, cy); wg.addColorStop(0, shadeH(wall, -0.14)); wg.addColorStop(0.25, wall); wg.addColorStop(1, shadeH(wall, -0.08));
    g.fillStyle = wg; g.fillRect(cx - cw / 2, cy - ch, cw, ch);
    var sv = seed; seed = 5; if (near) for (i = 0; i < 26; i++) { g.fillStyle = i % 2 ? "rgba(90,70,50,.09)" : "rgba(255,255,255,.1)"; g.fillRect(cx - cw / 2 + rnd() * (cw - 2 * s), cy - ch + rnd() * (ch - s), 1.7 * s, 0.7 * s); } // stones
    g.fillStyle = "rgba(0,0,0,.12)"; g.fillRect(cx + cw * 0.25, cy - ch, cw * 0.25, ch);
    function roofP() { g.beginPath(); g.moveTo(cx - cw / 2 - 2 * s, cy - ch); g.lineTo(cx - cw * 0.3, cy - ch - 7.5 * s); g.lineTo(cx + cw * 0.3, cy - ch - 7.5 * s); g.lineTo(cx + cw / 2 + 2 * s, cy - ch); g.closePath(); }
    var rg = g.createLinearGradient(0, cy - ch - 7.5 * s, 0, cy - ch); rg.addColorStop(0, shadeH(roof, 0.12)); rg.addColorStop(1, shadeH(roof, -0.12));
    g.fillStyle = rg; roofP(); g.fill(); g.save(); roofP(); g.clip();
    if (near) { g.fillStyle = "rgba(30,10,8,.16)"; for (i = 1; i < 8; i++) g.fillRect(cx - cw * 0.7, cy - ch - 7.5 * s + i * 0.95 * s, cw * 1.4, 0.28 * s); for (i = 0; i < 16; i++) { g.fillStyle = i % 2 ? "rgba(255,220,190,.1)" : "rgba(50,60,30,.14)"; g.fillRect(cx - cw * 0.6 + rnd() * cw * 1.1, cy - ch - rnd() * 7.5 * s, 2 * s, 0.9 * s); } }
    if (snow) { g.fillStyle = night ? "#8290a4" : "#ffffff"; g.fillRect(cx - cw * 0.7, cy - ch - 8 * s, cw * 1.4, 7 * s); }
    g.restore(); seed = sv;
    if (snow) { g.fillStyle = night ? "#8290a4" : "#ffffff"; g.fillRect(cx - cw * 0.3, cy - ch - 8 * s, cw * 0.6, 1.4 * s); }
    var br = night ? "#33241f" : tone("#7b4a3a"); g.fillStyle = shadeH(br, -0.15); g.fillRect(cx + cw * 0.18, cy - ch - 11 * s, 2.8 * s, 5.5 * s); g.fillStyle = shadeH(br, 0.15); g.fillRect(cx + cw * 0.18 - 0.3 * s, cy - ch - 11 * s, 3.4 * s, 0.7 * s); g.fillRect(cx + cw * 0.18 + 0.9 * s, cy - ch - 12.2 * s, 1 * s, 1.4 * s);
    spot.chimney = [cx + cw * 0.18 + 1.4 * s, cy - ch - 12 * s];
    var lit = night || scene.phase === "dusk" || scene.kind === "storm";
    [-0.36, -0.1, 0.32].forEach(function (f, k) {
      var x = cx + cw * f, y = cy - ch * 0.68; g.fillStyle = white; g.fillRect(x - 0.35 * s, y - 0.35 * s, 3.9 * s, 4.1 * s);
      g.fillStyle = lit && k < 2 ? "#ffd27a" : lit ? "#3a3a44" : tone("#5b6a78"); g.fillRect(x, y, 3.2 * s, 3.2 * s); if (!lit) { g.fillStyle = "rgba(255,255,255,.22)"; g.fillRect(x, y, 3.2 * s, 1.1 * s); }
      if (near) { g.fillStyle = white; g.fillRect(x + 1.45 * s, y, 0.35 * s, 3.2 * s); g.fillRect(x, y + 1.45 * s, 3.2 * s, 0.35 * s); }
      if (lit && k < 2) { var gl = g.createRadialGradient(x + 1.6 * s, y + 1.6 * s, 0, x + 1.6 * s, y + 1.6 * s, 7 * s); gl.addColorStop(0, "rgba(255,200,110,.4)"); gl.addColorStop(1, "rgba(255,190,100,0)"); g.fillStyle = gl; g.fillRect(x - 6 * s, y - 6 * s, 15 * s, 15 * s); }
    });
    g.fillStyle = white; g.fillRect(cx + cw * 0.12 - 0.3 * s, cy - ch * 0.65, 3.4 * s, ch * 0.65); g.fillStyle = night ? "#3a2a22" : tone("#3f6a56"); g.fillRect(cx + cw * 0.12, cy - ch * 0.62, 2.8 * s, ch * 0.62);
    g.fillStyle = tone(scene.season === "winter" ? "#4e5636" : "#4c7a3c"); [-0.56, -0.44, 0.42, 0.54].forEach(function (f, k) { g.beginPath(); g.ellipse(cx + cw * f, cy - 0.7 * s, 2 * s, (1.3 + k % 2 * 0.5) * s, 0, 0, 6.283); g.fill(); }); // garden bushes
  }
  /** A lighthouse on a rock, its lamp lit after dark (spot.lamp). */
  function lighthouse(g, lx, ly, s, rock) {
    var haze = pal.sky[2];
    if (rock !== false) {
      g.fillStyle = mix(pal.shore[1], haze, 0.4); g.beginPath(); g.ellipse(lx, ly, 22 * s, 4.5 * s, 0, Math.PI, 0); g.fill();
      g.fillStyle = mix(pal.shore[0], haze, 0.3); g.beginPath(); g.ellipse(lx - 4 * s, ly, 13 * s, 3 * s, 0, Math.PI, 0); g.fill();
    }
    var tw = 3.4 * s, th = 17 * s, top = ly - 3 * s - th, white = scene.night ? "#9aa6bd" : "#f6f3ec";
    var tg = g.createLinearGradient(lx - tw, 0, lx + tw, 0); tg.addColorStop(0, white); tg.addColorStop(1, shade(white, -0.18));
    g.fillStyle = tg; g.beginPath(); g.moveTo(lx - tw, ly - 3 * s); g.lineTo(lx - tw * 0.7, top); g.lineTo(lx + tw * 0.7, top); g.lineTo(lx + tw, ly - 3 * s); g.closePath(); g.fill();
    g.fillStyle = scene.night ? "#7a3a3a" : "#c8423a"; g.fillRect(lx - tw * 0.85, top + th * 0.35, tw * 1.7, th * 0.2); g.fillRect(lx - tw * 0.78, top + th * 0.05, tw * 1.56, th * 0.13);
    g.fillStyle = "#3a3f4a"; g.fillRect(lx - tw * 0.9, top - 4.5 * s, tw * 1.8, 4.5 * s);
    g.fillStyle = scene.night ? "#2a2f3a" : "#5b6070"; g.beginPath(); g.moveTo(lx - tw, top - 4.5 * s); g.lineTo(lx, top - 8 * s); g.lineTo(lx + tw, top - 4.5 * s); g.closePath(); g.fill();
    spot.lamp = [lx, top - 2.3 * s, s];
  }
  /** Dry stone walls running across a slope (moors and dales): broken grey lines following the land. */
  function walls(g, yAt, rows, x0, x1, s) {
    g.lineCap = "round";
    for (var r = 0; r < rows.length; r++) {
      var off = rows[r], prevOn = false;
      g.strokeStyle = tone(r % 2 ? "#9c9a90" : "#b0ada2"); g.lineWidth = (0.6 + off * 0.03) * s; g.beginPath();
      for (var x = x0; x <= x1; x += 3) {
        var on = fbm(x * 0.02 / u + r * 7, r * 3.1, 2) > 0.38, y = yAt(x) + off + Math.sin(x * 0.02 / u + r) * 1.5 * s;
        if (on && prevOn) g.lineTo(x, y); else if (on) g.moveTo(x, y);
        prevOn = on;
      }
      g.stroke();
    }
  }
  /** A granite tor: weathered blocks piled on a hilltop. */
  /**
   * 1.13: a granite tor like the ones on Dartmoor and Bodmin Moor: two to four stacks of rounded, pancake-like slabs
   * split by upright joints, lit on the sun's side, grey-green with lichen, on a grassy knoll with loose boulders
   * ("clitter") spilling down the slope below it. Its own seeded shapes, so each tor on the skyline is different.
   */
  function tor(g, x, y, s) {
    s *= 1.5;
    var z = Math.floor(Math.abs(x * 13.7 + y * 3.1)) % 9973 + 1;
    function r() { z = z * 16807 % 2147483647; return (z - 1) / 2147483646; }
    var sunR = spot.sunX == null ? 1 : spot.sunX >= x ? 1 : -1, night = scene.night;
    var base = rgb(tone("#9a9890")), lit = rgb(tone("#cfccc0")), dark = rgb(tone("#57544e")), moss = tone("#7d8a62");
    var mixc = function (c1, c2, f) { return "rgb(" + Math.round(c1[0] + (c2[0] - c1[0]) * f) + "," + Math.round(c1[1] + (c2[1] - c1[1]) * f) + "," + Math.round(c1[2] + (c2[2] - c1[2]) * f) + ")"; };
    // the grassy knoll the rocks sit on, and its shadow side
    g.fillStyle = moss; g.beginPath(); g.ellipse(x, y + 0.5 * s, 26 * s, 3.2 * s, 0, Math.PI, 0); g.fill();
    var cols = 2 + Math.floor(r() * 3), cx = x - (cols - 1) * 5.5 * s, stacks = [];
    for (var c = 0; c < cols; c++) {
      var w = (13 + r() * 8) * s, n = 1 + Math.floor(r() * 2) + (c === 1 || cols === 2 ? 1 : 0), off = 0, yy = y, sl = [];
      for (var k = 0; k < n; k++) {
        var h = (3 + r() * 2.6) * s, ww = w * (1 - k * 0.09) * (0.85 + r() * 0.25); off += (r() - 0.5) * 2.4 * s;
        sl.push([cx + off, yy, ww, h]); yy -= h * 0.92;
      }
      stacks.push(sl); cx += (9 + r() * 5) * s;
    }
    stacks.forEach(function (sl) {
      sl.forEach(function (b) {
        var bx = b[0], by = b[1], bw = b[2], bh = b[3], rad = bh * 0.45;
        var gr = g.createLinearGradient(bx - bw / 2 * sunR, 0, bx + bw / 2 * sunR, 0);
        gr.addColorStop(0, mixc(base, lit, night ? 0.2 : 0.8)); gr.addColorStop(0.5, mixc(base, lit, night ? 0.05 : 0.25)); gr.addColorStop(1, mixc(base, dark, 0.65));
        g.fillStyle = gr; g.beginPath();
        g.moveTo(bx - bw / 2 + rad, by - bh); g.lineTo(bx + bw / 2 - rad, by - bh); g.quadraticCurveTo(bx + bw / 2, by - bh, bx + bw / 2, by - bh + rad);
        g.lineTo(bx + bw / 2 - rad * 0.3, by); g.lineTo(bx - bw / 2 + rad * 0.3, by); g.lineTo(bx - bw / 2, by - bh + rad); g.quadraticCurveTo(bx - bw / 2, by - bh, bx - bw / 2 + rad, by - bh); g.closePath(); g.fill();
        g.fillStyle = "rgba(255,255,250," + (night ? 0.06 : 0.22) + ")"; g.fillRect(bx - bw / 2 + rad, by - bh, bw - rad * 2, Math.max(0.5, 0.5 * s)); // the weathered top catches the light
        g.fillStyle = "rgba(30,28,24,.42)"; g.fillRect(bx - bw / 2 + rad * 0.3, by - 0.6 * s, bw - rad * 0.6, 0.6 * s); // the deep joint under each slab
        if (r() < 0.6) { g.fillStyle = "rgba(30,28,24,.3)"; g.fillRect(bx + (r() - 0.5) * bw * 0.5, by - bh + rad * 0.4, 0.5 * s, bh - rad * 0.4); } // an upright crack
        for (var q = 0; q < 3; q++) { g.fillStyle = r() < 0.5 ? "rgba(214,206,140,.35)" : "rgba(160,170,120,.3)"; g.fillRect(bx + (r() - 0.5) * bw * 0.8, by - r() * bh, 0.9 * s, 0.6 * s); } // lichen
      });
    });
    // loose boulders tumbled down the slope
    for (var i = 0; i < 7; i++) {
      var dx = (r() - 0.5) * (r() + 0.5) * 44 * s, dy = (1.2 + r() * 4.5) * s, br = (0.5 + r() * 1.3) * s * (1 - dy / (9 * s));
      g.fillStyle = mixc(base, dark, 0.45); g.beginPath(); g.ellipse(x + dx, y + dy, br * 1.3, br * 0.8, 0, 0, 6.283); g.fill();
      g.fillStyle = mixc(base, lit, night ? 0.1 : 0.6); g.beginPath(); g.ellipse(x + dx + br * 0.25 * sunR, y + dy - br * 0.25, br * 0.7, br * 0.4, 0, 0, 6.283); g.fill();
    }
  }
  /** A church: a tower (or a spire) and a nave. */
  function church(g, x, y, s, spire) {
    var wall = tone(scene.night ? "#55524e" : "#c9bfa8"), roof = tone("#6e5e54"), sh = "rgba(0,0,0,.18)";
    g.fillStyle = wall; g.fillRect(x - 14 * s, y - 7 * s, 16 * s, 7 * s); g.fillStyle = roof; g.beginPath(); g.moveTo(x - 15 * s, y - 7 * s); g.lineTo(x - 13 * s, y - 11 * s); g.lineTo(x + 1 * s, y - 11 * s); g.lineTo(x + 3 * s, y - 7 * s); g.closePath(); g.fill();
    g.fillStyle = wall; g.fillRect(x + 2 * s, y - 20 * s, 7 * s, 20 * s); g.fillStyle = sh; g.fillRect(x + 6 * s, y - 20 * s, 3 * s, 20 * s);
    if (spire) { g.fillStyle = tone("#8a8478"); g.beginPath(); g.moveTo(x + 2 * s, y - 20 * s); g.lineTo(x + 5.5 * s, y - 40 * s); g.lineTo(x + 9 * s, y - 20 * s); g.closePath(); g.fill(); }
    else { g.fillStyle = wall; for (var i = 0; i < 4; i++) g.fillRect(x + 2 * s + i * 2 * s, y - 22 * s, 1.2 * s, 2 * s); }
  }
  /** A wind turbine's tower and hub (the blades turn: spot.turbines). */
  function turbine(g, x, y, s) {
    g.strokeStyle = tone(scene.night ? "#8a94a4" : "#f2f4f6"); g.lineWidth = 1.4 * s; g.lineCap = "round";
    g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 40 * s); g.stroke();
    (spot.turbines = spot.turbines || []).push({ x: x, y: y - 40 * s, r: 19 * s, a: rnd() * 6.28 });
  }
  /** A drainage windpump (the Broads): a tapering brick tower with a cap; its sails turn (spot.mills). */
  function windpump(g, x, y, s) {
    var gr = g.createLinearGradient(x - 5 * s, 0, x + 5 * s, 0); gr.addColorStop(0, tone("#8a4a32")); gr.addColorStop(1, tone("#4e2a20"));
    g.fillStyle = gr; g.beginPath(); g.moveTo(x - 6 * s, y); g.lineTo(x - 3.6 * s, y - 30 * s); g.lineTo(x + 3.6 * s, y - 30 * s); g.lineTo(x + 6 * s, y); g.closePath(); g.fill();
    g.fillStyle = tone(scene.night ? "#5a5a5a" : "#e6e2da"); g.beginPath(); g.ellipse(x, y - 30 * s, 4.6 * s, 3.4 * s, 0, Math.PI, 0); g.fill();
    if (scene.night || scene.phase === "dusk") { var wg = g.createRadialGradient(x, y - 14 * s, 0, x, y - 14 * s, 7 * s); wg.addColorStop(0, "rgba(255,206,130,.45)"); wg.addColorStop(1, "rgba(255,206,130,0)"); g.fillStyle = wg; g.fillRect(x - 7 * s, y - 21 * s, 14 * s, 14 * s); g.fillStyle = "#ffd890"; g.fillRect(x - 1.1 * s, y - 16 * s, 2.2 * s, 3 * s); g.fillStyle = "#ffe4a8"; g.fillRect(x - 1.4 * s, y - 4.6 * s, 2.8 * s, 4.6 * s); } // 1.15: the keeper's lamp in the window and the door ajar
    (spot.mills = spot.mills || []).push({ x: x + 0.5 * s, y: y - 30 * s, r: 16 * s, a: rnd() * 6.28 });
  }

  // ---------- 1.12: finer countryside ----------
  function lum(c) { return (c[0] + c[1] + c[2]) / 3; }
  /**
   * Trees far away: a crown built from many small dabs of leaf, light on the sun's side and dark beneath; bare
   * branches in winter; ragged tiers for conifers; snow on top when it is snowing.
   */
  function farTree(g, x, y, s, col, conifer) {
    var sv = seed, c = rgb(col), sunR = spot.sunX > x ? 1 : -1, night = scene.night, snow = scene.kind === "snow", i, px = s * DPR, green = c[1] > c[0] + 4; if (!night && !conifer) c = c.map(function (v) { return Math.min(235, v * 1.2 + 9); });
    seed = (Math.abs(Math.floor(x * 977 + y * 131)) % 99991) + 7; rnd(); rnd();
    function lit(f, a) { var k = f; return "rgba(" + c.map(function (v, n) { return Math.round(clamp(k > 1 ? v + (255 - v) * (k - 1) * (n === 2 ? 0.35 : 0.75) : v * k, 0, 255)); }).join(",") + "," + a + ")"; }
    var white = night ? "rgba(150,164,184,.85)" : "rgba(250,252,255,.92)";
    if (wins.length) cover(x - 3.4 * s, y - 10.5 * s, x + 3.4 * s, y - 3 * s);
    g.fillStyle = "rgba(14,28,22," + (night ? 0.2 : 0.22) + ")"; g.beginPath(); g.ellipse(x - sunR * 1.4 * s, y + 0.1 * s, 4.6 * s, 0.9 * s, 0, 0, 6.283); g.fill();
    if (conifer) {
      var ht = (14 + rnd() * 5) * s, bw = (3.2 + rnd() * 1.1) * s, tiers = px > 1.6 ? 8 : 5;
      g.fillStyle = "rgba(60,42,32,.9)"; g.fillRect(x - 0.4 * s, y - 2 * s, 0.8 * s, 2 * s);
      for (i = 0; i < tiers; i++) {
        var f0 = i / tiers, ty = y - 1.2 * s - ht * f0 * 0.93, wd = bw * (1 - f0 * 0.92), th = ht / tiers * 1.9, j1 = (rnd() - 0.5) * 0.8 * s;
        g.fillStyle = lit(0.62 + f0 * 0.2, 1); g.beginPath(); g.moveTo(x, ty - th); g.lineTo(x - wd, ty + j1 * 0.5); g.quadraticCurveTo(x, ty - th * 0.16, x + wd, ty - j1 * 0.5); g.closePath(); g.fill();
        g.fillStyle = lit(night ? 0.9 : 1.08, 0.8); g.beginPath(); g.moveTo(x, ty - th); g.lineTo(x + sunR * wd * 0.95, ty); g.lineTo(x + sunR * wd * 0.25, ty - th * 0.22); g.closePath(); g.fill();
        if (snow) { g.strokeStyle = white; g.lineWidth = 0.7 * s; g.beginPath(); g.moveTo(x - wd * 0.85, ty - 0.3 * s); g.quadraticCurveTo(x, ty - th * 0.3, x + wd * 0.85, ty - 0.3 * s); g.stroke(); }
      }
      seed = sv; return;
    }
    var asp = 0.86 + rnd() * 0.36, rx = 4.7 * s * asp, ry = 4.5 * s * (1.1 - (asp - 1) * 0.4), cy = y - (px < 1.5 ? 0.9 : 1.7) * s - ry;
    if (scene.season === "winter") { // bare: a trunk that divides into finer and finer branches
      g.lineCap = "round"; g.fillStyle = lit(1, 0.16); g.beginPath(); g.ellipse(x, cy, rx * 0.9, ry * 0.9, 0, 0, 6.283); g.fill();
      var deep = px > 2.2 ? 6 : px > 1.2 ? 5 : 4, lv = []; for (i = 0; i <= deep; i++) lv.push([]);
      (function grow(bx, by, a, len, d) { var ex = bx + Math.cos(a) * len, ey = by + Math.sin(a) * len; lv[d].push([bx, by, ex, ey]); if (d >= deep) return; for (var k = 0; k < (d === 0 ? 3 : 2); k++) grow(ex, ey, a + (k - (d === 0 ? 1 : 0.5)) * (0.75 + rnd() * 0.4) + (-1.571 - a) * 0.12 + (rnd() - 0.5) * 0.3, len * (0.66 + rnd() * 0.16), d + 1); })(x, y, -1.571, 3.6 * s, 0);
      lv.forEach(function (l, d) { g.strokeStyle = lit(d < 2 ? 0.7 : 0.82, d > 3 ? 0.7 : 0.95); g.lineWidth = Math.max(0.42, (1.15 - d * 0.24) * s); g.beginPath(); l.forEach(function (b) { g.moveTo(b[0], b[1]); g.lineTo(b[2], b[3]); }); g.stroke(); if (snow && d > 0 && d < 4) { g.strokeStyle = white; g.lineWidth = Math.max(0.35, 0.35 * s); g.beginPath(); l.forEach(function (b) { g.moveTo(b[0], b[1] - 0.4 * s); g.lineTo(b[2], b[3] - 0.4 * s); }); g.stroke(); } });
      seed = sv; return;
    }
    g.fillStyle = night ? "rgba(26,24,30,.9)" : "rgba(74,54,40,.95)"; g.beginPath(); g.moveTo(x - 0.75 * s, y); g.lineTo(x - 0.4 * s, cy); g.lineTo(x + 0.4 * s, cy); g.lineTo(x + 0.75 * s, y); g.closePath(); g.fill();
    // 1.15: the crown is built from several rounded clumps of leaves, each lit on its sunny top and shaded underneath,
    // with dark gaps and a few branches between them and single leaves catching the light, so it has depth like a real tree
    var nl = px < 1.4 ? 3 : 4 + Math.floor(rnd() * 3), lobes = [], j;
    for (j = 0; j < nl; j++) { var la = j / nl * 6.283 + rnd() * 0.8, lr = j === 0 ? 0 : 0.42 + rnd() * 0.18; lobes.push({ x: x + Math.cos(la) * rx * lr, y: cy + Math.sin(la) * ry * lr * 0.85 - (j === 0 ? ry * 0.12 : 0), r: rx * (j === 0 ? 0.62 : 0.46 + rnd() * 0.12) }); }
    lobes.sort(function (p1, p2) { return p1.y - p2.y; }); // the clumps at the back (higher) first
    g.fillStyle = lit(0.5, 1); g.beginPath(); // the dark heart of the crown
    lobes.forEach(function (L) { g.moveTo(L.x + L.r, L.y); g.ellipse(L.x, L.y, L.r, L.r * 0.9, 0, 0, 6.283); }); g.fill();
    if (px > 1.6) { g.strokeStyle = night ? "rgba(26,24,30,.8)" : "rgba(64,46,34,.85)"; g.lineWidth = Math.max(0.4, 0.32 * s); g.lineCap = "round"; g.beginPath(); lobes.forEach(function (L) { g.moveTo(x, cy + ry * 0.55); g.quadraticCurveTo((x + L.x) / 2, (cy + L.y) / 2 + ry * 0.2, L.x, L.y + L.r * 0.3); }); g.stroke(); } // branches showing in the gaps
    var per = Math.round(clamp(9 * px, 10, 70));
    lobes.forEach(function (L) {
      g.fillStyle = lit(0.62, 1); g.beginPath(); g.ellipse(L.x, L.y + L.r * 0.08, L.r * 0.92, L.r * 0.8, 0, 0, 6.283); g.fill(); // this clump's own shadowed body
      for (i = 0; i < per; i++) {
        var a2 = rnd() * 6.283, rd = Math.sqrt(rnd()) * 0.96, dx = Math.cos(a2) * rd, dy = Math.sin(a2) * rd, l = 0.5 - dy * 0.5 + dx * sunR * 0.3 + (rnd() - 0.5) * 0.36, r = L.r * (0.16 + rnd() * 0.12) * (px < 1.6 ? 1.4 : 1);
        g.fillStyle = lit(l < 0.2 ? 0.66 : l < 0.45 ? 0.84 : l < 0.72 ? 1.02 : night ? 1.05 : 1.2, 0.96); g.beginPath(); g.ellipse(L.x + dx * L.r, L.y + dy * L.r * 0.85, r, r * 0.72, a2, 0, 6.283); g.fill();
        if (snow && dy < -0.3 && rnd() < 0.5) { g.fillStyle = white; g.beginPath(); g.ellipse(L.x + dx * L.r, L.y + dy * L.r * 0.85 - r * 0.5, r * 1.3, r * 0.6, 0, 0, 6.283); g.fill(); }
      }
      if (px > 2 && !night) { g.fillStyle = lit(1.32, 0.9); for (i = 0; i < per * 0.6; i++) { var a3 = -Math.PI / 2 + (rnd() - 0.5) * 2.2 + sunR * 0.5, rd3 = 0.55 + rnd() * 0.4; g.fillRect(L.x + Math.cos(a3) * L.r * rd3, L.y + Math.sin(a3) * L.r * 0.85 * rd3, Math.max(0.5, 0.28 * s), Math.max(0.4, 0.22 * s)); } } // single leaves catching the sun
    });
    seed = sv;
  }
  /** A broadleaved tree in winter, near enough to see every twig: grown branch by branch, then swayed as one. */
  function bareTree(t) {
    var s = t.s * u, ty = t.type, low = ty === "bush", w = (low ? 70 : 180) * s, h = (low ? 40 : 150) * s, c = layer(w * DPR, h * DPR), g = c.getContext("2d"), snow = scene.kind === "snow", lv = [], i, ends = [];
    var cf = { oak: [27, 7.8, 0.5, 0.1, 0.77], beech: [29, 7.2, 0.42, 0.17, 0.77], birch: [27, 4.4, 0.34, 0.13, 0.77], poplar: [21, 4.6, 0.2, 0.34, 0.81], willow: [17, 8.6, 0.56, 0, 0.78], hawthorn: [12, 5.6, 0.56, 0.06, 0.76], bush: [7, 1.5, 0.5, 0.1, 0.76] }[ty];
    var sunR = spot.sunX > t.x ? 1 : -1, bark = tone(ty === "birch" ? "#ddd7cc" : ty === "hawthorn" ? "#64544a" : "#6c5644"), twig = tone(ty === "birch" ? "#7a5650" : ty === "willow" ? "#a8863e" : ty === "beech" ? "#7a5c4c" : "#665044");
    g.setTransform(DPR, 0, 0, DPR, w / 2 * DPR, h * DPR); g.scale(s, s); g.lineCap = "round";
    for (i = 0; i < 11; i++) lv.push([]);
    function grow(x, y, a, len, wd, d) {
      var a2 = a + (rnd() - 0.5) * 0.42, mx = x + Math.cos(a) * len * 0.5, my = y + Math.sin(a) * len * 0.5, ex = mx + Math.cos(a2) * len * 0.5, ey = my + Math.sin(a2) * len * 0.5, n = d === 0 ? 3 : rnd() < 0.28 ? 3 : 2, k;
      lv[d].push([x, y, mx, my, ex, ey, wd]);
      if (d >= 9 || len < 2.2 || ey > -2) { ends.push([ex, ey]); return; }
      for (k = 0; k < n; k++) {
        var na = a2 + (k / (n - 1) - 0.5) * 2 * cf[2] * (0.75 + rnd() * 0.7) + (rnd() - 0.5) * 0.24;
        na += (-1.571 - na) * cf[3]; if (ty === "hawthorn") na += 0.1;
        if (ty === "willow" && d > 2 || ty === "birch" && d > 4) na += (Math.cos(na) < 0 ? -1 : 1) * (ty === "willow" ? 0.3 : 0.17);
        grow(ex, ey, na, len * cf[4] * (0.8 + rnd() * 0.36), wd * (n === 3 ? 0.58 : 0.68), d + 1);
      }
    }
    if (low) for (i = 0; i < 8; i++) grow((rnd() - 0.5) * 12, 0, -1.571 + (i - 3.5) * 0.24, cf[0], cf[1], 1); else grow(0, 0, -1.571 + (ty === "hawthorn" ? 0.3 : (rnd() - 0.5) * 0.08), cf[0], cf[1], 0);
    for (i = 10; i >= 0; i--) {
      if (!lv[i].length) continue;
      var col = i < 3 ? bark : i < 5 ? mixH(bark, twig, 0.55) : twig;
      lv[i].forEach(function (b) { g.strokeStyle = i < 3 ? shadeH(col, -0.18) : col; g.globalAlpha = i > 6 ? 0.78 : 1; g.lineWidth = Math.max(0.34 / s, b[6]); g.beginPath(); g.moveTo(b[0], b[1]); g.quadraticCurveTo(b[2], b[3], b[4], b[5]); g.stroke(); });
      g.globalAlpha = 1;
      if (i < 5) lv[i].forEach(function (b) { g.strokeStyle = shadeH(col, scene.night ? 0.06 : 0.24); g.lineWidth = b[6] * 0.34; var o = sunR * b[6] * 0.24; g.beginPath(); g.moveTo(b[0] + o, b[1]); g.quadraticCurveTo(b[2] + o, b[3] - 0.2, b[4] + o, b[5] - 0.1); g.stroke(); }); // the light down one side
      if (snow && i < 7) lv[i].forEach(function (b) { if (Math.abs(b[4] - b[0]) < Math.abs(b[5] - b[1]) * 0.5) return; g.strokeStyle = scene.night ? "#97a4b8" : "#fbfdff"; g.lineWidth = Math.max(0.5, b[6] * 0.6); g.beginPath(); g.moveTo(b[0], b[1] - b[6] * 0.45); g.quadraticCurveTo(b[2], b[3] - b[6] * 0.45, b[4], b[5] - b[6] * 0.45); g.stroke(); });
    }
    if (ty === "birch") { g.fillStyle = tone("#2c2622"); for (i = 0; i < 12; i++) g.fillRect(-2 + rnd() * 2.4, -rnd() * 44, 1 + rnd() * 1.6, 0.7); }
    if (ty === "hawthorn" || low) ends.forEach(function (e) { if (rnd() < 0.2) { g.fillStyle = tone("#b0302a"); g.beginPath(); g.arc(e[0], e[1], 0.75, 0, 6.283); g.fill(); } }); // haws
    if (low || ty === "oak") { g.fillStyle = tone("#4c5a34"); g.globalAlpha = 0.5; for (i = 0; i < (low ? 0 : 26); i++) { g.beginPath(); g.ellipse((rnd() - 0.6) * 6, -rnd() * 24, 1 + rnd(), 0.7, 0, 0, 6.283); g.fill(); } g.globalAlpha = 1; } // moss at the foot of the trunk
    return { c: c, w: w, h: h };
  }
  /** Grazing animals in a far field. */
  function sheep(g, x, y, s, cow) {
    var body = tone(cow ? (rnd() < 0.5 ? "#8a5a3c" : "#2e2a2a") : "#f0eadc"), leg = tone(cow ? "#3a2c24" : "#3a3634"), f = rnd() < 0.5 ? -1 : 1, k = cow ? 1.5 : 1;
    g.fillStyle = "rgba(20,34,24,.25)"; g.beginPath(); g.ellipse(x, y + 0.1 * s, 2.2 * s * k, 0.5 * s, 0, 0, 6.283); g.fill();
    g.fillStyle = leg; g.fillRect(x - 1.1 * s * k, y - 1 * s * k, 0.4 * s, 1 * s * k); g.fillRect(x + 0.8 * s * k, y - 1 * s * k, 0.4 * s, 1 * s * k);
    g.fillStyle = body; g.beginPath(); g.ellipse(x, y - 1.6 * s * k, 1.7 * s * k, 1.05 * s * k, 0, 0, 6.283); g.fill(); g.fillStyle = "rgba(255,255,255," + (scene.night ? 0.06 : 0.35) + ")"; g.beginPath(); g.ellipse(x - 0.2 * s, y - 2.1 * s * k, 1.2 * s * k, 0.45 * s * k, 0, 0, 6.283); g.fill();
    g.fillStyle = cow ? body : leg; g.beginPath(); g.ellipse(x + f * 1.8 * s * k, y - (rnd() < 0.6 ? 0.8 : 2) * s * k, 0.65 * s * k, 0.45 * s * k, 0.4 * f, 0, 6.283); g.fill();
  }
  function flock(g, yAt, x0, x1, lo, hi, n, s, cow, sd) { var sv = seed; seed = sd || 611; for (var i = 0; i < n; i++) { var c = rnd() < 0.6 ? 0.35 : 0.72, x = x0 + (x1 - x0) * clamp(c + (rnd() - 0.5) * 0.4, 0, 1), d = lo + rnd() * (hi - lo); sheep(g, x, yAt(x) + d, s * (0.75 + 0.5 * (d - lo) / Math.max(1, hi - lo)), cow); } seed = sv; }
  /** Round straw bales in a cut field. */
  function bales(g, yAt, n, lo, hi, s) { if (scene.season !== "summer" && scene.season !== "autumn") return; var sv = seed; seed = 733; for (var i = 0; i < n; i++) { var x = W * (0.12 + rnd() * 0.62), d = lo + rnd() * (hi - lo), q = s * (0.7 + 0.6 * (d - lo) / (hi - lo)), y = yAt(x) + d, c = tone("#d8b868"); g.fillStyle = "rgba(40,34,16,.3)"; g.beginPath(); g.ellipse(x, y, 3.4 * q, 0.7 * q, 0, 0, 6.283); g.fill(); g.fillStyle = shadeH(c, -0.1); g.fillRect(x - 0.6 * q, y - 3.2 * q, 3.4 * q, 3.2 * q); g.fillStyle = shadeH(c, 0.12); g.beginPath(); g.ellipse(x - 0.6 * q, y - 1.6 * q, 1.35 * q, 1.65 * q, 0, 0, 6.283); g.fill(); g.strokeStyle = shadeH(c, -0.3); g.lineWidth = 0.25 * q; g.beginPath(); g.ellipse(x - 0.6 * q, y - 1.6 * q, 0.7 * q, 0.9 * q, 0, 0, 6.283); g.stroke(); } seed = sv; }
  /** A line of pylons marching away over flat land, with their sagging wires. */
  function pylons(g, x0, y0, x1, y1, s0, s1, n) {
    var pts = [], i, k; for (i = 0; i < n; i++) { var f = 1 - Math.pow(1 - i / (n - 1), 1.7); pts.push([x0 + (x1 - x0) * f, y0 + (y1 - y0) * f, s0 + (s1 - s0) * f]); }
    g.lineCap = "round";
    pts.forEach(function (p, j) {
      var x = p[0], y = p[1], s = p[2]; g.strokeStyle = airy("#6d7680", 0.1 + 0.4 * j / n); g.lineWidth = Math.max(0.4, 0.45 * s); g.beginPath();
      g.moveTo(x - 3.4 * s, y); g.lineTo(x - 0.8 * s, y - 24 * s); g.lineTo(x, y - 34 * s); g.lineTo(x + 0.8 * s, y - 24 * s); g.lineTo(x + 3.4 * s, y);
      for (k = 0; k < 5; k++) { var a = 3.4 - k * 0.52, b = 3.4 - (k + 1) * 0.52; g.moveTo(x - a * s, y - k * 4.8 * s); g.lineTo(x + b * s, y - (k + 1) * 4.8 * s); g.moveTo(x + a * s, y - k * 4.8 * s); g.lineTo(x - b * s, y - (k + 1) * 4.8 * s); }
      [[19, 5], [24, 6.4], [29, 4.4]].forEach(function (q) { g.moveTo(x - q[1] * s, y - q[0] * s); g.lineTo(x + q[1] * s, y - q[0] * s); g.moveTo(x - q[1] * s, y - q[0] * s); g.lineTo(x, y - (q[0] + 2) * s); g.lineTo(x + q[1] * s, y - q[0] * s); }); g.stroke();
      if (j) { var o = pts[j - 1]; g.lineWidth = 0.35; g.globalAlpha = 0.6; g.beginPath(); [[19, 5], [24, 6.4], [29, 4.4]].forEach(function (q) { [-1, 1].forEach(function (e) { var ax = o[0] + e * q[1] * o[2], ay = o[1] - q[0] * o[2] + 1, bx = x + e * q[1] * s, by = y - q[0] * s + 1; g.moveTo(ax, ay); g.quadraticCurveTo((ax + bx) / 2, Math.max(ay, by) + 3 * s, bx, by); }); }); g.stroke(); g.globalAlpha = 1; }
    });
  }
  /** Farm buildings: a long barn with a tin roof and a silo or two. */
  function barn(g, x, y, s) { var r = tone("#7c3c30"), t = tone(scene.kind === "snow" ? "#ffffff" : "#8c949a"), i; g.fillStyle = tone("#b4bcc0"); [-13, -8.6].forEach(function (q, k) { g.fillRect(x + q * s, y - (12 - k * 2) * s, 3.8 * s, (12 - k * 2) * s); g.beginPath(); g.ellipse(x + (q + 1.9) * s, y - (12 - k * 2) * s, 1.9 * s, 1.6 * s, 0, Math.PI, 0); g.fill(); g.fillStyle = tone("#949ca2"); }); g.fillStyle = r; g.fillRect(x - 4 * s, y - 6 * s, 22 * s, 6 * s); g.fillStyle = shadeH(r, -0.2); for (i = 0; i < 11; i++) g.fillRect(x + (i * 2 - 4) * s, y - 6 * s, 0.35 * s, 6 * s); g.fillStyle = t; g.beginPath(); g.moveTo(x - 5 * s, y - 6 * s); g.lineTo(x - 2.4 * s, y - 10.4 * s); g.lineTo(x + 16.4 * s, y - 10.4 * s); g.lineTo(x + 19 * s, y - 6 * s); g.closePath(); g.fill(); g.fillStyle = shadeH(t, -0.12); for (i = 0; i < 9; i++) g.fillRect(x + (i * 2.2 - 2.6) * s, y - 10.4 * s, 0.3 * s, 4.4 * s); g.fillStyle = tone("#2e2422"); g.fillRect(x + 4 * s, y - 4.6 * s, 4.6 * s, 4.6 * s); }
  /** Clumps of reeds at the water's edge. */
  function reedClumps(g, yAt, n, hgt, sd) { var sv = seed, i, j, s = scene.season, cs = [tone(s === "summer" || s === "spring" ? "#7f9a4e" : "#c0a066"), tone(s === "summer" || s === "spring" ? "#a4b868" : "#dcc48c"), tone(s === "summer" ? "#5f7a3c" : "#8e7648")]; seed = sd; g.lineCap = "round"; for (i = 0; i < n; i++) { var cx = rnd() * W, wd = (5 + rnd() * 16) * u; for (j = 0; j < 22; j++) { var x = cx + (rnd() - 0.5) * wd, y = yAt(x) + rnd() * 2 * u, h = hgt * (0.5 + rnd() * 0.6), l = (rnd() - 0.4) * 0.3 * h; g.strokeStyle = cs[Math.floor(rnd() * 3)]; g.lineWidth = 0.7 * u; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l * 0.2, y - h * 0.6, x + l, y - h); g.stroke(); if (rnd() < 0.35) { g.fillStyle = tone("#7a5638"); g.beginPath(); g.ellipse(x + l, y - h, 0.7 * u, 2 * u, 0.2, 0, 6.283); g.fill(); } } } seed = sv; }
  function swan(g, x, y, s, f) { g.fillStyle = tone("#ffffff"); g.beginPath(); g.ellipse(x, y - 0.8 * s, 2.6 * s, 1.1 * s, 0, 0, 6.283); g.fill(); g.strokeStyle = tone("#ffffff"); g.lineWidth = 0.7 * s; g.lineCap = "round"; g.beginPath(); g.moveTo(x + f * 2 * s, y - 1 * s); g.bezierCurveTo(x + f * 3.4 * s, y - 2 * s, x + f * 1.8 * s, y - 3.4 * s, x + f * 2.7 * s, y - 4 * s); g.stroke(); g.fillStyle = tone("#e08030"); g.fillRect(x + f * 3 * s - 0.3 * s, y - 4 * s, 0.8 * s, 0.4 * s); g.fillStyle = "rgba(255,255,255,.25)"; g.fillRect(x - 2.2 * s, y + 0.3 * s, 4.4 * s, 0.5 * s); }

  // ---------- 1.12: boats and gulls ----------
  function sailBoat(g, x, y, s, dir, ts, night) {
    var heel = (0.05 + windF() * 0.16) * dir + (still ? 0 : Math.sin(ts * 1.3 + x * 0.01) * 0.03), bob = still ? 0 : Math.sin(ts * 1.1) * 0.5 * s;
    g.fillStyle = "rgba(255,255,255," + (night ? 0.08 : 0.22) + ")"; g.beginPath(); g.ellipse(x, y + 1.6 * s, 7 * s, 2.2 * s, 0, 0, 6.283); g.fill();
    g.save(); g.translate(x, y + bob); g.rotate(heel);
    g.fillStyle = tone("#fbfaf4"); g.beginPath(); g.moveTo(0, -20 * s); g.quadraticCurveTo(-dir * 8.6 * s, -9 * s, -dir * 8 * s, -2.8 * s); g.lineTo(0, -2.8 * s); g.closePath(); g.fill();
    g.fillStyle = tone("#e4e8ea"); g.beginPath(); g.moveTo(dir * 0.8 * s, -17 * s); g.quadraticCurveTo(dir * 4 * s, -8 * s, dir * 6.6 * s, -2.6 * s); g.lineTo(dir * 0.8 * s, -3 * s); g.closePath(); g.fill();
    g.fillStyle = tone("#5a4636"); g.fillRect(-0.25 * s, -20.6 * s, 0.6 * s, 19 * s); g.fillStyle = tone("#27517a"); g.beginPath(); g.moveTo(-dir * 7.6 * s, -2 * s); g.lineTo(dir * 8.4 * s, -2 * s); g.quadraticCurveTo(dir * 6 * s, 0.8 * s, dir * 3 * s, 1 * s); g.lineTo(-dir * 6.4 * s, 1 * s); g.closePath(); g.fill(); g.fillStyle = tone("#f4f4f0"); g.fillRect(-7.4 * s, -2.2 * s, 15 * s, 0.6 * s);
    g.restore();
    if (night) { g.fillStyle = "#fff2c8"; g.fillRect(x - 0.5 * s, y - 20.8 * s, 1.1 * s, 1.1 * s); }
  }
  /** Out at sea: a ship along the horizon and a sailing boat nearer in, keeping to the open water. */
  function boats(g, ts, x0) {
    if (scene.fog) return;
    var span = W * 1.12 - x0, tm = still ? 60 : ts + 60, p = (tm * 1.6 * u) % span, x = x0 + p, a = clamp(Math.min(p, span - p) / (12 * u), 0, 1), s = 0.7 * u, night = scene.night, i;
    g.globalAlpha = a * (scene.rain > 1 ? 0.4 : 0.8); // the ship
    g.fillStyle = airyLite("#4a5a70"); g.beginPath(); g.moveTo(x - 13 * s, hz - 1.4 * s); g.lineTo(x + 14 * s, hz - 1.6 * s); g.lineTo(x + 12 * s, hz + 1.2 * s); g.lineTo(x - 12 * s, hz + 1.2 * s); g.closePath(); g.fill();
    g.fillStyle = airyLite("#a85a48"); g.fillRect(x - 12.4 * s, hz + 0.4 * s, 24.6 * s, 0.8 * s); g.fillStyle = airyLite("#eef0f0"); g.fillRect(x - 11.4 * s, hz - 6.4 * s, 4.6 * s, 5 * s); g.fillStyle = airyLite("#c87a4a"); for (i = 0; i < 4; i++) { g.fillStyle = airyLite(["#b86048", "#4a7a98", "#c89a4a", "#6a8a6a"][i]); g.fillRect(x + (i * 4.2 - 5.6) * s, hz - 3.8 * s, 3.8 * s, 2.4 * s); }
    if (night) { g.globalAlpha = a; g.fillStyle = "#ffeec0"; g.fillRect(x - 9.4 * s, hz - 7.4 * s, 1.1 * s, 1.1 * s); g.fillRect(x + 12 * s, hz - 3.6 * s, 1 * s, 1 * s); g.fillStyle = "rgba(255,226,160,.6)"; for (i = 0; i < 4; i++) g.fillRect(x + (i * 1.1 - 11) * s, hz - 5 * s, 0.7 * s, 0.7 * s); }
    g.globalAlpha = 1;
    if ((scene.wind || 0) > 48 || scene.kind === "storm") return; // nobody sails in a gale
    var p2 = span - (tm * 3.1 * u + span * 0.45) % span, x2 = x0 + p2; g.globalAlpha = clamp(Math.min(p2, span - p2) / (10 * u), 0, 1);
    sailBoat(g, x2, hz + (crest - hz) * 0.17, 0.62 * u, -1, ts, night); g.globalAlpha = 1;
  }
  function airyLite(hex) { return mixH(tone(hex), pal.sky[2], scene.fog ? 0.7 : 0.32); }
  /** Gulls wheeling over the shore, hanging on the wind. */
  function gulls(g, ts, cx, cy) {
    if (scene.night || scene.fog || scene.kind === "storm") return;
    g.strokeStyle = lowSun() ? "rgba(90,60,64,.75)" : "rgba(252,253,255,.95)"; g.lineCap = "round";
    for (var i = 0; i < 5; i++) {
      var a = (still ? 0 : ts * (0.13 + i * 0.017)) + i * 1.9, x = cx + Math.cos(a) * (34 + i * 13) * u, y = cy + Math.sin(a * 1.7 + i) * (9 + i * 3) * u, s = (2.6 + (i % 3) * 0.7) * u, fl = Math.sin(ts * 5 + i * 2) * (Math.sin(ts * 0.6 + i) > 0.2 ? 1 : 0.15) * s * 0.5;
      g.lineWidth = 0.95 * u; g.beginPath(); g.moveTo(x - s * 1.5, y - fl); g.quadraticCurveTo(x - s * 0.6, y - s * 0.55 - fl * 0.4, x, y); g.quadraticCurveTo(x + s * 0.6, y - s * 0.55 - fl * 0.4, x + s * 1.5, y - fl); g.stroke();
    }
  }
  function animLake(g, ts) { if (scene.fog || scene.night || (scene.wind || 0) > 42 || scene.kind === "storm") return; var x0 = W * (wide ? 0.42 : 0.6), span = W * 1.08 - x0, p = (still ? span * 0.4 : (ts * 2.2 * u + span * 0.3) % span); g.globalAlpha = clamp(Math.min(p, span - p) / (12 * u), 0, 1); sailBoat(g, x0 + p, hz + (crest - hz) * 0.3, 0.62 * u, 1, ts, false); g.globalAlpha = 1; }
  function animFall(g, ts) { // the water in a mountain stream catching the light as it drops
    var f = spot.fall; if (!f) return;
    for (var i = 0; i < 9; i++) { var p = still ? i / 9 : (ts * 0.35 + i / 9) % 1, k = Math.min(f.length - 2, Math.floor(p * (f.length - 1))), q = p * (f.length - 1) - k, a = f[k], b = f[k + 1]; g.fillStyle = "rgba(255,255,255," + (scene.night ? 0.25 : 0.75) + ")"; g.fillRect(a[0] + (b[0] - a[0]) * q - 0.5 * u, a[1] + (b[1] - a[1]) * q, 1 * u, 1.8 * u); }
  }

  // ---------- the near ground ----------
  /**
   * Softens the lower part of a near-ground layer like a photo focused on the animal, then fades it into the page
   * colour (as the lakeside hill always did).
   */
  function softFade(hill) {
    var h = hill.g, q = 3, soft = layer(W * DPR / q, H * DPR / q), sgc = soft.getContext("2d");
    sgc.filter = "blur(" + (2.2 * u) + "px)"; sgc.drawImage(hill.c, 0, 0, soft.width, soft.height); sgc.filter = "none";
    sgc.globalCompositeOperation = "destination-in";
    var mg = sgc.createLinearGradient(0, (crest + H * 0.05) * DPR / q, 0, (crest + H * 0.16) * DPR / q);
    mg.addColorStop(0, "rgba(0,0,0,0)"); mg.addColorStop(1, "rgba(0,0,0,1)");
    sgc.fillStyle = mg; sgc.fillRect(0, 0, soft.width, soft.height);
    h.setTransform(1, 0, 0, 1, 0, 0); h.imageSmoothingQuality = "high"; h.drawImage(soft, 0, 0, hill.c.width, hill.c.height); h.setTransform(DPR, 0, 0, DPR, 0, 0);
    var fadeTop = crest + H * 0.1, fadeEnd = Math.max(fadeTop + 60, crest + H * 0.5), fd = h.createLinearGradient(0, fadeTop, 0, fadeEnd);
    [0, 0.2, 0.4, 0.6, 0.8, 1].forEach(function (t) { fd.addColorStop(t, rgba(pal.deep[0], (t * t * (3 - 2 * t)).toFixed(3))); });
    h.fillStyle = fd; h.fillRect(0, fadeTop, W, fadeEnd - fadeTop);
    var fd2 = h.createLinearGradient(0, fadeEnd, 0, H);
    fd2.addColorStop(0, pal.deep[0]); fd2.addColorStop(1, pal.deep[1]);
    h.fillStyle = fd2; h.fillRect(0, fadeEnd, W, H - fadeEnd + 1);
  }
  /** Flowers in the grass for the season and the place. */
  function flowerCols(land) {
    if (scene.night) return ["#8a8fb0", "#6c7590", "#9a8fa8"];
    var s = scene.season;
    if (land === "cliffs") return s === "winter" ? ["#e9e2a0"] : ["#f2a6c4", "#f7b8d0", "#ffffff", "#ffe066"]; // thrift (sea pinks)
    if (land === "moor" || land === "mountains") return s === "summer" ? ["#b48ad0", "#9a6ec0", "#ffe066"] : s === "spring" ? ["#ffe066", "#ffffff"] : ["#e9e2a0"];
    if (s === "spring") return land === "forest" ? ["#7e8ae8", "#6c78dc", "#ffffff", "#9aa4f0"] : ["#ffffff", "#ffe066", "#fff2a8", "#f7d0e0"]; // bluebells in the woods; daisies, cowslips
    if (s === "summer") return land === "downs" || land === "flat" ? ["#e8402e", "#ffe066", "#ffffff", "#d6332a"] : ["#ffffff", "#ffe066", "#ffd08a", "#f7b8d0", "#e9e2a0"]; // poppies on the farmland
    if (s === "autumn") return ["#a98ad0", "#e9e2a0", "#ffffff"];
    return ["#f4f0e0"];
  }
  /**
   * The grassy near hill the animal stands on, for every land but the beach: lit mounds and hollows, patches that
   * shrink into the distance, thousands of fine grass strokes, flowers, stones and tall wild grass along the top.
   * o: { flowers, rocks: number, big (boulders), heather, mown, ferns, fallen (leaves) }
   */
  function nearHill(g, o) {
    o = o || {};
    var hill = hiLayer(), h = hill.g, x, i, snow = scene.kind === "snow", night = scene.night, season = scene.season;
    h.beginPath(); h.moveTo(0, H);
    for (x = 0; x <= W + 3; x += 3) h.lineTo(x, yNear(x));
    h.lineTo(W, H); h.closePath();
    var ng = h.createLinearGradient(0, crest - H * 0.03, 0, crest + H * 0.3);
    ng.addColorStop(0, pal.grass[0]); ng.addColorStop(0.3, pal.grass[1]); ng.addColorStop(1, shade(pal.grass[1], -0.12));
    h.fillStyle = ng; h.fill();
    h.save(); h.clip();
    seed = 97;
    [[0.12, 0.05, 0.5], [0.55, 0.035, 0.6], [0.92, 0.06, 0.45], [0.3, 0.12, 0.7], [0.78, 0.14, 0.6]].forEach(function (m) {
      var mx = W * m[0], my = crest + H * m[1], r = W * m[2];
      var lg = h.createRadialGradient(mx - r * 0.2, my - r * 0.12, 0, mx, my, r);
      lg.addColorStop(0, rgba(snow ? "#ffffff" : "#e8f7b0", night ? 0.06 : 0.3)); lg.addColorStop(1, "rgba(255,255,255,0)");
      h.fillStyle = lg; h.beginPath(); h.ellipse(mx, my, r, r * 0.22, 0, 0, 6.283); h.fill();
      var dg = h.createRadialGradient(mx + r * 0.3, my + r * 0.16, 0, mx + r * 0.3, my + r * 0.16, r * 0.8);
      dg.addColorStop(0, rgba("#1f5a52", night ? 0.15 : 0.18)); dg.addColorStop(1, "rgba(31,90,82,0)");
      h.fillStyle = dg; h.beginPath(); h.ellipse(mx + r * 0.3, my + r * 0.16, r * 0.8, r * 0.16, 0, 0, 6.283); h.fill();
    });
    mottle(h, crest - 4, Math.min(H, crest + H * 0.36), function (x, y) { var d = Math.max(8, y - hz) / u; return [(x - W / 2) / d * 1.6, 1.6 * 0.9 * H / u / d + 50]; },
      [night ? "6,18,14" : snow ? "120,140,170" : o.heather ? "60,44,40" : "34,80,40", night ? "90,120,110" : snow ? "255,255,255" : o.heather ? "214,200,150" : "236,250,170"], night ? 0.35 : 0.42, 5);
    seed = 83;
    var light = shade(pal.grass[0], snow ? -0.06 : 0.18), dark = shade(pal.grass[1], -0.22), mid = mix(pal.grass[0], pal.grass[1], 0.5), warmG = night ? dark : snow ? "#dfe8f0" : season === "winter" ? "#c8c0a0" : "#d8e48c";
    var n = Math.round(W * (o.mown ? 18 : 28));
    var strokes = [[dark, 0.32, 0.7], [mid, 0.4, 0.7], [light, 0.45, 0.6], [warmG, 0.35, 0.55]];
    if (o.heather && !snow) strokes.push([tone(season === "summer" ? "#8a5a94" : "#6e4a3e"), 0.5, 0.8], [tone(season === "autumn" || season === "winter" ? "#a65a2c" : "#7a8a40"), 0.45, 0.8]);
    if (season === "winter" && !snow && (night || scene.phase === "dawn" || scene.kind === "clear")) strokes.push(["#e6eef4", night ? 0.15 : 0.35, 0.5]); // frost on the grass tips
    h.lineCap = "round";
    strokes.forEach(function (cfg) {
      h.strokeStyle = cfg[0]; h.globalAlpha = cfg[1]; h.lineWidth = cfg[2] * Math.max(1, u);
      h.beginPath();
      for (var j = 0; j < n / 4; j++) {
        var gx = rnd() * W, depth = Math.pow(rnd(), 1.8) * (H - crest) * 0.5, gy = yNear(gx) + 1 + depth;
        var len = (o.mown ? 1.5 + rnd() * 2 : 2.5 + rnd() * 4.5) * u * (1 + depth / H), lean = (rnd() - 0.45) * 0.8;
        h.moveTo(gx, gy); h.lineTo(gx + lean * len, gy - len);
      }
      h.stroke();
    });
    h.globalAlpha = 1;
    if (o.ferns && !snow) { // bracken fronds: green in summer, rust in autumn and winter
      var fc = tone(season === "autumn" || season === "winter" ? "#b0632c" : season === "spring" ? "#8ab84e" : "#4f8a3a");
      h.strokeStyle = fc; h.lineWidth = 0.7 * u;
      for (i = 0; i < 26; i++) {
        var fx = rnd() * W, fy = yNear(fx) + 4 + rnd() * H * 0.06, fl = (8 + rnd() * 8) * u, fa = -1.2 - rnd() * 0.7;
        h.beginPath(); h.moveTo(fx, fy); var ex = fx + Math.cos(fa) * fl, ey = fy + Math.sin(fa) * fl; h.quadraticCurveTo(fx + Math.cos(fa) * fl * 0.6, fy - fl * 0.6, ex, ey);
        for (var p = 1; p < 7; p++) { var px = fx + (ex - fx) * p / 7, py = fy + (ey - fy) * p / 7 - Math.sin(p / 7 * 3.1) * fl * 0.15, pl = fl * 0.22 * (1 - p / 9); h.moveTo(px, py); h.lineTo(px - pl, py + pl * 0.35); h.moveTo(px, py); h.lineTo(px + pl, py + pl * 0.35); }
        h.stroke();
      }
    }
    if (o.fallen && season === "autumn" && !snow) { // fallen leaves under the trees
      var lc = leafCols(false);
      for (i = 0; i < 120; i++) { var lx = rnd() * W, ly = yNear(lx) + 2 + Math.pow(rnd(), 1.5) * H * 0.08; h.fillStyle = lc[1 + Math.floor(rnd() * 4)]; h.globalAlpha = 0.85; h.beginPath(); h.ellipse(lx, ly, 1.6 * u, 0.8 * u, rnd() * 3, 0, 6.283); h.fill(); }
      h.globalAlpha = 1;
    }
    if (o.wild) wild(h, o.wild); else longGrass(h, o.grass || 1);
    if (!snow && o.flowers !== false && season !== "winter") {
      if (MEADOW[scene.land]) flowerDrifts(h, scene.land);
      var fcs = flowerCols(scene.land), nf = Math.round(W / (o.wild ? 40 : season === "spring" || season === "summer" ? 9 : 16));
      for (i = 0; i < nf; i++) {
        x = rnd() * W; var fy2 = yNear(x) + 3 + Math.pow(rnd(), 1.8) * H * 0.07, fr = (0.7 + rnd() * 0.9) * u;
        h.fillStyle = fcs[Math.floor(rnd() * fcs.length)]; h.globalAlpha = 0.85; h.beginPath(); h.arc(x, fy2, fr, 0, 6.283); h.fill();
      }
      h.globalAlpha = 1;
    } else if (snow) {
      for (i = 0; i < 18; i++) {
        x = rnd() * W; var sy = yNear(x) + 6 + rnd() * H * 0.12, sr = (14 + rnd() * 26) * u;
        var dg2 = h.createRadialGradient(x, sy, 0, x, sy, sr); dg2.addColorStop(0, rnd() < 0.5 ? (night ? "rgba(255,255,255,.1)" : "rgba(255,255,255,.35)") : "rgba(110,130,160,.12)"); dg2.addColorStop(1, "rgba(255,255,255,0)");
        h.fillStyle = dg2; h.beginPath(); h.ellipse(x, sy, sr, sr * 0.3, 0, 0, 6.283); h.fill();
      }
    }
    var rocks = o.rocks || [0.2, 0.83], big = o.big || 1;
    rocks.forEach(function (f, k) { // stones half sunk in the turf: flat faces, light on top, dark where they meet the ground
      var sx = W * f + (k - 2) * 4, sy2 = yNear(sx) + (4 + k * 2.4) * u, sw = (3.4 + (k % 3) * 2.2) * u * big, c = tone(o.granite ? "#b4b2aa" : "#aaa598"), lx = spot.sunX > sx ? 1 : -1, j;
      if (night) c = "#3e434c";
      h.fillStyle = "rgba(14,28,20,.3)"; h.beginPath(); h.ellipse(sx - lx * sw * 0.25, sy2 + sw * 0.08, sw * 1.2, sw * 0.24, 0, 0, 6.283); h.fill();
      var p = [[-1, 0.06], [-0.86, -0.34], [-0.4, -0.66], [0.18, -0.72], [0.72, -0.42], [1, 0.05]].map(function (q) { return [sx + (q[0] + (rnd() - 0.5) * 0.16) * sw, sy2 + (q[1] + (rnd() - 0.5) * 0.12) * sw]; });
      h.fillStyle = shadeH(c, -0.24); h.beginPath(); p.forEach(function (q) { h.lineTo(q[0], q[1]); }); h.closePath(); h.fill();
      h.fillStyle = shadeH(c, 0.12); h.beginPath(); h.moveTo(p[1][0], p[1][1]); h.lineTo(p[2][0], p[2][1]); h.lineTo(p[3][0], p[3][1]); h.lineTo(p[4][0], p[4][1]); h.lineTo(sx + sw * 0.16, sy2 - sw * 0.34); h.closePath(); h.fill();
      h.fillStyle = shadeH(c, lx > 0 ? 0.02 : -0.12); h.beginPath(); h.moveTo(p[4][0], p[4][1]); h.lineTo(p[5][0], p[5][1]); h.lineTo(sx + sw * 0.2, sy2 + sw * 0.08); h.lineTo(sx + sw * 0.16, sy2 - sw * 0.34); h.closePath(); h.fill();
      for (j = 0; j < 5; j++) { h.fillStyle = night ? "rgba(120,130,120,.15)" : j % 2 ? "rgba(206,204,150,.5)" : "rgba(90,96,84,.3)"; h.beginPath(); h.ellipse(sx + (rnd() - 0.6) * sw, sy2 - (0.25 + rnd() * 0.35) * sw, sw * 0.13, sw * 0.07, 0, 0, 6.283); h.fill(); } // lichen
      if (snow) { h.fillStyle = night ? "#8b98ac" : "#ffffff"; h.beginPath(); h.moveTo(p[1][0], p[1][1]); h.quadraticCurveTo(sx - sw * 0.3, sy2 - sw * 1, p[3][0], p[3][1] - sw * 0.12); h.quadraticCurveTo(p[4][0], p[4][1] - sw * 0.2, p[4][0], p[4][1]); h.quadraticCurveTo(sx, sy2 - sw * 0.42, p[1][0], p[1][1]); h.fill(); }
      h.strokeStyle = shade(pal.grass[1], snow ? 0 : -0.1); h.lineWidth = 0.8 * u; h.beginPath(); for (j = 0; j < 14; j++) { var gx2 = sx + (rnd() - 0.5) * 2.3 * sw, gl2 = (2 + rnd() * 3) * u; h.moveTo(gx2, sy2 + sw * 0.16); h.lineTo(gx2 + (rnd() - 0.5) * 2 * u, sy2 + sw * 0.16 - gl2); } h.stroke();
    });
    h.restore();
    h.strokeStyle = rgba(snow ? "#ffffff" : "#f6ffd8", night ? 0.12 : 0.5); h.lineWidth = 1.2 * u;
    h.beginPath(); for (x = 0; x <= W + 3; x += 3) { if (x) h.lineTo(x, yNear(x) + 0.6); else h.moveTo(x, yNear(x) + 0.6); } h.stroke();
    var tuftCols = night ? ["#3e5a4e", "#4a5e48", "#56604a", "#2f4a40"] : snow ? ["#c8d2da", "#b8a888", "#d8dee4", "#a6b0a0"] : o.heather ? ["#a69a62", "#c8b878", "#8e7a52", tone("#8a5a8a"), "#b8a070"] :
      season === "winter" ? ["#a8a878", "#c8b88a", "#d8c89a", "#9a9a6a"] : season === "autumn" ? ["#c8b060", "#dcb860", "#d99a5a", "#a8a858", "#e8d898"] : ["#8cc276", "#c8d36a", "#dcb860", "#d99a5a", "#a9cf7e", "#e8dc98"];
    if (!o.mown) {
      h.lineWidth = 0.9 * Math.max(1, u); h.lineCap = "round";
      var clumps = Math.round(W / 22);
      for (i = 0; i < clumps; i++) {
        var edge = rnd(), cxp = edge < 0.35 ? rnd() * W * 0.3 : edge < 0.7 ? W * (0.7 + rnd() * 0.3) : rnd() * W;
        var tu = Math.min(u, 1.15), cw2 = (8 + rnd() * 18) * u, tall = (8 + rnd() * 14) * tu;
        for (var b = 0; b < 26; b++) {
          var bx = cxp + (rnd() - 0.5) * cw2, by = yNear(bx) + 2 + rnd() * 2, bh = tall * (0.4 + rnd() * 0.6), lean = (rnd() - 0.5) * 0.9;
          h.strokeStyle = tuftCols[Math.floor(rnd() * tuftCols.length)]; h.globalAlpha = 0.85;
          h.beginPath(); h.moveTo(bx, by); h.quadraticCurveTo(bx + lean * bh * 0.2, by - bh * 0.6, bx + lean * bh * 0.5, by - bh); h.stroke();
          if (rnd() < 0.12 && !snow) { h.fillStyle = night ? "#6a7060" : "#e6d6a0"; h.beginPath(); h.ellipse(bx + lean * bh * 0.5, by - bh - 1.5 * u, 0.9 * u, 2.2 * u, lean * 0.5, 0, 6.283); h.fill(); }
        }
      }
      h.globalAlpha = 1;
    }
    if (o.after) o.after(h);
    grain(h, 0, crest - 20, W, H, 0.02);
    softFade(hill);
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(hill.c, 0, 0); g.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  /** Where trees and bushes go so they frame the animal and never hide it. */
  function treeSpots() {
    var a = spot.animal;
    return { right: spot.tree, left: wide ? W * 0.12 : W * 0.06, mid: wide ? a + W * 0.12 : W * 0.42, far: wide ? W * 0.86 : W * 0.24 };
  }
  function finishLand(o) {
    trees.forEach(function (t) { trunk(o.g, t); });
    var minY = crest - 140 * u;
    trees.forEach(function (t) { minY = Math.min(minY, t.cy - 50 * u * t.s); });
    L.land = o.c; L.landBand = [Math.max(0, Math.min(hz - H * 0.1, minY)), H];
  }
  function bandTop(ridges, extra) {
    var m = hz - H * 0.1;
    ridges.forEach(function (r) { for (var x = 0; x <= W; x += 6) { var y = r.top(x); if (y < m) m = y; } });
    return Math.max(0, m - (extra || 0) - 4);
  }

  // ---------- the lands, far part ----------
  function seaCols() {
    var w = pal.water, f = scene.night ? 0.25 : 1;
    return [mixH(w[0], tone("#a8dcea"), 0.3 * f), mixH(w[1], tone("#1f86aa"), 0.4 * f), mixH(w[2], tone("#5cc0cc"), 0.35 * f)];
  }
  /** The sea: deeper, greener and with longer swell lines than the lake. */
  function paintSea(g, bottom) {
    var sc = seaCols(), wg = g.createLinearGradient(0, hz, 0, bottom);
    wg.addColorStop(0, sc[0]); wg.addColorStop(0.4, sc[1]); wg.addColorStop(1, sc[2]);
    g.fillStyle = wg; g.fillRect(0, hz, W, bottom - hz);
    seed = 61;
    var nS = Math.round(W * 1.1), dark = shade(sc[1], -0.35);
    for (var b = 0; b < nS; b++) {
      var f = Math.pow(rnd(), 1.6), by = hz + 1 + f * (bottom - hz), bx = rnd() * W * 1.2 - W * 0.1, bw = (30 + rnd() * 220) * u * (0.4 + f);
      var light = rnd() < 0.55;
      g.fillStyle = light ? "#ffffff" : dark; g.globalAlpha = light ? (scene.night ? 0.05 : 0.15) * (0.4 + rnd()) : 0.08 + rnd() * 0.1;
      g.fillRect(bx, by, bw, (0.5 + f * 2) * Math.max(1, u * 0.8));
    }
    g.globalAlpha = 1;
    mottle(g, hz + 1, bottom, function (x, y) { var p = clamp((y - hz) / (bottom - hz), 0.02, 1); return [x / (120 * p + 14) / u, (y - hz) / (2.6 * p + 0.5) / u]; },
      [scene.night ? "8,16,40" : shade(sc[1], -0.4).replace(/^rgb\(|\)$/g, ""), scene.night ? "120,140,190" : "255,255,255"], scene.night ? 0.22 : 0.26, 4);
    if (!scene.night && scene.wind > 25) { // white horses on a windy sea
      seed = 71;
      for (var i = 0; i < Math.round((scene.wind - 20) * W / 120); i++) { var wy = hz + 2 + Math.pow(rnd(), 1.4) * (bottom - hz), ww = (2 + rnd() * 6) * u * (0.4 + (wy - hz) / (bottom - hz)); g.fillStyle = "rgba(255,255,255,.55)"; g.fillRect(rnd() * W, wy, ww, Math.max(0.8, ww * 0.15)); }
    }
    var haze = pal.sky[2], hg = g.createLinearGradient(0, hz - H * 0.04, 0, hz + 6);
    hg.addColorStop(0, rgba(haze, 0)); hg.addColorStop(1, rgba(haze, scene.fog ? 0.75 : 0.45));
    g.fillStyle = hg; g.fillRect(0, hz - H * 0.04, W, H * 0.04 + 6);
  }
  /** Sea cliffs (1.12): buttresses and gullies lit from the side, beds of rock, dark cracks, and turf hanging over the top. */
  function texCliff(grassTop) {
    var Gr = rgb(pal.shore[0]), Gd = rgb(pal.shore[1]), Rk = rgb(tone("#b0a088")), Rd = rgb(tone("#665a50")), Rl = rgb(tone("#dccfb4")), Mo = rgb(tone("#6e7a48")), s = 1 / u, side = spot.sunX > W / 2 ? 1 : -1;
    function rib(px, py) { return 1 - Math.abs(2 * fbm(px, py, 4) - 1); }
    return function (x, y, dep, v, out) {
      var top = (grassTop || 4) * u * (0.55 + fbm(x * 0.05 * s, 2.2, 2) * 1.1 + (vnoise(x * 0.4 * s, 5.5) - 0.5) * 0.4), i, f;
      if (dep < top) { f = clamp(dep / top + (vnoise(x * 0.7 * s, y * 0.7 * s) - 0.5) * 0.5, 0, 1); for (i = 0; i < 3; i++) out[i] = Gr[i] + (Gd[i] - Gr[i]) * f; return; }
      var px = x * 0.075 * s + (vnoise(x * 0.03 * s, y * 0.05 * s) - 0.5) * 0.7, py = y * 0.012 * s, h0 = rib(px, py), h1 = rib(px + 0.09 * side, py), sun = clamp((h0 - h1) * 2.6, -0.42, 0.36) * (scene.night ? 0.5 : scene.kind === "clear" ? 1 : 0.65);
      var bed = fbm(x * 0.008 * s, y * 0.34 * s + x * 0.012 * s, 3), fine = vnoise(x * 0.6 * s, y * 0.8 * s), t = 1 + sun + (fine - 0.5) * 0.14 - (dep < top + 1.6 * u ? 0.2 : 0);
      var C = bed > 0.58 ? Rl : Rk, b = clamp((0.56 - h0) * 2.6, 0, 0.8);
      if (bed > 0.47 && bed < 0.5) b = Math.max(b, 0.45); // the lines between the beds
      for (i = 0; i < 3; i++) out[i] = (C[i] + (Rd[i] - C[i]) * b) * t;
      if (fbm(x * 0.06 * s + 4, y * 0.09 * s, 2) > 0.66) for (i = 0; i < 3; i++) out[i] += (Mo[i] * t - out[i]) * 0.55; // plants on the ledges
    };
  }
  // ---------- 1.12: real ground in perspective ----------
  // The hills used to be painted down from their skylines, which made mountains look like curtains. Now the dales,
  // moors, downs, mountains, woods and coasts are real shapes: a height for every point of the ground, looked at from
  // where you stand, lit by the side the sun is on, with nearer land hiding what is behind it. One unit is about 60 m.
  /**
   * o: { h(X, Z) (the height), col(X, Z, h, slope, light, out, xp, zp) (its colour; xp and zp: how much ground one point
   * covers), eye, z0, z1, step, haze (how far you can see), water (the level of a lake) or sea: true, top, bottom, snow }
   * Leaves spot.at(X, Z): { x, y, s (points per unit), seen }.
   */
  function relief(g, o) {
    makePerm();
    var q = DPR >= 2 ? 2 : DPR > 1.2 ? 1.5 : 1, w = Math.ceil(W * q), top = o.top, h = Math.ceil((o.bottom - top) * q), c = layer(w, h), cg = c.getContext("2d"), img = cg.createImageData(w, h), d = img.data; // sharper since 1.15 (was 1.6 / 1.25)
    var F = 500 * u, E = o.eye, zb = new Float32Array(w * h), yb = new Float32Array(w), py = new Float32Array(w), ph = new Float32Array(w), cur = new Float32Array(w + 1), out = [0, 0, 0], x, i, z = o.z0, pz = z, first = true;
    var night = scene.night, str = (night ? 0.4 : scene.kind === "clear" ? 1 : 0.5) * (o.relief || 1), sx = clamp((spot.sunX / W - 0.5) * 2, -1, 1), el = night ? 0.7 : clamp(bodies().sun.alt * 1.15, 0.3, 0.85);
    if (Math.abs(sx) < 0.55) sx = sx < 0 ? -0.55 : 0.55; // light from the side shows the shape of the land best
    var ll = Math.sqrt(sx * sx + el * el + 0.2), lx = sx / ll, ly = el / ll, lz = -0.447 / ll, Hz = rgb(pal.sky[2]), Bl = rgb(night ? pal.sky[2] : mixH(tone("#7f9cc4"), pal.sky[2], 0.5));
    var snow = scene.kind === "snow" && o.snow !== false, Sc = rgb(night ? "#74839a" : "#f2f6fb"), lo = snow ? lum(rgb(tone("#3f5c38"))) : 0, span = snow ? Math.max(6, lum(rgb(tone("#86a85c"))) - lo) : 1, cloudy = !night && scene.kind === "clear" && scene.clouds > 1;
    var hzMax = scene.fog ? 0.97 : 0.86, hzZ = o.haze * (scene.fog ? 0.25 : scene.rain > 1 || scene.kind === "storm" ? 0.45 : scene.kind === "clear" ? 1 : 0.75), water = o.sea ? 0 : o.water;
    for (x = 0; x < w; x++) { yb[x] = h; py[x] = h; }
    for (i = 0; i < zb.length; i++) zb[i] = 1e9;
    for (; z < o.z1; pz = z, z *= 1 + (o.step || 0.011)) {
      var k = z / F, dx = k / q;
      for (x = 0; x <= w; x++) cur[x] = o.h((x / q - W / 2) * k, z);
      for (x = 0; x < w; x++) {
        var hh = cur[x], Y = (hz - (hh - E) / z * F - top) * q;
        if (Y < yb[x] && yb[x] > 0) {
          var X = (x / q - W / 2) * k, gx = (cur[x + 1] - hh) / dx, gz = first ? 0 : (hh - ph[x]) / (z - pz) - gx * X / z, nl = Math.sqrt(1 + gx * gx + gz * gz), li = clamp(1 + ((-gx * lx + ly - gz * lz) / nl - ly) * 1.35 * str, 0.42, 1.5), sl = Math.sqrt(gx * gx + gz * gz);
          var y0 = Math.min(h - 1, Math.ceil(yb[x]) - 1), y1 = Math.max(0, Math.ceil(Y)), len = py[x] - Y, zp = first ? 0 : (z - pz) / Math.max(0.6, len);
          for (var yy = y0; yy >= y1; yy--) {
            var t = first || len <= 0 ? 1 : clamp((py[x] - yy) / len, 0, 1), zz = pz + (z - pz) * t, XX = (x / q - W / 2) * zz / F, hgt = first ? hh : ph[x] + (hh - ph[x]) * t, p = (yy * w + x) * 4;
            zb[yy * w + x] = zz;
            if (water != null && hgt <= water + 0.004) { d[p + 3] = 0; if (!o.sea) zb[yy * w + x] = -zz; continue; }
            var cut = o.sea && first && hh > 0.3; if (cut) hgt = Math.max(0, E - (top + yy / q - hz) * z / F); // 1.15: where the nearest land is cut by the edge of the view, show its rock face, not a smear of turf
            o.col(XX, zz, hgt, cut && hh - hgt > 0.12 ? 2 : sl, li, out, dx, zp);
            if (o.grass && night && !o.grassN) o.grassN = o.grass * 0.45, o.grass = o.grassN; // softer by moonlight
            var gw0 = o.grass; if (o.grassAt) o.grass = gw0 * o.grassAt(XX, zz, hgt, sl); // 1.15: grass texture only where the painter says there is grass
            if (o.grass) { // 1.15: grass with depth: tussocks that catch the light near by, tufts and clumps further off, all shrinking with distance
              var gt = 1, ga = XX * 0.8 + zz * 0.6, gb = zz * 0.8 - XX * 0.6, gn = clamp((0.4 - dx) / 0.25, 0, 1), gf = clamp((0.28 - dx) / 0.18, 0, 1), gm = clamp((1.4 - dx) / 1, 0, 1);
              if (gn > 0) gt += (vnoise(ga * 1.9 + 11.35, gb * 1.9 - 0.35) - vnoise(ga * 1.9 + 11, gb * 1.9)) * 0.55 * gn * o.grass; // each tussock lit on top, shaded below
              if (gf > 0) gt += (vnoise(ga * 5.3 + 2, gb * 4.1) - 0.5) * 0.3 * gf * o.grass; // single tufts close by
              if (gm > 0) gt += (vnoise(ga * 0.5 + 5, gb * 1.4 + 9) - 0.5) * 0.12 * gm * o.grass + (vnoise(ga * 1.1 + 17, gb * 3) - 0.5) * 0.08 * gm * o.grass;
              var gh = Math.sin(x * 12.9898 + yy * 78.233) * 43758.5453; gt += (gh - Math.floor(gh) - 0.5) * 0.07 * o.grass; // a fine grain at every distance
              out[0] *= gt; out[1] *= gt; out[2] *= gt;
            }
            o.grass = gw0;
            var l2 = li; if (cloudy) l2 *= 0.8 + 0.24 * smooth((fbm(XX * 0.05 + 3, zz * 0.045, 2) - 0.36) * 6); // cloud shadows lie across the land
            if (snow) { var sk = (0.46 + 0.48 * clamp((lum(out) - lo) / span, 0, 1)) * (1 - 0.75 * smooth((sl - 0.9) * 1.4)); out[0] += (Sc[0] - out[0]) * sk; out[1] += (Sc[1] - out[1]) * sk; out[2] += (Sc[2] - out[2]) * sk; }
            var f = hzMax * (1 - Math.exp(-Math.max(0, zz - o.z0) / hzZ)), f2 = f * f / hzMax;
            for (i = 0; i < 3; i++) { var v = out[i] * l2; v += ((Bl[i] + (Hz[i] - Bl[i]) * f2) - v) * f; d[p + i] = v < 0 ? 0 : v > 255 ? 255 : v; }
            d[p + 3] = 255;
          }
          if (y1 > 0 && Y < y1 && d[(y1 * w + x) * 4 + 3]) { p = ((y1 - 1) * w + x) * 4; if (yb[x] >= y1 - 1) { d[p] = d[p + 4 * w]; d[p + 1] = d[p + 4 * w + 1]; d[p + 2] = d[p + 4 * w + 2]; d[p + 3] = (y1 - Y) * 255; } } // a soft edge
          yb[x] = Y;
        }
        py[x] = Y; ph[x] = hh;
      }
      first = false;
    }
    if (o.water != null) { // the lake: hills and sky upside down in it, broken by ripples
      var Wc = rgb(o.waterCol), Sk = rgb(pal.sky[1]), chop = 0.6 + windF() * 2.2, w0 = 1e9, w1 = 0;
      for (x = 0; x < w; x++) {
        var shore = -1;
        for (yy = 0; yy < h; yy++) {
          p = (yy * w + x) * 4; if (zb[yy * w + x] >= 0) { if (d[p + 3] === 255) shore = -1; continue; }
          if (shore < 0) shore = yy;
          var dd = (yy - shore) / q, yy2 = top + yy / q, rip = (fbm(x / q * 0.045 / u, yy2 * 0.8 / u, 2) - 0.5) * chop * (2 + dd * 0.16) * q, sy = Math.round(shore - 1 - dd * 1.05 * q + rip), sxx = clamp(Math.round(x + rip * 0.8), 0, w - 1), s4 = (sy * w + sxx) * 4, r0, g0, b0;
          if (sy >= 0 && d[s4 + 3] > 200 && zb[sy * w + sxx] > 0) { r0 = d[s4]; g0 = d[s4 + 1]; b0 = d[s4 + 2]; } else { var sf = clamp((dd * 1.3 + 8) / (hz * 0.5), 0, 1); r0 = Hz[0] + (Sk[0] - Hz[0]) * sf; g0 = Hz[1] + (Sk[1] - Hz[1]) * sf; b0 = Hz[2] + (Sk[2] - Hz[2]) * sf; }
          var m = clamp(0.2 + dd / 90, 0, 0.5), sh = 1 + (fbm(x / q * 0.012 / u, yy2 * 0.7 / u, 3) - 0.5) * 0.18 - (dd < 1 ? 0.12 : 0);
          d[p] = clamp((r0 * 0.94 + (Wc[0] - r0) * m) * sh, 0, 255); d[p + 1] = clamp((g0 * 0.95 + (Wc[1] - g0) * m) * sh, 0, 255); d[p + 2] = clamp((b0 * 0.98 + (Wc[2] - b0) * m) * sh, 0, 255); d[p + 3] = 254;
          if (yy2 < w0) w0 = yy2; if (yy2 > w1) w1 = yy2;
        }
      }
      if (w1) spot.water = { y0: w0 + 1, y1: w1 - 1 };
    }
    spot.wetPath = null;
    if (water != null) { // the outline of the water, so that glints and ripples stay on it
      var lf = [], rt = []; for (yy = 0; yy < h; yy += 2) { var a1 = -1, a2 = -1; for (x = 0; x < w; x++) { p = (yy * w + x) * 4 + 3; if (o.sea ? d[p] < 128 && top + yy / q > hz : d[p] === 254) { if (a1 < 0) a1 = x; a2 = x; } } if (a1 >= 0) { lf.push([a1 / q, top + yy / q]); rt.push([(a2 + 1) / q, top + yy / q]); } }
      if (lf.length > 1) { spot.wetPath = new Path2D(); lf.concat(rt.reverse()).forEach(function (t, n) { spot.wetPath[n ? "lineTo" : "moveTo"](t[0], t[1]); }); spot.wetPath.closePath(); }
    }
    cg.putImageData(img, 0, 0);
    g.save(); g.imageSmoothingQuality = "high"; g.drawImage(c, 0, top, w / q, h / q); g.restore();
    spot.at = function (X, Z, up) {
      var hgt = o.h(X, Z), px = W / 2 + X * F / Z, y = hz - (hgt - E) / Z * F, ix = Math.round(px * q), iy = Math.round((y - top) * q) - (up || 0), v = ix >= 0 && ix < w && iy >= 0 && iy < h ? Math.abs(zb[iy * w + ix]) : -1;
      return { x: px, y: y, s: F / Z, h: hgt, seen: v < 0 ? iy >= h && ix > -20 && ix < w + 20 : Math.abs(v - Z) < Z * 0.07 };
    };
    if (o.sea) { // where the land meets the water, for the surf
      spot.surfPts = [];
      for (x = 0; x < w; x += Math.max(2, Math.round(2.2 * u * q))) for (yy = h - 2; yy > 0; yy--) { var a0 = zb[yy * w + x], land = d[(yy * w + x) * 4 + 3] > 200, below = d[((yy + 1) * w + x) * 4 + 3] > 200; if (land && !below && a0 < 1e8) spot.surfPts.push({ x: x / q, y: top + (yy + 1) / q, s: F / a0 }); }
    }
    return { top: top, F: F };
  }
  /** Scatters things over the ground, the far ones first. fn(p, X, Z): draws one; ok(X, Z, h): may one stand here? */
  function scatter(n, z0, z1, sd, ok, fn) {
    var sv = seed, L0 = [], i; seed = sd;
    for (i = 0; i < n; i++) { var Z = z0 * Math.pow(z1 / z0, rnd()), X = (rnd() - 0.5) * 1.06 * W / (500 * u) * Z, r = rnd(); if (!ok(X, Z, r)) continue; var p = spot.at(X, Z, 1); if (p.seen) L0.push([Z, X, p, r]); }
    L0.sort(function (a, b) { return b[0] - a[0]; }); L0.forEach(function (t) { fn(t[2], t[1], t[0], t[3]); }); seed = sv;
  }
  function airAt(hex, Z, z0, haze) { return mixH(tone(hex), pal.sky[2], 0.8 * (1 - Math.exp(-Math.max(0, Z - z0) / haze))); }
  /** A line over the ground (a wall, a track, a stream): pts in ground units, wd its real width. */
  function groundLine(g, pts, col, wd, minW) {
    var P = pts.map(function (q, i) { // both banks, each in its true place, so it narrows and flattens as it goes away
      var a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.sqrt(dx * dx + dz * dz) || 1, nx = dz / l * wd / 2, nz = -dx / l * wd / 2, c = spot.at(q[0], q[1], 1);
      return { c: c, a: spot.at(q[0] + nx, q[1] + nz), b: spot.at(q[0] - nx, q[1] - nz) };
    });
    g.fillStyle = g.strokeStyle = col; g.lineWidth = minW || 0.4; g.lineCap = g.lineJoin = "round";
    for (var i = 1; i < P.length; i++) { var p = P[i - 1], q = P[i]; if (!p.c.seen || !q.c.seen) continue; g.beginPath(); g.moveTo(p.a.x, p.a.y); g.lineTo(q.a.x, q.a.y); g.lineTo(q.b.x, q.b.y); g.lineTo(p.b.x, p.b.y); g.closePath(); g.fill(); g.stroke(); }
  }
  /**
   * 1.15: plants and stones standing on far ground, each its true size for its distance, so open ground has depth.
   * o: { n, z0, z1, sd, kind(X, Z, r) -> "tuft" | "rush" | "bush" | "fern" | "rock" | falsy, cols: { kind: [dark, light, flower?] } (rgb arrays), size, haze, zh }
   */
  function groundPlants(g, o) {
    var sky = rgb(pal.sky[2]), sunL = spot.sunX == null || spot.sunX >= W / 2 ? 1 : -1, j, night = scene.night, snowy = scene.kind === "snow", Wh = rgb(night ? "#74839a" : "#f2f6fb");
    function lerpC(a, f) { return [a[0] + (Wh[0] - a[0]) * f, a[1] + (Wh[1] - a[1]) * f, a[2] + (Wh[2] - a[2]) * f]; }
    scatter(o.n, o.z0, o.z1, o.sd, function (X, Z, r) { return !!o.kind(X, Z, r); }, function (p, X, Z, r) {
      var kd0 = o.kind(X, Z, r); if (!kd0) return; var kd = o.shape && o.shape[kd0] || kd0;
      var hgt = p.s * (0.1 + r * 0.09) * (o.size || 1) * (kd === "rock" ? 0.7 : kd === "bush" ? 1.5 : 1); if (hgt < 0.55) return;
      var fog = 0.8 * (1 - Math.exp(-Math.max(0, Z - o.zh) / o.haze)), C = o.cols[kd0] || o.cols[kd] || o.cols.tuft; if (snowy) C = [lerpC(C[0], 0.22), lerpC(C[1], 0.68), null]; // snow lies on their tops
      function c3(a, k) { k = k || 1; return "rgb(" + Math.round(a[0] * k + (sky[0] - a[0] * k) * fog) + "," + Math.round(a[1] * k + (sky[1] - a[1] * k) * fog) + "," + Math.round(a[2] * k + (sky[2] - a[2] * k) * fog) + ")"; }
      if (hgt < 1.4) { // too small to draw leaf by leaf: a dark dab with a lit top, enough to break up the ground
        g.fillStyle = c3(C[0], 0.92); g.fillRect(p.x - hgt * 0.5, p.y - hgt * 0.5, hgt, hgt * 0.5 + 0.4);
        g.fillStyle = c3(C[1]); g.fillRect(p.x - hgt * 0.35 + sunL * hgt * 0.1, p.y - hgt * 0.62, hgt * 0.6, Math.max(0.35, hgt * 0.25)); return;
      }
      g.fillStyle = "rgba(20,30,10," + (night ? 0.12 : 0.2) * (1 - fog) + ")"; g.beginPath(); g.ellipse(p.x - sunL * hgt * 0.25, p.y + hgt * 0.04, hgt * 0.6, hgt * 0.14, 0, 0, 6.283); g.fill(); // its shadow on the grass
      if (kd === "rock") {
        g.fillStyle = c3(C[0]); g.beginPath(); g.moveTo(p.x - hgt * 0.7, p.y); g.quadraticCurveTo(p.x - hgt * 0.6, p.y - hgt * 0.75, p.x - hgt * 0.05, p.y - hgt * 0.8); g.quadraticCurveTo(p.x + hgt * 0.6, p.y - hgt * 0.7, p.x + hgt * 0.75, p.y); g.closePath(); g.fill();
        g.fillStyle = c3(C[1]); g.beginPath(); g.ellipse(p.x + sunL * hgt * 0.15, p.y - hgt * 0.55, hgt * 0.4, hgt * 0.2, 0, 0, 6.283); g.fill();
      } else if (kd === "bush") { // gorse, hawthorn or heather: rounded sprigs, dark below, lit on the sun side, flowers dotted over the top
        var nd = 5 + Math.floor(r * 3);
        g.fillStyle = c3(C[0]); g.beginPath(); for (j = 0; j < nd; j++) { var ox = Math.sin(j * 2.4 + r * 50) * 0.5 * hgt, oy = -hgt * (0.2 + 0.25 * Math.abs(Math.cos(j * 1.7 + r * 30))), rr = hgt * (0.26 + 0.1 * Math.sin(j * 3.3 + r * 9)); g.moveTo(p.x + ox + rr, p.y + oy); g.ellipse(p.x + ox, p.y + oy, rr, rr * 0.75, 0, 0, 6.283); } g.fill();
        g.fillStyle = c3(C[1]); g.beginPath(); for (j = 0; j < nd; j++) { var ox2 = Math.sin(j * 2.4 + r * 50) * 0.5 * hgt + sunL * hgt * 0.08, oy2 = -hgt * (0.28 + 0.25 * Math.abs(Math.cos(j * 1.7 + r * 30))), rr2 = hgt * (0.15 + 0.06 * Math.sin(j * 3.3 + r * 9)); g.moveTo(p.x + ox2 + rr2, p.y + oy2); g.ellipse(p.x + ox2, p.y + oy2, rr2, rr2 * 0.7, 0, 0, 6.283); } g.fill();
        if (C[2]) { g.fillStyle = c3(C[2]); g.beginPath(); for (j = 0; j < nd * 3; j++) { var fx = p.x + (Math.sin(j * 5.1 + r * 70) * 0.62 + sunL * 0.1) * hgt, fy = p.y - hgt * (0.3 + 0.32 * Math.abs(Math.sin(j * 2.9 + r * 11))), fr = Math.max(0.35, hgt * 0.07); g.moveTo(fx + fr, fy); g.arc(fx, fy, fr, 0, 6.283); } g.fill(); }
      } else if (kd === "fern") { // a clump of bracken: arching fronds with little leaflets
        var nf = 4 + Math.floor(r * 3); g.lineCap = "round";
        for (j = 0; j < nf; j++) {
          var an = -Math.PI / 2 + (j / (nf - 1) - 0.5) * 2.2, ln = hgt * (0.75 + 0.25 * Math.sin(j * 4.1 + r * 20)), ex = p.x + Math.cos(an) * ln, ey = p.y + Math.sin(an) * ln * 0.7 + ln * 0.15, mx = p.x + Math.cos(an) * ln * 0.45, my = p.y - ln * 0.6;
          g.strokeStyle = c3(j % 2 ? C[1] : C[0]); g.lineWidth = Math.max(0.4, hgt * 0.06); g.beginPath(); g.moveTo(p.x, p.y); g.quadraticCurveTo(mx, my, ex, ey); g.stroke();
          if (hgt > 3) { g.lineWidth = Math.max(0.35, hgt * 0.04); g.beginPath(); for (var t = 0.3; t < 0.95; t += 0.13) { var qx = (1 - t) * (1 - t) * p.x + 2 * (1 - t) * t * mx + t * t * ex, qy = (1 - t) * (1 - t) * p.y + 2 * (1 - t) * t * my + t * t * ey, lf = hgt * 0.16 * (1 - t * 0.6); g.moveTo(qx - lf * 0.7, qy + lf * 0.5); g.lineTo(qx, qy); g.lineTo(qx + lf * 0.7, qy + lf * 0.5); } g.stroke(); }
        }
      } else { // a tussock (or rushes, taller and darker): a dark base and blades fanning out, the lit ones on the sun side
        var k = kd === "rush" ? 7 + Math.floor(r * 4) : 5 + Math.floor(r * 4), lw = Math.max(0.42, hgt * (kd === "rush" ? 0.05 : 0.07)), tall = kd === "rush" ? 1.35 : 1;
        g.fillStyle = c3(C[0], 0.9); g.beginPath(); g.ellipse(p.x, p.y - hgt * 0.1, hgt * 0.42, hgt * 0.16, 0, 0, 6.283); g.fill();
        g.lineWidth = lw; g.lineCap = "round";
        for (j = 0; j < k; j++) {
          var a2 = -Math.PI / 2 + (j / (k - 1) - 0.5) * (kd === "rush" ? 0.9 : 1.5) + Math.sin(j * 7.1 + r * 40) * 0.15, l2 = hgt * tall * (0.65 + ((j * 37 + Math.floor(r * 97)) % 10) / 28);
          g.strokeStyle = c3((Math.cos(a2) * sunL > 0) === (j % 3 > 0) ? C[1] : C[0]); g.beginPath(); g.moveTo(p.x + (j - k / 2) * lw * 0.5, p.y); g.quadraticCurveTo(p.x + Math.cos(a2) * l2 * 0.4, p.y + Math.sin(a2) * l2 * 0.6, p.x + Math.cos(a2) * l2, p.y + Math.sin(a2) * l2 * 0.9 + (Math.abs(a2 + Math.PI / 2) > 0.5 ? hgt * 0.15 : 0)); g.stroke();
        }
      }
    });
  }
  /** 1.15: a dry-stone wall over the ground: pts in ground units; stone by stone near by, a grey line with a lit coping far off. */
  function drystone(g, pts, zh, haze, hgt) {
    var sky = rgb(pal.sky[2]), Sd = rgb(tone("#6e6a62")), Sl = rgb(tone("#b4b0a4")), Sm = rgb(tone("#8f8b80")), i, j, sv = seed; seed = 71;
    function c3(a, f) { return "rgb(" + Math.round(a[0] + (sky[0] - a[0]) * f) + "," + Math.round(a[1] + (sky[1] - a[1]) * f) + "," + Math.round(a[2] + (sky[2] - a[2]) * f) + ")"; }
    var P = pts.map(function (q) { var p = spot.at(q[0], q[1], 1); p.f = 0.8 * (1 - Math.exp(-Math.max(0, q[1] - zh) / haze)); p.hw = Math.max(0.7, p.s * (hgt || 0.012)); p.off = p.x <= 1 || p.x >= W - 1; return p; }); // off: just outside the picture, so the wall runs on past its edge
    for (i = 1; i < P.length; i++) {
      var a = P[i - 1], b = P[i]; if (!(a.seen || b.seen) || !(a.seen || a.off) || !(b.seen || b.off)) continue;
      g.fillStyle = "rgba(20,30,10," + 0.18 * (1 - a.f) + ")"; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(b.x, b.y + b.hw * 0.5); g.lineTo(a.x, a.y + a.hw * 0.5); g.closePath(); g.fill(); // shadow at its foot
      g.fillStyle = c3(Sd, a.f); g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y); g.lineTo(b.x, b.y - b.hw); g.lineTo(a.x, a.y - a.hw); g.closePath(); g.fill();
      var len = Math.hypot(b.x - a.x, b.y - a.y), hw = (a.hw + b.hw) / 2;
      if (hw > 1.6) { // the stones themselves, in rough courses
        var st = Math.max(1.1, hw * 0.55), n = Math.ceil(len / st);
        for (j = 0; j < n; j++) for (var c = 0; c < 2; c++) { var t = (j + rnd() * 0.5 + c * 0.5) / n, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, h0 = a.hw + (b.hw - a.hw) * t; g.fillStyle = c3(rnd() < 0.5 ? Sm : Sl, a.f); g.beginPath(); g.ellipse(x, y - h0 * (0.28 + c * 0.38), st * (0.42 + rnd() * 0.2), h0 * (0.13 + rnd() * 0.05), 0, 0, 6.283); g.fill(); }
      }
      g.strokeStyle = c3(Sl, a.f); g.lineWidth = Math.max(0.4, hw * 0.22); g.beginPath(); g.moveTo(a.x, a.y - a.hw); g.lineTo(b.x, b.y - b.hw); g.stroke(); // the lit coping along the top
    }
    seed = sv;
  }
  /**
   * Fields on real ground: gives the field at a point: { e: how near its edge (below 1: on the wall or hedge), r: its own
   * number, u, v }. Cells sx by sz units, turned and bent like real old fields.
   */
  function fieldAt(X, Z, sx, sz, xp, zp, wall, fo) {
    var a = (X * 0.94 + Z * 0.34) / sx + (vnoise(X * 0.12 + 5, Z * 0.12) - 0.5) * 1.5, b = (Z * 0.94 - X * 0.34) / sz + (vnoise(X * 0.1, Z * 0.1 + 9) - 0.5) * 1.3, cb = Math.floor(b); a += hash(cb, 7) * 0.9; var ca = Math.floor(a);
    var ex = Math.min(a - ca, ca + 1 - a) * sx, ez = Math.min(b - cb, cb + 1 - b) * sz;
    fo.e = Math.min(ex / Math.max(wall, xp * 0.75), ez / Math.max(wall, zp * 0.62)); fo.r = hash(ca * 7 + 3, cb * 13 + 5); fo.u = a - ca; fo.v = b - cb; return fo;
  }
  function seasonPick(sp, su, au, wi) { return rgb(tone({ spring: sp, summer: su, autumn: au, winter: wi }[scene.season])); }
  function lerp3(out, C, f) { out[0] += (C[0] - out[0]) * f; out[1] += (C[1] - out[1]) * f; out[2] += (C[2] - out[2]) * f; }
  function set3(out, C, t) { out[0] = C[0] * t; out[1] = C[1] * t; out[2] = C[2] * t; }
  function treeCols() { return (scene.season === "autumn" ? ["#a8702e", "#c08a34", "#86562a", "#6e6e36"] : scene.season === "winter" ? ["#6a5c52", "#5c5048", "#746456"] : scene.season === "spring" ? ["#6c9c44", "#82b04e", "#54843c"] : ["#48723a", "#3c6432", "#5a8246"]); }
  function endFar(o, g, topY) { grain(g, 0, topY, W, crest - topY, 0.015); L.far = o.c; L.farBand = [Math.max(0, topY - 40 * u), crest + H * 0.07]; }

  // the dales: a broad green valley cut into fields by stone walls, with brown moor along the top
  function farDales() {
    var o = hiLayer(), g = o.g, bottom = crest + H * 0.08, z0 = 500 * u / (bottom - hz), topY = hz - 74 * u, fo = {};
    blueRange(g, H * 0.03, 4.4);
    function ht(X, Z) {
      var Zc = Z + X * 0.22, n = fbm(X * 0.04 + 2.2, Z * 0.04 + 1.7, 4), up = smooth((Zc - 17) / 36);
      return up * (2.7 + n * 4.6) - 0.22 * smooth((Zc - 9) / 5) * (1 - up) + (vnoise(X * 0.24, Z * 0.24) - 0.5) * 0.3 * (0.3 + up) + (n - 0.5) * 0.5;
    }
    var G = [seasonPick("#92c258", "#8fb557", "#97ac5c", "#8a9c62"), seasonPick("#84b850", "#a0c066", "#a8ae66", "#939e6a"), seasonPick("#a4cc68", "#b7c878", "#8ba354", "#7e925a"), seasonPick("#b4d06a", "#c6c884", "#b6ac6e", "#9a9a70")];
    var Mr = seasonPick("#a29a62", "#a0985e", "#a07c4c", "#9a8660"), He = seasonPick("#7a6a50", "#8a6284", "#7a5648", "#6c584a"), Wl = rgb(tone("#a9a69a")), Wd = rgb(tone(treeCols()[0]));
    relief(g, { h: ht, eye: 1, z0: z0, z1: 85, haze: 72, top: topY, bottom: bottom, col: function (X, Z, h, sl, li, out, xp, zp) {
      var moor = smooth((h - 2.5 - (vnoise(X * 0.13, Z * 0.13) - 0.5) * 1.5) * 1.6), fine = vnoise(X * 5, Z * 3.2);
      if (moor < 0.98) { fieldAt(X, Z, 2.7, 2.3, xp, zp, 0.035, fo); if (fo.e < 1 && moor < 0.7) { set3(out, Wl, 0.86 + fine * 0.24); return; } set3(out, G[Math.floor(fo.r * 3.999)], 0.95 + fine * 0.09 - (fo.e < 2.6 ? 0.08 : 0)); if (vnoise(X * 0.5 + 40, Z * 0.5) > 0.83) lerp3(out, Wd, 0.55); }
      if (moor > 0.02) { var hn = smooth((fbm(X * 0.35, Z * 0.35, 3) - 0.47) * 7), b = [Mr[0] + (He[0] - Mr[0]) * hn, Mr[1] + (He[1] - Mr[1]) * hn, Mr[2] + (He[2] - Mr[2]) * hn]; if (moor > 0.98) set3(out, b, 0.94 + fine * 0.12); else lerp3(out, b, moor); }
      if (sl > 0.62) lerp3(out, Wl, clamp((sl - 0.62) * 1.6, 0, 0.55) * (fine > 0.4 ? 1 : 0.4)); // limestone scars on the steep parts
    } });
    var bk = []; for (var i = 0; i <= 60; i++) { var bz = z0 + 0.4 + i * 0.19; bk.push([2.2 - i * 0.05 + Math.sin(i * 0.31) * 0.9 + Math.sin(i * 0.13) * 1.1, bz]); } // the river, winding along the valley
    groundLine(g, bk, airAt("#a3a07c", 12, z0, 72), 0.62, 0.5); groundLine(g, bk, rgba(mixH(pal.sky[1], pal.sky[2], 0.5), scene.night ? 0.6 : 0.92), 0.46, 0.3);
    var tc = treeCols();
    scatter(1500, z0, 60, 71, function (X, Z, r) { var h = ht(X, Z); if (h > 3.4) return false; fieldAt(X, Z, 2.7, 2.3, 0, 0, 0.12, fo); return fo.e < 1 ? r < 0.42 : vnoise(X * 0.5 + 40, Z * 0.5) > 0.8 ? r < 0.8 : r < 0.012; },
      function (p, X, Z, r) { farTree(g, p.x, p.y + 0.4, clamp(p.s * 0.0165 * (0.7 + (r * 37 % 1) * 0.6), 0.16, 1.5) * 1, airAt(tc[Math.floor(r * 91) % tc.length], Z, z0, 60)); });
    scatter(150, z0 + 0.6, 26, 87, function (X, Z, r) { fieldAt(X, Z, 2.7, 2.3, 0, 0, 0.2, fo); return fo.r > 0.45 && fo.e > 1.2 && r < 0.75; }, function (p) { sheep(g, p.x, p.y, clamp(p.s * 0.0085, 0.24, 1.3)); });
    [[-3.6, 13.2, "#b8b2a2"], [3.4, 19, "#aaa494"], [-1.2, 26, "#b0aa9a"], [5.6, 31, "#a8a294"]].forEach(function (b, k) { var p = spot.at(b[0] * (wide ? 1.7 : 1), b[1], 1); if (!p.seen) return; [-1, 1].forEach(function (e) { farTree(g, p.x + e * p.s * 0.24, p.y, p.s * 0.02, airAt(tc[0], b[1], z0, 70)); }); cottage(g, p.x, p.y + 1, p.s * 0.0138, b[2]); }); // stone farms and field barns
    endFar(o, g, topY);
  }
  // the moor: long rolling hills of grass, heather and bracken with granite tors on the tops
  function farMoorland() {
    var o = hiLayer(), g = o.g, bottom = crest + H * 0.08, z0 = 500 * u / (bottom - hz), topY = hz - 70 * u, i;
    function ht(X, Z) { var n = fbm(X * 0.03 + 7.1, Z * 0.036 + 3.2, 3), up = smooth((Z - 11) / 34); return up * (0.4 + n * 5.4) - 0.25 * smooth((Z - 8) / 4) * (1 - up) + (vnoise(X * 0.2 + 4, Z * 0.2) - 0.5) * 0.36 + (vnoise(X * 0.9, Z * 0.9) - 0.5) * 0.05; }
    var Gr = seasonPick("#a4a666", "#aaa866", "#b09a5c", "#b09c6c"), Gg = seasonPick("#8ea656", "#94a258", "#96944e", "#8f8c5a"), He = seasonPick("#6e5a44", "#8e5f8a", "#7c5668", "#5e4a3c"), Br = seasonPick("#7f8a42", "#6a8a3e", "#ac6430", "#9a5c34"), Rk = rgb(tone("#aeaca4")), Pt = rgb(tone("#4e4434"));
    relief(g, { h: ht, grass: 1.0, eye: 1, z0: z0, z1: 95, haze: 66, top: topY, bottom: bottom, col: function (X, Z, h, sl, li, out, xp, zp) {
      var a = fbm(X * 0.16 + 3, Z * 0.13, 4), b = fbm(X * 0.22 + 21, Z * 0.2 + 4, 4), fine = vnoise(X * 6, Z * 3.4), t = 0.9 + fine * 0.2, wet = smooth((0.4 - vnoise(X * 0.11, Z * 0.11 + 30)) * 5) * (h < 0.4 ? 1 : 0.3);
      set3(out, Gr, t); lerp3(out, Gg, smooth((b - 0.4) * 4) * 0.8); lerp3(out, Pt, wet * 0.3);
      lerp3(out, He, smooth((a + (vnoise(X * 2.3 + 40, Z * 2.3) - 0.5) * 0.14 - 0.53) * 11) * (0.72 + fine * 0.3)); // ragged edges, like real heather patches lerp3(out, Br, smooth((b - 0.6) * 10) * smooth((sl - 0.02) * 14) * 0.85);
      if (vnoise(X * 3.1, Z * 2.6) > 0.93 && b < 0.5) set3(out, Rk, 0.85 + fine * 0.3); // boulders in the grass
    } });
    var tops = []; for (i = 0; i < 260; i++) { var Z = 24 + (i % 20) * 1.7, X = ((i * 0.618) % 1 - 0.5) * W / (500 * u) * Z * 0.92; tops.push([ht(X, Z), X, Z]); }
    tops.sort(function (a, b) { return b[0] / b[2] * 3 + b[0] - a[0] / a[2] * 3 - a[0]; }); var done = [];
    tops.forEach(function (t) { if (done.length >= (wide ? 3 : 2)) return; var p = spot.at(t[1], t[2], 1); if (!p.seen || p.y > hz - 4 * u) return; if (done.some(function (q) { return Math.abs(q - p.x) < W * 0.26; })) return; done.push(p.x); tor(g, p.x, p.y + 1.6 * u, p.s * 0.044); });
    var tr = []; for (i = 0; i <= 44; i++) tr.push([-2.2 + i * 0.13 + Math.sin(i * 0.24) * 1.1, z0 + 0.3 + i * 0.52]); groundLine(g, tr, airAt("#c2b69a", 14, z0, 66), 0.2, 0.4); // a track over the hill
    var st = []; for (i = 0; i <= 50; i++) st.push([2.8 + Math.sin(i * 0.4) * 0.5 + Math.sin(i * 0.17) * 0.9 - i * 0.02, z0 + 0.2 + i * 0.27]); groundLine(g, st, airAt("#6e6248", 10, z0, 66), 0.4, 0.4); groundLine(g, st, rgba(pal.sky[2], scene.night ? 0.5 : 0.85), 0.26, 0.3);
    // 1.15: dry-stone walls: an old newtake wall across the slope and another climbing it, stone by stone where near enough
    function wz(X) { return 18.4 + Math.sin(X * 0.42) * 1.5 + X * 0.12; }
    var wx = W / (1000 * u) * 24, wl = [], wl2 = []; for (i = 0; i <= 110; i++) { var wX = -wx + i * wx / 55; wl.push([wX, wz(wX)]); }
    for (i = 0; i <= 50; i++) wl2.push([-3.2 - i * 0.05 + Math.sin(i * 0.2) * 0.35, wz(-3.2) + i * 0.38]);
    groundPlants(g, { n: wide ? 2600 : 1600, z0: z0 * 4.2, z1: 48, sd: 141, haze: 66, zh: z0, size: 1.1, cols: { tuft: [seasonPick("#7f8f4a", "#8a9450", "#9a8a4a", "#8a8058"), seasonPick("#c8c08a", "#d2c68e", "#d0b070", "#c4b48c")], bush: [seasonPick("#5e4c3e", "#6c4a66", "#6c4a58", "#4e4036"), seasonPick("#7e6a56", "#8e6488", "#8a6474", "#6a5848"), scene.season === "summer" ? rgb(tone("#b07ab0")) : null], rock: [rgb(tone("#9a988e")), rgb(tone("#cfccc2"))] },
      kind: function (X, Z, r) { if (ht(X, Z) > 3.2) return null; var hea = smooth((fbm(X * 0.16 + 3, Z * 0.13, 4) + (vnoise(X * 2.3 + 40, Z * 2.3) - 0.5) * 0.14 - 0.53) * 11) > 0.5; return r < 0.06 ? "rock" : hea ? (r < 0.8 ? "bush" : null) : r < 0.65 ? "tuft" : null; } });
    drystone(g, wl2, z0, 66, 0.15); drystone(g, wl, z0, 66, 0.15);
    // 1.15: thousands of grass tussocks and heather clumps, each its real size for how far away it is, so the moor has depth
    var tg = [seasonPick("#7f8f4a", "#8a9450", "#9a8a4a", "#8a8058"), seasonPick("#c8c08a", "#d2c68e", "#d0b070", "#c4b48c")], th = [seasonPick("#5e4c3e", "#7c4f78", "#6c4a58", "#4e4036"), seasonPick("#7e6a56", "#a676a0", "#8a6474", "#6a5848")];
    var sunL = spot.sunX == null || spot.sunX >= W / 2 ? 1 : -1;
    scatter(wide ? 2600 : 1700, z0 + 0.3, z0 * 4.5, 133, function (X, Z, r) { return ht(X, Z) < 3; }, function (p, X, Z, r) {
      var hgt = p.s * (0.11 + r * 0.1); if (hgt < 1) return;
      var fog = 0.8 * (1 - Math.exp(-Math.max(0, Z - z0) / 66)), sky = rgb(pal.sky[2]);
      function c3(a, f) { return "rgb(" + Math.round(a[0] + (sky[0] - a[0]) * fog * f) + "," + Math.round(a[1] + (sky[1] - a[1]) * fog * f) + "," + Math.round(a[2] + (sky[2] - a[2]) * fog * f) + ")"; }
      var hea = smooth((fbm(X * 0.16 + 3, Z * 0.13, 4) + (vnoise(X * 2.3 + 40, Z * 2.3) - 0.5) * 0.14 - 0.53) * 11) > 0.5;
      if (hea) { // a heather bush: a few rounded sprigs, dark below, flowering where the sun catches the top
        var nd = 4 + Math.floor(r * 3);
        g.fillStyle = c3(th[0], 1); g.beginPath();
        for (var j = 0; j < nd; j++) { var ox = (Math.sin(j * 2.4 + r * 50) * 0.55) * hgt, oy = -hgt * (0.15 + 0.2 * Math.abs(Math.cos(j * 1.7 + r * 30))), rr2 = hgt * (0.28 + 0.12 * Math.sin(j * 3.3 + r * 9) ); g.moveTo(p.x + ox + rr2, p.y + oy); g.ellipse(p.x + ox, p.y + oy, rr2, rr2 * 0.7, 0, 0, 6.283); }
        g.fill();
        g.fillStyle = c3(th[1], 1); g.beginPath();
        for (j = 0; j < nd * 3; j++) { var fx = p.x + (Math.sin(j * 5.1 + r * 70) * 0.6 + sunL * 0.12) * hgt, fy = p.y - hgt * (0.3 + 0.25 * Math.abs(Math.sin(j * 2.9 + r * 11))), fr = Math.max(0.35, hgt * 0.08); g.moveTo(fx + fr, fy); g.arc(fx, fy, fr, 0, 6.283); }
        g.fill();
      } else { // a tussock of moor grass: a dark green base and pale straw blades fanning out
        var k = 5 + Math.floor(r * 4), lw = Math.max(0.45, hgt * 0.07);
        g.fillStyle = c3(tg[0], 1); g.beginPath(); g.ellipse(p.x, p.y - hgt * 0.12, hgt * 0.45, hgt * 0.18, 0, 0, 6.283); g.fill();
        g.lineWidth = lw; g.lineCap = "round";
        for (var j = 0; j < k; j++) {
          var an = -Math.PI / 2 + (j / (k - 1) - 0.5) * 1.5 + Math.sin(j * 7.1 + r * 40) * 0.15, ln = hgt * (0.65 + ((j * 37 + Math.floor(r * 97)) % 10) / 28);
          g.strokeStyle = c3(j % 2 ? tg[1] : tg[0], 1); g.beginPath(); g.moveTo(p.x + (j - k / 2) * lw * 0.5, p.y); g.quadraticCurveTo(p.x + Math.cos(an) * ln * 0.4, p.y + Math.sin(an) * ln * 0.6, p.x + Math.cos(an) * ln, p.y + Math.sin(an) * ln * 0.9 + (Math.abs(an + Math.PI / 2) > 0.5 ? hgt * 0.15 : 0)); g.stroke();
        }
      }
    });
    var tc = scene.season === "winter" ? ["#5e5248"] : scene.season === "autumn" ? ["#8a6a34", "#7a6e3a"] : ["#4e6a38", "#5a763e"];
    scatter(120, z0, 40, 41, function (X, Z, r) { return ht(X, Z) < 1.4 && r < 0.3; }, function (p, X, Z, r) { farTree(g, p.x, p.y + 0.4, p.s * 0.012 * (0.7 + r), airAt(tc[Math.floor(r * 91) % tc.length], Z, z0, 60)); });
    scatter(46, z0 + 0.6, 26, 87, function (X, Z, r) { return r < 0.7; }, function (p, X, Z, r) { if (r < 0.14) sheep(g, p.x, p.y, p.s * 0.012, true); else sheep(g, p.x, p.y, clamp(p.s * 0.0085, 0.26, 1.2)); }); // sheep and a few ponies
    endFar(o, g, topY);
  }
  // the downs: smooth chalk hills with big fields, hedges, beech clumps and a village in the valley
  function farChalk() {
    var o = hiLayer(), g = o.g, bottom = crest + H * 0.08, z0 = 500 * u / (bottom - hz), topY = hz - 64 * u, fo = {}, i, fc = fieldCols().map(rgb);
    blueRange(g, H * 0.035, 4.4);
    function ht(X, Z) { var n = vnoise(X * 0.055 + 2.6, Z * 0.05 + 6.1) * 0.7 + vnoise(X * 0.12 + 1, Z * 0.11) * 0.3, Zc = Z - X * 0.18, up = smooth((Zc - 15) / 26); return up * (1.4 + n * 3.4) - 0.2 * smooth((Zc - 8.5) / 4) * (1 - up) + (n - 0.5) * 0.45; }
    var Hd = rgb(tone(scene.season === "winter" ? "#5c5442" : scene.season === "autumn" ? "#6a6636" : "#476a38")), Tf = seasonPick("#9cc464", "#a9c26c", "#a8ae66", "#98a26e"), Ck = rgb(tone("#f1ece0"));
    relief(g, { h: ht, eye: 1, z0: z0, z1: 80, haze: 74, top: topY, bottom: bottom, col: function (X, Z, h, sl, li, out, xp, zp) {
      var fine = vnoise(X * 5, Z * 3), open = smooth((h - 2.3 + (vnoise(X * 0.16 + 8, Z * 0.16) - 0.5)) * 2.4) * 0.92;
      fieldAt(X, Z, 3.7, 3.1, xp, zp, 0.06, fo);
      if (fo.e < 1 && open < 0.6) { set3(out, Hd, 0.8 + fine * 0.4); return; }
      var i2 = Math.floor(fo.r * fc.length * 0.999), t = 0.97 + fine * 0.06 - (fo.e < 2.2 ? 0.07 : 0); if (i2 >= 2 && zp < 0.4) t += Math.sin((fo.u * 3.7) * 46) * 0.022; // the lines of the drill
      set3(out, fc[i2], t); if (open > 0) lerp3(out, Tf, open);
      if (sl > 0.5 && vnoise(X * 0.8, Z * 0.8) > 0.8) lerp3(out, Ck, 0.7); // bare chalk
    } });
    var pth = []; for (i = 0; i <= 50; i++) pth.push([1.2 + i * 0.09 + Math.sin(i * 0.2) * 0.7, 13 + i * 0.52]); groundLine(g, pth, airAt("#f4f0e4", 20, z0, 74), 0.12, 0.6);
    var tc = treeCols();
    scatter(1500, z0, 60, 77, function (X, Z, r) { var h = ht(X, Z); fieldAt(X, Z, 3.7, 3.1, 0, 0, 0.13, fo); return h > 3.4 ? false : fo.e < 1 ? r < 0.4 : fo.r < 0.09 ? r < 0.9 : r < 0.006; }, function (p, X, Z, r) { farTree(g, p.x, p.y + 0.4, clamp(p.s * 0.0172 * (0.7 + (r * 37 % 1) * 0.6), 0.16, 1.6), airAt(tc[Math.floor(r * 91) % tc.length], Z, z0, 60)); });
    [[-0.27, 38], [0.12, 41], [0.36, 36]].forEach(function (c, k) { var X = c[0] * W / (500 * u) * c[1]; for (i = 0; i < 9; i++) { var p = spot.at(X + (i - 4) * 0.34, c[1] + (i % 3) * 0.3, 1); if (p.seen) farTree(g, p.x, p.y + 0.5, p.s * 0.022 * (0.8 + (i % 4) * 0.12), airAt(tc[k % tc.length], c[1], z0, 74)); } }); // beeches on the brow
    var vx = wide ? 0.7 : 0.9, vp = spot.at(vx, 15.4, 1); church(g, vp.x, vp.y + 1, vp.s * 0.0145, true);
    [[-1.3, 15.8, "#e6dcc6"], [-0.3, 14.6, "#b98468"], [1.9, 15.9, "#efe6d4"], [2.8, 14.9, "#c09a80"], [-2.3, 14.7, "#e9e0cc"]].forEach(function (b) { var p = spot.at(vx + b[0], b[1], 1); farTree(g, p.x + p.s * 0.2, p.y, p.s * 0.018, tone(tc[0])); cottage(g, p.x, p.y + 1, p.s * 0.0125, b[2]); });
    scatter(80, z0 + 0.7, 30, 87, function (X, Z, r) { fieldAt(X, Z, 3.7, 3.1, 0, 0, 0.2, fo); return fo.r < 0.38 && fo.e > 1.3; }, function (p, X, Z, r) { sheep(g, p.x, p.y, clamp(p.s * (r < 0.3 ? 0.0105 : 0.0085), 0.24, 1.3), r < 0.3); });
    if (scene.season === "summer" || scene.season === "autumn") scatter(120, z0 + 0.5, 24, 91, function (X, Z, r) { fieldAt(X, Z, 3.7, 3.1, 0, 0, 0.3, fo); return fo.r > 0.62 && fo.e > 1.4 && r < 0.45; }, function (p) { bale(g, p.x, p.y, clamp(p.s * 0.0085, 0.2, 1.1)); });
    endFar(o, g, topY);
  }
  function bale(g, x, y, q) { var c = tone("#d8b868"); g.fillStyle = "rgba(40,34,16,.3)"; g.beginPath(); g.ellipse(x + 0.6 * q, y, 3 * q, 0.6 * q, 0, 0, 6.283); g.fill(); g.fillStyle = shadeH(c, -0.1); g.fillRect(x - 0.6 * q, y - 3.2 * q, 3.2 * q, 3.2 * q); g.fillStyle = shadeH(c, 0.12); g.beginPath(); g.ellipse(x - 0.6 * q, y - 1.6 * q, 1.35 * q, 1.65 * q, 0, 0, 6.283); g.fill(); }
  // the mountains: a lake in a deep valley, bracken and grass on the lower slopes, crags and scree above
  function farFells() {
    var o = hiLayer(), g = o.g, bottom = crest + H * 0.08, z0 = 500 * u / (bottom - hz), topY = Math.max(0, hz - (wide ? 230 : 118) * u), i, s = scene.season, snowy = scene.kind === "snow";
    function mid(Z) { return (Z - 12) * 0.045 + Math.sin(Z * 0.09) * 1.4; }
    function ridge(X, Z) { var a = 0, f = 1, m = 0.5, w = 1; for (var k = 0; k < 5; k++) { var n = 1 - Math.sqrt(Math.pow(2 * vnoise(X * f + k * 7.7, Z * f + k * 3.1) - 1, 2) + 0.012); n = n * (0.45 + 0.55 * n) * w; a += n * m; w = clamp(n * 1.5, 0, 1); f *= 2.05; m *= 0.4; } return a; }
    function ht(X, Z) {
      var side = Math.abs(X - mid(Z)) - (3.6 + 2.2 * vnoise(Z * 0.14, X > 0 ? 3 : 8)) * (Z < 40 ? 1 : 1), sd = smooth(side / 13), end = smooth((Z - 37) / 26), m = 1 - (1 - sd) * (1 - end), near = smooth((Z - 10.2) / 3.4);
      var lft = smooth((mid(Z) - X - 2) / 6); // 1.15: the near (left) fellside gets its own crags and gullies, like the far side
      return -0.1 * near + (1 - near) * (0.02 + 0.22 * vnoise(X * 0.3, Z * 0.4)) + m * (2 + 10.4 * ridge(X * 0.052 + 1.3, Z * 0.05 + 2.4)) * (0.35 + 0.65 * smooth(Z / 30)) + (m > 0.04 ? (vnoise(X * 1.3, Z * 1.3) - 0.5) * 0.3 * Math.min(1, m * 3) + lft * m * 2.9 * (ridge(X * 0.23 + 7.3, Z * 0.2 + 1.1) - 0.3) * smooth((Z - 11) / 8) : 0);
    }
    var Gr = seasonPick("#86aa52", "#86a850", "#9aa052", "#94985e"), Bk = seasonPick("#9a9456", "#7f9a48", "#a8703a", "#9c6a42"), Hi = seasonPick("#9a9a66", "#98a062", "#a2925c", "#9a8f66"), Rk = rgb(tone("#92908e")), Rd = rgb(tone("#5e5c60")), Sr = rgb(tone("#a7a29a")), Sn = rgb(scene.night ? "#8796ae" : "#fafcff"), Wl = rgb(tone("#a5a298")), Wd = rgb(tone("#34502f")), fo = {}, line = snowy ? 0.4 : s === "winter" ? 4.6 : s === "spring" ? 8.6 : 99;
    relief(g, { h: ht, eye: 1, z0: z0, z1: 118, step: 0.009, haze: 88, relief: 1.15, top: topY, bottom: bottom, water: -0.06, grass: 0.85, grassAt: function (X, Z, h) { return Z < 15 ? 1 - smooth((h - 0.25) * 4) : 0; }, waterCol: tone(mixH(pal.water[1], "#3e5a66", scene.night ? 0.2 : 0.5)), snow: snowy, col: function (X, Z, h, sl, li, out, xp, zp) {
      var fine = vnoise(X * 4.5, Z * 3.2 + h * 3), n = fbm(X * 0.28 + 5, Z * 0.28 + h * 0.2, 4), t = 0.92 + fine * 0.16;
      if (Z < 13.5) { fieldAt(X, Z, 2.3, 1.7, xp, zp, 0.034, fo); if (fo.e < 1) { set3(out, Wl, 0.86 + fine * 0.24); return; } }
      set3(out, Gr, t); lerp3(out, Bk, smooth((h - 0.35 + (n - 0.5) * 3) * 1.1) * 0.9); lerp3(out, Hi, smooth((h - 3.2 + (n - 0.5) * 4) * 0.5));
      if (h > 0.05 && h < 1.5 && n < 0.43) lerp3(out, Wd, 0.8 * smooth((0.43 - n) * 16)); // oakwoods along the shore
      var rock = smooth((sl - 0.84 + (n - 0.5) * 1.8 + clamp((h - 3) * 0.05, -0.1, 0.35)) * 2.4) * smooth((h - 1.1) * 0.9);
      if (rock > 0) { var cr = vnoise(X * 2.6 + h * 0.8, h * 2.2 + Z * 0.7), rc = [Rd[0] + (Rk[0] - Rd[0]) * cr, Rd[1] + (Rk[1] - Rd[1]) * cr, Rd[2] + (Rk[2] - Rd[2]) * cr]; lerp3(out, rc, rock * (0.75 + fine * 0.25)); }
      else if (sl > 0.6 && n > 0.57 && h > 1.6) lerp3(out, Sr, smooth((n - 0.57) * 14) * 0.6); // scree
      if (h > line - 2) { var sc = smooth((h - line + (n - 0.5) * 3.4) * 0.9) * (1 - 0.8 * smooth((sl - 1.15 + (fine - 0.5) * 0.5) * 1.8)); lerp3(out, Sn, sc); }
    } });
    var f = [[-1, 0]]; f = []; var fz = 44, fx = mid(44) + (wide ? -7 : -4.6); for (i = 0; i < 16; i++) { var zz = 60 - i * 1.25; f.push([fx + Math.sin(i * 0.5) * 0.22, zz]); } // a beck tumbling down the fellside
    var pts = f.map(function (q) { return spot.at(q[0], q[1], 1); }).filter(function (p) { return p.seen && p.h > 0.1; }); spot.fall = null;
    if (pts.length > 3) { spot.fall = pts.map(function (p) { return [p.x, p.y]; }); g.strokeStyle = scene.night ? "rgba(170,186,214,.5)" : "rgba(255,255,255,.8)"; g.lineCap = "round"; for (i = 1; i < pts.length; i++) { g.lineWidth = Math.max(0.5, pts[i].s * 0.055); g.beginPath(); g.moveTo(pts[i - 1].x, pts[i - 1].y); g.lineTo(pts[i].x, pts[i].y); g.stroke(); } }
    var tc = treeCols();
    scatter(900, z0, 44, 23, function (X, Z, r) { var h = ht(X, Z); if (h < 0) return false; var n = fbm(X * 0.28 + 5, Z * 0.28 + h * 0.2, 4); return Z < 13 ? r < 0.05 : h < 1.7 && n < 0.45 ? r < 0.9 : h < 0.5 ? r < 0.3 : false; }, function (p, X, Z, r) { var con = r * 53 % 1 < 0.32; farTree(g, p.x, p.y + 0.4, clamp(p.s * (con ? 0.0135 : 0.016) * (0.7 + (r * 37 % 1) * 0.6), 0.16, 1.5), airAt(con ? "#33502f" : tc[Math.floor(r * 91) % tc.length], Z, z0, 70), con); });
    // 1.15: the valley floor: tussocks, rushes by the water, bracken, gorse and boulders, each its true size
    var vpc = { tuft: [seasonPick("#5e8236", "#5c8034", "#7a7a3a", "#6c6c44"), seasonPick("#a6c462", "#aac060", "#c4b064", "#aaa476")], rush: [rgb(tone("#3e5a2a")), rgb(tone("#7e9a48"))], fern: [seasonPick("#4e7a32", "#3e6a2c", "#8a4a24", "#6e4a30"), seasonPick("#86b04c", "#74a244", "#c8803a", "#a06c42")], bush: [rgb(tone("#3e5a2c")), rgb(tone("#5e7e3c")), s === "winter" ? null : rgb(tone("#f0c830"))], rock: [rgb(tone("#7a7876")), rgb(tone("#b4b2ac"))] };
    groundPlants(g, { n: wide ? 1800 : 1100, z0: z0 + 0.15, z1: 14, sd: 311, cols: vpc, haze: 88, zh: z0, size: 0.85, kind: function (X, Z, r) { var h = ht(X, Z); if (h < -0.04 || h > 0.6) return null; fieldAt(X, Z, 2.3, 1.7, 0, 0, 0.034, fo); if (fo.e < 1.4) return null; var n = vnoise(X * 0.4 + 3, Z * 0.4); return r < 0.05 ? "rock" : h < 0.06 && r < 0.4 ? "rush" : r < 0.1 && n > 0.5 ? "bush" : n > 0.58 && r < 0.6 ? "fern" : r < 0.55 ? "tuft" : null; } });
    groundPlants(g, { n: wide ? 2600 : 1700, z0: 14, z1: 46, sd: 313, cols: vpc, haze: 88, zh: z0, size: 1.5, kind: function (X, Z, r) { if (X > mid(Z) - 2) return null; var h = ht(X, Z); if (h < 0.25 || h > 9) return null; var n = vnoise(X * 0.35 + 13, Z * 0.3); return n > 0.6 ? (r < 0.55 ? "rock" : null) : n < 0.42 ? (r < 0.7 ? "fern" : null) : r < 0.08 ? "rock" : r < 0.5 ? "tuft" : null; } }); // outcrops, bracken and rough grass up the near fellside
    scatter(70, z0 + 0.5, 12, 87, function (X, Z, r) { return ht(X, Z) > 0.03 && r < 0.6; }, function (p) { sheep(g, p.x, p.y, clamp(p.s * 0.0085, 0.3, 1.3)); });
    var fm = spot.at(wide ? -4 : -1.9, 9.4, 1); [-1, 0, 1].forEach(function (e) { farTree(g, fm.x + e * 11 * u, fm.y - 0.6 * u, (1 + e * 0.14) * u, tone(tc[0])); }); cottage(g, fm.x, fm.y + 1.6 * u, fm.s * 0.0135, "#eeeae0"); // a white farm by the lake
    endFar(o, g, topY);
  }
  // the forest: hill behind hill of tree tops, bluer as they go back, over a glade edged with trees
  function farWood() {
    var o = hiLayer(), g = o.g, bottom = crest + H * 0.08, z0 = 500 * u / (bottom - hz), topY = hz - 74 * u, s = scene.season;
    function land(X, Z) { var n = fbm(X * 0.036 + 1.4, Z * 0.04 + 8.8, 3); return smooth((Z - 12) / 34) * (0.6 + n * 5.2) + (n - 0.5) * 0.4; }
    function crown(X, Z, sz) { var a = X / sz + (Math.floor(Z / sz) % 2) * 0.5, b = Z / sz, ca = Math.floor(a), cb = Math.floor(b), jx = hash(ca * 3, cb * 5) - 0.5, dx = a - ca - 0.5 - jx * 0.4, dz = b - cb - 0.5 - (hash(ca, cb * 7) - 0.5) * 0.4; return { r: Math.max(0, 1 - (dx * dx + dz * dz) * 3.4), k: hash(ca * 7 + 1, cb * 11 + 3), c: hash(ca * 5 + 2, cb * 3 + 8) }; }
    function ht(X, Z) { var e = smooth((Z - 14.5 + (vnoise(X * 0.35, 4) - 0.5) * 5) / 1.2); if (!e) return land(X, Z); var c = crown(X, Z, 0.34); return land(X, Z) + e * (0.13 + 0.17 * Math.sqrt(c.r) * (0.7 + 0.6 * c.k) + (vnoise(X * 11, Z * 11) - 0.5) * 0.03); }
    var pc = (s === "autumn" ? ["#a8682a", "#c48a30", "#8a5428", "#7a7034", "#3a5836", "#c27a2c"] : s === "winter" ? ["#75655c", "#6a5b54", "#806f64", "#3a5638", "#2f4a34"] : s === "spring" ? ["#7cae48", "#66983e", "#92bf58", "#44703a", "#5a8c3e"] : ["#4e7e3a", "#43702f", "#5d8c42", "#335c33", "#3d6a38"]).map(function (c) { return rgb(tone(c)); }), Gl = seasonPick("#92bc58", "#94ae58", "#a89c54", "#968e60"), Fe = seasonPick("#7a9a44", "#5e8a3c", "#a4642e", "#8e5c36");
    function glade(X, Z) { return smooth((Z - 14.5 + (vnoise(X * 0.35, 4) - 0.5) * 5) / 1.2); }
    relief(g, { h: ht, eye: 1, z0: z0, z1: 90, step: 0.008, haze: 50, relief: 0.62, top: topY, bottom: bottom, grass: 0.9, grassAt: function (X, Z) { return 1 - smooth((glade(X, Z) - 0.15) * 4); }, col: function (X, Z, h, sl, li, out) {
      var e = smooth((Z - 14.5 + (vnoise(X * 0.35, 4) - 0.5) * 5) / 1.2), fine = vnoise(X * 7, Z * 5);
      if (e < 0.1) { var b = fbm(X * 0.5, Z * 0.5, 3); set3(out, Gl, 0.9 + fine * 0.18); lerp3(out, Fe, smooth((b - 0.5) * 7) * 0.32); return; } // 1.15: the bracken is now real plants (below), only a hint of it in the colour
      var c = crown(X, Z, 0.34), stand = vnoise(X * 0.13 + 6, Z * 0.13), n = pc.length, ix = stand > 0.66 ? n - 1 - Math.floor(c.c * 1.99) % 2 : Math.floor(c.c * (n - 1) * 0.999), t = 0.66 + 0.4 * c.r + (fine - 0.5) * 0.2; set3(out, pc[ix], t);
    } });
    var lf = treeCols(), k; // the glade's edge: trees in ranks, taller as they come nearer
    // 1.15: the glade floor gets tussocks, bracken, a few hawthorns and stones, drawn between the ranks of trees so each stands in its place
    var gpc = { tuft: [seasonPick("#5f8a3a", "#5e843a", "#7e7a40", "#6e6c4a"), seasonPick("#a8c868", "#b0c46a", "#c0b06a", "#a8a07a")], fern: [rgb(tone(mixH(s === "autumn" || s === "winter" ? "#7a4a26" : "#3e6a2e", "#000000", 0))), seasonPick("#7aa648", "#6e9a40", "#c47a36", "#a06a40")], bush: [seasonPick("#3e6232", "#3a5c30", "#7a5a2e", "#5a4c40"), seasonPick("#5e8a44", "#557e3e", "#a07a3a", "#706050"), s === "spring" ? rgb("#f4f0e8") : s === "autumn" ? rgb(tone("#b02a20")) : null], rock: [rgb(tone("#8a8880")), rgb(tone("#bcbab2"))] };
    function gk(X, Z, r) { if (glade(X, Z) > 0.3) return null; var b = fbm(X * 0.5, Z * 0.5, 3); return r < 0.04 ? "rock" : r < 0.09 ? "bush" : b > 0.52 && r < 0.75 ? "fern" : r < 0.62 ? "tuft" : null; }
    var gTop = 15.2;
    [[13.6, 46, 0.0225], [11.2, 24, 0.0235], [8.8, 12, 0.0245]].forEach(function (r, j) {
      groundPlants(g, { n: Math.round((wide ? 1500 : 900) * Math.log(gTop / (r[0] + 0.7)) / Math.log(15.2 / z0)), z0: r[0] + 0.7, z1: gTop, sd: 301 + j, kind: gk, cols: gpc, haze: 50, zh: z0, size: 0.9 }); gTop = r[0] + 0.7;
      seed = 13 + j; var n = Math.round(r[1] * (wide ? 1.7 : 1)); for (k = 0; k < n; k++) { var X = ((k + rnd()) / n - 0.5) * 1.06 * W / (500 * u) * r[0], fx = X * 500 * u / r[0] / W + 0.5, r2 = rnd(); if (j && Math.abs(fx - (wide ? 0.46 : 0.6)) < (j === 1 ? 0.13 : 0.24)) continue; var p = spot.at(X, r[0] + rnd() * 1.4, 0), con = r2 < 0.34; g.fillStyle = "rgba(20,34,16," + (scene.night ? 0.12 : 0.22) + ")"; g.beginPath(); g.ellipse(p.x - 0.8 * p.s * r[2], p.y + 0.8, p.s * r[2] * 4.2, Math.max(0.6, p.s * r[2] * 0.9), 0, 0, 6.283); g.fill(); farTree(g, p.x, p.y + 0.5, p.s * r[2] * (0.75 + rnd() * 0.5) * (con ? 0.95 : 1), airAt(con ? "#33532f" : lf[k % lf.length], r[0], z0, 60), con); }
      if (j < 2) veil2(g, hz + 500 * u / r[0] - 20 * u, hz + 500 * u / r[0] + 8 * u, j ? 0.07 : 0.14);
    });
    groundPlants(g, { n: Math.round((wide ? 1500 : 900) * Math.log(gTop / z0) / Math.log(15.2 / z0)), z0: z0, z1: gTop, sd: 309, kind: gk, cols: gpc, haze: 50, zh: z0, size: 0.9 });
    endFar(o, g, topY);
  }
  function veil2(g, y0, y1, a) { var v = g.createLinearGradient(0, y0, 0, y1); v.addColorStop(0, rgba(pal.sky[2], 0)); v.addColorStop(0.6, rgba(pal.sky[2], a)); v.addColorStop(1, rgba(pal.sky[2], 0)); g.fillStyle = v; g.fillRect(0, y0, W, y1 - y0); } // mist lying between the trees
  // the coast: headland behind headland, turf above, broken rock below, and the open sea
  function farCoast() {
    var o = hiLayer(), g = o.g, bottom = crest + H * 0.05, cliffs = scene.land === "cliffs", E = cliffs ? 2.1 : 0.9, z0 = 500 * u * E / (bottom - hz), topY = hz - 40 * u, i;
    paintSea(g, bottom);
    var hw = W / (500 * u) / 2; // half the width of the view for each unit of distance
    function edge(Z) { var b = cliffs ? -hw * Z * (wide ? 0.42 : 0.3) : -hw * Z * (wide ? 0.56 : 0.44); return b + (cliffs ? 5.6 : 4.4) * (Math.pow(1 - Math.abs(2 * vnoise(Z * (cliffs ? 0.062 : 0.05) + (cliffs ? 2.2 : 5.3), 1.7) - 1), 1.5) - 0.5) * Math.min(1, Z / 26) - (Z < (cliffs ? 17 : 30) ? (cliffs ? 17 - Z : 30 - Z) * (wide ? 2.6 : 0.9) : 0); }
    var stX = hw * (wide ? -0.16 : 0.16) * 30, stk = cliffs ? [[stX, 30, 0.5, 1.5], [stX + 1.3, 31.5, 0.32, 0.8], [stX - 1.5, 29, 0.36, 0.42]] : [];
    function ht(X, Z) {
      var e = edge(Z) - X + (fbm(X * 0.9 + 3, Z * 0.9, 3) - 0.5) * 2 + (vnoise(X * 3.4, Z * 3.4) - 0.5) * 0.35, h = 0, k, pl = (cliffs ? 1.75 : 1.5) + (vnoise(X * 0.1, Z * 0.1) - 0.5) * 1.1 + clamp(e * 0.05, 0, 0.9);
      if (e > 0) { h = pl * (0.62 * smooth(e / 0.75) + 0.2 * smooth((e - 0.7) / 0.7) + 0.18 * smooth((e - 1.3) / 1.6)); } else if (e > -0.75) h = Math.max(0, (vnoise(X * 2.7, Z * 2.7) - 0.6) * 0.5 * (1 + e / 0.75)); // rocks awash at the foot
      for (k = 0; k < stk.length; k++) { var q = stk[k], dx = X - q[0] + (vnoise(X * 5, Z * 5) - 0.5) * 0.2, dz = Z - q[1], r = Math.sqrt(dx * dx + dz * dz); if (r < q[2] * 1.3) h = Math.max(h, q[3] * smooth((q[2] * 1.25 - r) / (q[2] * 0.62)) * (0.86 + 0.24 * vnoise(X * 3, Z * 3))); }
      return h;
    }
    var Tf = seasonPick("#8fbc58", "#9ab45c", "#a49c5a", "#969a60"), Td = seasonPick("#6e9a46", "#76923f", "#8a7e44", "#7c7a4a"), Gz = rgb(tone("#c8b03a")), Rk = rgb(tone(cliffs ? "#8d8478" : "#a89a84")), Rd = rgb(tone("#4d4844")), Rl = rgb(tone(cliffs ? "#b5a990" : "#ccbd9f")), Wt = rgb(tone("#332f2e")), fo = {}, Wl = rgb(tone("#7e8a5a"));
    if (far2Land()) terrain(g, [{ top: only(rline(hz - H * 0.005, H * 0.016, 4, 9.1, 3), W * 0.66, W * 1.2, W * 0.07), depth: H * 0.02, haze: 0.6, bottom: hz + 1.2, tex: texSmooth(tone("#7c94a0"), 0.06) }], hz - H * 0.03, hz + 2);
    relief(g, { h: ht, eye: E, z0: z0, z1: 105, step: 0.0055, haze: 92, relief: 1.1, top: topY, bottom: bottom, sea: true, grass: cliffs ? 0.85 : 0, grassAt: function (X, Z, h, sl) { return h > 0.5 ? 1 - smooth((sl - 0.5) * 3) : 0; }, col: function (X, Z, h, sl, li, out, xp, zp) {
      var n = fbm(X * 0.8 + 5, Z * 0.8 + h, 4), fine = vnoise(X * 6 + h * 9, Z * 6 + h * 5), rock = smooth((sl - 0.72 + (n - 0.5) * 1.3) * 3);
      if (rock < 1) { set3(out, Tf, 0.92 + fine * 0.16); lerp3(out, Td, smooth((n - 0.42) * 6) * 0.8); if (h > 1.4 && sl < 0.35) { fieldAt(X, Z, 3, 2.6, xp, zp, 0.05, fo); if (fo.e < 1) lerp3(out, Wl, 0.7); } if (n > 0.64 && scene.season !== "winter" && cliffs) lerp3(out, Gz, 0.35); }
      if (rock > 0) { // beds of rock, tilted, with plants on the ledges and a dark wet foot
        var bed = vnoise(3.3, (h + X * 0.13 + Z * 0.04) * 7.5), cr = vnoise((X + Z * 0.6) * 4.2, h * 1.4), c = [Rk[0], Rk[1], Rk[2]]; lerp3(c, Rl, smooth((bed - 0.52) * 6) * 0.75); lerp3(c, Rd, smooth((0.42 - cr) * 6) * 0.72); if (n < 0.44 && h > 0.45) lerp3(c, Td, smooth((0.44 - n) * 13) * 0.62); if (h < 0.24) lerp3(c, Wt, 1 - h / 0.24 * 0.8);
        for (i = 0; i < 3; i++) out[i] += (c[i] * (0.88 + fine * 0.24) - out[i]) * rock;
      }
    } });
    function far2Land() { return !scene.fog; }
    var tc = treeCols(); // life on the land: a coast path, sheep, a farm set back in its fields, a lighthouse on the far point
    if (cliffs) { // 1.15: the cliff top: gorse in flower, cushions of thrift and tussocks over the turf
      var cpc = { tuft: [seasonPick("#5e8a3a", "#66883c", "#7e7a40", "#6e6e4a"), seasonPick("#acd06a", "#b6ca6c", "#c6b46a", "#acaa7c")], gorse: [rgb(tone("#3e5a2a")), rgb(tone("#5a7a38")), scene.season === "winter" ? rgb(tone("#c8a830")) : rgb(tone("#f4cc2c"))], thrift: [rgb(tone("#5a7a3e")), rgb(tone("#7a9a52")), scene.season === "spring" || scene.season === "summer" ? rgb(tone("#ec8ab4")) : null], rock: [rgb(tone("#8d8478")), rgb(tone("#c2b8a4"))] };
      groundPlants(g, { n: wide ? 1600 : 1000, z0: 16, z1: 75, sd: 317, cols: cpc, shape: { gorse: "bush", thrift: "bush" }, haze: 92, zh: z0, size: 0.75, kind: function (X, Z, r) { var e = edge(Z) - X; if (e < 0.9) return null; var h = ht(X, Z); if (h < 1.1) return null; var n = vnoise(X * 0.5 + 9, Z * 0.5); return r < 0.03 ? "rock" : n > 0.55 && r < 0.22 ? "gorse" : r < 0.3 ? "thrift" : r < 0.7 ? "tuft" : null; } });
    }
    if (cliffs) { var pa = []; for (i = 0; i < 40; i++) pa.push([edge(18 + i) - 3.2 + Math.sin(i * 0.5) * 0.3, 18 + i]); groundLine(g, pa, airAt("#cdbf9e", 30, z0, 92), 0.09, 0.6); }
    scatter(130, 18, 70, 87, function (X, Z, r) { return edge(Z) - X > 4 && r < 0.5; }, function (p) { sheep(g, p.x, p.y, clamp(p.s * 0.009, 0.24, 1)); });
    var bz = cliffs ? 27 : 46, bx = edge(bz) - (cliffs ? 6 : 7.5), bp = spot.at(bx, bz, 1); if (bp.seen && bp.x > -10 * u) { [-1, 1].forEach(function (e) { farTree(g, bp.x + e * bp.s * 0.3, bp.y, bp.s * 0.014, airAt(tc[0], bz, z0, 90)); }); cottage(g, bp.x, bp.y + 1, bp.s * 0.0125, "#f0ebe0"); }
    spot.chimney = null;
    var best = null; for (i = 34; i < 72; i++) { var tip = edge(i) - 2.6, q2 = spot.at(tip, i, 1); if (q2.seen && (!best || q2.x > best.x)) best = q2; }
    if (best) lighthouse(g, best.x, best.y + 2.4 * u, Math.max(0.42 * u, best.s * 0.036), false);
    // white water along the foot of the cliffs
    seed = 53; (spot.surfPts || []).forEach(function (p) { var k = clamp(p.s * 0.05, 0.35, 1.3), j; g.fillStyle = scene.night ? "rgba(190,202,226,.3)" : "rgba(255,255,255,.72)"; for (j = 0; j < 3; j++) { g.beginPath(); g.ellipse(p.x + (rnd() - 0.5) * 5 * k, p.y + (0.2 + rnd() * 1.8) * k, (1.4 + rnd() * 2.8) * k, (0.35 + rnd() * 0.55) * k, 0, 0, 6.283); g.fill(); } });
    spot.surf = []; spot.open0 = W * (cliffs ? (wide ? 0.5 : 0.64) : (wide ? 0.38 : 0.5)); spot.gull = [W * (cliffs ? 0.36 : 0.55), hz - H * (cliffs ? 0.05 : 0.05)];
    grain(g, 0, topY, W, bottom - topY, 0.015);
    spot.water = { y0: hz + 1, y1: bottom - 4 };
    L.far = o.c; L.farBand = [Math.max(0, topY - 30 * u), crest + H * 0.07];
  }

  function fieldCols() {
    var s = scene.season;
    var c = s === "spring" ? ["#8ccc5a", "#a2d066", "#7cb850", "#e8dc48", "#9ac85e"] : s === "summer" ? ["#8ab85c", "#9cc464", "#d8c470", "#e2cc7a", "#c8b462"] :
      s === "autumn" ? ["#8aa858", "#c8b47a", "#a89068", "#7a9a52", "#8a6a4c"] : ["#7e9a62", "#8aa66a", "#8a7058", "#6e8a58", "#76604c"];
    return c.map(function (x) { return tone(x); });
  }
  function farFlat() {
    var o = hiLayer(), g = o.g, fc = fieldCols(), hedge = tone("#4a5a3c");
    var r1 = rline(hz - H * 0.002, H * 0.012, 14, 3.3, 3);
    var ridges = [
      { top: r1, depth: H * 0.02, haze: 0.42, mist: 0.1, tex: texForest(scene.season === "autumn") },
      { top: function () { return hz + 1; }, depth: crest - hz, haze: 0.02, lit: 0, tex: texFields(fc, hedge, wide ? 7 : 5, 6, true) }
    ];
    var topY = bandTop(ridges, 50 * u);
    terrain(g, ridges, topY, crest + H * 0.08);
    // long straight drains catching the sky, poplar windbreaks, wind turbines and a church tower on the skyline
    g.strokeStyle = rgba(pal.sky[2], 0.5); g.lineWidth = 0.8;
    [0.3, 0.72].forEach(function (f) { g.beginPath(); g.moveTo(W * f, hz + 2); g.lineTo(W * (f - 0.5) * 3 + W * 0.5, crest + 20); g.stroke(); });
    seed = 17;
    var pc = tone(scene.season === "autumn" ? "#c8a43a" : scene.season === "winter" ? "#6a6058" : "#3e6a3a");
    for (var i = 0; i < 9; i++) { var px = W * (0.52 + i * 0.022); g.fillStyle = pc; g.beginPath(); g.ellipse(px, hz - 6 * u, 1.6 * u, 7 * u, 0, 0, 6.283); g.fill(); }
    for (i = 0; i < 4; i++) turbine(g, W * (0.06 + i * 0.09 + rnd() * 0.03), hz + 1, (0.5 + rnd() * 0.15) * u);
    church(g, W * (wide ? 0.82 : 0.86), hz + 2, 0.5 * u, false);
    barn(g, W * 0.49, hz + (crest - hz) * 0.36, 0.55 * u); seed = 29;
    for (i = 0; i < 18; i++) { var fxx = W * rnd(), fd = Math.pow(rnd(), 1.5); farTree(g, fxx, hz + 3 + fd * (crest - hz) * 0.5, (0.42 + fd * 0.6) * u, tone(treeCols()[i % 3])); }
    var lvl = function () { return hz; }; bales(g, lvl, 11, (crest - hz) * 0.3, (crest - hz) * 0.95, 0.8 * u); flock(g, lvl, W * 0.02, W * 0.4, (crest - hz) * 0.45, (crest - hz) * 0.8, 7, 0.8 * u, true, 97);
    cottage(g, W * 0.42, hz + (crest - hz) * 0.35, 0.7 * u, "#e8dccc");
    grain(g, 0, topY, W, crest - topY, 0.015);
    L.far = o.c; L.farBand = [topY, crest + H * 0.07];
  }
  /**
   * 1.15: a reed bed like the Norfolk Broads: thousands of thin reed stems, each with a feathery plume leaning downwind,
   * taller and further apart as they come nearer, drawn from the back to the front so the nearer ones stand in front.
   */
  function reedBed(g, y0, y1, n, sd) {
    var sv = seed, s = scene.season, L0 = [], i; seed = sd;
    var stem = [tone(s === "winter" ? "#b89a66" : s === "autumn" ? "#a8924e" : "#6f8c40"), tone(s === "winter" ? "#d2b886" : s === "autumn" ? "#c4a868" : "#8fa856"), tone(s === "winter" ? "#9a8050" : "#58703a")];
    var plume = [tone(s === "spring" ? "#b8a07a" : s === "winter" ? "#d8c8a8" : "#8a6a6a"), tone(s === "spring" ? "#cdb892" : s === "winter" ? "#ece0c4" : "#a8848a"), tone(s === "summer" ? "#6e5560" : "#c0a882")];
    var lean = (0.12 + windF() * 0.35) * (scene.wind ? 1 : 0.6);
    for (i = 0; i < n; i++) { var x = rnd() * W, a = y0(x), b = y1(x), y = a + (b - a) * Math.pow(rnd(), 0.85); L0.push([y, x, rnd(), rnd(), rnd()]); }
    L0.sort(function (p, q) { return p[0] - q[0]; });
    g.lineCap = "round";
    L0.forEach(function (t) {
      var y = t[0], x = t[1], k = clamp((y - hz) / (crest - hz), 0.05, 1.2), h = (3 + 15 * k) * u * (0.7 + t[2] * 0.6), lw = Math.max(0.35, (0.25 + 0.55 * k) * u), le = lean + (t[3] - 0.5) * 0.18, tx = x + le * h, ty = y - h;
      g.strokeStyle = stem[Math.floor(t[4] * 2.999)]; g.lineWidth = lw; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + le * h * 0.2, y - h * 0.6, tx, ty); g.stroke();
      if (h > 4 * u && t[3] > 0.25) { // a leaf off the stem
        g.lineWidth = lw * 0.9; g.beginPath(); g.moveTo(x + le * h * 0.1, y - h * 0.4); g.quadraticCurveTo(x + (le + 0.3) * h * 0.3, y - h * 0.55, x + (le + 0.5) * h * 0.45, y - h * 0.4); g.stroke();
      }
      if (t[2] > 0.2) { // the feathery plume, drooping downwind
        var pr = h * (0.09 + t[3] * 0.05), ang = -Math.PI / 2 + le * 1.6 + 0.5;
        g.fillStyle = plume[Math.floor(t[2] * 2.999)]; g.beginPath(); g.ellipse(tx + Math.cos(ang) * pr * 0.6, ty + Math.sin(ang) * pr * 0.6, pr, pr * 0.38, ang, 0, 6.283); g.fill();
      }
    });
    seed = sv;
  }
  function farWet() {
    var o = hiLayer(), g = o.g, s = scene.season;
    var r1 = rline(hz - H * 0.002, H * 0.014, 12, 5.1, 3);
    var reedC = [tone(s === "summer" ? "#8ea05a" : s === "spring" ? "#9ab060" : "#c8aa6e"), tone(s === "summer" ? "#a6b46a" : "#d8bc82"), tone("#7a8650")].map(rgb);
    // 1.15: the reed bed's ground colour: soft patches of different reeds and fine stems that get finer with distance (no hard stripes); the stems and plumes are drawn on top by reedBed
    var reeds = function (x, y, dep, v, out) { var k = clamp((y - hz) / (crest - hz), 0.08, 1), n = vnoise(x * 0.7 / u / k + 3, y * 0.12 / u / k), m = fbm(x * 0.02 / u, y * 0.08 / u, 2), mf = clamp(m * 1.7 - 0.2, 0, 0.999) * 2, i0 = Math.floor(mf), f = mf - i0, A = reedC[i0], B = reedC[i0 + 1], t = 0.84 + n * 0.22 + (fbm(x * 0.09 / u, y * 0.2 / u, 2) - 0.5) * 0.2; for (var c = 0; c < 3; c++) out[c] = (A[c] + (B[c] - A[c]) * f) * t; };
    var ridges = [
      { top: r1, depth: H * 0.02, haze: 0.42, mist: 0.1, tex: texForest(s === "autumn") },
      { top: function () { return hz + 1; }, depth: crest - hz, haze: 0.03, lit: 0, tex: reeds }
    ];
    var wt = function (x) { return hz + (crest - hz) * (0.16 + 0.04 * Math.sin(x / W * 3 + 2)); }, wb = function (x) { return hz + (crest - hz) * (0.5 + 0.06 * Math.sin(x / W * 5)); };
    var topY = bandTop(ridges, 46 * u);
    terrain(g, ridges, topY, crest + H * 0.08, { water: { top: wt, bottom: wb, col: tone(pal.water[1]), rip: 2 } });
    windpump(g, W * (wide ? 0.3 : 0.24), wt(W * 0.24) - 1, 0.75 * u);
    church(g, W * 0.8, hz + 1, 0.45 * u, false);
    seed = 47; for (var i = 0; i < 16; i++) { var ax = W * rnd(); farTree(g, ax, hz + 2.4 * u, (0.55 + rnd() * 0.5) * u, tone(treeCols()[i % 3])); }
    reedBed(g, function () { return hz + 2; }, function (x) { return wt(x) + 1; }, wide ? 1400 : 800, 209); reedClumps(g, wt, wide ? 14 : 7, 6 * u, 211); swan(g, W * 0.42, wt(W * 0.42) + (wb(W * 0.42) - wt(W * 0.42)) * 0.62, 1 * u, 1); swan(g, W * 0.46, wt(W * 0.46) + (wb(W * 0.46) - wt(W * 0.46)) * 0.7, 1.05 * u, 1);
    // a sailing boat on the broad, seen over the reeds
    var bx = W * (wide ? 0.55 : 0.62), by = wt(bx) + (wb(bx) - wt(bx)) * 0.4;
    g.fillStyle = tone(scene.night ? "#6a7080" : "#f8f6f0"); g.beginPath(); g.moveTo(bx, by - 2 * u); g.lineTo(bx, by - 22 * u); g.lineTo(bx + 11 * u, by - 3 * u); g.closePath(); g.fill();
    g.fillStyle = tone("#4a3a30"); g.fillRect(bx - 6 * u, by - 2 * u, 18 * u, 2.4 * u);
    grain(g, 0, topY, W, crest - topY, 0.015);
    reedBed(g, function (x) { return wb(x) - 1; }, function () { return crest + 4 * u; }, wide ? 3600 : 2000, 221); reedClumps(g, function (x) { return wb(x) + 2 * u; }, wide ? 16 : 8, 10 * u, 223); reedClumps(g, function (x) { return wb(x) + (crest - wb(x)) * 0.5; }, wide ? 16 : 8, 15 * u, 227);
    spot.water = { y0: wt(W / 2), y1: wb(W / 2) - 2 };
    L.far = o.c; L.farBand = [topY, crest + H * 0.07];
  }
  // =====================================================================================================
  // 1.12: towns and cities
  // You stand on a grassy hill in a park and look out over the place. Every building is drawn in two faces with its
  // own material, and every window is remembered: it comes on as it gets dark, goes on and off through the evening
  // (homes and offices keep different hours) and most are dark in the small hours, by the real clock.
  // =====================================================================================================
  var wins = [], winT = 0;
  /** 0 in full daylight to 1 at night, from the sun's real height; a dull day is a little dark too. */
  function darkness() {
    var d = smooth((0.06 - bodies().sun.alt) / 0.16);
    if (scene.night) return Math.max(d, 0.9);
    if (lowSun()) return Math.max(d, 0.4);
    return Math.max(d, scene.kind === "storm" ? 0.4 : grey() ? scene.kind === "cloud" ? 0.12 : 0.24 : 0);
  }
  /** The hour where the picture is: the phone's clock, or the sun's time when the place is far away. */
  function localHour() {
    var d = new Date(), lon = scene.lon;
    if (lon != null && Math.abs(-d.getTimezoneOffset() / 60 - lon / 15) > 2.6) return (d.getUTCHours() + d.getUTCMinutes() / 60 + lon / 15 + 48) % 24;
    return d.getHours() + d.getMinutes() / 60;
  }
  var HOURS = { // the share of windows that are lit at each hour after dark: homes, offices, shops
    h: [[0, 0.14], [1, 0.07], [4.5, 0.04], [6, 0.24], [7.5, 0.5], [9, 0.36], [15, 0.36], [17, 0.62], [19, 0.8], [21.5, 0.74], [22.5, 0.5], [23.3, 0.28], [24, 0.14]],
    o: [[0, 0.16], [5, 0.13], [7, 0.34], [8.5, 0.6], [16, 0.64], [18, 0.56], [19.5, 0.42], [21, 0.32], [24, 0.16]],
    s: [[0, 0.4], [6, 0.4], [7.5, 0.95], [22, 0.95], [23.5, 0.45], [24, 0.4]]
  };
  function litShare(kind, dark, hr) {
    var t = HOURS[kind], i = 1;
    while (i < t.length - 1 && t[i][0] < hr) i++;
    var a = t[i - 1], b = t[i];
    return (a[1] + (b[1] - a[1]) * clamp((hr - a[0]) / (b[0] - a[0]), 0, 1)) * (kind === "s" ? Math.max(0.35, dark) : dark);
  }
  /** A colour under this scene's light, seen through hz (0 to 1) of misty air; over a city at night the air glows. */
  function airy(hex, haze) { return mixH(tone(hex), spot.air || pal.sky[2], haze); }
  var LIGHTS = { h: ["#ffcb74", "#ffb95e", "#ffdc98", "#ffe9c0", "#ffc36a"], o: ["#ffe2ae", "#e9ecec", "#ffd896", "#f6e8c8", "#dfe6ee"], s: ["#ffe2a4", "#fff3da", "#ffd488"] };
  /**
   * One window: remembered in wins so it can be switched. off: its colour when dark; thr: it is lit while the share of
   * lit windows is above this; frame: the colour of its glazing bars when it is near enough to see them.
   */
  function win(g, x, y, w, h, off, kind, thr, haze, frame, keep) {
    var cs = LIGHTS[kind], on = cs[Math.floor(rnd() * cs.length)], dim = rnd();
    var o = { g: g, x: x, y: y, w: w, h: h, off: off, on: mixH(shadeH(on, -(kind === "o" ? 0.12 + 0.42 * dim : 0.36 * dim * dim)), spot.air || pal.sky[2], haze * 0.75), thr: thr, kind: kind, fr: frame, blind: rnd() < 0.35 ? 0.25 + rnd() * 0.4 : 0, lit: thr < spot.share[kind] };
    paintWin(g, o);
    if (keep !== false) wins.push(o);
    if (o.lit && spot.glow) { spot.glow.fillStyle = o.on; spot.glow.fillRect(x - w * 0.2, y - h * 0.2, w * 1.4, h * 1.4); }
  }
  function paintWin(g, o) {
    g.fillStyle = o.lit ? o.on : o.off; g.fillRect(o.x, o.y, o.w, o.h);
    var px = o.w * DPR;
    if (px < 3.4) return;
    if (o.lit) { // a blind part way down, and the darker bottom of the room
      g.fillStyle = "rgba(120,60,10,.2)"; g.fillRect(o.x, o.y + o.h * 0.7, o.w, o.h * 0.3);
      if (o.blind) { g.fillStyle = "rgba(255,250,235,.4)"; g.fillRect(o.x, o.y, o.w, o.h * o.blind); }
    } else { g.fillStyle = "rgba(255,255,255," + (scene.night ? 0.05 : 0.2) + ")"; g.fillRect(o.x, o.y, o.w, o.h * 0.35); } // the sky in the glass
    if (o.fr && px > 4.5) {
      var t = Math.max(0.7 / DPR, o.w * 0.09);
      g.fillStyle = o.fr; g.fillRect(o.x + o.w / 2 - t / 2, o.y, t, o.h); g.fillRect(o.x, o.y + o.h * 0.48, o.w, t);
    }
  }
  /** Something now stands in front of this patch: forget the windows (and their glow) hidden behind it. */
  function cover(x0, y0, x1, y1) {
    if (spot.glow) spot.glow.clearRect(x0, y0, x1 - x0, y1 - y0);
    wins = wins.filter(function (w) { var cx = w.x + w.w / 2, cy = w.y + w.h / 2; return cx < x0 || cx > x1 || cy < y0 || cy > y1; });
  }
  /** How wide each shape of tower is at height v (0 the street, 1 the top). */
  var TAPER = {
    box: function () { return 1; },
    spire: function (v) { return 1 - 0.93 * v; },
    bullet: function (v) { return (0.86 + 0.28 * Math.sin(v * 2.4)) * Math.sqrt(Math.max(0, 1 - Math.pow(v, 5))); },
    step: function (v) { return v > 0.86 ? 0.42 : v > 0.62 ? 0.7 : 1; }
  };
  /**
   * A city building. b: { x, w, base, h, kind: glass, ribbon (concrete with bands of windows), flats, stone or brick,
   * col, haze, s (the size of its storeys), form (see TAPER), keep (its windows switch), roof }
   */
  function tower(g, b) {
    var x = b.x, w = b.w, base = b.base, h = b.h, s = b.s, top = base - h, haze = b.haze, night = scene.night, kind = b.kind, i, j, y;
    var dir = x + w / 2 < W / 2 ? 1 : -1, form = b.form || "box", tp = TAPER[form], flat = form === "box", sw = flat ? w * (0.2 + 0.12 * Math.abs(x + w / 2 - W / 2) / W * 2) : 0, fw = w - sw;
    var fx = dir > 0 ? x : x + sw, cx = dir > 0 ? x + fw : fx, sunRight = spot.sunX > x + w / 2, sideLit = sunRight === dir > 0;
    var c = airy(b.col, haze), glass = kind === "glass", strong = scene.kind === "clear" && !night ? 1 : 0.45;
    var skyT = pal.sky[1], skyB = spot.air || pal.sky[2];
    function edge(y) { return (hz - y) * 0.09; } // the side runs away from you, so its lines tilt towards the horizon
    if (flat) cover(x - 0.5, top - 2 * s, x + w + 0.5, base); else for (i = 0; i < 12; i++) { var cwd = w * tp((i + 0.5) / 12) / 2; cover(x + w / 2 - cwd, base - h * (i + 1) / 12, x + w / 2 + cwd, base - h * i / 12); }
    // the side face
    if (sw) {
      var sc = shadeH(glass ? mixH(c, skyB, night ? 0.05 : 0.25) : c, sideLit ? 0.14 * strong : -0.3 * (0.5 + strong * 0.5));
      var sg = g.createLinearGradient(0, top, 0, base); sg.addColorStop(0, sc); sg.addColorStop(1, shadeH(sc, -0.14));
      g.fillStyle = sg; g.beginPath(); g.moveTo(cx, top); g.lineTo(cx + dir * sw, top + edge(top)); g.lineTo(cx + dir * sw, base + edge(base)); g.lineTo(cx, base); g.closePath(); g.fill();
    }
    // the front face
    var mid = fx + fw / 2, fg;
    function outline() {
      g.beginPath();
      if (flat) { g.rect(fx, top, fw, h); return; }
      var n = form === "step" ? 60 : 24, v;
      for (v = 0; v <= n; v++) g.lineTo(mid - fw / 2 * tp(v / n), base - h * v / n);
      for (v = n; v >= 0; v--) g.lineTo(mid + fw / 2 * tp(v / n), base - h * v / n);
      g.closePath();
    }
    fg = g.createLinearGradient(0, top, 0, base);
    if (glass) {
      fg.addColorStop(0, mixH(c, skyT, night ? 0.12 : 0.5)); fg.addColorStop(0.45, mixH(c, skyB, night ? 0.08 : 0.5)); fg.addColorStop(0.7, mixH(c, skyB, night ? 0.02 : 0.18)); fg.addColorStop(1, shadeH(c, -0.2));
    } else { fg.addColorStop(0, shadeH(c, sideLit ? -0.04 : 0.1 * strong)); fg.addColorStop(1, shadeH(c, -0.14)); }
    g.fillStyle = fg; outline(); g.fill();
    g.save(); outline(); g.clip();
    if (!flat || glass) { // round or slanting sides turn away from the light
      var vg = g.createLinearGradient(fx, 0, fx + fw, 0), hiA = night ? 0.05 : 0.22 * strong + 0.06;
      vg.addColorStop(sunRight ? 1 : 0, "rgba(255,255,255," + hiA + ")"); vg.addColorStop(0.5, "rgba(255,255,255,0)"); vg.addColorStop(sunRight ? 0 : 1, "rgba(8,16,34," + (flat ? 0.08 : 0.3) + ")");
      g.fillStyle = vg; g.fillRect(fx, top, fw, h);
    }
    // floors and windows
    var fh = (glass ? 3 : kind === "ribbon" ? 3.4 : kind === "flats" ? 3.5 : 4.1) * s, cw = (glass ? 2.1 : kind === "ribbon" ? 2.5 : kind === "flats" ? 3 : 3) * s;
    var nF = Math.max(1, Math.floor((h - 1.4 * s) / fh)), nC = Math.max(1, Math.floor(fw * 0.96 / cw)), wk = glass || kind === "ribbon" ? "o" : b.use || "h";
    var offD = airy("#43566c", haze), offN = airy("#1d2940", haze * 0.8), x0 = fx + (fw - nC * cw) / 2;
    var gw = glass ? 0.86 : kind === "ribbon" ? 0.94 : 0.5, gh = glass ? 0.78 : kind === "ribbon" ? 0.5 : 0.56, dk = shadeH(c, -0.16), lt = shadeH(c, 0.2);
    for (j = 0; j < nF; j++) {
      y = top + 1.4 * s + j * fh;
      var v = (base - y) / h, tw = tp(v), fThr = rnd(), run = rnd();
      if (kind === "ribbon") { g.fillStyle = offD; g.fillRect(fx, y, fw, fh * gh); }
      if (kind === "flats") { g.fillStyle = lt; g.fillRect(fx, y + fh * 0.82, fw, Math.max(0.35, 0.35 * s)); }
      for (i = 0; i < nC; i++) {
        var wx = x0 + (i + (1 - gw) / 2) * cw, off;
        if (!flat && Math.abs(wx + cw * gw / 2 - mid) > fw / 2 * tw - cw * 0.45) continue;
        if (rnd() < 0.18) run = rnd(); // offices light up in blocks along a floor
        off = night ? offN : mixH(offD, glass ? (v > 0.5 ? skyT : skyB) : skyB, glass ? 0.3 + rnd() * 0.35 : 0.08 + rnd() * 0.3);
        if (!glass && kind !== "ribbon" && sw * DPR > 12) { g.fillStyle = lt; g.fillRect(wx - 0.18 * s, y + fh * gh, cw * gw + 0.36 * s, 0.35 * s); } // sills
        win(g, wx, y, cw * gw, fh * gh, off, wk, wk === "o" ? clamp(fThr * 0.5 + run * 0.5 + (rnd() - 0.5) * 0.16, 0.01, 0.99) : rnd(), haze, null, b.keep);
      }
      if (kind === "flats") for (i = 0; i < nC; i += 3) { g.fillStyle = dk; g.fillRect(x0 + i * cw + cw * 0.1, y + fh * 0.5, cw * 1.1, fh * 0.32); g.fillStyle = lt; g.fillRect(x0 + i * cw + cw * 0.1, y + fh * 0.5, cw * 1.1, 0.3 * s); } // balconies
    }
    if (kind === "stone" || kind === "brick") { // string courses, a cornice and pilasters
      g.fillStyle = lt; for (j = 2; j < nF; j += 3) g.fillRect(fx, top + 1.4 * s + j * fh - 0.7 * s, fw, 0.4 * s);
      g.fillStyle = dk; g.fillRect(fx, base - 1.2 * s, fw, 1.2 * s);
    }
    if (glass || kind === "ribbon") { // the fins that catch the light between the panes
      g.fillStyle = rgba("#ffffff", night ? 0.05 : 0.14 * (1 - haze)); for (i = 0; i <= nC; i += glass ? 2 : 4) g.fillRect(x0 + i * cw - 0.15 * s, top, 0.3 * s, h);
    }
    if (glass && !night) { // clouds mirrored in the glass
      g.fillStyle = "rgba(255,255,255," + (0.1 * (1 - haze)).toFixed(3) + ")";
      for (i = 0; i < 3; i++) { var ry = top + h * (0.08 + rnd() * 0.5), rh = h * (0.05 + rnd() * 0.1); g.beginPath(); g.moveTo(fx, ry); g.quadraticCurveTo(fx + fw * 0.5, ry - rh * (0.5 + rnd()), fx + fw, ry + rh * 0.4); g.lineTo(fx + fw, ry + rh * 1.6); g.quadraticCurveTo(fx + fw * 0.4, ry + rh * 0.6, fx, ry + rh * 1.2); g.closePath(); g.fill(); }
    }
    g.restore();
    // windows on the side
    if (sw * DPR > 5) {
      var ns = Math.max(1, Math.floor(sw / (cw * 0.62))), scw = sw / ns;
      for (j = 0; j < nF; j++) {
        y = top + 1.4 * s + j * fh; var sThr = rnd();
        for (i = 0; i < ns; i++) {
          var f = (i + 0.5) / ns, wy = y + edge(y) * f, wx2 = dir > 0 ? cx + (i + (1 - gw) / 2) * scw : cx - (i + 1 - (1 - gw) / 2) * scw;
          win(g, wx2, wy, scw * gw, fh * gh, night ? offN : sideLit ? mixH(offD, skyB, 0.4) : shadeH(offD, -0.12), wk, wk === "o" ? clamp(sThr * 0.6 + rnd() * 0.4, 0.01, 0.99) : rnd(), haze, null, b.keep);
        }
      }
    }
    // the sunlit edge between the two faces
    if (sw && !night) { g.fillStyle = "rgba(255,255,255," + (0.28 * strong * (1 - haze)).toFixed(2) + ")"; g.fillRect(cx - 0.25 * s, top, 0.5 * s, h); }
    // roofs
    var roofC = airy("#5c6068", haze), snow = scene.kind === "snow";
    if (flat && b.roof === "mansard") {
      var mh = 4.6 * s; g.fillStyle = airy("#5a626e", haze); g.beginPath(); g.moveTo(fx - 0.4 * s, top); g.lineTo(fx + 1.2 * s, top - mh); g.lineTo(fx + fw - 1.2 * s, top - mh); g.lineTo(fx + fw + 0.4 * s, top); g.closePath(); g.fill();
      for (i = 0; i < Math.floor(fw / (4.4 * s)); i++) { var dx = fx + 2 * s + i * 4.4 * s; g.fillStyle = lt; g.fillRect(dx - 0.4 * s, top - mh * 0.78, 2.3 * s, mh * 0.66); win(g, dx, top - mh * 0.68, 1.5 * s, mh * 0.5, night ? offN : offD, "h", rnd(), haze, null, b.keep); }
      top -= mh;
    } else if (flat) {
      g.fillStyle = lt; g.fillRect(fx - 0.3 * s, top - 0.7 * s, fw + 0.6 * s, 0.8 * s);
      for (i = 0; i < 1 + (fw > 14 * s ? 2 : 0); i++) { // lift houses, tanks and air plant
        var pw = fw * (0.16 + rnd() * 0.22), px2 = fx + fw * 0.08 + rnd() * (fw * 0.8 - pw), ph = (1.6 + rnd() * 2.6) * s;
        g.fillStyle = roofC; g.fillRect(px2, top - 0.6 * s - ph, pw, ph); g.fillStyle = shadeH(roofC, 0.18); g.fillRect(px2, top - 0.6 * s - ph, pw, 0.4 * s);
      }
      if (kind === "stone" || kind === "brick") { g.fillStyle = airy("#8a5a48", haze); for (i = 0; i < 2; i++) { var chx = fx + fw * (0.15 + i * 0.62); g.fillRect(chx, top - 3.6 * s, 1.8 * s, 3 * s); } }
    }
    if (snow && flat) { g.fillStyle = airy("#ffffff", haze * 0.6); g.fillRect(fx - 0.3 * s, top - 1 * s, fw + 0.6 * s, 0.9 * s); }
    if (b.mast) {
      g.strokeStyle = airy("#7a828c", haze); g.lineWidth = Math.max(0.5, 0.5 * s); g.beginPath(); g.moveTo(mid, top); g.lineTo(mid, top - b.mast); g.stroke();
    }
    if (b.beacon) spot.beacons.push([mid, top - (b.mast || 1) - 0.5]);
    if (night || spot.dark > 0.5) { // the light of the street climbing the walls
      var lg = g.createLinearGradient(0, base - 9 * s, 0, base); lg.addColorStop(0, "rgba(255,170,90,0)"); lg.addColorStop(1, "rgba(255,176,96," + (0.3 * spot.dark).toFixed(2) + ")");
      g.fillStyle = lg; g.fillRect(x, base - 9 * s, w, 9 * s);
    }
  }
  /** A great domed church among the towers. */
  function dome(g, x, base, s, haze) {
    cover(x - 20 * s, base - 14 * s, x + 20 * s, base); cover(x - 9 * s, base - 38 * s, x + 9 * s, base - 14 * s);
    var st = airy("#d8d0bf", haze), sh = shadeH(st, -0.22), ld = airy("#8d98a4", haze), i;
    g.fillStyle = st; g.fillRect(x - 20 * s, base - 13 * s, 40 * s, 13 * s); g.fillStyle = sh; g.fillRect(x - 21 * s, base - 14 * s, 42 * s, 1.2 * s);
    g.fillStyle = st; [-18, 12].forEach(function (q) { g.fillRect(x + q * s, base - 23 * s, 6 * s, 10 * s); g.beginPath(); g.moveTo(x + q * s, base - 23 * s); g.quadraticCurveTo(x + (q + 3) * s, base - 32 * s, x + (q + 6) * s, base - 23 * s); g.fill(); });
    g.fillRect(x - 9 * s, base - 24 * s, 18 * s, 11 * s);
    g.fillStyle = sh; for (i = 0; i < 9; i++) g.fillRect(x - 8.4 * s + i * 2 * s, base - 22.5 * s, 0.8 * s, 8 * s);
    var dg = g.createLinearGradient(x - 9 * s, 0, x + 9 * s, 0), r = spot.sunX > x; dg.addColorStop(r ? 1 : 0, shadeH(ld, 0.25)); dg.addColorStop(r ? 0 : 1, shadeH(ld, -0.25));
    g.fillStyle = dg; g.beginPath(); g.moveTo(x - 9.4 * s, base - 24 * s); g.bezierCurveTo(x - 9.6 * s, base - 37 * s, x - 3 * s, base - 39 * s, x, base - 39.5 * s); g.bezierCurveTo(x + 3 * s, base - 39 * s, x + 9.6 * s, base - 37 * s, x + 9.4 * s, base - 24 * s); g.closePath(); g.fill();
    g.fillStyle = st; g.fillRect(x - 1.6 * s, base - 43.5 * s, 3.2 * s, 4.4 * s); g.fillRect(x - 0.35 * s, base - 49 * s, 0.7 * s, 6 * s); g.fillRect(x - 1.3 * s, base - 47.6 * s, 2.6 * s, 0.6 * s);
    for (i = 0; i < 9; i++) win(g, x - 17.5 * s + i * 4 * s, base - 9.5 * s, 1.5 * s, 5 * s, airy(scene.night ? "#20293a" : "#59636e", haze), "s", 0.1 + rnd() * 0.5, haze, null);
    if (spot.dark > 0.4) { var fg = g.createRadialGradient(x, base - 14 * s, 0, x, base - 20 * s, 28 * s); fg.addColorStop(0, "rgba(255,206,136," + (0.4 * spot.dark).toFixed(2) + ")"); fg.addColorStop(1, "rgba(255,206,136,0)"); g.save(); g.globalCompositeOperation = "lighter"; g.fillStyle = fg; g.fillRect(x - 28 * s, base - 50 * s, 56 * s, 50 * s); g.restore(); }
  }
  /** A tower crane: its lattice mast and jib. */
  function crane(g, x, base, h, s, dir) {
    var top = base - h, i; g.strokeStyle = airy("#d89a30", 0.15); g.lineWidth = Math.max(0.5, 0.45 * s); g.beginPath();
    g.moveTo(x - 0.8 * s, base); g.lineTo(x - 0.8 * s, top - 4 * s); g.moveTo(x + 0.8 * s, base); g.lineTo(x + 0.8 * s, top - 4 * s);
    for (i = 0; i < h / (2.4 * s); i++) { g.moveTo(x - 0.8 * s, base - i * 2.4 * s); g.lineTo(x + 0.8 * s, base - (i + 1) * 2.4 * s); }
    var jx = x + dir * 32 * s; g.moveTo(x - dir * 10 * s, top); g.lineTo(jx, top); g.moveTo(x, top - 2 * s); g.lineTo(jx, top); g.moveTo(x, top - 7 * s); g.lineTo(jx - dir * 8 * s, top - 0.6 * s); g.moveTo(x, top - 7 * s); g.lineTo(x - dir * 10 * s, top);
    for (i = 0; i < 10; i++) { g.moveTo(x + dir * i * 3.2 * s, top); g.lineTo(x + dir * (i * 3.2 + 1.6) * s, top - 1.7 * s * (1 - i / 10)); }
    g.moveTo(x + dir * 22 * s, top); g.lineTo(x + dir * 22 * s, top + 14 * s); g.stroke();
    g.fillStyle = airy("#8a8c90", 0.15); g.fillRect(x - dir * 10 * s - 1.5 * s, top, 3 * s, 2.6 * s);
    spot.beacons.push([jx, top - 1], [x, top - 7.5 * s]);
  }
  /** A street lamp: after dark, a warm light with its glow and the pool it throws on the ground. */
  function lamp(g, x, y, hgt, haze) {
    g.fillStyle = airy("#4a4e54", haze); g.fillRect(x - 0.05 * hgt, y - hgt, Math.max(0.6, 0.08 * hgt), hgt);
    if (spot.dark < 0.3) return;
    var a = spot.dark * (1 - haze), r = hgt * 1.15, ly = y - hgt;
    g.save(); g.globalCompositeOperation = "lighter";
    var gr = g.createRadialGradient(x, ly, 0, x, ly, r); gr.addColorStop(0, "rgba(255,214,150," + (0.85 * a).toFixed(2) + ")"); gr.addColorStop(0.25, "rgba(255,176,90," + (0.28 * a).toFixed(2) + ")"); gr.addColorStop(1, "rgba(255,160,70,0)");
    g.fillStyle = gr; g.fillRect(x - r, ly - r, 2 * r, 2 * r);
    g.fillStyle = "rgba(255,186,110," + (0.22 * a).toFixed(2) + ")"; g.beginPath(); g.ellipse(x, y, hgt * 0.95, hgt * 0.22, 0, 0, 6.283); g.fill();
    g.restore();
    g.fillStyle = "#fff0d0"; g.beginPath(); g.arc(x, ly, Math.max(0.6, hgt * 0.09), 0, 6.283); g.fill();
  }
  /** Lays the soft bloom of all the lit windows and lamps over a layer. */
  function bloom(g, gc, k) { k *= scene.night ? 1 : 0.45;
    if (spot.dark < 0.15) return;
    var q = 3, c = layer(W * DPR / q, H * DPR / q), cg = c.getContext("2d");
    cg.filter = "blur(" + (1.5 * u * DPR / q * 1.2).toFixed(1) + "px)"; cg.drawImage(gc, 0, 0, c.width, c.height);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "lighter"; g.imageSmoothingQuality = "high";
    g.globalAlpha = 0.3 * k * spot.dark; g.drawImage(c, 0, 0, gc.width, gc.height);
    cg.filter = "blur(" + (6 * u * DPR / q).toFixed(1) + "px)"; cg.clearRect(0, 0, c.width, c.height); cg.drawImage(gc, 0, 0, c.width, c.height);
    g.globalAlpha = 0.34 * k * spot.dark; g.drawImage(c, 0, 0, gc.width, gc.height); g.restore();
  }
  function urban(city) { // what both kinds of place share: the light, the glow in the sky and an empty list of windows
    spot.dark = darkness(); var hr = localHour();
    spot.share = { h: litShare("h", spot.dark, hr), o: litShare("o", spot.dark, hr), s: litShare("s", spot.dark, hr) };
    spot.air = scene.night ? mixH(pal.sky[2], "#7a6258", city ? 0.34 : 0.16) : pal.sky[2];
    spot.beacons = []; spot.cars = []; wins = []; spot.lampRefl = [];
    var gl = hiLayer(); spot.glow = gl.g; spot.glowC = gl.c;
  }
  function skyGlow(g, a) { // the orange glow of a city's lights on the air above it
    if (spot.dark < 0.35) return;
    var cx = W * 0.5, r = Math.max(W * 0.75, 200 * u), gr = g.createRadialGradient(cx, hz + 10 * u, 0, cx, hz + 10 * u, r);
    gr.addColorStop(0, "rgba(255,170,104," + (a * spot.dark).toFixed(3) + ")"); gr.addColorStop(0.5, "rgba(236,140,100," + (a * 0.32 * spot.dark).toFixed(3) + ")"); gr.addColorStop(1, "rgba(220,120,100,0)");
    g.save(); g.translate(0, (hz + 10 * u) * 0.45); g.scale(1, 0.55); g.fillStyle = gr; g.fillRect(0, hz - r, W, r + 10 * u); g.restore();
  }
  function veil(g, y0, y1, a) { var v = g.createLinearGradient(0, y0, 0, y1); v.addColorStop(0, rgba(spot.air, 0)); v.addColorStop(1, rgba(spot.air, a)); g.fillStyle = v; g.fillRect(0, y0, W, y1 - y0); }

  function farCity() {
    var o = hiLayer(), g = o.g, night = scene.night, d = crest - hz, v = Math.min(u, d / 72), x, i, w, h, k;
    urban(true); spot.farG = g;
    skyGlow(g, 0.34);
    blueRange(g, H * 0.04, 4.4);
    var bank = hz + d * 0.42, thick = scene.fog ? 0.3 : scene.rain > 1 ? 0.14 : 0;
    g.fillStyle = airy("#7d858a", 0.35); g.fillRect(0, hz - 2, W, bank - hz + 4);
    var cl = wide ? [[0.17, 0.07], [0.56, 0.1], [0.88, 0.06]] : [[0.24, 0.13], [0.66, 0.17]];
    function crowd(px) { var m = 0; cl.forEach(function (c) { var q = (px / W - c[0]) / c[1]; m = Math.max(m, Math.exp(-q * q / 2)); }); return m; } // where the tall ones stand together
    var M = { glass: ["#7f98ae", "#6d8aa4", "#8ba3b0", "#5f7890"], ribbon: ["#b9b6ae", "#a7a9ac", "#c8c2b4", "#8f959c"], flats: ["#c9b9a4", "#b5a596", "#d6cfc4", "#a87c66"], stone: ["#d2c6ae", "#c6b99f", "#ddd4c2"], brick: ["#a4644c", "#b57a5c", "#8e5646"] };
    function pick(a) { return a[Math.floor(rnd() * a.length)]; }
    // 1: the far skyline, pale with distance
    seed = 57;
    for (x = -6 * u; x < W;) { w = (5 + rnd() * 9) * u; h = (7 + rnd() * 12 + crowd(x) * rnd() * 62) * u; k = rnd() < 0.5 ? "glass" : "ribbon"; tower(g, { x: x, w: w, base: hz + 5, h: h, kind: k, col: pick(M[k]), haze: Math.min(0.9, 0.56 + thick), s: 0.62 * u, keep: false, form: h > 45 * u && rnd() < 0.35 ? "step" : "box" }); x += w * (0.75 + rnd() * 0.5); }
    veil(g, hz - 30 * u, hz + 8, 0.4);
    // 2: the towers
    seed = 91;
    for (x = -10 * u; x < W;) {
      var cr = crowd(x + 8 * u); w = (9 + rnd() * 10) * u; h = (14 + rnd() * 18 + cr * (18 + rnd() * 62)) * u; k = rnd() < 0.52 ? "glass" : rnd() < 0.6 ? "ribbon" : "flats";
      var tall = h > 62 * u; tower(g, { x: x, w: w, base: hz + d * 0.2, h: h, kind: k, col: pick(M[k]), haze: Math.min(0.85, 0.27 + thick), s: 0.8 * u, form: tall && rnd() < 0.3 ? "step" : "box", mast: tall && rnd() < 0.6 ? (6 + rnd() * 9) * u : 0, beacon: tall }); x += w * (0.86 + rnd() * 0.5) + (cr < 0.3 ? rnd() * 10 * u : 0);
    }
    var a = cl[cl.length > 2 ? 1 : 1][0] * W; // two landmarks: a glass spire and a rounded tower
    tower(g, { x: a - 27 * u, w: 24 * u, base: hz + d * 0.24, h: 112 * u, kind: "glass", col: "#86a2b8", haze: Math.min(0.8, 0.2 + thick), s: 0.86 * u, form: "spire", beacon: true, mast: 2 * u });
    tower(g, { x: cl[0][0] * W - 4 * u, w: 17 * u, base: hz + d * 0.24, h: 74 * u, kind: "glass", col: "#5d7f8c", haze: Math.min(0.8, 0.2 + thick), s: 0.86 * u, form: "bullet", beacon: true });
    crane(g, W * (wide ? 0.7 : 0.44), hz + d * 0.24, 58 * u, 0.8 * u, -1);
    veil(g, hz - 14 * u, hz + d * 0.24, 0.24);
    // 3: offices and flats nearer the river, with the dome among them
    seed = 133;
    var domeX = W * (wide ? 0.38 : 0.46);
    dome(g, domeX, bank - 4 * v, 0.82 * v, Math.min(0.7, 0.12 + thick));
    for (x = -14 * v; x < W;) {
      w = (13 + rnd() * 13) * v; if (Math.abs(x + w / 2 - domeX) < 24 * v) { x += 6 * v; continue; }
      k = ["glass", "ribbon", "flats", "stone", "brick"][Math.floor(rnd() * 5)]; h = (17 + rnd() * 15 + (rnd() < 0.18 ? 24 : 0)) * v;
      tower(g, { x: x, w: w, base: bank - 3 * v, h: h, kind: k, col: pick(M[k]), haze: Math.min(0.7, 0.12 + thick), s: 0.98 * v, use: k === "flats" ? "h" : "o" }); x += w * (0.9 + rnd() * 0.25);
    }
    // 4: the old stone and brick fronts along the river
    seed = 171;
    for (x = -8 * v; x < W;) {
      w = (12 + rnd() * 14) * v; if (rnd() < 0.16) { x += 9 * v; continue; }
      k = rnd() < 0.62 ? "stone" : "brick"; h = (9 + rnd() * 9) * v;
      tower(g, { x: x, w: w, base: bank, h: h, kind: k, col: pick(M[k]), haze: Math.min(0.6, 0.05 + thick), s: 1.05 * v, use: rnd() < 0.5 ? "h" : "o", roof: rnd() < 0.55 ? "mansard" : "" }); x += w * (1 + rnd() * 0.1);
    }
    // the embankment: plane trees, lamps, the road and the river wall
    seed = 19;
    var tc = tone(scene.season === "autumn" ? "#b0762e" : scene.season === "winter" ? "#6a5e56" : scene.season === "spring" ? "#6a9a44" : "#46703a");
    for (x = 4 * v; x < W; x += (7 + rnd() * 9) * v) if (rnd() < 0.75) farTree(g, x, bank + 1.2 * v, (0.62 + rnd() * 0.3) * v, tc);
    var wl = airy("#a49c8c", 0.05); g.fillStyle = airy("#6d6e70", 0.05); g.fillRect(0, bank, W, 2.6 * v); // the road
    g.fillStyle = wl; g.fillRect(0, bank + 2.4 * v, W, 3.6 * v); g.fillStyle = shadeH(wl, 0.2); g.fillRect(0, bank + 2.4 * v, W, 0.7 * v); g.fillStyle = shadeH(wl, -0.35); g.fillRect(0, bank + 5.2 * v, W, 0.9 * v);
    g.fillStyle = shadeH(wl, -0.16); for (x = 0; x < W; x += 9 * v) g.fillRect(x, bank + 3 * v, 0.5 * v, 2.4 * v);
    for (x = 6 * v; x < W; x += 17 * v) { lamp(g, x, bank + 2.4 * v, 6.4 * v, 0.05); spot.lampRefl.push(x); }
    bloom(g, spot.glowC, 0.62);
    spot.cars.push({ y: bank + 1.7 * v, x0: -5, x1: W + 5, s: v * 0.8, v: 13 * v, n: Math.ceil(W / (38 * v)), dir: 1 }, { y: bank + 0.9 * v, x0: -5, x1: W + 5, s: v * 0.72, v: 11 * v, n: Math.ceil(W / (46 * v)), dir: -1 });
    // the river, with the whole skyline upside down in it, broken by the ripples
    var y0 = bank + 6 * v, y1 = crest + H * 0.04, pw = pal.water, wg = g.createLinearGradient(0, y0, 0, y1), deepW = mixH(pw[1], tone("#4f6a70"), night ? 0.2 : 0.45);
    wg.addColorStop(0, mixH(pw[0], tone("#8fa4a8"), night ? 0.1 : 0.4)); wg.addColorStop(0.5, mixH(deepW, pal.sky[2], 0.25)); wg.addColorStop(1, deepW);
    g.fillStyle = wg; g.fillRect(0, y0, W, y1 - y0);
    var src = layer(o.c.width, Math.ceil(y0 * DPR)); src.getContext("2d").drawImage(o.c, 0, 0);
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    var rows = Math.ceil((y1 - y0) * DPR), chop = 1 + windF() * 1.4;
    for (i = 0; i < rows; i++) {
      var dy = i / DPR, sy = Math.round((y0 - dy * 1.75 - (vnoise(dy * 1.3 / u, 7.7) - 0.5) * 5 * u * chop) * DPR), wob = ((vnoise(dy * 1.1 / u, 2.2) - 0.5) * 5 + (vnoise(dy * 3.1 / u, 9.4) - 0.5) * 3) * u * chop * (0.4 + dy / 40);
      if (sy < 0 || sy >= src.height) continue;
      g.globalAlpha = clamp((night ? 0.72 : 0.52) - dy / (y1 - y0) * 0.22, 0.1, 1); g.drawImage(src, 0, sy, src.width, 1, wob * DPR, Math.round(y0 * DPR) + i, src.width, 1);
    }
    g.restore();
    seed = 61; // ripples
    for (i = 0; i < W * 1.1; i++) { var f = Math.pow(rnd(), 1.3), ry = y0 + 1 + f * (y1 - y0 - 1), rw = (4 + rnd() * 26) * u * (0.4 + f); g.fillStyle = rnd() < 0.5 ? "rgba(255,255,255," + (night ? 0.05 : 0.16) + ")" : "rgba(10,30,44," + (night ? 0.22 : 0.13) + ")"; g.fillRect(rnd() * W * 1.1 - W * 0.05, ry, rw, (0.4 + f * 0.8) * u); }
    spot.water = { y0: y0 + 1, y1: Math.min(y1, crest + 4) };
    spot.river = { y0: y0, y1: Math.min(y1, crest + 6), v: v };
    grain(g, 0, Math.max(0, hz - 125 * u), W, crest - hz + 125 * u, 0.015);
    L.far = o.c; L.farBand = [Math.max(0, spot.dark > 0.35 ? hz - Math.max(W * 0.42, 130 * u) : hz - 130 * u), crest + H * 0.07];
  }
  /** The near bank, painted with the hill so it stands in front of the river: a bridge, trees and a lamplit path. */
  function nearCity(g) {
    var r = spot.river, v = r.v, d = crest - hz, i, k;
    // the bridge: from the far bank towards you, growing as it comes
    var A = [W * (wide ? 0.27 : 0.33), r.y0 - 2 * v], B = [W * (wide ? 0.12 : 0.02), crest + 12 * v], st = airy("#b9ae98", 0.06), n = 5;
    function at(t) { var q = Math.pow(t, 1.5), z = 0.32 + 1.05 * q; return { x: A[0] + (B[0] - A[0]) * q, y: A[1] + (B[1] - 16 * v - A[1]) * q, z: z * v }; }
    var w = 9, p, p2; // the deck is w wide, in units of z
    for (i = 0; i < n; i++) {
      p = at(i / n); p2 = at((i + 1) / n);
      var hx = p.x + w * p.z, hx2 = p2.x + w * p2.z, hy = p.y, hy2 = p2.y, dp = 13 * p.z, dp2 = 13 * p2.z;
      g.fillStyle = shadeH(st, -0.3); g.beginPath(); g.moveTo(hx, hy); g.lineTo(hx2, hy2); g.lineTo(hx2, hy2 + dp2); // the side, with its arch
      g.lineTo(hx2 + (hx - hx2) * 0.12, hy2 + dp2); g.bezierCurveTo(hx2 + (hx - hx2) * 0.16, hy2 + dp2 * 0.3, hx + (hx2 - hx) * 0.2, hy + dp * 0.28, hx + (hx2 - hx) * 0.1, hy + dp); g.lineTo(hx, hy + dp); g.closePath(); g.fill();
      g.fillStyle = "rgba(8,18,28,.35)"; g.beginPath(); g.ellipse((hx + hx2) / 2 - 4 * p.z, (hy + dp + hy2 + dp2) / 2, 7 * p2.z, 1.4 * p2.z, 0, 0, 6.283); g.fill();
    }
    // 1.15: the near end no longer stops in mid air: a solid stone abutment carries the deck on to the bank (the hill hides its foot)
    var e0 = at(1), e1 = at(1.45);
    g.fillStyle = shadeH(st, -0.3); g.beginPath(); g.moveTo(e0.x + w * e0.z, e0.y); g.lineTo(e1.x + w * e1.z, e1.y); g.lineTo(e1.x + w * e1.z, crest + 40 * v); g.lineTo(e0.x + w * e0.z, crest + 40 * v); g.closePath(); g.fill();
    g.strokeStyle = shadeH(st, -0.42); g.lineWidth = Math.max(0.5, 0.25 * e0.z); g.beginPath(); for (k = 1; k < 6; k++) { var ky = e0.y + k * 3 * e0.z; g.moveTo(e0.x + w * e0.z, ky); g.lineTo(e1.x + w * e1.z, ky + (e1.y - e0.y)); } g.stroke(); // courses of stone
    g.fillStyle = airy("#77787a", 0.05); g.beginPath(); for (i = 0; i <= 14; i++) { p = at(i / 10); g.lineTo(p.x, p.y); } for (i = 14; i >= 0; i--) { p = at(i / 10); g.lineTo(p.x + w * p.z, p.y); } g.closePath(); g.fill();
    [0, w].forEach(function (off) { g.fillStyle = off ? shadeH(st, 0.05) : shadeH(st, 0.16); g.beginPath(); for (i = 0; i <= 14; i++) { p = at(i / 10); g.lineTo(p.x + off * p.z, p.y - 1.5 * p.z); } for (i = 14; i >= 0; i--) { p = at(i / 10); g.lineTo(p.x + off * p.z, p.y + 0.5 * p.z); } g.closePath(); g.fill(); });
    for (i = 0; i <= 5; i++) { p = at(i / 5.5); lamp(g, p.x + w * p.z, p.y - p.z, 6.5 * p.z, 0.03); }
    spot.bridge = { at: at, w: w };
    // trees on the near bank
    seed = 23;
    var tc = tone(scene.season === "autumn" ? "#a8682a" : scene.season === "winter" ? "#62564e" : scene.season === "spring" ? "#5f9440" : "#3c6634"), tc2 = tone(scene.season === "autumn" ? "#c8902e" : scene.season === "winter" ? "#6e625a" : scene.season === "spring" ? "#7fae4a" : "#4d7a3c");
    var spots = wide ? [0.02, 0.05, 0.31, 0.335, 0.52, 0.56, 0.71, 0.74, 0.77, 0.94, 0.97] : [0.24, 0.29, 0.5, 0.55, 0.6, 0.97];
    spots.forEach(function (f, j) { var tx = W * f + rnd() * 6 * u; farTree(g, tx, yNear(tx) + 4 * u, (1.25 + rnd() * 0.75) * u, j % 2 ? tc : tc2); });
  }

  // ---- the town ----
  var DOORS = ["#2f5a44", "#8a2c2c", "#27466a", "#e8e4da", "#3a3a40", "#c8a23a", "#5a7a8a"];
  /**
   * A house or a run of joined houses, with a pitched roof. o: { n (houses joined together), kind: terrace, semi, villa
   * or shops, fl (storeys), haze }. q: the size of one unit; returns the width it took up.
   */
  function houses(g, x, base, q, o) {
    var night = scene.night, haze = o.haze, n = o.n, kind = o.kind, fl = o.fl || 2, hw = (kind === "terrace" ? 7.6 : kind === "shops" ? 9.5 : kind === "semi" ? 11 : 15) * q, fw = hw * n, wh = (fl * 5 + 0.8) * q, rh = (kind === "terrace" ? 5.4 : kind === "shops" ? 5 : 6.6) * q;
    var dir = x + fw / 2 < W / 2 ? 1 : -1, sw = (kind === "terrace" ? 4.6 : 6) * q, fx = dir > 0 ? x : x + sw, cx = dir > 0 ? fx + fw : fx, ev = base - wh, ry = ev - rh, i, j, snow = scene.kind === "snow";
    var sunRight = spot.sunX > x + fw / 2, sideLit = sunRight === dir > 0, strong = scene.kind === "clear" && !night ? 1 : 0.45, near = q * DPR > 2, sharp = q * DPR > 3;
    var wallsC = kind === "shops" ? ["#c9b79c", "#b46c50", "#e2d8c4", "#a86048", "#d4c4a8"] : kind === "terrace" ? ["#ab5f47", "#b56b50", "#a05640", "#c08a6c"] : ["#e6dcc8", "#b46a50", "#d8c8ae", "#efe8da", "#a86048"];
    var c0 = o.stone ? "#b9ad94" : wallsC[Math.floor(rnd() * wallsC.length)], c = airy(c0, haze), slate = kind === "terrace" ? rnd() < 0.75 : rnd() < 0.4;
    var rc0 = slate ? ["#5d6672", "#69707a", "#525a66"][Math.floor(rnd() * 3)] : ["#a2563c", "#8f4a36", "#b0664a", "#7a4636"][Math.floor(rnd() * 4)], rc = airy(rc0, haze), hip = kind === "semi" || kind === "villa" && rnd() < 0.4;
    var offD = airy("#4a5a6c", haze), offN = airy("#1b2435", haze), white = airy("#f4f1ea", haze), ik = hip ? rh * 0.85 : 0;
    cover(x - 0.5 * q, ev, x + fw + sw + 0.5 * q, base + q); cover(x + sw / 2 + ik, ry - 0.4 * q, x + fw + sw / 2 - ik, ev);
    g.fillStyle = "rgba(14,26,24," + (night ? 0.25 : 0.2 * (1 - haze)) + ")"; g.fillRect(x - q, base - 0.4 * q, fw + sw + 2 * q, 1.1 * q); // its shadow on the ground
    // gable end or hipped side
    var s1 = shadeH(c, sideLit ? 0.1 * strong : -0.28); g.fillStyle = s1; g.beginPath(); g.moveTo(cx, base); g.lineTo(cx, ev); if (!hip) g.lineTo(cx + dir * sw / 2, ry); g.lineTo(cx + dir * sw, ev); g.lineTo(cx + dir * sw, base - 0.3 * q); g.closePath(); g.fill();
    if (near && rnd() < 0.7) win(g, cx + dir * sw / 2 - 0.7 * q, ev + 1.4 * q, 1.4 * q, 2 * q, night ? offN : offD, "h", rnd(), haze, null);
    // the front walls
    for (i = 0; i < n; i++) {
      var hx = fx + i * hw, cc = c;
      if (kind === "terrace" && rnd() < 0.3) cc = airy(["#e4dcca", "#d8b8a0", "#cfd4cc", "#e8d8b0"][Math.floor(rnd() * 4)], haze); else if (kind === "shops") cc = airy(wallsC[Math.floor(rnd() * wallsC.length)], haze);
      var fg = g.createLinearGradient(0, ev, 0, base); fg.addColorStop(0, shadeH(cc, -0.12)); fg.addColorStop(0.25, shadeH(cc, sideLit ? -0.03 : 0.06 * strong)); fg.addColorStop(1, shadeH(cc, -0.1));
      g.fillStyle = fg; g.fillRect(hx, ev, hw + 0.3, wh);
      if (sharp && cc === c && !o.stone) { g.fillStyle = "rgba(60,20,10,.09)"; for (j = 0; j < wh / (0.8 * q); j++) g.fillRect(hx, ev + j * 0.8 * q, hw, 0.25 * q); } // courses of brick
      var dc = airy(DOORS[Math.floor(rnd() * DOORS.length)], haze), flip = i % 2, off = night ? offN : mixH(offD, pal.sky[2], rnd() * 0.3);
      function pane(px, py, pw, ph, kd, thr) { if (near) { g.fillStyle = white; g.fillRect(px - 0.32 * q, py - 0.32 * q, pw + 0.64 * q, ph + 0.7 * q); } win(g, px, py, pw, ph, off, kd || "h", thr == null ? rnd() : thr, haze, white); }
      for (j = 0; j < fl; j++) { // upstairs first, the ground floor last
        var wy = ev + (1.3 + j * 5) * q, ground = j === fl - 1;
        if (!ground) { var nw = kind === "villa" ? 3 : 2; for (var k = 0; k < nw; k++) pane(hx + hw * (k + 0.5) / nw - 0.95 * q, wy, 1.9 * q, 2.7 * q); continue; }
        if (kind === "shops") { // a shop front: a coloured board, an awning and a bright window
          var sg = airy(["#2c4a3e", "#7a2a2e", "#28405e", "#3a3a3e", "#b8862e", "#5a3a5e"][Math.floor(rnd() * 6)], haze), stl = 0.1 + rnd() * 0.75;
          g.fillStyle = sg; g.fillRect(hx + 0.4 * q, wy - 0.8 * q, hw - 0.8 * q, 5.3 * q); win(g, hx + 0.9 * q, wy + 0.9 * q, hw * 0.58, 2.9 * q, off, "s", stl, haze, null); win(g, hx + hw * 0.76, wy + 0.9 * q, 1.4 * q, 3.4 * q, off, "s", stl, haze, null);
          if (near) { g.fillStyle = "rgba(255,248,225,.75)"; g.fillRect(hx + 1.6 * q, wy - 0.25 * q, hw * 0.45, 0.4 * q); }
          if (rnd() < 0.5) { g.fillStyle = shadeH(sg, 0.35); g.beginPath(); g.moveTo(hx + 0.6 * q, wy + 0.7 * q); g.lineTo(hx + hw * 0.7, wy + 0.7 * q); g.lineTo(hx + hw * 0.74, wy + 1.9 * q); g.lineTo(hx + 0.2 * q, wy + 1.9 * q); g.closePath(); g.fill(); }
          continue;
        }
        var dx = flip ? hx + hw * 0.14 : hx + hw * 0.86 - 1.7 * q, bx = flip ? hx + hw * 0.5 : hx + hw * 0.12;
        if (kind === "villa") { dx = hx + hw / 2 - 0.9 * q; pane(hx + hw * 0.14, wy, 2.2 * q, 2.7 * q); pane(hx + hw * 0.86 - 2.2 * q, wy, 2.2 * q, 2.7 * q); }
        else { if (near) { g.fillStyle = shadeH(cc, -0.12); g.fillRect(bx - 0.6 * q, wy - 0.7 * q, 4.4 * q, 4.2 * q); g.fillStyle = rc; g.fillRect(bx - 0.9 * q, wy - 1.2 * q, 5 * q, 0.9 * q); } pane(bx, wy, 3.2 * q, 2.6 * q); } // a bay window under its own little roof
        g.fillStyle = white; g.fillRect(dx - 0.3 * q, base - 4 * q, 2.3 * q, 4 * q); g.fillStyle = dc; g.fillRect(dx, base - 3.5 * q, 1.7 * q, 3.5 * q);
        if (spot.dark > 0.4 && rnd() < 0.3) { g.fillStyle = "rgba(255,214,140,.9)"; g.fillRect(dx, base - 4 * q, 1.7 * q, 0.7 * q); if (spot.glow) { spot.glow.fillStyle = "#ffcf80"; spot.glow.fillRect(dx, base - 4 * q, 1.7 * q, 1.6 * q); } } // a porch light
      }
    }
    // the roof
    var rl = fx - 0.7 * q + (dir < 0 && !hip ? 0 : 0), rr2 = fx + fw + 0.7 * q, sh = dir * sw / 2;
    function roofPath() { g.beginPath(); g.moveTo(rl, ev + 0.3 * q); g.lineTo(rr2, ev + 0.3 * q); g.lineTo(rr2 + sh - (hip ? ik : 0), ry); g.lineTo(rl + sh + (hip ? ik : 0), ry); g.closePath(); }
    if (hip) { g.fillStyle = shadeH(rc, sideLit ? 0.08 : -0.28); g.beginPath(); g.moveTo(dir > 0 ? rr2 : rl, ev + 0.3 * q); g.lineTo((dir > 0 ? rr2 : rl) + dir * sw, ev + 0.1 * q); g.lineTo(dir > 0 ? rr2 + sh - ik : rl + sh + ik, ry); g.closePath(); g.fill(); }
    var rg = g.createLinearGradient(0, ry, 0, ev); rg.addColorStop(0, shadeH(rc, night ? 0.03 : 0.16 * strong)); rg.addColorStop(1, shadeH(rc, -0.1));
    g.fillStyle = rg; roofPath(); g.fill(); g.save(); roofPath(); g.clip();
    if (near) { g.fillStyle = "rgba(20,14,16,.13)"; for (j = 1; j < rh / (0.75 * q); j++) g.fillRect(rl - sw, ry + j * 0.75 * q, fw + 2 * sw, 0.22 * q); } // rows of tiles
    for (j = 0; j < fw / (2.6 * q); j++) { g.fillStyle = rnd() < 0.5 ? "rgba(255,240,220,.07)" : slate ? "rgba(20,26,34,.1)" : "rgba(60,64,30,.13)"; g.fillRect(rl - sw / 2 + rnd() * (fw + sw), ry + rnd() * rh, (1 + rnd() * 4) * q, (0.7 + rnd() * 1.6) * q); } // weathering and moss
    if (snow) { g.fillStyle = airy("#ffffff", haze * 0.5); g.globalAlpha = 0.93; g.fillRect(rl - sw, ry, fw + 2 * sw, rh * 0.9); g.globalAlpha = 1; }
    else if (scene.rain) { g.fillStyle = rgba(pal.sky[2], 0.2); g.fillRect(rl - sw, ry, fw + 2 * sw, rh * 0.45); } // wet slates shine
    else if (scene.season === "winter" && scene.temp != null && scene.temp < 3 && !night) { g.fillStyle = "rgba(240,246,252,.35)"; g.fillRect(rl - sw, ry, fw + 2 * sw, rh); } // frost
    g.restore();
    if (near) for (i = 0; i < n; i++) { // skylights, solar panels and dormers
      var r1 = rnd(), sxp = fx + (i + 0.35 + rnd() * 0.2) * hw + sh * 0.5;
      if (r1 < 0.14) win(g, sxp, ry + rh * 0.34, 1.7 * q, 1.7 * q, night ? offN : mixH(offD, pal.sky[1], 0.5), "h", rnd(), haze, null);
      else if (r1 < 0.22 && !snow) { g.fillStyle = airy("#24324c", haze); g.fillRect(sxp - q, ry + rh * 0.25, 4.6 * q, rh * 0.45); g.fillStyle = "rgba(255,255,255,.18)"; for (j = 1; j < 4; j++) g.fillRect(sxp - q + j * 1.15 * q, ry + rh * 0.25, 0.15 * q, rh * 0.45); }
      else if (r1 < 0.32 && kind !== "terrace") { g.fillStyle = white; g.fillRect(sxp - 0.4 * q, ry + rh * 0.3, 2.9 * q, rh * 0.5); g.fillStyle = shadeH(rc, -0.15); g.beginPath(); g.moveTo(sxp - 0.9 * q, ry + rh * 0.32); g.lineTo(sxp + 1.05 * q, ry + rh * 0.02); g.lineTo(sxp + 3 * q, ry + rh * 0.32); g.closePath(); g.fill(); win(g, sxp + 0.1 * q, ry + rh * 0.38, 1.9 * q, rh * 0.36, night ? offN : offD, "h", rnd(), haze, null); }
    }
    g.fillStyle = snow ? airy("#ffffff", haze * 0.5) : shadeH(rc, night ? 0.08 : 0.24); g.fillRect(Math.min(rl, rr2) + sh + (hip ? ik : 0), ry - 0.35 * q, fw + 1.4 * q - (hip ? 2 * ik : 0), 0.6 * q); // the ridge
    // chimneys, with their pots
    var bk = airy(o.stone ? "#a89c84" : "#94553f", haze), every = kind === "terrace" ? 2 : 1;
    for (i = 0; i <= n; i += every) {
      if (hip && (i === 0 || i === n) && n > 1) continue;
      var ccx = fx + sh + clamp(i * hw, ik + q, fw - ik - q), ct = ry - 3.4 * q;
      g.fillStyle = bk; g.fillRect(ccx - 1.2 * q, ct, 2.4 * q, 4 * q); g.fillStyle = shadeH(bk, sunRight ? -0.3 : 0.15); g.fillRect(ccx - 1.2 * q, ct, 0.9 * q, 4 * q); g.fillStyle = shadeH(bk, 0.2); g.fillRect(ccx - 1.4 * q, ct, 2.8 * q, 0.5 * q);
      g.fillStyle = airy("#b8714e", haze); g.fillRect(ccx - 0.9 * q, ct - 1.1 * q, 0.65 * q, 1.2 * q); g.fillRect(ccx + 0.2 * q, ct - 1.1 * q, 0.65 * q, 1.2 * q);
      if (snow) { g.fillStyle = airy("#ffffff", haze * 0.5); g.fillRect(ccx - 1.4 * q, ct - 0.3 * q, 2.8 * q, 0.6 * q); }
      if (haze < 0.3 && rnd() < 0.3) spot.chimneys.push([ccx, ct - 1.4 * q, q]);
    }
    return fw + sw;
  }
  /** The parish church: a buttressed nave, a tower with its clock, and a tall stone spire. */
  function parish(g, x, y, s, haze) {
    var st = airy("#c2b69c", haze), sh = shadeH(st, -0.24), rf = airy("#636a72", haze), r = spot.sunX > x, i, off = airy(scene.night ? "#232a38" : "#4c5560", haze), snow = scene.kind === "snow";
    cover(x - 25 * s, y - 15 * s, x + 11 * s, y); cover(x + s, y - 28 * s, x + 11 * s, y - 15 * s); cover(x + 4 * s, y - 45 * s, x + 8 * s, y - 28 * s);
    g.fillStyle = st; g.fillRect(x - 25 * s, y - 9 * s, 27 * s, 9 * s); g.fillStyle = snow ? airy("#ffffff", haze * 0.5) : rf; g.beginPath(); g.moveTo(x - 26 * s, y - 9 * s); g.lineTo(x - 23 * s, y - 15.5 * s); g.lineTo(x + 2 * s, y - 15.5 * s); g.lineTo(x + 2 * s, y - 9 * s); g.closePath(); g.fill();
    for (i = 0; i < 5; i++) { win(g, x - 22.6 * s + i * 4.8 * s, y - 7 * s, 1.7 * s, 4.6 * s, off, "s", 0.2 + rnd() * 0.5, haze, null); g.fillStyle = sh; g.fillRect(x - 24.6 * s + i * 4.8 * s, y - 8 * s, 1 * s, 8 * s); }
    var tg = g.createLinearGradient(x + 1 * s, 0, x + 11 * s, 0); tg.addColorStop(r ? 1 : 0, shadeH(st, 0.12)); tg.addColorStop(r ? 0 : 1, sh);
    g.fillStyle = tg; g.fillRect(x + 1 * s, y - 27 * s, 10 * s, 27 * s); g.fillStyle = sh; g.fillRect(x + 0.6 * s, y - 27.6 * s, 10.8 * s, 0.9 * s); g.fillRect(x + 1 * s, y - 13 * s, 10 * s, 0.5 * s);
    [1, 9.6].forEach(function (q) { g.fillStyle = st; g.beginPath(); g.moveTo(x + q * s, y - 27 * s); g.lineTo(x + (q + 0.7) * s, y - 32 * s); g.lineTo(x + (q + 1.4) * s, y - 27 * s); g.fill(); });
    var sp = g.createLinearGradient(x + 2.4 * s, 0, x + 9.6 * s, 0); sp.addColorStop(r ? 1 : 0, shadeH(st, 0.05)); sp.addColorStop(0.5, shadeH(st, -0.12)); sp.addColorStop(r ? 0 : 1, shadeH(st, -0.36));
    g.fillStyle = sp; g.beginPath(); g.moveTo(x + 2.2 * s, y - 27 * s); g.lineTo(x + 6 * s, y - 55 * s); g.lineTo(x + 9.8 * s, y - 27 * s); g.closePath(); g.fill();
    spot.spireTop = [x + 6 * s, y - 55 * s]; // 1.15: a red warning light on the tip after dark
    g.fillStyle = off; g.fillRect(x + 3.4 * s, y - 25.6 * s, 1.6 * s, 4.4 * s); g.fillRect(x + 7 * s, y - 25.6 * s, 1.6 * s, 4.4 * s);
    g.fillStyle = spot.dark > 0.4 ? "#ffe9b4" : airy("#f4efe0", haze); g.beginPath(); g.arc(x + 6 * s, y - 17 * s, 2.1 * s, 0, 6.283); g.fill(); // the clock, telling the real time
    var hr = localHour(), ma = (hr % 1) * 6.283 - 1.571, ha = (hr % 12) / 12 * 6.283 - 1.571; g.strokeStyle = "#2a2a30"; g.lineWidth = Math.max(0.4, 0.35 * s); g.beginPath(); g.moveTo(x + 6 * s, y - 17 * s); g.lineTo(x + 6 * s + Math.cos(ma) * 1.7 * s, y - 17 * s + Math.sin(ma) * 1.7 * s); g.moveTo(x + 6 * s, y - 17 * s); g.lineTo(x + 6 * s + Math.cos(ha) * 1.1 * s, y - 17 * s + Math.sin(ha) * 1.1 * s); g.stroke();
    if (spot.dark > 0.4) { var fg = g.createRadialGradient(x + 6 * s, y - 8 * s, 0, x + 6 * s, y - 20 * s, 32 * s); fg.addColorStop(0, "rgba(255,206,136," + (0.32 * spot.dark).toFixed(2) + ")"); fg.addColorStop(1, "rgba(255,206,136,0)"); g.fillStyle = fg; g.fillRect(x + 1 * s, y - 27 * s, 10 * s, 27 * s); g.beginPath(); g.moveTo(x + 2.2 * s, y - 27 * s); g.lineTo(x + 6 * s, y - 55 * s); g.lineTo(x + 9.8 * s, y - 27 * s); g.closePath(); g.fill(); g.fillRect(x - 25 * s, y - 9 * s, 26 * s, 9 * s); }
  }
  function farTown() {
    var o = hiLayer(), g = o.g, d = crest - hz, q0 = clamp(d / 80, 0.8, u), x, i, fc = fieldCols(), hedge = tone(scene.season === "winter" ? "#4a4a3c" : "#3a5a34");
    urban(false); spot.farG = g; spot.chimneys = [];
    skyGlow(g, 0.13);
    blueRange(g, H * 0.05, 4.4);
    var r1 = rline(hz - H * 0.006, H * 0.028, 1.9, 6.6, 3), r2 = rline(hz + 3, H * 0.022, 2.4, 2.3, 3);
    var ridges = [
      { top: r1, depth: H * 0.04, haze: 0.46, mist: 0.18, lit: 2, tex: texFields(fc, hedge, wide ? 9 : 6, 4) },
      { top: r2, depth: H * 0.04, haze: 0.24, mist: 0.1, lit: 2, tex: texFields(fc, hedge, wide ? 8 : 5, 4) },
      { top: function () { return hz + d * 0.08; }, depth: d, haze: 0.06, lit: 0, tex: texMix(tone("#5f7f4a"), tone("#8a8f78")) }
    ];
    var topY = bandTop(ridges, 46 * u);
    terrain(g, ridges, topY, crest + H * 0.08);
    var tc = scene.season === "autumn" ? ["#b0702e", "#c8922e", "#8e5426"] : scene.season === "winter" ? ["#6a5e56", "#5c524a"] : scene.season === "spring" ? ["#6a9a44", "#7fae4a", "#4d7a3c"] : ["#46703a", "#3a6032", "#5a8044"];
    tc = tc.map(function (c) { return tone(c); });
    var thick = scene.fog ? 0.3 : scene.rain > 1 ? 0.12 : 0;
    function street(f, size, haze, sd, mixK, bend) { // one row of the town: houses, gardens and trees along a street
      seed = sd; haze = Math.min(0.8, haze + thick);
      var q = q0 * size, y0 = hz + d * f, by;
      for (x = -rnd() * 20 * q; x < W + 6 * q;) {
        by = y0 + Math.sin(x / W * 5 + sd) * bend * q;
        if (rnd() < 0.62) farTree(g, x + rnd() * 14 * q, by - (3 + rnd() * 3) * q, (0.75 + rnd() * 0.55) * size * q0, tc[Math.floor(rnd() * tc.length)]);
        var r = rnd(), k = r < mixK[0] ? "terrace" : r < mixK[1] ? "semi" : r < mixK[2] ? "villa" : "shops";
        x += houses(g, x, by, q, { kind: k, n: k === "terrace" ? 3 + Math.floor(rnd() * 4) : k === "shops" ? 2 + Math.floor(rnd() * 3) : k === "semi" ? 2 : 1, fl: k === "shops" ? 3 : 2, haze: haze, stone: rnd() < 0.12 });
        var gap = (k === "shops" ? 0.6 : 2 + rnd() * 6) * q;
        if (gap > 3.4 * q) { farTree(g, x + gap * 0.5, by + 0.6 * q, (0.55 + rnd() * 0.5) * size * q0, tc[Math.floor(rnd() * tc.length)]); }
        x += gap;
      }
      g.fillStyle = hedge; // garden hedges and walls in front
      for (x = 0; x < W; x += 3 * q) { by = y0 + Math.sin(x / W * 5 + sd) * bend * q; if (vnoise(x / (16 * q), sd) > 0.45) { g.globalAlpha = 0.85; g.beginPath(); g.ellipse(x, by + 1.1 * q, 2.3 * q, 0.95 * q, 0, 0, 6.283); g.fill(); } } g.globalAlpha = 1;
      if (size > 0.5) for (x = 8 * q; x < W; x += 30 * q) lamp(g, x, y0 + Math.sin(x / W * 5 + sd) * bend * q + 1.6 * q, 7.5 * q, haze);
      if (spot.dark > 0.4) { var lg = g.createLinearGradient(0, y0 - 9 * q, 0, y0 + 3 * q); lg.addColorStop(0, "rgba(255,170,90,0)"); lg.addColorStop(0.8, "rgba(255,170,90," + (0.12 * spot.dark).toFixed(3) + ")"); lg.addColorStop(1, "rgba(255,170,90,0)"); g.fillStyle = lg; g.fillRect(0, y0 - 9 * q, W, 12 * q); }
    }
    street(0.09, 0.36, 0.36, 37, [0.5, 0.8, 1], 2);
    street(0.18, 0.48, 0.26, 53, [0.55, 0.8, 1], 2.4);
    veil(g, hz - 4 * u, hz + d * 0.2, 0.16);
    var cxp = W * (wide ? 0.33 : 0.4);
    for (i = 0; i < 7; i++) farTree(g, cxp + (i - 3.5) * 9 * q0, hz + d * 0.34, (0.9 + (i % 3) * 0.2) * q0, tc[i % tc.length]);
    street(0.3, 0.66, 0.15, 71, [0.5, 0.78, 0.95], 1.6);
    parish(g, cxp, hz + d * 0.4, 0.95 * q0, Math.min(0.7, 0.1 + thick));
    seed = 301; tower(g, { x: W * (wide ? 0.72 : 0.78), w: 15 * q0, base: hz + d * 0.36, h: 32 * q0, kind: "flats", col: "#c4b8a6", haze: Math.min(0.7, 0.14 + thick), s: 0.95 * q0 }); // a block of flats
    street(0.47, 0.88, 0.07, 89, [0.18, 0.28, 0.32], 0);
    // the high street in front of the shops, with its traffic
    var ry = hz + d * 0.47 + 1.3 * q0; g.fillStyle = airy("#b4aea4", 0.06); g.fillRect(0, ry - 0.9 * q0, W, 1.1 * q0); g.fillStyle = airy(scene.kind === "snow" ? "#a8aeb6" : "#66686c", 0.06); g.fillRect(0, ry, W, 5 * q0); g.fillStyle = "rgba(255,255,255,.4)"; for (x = 0; x < W; x += 6 * q0) g.fillRect(x, ry + 2.3 * q0, 3 * q0, 0.35 * q0);
    for (x = 10 * q0; x < W; x += 24 * q0) lamp(g, x, ry + 0.2 * q0, 8.5 * q0, 0.04);
    spot.cars.push({ y: ry + 1.9 * q0, x0: -8, x1: W + 8, s: 1.05 * q0, v: 12 * q0, n: Math.ceil(W / (70 * q0)), dir: -1 }, { y: ry + 4.4 * q0, x0: -8, x1: W + 8, s: 1.15 * q0, v: 14 * q0, n: Math.ceil(W / (62 * q0)), dir: 1 });
    street(0.83, 1.12, 0.02, 107, [0.42, 0.78, 1], 1.4);
    bloom(g, spot.glowC, 1);
    grain(g, 0, topY, W, crest - topY, 0.015);
    L.far = o.c; L.farBand = [Math.max(0, spot.dark > 0.35 ? hz - Math.max(W * 0.42, 130 * u) : topY), crest + H * 0.07];
  }
  /** Gardens and yards between the houses. */
  function texMix(a, b) { var A = rgb(a), B = rgb(b); return function (x, y, dep, v, out) { var n = smooth((fbm(x * 0.07 / u, y * 0.16 / u, 3) - 0.38) * 3.4), t = 0.84 + fbm(x * 0.5 / u, y * 0.8 / u, 2) * 0.3; for (var i = 0; i < 3; i++) out[i] = (A[i] + (B[i] - A[i]) * n) * t; }; }
  /** The nearest roofs, painted with the hill so they stand just below it. */
  function nearTown(g) {
    var d = crest - hz, q = clamp(d / 80, 0.8, u) * 1.5, x, i, tc = tone(scene.season === "autumn" ? "#a8682a" : scene.season === "winter" ? "#62564e" : scene.season === "spring" ? "#5f9440" : "#3c6634"), big = wide ? [[0.03, "semi", 2], [0.2, "terrace", 5], [0.52, "villa", 1], [0.74, "semi", 2], [0.9, "terrace", 4]] : [[-0.03, "terrace", 3], [0.36, "semi", 2]];
    var gl = hiLayer(); spot.glow = gl.g; seed = 149;
    big.forEach(function (b) { x = W * b[0]; houses(g, x, yNear(x + 14 * q) + 7 * q, q, { kind: b[1], n: b[2], fl: 2, haze: 0 }); });
    (wide ? [0.01, 0.17, 0.36, 0.39, 0.49, 0.62, 0.71, 0.87] : [0.29, 0.34, 0.66, 0.7]).forEach(function (f) { x = W * f; farTree(g, x, yNear(x) + 4 * u, (1.3 + rnd() * 0.7) * u, tc); });
    wins = wins.filter(function (w) { return w.g !== g || w.y + w.h < yNear(w.x) - 5 * u; }); // the hill hides the rest
    bloom(g, gl.c, 1);
  }
  /** A park lamp and a bench on the hill. */
  function parkBits(h) {
    var x = W * (wide ? 0.2 : 0.13), y = yNear(x) + 5 * u, s = u, night = scene.night, ir = tone("#2c3432"), wd = tone("#8a5e38"), i;
    var bx = W * (wide ? 0.255 : 0.25), by = yNear(bx) + 7 * u;
    h.fillStyle = "rgba(10,24,18,.28)"; h.beginPath(); h.ellipse(bx + 2 * s, by + 0.4 * s, 13 * s, 1.8 * s, 0, 0, 6.283); h.fill();
    h.fillStyle = ir; [-9.4, 8].forEach(function (q) { h.fillRect(bx + q * s, by - 11 * s, 1.3 * s, 11 * s); h.fillRect(bx + (q - 0.6) * s, by - 5.6 * s, 2.6 * s, 1 * s); });
    for (i = 0; i < 3; i++) { h.fillStyle = shadeH(wd, 0.16 - i * 0.07); h.fillRect(bx - 10.5 * s, by - (11 - i * 1.9) * s, 21 * s, 1.35 * s); }
    h.fillStyle = shadeH(wd, 0.22); h.fillRect(bx - 10.8 * s, by - 5 * s, 21.6 * s, 1.1 * s); h.fillStyle = shadeH(wd, -0.25); h.fillRect(bx - 10.8 * s, by - 3.9 * s, 21.6 * s, 0.8 * s);
    if (scene.kind === "snow") { h.fillStyle = "#ffffff"; h.fillRect(bx - 10.8 * s, by - 6 * s, 21.6 * s, 1.2 * s); h.fillRect(bx - 10.5 * s, by - 12 * s, 21 * s, 1.1 * s); }
    h.fillStyle = ir; h.fillRect(x - 0.8 * s, y - 40 * s, 1.6 * s, 40 * s); h.fillRect(x - 1.8 * s, y - 5 * s, 3.6 * s, 5 * s); h.fillRect(x - 1.3 * s, y - 14 * s, 2.6 * s, 1 * s); h.fillRect(x - 3.6 * s, y - 38 * s, 7.2 * s, 0.7 * s);
    h.fillStyle = spot.dark > 0.3 ? "#fff2cc" : tone("#e6ecec"); h.beginPath(); h.moveTo(x - 1.9 * s, y - 40 * s); h.lineTo(x + 1.9 * s, y - 40 * s); h.lineTo(x + 2.7 * s, y - 46 * s); h.lineTo(x - 2.7 * s, y - 46 * s); h.closePath(); h.fill();
    h.fillStyle = ir; h.beginPath(); h.moveTo(x - 3.3 * s, y - 46 * s); h.lineTo(x, y - 49.4 * s); h.lineTo(x + 3.3 * s, y - 46 * s); h.closePath(); h.fill(); h.fillRect(x - 0.4 * s, y - 51 * s, 0.8 * s, 2 * s);
    if (spot.dark > 0.3) spot.park = [x, y - 43 * s, y];
  }
  function parkGlow(g) { // the lamp's light on the air and the grass
    var p = spot.park; if (!p) return;
    var a = spot.dark, r = 46 * u, gr = g.createRadialGradient(p[0], p[1], 0, p[0], p[1], r); g.save(); g.globalCompositeOperation = "lighter";
    gr.addColorStop(0, "rgba(255,216,150," + (0.6 * a).toFixed(2) + ")"); gr.addColorStop(0.18, "rgba(255,190,110," + (0.24 * a).toFixed(2) + ")"); gr.addColorStop(1, "rgba(255,170,90,0)"); g.fillStyle = gr; g.fillRect(p[0] - r, p[1] - r, 2 * r, 2 * r);
    g.translate(p[0], p[2] + 6 * u); g.scale(1, 0.3); var pr = 60 * u, pg = g.createRadialGradient(0, 0, 0, 0, 0, pr); pg.addColorStop(0, "rgba(255,206,130," + (0.34 * a).toFixed(2) + ")"); pg.addColorStop(1, "rgba(255,190,110,0)"); g.fillStyle = pg; g.fillRect(-pr, -pr, 2 * pr, 2 * pr); g.restore();
  }

  /** The living part of a town or city: rooms switching on and off, televisions, traffic, boats and warning lights. */
  function animTown(g, ts, dt) {
    var i, k, dark = spot.dark || 0, night = scene.night;
    if (!still && wins.length) {
      winT -= dt;
      if (winT <= 0) { // a few windows a second are looked at again: someone comes home, goes to bed, leaves a room
        winT = 0.35; spot.tick = (spot.tick || 0) + 1;
        if (spot.tick % 90 === 0) { dark = spot.dark = Math.max(spot.dark * 0.98, darkness()); var hr = localHour(); spot.share = { h: litShare("h", dark, hr), o: litShare("o", dark, hr), s: litShare("s", dark, hr) }; }
        if (dark > 0.1) for (i = 0; i < 3; i++) {
          k = Math.floor(Math.random() * wins.length); var w = wins[k];
          if (i === 0 && w.kind !== "s") w.thr = Math.random();
          var on = w.thr < spot.share[w.kind];
          if (on !== w.lit) { w.lit = on; paintWin(w.g, w); }
        }
      }
      if (dark > 0.5) { // televisions flickering blue
        if (!spot.tv) { spot.tv = []; for (i = 0; i < wins.length && spot.tv.length < 9; i += 1 + Math.floor(wins.length / 60)) if (wins[i].kind === "h" && wins[i].lit && wins[i].g === spot.farG) spot.tv.push(wins[i]); }
        for (i = 0; i < spot.tv.length; i++) { var t = spot.tv[i]; if (!t.lit) continue; g.fillStyle = "rgba(130,170,255," + (0.35 + 0.3 * vnoise(ts * 3.1 + i * 9, i * 3.3)).toFixed(2) + ")"; g.fillRect(t.x, t.y, t.w, t.h); }
      }
    }
    var hrs = localHour(), busy = hrs > 0.5 && hrs < 5.5 ? 0.25 : hrs < 7 || hrs > 21.5 ? 0.6 : 1;
    (spot.cars || []).forEach(function (r, j) { // cars, with headlamps in front and red lights behind after dark
      var L0 = r.x1 - r.x0, cols = ["#c8ccd2", "#3a4250", "#a83a34", "#e8e8ea", "#35557e", "#787c84"];
      for (k = 0; k < Math.max(1, Math.round(r.n * busy)); k++) {
        var p = ((k + hash(k, j + 3) * 0.7) / r.n * L0 + (still ? 0 : ts * r.v * (0.92 + 0.16 * hash(k, j + 9)))) % L0, x = r.dir > 0 ? r.x0 + p : r.x1 - p, s = r.s, y = r.y, bus = hash(k * 3, j + 1) < 0.12;
        g.fillStyle = tone(bus ? "#b8332c" : cols[(k * 5 + j) % 6]);
        if (bus) { g.fillRect(x - 4 * s, y - 4 * s, 8 * s, 4 * s); g.fillStyle = dark > 0.3 ? "#ffe6ae" : tone("#5a6a78"); g.fillRect(x - 3.6 * s, y - 3.5 * s, 7.2 * s, 0.9 * s); g.fillRect(x - 3.6 * s, y - 1.9 * s, 7.2 * s, 0.8 * s); }
        else { g.fillRect(x - 2.1 * s, y - 1.2 * s, 4.2 * s, 1 * s); g.fillRect(x - 1.1 * s, y - 1.9 * s, 2.1 * s, 0.8 * s); }
        if (dark > 0.3) { var fx = x + r.dir * (bus ? 4 : 2.1) * s, bx = x - r.dir * (bus ? 4 : 2.1) * s; g.fillStyle = "rgba(255,244,214," + (0.22 * dark).toFixed(2) + ")"; g.beginPath(); g.moveTo(fx, y - 0.9 * s); g.lineTo(fx + r.dir * 8 * s, y - 1.3 * s); g.lineTo(fx + r.dir * 8 * s, y + 0.5 * s); g.closePath(); g.fill(); g.fillStyle = "#fff6dc"; g.fillRect(fx - 0.5 * s, y - 1.1 * s, 1 * s, 0.8 * s); g.fillStyle = "#ff4a3a"; g.fillRect(bx - 0.4 * s, y - 1.1 * s, 0.9 * s, 0.7 * s); }
      }
    });
    if (spot.river) { // lights trembling on the water, and a river boat
      var rv = spot.river, v = rv.v, hgt = rv.y1 - rv.y0;
      if (dark > 0.35) for (i = 0; i < spot.lampRefl.length; i++) for (k = 0; k < 7; k++) {
        var f = (k + 0.3) / 7, a = (0.5 - f * 0.4) * dark * (still ? 0.7 : 0.45 + 0.55 * Math.abs(Math.sin(ts * 2.3 + i * 1.7 + k * 2.1))), ww = (1.5 + f * 3.4) * v;
        g.fillStyle = "rgba(255,196,120," + a.toFixed(2) + ")"; g.fillRect(spot.lampRefl[i] - ww / 2 + (still ? 0 : Math.sin(ts * 1.7 + k * 1.3 + i) * v), rv.y0 + f * hgt * 0.8, ww, 1 * v);
      }
      var span = W * 1.5, bxp = W * 1.15 - (still ? W * 0.55 : (ts * 5 * v + W * 0.5) % span), byp = rv.y0 + hgt * 0.36, m = 1.15 * v;
      g.fillStyle = tone("#f2f4f4"); g.beginPath(); g.moveTo(bxp - 15 * m, byp - 2.6 * m); g.lineTo(bxp + 13 * m, byp - 2.6 * m); g.lineTo(bxp + 12 * m, byp); g.lineTo(bxp - 12 * m, byp); g.closePath(); g.fill();
      g.fillStyle = tone("#2a5a86"); g.fillRect(bxp - 12.4 * m, byp - 0.9 * m, 24.6 * m, 0.9 * m); g.fillStyle = tone("#e6eaec"); g.fillRect(bxp - 9 * m, byp - 5.4 * m, 19 * m, 2.9 * m);
      for (i = 0; i < 8; i++) { g.fillStyle = dark > 0.3 ? "#ffe2a0" : tone("#41586c"); g.fillRect(bxp - 8.2 * m + i * 2.3 * m, byp - 4.7 * m, 1.7 * m, 1.4 * m); }
      g.fillStyle = "rgba(255,255,255," + (night ? 0.14 : 0.4) + ")"; g.fillRect(bxp + 11 * m, byp - 0.3 * m, 17 * m, 0.6 * m); g.fillRect(bxp - 14 * m, byp, 28 * m, 0.5 * m);
      if (dark > 0.3) { g.fillStyle = "rgba(255,216,140,.25)"; g.fillRect(bxp - 8 * m, byp + 1 * m, 17 * m, 3.4 * m); }
    }
    if (dark > 0.3 && spot.spireTop && scene.land === "town") { var sq = spot.spireTop, sa = still ? 0.9 : 0.75 + 0.2 * Math.sin(ts * 1.3); g.fillStyle = "rgba(255,50,40," + (0.3 * sa).toFixed(2) + ")"; g.beginPath(); g.arc(sq[0], sq[1], 3.2 * u, 0, 6.283); g.fill(); g.fillStyle = "rgba(255,70,55," + sa.toFixed(2) + ")"; g.beginPath(); g.arc(sq[0], sq[1], 0.9 * u, 0, 6.283); g.fill(); }
    if (dark > 0.3) (spot.beacons || []).forEach(function (b, n) {
      var c = still ? 0.6 : (ts * 0.55 + n * 0.21) % 1; c = c < 0.35 ? Math.sin(c / 0.35 * Math.PI) : 0.08;
      g.fillStyle = "rgba(255,60,50," + (0.95 * c).toFixed(2) + ")"; g.beginPath(); g.arc(b[0], b[1], 1 * u, 0, 6.283); g.fill(); g.fillStyle = "rgba(255,60,50," + (0.22 * c).toFixed(2) + ")"; g.beginPath(); g.arc(b[0], b[1], 3.6 * u, 0, 6.283); g.fill();
    });
  }
  /** Traffic on the bridge, drawn after the land because the bridge stands in front of the river. */
  function animBridge(g, ts) {
    if (!spot.bridge) return;
    var at = spot.bridge.at, w = spot.bridge.w, n = 5, k;
    for (k = 0; k < n * 2; k++) {
      var away = k % 2, t = ((k * 0.137 + 0.05 + (still ? 0 : ts * 0.028)) % 1), q = at(away ? 1 - t : t), x = q.x + w * q.z * (away ? 0.32 : 0.7), z = q.z;
      if (q.y > crest + 2) continue;
      g.fillStyle = tone(["#c8ccd2", "#3a4250", "#a83a34", "#e8e8ea", "#35557e"][k % 5]); g.fillRect(x - 1.1 * z, q.y - 1.7 * z, 2.2 * z, 1.5 * z);
      if (spot.dark > 0.3) { g.fillStyle = away ? "#ff5040" : "#fff4d4"; g.fillRect(x - 1 * z, q.y - 1.1 * z, 0.7 * z, 0.6 * z); g.fillRect(x + 0.3 * z, q.y - 1.1 * z, 0.7 * z, 0.6 * z); }
    }
  }

  // ---------- the lands, near part ----------
  function landBeach() {
    var o = hiLayer(), g = o.g, night = scene.night, snow = scene.kind === "snow", tide = scene.tide == null ? 0.5 : scene.tide;
    var hiW = crest - (crest - hz) * 0.14, loW = hz + (crest - hz) * 0.36, wl = loW + (hiW - loW) * tide;
    var curve = function (x) { return (crest - hz) * 0.05 * Math.sin(x / W * 2.4 + 0.6); };
    spot.wl = function (x) { return wl + curve(x); };
    spot.hiW = function (x) { return hiW + curve(x) * 0.7; };
    var sand = tone(snow ? "#e8ecf0" : "#eedcb2"), sandD = tone(snow ? "#c8d2dc" : "#d2b886"), wet = tone(snow ? "#a8b4c0" : "#b4a07c");
    var hill = hiLayer(), h = hill.g, x;
    h.beginPath(); h.moveTo(0, H); for (x = 0; x <= W + 3; x += 3) h.lineTo(x, spot.wl(x)); h.lineTo(W, H); h.closePath();
    var sg = h.createLinearGradient(0, wl, 0, crest + H * 0.3);
    sg.addColorStop(0, wet); sg.addColorStop(clamp((spot.hiW(W / 2) - wl) / (crest + H * 0.3 - wl), 0.05, 0.6), mix(wet, sand, 0.6)); sg.addColorStop(1, sandD);
    h.fillStyle = sg; h.fill();
    h.save(); h.clip();
    // wet sand mirrors the sky near the water's edge
    var ws = h.createLinearGradient(0, wl, 0, wl + (crest - hz) * 0.25);
    ws.addColorStop(0, rgba(pal.sky[2], night ? 0.25 : 0.5)); ws.addColorStop(1, rgba(pal.sky[2], 0));
    h.fillStyle = ws; h.fillRect(0, wl - 4, W, (crest - hz) * 0.3);
    // dry sand above the high-water mark: lighter, with the strandline of seaweed and shells
    var dry = h.createLinearGradient(0, spot.hiW(W / 2) - 4, 0, spot.hiW(W / 2) + 10);
    dry.addColorStop(0, rgba(sand, 0)); dry.addColorStop(1, rgba(sand, 0.85));
    h.fillStyle = dry; h.beginPath(); h.moveTo(0, H); for (x = 0; x <= W + 3; x += 3) h.lineTo(x, Math.max(spot.wl(x), spot.hiW(x)) - 4); h.lineTo(W, H); h.closePath(); h.fill();
    mottle(h, wl, Math.min(H, crest + H * 0.36), function (x, y) { var d = Math.max(6, y - hz) / u; return [(x - W / 2) / d * 1.2, 1.2 * 0.9 * H / u / d + 30]; },
      [night ? "20,20,30" : "120,96,60", night ? "120,120,140" : "255,248,226"], night ? 0.25 : 0.32, 5);
    // wind ripples in the sand: fine curved lines that crowd together into the distance
    seed = 77;
    h.lineCap = "round";
    for (var r = 0; r < 70; r++) {
      var f = Math.pow(rnd(), 1.6), yy = spot.hiW(W / 2) + 2 + f * (H * 0.35), xs = rnd() * W, len = (30 + rnd() * 90) * u * (0.4 + f);
      h.strokeStyle = rnd() < 0.5 ? rgba(sandD, 0.5) : rgba("#ffffff", night ? 0.05 : 0.22); h.lineWidth = (0.5 + f) * u;
      h.beginPath(); h.moveTo(xs, yy); h.bezierCurveTo(xs + len * 0.3, yy - 1.5 * u, xs + len * 0.6, yy + 1.5 * u, xs + len, yy); h.stroke();
    }
    // the strandline
    for (var s = 0; s < Math.round(W / 3); s++) {
      var sx = rnd() * W, sy = spot.hiW(sx) + (rnd() - 0.3) * 3 * u;
      h.fillStyle = rnd() < 0.7 ? tone(rnd() < 0.5 ? "#4a4a2a" : "#6a5a32") : tone("#f4ece0"); h.globalAlpha = 0.7;
      h.beginPath(); h.ellipse(sx, sy, (0.6 + rnd() * 1.6) * u, (0.4 + rnd() * 0.6) * u, rnd() * 3, 0, 6.283); h.fill();
    }
    h.globalAlpha = 1;
    // pebbles and shells
    for (s = 0; s < 60; s++) { var px = rnd() * W, py = spot.hiW(px) + 6 + Math.pow(rnd(), 1.4) * H * 0.2, pr = (0.6 + rnd() * 1.4) * u * (1 + (py - crest) / H * 2); h.fillStyle = tone(["#8a8478", "#b8b0a0", "#6a6660", "#f0e8dc"][Math.floor(rnd() * 4)]); h.beginPath(); h.ellipse(px, py, pr, pr * 0.6, 0, 0, 6.283); h.fill(); }
    // dark rocks with weed on the left, wet and shining
    [[0.05, 0.4, 16], [0.13, 0.62, 10], [0.02, 0.9, 22]].forEach(function (rk) {
      var rx = W * rk[0], ry = spot.wl(rx) + (crest - spot.wl(rx)) * rk[1] + 4 * u, rw = rk[2] * u;
      var rg = h.createLinearGradient(0, ry - rw * 0.6, 0, ry); rg.addColorStop(0, tone("#6a6660")); rg.addColorStop(1, tone("#2e2c2a"));
      h.fillStyle = rg; h.beginPath(); h.moveTo(rx - rw, ry); h.quadraticCurveTo(rx - rw * 0.8, ry - rw * 0.55, rx - rw * 0.1, ry - rw * 0.6); h.quadraticCurveTo(rx + rw * 0.7, ry - rw * 0.5, rx + rw, ry); h.closePath(); h.fill();
      h.fillStyle = tone("#3e4a26"); h.globalAlpha = 0.85; h.beginPath(); h.ellipse(rx, ry - rw * 0.08, rw * 0.95, rw * 0.12, 0, 0, 6.283); h.fill(); h.globalAlpha = 1;
      h.fillStyle = "rgba(255,255,255," + (night ? 0.08 : 0.3) + ")"; h.beginPath(); h.ellipse(rx - rw * 0.25, ry - rw * 0.45, rw * 0.3, rw * 0.06, -0.2, 0, 6.283); h.fill();
    });
    // rock pools left by the tide, with the sky in them
    [[0.2, 0.55, 15], [0.31, 0.95, 21], [0.1, 1.25, 12]].forEach(function (q) {
      var x0 = W * q[0], y0 = spot.wl(x0) + (crest - spot.wl(x0)) * q[1] + 5 * u, r = q[2] * u, i, n = 7, pg = h.createLinearGradient(0, y0 - r * 0.2, 0, y0 + r * 0.2); pg.addColorStop(0, mixH(pal.sky[2], tone("#8a8468"), 0.35)); pg.addColorStop(1, mixH(pal.sky[1], tone("#8a8468"), 0.45));
      for (i = 0; i < n; i++) { var a = 3.3 + (i + rnd() * 0.7) / n * 2.9, rr1 = r * (0.86 + rnd() * 0.3), w1 = (1.6 + rnd() * 4.4) * u; h.fillStyle = tone(i % 3 ? "#57524c" : "#6f6a60"); h.beginPath(); h.ellipse(x0 + Math.cos(a) * rr1, y0 + Math.sin(a) * rr1 * 0.24, w1, w1 * 0.55, 0, 0, 6.283); h.fill(); }
      h.fillStyle = pg; h.beginPath(); h.ellipse(x0, y0, r * 0.9, r * 0.2, 0, 0, 6.283); h.fill(); h.fillStyle = "rgba(40,60,40,.35)"; h.beginPath(); h.ellipse(x0 + r * 0.3, y0 + r * 0.06, r * 0.4, r * 0.06, 0, 0, 6.283); h.fill();
      for (i = 0; i < 3; i++) { var a2 = 0.2 + i * 1.1 + rnd() * 0.5, w2 = (1.8 + rnd() * 3) * u, x2 = x0 + Math.cos(a2) * r, y2 = y0 + Math.sin(a2) * r * 0.24; h.fillStyle = tone("#7d776c"); h.beginPath(); h.ellipse(x2, y2, w2, w2 * 0.6, 0, Math.PI, 0); h.fill(); h.fillStyle = tone("#4c5a2c"); h.beginPath(); h.ellipse(x2, y2, w2 * 0.9, w2 * 0.22, 0, 0, 6.283); h.fill(); }
    });
    if (!night) [[0.44, 0.7, 1], [0.49, 0.8, -1], [0.38, 1.3, 1]].forEach(function (q, k) { // herring gulls standing on the wet sand
      var x0 = W * q[0], y0 = spot.wl(x0) + (crest - spot.wl(x0)) * q[1] + 6 * u, s = (0.95 + k * 0.16) * u, f = q[2]; h.fillStyle = "rgba(60,50,40,.22)"; h.beginPath(); h.ellipse(x0, y0 + 0.2 * s, 4 * s, 0.7 * s, 0, 0, 6.283); h.fill();
      h.strokeStyle = tone("#d8a090"); h.lineWidth = 0.5 * s; h.beginPath(); h.moveTo(x0 - 0.5 * s, y0); h.lineTo(x0 - 0.4 * s, y0 - 2.4 * s); h.moveTo(x0 + 0.7 * s, y0); h.lineTo(x0 + 0.6 * s, y0 - 2.4 * s); h.stroke();
      h.fillStyle = tone("#fbfbf8"); h.beginPath(); h.ellipse(x0, y0 - 3.7 * s, 3.5 * s, 1.7 * s, -0.14 * f, 0, 6.283); h.fill(); h.beginPath(); h.ellipse(x0 + f * 2.8 * s, y0 - 5.7 * s, 1.25 * s, 1.15 * s, 0, 0, 6.283); h.fill(); h.beginPath(); h.moveTo(x0 + f * 1.6 * s, y0 - 4.4 * s); h.lineTo(x0 + f * 2 * s, y0 - 6 * s); h.lineTo(x0 + f * 3.7 * s, y0 - 5 * s); h.closePath(); h.fill();
      h.fillStyle = tone("#a9b4bf"); h.beginPath(); h.ellipse(x0 - f * 0.7 * s, y0 - 4.1 * s, 3 * s, 1.15 * s, -0.1 * f, 0, 6.283); h.fill(); h.fillStyle = tone("#2e3034"); h.beginPath(); h.moveTo(x0 - f * 2.6 * s, y0 - 4.3 * s); h.lineTo(x0 - f * 5.2 * s, y0 - 3.4 * s); h.lineTo(x0 - f * 2.6 * s, y0 - 3.4 * s); h.closePath(); h.fill();
      h.fillStyle = tone("#e8b83a"); h.fillRect(x0 + f * 3.9 * s - (f < 0 ? 1.4 * s : 0), y0 - 5.8 * s, 1.4 * s, 0.6 * s); h.fillStyle = "#2a2a2a"; h.fillRect(x0 + f * 3.1 * s, y0 - 6.1 * s, 0.4 * s, 0.4 * s);
    });
    h.restore();
    // sand dunes on the right with marram grass (the grass itself moves; see the blades)
    var duneX = wide ? W * 0.8 : W * 0.82;
    spot.duneX = duneX;
    spot.dune = function (x) { var f = clamp((x - duneX) / (W - duneX + 30 * u), 0, 1); return crest + 2 * u - Math.pow(Math.sin(f * Math.PI * 0.7), 1.2) * 27 * u; };
    var dl = hiLayer(), hm = h; h = dl.g;
    h.beginPath(); h.moveTo(duneX - 30 * u, crest + 3 * u); for (x = duneX - 30 * u; x <= W + 3; x += 3) h.lineTo(x, Math.min(spot.dune(x), crest + 3 * u)); h.lineTo(W + 3, crest + 3 * u); h.closePath();
    var dg = h.createLinearGradient(0, crest - 50 * u, 0, crest + 3 * u); dg.addColorStop(0, mix(sand, "#ffffff", night ? 0 : 0.25)); dg.addColorStop(0.7, sand); dg.addColorStop(1, mix(sand, sandD, 0.5));
    h.fillStyle = dg; h.fill();
    var df = h.createLinearGradient(0, crest - 5 * u, 0, crest + 3 * u); df.addColorStop(0, "rgba(0,0,0,0)"); df.addColorStop(1, "#000"); h.globalCompositeOperation = "destination-out"; h.fillStyle = df; h.fillRect(0, crest - 5 * u, W, 9 * u); h.globalCompositeOperation = "source-over"; // 1.15: its foot melts into the beach, no cut edge
    // 1.15: marram grass along the crest: loose clumps of fine blades in three greens along the top, with a few loose tufts on the bare sand below (Jac: less grass on the slope)
    var mc = scene.kind === "snow" ? [tone("#98a294"), tone("#b8c0b4"), tone("#dfe4e0")] : [tone("#6e8048"), tone("#8e9e5c"), tone("#b8b878")]; h.globalAlpha = 0.9;
    for (s = 0; s < (wide ? 85 : 55); s++) {
      var cx0 = duneX - 18 * u + rnd() * (W - duneX + 24 * u), top0 = spot.dune(cx0); if (top0 > crest) continue;
      var cy0 = Math.min(crest + 1.5 * u, top0 + (s % 14 ? Math.pow(rnd(), 1.6) * 7 : 9 + rnd() * 9) * u), nb = 4 + Math.floor(rnd() * 5);
      for (var bq = 0; bq < nb; bq++) { var bx = cx0 + (rnd() - 0.5) * 5 * u, bl = (5 + rnd() * 9) * u, ba = -Math.PI / 2 + (rnd() - 0.5) * 1.1 - 0.15; h.strokeStyle = mc[Math.floor(rnd() * 3)]; h.lineWidth = (0.4 + rnd() * 0.3) * u; h.beginPath(); h.moveTo(bx, cy0); h.quadraticCurveTo(bx + Math.cos(ba) * bl * 0.5, cy0 + Math.sin(ba) * bl * 0.6, bx + Math.cos(ba) * bl, cy0 + Math.sin(ba) * bl); h.stroke(); }
    }
    h.globalAlpha = 1;
    L.dune = dl.c; h = hm;
    grain(h, 0, wl - 4, W, H, 0.03);
    softFade(hill);
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(hill.c, 0, 0); g.setTransform(DPR, 0, 0, DPR, 0, 0);
    L.land = o.c; L.landBand = [Math.max(0, Math.min(wl - 6, crest - 60 * u)), H];
  }
  function landWith(opts, plant) {
    return function () {
      var o = hiLayer();
      trees = [];
      if (scene.land === "lake") lakeShore(o.g);
      if (opts.front) opts.front(o.g);
      nearHill(o.g, opts);
      seed = 211; plant(treeSpots());
      finishLand(o);
    };
  }

  // ---------- 1.11: the real sun and moon ----------
  // Where the sun and moon really are in the sky above you right now, worked out from the date, the time and your
  // place (standard astronomy formulas, accurate to a fraction of a degree, which is plenty for a picture). The
  // picture looks south (north in the southern half of the world), so the sun rises at the left edge, is highest
  // in the middle at midday and sets at the right edge; the moon does the same at its own times. The moon shows
  // the part that is really lit tonight, tilted the way you would see it.
  var RAD = Math.PI / 180, J2000 = 2451545, OBL = RAD * 23.4397;
  function toDays(ms) { return ms / 86400000 - 0.5 + 2440588 - J2000; }
  function rightAsc(l, b) { return Math.atan2(Math.sin(l) * Math.cos(OBL) - Math.tan(b) * Math.sin(OBL), Math.cos(l)); }
  function declin(l, b) { return Math.asin(Math.sin(b) * Math.cos(OBL) + Math.cos(b) * Math.sin(OBL) * Math.sin(l)); }
  function sunCoords(d) {
    var M = RAD * (357.5291 + 0.98560028 * d), C = RAD * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)), L = M + C + RAD * 102.9372 + Math.PI;
    return { dec: declin(L, 0), ra: rightAsc(L, 0) };
  }
  function moonCoords(d) {
    var L = RAD * (218.316 + 13.176396 * d), M = RAD * (134.963 + 13.064993 * d), F = RAD * (93.272 + 13.22935 * d);
    var l = L + RAD * 6.289 * Math.sin(M), b = RAD * 5.128 * Math.sin(F);
    return { ra: rightAsc(l, b), dec: declin(l, b), dist: 385001 - 20905 * Math.cos(M) };
  }
  /** Altitude above the horizon and azimuth (from due south, west positive) in radians, and the parallactic angle. */
  function bodyPos(ms, lat, lon, moon) {
    var phi = RAD * lat, d = toDays(ms), c = moon ? moonCoords(d) : sunCoords(d), Hh = RAD * (280.16 + 360.9856235 * d) + RAD * lon - c.ra;
    var h = Math.asin(Math.sin(phi) * Math.sin(c.dec) + Math.cos(phi) * Math.cos(c.dec) * Math.cos(Hh));
    if (moon && h > -0.05) h += RAD * 0.017 / Math.tan(h + RAD * 10.26 / (h + RAD * 5.1)); // the air lifts it a little near the horizon
    return { alt: h, az: Math.atan2(Math.sin(Hh), Math.cos(Hh) * Math.sin(phi) - Math.tan(c.dec) * Math.cos(phi)),
      pa: Math.atan2(Math.sin(Hh), Math.tan(phi) * Math.cos(c.dec) - Math.sin(c.dec) * Math.cos(Hh)) };
  }
  /** How much of the moon is lit (0 to 1), whether it is waxing, and the direction of its lit side on the sky. */
  function moonIllum(ms) {
    var d = toDays(ms), s = sunCoords(d), m = moonCoords(d), sd = 149598000;
    var phi = Math.acos(clamp(Math.sin(s.dec) * Math.sin(m.dec) + Math.cos(s.dec) * Math.cos(m.dec) * Math.cos(s.ra - m.ra), -1, 1));
    var inc = Math.atan2(sd * Math.sin(phi), m.dist - sd * Math.cos(phi));
    var ang = Math.atan2(Math.cos(s.dec) * Math.sin(s.ra - m.ra), Math.sin(s.dec) * Math.cos(m.dec) - Math.cos(s.dec) * Math.sin(m.dec) * Math.cos(s.ra - m.ra));
    return { frac: (1 + Math.cos(inc)) / 2, angle: ang };
  }
  function facing(az, lat) { if (lat >= 0) return az; var a = az - Math.PI; while (a <= -Math.PI) a += 2 * Math.PI; return -a; }
  /** Where the body rises and sets (as azimuths in the picture's frame) and how high it gets, from a 28-hour scan. */
  function track(ms, lat, lon, moon) {
    var step = 900000, prev = null, rise = null, set = null, rk = 99, sk = 99, top = 0.1;
    for (var k = -56; k <= 56; k++) {
      var p = bodyPos(ms + k * step, lat, lon, moon);
      if (p.alt > top) top = p.alt;
      if (prev) {
        if (prev.alt < 0 && p.alt >= 0 && Math.abs(k) < rk) { rk = Math.abs(k); rise = facing(p.az, lat); }
        if (prev.alt >= 0 && p.alt < 0 && Math.abs(k) < sk) { sk = Math.abs(k); set = facing(prev.az, lat); }
      }
      prev = p;
    }
    if (rise == null || set == null || set - rise < 0.6) { rise = -2.3; set = 2.3; }
    return { rise: rise, set: set, top: top };
  }
  var BOD = null;
  function bodies() {
    var now = Date.now(), lat = scene.lat == null ? 51.07 : scene.lat, lon = scene.lon == null ? -1.79 : scene.lon;
    if (BOD && now - BOD.t < 10000 && BOD.W === W && BOD.H === H && BOD.lat === lat && BOD.hz === hz) return BOD;
    var b = BOD && BOD.lat === lat && now - BOD.rt < 600000 ? BOD : { rt: now, lat: lat, sr: track(now, lat, lon, false), mr: track(now, lat, lon, true) };
    function place(p, tr) {
      var fa = facing(p.az, lat);
      return { alt: p.alt, x: W * (0.06 + 0.88 * (fa - tr.rise) / (tr.set - tr.rise)), y: hz - (hz - H * 0.075) * clamp(p.alt / (62 * RAD), -0.25, 1), pa: p.pa };
    }
    b.sun = place(bodyPos(now, lat, lon, false), b.sr);
    b.moon = place(bodyPos(now, lat, lon, true), b.mr);
    var il = moonIllum(now);
    b.moon.frac = il.frac; b.moon.rot = il.angle - b.moon.pa; // the lit side's direction, measured from straight up
    if (lat < 0) b.moon.rot += Math.PI;
    b.t = now; b.W = W; b.H = H; b.hz = hz;
    return (BOD = b);
  }
  /** Draws the moon as it really looks tonight: its lit part, the faint earthshine on the rest, and its dark seas. */
  function drawMoonDisc(g, x, y, r, alpha) {
    var m = bodies().moon, f = m.frac, k = 1 - 2 * f; // k: 1 new, -1 full
    g.save(); g.globalAlpha = alpha; g.translate(x, y);
    g.beginPath(); g.arc(0, 0, r, 0, 6.283); g.clip();
    if (scene.night) { g.fillStyle = "rgba(60,72,100,.55)"; g.fillRect(-r, -r, r * 2, r * 2); } // earthshine
    // turn so the lit side faces the sun (rot: from straight up, turning towards the east, which is the left)
    g.rotate(Math.atan2(-Math.cos(m.rot), -Math.sin(m.rot)));
    var lg = g.createRadialGradient(r * 0.3, -r * 0.2, 0, 0, 0, r);
    lg.addColorStop(0, scene.night ? "#f6f8ff" : "#ffffff"); lg.addColorStop(1, scene.night ? "#d4dcf0" : "#e6ecf6");
    g.fillStyle = lg; g.beginPath();
    g.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, false);
    g.ellipse(0, 0, Math.max(0.01, Math.abs(k) * r), r, 0, Math.PI / 2, -Math.PI / 2, k > 0);
    g.fill();
    g.setTransform(DPR, 0, 0, DPR, 0, 0); g.translate(x, y);
    // the dark "seas" (maria), fixed to the moon's face
    g.globalCompositeOperation = "source-atop"; g.fillStyle = "rgba(110,120,150,.22)";
    [[-0.28, -0.3, 0.24, 0.18], [0.05, -0.38, 0.17, 0.13], [0.3, -0.05, 0.2, 0.15], [-0.05, 0.08, 0.15, 0.2], [-0.38, 0.18, 0.12, 0.1], [0.12, 0.42, 0.1, 0.07]].forEach(function (c) {
      g.beginPath(); g.ellipse(c[0] * r, c[1] * r, c[2] * r, c[3] * r, c[0] * 2, 0, 6.283); g.fill();
    });
    g.fillStyle = "rgba(255,255,255,.35)"; g.beginPath(); g.arc(-0.12 * r, 0.62 * r, 0.05 * r, 0, 6.283); g.fill(); // a bright young crater
    g.restore();
  }

  // ---------- 1.11: the lakeside, as it always was (now with blue hills far behind) ----------
  function lakeShore(g) {
    var sl = shoreLine(), x;
    g.save();
    g.beginPath(); g.moveTo(0, sl);
    for (x = 0; x <= spot.shoreEnd; x += 3) g.lineTo(x, yShore(x));
    g.lineTo(spot.shoreEnd, sl); g.closePath();
    var sg = g.createLinearGradient(0, hz - H * 0.05, 0, sl);
    sg.addColorStop(0, pal.shore[0]); sg.addColorStop(1, pal.shore[1]);
    g.fillStyle = sg; g.fill();
    g.clip();
    fields(g, sl, scene.kind === "snow", scene.night);
    flock(g, yShore, W * 0.14, spot.shoreEnd * 0.8, 7 * u, 14 * u, 9, 0.8 * u);
    cottage(g, spot.cottage, yShore(spot.cottage) + 15 * u, u);
    g.fillStyle = rgba(pal.sky[2], scene.night ? 0.12 : 0.28); g.fillRect(0, hz - H * 0.08, spot.shoreEnd, sl - hz + H * 0.08);
    g.restore();
  }
  /** Distant mountains, blue with distance, that stand behind every lowland scene on a clear enough day. */
  function blueRange(g, amp, ph) {
    if (scene.fog || scene.kind === "storm" || scene.rain > 1) return;
    var top = rline(hz - H * 0.012, amp || H * 0.045, 3.4, ph || 2.9, 4, true), far = scene.night ? mixH(pal.far, pal.sky[1], 0.3) : mixH(tone("#5f74a0"), pal.sky[2], grey() ? 0.45 : 0.22);
    terrain(g, [{ top: top, depth: H * 0.05, haze: scene.night ? 0.15 : 0.2, mist: 0.4, lit: 0.5, dark: 0, tex: texSmooth(far, 0.1) }], bandTop([{ top: top }], 0), hz + 1);
  }
  function farLake() {
    var o = hiLayer(), g = o.g, haze = pal.sky[2], wa = pal.water;
    var bottom = crest + H * 0.04;
    var wg = g.createLinearGradient(0, hz, 0, bottom);
    wg.addColorStop(0, wa[0]); wg.addColorStop(0.45, wa[1]); wg.addColorStop(1, wa[2]);
    g.fillStyle = wg; g.fillRect(0, hz, W, H - hz);
    seed = 61;
    var nS = Math.round(W * 0.9), streakDark = shade(wa[1], -0.3);
    for (var b = 0; b < nS; b++) {
      var f = Math.pow(rnd(), 1.7), by = hz + 1 + f * (bottom - hz), bx = rnd() * W * 1.2 - W * 0.1, bw = (20 + rnd() * 160) * u * (0.4 + f);
      var light = rnd() < 0.62;
      g.fillStyle = light ? "#ffffff" : streakDark; g.globalAlpha = light ? (scene.night ? 0.05 : 0.16) * (0.4 + rnd()) : 0.06 + rnd() * 0.08;
      g.fillRect(bx, by, bw, (0.5 + f * 1.6) * Math.max(1, u * 0.8));
    }
    g.globalAlpha = 1;
    mottle(g, hz + 1, bottom, function (x, y) { var p = clamp((y - hz) / (bottom - hz), 0.02, 1); return [x / (90 * p + 12) / u, (y - hz) / (2.2 * p + 0.5) / u]; },
      [scene.night ? "8,16,40" : shade(wa[1], -0.35).replace(/^rgb\(|\)$/g, ""), scene.night ? "120,140,190" : "255,255,255"], scene.night ? 0.2 : 0.22, 4);
    var hills = hiLayer(), mainG = g;
    g = hills.g;
    blueRange(g, H * 0.04, 6.1);
    function row(yb, amp, fq, ph, col, from, to) {
      g.fillStyle = col; g.beginPath(); g.moveTo(from, hz + 1);
      for (var xx = from; xx <= to; xx += 3) {
        var e = Math.sin(Math.PI * clamp((xx - from) / (to - from), 0, 1));
        g.lineTo(xx, yb - amp * e * (0.6 + 0.4 * Math.sin(xx * fq + ph)) - amp * 0.25 * e * Math.sin(xx * fq * 3.1 + ph));
      }
      g.lineTo(to, hz + 1); g.closePath(); g.fill();
    }
    var farCol = mix(pal.far, haze, 0.35);
    row(hz, H * 0.02, 6 / W, 1.3, mix(pal.far, haze, 0.6), W * 0.25, W * 1.15);
    row(hz, H * 0.028, 9 / W, 4.1, farCol, W * 0.66, W * 1.08);
    row(hz, H * 0.012, 20 / W, 2.2, mix(pal.far, haze, 0.45), W * (wide ? 0.18 : 0.33), W * (wide ? 0.27 : 0.45));
    row(hz, H * 0.016, 11 / W, 0.4, mix(pal.far, haze, 0.5), -W * 0.05, W * 0.3);
    g.globalCompositeOperation = "source-atop";
    var hl = g.createLinearGradient(0, hz - H * 0.035, 0, hz);
    hl.addColorStop(0, rgba("#ffffff", scene.night ? 0.02 : 0.1)); hl.addColorStop(1, rgba(haze, 0.35));
    g.fillStyle = hl; g.fillRect(0, hz - H * 0.05, W, H * 0.05 + 1);
    g.globalCompositeOperation = "source-over";
    g = mainG;
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(hills.c, 0, 0);
    if (!scene.fog) {
      var kk = 0.7;
      g.save(); g.beginPath(); g.rect(0, hz * DPR, W * DPR, H * 0.06 * DPR); g.clip();
      g.globalAlpha = scene.rain ? 0.12 : 0.22; g.filter = "blur(" + (1.2 * DPR) + "px)";
      g.setTransform(1, 0, 0, -kk, 0, hz * DPR * (1 + kk)); g.drawImage(hills.c, 0, 0);
      g.restore(); g.filter = "none"; g.globalAlpha = 1;
    }
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
    g.fillStyle = rgba(haze, 0.25); g.fillRect(0, hz, W, 2);
    var hg = g.createLinearGradient(0, hz - H * 0.04, 0, hz + 6);
    hg.addColorStop(0, rgba(haze, 0)); hg.addColorStop(1, rgba(haze, scene.fog ? 0.75 : 0.5));
    g.fillStyle = hg; g.fillRect(0, hz - H * 0.04, W, H * 0.04 + 6);
    lighthouse(g, spot.light, hz + (crest - hz) * 0.2, u);
    var lx = spot.light, ly = hz + (crest - hz) * 0.2;
    g.fillStyle = rgba(scene.night ? "#9aa6bd" : "#ffffff", 0.14); g.fillRect(lx - 3 * u, ly + 1, 6 * u, 10 * u);
    grain(g, 0, hz - H * 0.1, W, bottom - hz + H * 0.1, 0.015);
    spot.water = { y0: hz + 1, y1: crest + 10 };
    L.far = o.c; L.farBand = [hz - H * 0.1, crest + H * 0.07];
  }

  // ---------- 1.11: the photo look ----------
  /**
   * Drifts of wildflowers like a spring hillside photo: purple spikes (like lupins and vetch) and yellow sprays
   * (like buttercups and mustard) grow together in broad swathes rather than dotted about, bigger and more open
   * the nearer they are. What flowers depends on the place and the season (see flowerCols).
   */
  function flowerDrifts(h, land) {
    var s = scene.season, snow = scene.kind === "snow";
    if (snow || s === "winter") return;
    var night = scene.night, cols = flowerCols(land), purple = [], yellow = [], other = [];
    cols.forEach(function (c) { var q = rgb(c); if (q[2] > q[1] + 20) purple.push(c); else if (q[0] > 200 && q[1] > 170 && q[2] < 150) yellow.push(c); else other.push(c); });
    if (!night && (land === "lake" || land === "downs" || land === "flat" || land === "town" || land === "city") && (s === "spring" || s === "summer")) {
      purple.push(tone("#7a5ad0"), tone("#9070e0"), tone("#6a4ab8")); yellow.push(tone("#f4d020"), tone("#ffe23a"), tone("#e8c018"));
    }
    var amt = (s === "spring" ? 1 : s === "summer" ? 0.85 : 0.35) * ({ moor: 0.55, mountains: 0.4, forest: 0.5, wetland: 0.6, town: 0.3, city: 0.25, dales: 0.75, cliffs: 0.8 }[land] || 1), n = Math.round(W * 4.5 * amt), i;
    seed = 401;
    for (i = 0; i < n; i++) {
      var x = rnd() * W, depth = Math.pow(rnd(), 1.6) * H * 0.16, y = yNear(x) + 2 + depth, p = 1 + depth / (H * 0.03);
      var mp = fbm(x / (W * 0.18) + 3.3, depth / (H * 0.05) + 1.1, 3), my = fbm(x / (W * 0.15) + 9.1, depth / (H * 0.05) + 6.7, 3);
      var r0 = (0.38 + rnd() * 0.36) * u * Math.min(p, 4);
      if (purple.length && mp > 0.56 && rnd() < (mp - 0.5) * 3) { // a spike of small flowers, darker at the top
        var c = purple[Math.floor(rnd() * purple.length)], hgt = r0 * (4 + rnd() * 4), k;
        h.fillStyle = shade(c, -0.4); h.globalAlpha = 0.7; h.fillRect(x - r0 * 0.15, y - hgt, r0 * 0.3, hgt);
        for (k = 0; k < 7; k++) { var t = k / 6; h.fillStyle = k > 4 ? shade(c, -0.15) : k < 2 ? shade(c, 0.12) : c; h.globalAlpha = 0.95; h.beginPath(); h.ellipse(x + (k % 2 ? 0.35 : -0.35) * r0, y - hgt * (0.25 + t * 0.75), r0 * (1 - t * 0.45), r0 * 0.75 * (1 - t * 0.4), 0, 0, 6.283); h.fill(); }
      } else if (yellow.length && my > 0.55 && rnd() < (my - 0.48) * 3) { // a loose spray of yellow
        var cy = yellow[Math.floor(rnd() * yellow.length)];
        for (k = 0; k < 5; k++) { h.fillStyle = k ? cy : shade(cy, -0.25); h.globalAlpha = 0.95; h.beginPath(); h.arc(x + (rnd() - 0.5) * r0 * 4, y - r0 * (1 + rnd() * 3), r0 * (0.7 + rnd() * 0.5), 0, 6.283); h.fill(); }
      } else if (other.length && rnd() < 0.08) {
        h.fillStyle = other[Math.floor(rnd() * other.length)]; h.globalAlpha = 0.9; h.beginPath(); h.arc(x, y - r0, r0 * 0.8, 0, 6.283); h.fill();
      }
    }
    h.globalAlpha = 1;
  }
  /** Long lush grass in the foreground, lit through from the sun's side, the blades longer the nearer they are. */
  // 1.12: flower meadows only where they really are; elsewhere what grows there
  var MEADOW = { lake: 1, flat: 1, downs: 1, dales: 1, wetland: 1 };
  /** kind: heather (moor), fell (rough grass, bilberry, bracken), thrift (clifftop turf and sea pinks), wood (ferns, moss, bluebells), park (mown grass, daisies) */
  function wild(h, kind) {
    var s = scene.season, snow = scene.kind === "snow", night = scene.night, i, j, L1 = [], warm = s === "spring" || s === "summer";
    longGrass(h, { heather: 0.62, fell: 0.7, thrift: 0.42, wood: 0.5, park: 0.3 }[kind]);
    if (snow && kind !== "heather") return;
    seed = 431;
    var dens = { heather: 0.8, fell: 0.36, thrift: warm ? 0.5 : 0.2, wood: 0.34, park: 0.5 }[kind];
    for (i = 0; i < W * dens; i++) { var x = rnd() * W, f = Math.pow(rnd(), 1.35), depth = 2 * u + f * H * (kind === "heather" ? 0.27 : 0.21), pat = fbm(x / (W * 0.2) + 2.2, depth / (H * 0.05) + 4.4, 3); if (rnd() < (depth / H - 0.13) / 0.12) continue; L1.push([depth, x, pat, rnd()]); }
    L1.sort(function (a, b) { return a[0] - b[0]; });
    function rose(a) { return a[Math.floor(rnd() * a.length)]; }
    var hea = (s === "summer" ? ["#a45a9c", "#8e4c8e", "#b870ac", "#7a4478"] : s === "autumn" ? ["#8a5468", "#7a4c5c", "#94626e", "#6c4450"] : ["#6e5448", "#5c463c", "#7c6252", "#54463a"]).map(function (c) { return tone(c); }), bil = (s === "autumn" ? ["#8a4a34", "#6f6a3a", "#a05a3a"] : s === "winter" ? ["#66603c", "#565434"] : ["#5e8a3a", "#4e7a32", "#74a048"]).map(function (c) { return tone(c); });
    L1.forEach(function (q) {
      var y = yNear(q[1]) + q[0], x = q[1], p = (1 + q[0] / (H * 0.045)) * u, n, c, r = q[3], a, l;
      if (kind === "heather" || kind === "fell" && q[2] > 0.56) { // a springy cushion of heather or bilberry
        if (kind === "heather" && q[2] < 0.42) return;
        var hc = kind === "heather" ? q[2] > 0.48 || r < 0.5 : r < 0.3, cs = hc ? hea : bil, wd = (5 + r * 5) * p, ht = wd * 0.5;
        h.fillStyle = "rgba(18,24,18,.26)"; h.beginPath(); h.ellipse(x, y, wd * 1.05, wd * 0.2, 0, 0, 6.283); h.fill();
        h.fillStyle = shadeH(cs[1], -0.42); h.beginPath(); h.ellipse(x, y, wd, ht, 0, Math.PI, 0); h.fill();
        for (j = 0; j < 46; j++) { a = -rnd() * 3.1416; l = Math.sqrt(rnd()); var dx = Math.cos(a) * l * wd, dy = Math.sin(a) * l * ht; c = rose(cs); h.strokeStyle = shadeH(c, clamp(-dy / ht * 0.34 - 0.16 + (rnd() - 0.5) * 0.2, -0.4, 0.3)); h.lineWidth = 0.62 * p; h.lineCap = "round"; h.beginPath(); h.moveTo(x + dx, y + dy); h.lineTo(x + dx * 1.08 + (rnd() - 0.5) * p, y + dy - (1.3 + rnd() * 1.6) * p); h.stroke(); }
        if (snow) { h.fillStyle = night ? "rgba(150,164,184,.8)" : "rgba(255,255,255,.92)"; for (j = 0; j < 22; j++) { h.beginPath(); a = -rnd() * 3.1416; h.ellipse(x + Math.cos(a) * wd * 0.92, y + Math.sin(a) * ht * (0.75 + rnd() * 0.4) - 0.8 * p, wd * (0.07 + rnd() * 0.08), wd * 0.05, 0, 0, 6.283); h.fill(); } }
      } else if (kind === "thrift" && q[2] > 0.5) { // a cushion of sea pinks: round heads on thin stalks over a tight mat of leaves
        n = 5 + Math.floor(r * 7); var wd2 = (3 + r * 3) * p; h.lineWidth = 0.45 * p; for (l = 0; l < 3; l++) { h.strokeStyle = shade(pal.grass[1], -0.16 + l * 0.13); h.beginPath(); for (j = 0; j < 12; j++) { a = (rnd() - 0.5) * 2; h.moveTo(x + a * wd2 * 0.7, y); h.lineTo(x + a * wd2, y - (0.8 + rnd() * 1.5) * p); } h.stroke(); }
        if (!warm) return;
        for (j = 0; j < n; j++) { var tx = x + (rnd() - 0.5) * wd2 * 1.9, th = (2.6 + rnd() * 2.8) * p, hr = (0.62 + rnd() * 0.3) * p; c = night ? "#7a7a98" : tone(rose(r > 0.86 ? ["#f8f4ee", "#ffffff"] : ["#e88cb4", "#f2a6c4", "#d878a4", "#f4b8d0"])); h.strokeStyle = shade(pal.grass[1], -0.1); h.lineWidth = 0.28 * p; h.beginPath(); h.moveTo(x + (tx - x) * 0.4, y); h.lineTo(tx, y - th); h.stroke(); h.fillStyle = shadeH(c, -0.14); h.beginPath(); h.arc(tx, y - th, hr, 0, 6.283); h.fill(); h.fillStyle = shadeH(c, 0.12); h.beginPath(); h.arc(tx - hr * 0.2, y - th - hr * 0.25, hr * 0.62, 0, 6.283); h.fill(); }
      } else if (kind === "wood" || kind === "fell") { // ferns: arching fronds from a crown; bluebells between them in spring
        if (kind === "wood" && s === "spring" && r < 0.72 || q[2] < 0.44) { if (kind !== "wood" || s !== "spring") return; for (j = 0; j < 9; j++) { var bx = x + (rnd() - 0.5) * 9 * p, bh = (3.4 + rnd() * 3) * p; h.strokeStyle = tone("#5a8a48"); h.lineWidth = 0.4 * p; h.beginPath(); h.moveTo(bx, y); h.quadraticCurveTo(bx, y - bh, bx + 1.2 * p, y - bh); h.stroke(); for (var b = 0; b < 4; b++) { h.fillStyle = night ? "#5a608a" : tone(rose(["#6a72d8", "#7c84e4", "#5860c4"])); h.beginPath(); h.ellipse(bx + (0.2 + b * 0.32) * p, y - bh + (0.8 - b * 0.12) * p, 0.42 * p, 0.7 * p, 0, 0, 6.283); h.fill(); } } return; }
        if (q[0] < 5 * u && r < 0.5) return;
        var fc = tone(s === "autumn" ? rose(["#b0642c", "#c08038", "#94542a"]) : s === "winter" ? rose(["#8e5a36", "#7c5236"]) : rose(["#5c9640", "#4a8236", "#74aa4c"])), nf2 = 5 + Math.floor(r * 3);
        for (j = 0; j < nf2; j++) { a = -1.571 + (j - (nf2 - 1) / 2) * 0.42 + (rnd() - 0.5) * 0.2; l = (7 + rnd() * 5) * p * (kind === "fell" ? 0.8 : 1); var ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l * 0.62 + Math.abs(Math.cos(a)) * l * 0.16, mx = x + Math.cos(a) * l * 0.5, my = y + Math.sin(a) * l * 0.72; h.strokeStyle = shadeH(fc, (rnd() - 0.5) * 0.36); h.lineWidth = 0.42 * p; h.beginPath(); h.moveTo(x, y); h.quadraticCurveTo(mx, my, ex, ey);
          for (var k = 2; k < 12; k++) { var t = k / 12, qx = (1 - t) * (1 - t) * x + 2 * t * (1 - t) * mx + t * t * ex, qy = (1 - t) * (1 - t) * y + 2 * t * (1 - t) * my + t * t * ey, pl = l * 0.2 * Math.sin(Math.min(1, t * 2.4) * 1.571) * (1.06 - t); h.moveTo(qx - pl * 0.86, qy + pl * 0.3); h.lineTo(qx, qy); h.lineTo(qx + pl * 0.86, qy + pl * 0.3); } h.stroke(); }
      } else if (kind === "park") { // daisies and clover in the short grass
        if (!warm || r > 0.55 || q[2] < 0.42) return; var dr = (0.42 + rnd() * 0.2) * p; h.fillStyle = night ? "#7e8698" : tone(r < 0.45 ? "#ffffff" : "#f4d84a"); h.beginPath(); h.ellipse(x, y, dr, dr * 0.62, 0, 0, 6.283); h.fill(); if (r < 0.45 && !night) { h.fillStyle = "#f0c030"; h.beginPath(); h.ellipse(x, y - dr * 0.05, dr * 0.36, dr * 0.24, 0, 0, 6.283); h.fill(); }
      }
    });
    if (kind === "wood" && s === "autumn") { var lc = leafCols(false); for (i = 0; i < W * 0.9; i++) { var lx = rnd() * W, dl = Math.pow(rnd(), 1.3) * H * 0.16, pp = (1 + dl / (H * 0.05)) * u; h.fillStyle = lc[1 + Math.floor(rnd() * 4)]; h.globalAlpha = 0.85; h.beginPath(); h.ellipse(lx, yNear(lx) + 3 * u + dl, 1.1 * pp, 0.55 * pp, rnd() * 3, 0, 6.283); h.fill(); } h.globalAlpha = 1; }
  }
  function longGrass(h, gl) {
    var snow = scene.kind === "snow", night = scene.night, sunR = spot.sunX > W / 2 ? 1 : -1;
    var lit = shade(pal.grass[0], snow ? -0.05 : 0.22), body = pal.grass[1], dark = shade(pal.grass[1], -0.32), rim = night ? lit : mix(pal.grass[0], "#fff6c8", 0.45);
    seed = 419; h.lineCap = "round";
    [[dark, 0.5, 1], [body, 0.55, 0.9], [lit, 0.5, 0.75], [rim, scene.kind === "clear" ? 0.45 : 0.2, 0.55]].forEach(function (cfg) {
      h.strokeStyle = cfg[0]; h.globalAlpha = cfg[1]; h.beginPath();
      for (var j = 0; j < W * 2.2; j++) {
        var x = rnd() * W, depth = H * (0.02 + Math.pow(rnd(), 0.9) * 0.16), y = yNear(x) + depth, len = (6 + rnd() * 10) * u * (1 + depth / (H * 0.04)) * cfg[2] * gl;
        var lean = (rnd() - 0.4) * 0.6 + (cfg[0] === rim ? sunR * -0.1 : 0);
        h.lineWidth = Math.max(0.6, u * (0.5 + depth / (H * 0.08)));
        h.moveTo(x, y); h.quadraticCurveTo(x + lean * len * 0.2, y - len * 0.6, x + lean * len, y - len);
      }
      h.stroke();
    });
    h.globalAlpha = 1;
  }

  // ---------- 1.11: the lands ----------
  function foot(x) { return yNear(x) + 3 * u; }
  var LANDS = {
    lake: { far: farLake, anim: animLake, land: landWith({}, function (p) { addTree(p.right, foot(p.right), 1, "oak"); addTree(p.left, foot(p.left), 0.5, "bush"); }) },
    beach: { far: farCoast, land: landBeach, anim: animSea, near: animBeach },
    cliffs: { far: farCoast, land: landWith({ wild: "thrift", rocks: [0.04, 0.16, 0.3, 0.86], granite: true }, function (p) { addTree(p.right, foot(p.right), 0.9, "hawthorn"); addTree(p.left, foot(p.left), 0.7, "gorse"); addTree(p.far, foot(p.far), 0.45, "gorse"); }), anim: animSea },
    moor: { far: farMoorland, land: landWith({ wild: "heather", heather: true, granite: true, big: 1.6, rocks: [0.05, 0.18, 0.34, 0.88] }, function (p) { addTree(p.right, foot(p.right), 0.95, "hawthorn"); addTree(p.left, foot(p.left), 0.65, "gorse"); addTree(p.far, foot(p.far), 0.4, "gorse"); }) },
    dales: { far: farDales, land: landWith({ rocks: [0.07, 0.2, 0.86] }, function (p) { addTree(p.right, foot(p.right), 1, "oak"); addTree(p.left, foot(p.left), 0.55, "hawthorn"); }) },
    mountains: { far: farFells, land: landWith({ wild: "fell", heather: true, granite: true, big: 1.3 }, function (p) { addTree(p.right, foot(p.right), 0.95, "pine"); addTree(p.far, foot(p.far), 0.5, "pine"); addTree(p.left, foot(p.left), 0.5, "bush"); }), anim: animWater },
    downs: { far: farChalk, land: landWith({}, function (p) { addTree(p.right, foot(p.right), 1.05, "beech"); addTree(p.left, foot(p.left), 0.6, "hawthorn"); }) },
    flat: { far: farFlat, land: landWith({}, function (p) { addTree(p.right, foot(p.right), 1, "poplar"); addTree(p.left, foot(p.left), 0.55, "bush"); }), anim: animMachines },
    forest: { far: farWood, land: landWith({ wild: "wood", ferns: true, fallen: true }, function (p) { addTree(p.right, foot(p.right), 1.1, "oak"); addTree(p.mid, foot(p.mid), 0.75, "birch"); addTree(p.left, foot(p.left), 0.95, "pine"); addTree(p.far, foot(p.far), 0.45, "bush"); }) },
    wetland: { far: farWet, land: landWith({}, function (p) { addTree(p.right, foot(p.right), 1, "willow"); addTree(p.left, foot(p.left), 0.55, "bush"); }), anim: animMachines },
    town: { far: farTown, land: landWith({ mown: true, wild: "park", front: nearTown, after: parkBits, rocks: [0.42, 0.97] }, function (p) { addTree(p.right, foot(p.right), 1, "oak"); addTree(p.left, foot(p.left), 0.5, "bush"); }), anim: animTown, near: parkGlow },
    city: { far: farCity, land: landWith({ mown: true, wild: "park", front: nearCity, after: parkBits, rocks: [0.42, 0.97] }, function (p) { addTree(p.right, foot(p.right), 0.95, "beech"); addTree(p.left, foot(p.left), 0.5, "bush"); }), anim: animTown, near: function (g, ts) { animBridge(g, ts); parkGlow(g); } }
  };
  var LAND = LANDS.lake;

  // ---------- 1.11: things that move in each land ----------
  function animWater(g, ts, dt) { animFall(g, ts); }
  /** Wind turbines and windpumps: they turn faster as the wind rises, and stop in a flat calm only below 3 km/h. */
  function animMachines(g, ts, dt) {
    var wf = windF(), gu = still ? 1 : gustAt(ts), w = scene.wind || 0, i, k;
    (spot.turbines || []).forEach(function (t) {
      if (!still && w > 3) t.a += dt * (0.5 + wf * 2.4) * (0.8 + 0.3 * gu);
      g.strokeStyle = tone(scene.night ? "#8a94a4" : "#f4f6f8"); g.lineCap = "round";
      for (k = 0; k < 3; k++) {
        var a = t.a + k * 2.094, ex = t.x + Math.cos(a) * t.r, ey = t.y + Math.sin(a) * t.r;
        g.lineWidth = 1.2 * u * t.r / (19 * u); g.beginPath(); g.moveTo(t.x, t.y); g.lineTo(ex, ey); g.stroke();
      }
      g.fillStyle = g.strokeStyle; g.beginPath(); g.arc(t.x, t.y, 1.2 * u, 0, 6.283); g.fill();
      if (scene.night || scene.phase === "dusk") { var tb = still ? 1 : 0.55 + 0.45 * Math.max(0, Math.sin(ts * 2.1 + t.x * 0.05)), tr = Math.max(0.7, 1.1 * u * t.r / (19 * u)); g.fillStyle = "rgba(255,45,35," + (0.32 * tb).toFixed(2) + ")"; g.beginPath(); g.arc(t.x, t.y - tr, tr * 3.4, 0, 6.283); g.fill(); g.fillStyle = "rgba(255,70,55," + tb.toFixed(2) + ")"; g.beginPath(); g.arc(t.x, t.y - tr, tr, 0, 6.283); g.fill(); } // 1.15: the red light on each hub, bright enough to see
    });
    (spot.mills || []).forEach(function (m) {
      if (!still && w > 6) m.a += dt * (0.25 + wf * 1.1) * gu;
      g.strokeStyle = tone(scene.night ? "#6a6a6a" : "#f0ece4"); g.lineWidth = 1 * u;
      for (k = 0; k < 4; k++) {
        var a2 = m.a + k * 1.571, cx = Math.cos(a2), sy = Math.sin(a2);
        g.beginPath(); g.moveTo(m.x, m.y); g.lineTo(m.x + cx * m.r, m.y + sy * m.r); g.stroke();
        for (i = 1; i < 5; i++) { var px = m.x + cx * m.r * i / 5, py = m.y + sy * m.r * i / 5; g.beginPath(); g.moveTo(px - sy * 2.5 * u, py + cx * 2.5 * u); g.lineTo(px + sy * 2.5 * u, py - cx * 2.5 * u); g.stroke(); } // the lattice of the sails
      }
    });
  }
  /** How long a wave takes (seconds): from the real wave period when we have it, quicker in a strong wind. */
  function wavePeriod() { return clamp(scene.waveP || 8, 4, 15) * 0.6 / (0.85 + windF() * 0.3); }
  function waveSize() { return clamp(scene.waveH == null ? 0.4 + windF() * 0.8 : scene.waveH, 0.1, 4); }
  /**
   * The open sea: swell lines rolling in towards the shore, and surf bursting white against the rocks and the
   * headland, bigger in bigger seas and stronger winds.
   */
  /** The lighthouse lamp (any scene with a lighthouse), and its turning beam in the dark or the murk. 1.15: shared by lake, beach and cliffs, sized to the lighthouse. */
  function drawLamp(g, ts) {
    if (spot.lamp) { // the lighthouse lamp, and its turning beam in the dark or the murk
      var ls0 = clamp((spot.lamp[2] || 1.4 * u) / (1.4 * u), 0.35, 1), lx = spot.lamp[0], ly = spot.lamp[1], dark = scene.night || scene.phase === "dusk" || scene.fog || scene.kind === "storm" || scene.kind === "rain" && scene.rain > 1;
      if (dark) {
        var ls = clamp((spot.lamp[2] || 1.4 * u) / (1.4 * u), 0.35, 1), ang = still ? 0.6 : ts * 0.9, c = Math.cos(ang), len = W * (0.12 + 0.23 * ls) * Math.abs(c), dir = c > 0 ? 1 : -1, br = 0.12 + 0.2 * Math.abs(c);
        if (len > 4) {
          var bg = g.createLinearGradient(lx, ly, lx + dir * len, ly);
          bg.addColorStop(0, "rgba(255,236,170," + br.toFixed(2) + ")"); bg.addColorStop(1, "rgba(255,236,170,0)");
          g.fillStyle = bg; g.beginPath(); g.moveTo(lx, ly - 1); g.lineTo(lx + dir * len, ly - 9 * u * ls * Math.abs(c)); g.lineTo(lx + dir * len, ly + 7 * u * ls * Math.abs(c)); g.lineTo(lx, ly + 1); g.closePath(); g.fill();
        }
        var lr = 9 * u * Math.max(0.5, ls), lg = g.createRadialGradient(lx, ly, 0, lx, ly, lr); lg.addColorStop(0, "rgba(255,240,180,.95)"); lg.addColorStop(0.25, "rgba(255,232,160,.5)"); lg.addColorStop(1, "rgba(255,240,180,0)");
        g.fillStyle = lg; g.beginPath(); g.arc(lx, ly, lr, 0, 6.283); g.fill(); g.fillStyle = "#fff6d8"; g.beginPath(); g.arc(lx, ly, Math.max(0.8, 1.1 * u * ls), 0, 6.283); g.fill();
      } else { g.fillStyle = "rgba(255,240,190,.9)"; g.fillRect(lx - 1.2 * u * ls0, ly - 1 * u * ls0, 2.4 * u * ls0, 2 * u * ls0); }
    }
  }
  function animSea(g, ts, dt) {
    drawLamp(g, ts);
    var per = wavePeriod(), wh = waveSize(), wf = windF(), sw = spot.water, i, x;
    if (sw) { // long swell lines, closer together far out
      var top = sw.y0, bot = spot.wl ? Math.min(sw.y1, spot.wl(W / 2)) : sw.y1;
      g.lineWidth = Math.max(0.8, u * 0.8);
      for (i = 0; i < 7; i++) {
        var f = still ? i / 7 : ((ts / per / 2.2 + i / 7) % 1), y = top + Math.pow(f, 1.6) * (bot - top), a = (0.05 + 0.08 * f) * (0.6 + wh * 0.3) * (scene.night ? 0.4 : 1);
        g.strokeStyle = "rgba(255,255,255," + a.toFixed(3) + ")"; g.beginPath();
        var on = false;
        for (x = 0; x <= W; x += 6) {
          var br = vnoise(x / (60 * u) + i * 13.1, i * 3.7) > 0.42, yy = y + Math.sin(x / (40 * u) + i) * (0.4 + f) * u;
          if (br && on) g.lineTo(x, yy); else if (br) g.moveTo(x, yy);
          on = br;
        }
        g.stroke();
        g.strokeStyle = "rgba(0,30,50," + (a * 0.7).toFixed(3) + ")"; g.beginPath(); // the shadowed back of each swell
        on = false;
        for (x = 0; x <= W; x += 6) { var br2 = vnoise(x / (60 * u) + i * 13.1, i * 3.7) > 0.42, y2 = y - (1 + f * 2) * u + Math.sin(x / (40 * u) + i) * (0.4 + f) * u; if (br2 && on) g.lineTo(x, y2); else if (br2) g.moveTo(x, y2); on = br2; }
        g.stroke();
      }
    }
    boats(g, ts, spot.open0 || 0); if (spot.gull) gulls(g, ts, spot.gull[0], spot.gull[1]);
    if (spot.surfPts && spot.surfPts.length) { // the swell breaking along the foot of the cliffs, one stretch after another
      g.fillStyle = scene.night ? "rgba(200,210,230,.5)" : "rgba(255,255,255,.8)";
      for (i = 0; i < spot.surfPts.length; i++) {
        var sp = spot.surfPts[i], pq = still ? 0.2 : (ts / per + vnoise(sp.x / (46 * u), 3.3) * 2.2) % 1, up = pq < 0.22 ? Math.sin(pq / 0.22 * 1.571) : Math.max(0, 1 - (pq - 0.22) / 0.5), hh2 = (0.1 + wh * 0.13 + wf * 0.12) * sp.s * 0.55 * up * (0.3 + vnoise(sp.x / (5 * u), Math.floor(ts / per)));
        if (hh2 < 0.5) continue;
        g.beginPath(); g.ellipse(sp.x, sp.y - hh2 * 0.4, (0.9 * u + hh2 * 0.42), hh2 * 0.62, 0, 0, 6.283); g.fill();
      }
    }
    (spot.surf || []).forEach(function (s, n) { // surf against the rocks: it bursts up, hangs, and falls back as foam
      var p = still ? 0.3 : (ts / per + n * 0.37) % 1, burst = p < 0.25 ? Math.sin(p / 0.25 * Math.PI / 2) : Math.max(0, 1 - (p - 0.25) / 0.6);
      var hgt = (2 + wh * 3 + wf * 3) * u * burst, foam = scene.night ? "200,210,230" : "255,255,255";
      for (x = s.x0; x <= s.x1; x += 3 * u) {
        var nz = vnoise(x / (14 * u) + n * 5, Math.floor(ts / per + n * 0.37) * 1.7);
        if (nz < 0.35) continue;
        var hh = hgt * (nz - 0.3) * 1.6;
        g.fillStyle = "rgba(" + foam + "," + (0.25 + 0.5 * burst).toFixed(2) + ")"; g.beginPath(); g.ellipse(x, s.y - hh * 0.4, 2.2 * u + hh * 0.3, hh * 0.5 + 0.8 * u, 0, 0, 6.283); g.fill();
      }
      g.fillStyle = "rgba(" + foam + ",.45)"; g.fillRect(s.x0, s.y - 0.6 * u, s.x1 - s.x0, 1.2 * u); // the white line where the sea meets the rock
    });
  }
  var grains = [], sheets = [];
  /**
   * The beach: waves break and run up the wet sand in a thin sheet with a foamy edge, then drain back leaving a shine;
   * how far they reach follows the wave height, the wind and the tide (further on a rising tide). Dry sand is
   * blown along by the wind: always a little, in streaming sheets when it is windy.
   */
  function animBeach(g, ts, dt) {
    if (!spot.wl) return;
    var per = wavePeriod(), wh = waveSize(), wf = windF(), gu = still ? 1 : gustAt(ts), i, k, x, xs = 5;
    var sc = seaCols(), foam = scene.night ? "200,210,230" : "255,255,255", rising = scene.tideUp ? 1.15 : 0.95;
    var reach = (4 + 6 * wf + 5 * wh) * u * rising;
    for (k = 0; k < 2; k++) {
      var cyc = ts / per + k * 0.5, p = still ? 0.25 + k * 0.4 : cyc % 1, n0 = Math.floor(cyc);
      var up = p < 0.35 ? Math.sin(p / 0.35 * Math.PI / 2) : Math.pow(Math.cos((p - 0.35) / 0.65 * Math.PI / 2), 0.8);
      // the breaker coming in: a white line that moves up the beach and spills into the swash at p = 0
      var bp = p, by0 = spot.wl(W / 2) - (spot.wl(W / 2) - hz) * 0.35;
      g.lineWidth = (0.8 + bp * 1.4) * u; g.strokeStyle = "rgba(" + foam + "," + (0.15 + 0.55 * bp * bp).toFixed(2) + ")"; g.beginPath();
      for (x = -6; x <= W + 6; x += xs) { var yb = by0 + (spot.wl(x) - by0) * bp - (1 - bp) * 2 * u + Math.sin(x / (30 * u) + k * 2 + n0) * u; if (vnoise(x / (40 * u) + k * 7, n0 * 1.3) < 0.3) { g.moveTo(x + xs, yb); continue; } if (x < 0) g.moveTo(x, yb); else g.lineTo(x, yb); }
      g.stroke();
      // the run-up: a thin sheet of water over the sand
      var pts = [];
      for (x = -6; x <= W + 6; x += xs) {
        var base = spot.wl(x), dk = 0.5 + (base - hz) / (crest - hz);
        var r = reach * dk * (0.7 + 0.55 * vnoise(x / (70 * u) + k * 9.7, n0 * 3.1)) * (0.75 + 0.3 * gu);
        pts.push([x, base + r * up, base + r]);
      }
      g.beginPath(); g.moveTo(-6, spot.wl(-6) - 1);
      for (i = 0; i < pts.length; i++) g.lineTo(pts[i][0], spot.wl(pts[i][0]) - 1);
      for (i = pts.length - 1; i >= 0; i--) g.lineTo(pts[i][0], pts[i][1]);
      g.closePath();
      g.fillStyle = rgba(sc[2], 0.3 + 0.25 * up); g.fill();
      if (p > 0.35) { // the shine left on the sand as the water drains away
        g.strokeStyle = rgba(pal.sky[2], (scene.night ? 0.12 : 0.3) * (1 - up)); g.lineWidth = 2 * u; g.beginPath();
        for (i = 0; i < pts.length; i++) { if (i) g.lineTo(pts[i][0], pts[i][2] - 1.5 * u); else g.moveTo(pts[i][0], pts[i][2] - 1.5 * u); }
        g.stroke();
      }
      g.strokeStyle = "rgba(" + foam + "," + (0.35 + 0.45 * up).toFixed(2) + ")"; g.lineWidth = 1.3 * u; g.beginPath(); // the foamy edge
      for (i = 0; i < pts.length; i++) { if (i) g.lineTo(pts[i][0], pts[i][1]); else g.moveTo(pts[i][0], pts[i][1]); }
      g.stroke();
      g.fillStyle = "rgba(" + foam + "," + (0.25 * up + 0.1).toFixed(2) + ")"; // bubbles behind it
      for (i = 0; i < pts.length; i += 2) { var bx = pts[i][0] + ((i * 7) % 5), byy = pts[i][1] - (1 + (i * 13) % 4) * u; g.fillRect(bx, byy, 1.2 * u, 0.8 * u); }
    }
    // blowing sand
    if (scene.kind === "snow" || scene.rain > 1) return;
    var hw = spot.hiW(W / 2), wind = Math.max(scene.wind || 0, 10), rate = still ? 0 : (8 + Math.pow(wind / 10, 2) * 6) * W / 400;
    if (!still) {
      for (var want = rate * dt; want > 0; want -= 1) {
        if (Math.random() > want) break;
        var gy = hw + 2 * u + Math.pow(Math.random(), 1.5) * (crest + H * 0.12 - hw);
        grains.push({ x: -10 - Math.random() * W * 0.2, y: gy, v: (25 + wind * 3) * u * (0.6 + Math.random() * 0.8) * (0.5 + (gy - hz) / (crest - hz) * 0.5), life: 0, h: Math.random() * 6.28 });
      }
      if (grains.length > 260) grains.splice(0, grains.length - 260);
      if (sheets.length < (wind > 22 ? 7 : 3) && Math.random() < dt * (wind > 22 ? 2 : 0.5)) sheets.push({ x: -W * 0.6, y: hw + 3 * u + Math.random() * (crest + H * 0.06 - hw), len: W * (0.3 + Math.random() * 0.4), v: (40 + wind * 4) * u, ph: Math.random() * 6 });
    }
    var sand = scene.night ? "180,180,190" : "238,222,186", sa = clamp(0.04 + (wind - 10) / 300, 0.04, 0.16);
    sheets.forEach(function (s) { // streaming ribbons of sand just above the surface
      if (!still) s.x += s.v * dt * (0.7 + 0.5 * gu);
      var gr = g.createLinearGradient(s.x, 0, s.x + s.len, 0);
      gr.addColorStop(0, "rgba(" + sand + ",0)"); gr.addColorStop(0.5, "rgba(" + sand + "," + sa.toFixed(3) + ")"); gr.addColorStop(1, "rgba(" + sand + ",0)");
      g.strokeStyle = gr; g.lineWidth = (2 + (s.y - hz) / (crest - hz) * 2) * u; g.beginPath();
      for (x = 0; x <= s.len; x += 8) { var yy = s.y + Math.sin((s.x + x) / (24 * u) + s.ph + ts * 3) * 1.2 * u; if (x) g.lineTo(s.x + x, yy); else g.moveTo(s.x, yy); }
      g.stroke();
    });
    for (i = sheets.length - 1; i >= 0; i--) if (sheets[i].x > W + 20) sheets.splice(i, 1);
    g.fillStyle = "rgba(" + sand + ",.75)";
    for (i = grains.length - 1; i >= 0; i--) { // single grains hopping along (saltation)
      var gg = grains[i];
      if (!still) { gg.x += gg.v * dt * (0.7 + 0.5 * gu); gg.life += dt; }
      if (gg.x > W + 10) { grains.splice(i, 1); continue; }
      var hop = Math.abs(Math.sin(gg.life * 9 + gg.h)) * 2.5 * u;
      g.fillRect(gg.x, gg.y - hop, Math.max(1, gg.v * 0.012), 0.9 * u);
    }
  }

  // ---------- 1.11: grass, reeds, marram and flowers that move in the wind ----------
  var bladeCols = [];
  function makeBlades() {
    seed = 131; blades = []; grains = []; sheets = [];
    var land = scene.land, snow = scene.kind === "snow", s = scene.season, tu = Math.min(u, 1.15), i, x;
    bladeCols = [mix(pal.grass[0], pal.grass[1], 0.55), shade(pal.grass[0], snow ? -0.12 : 0.12)];
    if (land === "beach") {
      if (!spot.dune) return;
      bladeCols = [tone(snow ? "#a8b0a0" : "#7e9258"), tone(snow ? "#c8ccc0" : "#a8b070"), tone(snow ? "#d8d8d0" : "#d0c08a")];
      for (i = 0; i < Math.round(W * (wide ? 0.2 : 0.24)); i++) { // 1.15: finer and thinner than before, in loose clumps with sky between them (was W * 0.5)
        x = spot.duneX - 20 * u + rnd() * (W - spot.duneX + 30 * u);
        var dy = spot.dune(x);
        if (dy > crest + 1 * u || vnoise(x / (9 * u), 3.7) < 0.36 && rnd() < 0.8) continue;
        blades.push({ x: x, y: dy + rnd() * 4 * u, h: (7 + rnd() * 14) * tu, ph: rnd() * 6.28, c: Math.floor(rnd() * 3), stiff: 0.85, tl: (rnd() - 0.5) * 0.7 });
      }
      return;
    }
    var flowers = snow ? null : flowerCols(land), fp = s === "winter" ? 0 : (s === "autumn" ? 0.04 : 0.11) * (MEADOW[land] || land === "cliffs" ? 1 : 0.35);
    var heath = land === "moor" || land === "mountains";
    if (heath) bladeCols.push(tone(s === "summer" ? "#8a5a94" : "#7a5a44"), tone("#b0a070"));
    var n = Math.round(W / (wide ? 2.6 : 2.1)), short = land === "town" || land === "city" ? 0.55 : heath ? 0.85 : 1;
    for (i = 0; i < n; i++) {
      x = rnd() * W; var fl = flowers && rnd() < fp;
      blades.push({ x: x, y: yNear(x) + 1 + rnd() * 3 * u, h: (fl ? 10 + rnd() * 7 : 5 + rnd() * 10) * tu * short, ph: rnd() * 6.28, c: Math.floor(rnd() * bladeCols.length),
        fc: fl ? flowers[Math.floor(rnd() * flowers.length)] : null, spike: fl && rnd() < 0.4 && !heath, stiff: 1 });
    }
    if (land === "moor" && (s === "summer" || s === "spring") && !snow) for (i = 0; i < 40; i++) { // cotton-grass: white tufts on the wet moor
      x = rnd() * W; blades.push({ x: x, y: yNear(x) + 2 + rnd() * 3 * u, h: (12 + rnd() * 6) * tu, ph: rnd() * 6.28, c: 0, fc: scene.night ? "#9aa0b0" : "#ffffff", puff: true, stiff: 1.1 });
    }
    if (land === "wetland" || land === "lake" && s !== "winter") { // reeds and their feathery heads at the water's side
      var rc = bladeCols.length;
      bladeCols.push(tone(s === "summer" || s === "spring" ? "#7e9a50" : "#b8a070"), tone(s === "summer" ? "#a0b468" : "#d0b888"));
      var nr = land === "wetland" ? 90 : 24;
      for (i = 0; i < nr; i++) {
        x = rnd() < 0.5 ? rnd() * W * 0.3 : W * (0.82 + rnd() * 0.2);
        blades.push({ x: x, y: yNear(x) + 2 + rnd() * 3 * u, h: (22 + rnd() * 18) * tu, ph: rnd() * 6.28, c: rc + Math.floor(rnd() * 2), plume: s !== "spring", stiff: 0.75 });
      }
    }
  }
  function drawBlades(g, t) {
    var ts = t / 1000, wf = windF(), speed = 1.1 + wf * 1.6, amp = 0.12 + wf * 0.25, lean = wf * 0.35, nC = bladeCols.length, i, b, k;
    g.lineWidth = (scene.land === "beach" ? 0.75 : 1.1) * u; g.lineCap = "round";
    for (k = 0; k < nC; k++) {
      g.strokeStyle = bladeCols[k]; g.beginPath();
      for (i = 0; i < blades.length; i++) {
        b = blades[i];
        if (b.c !== k) continue;
        var gu = still ? 1 : gustAt(ts - b.x / W * 1.6); // gusts sweep across from the left, the way the wind blows
        var sw = still ? b.h * 0.15 : (Math.sin(ts * speed * (b.plume ? 0.7 : 1) + b.ph + b.x * 0.015) * amp + lean * (0.6 + 0.5 * gu) + 0.08) * b.h * b.stiff;
        if (b.tl) sw += b.tl * b.h; // marram fans out, each blade its own way
        b.tx = b.x + sw; b.ty = b.y - b.h + Math.abs(sw) * 0.25;
        g.moveTo(b.x, b.y); g.quadraticCurveTo(b.x + sw * 0.25, b.y - b.h * 0.6, b.tx, b.ty);
      }
      g.stroke();
    }
    for (i = 0; i < blades.length; i++) {
      b = blades[i];
      if (b.tx == null) continue;
      if (b.plume) { g.fillStyle = tone(scene.season === "summer" ? "#8a6a50" : "#c8b088"); g.globalAlpha = 0.85; g.beginPath(); g.ellipse(b.tx, b.ty, 1.3 * u, 4.2 * u, (b.tx - b.x) / b.h * 0.9, 0, 6.283); g.fill(); g.globalAlpha = 1; continue; }
      if (!b.fc) continue;
      g.fillStyle = scene.night && !b.puff ? "rgba(170,175,200,.6)" : b.fc;
      if (b.puff) { g.beginPath(); g.arc(b.tx, b.ty, 2.1 * u, 0, 6.283); g.fill(); }
      else if (b.spike) { for (k = 0; k < 4; k++) { g.beginPath(); g.arc(b.tx - (b.tx - b.x) * k * 0.06, b.ty + k * 1.5 * u, (1.4 - k * 0.15) * u, 0, 6.283); g.fill(); } }
      else { g.beginPath(); g.arc(b.tx, b.ty, 1.7 * u, 0, 6.283); g.fill(); }
    }
  }
  /** Water sparkles, the sun's or moon's path, cat's-paws where gusts darken the water, and rain rings. */
  function drawWater(g, t, dt) {
    if (!spot.wetPath) { drawWater0(g, t, dt); return; }
    g.save(); g.clip(spot.wetPath); drawWater0(g, t, dt); g.restore();
  }
  function drawWater0(g, t, dt) {
    var sw = spot.water, ts = t / 1000, wf = windF(), i;
    if (sw) {
      var bottom = sw.y1, sc = scene.night ? "200,215,255" : lowSun() ? "255,220,180" : "255,255,255";
      for (i = 0; i < shimmer.length; i++) {
        var s = shimmer[i], a = still ? 0.3 : Math.max(0, Math.sin(ts * (1.3 + wf * 1.5) + s.p)) * (scene.night ? 0.25 : 0.45);
        if (a < 0.03) continue;
        var x = (s.x + (still ? 0 : ts * s.v * (0.7 + wf * 1.6))) % (W + 40) - 20;
        g.fillStyle = "rgba(" + sc + "," + a.toFixed(2) + ")"; g.fillRect(x, s.y, s.w, 1);
      }
      var bd = bodies(), body = scene.night ? bd.moon : bd.sun;
      if (sunShows() && body.alt > 0) {
        var n = 18, bright = scene.night ? 0.25 + bd.moon.frac * 0.5 : 1;
        for (var j = 0; j < n; j++) {
          var f = j / n, y = sw.y0 + 1 + f * (bottom - sw.y0), w = (6 + f * 26) * u * (0.6 + 0.4 * Math.sin(ts * (2.1 + wf) + j * 1.9));
          var a2 = (still ? 0.35 : 0.25 + 0.3 * Math.abs(Math.sin(ts * (2.6 + wf * 2) + j * 2.3))) * (scene.night ? 0.6 : 1) * bright;
          g.fillStyle = "rgba(" + sc + "," + a2.toFixed(2) + ")"; g.fillRect(body.x - w / 2 + Math.sin(j * 7.1) * 6 * u, y, w, 1.2);
        }
      }
      if (!still && (scene.wind || 0) > 12) { // cat's-paws: gusts ruffle patches of water darker as they race across
        for (i = 0; i < 3; i++) {
          var px = ((ts * (20 + scene.wind) * u + i * W * 0.45) % (W * 1.6)) - W * 0.3, py = sw.y0 + (bottom - sw.y0) * (0.25 + i * 0.25), pw = (60 + i * 30) * u;
          var pg = g.createRadialGradient(px, py, 0, px, py, pw);
          pg.addColorStop(0, "rgba(10,30,50," + (0.05 + wf * 0.04).toFixed(3) + ")"); pg.addColorStop(1, "rgba(10,30,50,0)");
          g.save(); g.translate(px, py); g.scale(1, 0.12); g.translate(-px, -py); g.fillStyle = pg; g.beginPath(); g.arc(px, py, pw, 0, 6.283); g.fill(); g.restore();
        }
      }
      if (scene.rain && !still) {
        var rate = [0, 14, 30, 50][scene.rain] * W / 400;
        if (Math.random() < rate * dt) ripples.push({ x: Math.random() * W, y: sw.y0 + 2 + Math.random() * (bottom - sw.y0), age: 0 });
        g.lineWidth = 0.8;
        for (var r = ripples.length - 1; r >= 0; r--) {
          var rp = ripples[r]; rp.age += dt;
          if (rp.age > 0.9) { ripples.splice(r, 1); continue; }
          var rad = (1 + rp.age * 9) * u * (0.6 + 0.6 * (rp.y - hz) / (crest - hz));
          g.strokeStyle = "rgba(230,240,255," + (0.5 * (1 - rp.age / 0.9)).toFixed(2) + ")";
          g.beginPath(); g.ellipse(rp.x, rp.y, rad, rad * 0.28, 0, 0, 6.283); g.stroke();
        }
      }
    }
    drawLamp(g, ts);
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
    makeNoise(); makePerm(); layout();
    LAND = LANDS[scene.land] || LANDS.lake;
    var sp0 = sunPos(); spot.sunX = sp0.x; spot.sunY = sp0.y; lastSunCheck = performance.now();
    paintSky(); LAND.far(); LAND.land();
    L.farBand[0] = Math.max(0, Math.min(L.farBand[0], hz - H * 0.13));
    makeTreeSprites(); makeCloudSprites(); makeMovers();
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
      var same = scene && scene.key === s.key && scene.sunUp === s.sunUp && scene.rain === s.rain && scene.snow === s.snow && scene.clouds === s.clouds && Math.abs(scene.wind - s.wind) < 8 &&
        scene.land === s.land && scene.season === s.season && scene.lat === s.lat && !!scene.parched === !!s.parched && (s.land !== "beach" || Math.round(scene.tide * 6) === Math.round(s.tide * 6));
      if (same) { scene.wind = s.wind; scene.waveH = s.waveH; scene.waveP = s.waveP; scene.tideUp = s.tideUp; scene.temp = s.temp; } // these only change how things move
      if (!same && cv) {
        if (scene && W) { var snap = layer(cv.width, cv.height); snap.getContext("2d").drawImage(cv, 0, 0); fade = { img: snap, a: 1 }; }
        scene = s; pal = seasonal(P[s.key], s);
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
    /** For testing: puts a given bird group and aircraft in view at once. */
    _spawn: function (b, c) {
      if (b) { var lb = SKYLIFE.birds; lb.__t = [[b, 1]]; var keep = lb[scene.land]; lb[scene.land] = lb.__t; flyer = newFlyer(); lb[scene.land] = keep; if (flyer && b !== "raptor") flyer.x = W * 0.55; }
      if (c) { var lp = SKYLIFE.planes, keep2 = lp[scene.land]; lp[scene.land] = [[c, 1]]; craft = newCraft(); lp[scene.land] = keep2; if (craft) craft.x = W * 0.35; }
      return [flyer && flyer.kind, craft && craft.kind];
    },
    _describe: describe
  };
  root.SJSky = api;
})(this);
