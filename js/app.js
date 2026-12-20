/* Sky Jury: finds you, asks every forecast source, and shows the combined forecast. */
(function () {
  "use strict";
  var E = window.SJEngine, M = window.SJModels, I = window.SJIcons, C = window.SJChart, U = window.SJUpdate;
  var Native = window.AndroidApp || null; // present inside the Android app
  var $ = function (id) { return document.getElementById(id); };

  // ---------- settings ----------
  var DEFAULTS = { temp: "C", wind: "mph", rain: "mm", useGps: true, place: null, saved: [], moKey: "" };
  var S = load("sj.settings", DEFAULTS);
  Object.keys(DEFAULTS).forEach(function (k) { if (S[k] === undefined) S[k] = DEFAULTS[k]; });
  function load(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? JSON.parse(JSON.stringify(d)) : v; } catch (e) { return JSON.parse(JSON.stringify(d)); } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full: carry on without saving */ } }
  function saveSettings() { save("sj.settings", S); }

  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  // ---------- units ----------
  function cT(c) { return c == null ? null : S.temp === "F" ? c * 9 / 5 + 32 : c; }
  function fT(c) { return c == null ? "–" : Math.round(cT(c)) + "°"; }
  function cW(k) { return k == null ? null : S.wind === "mph" ? k / 1.609344 : S.wind === "ms" ? k / 3.6 : S.wind === "kn" ? k / 1.852 : k; }
  var WU = { mph: "mph", kmh: "km/h", ms: "m/s", kn: "knots" };
  function fW(k) { return k == null ? "–" : Math.round(cW(k)) + " " + WU[S.wind]; }
  function fR(mm) {
    if (mm == null) return "–";
    if (S.rain === "in") return (mm / 25.4 < 0.01 && mm > 0 ? "<0.01" : (mm / 25.4).toFixed(2)) + " in";
    return (mm > 0 && mm < 0.1 ? "<0.1" : mm < 10 ? mm.toFixed(1) : Math.round(mm)) + " mm";
  }
  function fP(p) { return p == null ? "–" : Math.round(p / 5) * 5 + "%"; }
  var COMPASS = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  function compass(d) { return d == null ? "" : COMPASS[Math.round(d / 22.5) % 16]; }

  // ---------- time, in the forecast place's own time zone ----------
  var tz = "Europe/London", fmtCache = {};
  function fmt(opts) {
    var key = tz + JSON.stringify(opts);
    if (!fmtCache[key]) { try { fmtCache[key] = new Intl.DateTimeFormat("en-GB", Object.assign({ timeZone: tz }, opts)); } catch (e) { fmtCache[key] = new Intl.DateTimeFormat("en-GB", opts); } }
    return fmtCache[key];
  }
  function hhmm(t) { return fmt({ hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(new Date(t * 1000)); }
  function hh(t) { return fmt({ hour: "2-digit", hourCycle: "h23" }).format(new Date(t * 1000)); }
  function dayShort(t) { return fmt({ weekday: "short", day: "numeric" }).format(new Date(t * 1000)); }
  function dateOf(dateStr) { var p = dateStr.split("-"); return Date.UTC(+p[0], +p[1] - 1, +p[2], 12) / 1000; }
  function dayName(dateStr, i) {
    if (i === 0) return "Today";
    if (i === 1) return "Tomorrow";
    return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", timeZone: "UTC" }).format(new Date(dateOf(dateStr) * 1000));
  }
  function dayLong(dateStr) { return new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(dateOf(dateStr) * 1000)); }

  // ---------- network ----------
  var pending = {}, seq = 0;
  window.SJNative = {
    done: function (id, status, headers) {
      var p = pending[id]; if (!p) return; delete pending[id];
      var body = "";
      try { body = Native.take(id); } catch (e) { /* nothing to read */ }
      var h = {}; try { h = JSON.parse(headers || "{}"); } catch (e) { /* no headers */ }
      p({ status: status, body: body, headers: h });
    },
    location: function (ok, lat, lon, acc, msg) {
      var p = pending.loc; delete pending.loc;
      if (p) p(ok ? { lat: lat, lon: lon, acc: acc } : { error: msg || "Location is off" });
    }
  };
  /** Fetch through Android itself (lets the app identify itself and avoids browser limits). */
  function nativeGet(url, headers) {
    return new Promise(function (resolve) {
      var id = "f" + (++seq);
      pending[id] = resolve;
      Native.fetch(id, url, JSON.stringify(headers || {}));
      setTimeout(function () { if (pending[id]) { delete pending[id]; resolve({ status: 0, body: "", headers: {} }); } }, 30000);
    });
  }
  function getJSON(url, headers) {
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, 30000) : null;
    return fetch(url, { headers: headers || {}, signal: ctl ? ctl.signal : undefined }).then(function (r) {
      clearTimeout(timer);
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
  }
  function r4(x) { return Math.round(x * 1e4) / 1e4; }
  function r3(x) { return Math.round(x * 1e3) / 1e3; }

  function openMeteo(lat, lon) {
    var ids = M.MODELS.map(function (m) { return m.id; }).join(",");
    return getJSON("https://api.open-meteo.com/v1/forecast?latitude=" + r3(lat) + "&longitude=" + r3(lon) +
      "&hourly=" + M.VARS.join(",") + "&models=" + ids + "&forecast_days=16&timezone=auto&timeformat=unixtime&wind_speed_unit=kmh");
  }
  function astro(lat, lon) {
    return getJSON("https://api.open-meteo.com/v1/forecast?latitude=" + r3(lat) + "&longitude=" + r3(lon) +
      "&daily=sunrise,sunset,uv_index_max&forecast_days=16&timezone=auto&timeformat=unixtime");
  }

  // MET Norway: needs an identifying User-Agent and asks apps to respect Expires and If-Modified-Since.
  var METNO_UA = "SkyJury/1.0 (personal weather app; Android)";
  function metno(lat, lon) {
    if (!Native || !Native.fetch) return Promise.resolve(null);
    var key = r4(lat) + "," + r4(lon), c = load("sj.metno", {});
    if (c.key === key && c.expires && Date.now() < c.expires && c.data) return Promise.resolve(c.data);
    var h = { "User-Agent": METNO_UA, Accept: "application/json" };
    if (c.key === key && c.lastModified) h["If-Modified-Since"] = c.lastModified;
    return nativeGet("https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=" + r4(lat) + "&lon=" + r4(lon), h).then(function (r) {
      var exp = Date.parse(r.headers.expires || r.headers.Expires || "") || Date.now() + 30 * 60000;
      if (r.status === 304 && c.data) { c.expires = exp; save("sj.metno", c); return c.data; }
      if (r.status !== 200) return c.key === key ? c.data || null : null;
      var data = JSON.parse(r.body);
      save("sj.metno", { key: key, expires: exp, lastModified: r.headers["last-modified"] || r.headers["Last-Modified"] || null, data: data });
      return data;
    }).catch(function () { return null; });
  }

  // Met Office DataHub site-specific: the free plan has a small daily allowance, so at most one call
  // per 45 minutes for the same place, and never more than 50 in a day.
  function metOffice(lat, lon) {
    if (!S.moKey) return Promise.resolve(null);
    var key = r3(lat) + "," + r3(lon), c = load("sj.mo", {}), today = new Date().toISOString().slice(0, 10);
    if (c.day !== today) { c.day = today; c.count = 0; }
    if (c.key === key && c.data && Date.now() - c.at < 45 * 60000) return Promise.resolve(c.data);
    if (c.count >= 50) return Promise.resolve(c.key === key ? c.data || null : null);
    var url = "https://data.hub.api.metoffice.gov.uk/sitespecific/v0/point/hourly?latitude=" + r3(lat) + "&longitude=" + r3(lon) + "&includeLocationName=true&excludeParameterMetadata=true";
    var h = { apikey: S.moKey, Accept: "application/json" };
    c.count = (c.count || 0) + 1; save("sj.mo", c);
    var p = Native && Native.fetch ? nativeGet(url, h).then(function (r) {
      if (r.status !== 200) throw new Error("Met Office " + r.status);
      return JSON.parse(r.body);
    }) : getJSON(url, h);
    return p.then(function (data) {
      c.key = key; c.at = Date.now(); c.data = data; c.error = null; save("sj.mo", c);
      return data;
    }).catch(function (e) { c.error = String(e.message || e); save("sj.mo", c); return c.key === key ? c.data || null : null; });
  }

  function placeName(lat, lon) {
    var key = r3(lat) + "," + r3(lon), c = load("sj.names", {});
    if (c[key]) return Promise.resolve(c[key]);
    return getJSON("https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=" + r4(lat) + "&longitude=" + r4(lon) + "&localityLanguage=en").then(function (d) {
      var name = d.locality || d.city || d.principalSubdivision || d.countryName;
      if (name) { var keys = Object.keys(c); if (keys.length > 50) delete c[keys[0]]; c[key] = name; save("sj.names", c); }
      return name || null;
    }).catch(function () { return null; });
  }

  function searchPlaces(q) {
    return getJSON("https://geocoding-api.open-meteo.com/v1/search?count=8&language=en&format=json&name=" + encodeURIComponent(q)).then(function (d) {
      return (d.results || []).map(function (r) {
        return { name: r.name, area: [r.admin1, r.country].filter(Boolean).join(", "), lat: r.latitude, lon: r.longitude };
      });
    });
  }

  function locate() {
    return new Promise(function (resolve) {
      if (Native && Native.locate) {
        pending.loc = resolve;
        Native.locate();
        setTimeout(function () { if (pending.loc) { delete pending.loc; resolve({ error: "Location took too long" }); } }, 35000);
        return;
      }
      if (!navigator.geolocation) return resolve({ error: "This browser has no location" });
      navigator.geolocation.getCurrentPosition(function (p) { resolve({ lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy }); },
        function (e) { resolve({ error: e.code === 1 ? "Location permission is off" : "Couldn't find your location" }); },
        { enableHighAccuracy: false, timeout: 20000, maximumAge: 10 * 60000 });
    });
  }

  // ---------- state ----------
  var state = { where: null, result: null, raw: null, fetchedAt: 0, busy: false, error: null };

  function distanceKm(a, b) {
    var R = 6371, dLat = (b.lat - a.lat) * Math.PI / 180, dLon = (b.lon - a.lon) * Math.PI / 180;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(x));
  }

  function build(raw) {
    var om = E.fromOpenMeteo(raw.om);
    var members = om.members.slice();
    if (raw.metno) members.push(E.fromMetNo(raw.metno, om.grid));
    var place = null;
    if (raw.mo) { var mo = E.fromMetOffice(raw.mo, om.grid); members.push(mo); place = mo.place; }
    tz = om.grid.tz;
    var res = E.consensus(om.grid, members);
    res.moPlace = place;
    return res;
  }

  function refresh(force) {
    if (state.busy) return;
    state.busy = true; state.error = null;
    $("refreshBtn").classList.add("spin");
    var whereP = S.useGps || !S.place ? locate().then(function (p) {
      if (p.error) {
        if (S.place) return { lat: S.place.lat, lon: S.place.lon, name: S.place.name, gps: false, note: p.error };
        var cached = load("sj.cache", null);
        if (cached && cached.where) return Object.assign({}, cached.where, { note: p.error });
        throw new Error(p.error + ". Tap the place name to choose a place.");
      }
      return { lat: p.lat, lon: p.lon, gps: true };
    }) : Promise.resolve({ lat: S.place.lat, lon: S.place.lon, name: S.place.name, gps: false });

    whereP.then(function (where) {
      var cache = load("sj.cache", null);
      var near = cache && cache.where && distanceKm(cache.where, where) < 3;
      if (!force && near && Date.now() - cache.at < 20 * 60000) { state.where = Object.assign({}, cache.where, { note: where.note }); return cache; }
      if (where.gps) placeName(where.lat, where.lon).then(function (n) { if (n && state.where && state.where.gps) { state.where.name = n; drawPlace(); var c = load("sj.cache", null); if (c) { c.where.name = n; save("sj.cache", c); } } });
      state.where = where;
      drawPlace();
      return Promise.all([openMeteo(where.lat, where.lon), astro(where.lat, where.lon).catch(function () { return null; }), metno(where.lat, where.lon), metOffice(where.lat, where.lon)]).then(function (r) {
        var raw = { om: r[0], astro: r[1], metno: r[2], mo: r[3] };
        if (r[0] && r[0].error) throw new Error(r[0].reason || "Open-Meteo refused the request");
        var keep = { at: Date.now(), where: where, raw: raw };
        if (where.gps && cache && cache.where && cache.where.name && near) keep.where.name = keep.where.name || cache.where.name;
        save("sj.cache", keep);
        return keep;
      });
    }).then(function (c) {
      state.raw = c.raw; state.fetchedAt = c.at; state.where = state.where || c.where;
      if (!state.where.name && c.where.name) state.where.name = c.where.name;
      state.result = build(c.raw);
      render();
    }).catch(function (e) {
      state.error = String(e.message || e);
      var cache = load("sj.cache", null);
      if (!state.result && cache && cache.raw) { state.raw = cache.raw; state.fetchedAt = cache.at; state.where = cache.where; state.result = build(cache.raw); state.offline = true; }
      render();
    }).then(function () {
      state.busy = false;
      $("refreshBtn").classList.remove("spin");
    });
  }

  // ---------- drawing ----------
  function drawPlace() {
    var w = state.where;
    $("placeIcon").innerHTML = w && w.gps ? I.UI.gps : I.UI.pin;
    $("placeName").textContent = w ? (w.name || (state.result && state.result.moPlace) || (r3(w.lat) + ", " + r3(w.lon))) : "Choose a place";
  }

  function isDayAt(t) {
    var a = state.raw && state.raw.astro && state.raw.astro.daily;
    if (a && a.sunrise && a.sunrise.length && t >= a.sunrise[0] - 86400 && t < a.sunset[a.sunset.length - 1] + 86400) {
      for (var i = 0; i < a.sunrise.length; i++) if (t >= a.sunrise[i] && t < a.sunset[i]) return true;
      return false;
    }
    var h = +hh(t);
    return h >= 7 && h < 18;
  }

  function currentIndex(hours) {
    var now = Date.now() / 1000;
    for (var i = 0; i < hours.length; i++) if (hours[i].t > now) return Math.max(0, i - 1);
    return hours.length - 1;
  }

  function confBadge(label, score) {
    return '<span class="conf conf-' + label.toLowerCase() + '"><span class="conf-dot" aria-hidden="true"></span>' + label + " confidence" + (score != null ? ' <span class="conf-num">' + score + "</span>" : "") + "</span>";
  }

  function summary(hours, ci) {
    var next = hours.slice(ci + 1, ci + 25), cur = hours[ci], out = [];
    if (!next.length) return "";
    if (cur.pop >= 50) {
      var dry = next.find(function (H) { return H.pop < 40; });
      out.push(dry ? "Rain easing around " + hhmm(dry.t) + "." : "Wet for most of the next 24 hours.");
    } else {
      var wet = next.find(function (H) { return H.pop >= 50; });
      if (wet) out.push(I.words(wet.code) + " likely from " + hhmm(wet.t) + " (" + fP(wet.pop) + ").");
      else {
        var mx = next.reduce(function (a, H) { return H.pop > a.pop ? H : a; }, next[0]);
        out.push(mx.pop >= 25 ? "Mostly dry. Small chance of a shower around " + hhmm(mx.t) + " (" + fP(mx.pop) + ")." : "Dry for the next 24 hours.");
      }
    }
    var g = next.reduce(function (a, H) { return (H.gust || 0) > (a.gust || 0) ? H : a; }, next[0]);
    if (g.gust >= 64) out.push("Gusts up to " + fW(g.gust) + " around " + hhmm(g.t) + ".");
    var cold = next.reduce(function (a, H) { return H.temp < a.temp ? H : a; }, next[0]);
    if (cold.temp <= 0.5) out.push("Frost likely, down to " + fT(cold.temp) + " around " + hhmm(cold.t) + ".");
    return out.join(" ");
  }

  function render() {
    drawPlace();
    var R = state.result;
    $("app").classList.toggle("empty", !R || !R.hours.length);
    if (!R || !R.hours.length) {
      $("now").innerHTML = '<div class="hero-msg">' + esc(state.error || "No forecast yet.") + '</div><button class="btn" type="button" id="retry">Try again</button> <button class="btn ghost" type="button" id="choose">Choose a place</button>';
      $("retry").addEventListener("click", function () { refresh(true); });
      $("choose").addEventListener("click", showSettings);
      return;
    }
    var hours = R.hours, ci = currentIndex(hours), H = hours[ci], Hn = hours[ci + 1] || H;
    var now = Date.now() / 1000, f = Math.min(1, Math.max(0, (now - H.t) / 3600));
    var temp = H.temp + (Hn.temp - H.temp) * f;
    var today = R.days[0], day = isDayAt(now);
    var used = R.members.filter(function (m) { return m.ok; }).length;
    var age = Math.round((Date.now() - state.fetchedAt) / 60000);
    var status = state.error ? '<div class="warn">' + esc(state.offline || age > 60 ? "Couldn't update: " + state.error + ". Showing the forecast from " + hhmm(state.fetchedAt / 1000) + "." : state.error) + "</div>" : "";
    if (state.where && state.where.note) status += '<div class="warn">' + esc(state.where.note) + ". Using " + esc(state.where.name || "the last place") + ".</div>";

    $("now").innerHTML = status +
      '<div class="hero-main">' +
        '<div class="hero-icon">' + I.icon(H.code, day, 88) + "</div>" +
        '<div><div class="hero-temp">' + fT(temp) + '</div><div class="hero-words">' + esc(I.words(H.code, day)) + "</div></div>" +
      "</div>" +
      '<div class="hero-hilo">High ' + fT(today.max) + " · Low " + fT(today.min) + " · Feels like " + fT(H.feels) + "</div>" +
      '<p class="hero-summary">' + esc(summary(hours, ci)) + "</p>" +
      '<div class="hero-facts">' +
        fact("Rain next hour", fP(Hn.pop)) +
        fact("Wind", (H.wind != null ? I.UI.arrow(H.dir) + " " : "") + fW(H.wind) + " " + compass(H.dir)) +
        fact("Gusts", fW(H.gust)) +
        fact("Humidity", H.humidity == null ? "–" : Math.round(H.humidity) + "%") +
      "</div>" +
      '<div class="hero-foot">' + confBadge(H.confLabel) +
        '<span class="sub">' + H.agree + " of " + H.n + " sources within 1° · updated " + hhmm(state.fetchedAt / 1000) + " · " + used + " sources</span></div>";

    // hourly strip
    var strip = hours.slice(ci, ci + 49).map(function (x, k) {
      var d = isDayAt(x.t);
      return '<button class="hour" role="listitem" type="button" data-hour="' + x.i + '">' +
        '<span class="h-time">' + (k === 0 ? "Now" : hh(x.t)) + "</span>" + I.icon(x.code, d, 34) +
        '<span class="h-temp">' + fT(k === 0 ? temp : x.temp) + "</span>" +
        '<span class="h-rain' + (x.pop >= 50 ? " wet" : "") + '">' + (x.pop >= 10 ? I.UI.drop + fP(x.pop) : "&nbsp;") + "</span>" +
        '<span class="h-conf conf-' + x.confLabel.toLowerCase() + '" title="' + x.confLabel + ' confidence"></span></button>';
    }).join("");
    $("hourly").innerHTML = strip;

    drawCharts();

    // daily list
    var lo = Infinity, hi = -Infinity;
    R.days.forEach(function (d) { lo = Math.min(lo, d.min); hi = Math.max(hi, d.max); });
    $("daily").innerHTML = R.days.map(function (d, i) {
      var left = (d.min - lo) / (hi - lo || 1) * 100, width = Math.max(4, (d.max - d.min) / (hi - lo || 1) * 100);
      return '<button class="day" role="listitem" type="button" data-day="' + i + '">' +
        '<span class="d-name">' + dayName(d.date, i) + "</span>" + I.icon(d.code, true, 32) +
        '<span class="d-rain' + (d.pop >= 50 ? " wet" : "") + '">' + (d.pop >= 10 ? I.UI.drop + fP(d.pop) : "") + "</span>" +
        '<span class="d-lo">' + fT(d.min) + '</span><span class="d-bar"><span style="left:' + left.toFixed(1) + "%;width:" + width.toFixed(1) + '%"></span></span><span class="d-hi">' + fT(d.max) + "</span>" +
        '<span class="d-conf conf-' + d.confLabel.toLowerCase() + '" title="' + d.confLabel + ' confidence"></span></button>';
    }).join("");

    renderConfidence(R, H);
    renderSources(R, H);
    $("credits").innerHTML = credits();
  }

  function fact(label, value) { return '<div class="fact"><span class="f-label">' + label + '</span><span class="f-val">' + value + "</span></div>"; }

  function drawCharts() {
    var R = state.result; if (!R) return;
    var ci = currentIndex(R.hours), hours = R.hours.slice(ci, ci + 49);
    var tipHtml = function (H) {
      return "<b>" + dayShort(H.t) + " " + hhmm(H.t) + "</b><br>" + fT(H.temp) + " (models " + fT(H.tempMin) + " to " + fT(H.tempMax) + ")<br>Rain " + fP(H.pop) + (H.precip >= 0.05 ? ", " + fR(H.precip) : "") + "<br>" + H.confLabel + " confidence";
    };
    C.draw($("tempChart"), { hours: hours, kind: "temp", height: 190, conv: cT, fmtDay: dayShort, tip: tipHtml, nowT: Date.now() / 1000, label: "Temperature for the next 48 hours" });
    C.draw($("rainChart"), { hours: hours, kind: "rain", height: 110, conv: cT, fmtDay: dayShort, tip: tipHtml, nowT: Date.now() / 1000, label: "Chance of rain for the next 48 hours" });
  }

  function partWords(n, kind) {
    if (kind === "temp") return n >= 75 ? "Models agree closely on temperature" : n >= 50 ? "Models differ by a degree or two on temperature" : "Models disagree on temperature by several degrees";
    if (kind === "rain") return n >= 75 ? "Clear signal on rain" : n >= 50 ? "Rain is fairly clear-cut" : "Rain is a toss-up: some models have it, some don't";
    return n >= 75 ? "Wind well agreed" : n >= 50 ? "Some spread on wind" : "Big spread on wind";
  }
  function bar(n) { return '<span class="pbar"><span style="width:' + n + '%"></span></span>'; }

  function renderConfidence(R, H) {
    var d0 = R.days[0], d1 = R.days[1];
    var rows = [["Right now", H], ["Today", d0]].concat(d1 ? [["Tomorrow", d1]] : []).map(function (x) {
      var o = x[1];
      return '<div class="conf-row"><div class="conf-row-head"><b>' + x[0] + "</b>" + confBadge(o.confLabel, o.conf) + "</div>" +
        '<div class="conf-parts">' +
        '<div>' + bar(o.confParts.temp) + "<span>" + partWords(o.confParts.temp, "temp") + "</span></div>" +
        '<div>' + bar(o.confParts.rain) + "<span>" + partWords(o.confParts.rain, "rain") + "</span></div>" +
        '<div>' + bar(o.confParts.wind) + "<span>" + partWords(o.confParts.wind, "wind") + "</span></div>" +
        "</div></div>";
    }).join("");
    var drop = Object.keys(H.dropped);
    var dropText = drop.length ? "Left out right now as too far from the rest: " + drop.map(function (id) { return esc(M.byId[id].name); }).join(", ") + "." : "No source is far enough from the rest to be left out right now.";
    var trend = R.days.map(function (d) { return d.conf; });
    var fall = trend.findIndex(function (c) { return c < 45; });
    $("confidence").innerHTML = rows + '<p class="note">' + dropText + "</p>" +
      '<p class="note">' + (fall > 0 ? "Confidence drops to low from " + dayName(R.days[fall].date, fall) + ": treat the forecast after that as a rough guide." : "No day in the forecast falls to low confidence.") + "</p>";
  }

  function renderSources(R, H) {
    var now = Date.now() / 1000;
    var members = {};
    R.members.forEach(function (m) { members[m.meta.id] = m; });
    var rows = M.all.map(function (meta) {
      var m = members[meta.id], status, cls, val = "", until = "";
      if (m && m.ok) {
        var v = H.values[meta.id];
        if (v && v.out) { status = "Left out right now"; cls = "out"; }
        else if (v) { status = "Used"; cls = "used"; }
        else { status = "Used later on"; cls = "used"; }
        val = v ? fT(v.temp) : "";
        var T = m.d.temperature_2m, last = null;
        for (var i = T.length - 1; i >= 0; i--) if (T[i] != null) { last = R.grid.times[i]; break; }
        if (last && last > now) until = "to " + dayShort(last);
      } else if (meta.needsKey && !S.moKey) { status = "Add a free key in Settings"; cls = "off"; }
      else if (meta.native && !Native) { status = "Android app only"; cls = "off"; }
      else if (meta.id === "metoffice_datahub") { var mo = load("sj.mo", {}); status = mo.error ? "Not answering: " + mo.error : "Not answering"; cls = "off"; }
      else if (meta.regional) { status = "Doesn't cover this area"; cls = "off"; }
      else { status = "No data at the moment"; cls = "off"; }
      return { meta: meta, status: status, cls: cls, val: val, until: until, order: cls === "off" ? 2 : cls === "out" ? 1 : 0 };
    });
    rows.sort(function (a, b) { return a.order - b.order || b.meta.weight - a.meta.weight; });
    var n = rows.filter(function (r) { return r.cls !== "off"; }).length;
    $("jurySub").textContent = n + " of " + rows.length + " sources answered for this place. Tap one for details.";
    $("sources").innerHTML = rows.map(function (r) {
      return '<button class="src src-' + r.cls + '" type="button" data-src="' + r.meta.id + '">' +
        '<span class="src-main"><span class="src-name">' + esc(r.meta.name) + '</span><span class="src-org">' + esc(r.meta.org) + "</span></span>" +
        '<span class="src-side"><span class="src-val">' + r.val + '</span><span class="src-status">' + esc(r.status) + (r.until ? " · " + r.until : "") + "</span></span></button>";
    }).join("");
  }

  function credits() {
    return 'Forecast data: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Weather data by Open-Meteo.com</a> (CC BY 4.0), from ECMWF, the Met Office, DWD, Météo-France, KNMI, DMI, NOAA, Environment Canada, JMA, CMA and others.' +
      (Native ? ' Post-processed forecast from <a href="https://api.met.no/" target="_blank" rel="noopener">MET Norway</a> (CC BY 4.0).' : "") +
      (S.moKey ? " Contains Met Office data." : "") +
      ' Place names: <a href="https://www.bigdatacloud.com/" target="_blank" rel="noopener">BigDataCloud</a> and <a href="https://www.geonames.org/" target="_blank" rel="noopener">GeoNames</a>.';
  }

  // ---------- sheets ----------
  function openSheet(title, html, after) {
    $("sheetTitle").textContent = title;
    $("sheetContent").innerHTML = html;
    $("sheet").hidden = false;
    document.body.classList.add("noscroll");
    if (after) after();
  }
  function closeSheet() { $("sheet").hidden = true; document.body.classList.remove("noscroll"); }

  function modelTable(rows, cols) {
    return '<table class="mtable"><thead><tr><th>Source</th>' + cols.map(function (c) { return "<th>" + c.h + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r) {
        return "<tr><td>" + esc(r.name) + "</td>" + cols.map(function (c) {
          var v = r[c.k], out = r[c.out];
          return '<td class="' + (out ? "dropped" : "") + '">' + (v == null ? "–" : c.f(v)) + (out ? ' <span class="tag">left out</span>' : "") + "</td>";
        }).join("") + "</tr>";
      }).join("") + "</tbody></table>";
  }

  function showDay(i) {
    var R = state.result, d = R.days[i];
    var rows = Object.keys(d.values).map(function (id) { var v = d.values[id]; return { name: M.byId[id].name, max: v.max, min: v.min, sum: v.sum, outMax: v.outMax, outMin: v.outMin, outSum: v.outSum, w: M.byId[id].weight }; })
      .sort(function (a, b) { return b.w - a.w; });
    var html = '<div class="sheet-summary">' + I.icon(d.code, true, 56) + "<div><b>" + esc(I.words(d.code, true)) + "</b><br>High " + fT(d.max) + " · Low " + fT(d.min) +
      "<br>Rain " + fP(d.pop) + (d.precip != null ? ", about " + fR(d.precip) : "") + (d.gust != null ? "<br>Gusts up to " + fW(d.gust) : "") + "</div></div>" +
      '<p>' + confBadge(d.confLabel, d.conf) + "</p>" +
      (d.partial ? '<p class="note">Rain, wind and the picture for today cover the rest of the day only.</p>' : "") + '<p class="note">Highs from the models kept run from ' + fT(d.maxRange[0]) + " to " + fT(d.maxRange[1]) + ", lows from " + fT(d.minRange[0]) + " to " + fT(d.minRange[1]) + ". " + d.n + " sources cover this whole day.</p>" +
      modelTable(rows, [{ h: "High", k: "max", out: "outMax", f: fT }, { h: "Low", k: "min", out: "outMin", f: fT }, { h: "Rain", k: "sum", out: "outSum", f: fR }]);
    openSheet(dayLong(d.date), html);
  }

  function showHour(idx) {
    var R = state.result, H = R.hours.find(function (x) { return x.i === idx; });
    if (!H) return;
    var rows = Object.keys(H.values).map(function (id) { var v = H.values[id]; return { name: M.byId[id].name, temp: v.temp, out: v.out, precip: v.precip, pout: v.precipOut, w: v.w }; })
      .sort(function (a, b) { return b.w - a.w; });
    var html = '<div class="sheet-summary">' + I.icon(H.code, isDayAt(H.t), 56) + "<div><b>" + esc(I.words(H.code, isDayAt(H.t))) + "</b><br>" + fT(H.temp) + ", feels like " + fT(H.feels) +
      "<br>Rain " + fP(H.pop) + (H.precip >= 0.05 ? ", " + fR(H.precip) : "") + "<br>Wind " + fW(H.wind) + " " + compass(H.dir) + ", gusts " + fW(H.gust) + "</div></div>" +
      "<p>" + confBadge(H.confLabel, H.conf) + "</p>" +
      '<p class="note">Rain chance: ' + (H.popEnsemble != null ? "ensemble forecasts say " + fP(H.popEnsemble) + ", " : "") + (H.popModels != null ? fP(H.popModels) + " of the weighted models show rain" : "") + ".</p>" +
      modelTable(rows, [{ h: "Temp", k: "temp", out: "out", f: fT }, { h: "Rain", k: "precip", out: "pout", f: fR }]);
    openSheet(dayShort(H.t) + ", " + hhmm(H.t), html);
  }

  function showSource(id) {
    var meta = M.byId[id], R = state.result;
    var m = R && R.members.find(function (x) { return x.meta.id === id; });
    var html = "<p><b>" + esc(meta.org) + "</b><br>Resolution: " + esc(meta.res) + "</p>" +
      "<p>Starting weight " + meta.weight.toFixed(2) + (meta.hiRes ? ", counted 25% more in the first 48 hours (fine-detail model)" : "") + (meta.ai ? ", counted 10% more after 3 days (machine-learning model)" : "") + ". " +
      "Sources from the same family share their vote, so the family doesn't outvote the rest.</p>";
    if (m && m.ok) {
      var days = R.days.filter(function (d) { return d.values[id]; });
      if (days.length) html += modelTable(days.map(function (d, i) { var v = d.values[id]; return { name: dayName(d.date, R.days.indexOf(d)), max: v.max, min: v.min, sum: v.sum, outMax: v.outMax, outMin: v.outMin, outSum: v.outSum }; }),
        [{ h: "High", k: "max", out: "outMax", f: fT }, { h: "Low", k: "min", out: "outMin", f: fT }, { h: "Rain", k: "sum", out: "outSum", f: fR }]).replace("<th>Source</th>", "<th>Day</th>");
    } else if (id === "metoffice_datahub") {
      html += '<p>Add a free Met Office Weather DataHub key in Settings to include the Met Office\'s own site forecast. It is post-processed (blended and corrected) and is one of the best sources for the UK.</p>';
    } else if (meta.native && !Native) {
      html += "<p>MET Norway asks apps to identify themselves, which a web page can't do, so this source is used in the Android app only.</p>";
    } else {
      html += "<p>No forecast from this source for this place at the moment" + (meta.regional ? ": it only covers its own region." : ".") + "</p>";
    }
    openSheet(meta.name, html);
  }

  function showSettings() {
    function seg(name, opts) {
      return '<div class="seg" role="radiogroup">' + opts.map(function (o) {
        return '<label><input type="radio" name="' + name + '" value="' + o[0] + '"' + (S[name] === o[0] ? " checked" : "") + "><span>" + o[1] + "</span></label>";
      }).join("") + "</div>";
    }
    var saved = S.saved.map(function (p, i) {
      return '<div class="saved"><button type="button" class="link" data-pick="' + i + '">' + esc(p.name) + '</button><button type="button" class="link sm" data-unsave="' + i + '">Remove</button></div>';
    }).join("");
    var mo = load("sj.mo", {});
    var html =
      '<h3>Place</h3>' +
      '<label class="switch"><input type="checkbox" id="gpsToggle"' + (S.useGps ? " checked" : "") + '><span>Use my location (GPS)</span></label>' +
      '<div class="search"><input type="search" id="placeQ" placeholder="Search for a town or postcode area" autocomplete="off"><div id="placeResults"></div></div>' +
      (saved ? '<div class="saved-list"><div class="sub">Saved places</div>' + saved + "</div>" : "") +
      (state.where && !S.saved.some(function (p) { return distanceKm(p, state.where) < 1; }) ? '<button type="button" class="btn ghost" id="saveHere">Save this place</button>' : "") +
      "<h3>Units</h3>" +
      '<div class="unit-row"><span>Temperature</span>' + seg("temp", [["C", "°C"], ["F", "°F"]]) + "</div>" +
      '<div class="unit-row"><span>Wind</span>' + seg("wind", [["mph", "mph"], ["kmh", "km/h"], ["ms", "m/s"], ["kn", "knots"]]) + "</div>" +
      '<div class="unit-row"><span>Rain</span>' + seg("rain", [["mm", "mm"], ["in", "in"]]) + "</div>" +
      "<h3>Met Office site forecast (optional)</h3>" +
      '<p class="note">Get a free key: sign up at datahub.metoffice.gov.uk, subscribe to the free "Site Specific - Global Spot" plan, then copy the API key here. It stays on this device. The app calls it at most once every 45 minutes.</p>' +
      '<input type="password" id="moKey" placeholder="Paste your API key" autocomplete="off" value="' + esc(S.moKey) + '">' +
      (S.moKey ? '<p class="note">' + (mo.error ? "Last try failed: " + esc(mo.error) : mo.at ? "Last answered at " + hhmm(mo.at / 1000) + "." : "Not tried yet.") + " Calls today: " + (mo.count || 0) + " of 50.</p>" : "") +
      '<button type="button" class="btn" id="saveSettings">Save</button>' +
      "<h3>App updates</h3>" + '<div id="updates"></div>' +
      "<h3>About</h3>" +
      '<p class="note">Sky Jury asks up to ' + M.all.length + " forecast sources for your exact spot, leaves out the ones far from the rest, and averages the others, giving more say to the most accurate models. " +
      "Confidence comes from how closely the sources agree. Your location only goes to the weather services and to BigDataCloud for the place name.</p>";
    openSheet("Settings", html, function () {
      updatePanel();
      var q = $("placeQ"), timer;
      q.addEventListener("input", function () {
        clearTimeout(timer);
        var v = q.value.trim();
        if (v.length < 2) { $("placeResults").innerHTML = ""; return; }
        timer = setTimeout(function () {
          searchPlaces(v).then(function (list) {
            $("placeResults").innerHTML = list.length ? list.map(function (p, i) {
              return '<button type="button" class="result" data-res="' + i + '"><b>' + esc(p.name) + "</b> <span class=\"sub\">" + esc(p.area) + "</span></button>";
            }).join("") : '<div class="sub">No places found.</div>';
            Array.prototype.forEach.call($("placeResults").querySelectorAll("[data-res]"), function (b) {
              b.addEventListener("click", function () { var p = list[+b.dataset.res]; choosePlace({ name: p.name, lat: p.lat, lon: p.lon }); });
            });
          }).catch(function () { $("placeResults").innerHTML = '<div class="sub">Search failed. Check the connection.</div>'; });
        }, 350);
      });
      $("gpsToggle").addEventListener("change", function (e) { S.useGps = e.target.checked; saveSettings(); closeSheet(); refresh(true); });
      Array.prototype.forEach.call(document.querySelectorAll("[data-pick]"), function (b) { b.addEventListener("click", function () { choosePlace(S.saved[+b.dataset.pick]); }); });
      Array.prototype.forEach.call(document.querySelectorAll("[data-unsave]"), function (b) { b.addEventListener("click", function () { S.saved.splice(+b.dataset.unsave, 1); saveSettings(); showSettings(); }); });
      var sh = $("saveHere");
      if (sh) sh.addEventListener("click", function () { var w = state.where; S.saved.push({ name: w.name || (r3(w.lat) + ", " + r3(w.lon)), lat: w.lat, lon: w.lon }); saveSettings(); showSettings(); });
      $("saveSettings").addEventListener("click", function () {
        ["temp", "wind", "rain"].forEach(function (k) { var c = document.querySelector('input[name="' + k + '"]:checked'); if (c) S[k] = c.value; });
        var key = $("moKey").value.trim(), changed = key !== S.moKey;
        S.moKey = key; saveSettings(); closeSheet();
        if (changed) { save("sj.mo", {}); refresh(true); } else render();
      });
    });
  }

  // ---------- updates ----------
  function updatePanel() {
    var at = $("updates"); if (!at) return;
    var u = U.state, v = U.info();
    var html = '<p class="note">' + (v.name ? "This is version " + esc(v.name) + "." : "Updates arrive in the Android app.") + "</p>";
    if (u.progress) html += '<p><b>Updating…</b></p><progress max="' + u.progress.total + '" value="' + u.progress.done + '"></progress>';
    else if (u.newer) html += "<p><b>Version " + esc(u.newer.name) + " is ready.</b></p><p class=\"note\">" + esc(u.newer.notes || "") + '</p><button type="button" class="btn" data-upd="install">Update</button>';
    else html += '<button type="button" class="btn ghost" data-upd="check"' + (u.checking ? " disabled" : "") + ">" + (u.checking ? "Checking…" : "Check for updates") + "</button>";
    if (u.message) html += '<p class="note">' + esc(u.message) + "</p>";
    if (v.canRevert && !u.progress) html += ' <button type="button" class="btn ghost" data-upd="revert">Go back to the version before</button>';
    at.innerHTML = html;
  }
  function updateBanner() {
    var u = U.state, at = $("updateBanner");
    $("settingsBtn").classList.toggle("dot", !!u.newer);
    if (!at) return;
    at.innerHTML = u.newer || u.progress ? '<section class="card update"><b>' + (u.progress ? "Updating…" : "Version " + esc(u.newer.name) + " is ready") + "</b>" +
      (u.progress ? '<progress max="' + u.progress.total + '" value="' + u.progress.done + '"></progress>'
        : '<p class="note">' + esc(u.newer.notes || "") + "</p>" + (u.message ? '<p class="note">' + esc(u.message) + "</p>" : "") + '<button type="button" class="btn" data-upd="install">Update</button>') + "</section>" : "";
  }
  U.listen(function () { updatePanel(); updateBanner(); });
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-upd]"); if (!b) return;
    var a = b.dataset.upd;
    if (a === "check") U.check(true); else if (a === "install") U.install(); else if (a === "revert") U.revert();
  });

  function choosePlace(p) {
    S.place = { name: p.name, lat: p.lat, lon: p.lon };
    S.useGps = false; saveSettings(); closeSheet();
    state.where = { lat: p.lat, lon: p.lon, name: p.name, gps: false };
    drawPlace();
    refresh(true);
  }

  // ---------- events ----------
  $("refreshBtn").innerHTML = I.UI.refresh;
  $("settingsBtn").innerHTML = I.UI.settings;
  $("sheetClose").innerHTML = I.UI.close;
  $("refreshBtn").addEventListener("click", function () { refresh(true); });
  $("settingsBtn").addEventListener("click", showSettings);
  $("placeBtn").addEventListener("click", showSettings);
  $("sheet").addEventListener("click", function (e) { if (e.target.closest("[data-close]")) closeSheet(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !$("sheet").hidden) closeSheet(); });
  $("hourly").addEventListener("click", function (e) { var b = e.target.closest("[data-hour]"); if (b) showHour(+b.dataset.hour); });
  $("daily").addEventListener("click", function (e) { var b = e.target.closest("[data-day]"); if (b) showDay(+b.dataset.day); });
  $("sources").addEventListener("click", function (e) { var b = e.target.closest("[data-src]"); if (b) showSource(b.dataset.src); });
  var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(drawCharts, 150); });
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible" && Date.now() - state.fetchedAt > 20 * 60000) refresh(false);
  });
  window.SJApp = { back: function () { if (!$("sheet").hidden) { closeSheet(); return true; } return false; } };

  // first paint from the last forecast, then update
  var first = load("sj.cache", null);
  if (first && first.raw) {
    try { state.raw = first.raw; state.fetchedAt = first.at; state.where = first.where; state.result = build(first.raw); render(); } catch (e) { state.result = null; }
  }
  refresh(false);
  if (Native && Native.started) { Native.started(); setTimeout(U.quietly, 1500); }

  if (!Native && "serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(function () { /* works without it */ });
})();
