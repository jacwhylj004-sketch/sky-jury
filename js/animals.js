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

  // colours darken at night
  function C(hex, night) {
    if (!night) return hex;
    var n = parseInt(hex.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255, f = 0.5;
    return "rgb(" + Math.round(r * f + 10) + "," + Math.round(g * f + 14) + "," + Math.round(b * f + 28) + ")";
  }
  function ell(g, x, y, rx, ry, rot, fill) { g.fillStyle = fill; g.beginPath(); g.ellipse(x, y, rx, ry, rot || 0, 0, 6.283); g.fill(); }
  function circ(g, x, y, r, fill) { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill(); }
  function leg(g, x, y, len, ang, col, w) {
    g.strokeStyle = col; g.lineWidth = w; g.lineCap = "round";
    var kx = x + Math.sin(ang) * len * 0.5, ky = y + Math.cos(ang) * len * 0.5;
    g.beginPath(); g.moveTo(x, y); g.lineTo(kx, ky); g.lineTo(kx + Math.sin(ang * 0.4) * len * 0.5, ky + len * 0.5); g.stroke();
  }
  // a fox's leg: furry at the top, a dark "sock" below, a little bend at the knee
  function foxLeg(g, x, y, len, ang, fur, sock, w) {
    var kx = x + Math.sin(ang) * len * 0.5, ky = y + Math.cos(ang) * len * 0.5, fx = kx + Math.sin(ang * 0.4) * len * 0.5, fy = ky + len * 0.5;
    g.lineCap = "round";
    g.strokeStyle = fur; g.lineWidth = w * 1.25; g.beginPath(); g.moveTo(x, y); g.lineTo(kx, ky); g.stroke();
    g.strokeStyle = sock; g.lineWidth = w * 0.8; g.beginPath(); g.moveTo(kx + (x - kx) * 0.15, ky + (y - ky) * 0.15); g.lineTo(fx, fy); g.stroke();
    g.fillStyle = sock; g.beginPath(); g.ellipse(fx - 1, fy - 0.6, w * 0.55, w * 0.35, 0, 0, 6.283); g.fill();
  }
  function tri(g, a, b, c, fill) { g.fillStyle = fill; g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(c[0], c[1]); g.closePath(); g.fill(); }
  function eye(g, x, y, r, blink, night) {
    if (blink) { g.strokeStyle = "#1b1b1b"; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x - r, y); g.lineTo(x + r, y); g.stroke(); return; }
    circ(g, x, y, r, "#141414"); circ(g, x - r * 0.35, y - r * 0.35, r * 0.35, night ? "#9fb3d9" : "#ffffff");
  }

  // st: { walking, phase (radians of the step cycle), t (seconds), blink, night }
  var DRAW = {
    fox: function (g, st) {
      var n = st.night, fur = C("#d8692b", n), furD = C("#b2521d", n), dark = C("#3a2216", n), white = C("#f6efe6", n);
      var a = st.walking ? Math.sin(st.phase) * 0.5 : 0, bob = st.walking ? Math.abs(Math.sin(st.phase)) * 1.2 : Math.sin(st.t * 1.4) * 0.3;
      var wag = st.walking ? Math.sin(st.phase) * 0.12 : Math.sin(st.t * 3) * 0.18;
      foxLeg(g, -9, -14, 14, -a, furD, dark, 2.6); foxLeg(g, 11, -14, 14, a, furD, dark, 2.6); // far legs
      g.save(); g.translate(17, -19 - bob); g.rotate(-0.45 + wag); // tail
      ell(g, 11, 0, 13, 5.5, 0, furD); ell(g, 9, -1, 11, 4.2, 0, fur); ell(g, 22, 0, 4.5, 3.8, 0, white); g.restore();
      ell(g, 2, -20 - bob, 16, 8.5, 0, fur);
      ell(g, 4, -24 - bob, 12, 3, 0, furD);
      ell(g, -5, -15 - bob, 9, 3.5, 0, white);
      foxLeg(g, -7, -14, 14, a, fur, dark, 2.9); foxLeg(g, 13, -14, 14, -a, fur, dark, 2.9); // near legs
      var hx = -16, hy = -29 - bob + (st.walking ? 0 : Math.sin(st.t * 0.6) * 0.8);
      ell(g, -11, hy + 5, 6, 7, -0.5, fur); // neck
      circ(g, hx, hy, 7, fur);
      tri(g, [hx - 4, hy - 3], [hx - 15, hy + 2], [hx - 3, hy + 5], fur);
      ell(g, hx - 6, hy + 3.5, 6, 2.4, 0.1, white);
      circ(g, hx - 14.6, hy + 1.8, 1.5, dark);
      tri(g, [hx - 4, hy - 4], [hx - 2, hy - 13], [hx + 1.5, hy - 4.5], fur); tri(g, [hx - 2.5, hy - 5], [hx - 1.8, hy - 11], [hx + 0.3, hy - 5.2], dark);
      tri(g, [hx + 1, hy - 4.5], [hx + 4.5, hy - 12], [hx + 6, hy - 3], furD);
      eye(g, hx - 4, hy - 0.5, 1.3, st.blink, n);
    },
    sheep: function (g, st) {
      var n = st.night, wool = C("#f2efe6", n), woolS = C("#d9d4c6", n), face = C("#2b2828", n);
      var a = st.walking ? Math.sin(st.phase) * 0.35 : 0, bob = st.walking ? Math.abs(Math.sin(st.phase)) : 0;
      var graze = st.walking ? 0 : Math.max(0, Math.sin(st.t * 0.5)) * 1; // head down to eat now and then
      leg(g, -8, -11, 12, -a, face, 2.6); leg(g, 10, -11, 12, a, face, 2.6);
      ell(g, 1, -19 - bob, 17, 10.5, 0, woolS);
      [[-12, -21], [-6, -27], [2, -29], [10, -27], [16, -21], [14, -14], [-11, -14], [0, -13], [7, -13]].forEach(function (p, i) { circ(g, p[0], p[1] - bob, i < 5 ? 6.2 : 5.4, i % 2 ? wool : woolS); });
      ell(g, 0, -21 - bob, 14, 8, 0, wool);
      [[-4, -25], [4, -26], [10, -22], [-9, -19]].forEach(function (p) { circ(g, p[0], p[1] - bob, 3.4, C("#fbfaf6", n)); });
      leg(g, -5, -11, 12, a, face, 2.8); leg(g, 13, -11, 12, -a, face, 2.8);
      circ(g, 18, -22 - bob, 3, woolS);
      var hx = -18, hy = -24 - bob + graze * 13;
      ell(g, hx + 3, hy - 2, 5.5, 5, 0, wool);
      ell(g, hx, hy, 6.5, 4.6, -0.35 - graze * 0.6, face);
      ell(g, hx + 3, hy - 3.5, 3.5, 1.4, 0.6, face);
      eye(g, hx - 1.5, hy - 1.5, 0.9, st.blink, n); circ(g, hx - 1.5, hy - 1.5, 0.5, st.blink ? face : "#e9e2c9");
    },
    duck: function (g, st) {
      var n = st.night, body = C("#8c7d6c", n), wing = C("#6d5c4b", n), chest = C("#7a4b33", n), head = C("#1f6b3a", n), bill = C("#f2c230", n), feet = C("#f29b2e", n);
      var lift = st.walking ? Math.sin(st.phase) : 0;
      g.save(); g.rotate(st.walking ? Math.sin(st.phase) * 0.1 : Math.sin(st.t * 0.8) * 0.03);
      tri(g, [-6, -1 + Math.min(0, lift) * 2.5], [-11, 0 + Math.min(0, lift) * 2.5], [-3, 0], feet);
      tri(g, [3, -1 - Math.max(0, lift) * 2.5], [-2, 0 - Math.max(0, lift) * 2.5], [6, 0], feet);
      g.strokeStyle = feet; g.lineWidth = 1.6; g.beginPath(); g.moveTo(-4, -6); g.lineTo(-5, -1); g.moveTo(3, -6); g.lineTo(3, -1); g.stroke();
      tri(g, [14, -13], [22, -18], [16, -8], C("#3b3b3b", n));
      ell(g, 3, -12, 15, 8, 0, body);
      ell(g, 6, -13, 10, 5, -0.1, wing);
      g.fillStyle = C("#2e5fb8", n); g.fillRect(3, -11.5, 6, 1.8);
      ell(g, -8, -12, 6.5, 6.5, 0, chest);
      var dip = st.walking ? 0 : Math.max(0, Math.sin(st.t * 0.7 - 1)) * 2;
      var hx = -12, hy = -24 + dip;
      ell(g, -10, -18 + dip / 2, 4.4, 5, 0, head);
      ell(g, -10, -15.5, 4.6, 1.3, 0, "#f6f3ea");
      circ(g, hx, hy, 6, head);
      circ(g, hx - 1, hy - 2, 2.2, C("#2f8f52", n));
      tri(g, [hx - 4, hy - 1], [hx - 13, hy + 1], [hx - 4, hy + 2.5], bill);
      eye(g, hx - 1.5, hy - 1, 1.1, st.blink, n);
      g.restore();
    },
    frog: function (g, st) {
      var n = st.night, skin = C("#4fae4f", n), skinD = C("#3a8a3c", n), belly = C("#cfe8a8", n);
      var crouch = st.hop || 0; // 0 sitting, 1 stretched mid-hop
      leg(g, 8, -5, 9 + crouch * 6, 1.2 + crouch * 0.6, skinD, 3.4);
      ell(g, 2, -8 - crouch * 2, 10.5, 7, -0.25 - crouch * 0.2, skin);
      ell(g, -1, -5 - crouch * 2, 7, 3.5, -0.2, belly);
      ell(g, 9, -5, 6, 4, 0.4, skinD);
      tri(g, [10, -1], [16, 0], [10, 1], skinD);
      leg(g, -5, -6, 7 + crouch * 3, -0.3 - crouch * 0.4, skin, 2.6);
      var hy = -11 - crouch * 2;
      ell(g, -6, hy + 1, 7, 5, -0.1, skin);
      circ(g, -7, hy - 3.5, 3.4, skin); circ(g, -2, hy - 3.8, 3.2, skinD);
      circ(g, -7, hy - 3.8, 2.2, C("#f3e7a0", n)); eye(g, -7.3, hy - 3.8, 1.2, st.blink, n);
      g.strokeStyle = C("#244f26", n); g.lineWidth = 0.8; g.beginPath(); g.moveTo(-12.5, hy + 1.6); g.quadraticCurveTo(-8, hy + 3.4, -3, hy + 2); g.stroke();
      if (!crouch) { var p = 1 + Math.max(0, Math.sin(st.t * 4)) * 1.3; ell(g, -8, hy + 4.2, 2.6 * p, 1.8 * p, 0, belly); }
    },
    hedgehog: function (g, st) {
      var n = st.night, spike = C("#5b4130", n), tip = C("#cbb497", n), face = C("#c4a283", n), dark = C("#1c1410", n);
      var a = st.walking ? Math.sin(st.phase) * 0.6 : 0, bob = st.walking ? Math.abs(Math.sin(st.phase)) * 0.6 : 0;
      leg(g, -7, -4, 5, a, dark, 2); leg(g, 6, -4, 5, -a, dark, 2);
      // spikes round the back
      for (var i = 0; i <= 22; i++) {
        var ang = Math.PI * (1.02 + i / 22 * 0.98), cx = 3 + Math.cos(ang) * 13, cy = -7 - bob + Math.sin(ang) * 10;
        var ox = Math.cos(ang) * 5, oy = Math.sin(ang) * 5;
        tri(g, [cx - Math.sin(ang) * 2.2, cy + Math.cos(ang) * 2.2], [cx + ox * 1.3, cy + oy * 1.3], [cx + Math.sin(ang) * 2.2, cy - Math.cos(ang) * 2.2], i % 2 ? spike : tip);
      }
      ell(g, 3, -7 - bob, 13, 9, 0, spike);
      for (var j = 0; j < 14; j++) { var aa = Math.PI * (1.1 + j / 14 * 0.8); circ(g, 3 + Math.cos(aa) * 8, -8 - bob + Math.sin(aa) * 6, 1.1, tip); }
      var sniff = st.walking ? 0 : Math.sin(st.t * 9) * 0.6 * (Math.sin(st.t * 0.9) > 0.3 ? 1 : 0);
      ell(g, -9, -5 - bob, 6.5, 4.6, 0.15, face);
      tri(g, [-12, -7 - bob], [-19 + sniff, -4.5 - bob], [-12, -2.5 - bob], face);
      circ(g, -19 + sniff, -4.5 - bob, 1.4, dark);
      circ(g, -6, -9 - bob, 1.7, C("#8d6f55", n));
      eye(g, -11, -6.5 - bob, 1.1, st.blink, n);
      leg(g, -4, -4, 5, -a, dark, 2.2); leg(g, 9, -4, 5, a, dark, 2.2);
    },
    penguin: function (g, st) {
      var n = st.night, black = C("#1e2331", n), white = C("#f7f7f5", n), orange = C("#f39a2b", n), yellow = C("#f6d36b", n);
      var lift = st.walking ? Math.sin(st.phase) : 0;
      ell(g, -4, -1 - Math.max(0, -lift) * 1.5, 4, 1.6, 0, orange); ell(g, 4, -1 - Math.max(0, lift) * 1.5, 4, 1.6, 0, orange);
      g.save(); g.translate(0, -1); g.rotate(st.walking ? Math.sin(st.phase) * 0.14 : Math.sin(st.t * 0.9) * 0.03);
      ell(g, 0, -17, 10.5, 17, 0, black);
      ell(g, -2.5, -14, 7, 13, 0, white);
      ell(g, -4, -24, 3.2, 2, 0.3, yellow);
      var flap = st.walking ? 0.25 + Math.abs(Math.sin(st.phase)) * 0.3 : 0.15 + Math.max(0, Math.sin(st.t * 2.2)) * 0.6 * (Math.sin(st.t * 0.4) > 0.5 ? 1 : 0);
      g.save(); g.translate(5, -22); g.rotate(-flap); ell(g, 1, 8, 2.8, 9, 0.15, black); g.restore();
      circ(g, -4.5, -28.5, 2, white); eye(g, -5, -28.5, 1.1, st.blink, n);
      tri(g, [-8, -27.5], [-14, -26], [-8, -24.5], orange);
      g.restore();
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
  Walker.prototype.draw = function (g, groundY, scale, t, night) {
    var gait = GAIT[this.kind], lift = 0, hop = 0;
    if (gait.hop && this.walking) { var p = this.hopT / 0.55; if (p < 1) { lift = Math.sin(Math.PI * p) * 12; hop = Math.sin(Math.PI * p); } }
    // shadow
    g.fillStyle = "rgba(0,0,0," + (0.22 - lift * 0.008).toFixed(3) + ")";
    g.beginPath(); g.ellipse(this.x, groundY + 1, 15 * scale * (1 - lift * 0.02), 2.6 * scale, 0, 0, 6.283); g.fill();
    g.save(); g.translate(this.x, groundY - lift * scale); g.scale(scale, scale);
    DRAW[this.kind](g, { walking: this.walking, phase: this.phase, t: t, blink: t < this.blinkUntil, night: night, hop: hop });
    g.restore();
  };

  root.SJAnimals = { pick: pick, Walker: Walker, kinds: Object.keys(DRAW) };
})(this);
