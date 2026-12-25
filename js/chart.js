/* Sky Jury charts: 48-hour temperature (combined line, band of the models kept) and chance of rain.
 * Plain SVG. Touch or hover shows the values for that hour. */
(function (root) {
  "use strict";
  var NS = "http://www.w3.org/2000/svg";

  function el(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(e);
    return e;
  }
  function niceStep(span, target) {
    var raw = span / target, p = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / p;
    return (f < 1.5 ? 1 : f < 3 ? 2 : f < 7 ? 5 : 10) * p;
  }

  /**
   * opts: { hours, height, kind: "temp"|"rain", fmtTime(t), fmtTemp(c), tip(H) -> html, nowT }
   */
  function draw(box, opts) {
    var hours = opts.hours;
    box.innerHTML = "";
    if (!hours.length) return;
    var W = Math.max(280, box.clientWidth || 320), Hh = opts.height || 180;
    var m = { l: 34, r: 10, t: 10, b: 22 };
    var svg = el("svg", { viewBox: "0 0 " + W + " " + Hh, width: "100%", height: Hh, role: "img", "aria-label": opts.label || "" }, box);
    var pw = W - m.l - m.r, ph = Hh - m.t - m.b;
    var t0 = hours[0].t, t1 = hours[hours.length - 1].t;
    function X(t) { return m.l + (t1 === t0 ? 0 : (t - t0) / (t1 - t0) * pw); }

    var lo, hi;
    if (opts.kind === "rain") { lo = 0; hi = 100; }
    else {
      lo = Infinity; hi = -Infinity;
      hours.forEach(function (H) { lo = Math.min(lo, opts.conv(H.tempMin)); hi = Math.max(hi, opts.conv(H.tempMax)); });
      var pad = Math.max(1, (hi - lo) * 0.1); lo -= pad; hi += pad;
    }
    var step = opts.kind === "rain" ? 50 : niceStep(hi - lo, 4);
    if (opts.kind !== "rain") { lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step; }
    function Y(v) { return m.t + ph - (v - lo) / (hi - lo) * ph; }

    var grid = el("g", { class: "c-grid" }, svg);
    for (var v = lo; v <= hi + 1e-9; v += step) {
      el("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v) }, grid);
      var tx = el("text", { x: m.l - 6, y: Y(v) + 4, class: "c-axis", "text-anchor": "end" }, svg);
      tx.textContent = opts.kind === "rain" ? v + "%" : Math.round(v) + "°";
    }
    // midnight and 6-hourly labels
    hours.forEach(function (H) {
      if (H.local.hour % 6 !== 0) return;
      var x = X(H.t);
      if (H.local.hour === 0) el("line", { x1: x, x2: x, y1: m.t, y2: m.t + ph, class: "c-midnight" }, svg);
      var tx = el("text", { x: x, y: Hh - 6, class: "c-axis", "text-anchor": "middle" }, svg);
      tx.textContent = H.local.hour === 0 ? opts.fmtDay(H.t) : String(H.local.hour).padStart(2, "0");
    });

    if (opts.kind === "rain") {
      var bw = Math.min(24, Math.max(2, pw / hours.length - 2));
      hours.forEach(function (H) {
        if (H.pop == null || H.pop < 1) return;
        var x = X(H.t) - bw / 2, y = Y(H.pop), h = Y(0) - y;
        var r = Math.min(4, bw / 2, h);
        el("path", { class: "c-bar", d: "M" + x + "," + Y(0) + "V" + (y + r) + "Q" + x + "," + y + " " + (x + r) + "," + y + "H" + (x + bw - r) + "Q" + (x + bw) + "," + y + " " + (x + bw) + "," + (y + r) + "V" + Y(0) + "Z" }, svg);
      });
    } else {
      var band = "", line = "";
      hours.forEach(function (H, i) { band += (i ? "L" : "M") + X(H.t).toFixed(1) + "," + Y(opts.conv(H.tempMax)).toFixed(1); });
      for (var i = hours.length - 1; i >= 0; i--) band += "L" + X(hours[i].t).toFixed(1) + "," + Y(opts.conv(hours[i].tempMin)).toFixed(1);
      el("path", { d: band + "Z", class: "c-band" }, svg);
      hours.forEach(function (H, i) { line += (i ? "L" : "M") + X(H.t).toFixed(1) + "," + Y(opts.conv(H.temp)).toFixed(1); });
      el("path", { d: line, class: "c-line" }, svg);
    }
    if (opts.nowT != null && opts.nowT >= t0 && opts.nowT <= t1) {
      var nx = X(opts.nowT);
      el("line", { x1: nx, x2: nx, y1: m.t, y2: m.t + ph, class: "c-now" }, svg);
      var nt = el("text", { x: nx + 4, y: m.t + 10, class: "c-axis" }, svg);
      nt.textContent = "Now";
    }

    // hover / touch
    var cross = el("line", { x1: 0, x2: 0, y1: m.t, y2: m.t + ph, class: "c-cross", visibility: "hidden" }, svg);
    var dot = el("circle", { r: 5, class: "c-dot", visibility: "hidden" }, svg);
    var hit = el("rect", { x: m.l, y: 0, width: pw, height: Hh, fill: "transparent" }, svg);
    var tip = document.getElementById("tip");
    function show(ev) {
      var rect = svg.getBoundingClientRect();
      var px = (ev.clientX - rect.left) / rect.width * W;
      var best = 0, bd = Infinity;
      hours.forEach(function (H, i) { var d = Math.abs(X(H.t) - px); if (d < bd) { bd = d; best = i; } });
      var H = hours[best], x = X(H.t);
      cross.setAttribute("x1", x); cross.setAttribute("x2", x); cross.setAttribute("visibility", "visible");
      var yv = opts.kind === "rain" ? Y(H.pop || 0) : Y(opts.conv(H.temp));
      dot.setAttribute("cx", x); dot.setAttribute("cy", yv); dot.setAttribute("visibility", "visible");
      tip.innerHTML = opts.tip(H);
      tip.hidden = false;
      var tx = rect.left + x / W * rect.width, ty = rect.top + yv / Hh * rect.height;
      var tw = tip.offsetWidth, vw = document.documentElement.clientWidth;
      tip.style.left = Math.min(vw - tw - 8, Math.max(8, tx - tw / 2)) + "px";
      tip.style.top = (ty + window.scrollY - tip.offsetHeight - 14) + "px";
    }
    function hide() { cross.setAttribute("visibility", "hidden"); dot.setAttribute("visibility", "hidden"); tip.hidden = true; }
    hit.addEventListener("pointermove", show);
    hit.addEventListener("pointerdown", show);
    hit.addEventListener("pointerleave", hide);
    hit.addEventListener("pointercancel", hide);
  }

  /**
   * 1.23: one figure through a day or a night. Times are in seconds.
   * opts: { t0, t1, lines: [{ pts: [[t, v]], cls }], bars: [[from, to, v, cls]], area (fill under the first line), lo, hi (fixed ends of the
   * scale), least (the smallest span of the scale), step, tick(v) -> words, hour(t) -> "07", arrows: [[t, degrees the wind blows to]], height,
   * nowT, label, stops: [times a finger can land on], tip(t) -> html }
   */
  function day(box, opts) {
    box.innerHTML = "";
    var W = Math.max(240, box.clientWidth || 320), Hh = opts.height || 120, arrows = opts.arrows || [];
    var m = { l: 38, r: 12, t: 10, b: arrows.length ? 42 : 22 }, pw = W - m.l - m.r, ph = Hh - m.t - m.b;
    var svg = el("svg", { viewBox: "0 0 " + W + " " + Hh, width: "100%", height: Hh, role: "img", "aria-label": opts.label || "" }, box);
    var lines = opts.lines || [], bars = opts.bars || [], vals = [];
    lines.forEach(function (l) { l.pts.forEach(function (p) { vals.push(p[1]); }); });
    bars.forEach(function (b) { vals.push(b[2]); });
    if (!vals.length) return;
    var lo = opts.lo != null ? opts.lo : Math.min.apply(null, vals), hi = opts.hi != null ? opts.hi : Math.max.apply(null, vals);
    var least = opts.least || 0, step;
    if (hi - lo < least) { if (opts.lo != null) hi = lo + least; else { var mid = (hi + lo) / 2; lo = mid - least / 2; hi = mid + least / 2; } }
    step = opts.step || niceStep(hi - lo, 3);
    if (opts.lo == null) lo = Math.floor(lo / step + 1e-9) * step;
    if (opts.hi == null) hi = Math.ceil(hi / step - 1e-9) * step;
    function X(t) { return m.l + (t - opts.t0) / (opts.t1 - opts.t0) * pw; }
    function Y(v) { return m.t + ph - (v - lo) / (hi - lo) * ph; }
    var grid = el("g", { class: "c-grid" }, svg);
    for (var v = lo; v <= hi + step * 1e-6; v += step) {
      el("line", { x1: m.l, x2: W - m.r, y1: Y(v), y2: Y(v) }, grid);
      el("text", { x: m.l - 7, y: Y(v) + 4, class: "c-axis", "text-anchor": "end" }, svg).textContent = opts.tick(v);
    }
    for (var t = opts.t0; t <= opts.t1; t += 3 * 3600) el("text", { x: X(t), y: Hh - 6, class: "c-axis", "text-anchor": "middle" }, svg).textContent = opts.hour(t);
    bars.forEach(function (b) {
      var x0 = X(b[0]) + 1, x1 = X(b[1]) - 1, h = b[2] > 0 ? Math.max(1.5, Y(lo) - Y(b[2])) : 0, y = Y(lo) - h, r = Math.min(4, (x1 - x0) / 2, h);
      if (h) el("path", { class: b[3], d: "M" + x0 + "," + Y(lo) + "V" + (y + r) + "Q" + x0 + "," + y + " " + (x0 + r) + "," + y + "H" + (x1 - r) + "Q" + x1 + "," + y + " " + x1 + "," + (y + r) + "V" + Y(lo) + "Z" }, svg);
    });
    function path(pts) { return pts.map(function (p, i) { return (i ? "L" : "M") + X(p[0]).toFixed(1) + "," + Y(p[1]).toFixed(1); }).join(""); }
    if (opts.area && lines[0].pts.length > 1) {
      var P = lines[0].pts;
      el("path", { class: lines[0].cls + " dg-area", d: path(P) + "L" + X(P[P.length - 1][0]).toFixed(1) + "," + Y(lo) + "L" + X(P[0][0]).toFixed(1) + "," + Y(lo) + "Z" }, svg);
    }
    lines.slice().reverse().forEach(function (l) { el("path", { class: l.cls + " dg-line", d: path(l.pts) }, svg); }); // the first line on top
    arrows.forEach(function (a) { el("path", { class: "dg-arrow", d: "M0,-6L4,5L0,2.5L-4,5Z", transform: "translate(" + X(a[0]).toFixed(1) + "," + (m.t + ph + 11) + ") rotate(" + Math.round(a[1]) + ")" }, svg); });
    if (opts.nowT > opts.t0 && opts.nowT < opts.t1) { // what has passed is a little darker
      el("rect", { class: "dg-past", x: m.l, y: m.t, width: X(opts.nowT) - m.l, height: ph }, svg);
      el("line", { x1: X(opts.nowT), x2: X(opts.nowT), y1: m.t, y2: m.t + ph, class: "c-now" }, svg);
    }
    var cross = el("line", { x1: 0, x2: 0, y1: m.t, y2: m.t + ph, class: "c-cross", visibility: "hidden" }, svg);
    var dots = lines.map(function (l) { return el("circle", { r: 4.5, class: l.cls + " dg-dot", visibility: "hidden" }, svg); });
    var hit = el("rect", { x: m.l - 8, y: 0, width: pw + 16, height: Hh, fill: "transparent" }, svg), tip = document.getElementById("tip");
    function show(ev) {
      var rect = svg.getBoundingClientRect(), at = opts.t0 + ((ev.clientX - rect.left) / rect.width * W - m.l) / pw * (opts.t1 - opts.t0);
      var s = opts.stops.reduce(function (a, b) { return Math.abs(b - at) < Math.abs(a - at) ? b : a; }), x = X(s), top = m.t + ph;
      cross.setAttribute("x1", x); cross.setAttribute("x2", x); cross.setAttribute("visibility", "visible");
      lines.forEach(function (l, i) {
        var p = l.pts.filter(function (q) { return q[0] === s; })[0];
        dots[i].setAttribute("visibility", p ? "visible" : "hidden");
        if (p) { dots[i].setAttribute("cx", x); dots[i].setAttribute("cy", Y(p[1])); top = Math.min(top, Y(p[1])); }
      });
      bars.forEach(function (b) { if ((b[0] + b[1]) / 2 === s) top = Math.min(top, Y(b[2])); });
      tip.innerHTML = opts.tip(s); tip.hidden = false;
      var tw = tip.offsetWidth;
      tip.style.left = Math.min(document.documentElement.clientWidth - tw - 8, Math.max(8, rect.left + x / W * rect.width - tw / 2)) + "px";
      tip.style.top = (rect.top + top + window.scrollY - tip.offsetHeight - 14) + "px";
    }
    function hide() { cross.setAttribute("visibility", "hidden"); dots.forEach(function (d) { d.setAttribute("visibility", "hidden"); }); tip.hidden = true; }
    hit.addEventListener("pointermove", show);
    hit.addEventListener("pointerdown", show);
    hit.addEventListener("pointerleave", hide);
    hit.addEventListener("pointercancel", hide);
  }

  root.SJChart = { draw: draw, day: day };
})(this);
