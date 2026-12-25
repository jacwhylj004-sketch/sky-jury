/* Sky Jury: finds you, asks every forecast source, and shows the combined forecast over a moving sky. */
(function () {
  "use strict";
  var E = window.SJEngine, M = window.SJModels, I = window.SJIcons, C = window.SJChart, U = window.SJUpdate, SKY = window.SJSky, Off = window.SJOffline;
  var Native = window.AndroidApp || null; // present inside the Android app
  var $ = function (id) { return document.getElementById(id); };

  // ---------- settings ----------
  // saved: other places [{name, area, lat, lon}]; useGps: the first page is where you are; page: the page showing.
  var DEFAULTS = { temp: "C", wind: "mph", rain: "mm", press: "mb", dist: "mi", useGps: true, tempFrom: "server", place: null, saved: [], page: 0, skin: 2, moKey: "", bpfKey: "", shareToken: "" };
  var S = load("sj.settings", DEFAULTS);
  Object.keys(DEFAULTS).forEach(function (k) { if (S[k] === undefined) S[k] = DEFAULTS[k]; });
  if (S.place && !S.useGps && !S.saved.some(function (p) { return near(p, S.place, 1); })) S.saved.unshift(S.place); // from 1.1
  S.place = null;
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
  function fPr(h) { return h == null ? "–" : S.press === "inHg" ? (h * 0.02953).toFixed(2) : String(Math.round(h)); }
  function fD(m) { if (m == null) return "–"; var v = S.dist === "km" ? m / 1000 : m / 1609.344; return (v >= 10 ? Math.round(v) : v >= 1 ? v.toFixed(1) : v.toFixed(2).replace(/0$/, "")) + (S.dist === "km" ? " km" : v === 1 ? " mile" : " miles"); }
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
  function wkday(t) { return fmt({ weekday: "short" }).format(new Date(t * 1000)); }
  function dayShort(t) { return fmt({ weekday: "short", day: "numeric" }).format(new Date(t * 1000)); }
  function dateOf(dateStr) { var p = dateStr.split("-"); return Date.UTC(+p[0], +p[1] - 1, +p[2], 12) / 1000; }
  function dayName(dateStr, i) {
    if (i === 0) return "Today";
    if (i === 1) return "Tomorrow";
    return new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", timeZone: "UTC" }).format(new Date(dateOf(dateStr) * 1000));
  }
  function dayLong(dateStr) { return new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(dateOf(dateStr) * 1000)); }
  /** A time in the next day or so, with "tomorrow" when it isn't today in that place. */
  function when(t) { return hhmm(t) + (localDate(t) !== localDate(Date.now() / 1000) ? " tomorrow" : ""); }
  /** Words for a failed request that a person can act on. */
  function friendly(e) {
    var m = String((e && e.message) || e || "");
    if (/failed to fetch|networkerror|load failed|network request failed|err_internet|timed? ?out|abort/i.test(m) || (typeof navigator !== "undefined" && navigator.onLine === false)) return "Couldn't reach the forecast services. Check your internet connection";
    return m.replace(/\.$/, "");
  }
  function localDate(t) { return fmt({ year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(t * 1000)).split("/").reverse().join("-"); }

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
    },
    insets: function (top, bottom) { // the phone's status bar and navigation bar, which the sky now runs behind
      document.documentElement.style.setProperty("--sat", top + "px");
      document.documentElement.style.setProperty("--sab", bottom + "px");
    }
  };
  // the phone's own font style (Samsung: Settings > Display > Font size and style), when the app can find it
  if (Native && Native.deviceFont) {
    try {
      if (String(Native.deviceFont() || "")) {
        var fst = document.createElement("style");
        fst.textContent = '@font-face { font-family: "SJ Device"; src: url("/device-font"); font-display: swap; }';
        document.head.appendChild(fst);
        document.documentElement.classList.add("devfont");
      }
    } catch (e) { /* an older app */ }
  }
  if (Native && Native.insets) { try { var ins = String(Native.insets()).split(","); window.SJNative.insets(+ins[0] || 0, +ins[1] || 0); } catch (e) { /* older app */ } }

  /** Fetch through Android itself (lets the app identify itself and avoids browser limits). */
  var heard = 0; // 1.20: when one of these services last answered; without that, what they give is only a stored copy
  function nativeGet(url, headers) {
    return new Promise(function (resolve) {
      var id = "f" + (++seq);
      pending[id] = function (r) { if (r.status === 200 || r.status === 304) heard = Date.now(); resolve(r); };
      Native.fetch(id, url, JSON.stringify(headers || {}));
      setTimeout(function () { if (pending[id]) { delete pending[id]; resolve({ status: 0, body: "", headers: {} }); } }, 30000);
    });
  }
  function getJSON(url, headers, ms) {
    var ctl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = ctl ? setTimeout(function () { ctl.abort(); }, ms || 30000) : null;
    return fetch(url, { headers: headers || {}, signal: ctl ? ctl.signal : undefined }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json(); // on a weak signal this part is the slow one, so the time limit covers it too
    }).then(function (j) { clearTimeout(timer); return j; }, function (e) { clearTimeout(timer); throw e; });
  }
  function r4(x) { return Math.round(x * 1e4) / 1e4; }
  function r3(x) { return Math.round(x * 1e3) / 1e3; }
  function ll(lat, lon) { return "latitude=" + r3(lat) + "&longitude=" + r3(lon); }

  // 1.18: regional models are only asked where they have a forecast (models.js box)
  function here(list, lat, lon) { return list.filter(function (m) { return M.covers(m, lat, lon); }); }
  function openMeteo(lat, lon, few) { // few (1.20): the seven worldwide models of offline.js, for a copy to keep
    function ask(list) {
      return getJSON("https://api.open-meteo.com/v1/forecast?" + ll(lat, lon) +
        "&hourly=" + M.VARS.join(",") + "&models=" + list.map(function (m) { return m.id; }).join(",") + "&forecast_days=16&timezone=auto&timeformat=unixtime&wind_speed_unit=kmh", null, 60000);
    }
    // Open-Meteo refuses the whole request if it no longer knows one of the names, so then ask the worldwide models alone
    return ask(few ? M.MODELS.filter(function (m) { return Off.QUICK.indexOf(m.id) >= 0; }) : here(M.MODELS, lat, lon)).catch(function (e) { if (e.message !== "HTTP 400") throw e; return ask(M.MODELS.filter(function (m) { return !m.regional; })); });
  }
  // 1.9: ensemble means (Google WeatherNext, ECMWF, the Met Office, DWD and more). 1.18: in four requests, side by side; if
  // one of them fails the others still count.
  function ensemble(lat, lon) {
    var groups = {};
    here(M.ENSEMBLE, lat, lon).forEach(function (m) { (groups[m.group] = groups[m.group] || []).push(m.id); });
    return Promise.all(Object.keys(groups).map(function (g) {
      return getJSON("https://ensemble-api.open-meteo.com/v1/ensemble?" + ll(lat, lon) +
        "&hourly=" + M.ENS_VARS.join(",") + "&models=" + groups[g].join(",") + "&forecast_days=16&timezone=auto&timeformat=unixtime&wind_speed_unit=kmh", null, 45000)
        .then(function (j) { if (groups[g].length === 1) j.only = groups[g][0]; return j; }).catch(function () { return null; });
    })).then(function (a) { a = a.filter(Boolean); return a.length ? a : null; });
  }
  /**
   * 1.19 (Jac): models whose area ends just short of the place are asked for the nearest point they cover, up to 50 km away. The
   * place's own height goes with it, so the temperature is still right for the place.
   */
  function nearby(lat, lon, elev) {
    return Promise.all(M.MODELS.concat(M.ENSEMBLE).map(function (m) {
      var p = M.nearest(m, lat, lon); if (!p) return null;
      return getJSON((m.ens ? "https://ensemble-api.open-meteo.com/v1/ensemble?" : "https://api.open-meteo.com/v1/forecast?") + ll(p.lat, p.lon) + (elev != null && !isNaN(elev) ? "&elevation=" + Math.round(elev) : "") +
        "&hourly=" + (m.ens ? M.ENS_VARS : M.VARS).join(",") + "&models=" + m.id + "&forecast_days=16&timezone=auto&timeformat=unixtime&wind_speed_unit=kmh")
        .then(function (j) { return { id: m.id, km: p.km, json: j }; }).catch(function () { return null; });
    })).then(function (a) { a = a.filter(Boolean); return a.length ? a : null; });
  }
  // Sunrise, sunset, UV, and yesterday's figures (Open-Meteo's own best blend; one small request). Yesterday's humidity
  // and pressure (1.8) give the Right now tiles "Similar to yesterday" and the pressure trend just after midnight.
  function astro(lat, lon) {
    return getJSON("https://api.open-meteo.com/v1/forecast?" + ll(lat, lon) +
      "&daily=sunrise,sunset,daylight_duration,uv_index_max,uv_index_clear_sky_max,temperature_2m_max,temperature_2m_min,weather_code,precipitation_probability_max" +
      "&hourly=uv_index,uv_index_clear_sky,relative_humidity_2m,pressure_msl&past_days=1&forecast_days=16&timezone=auto&timeformat=unixtime");
  }
  // UV from the EU's Copernicus atmosphere service (CAMS), a second, independent UV forecast.
  function cams(lat, lon) {
    return getJSON("https://air-quality-api.open-meteo.com/v1/air-quality?" + ll(lat, lon) + "&hourly=uv_index,uv_index_clear_sky&forecast_days=5&timezone=auto&timeformat=unixtime");
  }
  // The next two hours in 15-minute steps from the high-detail models (see models.js NOWCAST).
  function minutely(lat, lon) {
    function ask(ids) {
      return getJSON("https://api.open-meteo.com/v1/forecast?" + ll(lat, lon) + "&minutely_15=precipitation,snowfall&models=" + ids.concat("best_match").join(",") +
        "&forecast_minutely_15=10&past_minutely_15=1&timezone=auto&timeformat=unixtime");
    }
    var ids = here(M.NOWCAST, lat, lon).map(function (m) { return m.id; });
    return ask(ids).catch(function (e) { if (e.message !== "HTTP 400") throw e; return ask([]); });
  }

  // MET Norway: needs an identifying User-Agent and asks apps to respect Expires and If-Modified-Since.
  var METNO_UA = "SkyJury/1.2 (personal weather app; Android)";
  function metno(lat, lon) {
    if (!Native || !Native.fetch) return Promise.resolve(null);
    var key = r4(lat) + "," + r4(lon), all = load("sj.metno2", {}), c = all[key] || {};
    if (c.expires && Date.now() < c.expires && c.data) return Promise.resolve(c.data);
    var h = { "User-Agent": METNO_UA, Accept: "application/json" };
    if (c.lastModified && c.data) h["If-Modified-Since"] = c.lastModified;
    return nativeGet("https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=" + r4(lat) + "&lon=" + r4(lon), h).then(function (r) {
      var exp = Date.parse(r.headers.expires || r.headers.Expires || "") || Date.now() + 30 * 60000;
      if (r.status === 304 && c.data) { c.expires = exp; keepMetno(all, key, c); return c.data; }
      if (r.status !== 200) return c.data || null;
      var data = JSON.parse(r.body);
      keepMetno(all, key, { expires: exp, lastModified: r.headers["last-modified"] || r.headers["Last-Modified"] || null, data: data, at: Date.now() });
      return data;
    }).catch(function () { return null; });
  }
  function keepMetno(all, key, c) {
    c.at = Date.now(); all[key] = c;
    var keys = Object.keys(all).sort(function (a, b) { return (all[b].at || 0) - (all[a].at || 0); });
    keys.slice(4).forEach(function (k) { delete all[k]; }); // the four places used most recently
    save("sj.metno2", all);
  }

  /*
   * The two Met Office services. Each free key has a small daily allowance, so an answer is kept (45 minutes for the site
   * forecast, 2 hours for the blended one), each device stops well below the allowance, and with sharing on
   * the phone and tablet use one call between them (share.js).
   */
  function moGet(url, key) {
    var h = { apikey: key, Accept: "application/json" };
    if (!(Native && Native.fetch)) return getJSON(url, h);
    return nativeGet(url, h).then(function (r) {
      if (r.status === 200) return JSON.parse(r.body);
      var why = ""; try { var j = JSON.parse(r.body); why = j.message || j.detail || j.description || j.moreInformation || ""; } catch (e) { /* not JSON */ }
      var e = new Error(r.status === 0 ? "Couldn't reach the Met Office" : r.status === 401 || r.status === 403 ? "The Met Office did not accept this key" : r.status === 429 ? "Today's calls are used up"
        : "Met Office answered " + r.status + (why ? ": " + String(why).slice(0, 140) : ""));
      e.status = r.status; throw e;
    });
  }
  var BPF = "https://data.hub.api.metoffice.gov.uk/mo-blended-prob-forecast-feature-svc/2.0.0/collections/uk-spot-percentiles/instances/blended/position";
  var BPF_ASK = ["airTemperature1p5m", "feelsLikeTemperature1p5m", "relativeHumidity1p5m", "airPressureAtSeaLevel", "windSpeed10m", "windSpeedOfGust10mMaximumPt01h", "windSpeedOfGust10mMaximumPt03h",
    "windFromDirection10mMean", "visibilityInAir1p5m", "cloudAreaFraction", "lweThicknessOfPrecipitationAmountSumPt01h", "lweThicknessOfPrecipitationAmountSumPt03h", "weatherCodePt01h", "weatherCodePt03h"];
  var KEYED = {
    spot: { store: "sj.mo3", minutes: 45, cap: 50, key: function () { return S.moKey; }, call: function (lat, lon) {
      return moGet("https://data.hub.api.metoffice.gov.uk/sitespecific/v0/point/hourly?" + ll(lat, lon) + "&includeLocationName=true&excludeParameterMetadata=true", S.moKey);
    } },
    blend: { store: "sj.bpf1", minutes: 120, cap: 26, key: function () { return S.bpfKey; }, call: function (lat, lon, c) {
      var self = KEYED.blend, url = BPF + "?coords=" + encodeURIComponent("POINT(" + lon.toFixed(2) + " " + lat.toFixed(2) + ")");
      self.plainNext = null;
      // plain: everything, unfiltered. Used after the Met Office has refused the list of names (they renamed them all once, in 2026).
      if (!c.plain) url += "&parameter-name=" + BPF_ASK.join(",") + "&percentiles=" + [5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95].join(",");
      return moGet(url, S.bpfKey).then(function (j) {
        var o = E.bpfCompact(j);
        if (!o.s.temp) throw new Error("The Met Office's answer had no temperatures in it");
        if (o.site && SJShare.km(o.site, { lat: lat, lon: lon }) > 25) o = { far: true, s: {} }; // nearest site too far away to use
        return o;
      }, function (e) { if (e.status === 400) self.plainNext = !c.plain; throw e; });
    } }
  };
  var Share = window.SJShare.create({ load: load, save: save, token: function () { return canShare() ? S.shareToken : ""; } }, KEYED);
  function has(what) { try { return !!(Native && Native.features && Native.features().indexOf(what) >= 0); } catch (e) { return false; } }
  function canShare() { return !Native || has("github"); } // the pages can reach GitHub only from the 1.18 app
  function metOffice(lat, lon) { return Share.get("spot", lat, lon); }
  function blended(lat, lon) { return M.covers(M.byId.metoffice_blended, lat, lon) ? Share.get("blend", lat, lon) : Promise.resolve(null); }
  try { localStorage.removeItem("sj.mo2"); } catch (e) { /* the 1.17 copy */ }

  /*
   * 1.21 (Jac): the figures on the main displays (temperature, and wind, humidity, pressure and chance of rain where it does better) come from the home-made AI, which runs on Jac's own server (sky-jury-forecaster\server)
   * and leaves them in the shared private file. With no answer under 6 hours old for a place within 3 km, the average shows, as before.
   */
  var AI_AGE = 6 * 3600000, AI_KM = 3, AI_TEST = 180000, AI_LOOK = 8000, aiJob = null, aiAsk = null;
  function aiOn() { return !!(canShare() && S.shareToken && S.tempFrom !== "app"); }
  function aiPick(c, w) { // the answer for this place, or null
    var l = ((c && c.places) || []).filter(function (p) { return SJShare.km(p, w) <= AI_KM && Date.now() - p.at * 1000 < AI_AGE; });
    return l.sort(function (a, b) { return SJShare.km(a, w) - SJShare.km(b, w); })[0] || null;
  }
  function aiSaved() { return S.saved.map(function (p) { return { name: p.name || null, lat: r3(p.lat), lon: r3(p.lon) }; }); }
  function aiPlaces(w) { // the saved places, and where the device is
    var g = w && w.gps && w.lat != null ? { name: null, lat: r3(w.lat), lon: r3(w.lon) } : load("sj.aiAsk", {}).gps;
    return (g ? [g] : []).concat(aiSaved());
  }
  /** Tells the server which places this device shows: when they change, and otherwise once every 12 hours. */
  function aiTell(w) {
    var l = aiSaved(), last = load("sj.aiAsk", {});
    var g = w && w.gps ? { name: null, lat: r3(w.lat), lon: r3(w.lon) } : last.gps || null;
    if (g && last.gps && SJShare.km(g, last.gps) < 2) g = last.gps; // still about the same spot
    if (w && !w.gps && !l.some(function (p) { return SJShare.km(p, w) < 1; })) return Promise.resolve();
    var sig = JSON.stringify([l, g]);
    if (sig === last.sig && Date.now() - last.at < 12 * 3600000) return Promise.resolve();
    if (!aiAsk) { aiAsk = Share.ask(g ? [g].concat(l) : l).then(function () { save("sj.aiAsk", { at: Date.now(), sig: sig, gps: g }); }).catch(function () { /* next time */ }).then(function () { aiAsk = null; }); }
    return aiAsk;
  }
  function aiGet(where, force) {
    if (!aiOn() || !where || where.lat == null) return Promise.resolve(null);
    aiTell(where);
    var c = load("sj.ai", null);
    if (!force && c && Date.now() - c.at < 10 * 60000 && aiPick(c.data, where)) return Promise.resolve(aiPick(c.data, where));
    if (!aiJob) {
      aiJob = Share.answer().then(function (d) { save("sj.ai", { at: Date.now(), data: d, error: null }); return d; }, function (e) { var o = load("sj.ai", {}); o.error = e.message; o.at = o.at || 0; save("sj.ai", o); return o.data || null; });
      aiJob.then(function () { aiJob = null; });
    }
    return aiJob.then(function (d) { return aiPick(d, where); });
  }
  /** A new place: the server needs a minute or two, so look again while the app is open, and change the display when the answer is there. */
  function aiWait(c, times) {
    if (!aiOn() || c.raw.ai || !times || BG) return;
    setTimeout(function () {
      if (mem[c.key] !== c || document.hidden) return;
      aiGet(c.where, true).then(function (a) {
        if (!a) { aiWait(c, times - 1); return; }
        aiUse(c, a);
      });
    }, 50000);
  }
  /** Puts an answer into a forecast that is already here, and into the displays if it is the one showing. */
  function aiUse(c, a) {
    c.raw.ai = a; keepLast(c); keep(c);
    if (state.c && state.key === c.key && state.fetchedAt === c.at) { state.raw.ai = a; state.result = build(state.c); render(); }
    if ($("aiState")) $("aiState").innerHTML = aiState();
    aiSubNow();
    if ($("aiAll")) $("aiAll").innerHTML = aiAll();
    if (isFirst(pages().find(function (p) { return p.key === c.key; }))) publishWidget(build(c), c.where);
  }
  function aiParts(a) { // what the server decides here, in words
    var x = (a && a.wx) || {}, l = ["temperature"];
    [["wind", "wind"], ["gust", "gusts"], ["dew", "humidity"], ["press", "pressure"], ["rain", "chance of rain"], ["mm", "rain amount"], ["snow", "snow"], ["cl", "cloud"], ["uvx", "UV"], ["vis", "visibility"], ["dir", "wind direction"]].forEach(function (p) { if (x[p[0]] && x[p[0]].some(function (v) { return v != null; })) l.push(p[1]); });
    return l.length > 1 ? l.slice(0, -1).join(", ") + " and " + l[l.length - 1] : l[0];
  }
  /** 1.22 (Jac): is everything from the AI? By figure and range, as the server says: "ai" its own decision, "calc" worked out from its figures, "avg" the average. */
  var AI_FIGS = [["temp", "Temperature"], ["feels", "Feels like"], ["code", "Weather picture"], ["cloud", "Cloud"], ["rain", "Rain amount"], ["chance", "Chance of rain"], ["snowp", "Rain or snow"], ["wind", "Wind"], ["gust", "Gusts"], ["dir", "Wind direction"], ["hum", "Humidity"], ["dew", "Dew point"], ["press", "Pressure"], ["vis", "Visibility"], ["uv", "UV"]];
  function aiAll() {
    var a = state.result && state.result.ai, by = a && a.by;
    if (S.tempFrom === "app") return '<p class="note"><b>Is everything from the AI?</b> No. App models is chosen, so nothing is.</p>';
    if (!a) return '<p class="note"><b>Is everything from the AI?</b> No. The app\'s own average is showing.</p>';
    if (!by) return '<p class="note"><b>Is everything from the AI?</b> Your server is too old to say.</p>';
    var figs = AI_FIGS.filter(function (f) { return by[f[0]]; }), isAI = function (v) { return v === "ai" || v === "calc"; };
    function missing(k) { return figs.filter(function (f) { return !isAI(by[f[0]][k]); }).map(function (f) { return f[1].toLowerCase(); }); }
    var soon = [0, 1, 2].reduce(function (o, k) { missing(k).forEach(function (n) { if (o.indexOf(n) < 0) o.push(n); }); return o; }, []), later = missing(3), say;
    if (!soon.length && !later.length) say = "Yes, every figure is.";
    else if (!soon.length) say = "Yes for the next 2½ days. After that, " + (later.length < figs.length ? "some of it is still the average of every source." : "it is the average of every source.");
    else if (soon.length === figs.length) say = "Not yet. It is still learning here, so the average of every source shows for now.";
    else say = "Not all of it yet. Still an average in the next 2½ days: " + (soon.length > 1 ? soon.slice(0, -1).join(", ") + " and " + soon[soon.length - 1] : soon[0]) + ".";
    return '<p class="note"><b>Is everything from the AI?</b> ' + say + '</p><details class="fold"><summary>See each figure</summary><div class="fold-body"><table class="mtable"><thead><tr><th>Figure</th><th>12 h</th><th>36 h</th><th>60 h</th><th>Later</th></tr></thead><tbody>' +
      figs.map(function (f) { return "<tr><td>" + f[1] + "</td>" + [0, 1, 2, 3].map(function (k) { return isAI(by[f[0]][k]) ? "<td>AI</td>" : '<td class="ai-avg">Average</td>'; }).join("") + "</tr>"; }).join("") +
      '</tbody></table><p class="note">Hours are from now. The AI decides every figure, also where it is not better than the average yet. The next 2 hours card starts from 15-minute forecasts and follows the AI\'s rain. The confidence shows how well the sources agree.</p></div></details>';
  }
  function aiState() { // one line: what the figures on the screen come from
    var c = load("sj.ai", {}), a = state.result && state.result.ai;
    if (S.tempFrom === "app") return "Everything is the average of the app's own forecast sources.";
    if (a) return "From your server here: " + aiParts(a) + ". Worked out " + aiMins(a.at * 1000) + ".";
    return (c.error ? "Can't read your server's forecast: " + esc(friendly(c.error)) + ". " : c.data ? "Your server has no recent forecast for this place. " : "Nothing from your server yet. ") + "The app's own average is showing.";
  }
  function aiSub() { // the same in two or three words, for its row in Settings
    if (S.tempFrom === "app") return "not in use";
    if (!canShare() || !S.shareToken) return "not set up";
    return state.result && state.result.ai ? "working" : load("sj.ai", {}).error ? "can't be reached" : "no forecast yet";
  }
  function aiSubNow() { if ($("aiSub")) $("aiSub").textContent = aiSub(); }
  function aiMins(ms) { var m = Math.max(0, Math.round((Date.now() - ms) / 60000)); return m < 1 ? "less than a minute ago" : m < 60 ? m + (m === 1 ? " minute ago" : " minutes ago") : "at " + clockDay(ms); }
  function aiPanel() {
    if (!canShare()) return '<p class="note">Install the newest Sky Jury app to use your server.</p>';
    if (!S.shareToken) return '<p class="note">To use your server, paste the GitHub token it has. It is the same one that shares forecasts between devices. <a href="https://github.com/settings/tokens/new?scopes=gist&amp;description=Sky%20Jury" target="_blank" rel="noopener">Make one</a> if you have none.</p><input type="password" id="aiToken" placeholder="Paste your GitHub token" aria-label="GitHub token" autocomplete="off"><button type="button" class="btn" id="aiOn">Connect</button><p class="note" id="aiMsg" aria-live="polite"></p>';
    var a = state.result && state.result.ai;
    var g = ((a && a.score) || []).filter(function (x) { return x.n >= 100; }), f = function (d) { return (S.temp === "F" ? d * 1.8 : d).toFixed(1) + "°"; };
    return '<p class="note" id="aiState">' + aiState() + '</p><div id="aiAll">' + aiAll() + '</div><button type="button" class="btn ghost" id="aiTest">Test server</button><div id="aiTestMsg" aria-live="polite"></div>' +
      '<details class="fold" id="aiSec"><summary>How your server decides</summary><div class="fold-body"><p class="note">Its AI starts from the weather models, then corrects them using airport measurements and how wrong each has been lately. It decides every figure, also the ones where it is not better than the average yet, and learns several times a day. After 2½ days it moves the average the way it usually does here.</p>' +
      (a && a.st && a.st.length ? '<p class="note">Measurements used here: ' + a.st.map(function (x) { return esc(x.name); }).join(", ") + ".</p>" : "") +
      (a && a.normal ? '<p class="note">From ' + a.normal.years + " past years at " + esc(a.normal.station) + ", normal for the date is " + fT(a.normal.hi) + " by day and " + fT(a.normal.lo) + " at night. The warmest on this date was " + fT(a.normal.recHi[0]) + " (" + a.normal.recHi[1] + ") and the coldest " + fT(a.normal.recLo[0]) + " (" + a.normal.recLo[1] + ").</p>" : "") +
      (g.length ? '<table class="mtable"><thead><tr><th>Average miss, last 30 days</th><th>Server</th><th>App</th></tr></thead><tbody>' + g.map(function (x) {
        return "<tr><td>" + x.hours[0] + " to " + x.hours[1] + " hours ahead</td><td>" + f(x.ai) + "</td><td>" + f(x.average) + "</td></tr>";
      }).join("") + '</tbody></table><p class="note">Measured at ' + esc(a.st[0].name) + ".</p>" : "") + "</div></details>";
  }
  /** The other choice in Settings: every display changes at once; the server's forecast is fetched if it isn't here yet. */
  function aiSwitch(v) {
    S.tempFrom = v; saveSettings();
    if (state.c) { state.result = build(state.c); render(); if (isFirst(page())) publishWidget(state.result, state.where); }
    return aiFill(state.c);
  }
  /** Gets the server's temperatures for a forecast that came without them. */
  function aiFill(c) {
    if (!aiOn() || !c || !c.raw || c.raw.ai || !c.where) return Promise.resolve();
    return aiGet(c.where).then(function (a) {
      if (!a) aiWait(c, 4);
      else if (state.c === c && aiOn()) aiUse(c, a);
    });
  }
  /** Test server: leaves a note that only a running server can answer, and waits for the answer. The server looks once a minute. */
  function aiTest() {
    var box = $("aiTestMsg"), b = $("aiTest"), began = Date.now(), lines = [], w = state.where;
    function show(kind, text) { lines.push('<p class="note ai-' + kind + '">' + text + "</p>"); box.innerHTML = lines.join(""); }
    function swap(kind, text) { lines.pop(); show(kind, text); }
    function done() { b.disabled = false; b.textContent = "Test again"; if ($("aiState")) $("aiState").innerHTML = aiState(); aiSubNow(); }
    b.disabled = true; b.textContent = "Testing…"; box.innerHTML = "";
    show("wait", "Connecting to GitHub, where your server leaves its forecast…");
    return Share.answer().then(function (d) {
      swap("ok", "GitHub is working.");
      if (!d) show("bad", "Your server has never sent a forecast.");
      else {
        show(Date.now() - d.at * 1000 < 75 * 60000 ? "ok" : "bad", "The last forecast from your server came " + aiMins(d.at * 1000) + ".");
      }
      show("wait", "Asking your server to answer now. This can take up to 3 minutes…");
      return Share.ask(aiPlaces(w), began).then(function look() {
        if (!box.isConnected) return null;
        if (Date.now() - began > AI_TEST) { swap("bad", "Your server didn't answer. Check that it is on and connected to the internet. The app uses its last forecast for up to 6 hours, then the app's own average."); return null; }
        return new Promise(function (r) { setTimeout(r, AI_LOOK); }).then(Share.answer).then(function (n) {
          if (!n || (n.pong || []).indexOf(began) < 0) return look();
          save("sj.ai", { at: Date.now(), data: n, error: null });
          var a = w && w.lat != null ? aiPick(n, w) : null, c = state.c;
          if (a && c && aiOn() && near(c.where, w, AI_KM)) aiUse(c, a);
          else if (!a && c) aiWait(c, 4);
          if (!box.isConnected) return null;
          swap("ok", "Your server answered in " + Math.round((Date.now() - began) / 1000) + " seconds. It's working.");
          if (w) show(a ? "ok" : "wait", a ? "It has a forecast for this place." : "It is still working out this place. That takes a minute or two.");
          return null;
        });
      });
    }).catch(function (e) { if (box.isConnected) swap("bad", esc(friendly(e)) + "."); }).then(function () { if (box.isConnected) done(); });
  }

  // DWD MOSMIX: the nearest weather station within 30 km and 120 m of height, or else (1.19) within 50 km and 250 m, kept for 3 hours (DWD makes a new one every 6).
  function mosmix(lat, lon, elev) {
    if (!has("kmz")) return Promise.resolve(null);
    var c = load("sj.mos1", {}), close = window.SJStations.near(lat, lon, elev, 30, 120), list = (close.length ? close : window.SJStations.near(lat, lon, elev, M.NEAR, 250)).filter(function (s) { return !(c[s.id] && c[s.id].gone && Date.now() - c[s.id].at < 7 * 864e5); });
    function keep(id, o) {
      c[id] = o;
      Object.keys(c).sort(function (a, b) { return c[b].at - c[a].at; }).slice(4).forEach(function (k) { if (!c[k].gone) delete c[k]; });
      save("sj.mos1", c);
    }
    function ask(i) {
      var s = list[i]; if (!s || i > 2) return null;
      var k = c[s.id];
      if (k && k.xml && Date.now() - k.at < 3 * 3600000) return { station: s, xml: k.xml };
      return nativeGet("https://opendata.dwd.de/weather/local_forecasts/mos/MOSMIX_L/single_stations/" + s.id + "/kml/MOSMIX_L_LATEST_" + s.id + ".kmz", { "User-Agent": METNO_UA }).then(function (r) {
        var xml = r.status === 200 ? E.mosmixTrim(r.body) : null;
        if (xml) { keep(s.id, { at: Date.now(), xml: xml }); return { station: s, xml: xml }; }
        if (r.status === 404) { keep(s.id, { at: Date.now(), gone: true }); return ask(i + 1); }
        return k && k.xml && Date.now() - k.at < 12 * 3600000 ? { station: s, xml: k.xml } : null;
      });
    }
    return Promise.resolve(ask(0)).catch(function () { return null; });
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

  function namedPlaces(q) {
    return getJSON("https://geocoding-api.open-meteo.com/v1/search?count=8&language=en&format=json&name=" + encodeURIComponent(q)).then(function (d) {
      return (d.results || []).map(function (r) {
        return { name: r.name, area: [r.admin1, r.country].filter(Boolean).join(", "), lat: r.latitude, lon: r.longitude };
      });
    });
  }

  /** Places for what was typed: a UK postcode or the start of one (1.19), or else a name. Resolves to { list, note }. */
  function searchPlaces(q) {
    var code = window.SJPostcode.read(q), spot = Off.readSpot(q);
    if (spot) return Promise.race([placeName(spot.lat, spot.lon), new Promise(function (r) { setTimeout(r, 4000); })]).then(function (n) { // 1.20: somewhere with no name or postcode
      var c = r4(spot.lat) + ", " + r4(spot.lon);
      return { list: [{ name: n ? "Near " + n : c, area: c, lat: spot.lat, lon: spot.lon, spot: true }] };
    });
    function names() { return namedPlaces(q).then(function (list) { return { list: list }; }); }
    if (!code) return names();
    if (Native && !has("postcode")) { // the pages can reach the postcode service only from the 1.19 app
      return names().then(function (r) { return r.list.length ? r : { list: [], note: "Searching by postcode needs the newest Sky Jury app." }; });
    }
    return window.SJPostcode.find(code, getJSON).then(function (r) {
      if (code.full && r.list.length) { // the same kind of place name as for your own location
        var p = r.list[0];
        return placeName(p.lat, p.lon).then(function (n) { if (n) { p.area = p.area + (p.name !== n && p.area.indexOf(p.name) < 0 && p.name !== p.postcode ? ", " + p.name : ""); p.name = n; } return r; });
      }
      return r.list.length || r.note ? r : names(); // not a UK one: Canada's look alike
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

  // ---------- places ----------
  function near(a, b, km) { return a && b && distanceKm(a, b) < km; }
  function distanceKm(a, b) {
    var R = 6371, dLat = (b.lat - a.lat) * Math.PI / 180, dLon = (b.lon - a.lon) * Math.PI / 180;
    var x = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * Math.PI / 180) * Math.cos(b.lat * Math.PI / 180) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(x));
  }
  function keyOf(p) { return p.gps ? "gps" : r3(p.lat) + "," + r3(p.lon); }
  function pages() {
    var a = [];
    if (S.useGps) a.push({ gps: true, key: "gps" });
    S.saved.forEach(function (p) { a.push({ name: p.name, area: p.area, lat: p.lat, lon: p.lon, key: keyOf(p) }); });
    return a;
  }
  function page() { var a = pages(); if (!a.length) return null; if (S.page >= a.length || S.page < 0) S.page = 0; return a[S.page]; }
  // Last forecast for each place this session, and a small peek (temperature, picture) kept between sessions.
  var mem = {};
  function peek(key, R, where) {
    var all = load("sj.peek", {}), ci = currentIndex(R.hours), H = R.hours[ci];
    all[key] = { temp: H.temp, code: H.code, day: isDayAt(H.t, R.astro), hi: R.days[0].max, lo: R.days[0].min, at: Date.now(), name: where && where.name };
    save("sj.peek", all);
  }

  // ---------- state ----------
  var state = { where: null, result: null, raw: null, fetchedAt: 0, busy: false, error: null, key: null };
  var token = 0;

  /** Combines everything that was fetched for a place (fetchAll's answer). */
  function build(c) {
    var raw = c.raw, om = raw.om ? E.fromOpenMeteo(raw.om) : E.gridWithout(raw.ens, tz || Intl.DateTimeFormat().resolvedOptions().timeZone); // 1.20: without the main service, the others stand alone
    var members = om.members.slice();
    if (raw.ens) members = members.concat(E.fromEnsemble(raw.ens, om.grid));
    if (raw.near) E.fromNearby(raw.near, om.grid).forEach(function (x) { // in place of the empty answer for the exact spot
      var i = members.findIndex(function (m) { return m.meta.id === x.meta.id; });
      if (x.ok && i >= 0 && !members[i].ok) members[i] = x;
    });
    if (raw.metno) members.push(E.fromMetNo(raw.metno, om.grid, !raw.om));
    var placeMo = null;
    if (raw.mo) { var mo = E.fromMetOffice(raw.mo, om.grid); members.push(mo); placeMo = mo.place; }
    if (raw.bpf && !raw.bpf.far) members.push(E.fromBlended(raw.bpf, om.grid));
    if (raw.mos) members.push(E.fromMosmix(raw.mos.xml, om.grid, raw.mos.station));
    tz = om.grid.tz;
    var ai = S.tempFrom !== "app" ? raw.ai : null; // 1.21: the AI's figures instead of the average, where its server has sent them
    var res = E.consensus(om.grid, members, { at: c.at / 1000, km: c.km, wx: ai && ai.wx });
    E.useAI(res, ai);
    res.moPlace = placeMo; res.station = raw.mos ? raw.mos.station : null;
    res.astro = raw.astro && raw.astro.daily ? raw.astro.daily : c.where && c.where.lat != null ? Off.sun(c.where.lat, c.where.lon, om.grid.times.filter(function (t) { return +hh(t) === 0; })) : null;
    res.astroH = raw.astro && raw.astro.hourly ? raw.astro.hourly : null;
    res.uv = E.aiUV(E.uvBlend(raw.astro, raw.cams), ai && ai.wx);
    res.nowcast = E.aiNow(E.nowcast(raw.m15), res.hours);
    res.day = localDate(Date.now() / 1000);
    return res;
  }

  /**
   * Asks every service. Resolves with what came back once they have all answered or given up.
   * 1.20: after SLOW without an answer from the main service, a small request goes out too (offline.js), and what: { part } is
   * called with whatever there is so far; what.slow() is called if that is nothing. what.kept: a copy to keep for later. It
   * leaves out the next-2-hours rain and the two Met Office services, which have a daily allowance, and asks seven of the main
   * models with the ensembles, MET Norway and the weather station: about half the load on Open-Meteo, whose free service has a daily limit.
   */
  var SLOW = 6000;
  function fetchAll(where, what) {
    what = what || {};
    var raw = {}, failed = null, quick = null, asked = null, over = false, slow = false, t0 = Date.now(), la = where.lat, lo = where.lon;
    function none() { return null; }
    function answer(more) { return Object.assign({ at: Date.now(), m15At: raw.m15 ? Date.now() : 0, where: where, raw: Object.assign({}, raw) }, what.kept ? { lite: true } : {}, more); }
    function askQuick() {
      if (!asked) asked = getJSON(Off.quickUrl(la, lo)).then(function (j) { quick = j && !j.error && j.hourly ? j : null; }).catch(none).then(function () {
        if (quick && !raw.om && !over && what.part) what.part(withQuick());
      });
      return asked;
    }
    function withQuick() { var c = answer({ quick: true }); c.raw.om = quick; return c; }
    var om = openMeteo(la, lo, what.kept).then(function (j) { if (j && j.error) throw new Error(j.reason || "Open-Meteo refused the request"); return j; });
    var asks = {
      om: om.catch(function (e) { failed = e; return null; }),
      astro: astro(la, lo).catch(none), metno: metno(la, lo), mo: what.kept ? null : metOffice(la, lo),
      m15: what.kept ? null : minutely(la, lo).catch(none), cams: cams(la, lo).catch(none),
      ens: ensemble(la, lo).catch(none), bpf: what.kept ? null : blended(la, lo),
      ai: aiGet(where),
      mos: om.then(function (j) { return mosmix(la, lo, j.elevation); }, function () { return mosmix(la, lo, null); }),
      near: what.kept ? null : om.then(function (j) { return nearby(la, lo, j.elevation); }).catch(none)
    };
    var timer = setTimeout(function () {
      slow = true;
      if (raw.om) { if (what.part) what.part(answer()); return; }
      if (what.slow) what.slow();
      askQuick();
    }, SLOW);
    asks.om.then(function (j) { if (j && slow) setTimeout(function () { if (!over && what.part) what.part(answer()); }, 1000); });
    return Promise.all(Object.keys(asks).map(function (k) { return Promise.resolve(asks[k]).then(function (v) { raw[k] = v; }); })).then(function () {
      clearTimeout(timer);
      if (raw.om) { over = true; return answer(); }
      return askQuick().then(function () {
        over = true;
        if (quick) return withQuick();
        // Open-Meteo's main service is down, the others are not. With no signal at all, stored answers of MET Norway and DWD don't count: the kept forecast has far more sources.
        if (raw.ens || (heard >= t0 && (raw.metno || raw.mo || (raw.bpf && !raw.bpf.far) || raw.mos))) return answer({ without: true });
        throw failed || new Error("failed to fetch");
      });
    });
  }

  function apply(c) {
    state.raw = c.raw; state.fetchedAt = c.at; state.where = c.where; state.key = c.key; state.c = c;
    state.quick = !!c.quick; state.km = c.km || 0;
    state.result = build(c);
  }

  // ---------- 1.20: forecasts kept for when there is no signal (offline.js) ----------
  var Kept = Off.store(window.indexedDB || null), BG = /[?&]widget=1/.test(location.search);
  function keptList() { return load("sj.kept", {}); } // { page key: { at, lat, lon, name } }; the forecasts themselves are in the database
  function few(c) { return !!(c.quick || c.without); }
  /** Keeps a page's forecast on the device. One from few sources (quick, or without the main service) never replaces a fuller one for the same place from the last day. */
  function keep(c) {
    var k = keptList()[c.key], w = Object.assign({}, c.where);
    delete w.note;
    if (w.lat == null || (few(c) && k && !k.few && c.at - k.at < 86400000 && near(k, w, 20))) return Promise.resolve();
    return Kept.put(c.key, { key: c.key, at: c.at, where: w, raw: c.raw, lite: c.lite, quick: c.quick }).then(function (ok) {
      if (!ok) return;
      var l = keptList(), now = pages().map(function (p) { return p.key; });
      l[c.key] = { at: c.at, lat: w.lat, lon: w.lon, name: w.name || null };
      if (few(c)) l[c.key].few = 1;
      Object.keys(l).forEach(function (x) { if (now.indexOf(x) < 0) { delete l[x]; Kept.del(x); } }); // places that were removed
      save("sj.kept", l);
    });
  }
  /** The same rule for the last forecast, which the app opens with. */
  function keepLast(c) {
    var l = load("sj.cache", null);
    if (!few(c) || !l || few(l) || l.key !== c.key || !near(l.where, c.where, 20) || c.at - l.at > 12 * 3600000) save("sj.cache", c);
  }
  /** Shows the nearest forecast kept on this device. Resolves to false when there is none within 50 miles. */
  function showKept(pg, where, my) {
    var l = keptList(), p = where && where.lat != null ? Off.pick(Object.keys(l).map(function (k) { return Object.assign({ key: k }, l[k]); }), where, Date.now()) : l[pg.key] ? { key: pg.key, km: 0 } : null;
    if (!p) return Promise.resolve(false);
    var m = mem[p.key];
    return (m && l[p.key] && m.at === l[p.key].at ? Promise.resolve(m) : Kept.get(p.key)).then(function (c) {
      if (!c || !c.raw || my !== token) return false;
      var d = where && where.lat != null ? Off.km(c.where, where) : 0, far = d > 3 ? d : 0; // from the forecast's own position, in case the list is behind (the app closed while saving)
      if (d > Off.MAX_KM) return false;
      try { apply(Object.assign({}, c, { key: pg.key, km: far, where: Object.assign({}, c.where, { name: (l[p.key] || {}).name || c.where.name, note: far ? null : where && where.note }) })); } catch (e) { return false; }
      state.offline = true; render();
      return true;
    });
  }
  /** Renews the kept forecasts of the other places, one after another, when they are over maxAge old. */
  var topping = false;
  function topUp(maxAge, most) {
    var con = navigator.connection;
    if (topping || navigator.onLine === false || (con && con.saveData)) return Promise.resolve();
    var list = Off.due(pages().filter(function (p) { return !p.gps && p.key !== state.key; }), keptList(), Date.now(), maxAge).slice(0, most);
    topping = true;
    return list.reduce(function (before, pg) {
      return before.then(function (go) {
        if (!go || (!BG && document.visibilityState !== "visible")) return false;
        return fetchAll({ lat: pg.lat, lon: pg.lon, name: pg.name, area: pg.area, gps: false }, { kept: true }).then(function (c) {
          if (c.quick || c.without) return false; // the signal is weak: leave it for later
          c.key = pg.key;
          if (mem[pg.key] && mem[pg.key].at > c.at - 60000) return true; // opened meanwhile
          delete mem[pg.key];
          try { peek(pg.key, build(c), c.where); } catch (e) { /* only a nicety */ }
          tz = state.result ? state.result.grid.tz : tz; // build sets the time zone of its own place
          return keep(c).then(function () { return true; });
        });
      });
    }, Promise.resolve(true)).catch(function () { /* no signal: keep what there is */ }).then(function () { topping = false; });
  }
  var later = null;
  function soon() { clearTimeout(later); later = setTimeout(function () { topUp(6 * 3600000, 8); }, 4000); } // once the page on screen is settled
  /** "14:05", "14:05 yesterday" or "14:05 on Sun 21". */
  function clockDay(ms) {
    var d = localDate(ms / 1000), now = Date.now();
    return hhmm(ms / 1000) + (d === localDate(now / 1000) ? "" : d === localDate(now / 1000 - 86400) ? " yesterday" : " on " + dayShort(ms / 1000));
  }
  function why() { return /^HTTP|refused/.test(state.error || "") ? "The forecast services aren't answering" : navigator.onLine !== false && state.busy ? "Weak signal" : "No signal"; }
  function howFar(km) { return Math.max(1, Math.round(S.dist === "km" ? km : km / 1.609344)) + (S.dist === "km" ? " km" : " miles") + " away"; }
  /** The line above the temperature when this is not simply the latest forecast. */
  function notice() {
    if (state.offline) {
      return why() + ". " +
        (state.km ? "This is the forecast for " + (state.where.name || "the nearest place kept") + ", " + howFar(state.km) + ", from " : "This forecast is from ") + clockDay(state.fetchedAt) + ".";
    }
    if (state.quick) return "Weak signal: a quick forecast from " + state.result.members.filter(function (m) { return m.ok; }).length + " sources" + (state.busy ? ", with more on the way." : ".");
    if (state.c.without) return "The main forecast service isn't answering. This is from " + state.result.members.filter(function (m) { return m.ok; }).length + " other sources.";
    if (state.error) return state.error + (Date.now() - state.fetchedAt > 3600000 ? ". This forecast is from " + clockDay(state.fetchedAt) : "") + ".";
    return "";
  }
  // With a weak signal or none, try again by itself: after 1, 2, 5 and then every 10 minutes while the app is open, and as soon as the device is back online.
  var again = null, tries = 0, began = 0;
  function tryAgain() {
    clearTimeout(again);
    if (!state.offline && !state.quick && !state.lost) { tries = 0; return; }
    again = setTimeout(function () { if (document.visibilityState === "visible" && !state.busy && navigator.onLine !== false) refresh(true); else tryAgain(); }, [1, 2, 5, 10][Math.min(3, tries++)] * 60000);
  }
  window.addEventListener("online", function () { if (!BG && Date.now() - began > 8000 && (state.offline || state.quick || state.lost || state.busy)) refresh(true); });

  /** Shows the page's forecast: straight away from memory if there is one, then fresh if it is old or asked for. */
  function refresh(force) {
    var pg = page(), my = ++token;
    if (!pg) { state.result = null; state.where = null; state.error = null; state.busy = false; spin(false); render(); return; }
    var mc = mem[pg.key];
    if (mc && state.key !== pg.key) { try { apply(mc); state.error = null; render(); } catch (e) { mc = null; } }
    if (!mc && state.key !== pg.key) {
      state.result = null; state.error = null; state.where = pg.gps ? null : pg; state.key = pg.key; state.offline = state.quick = false; state.km = 0; render();
      Kept.get(pg.key).then(function (c) { // the forecast kept for this place, until the new one is here
        if (!c || !c.raw || my !== token || state.result || state.key !== pg.key) return;
        try { apply(c); state.offline = state.quick = false; render(); } catch (e) { state.result = null; }
      });
    }
    if (!force && mc && !mc.lite && !mc.quick && Date.now() - mc.at < 20 * 60000) { if (Date.now() - (mc.m15At || 0) > 10 * 60000) refreshNowcast(); aiFill(mc); soon(); return; }

    state.busy = true; state.error = null; state.lost = false; began = Date.now(); spin(true);
    var at = null;
    var whereP = pg.gps ? locate().then(function (p) {
      var last = load("sj.cache", null);
      if (p.error) {
        if (last && last.key === "gps" && last.where) return Object.assign({}, last.where, { note: p.error });
        if (mem.gps) return Object.assign({}, mem.gps.where, { note: p.error });
        throw new Error(p.error + (S.saved.length ? ". Swipe to another place, or tap Places to add one." : ". Tap Places to choose a place."));
      }
      return { lat: p.lat, lon: p.lon, gps: true, acc: p.acc, name: last && last.key === "gps" && last.where && near(last.where, p, 3) ? last.where.name : null };
    }) : Promise.resolve({ lat: pg.lat, lon: pg.lon, name: pg.name, area: pg.area, gps: false });

    whereP.then(function (where) {
      at = where;
      if (where.gps && !where.note) hereCode(where);
      var old = mem[pg.key] || (function () { var l = load("sj.cache", null); return l && l.key === pg.key ? l : null; })();
      if (!force && old && !old.lite && !old.quick && near(old.where, where, 3) && Date.now() - old.at < 20 * 60000) return Object.assign({}, old, { where: Object.assign({}, old.where, { note: where.note }) });
      if (where.gps && !where.name) placeName(where.lat, where.lon).then(function (n) {
        if (!n) return;
        if (mem.gps) mem.gps.where.name = n;
        var ww = load("sj.widgetWhere", null); if (ww && ww.gps && near(ww, where, 3)) { ww.name = n; save("sj.widgetWhere", ww); }
        var l = load("sj.cache", null); if (l && l.key === "gps") { l.where.name = n; save("sj.cache", l); }
        if (state.key === "gps" && state.where) { state.where.name = n; drawPlace(); }
      });
      if (my === token && pg.gps) {
        state.where = where;
        if (state.result && !near(state.c.where, where, Off.MAX_KM)) { state.result = null; render(); } else drawPlace(); // you have travelled: the last place's weather is not this one's
      }
      function haveIt() { return state.result && state.key === pg.key && !state.quick && near(state.c.where, where, 10) && Date.now() - state.fetchedAt < 3 * 3600000; } // a full forecast from the last 3 hours is on screen
      return fetchAll(where, {
        slow: function () { if (my === token && !haveIt()) showKept(pg, where, my).then(function (ok) { if (!ok && my === token && state.result && !near(state.c.where, where, Off.MAX_KM)) { state.result = null; render(); } }); },
        part: function (c) {
          if (my !== token || (c.quick && haveIt())) return;
          c.key = pg.key;
          try { apply(c); state.offline = false; render(); } catch (e) { /* the full answer follows */ }
        }
      });
    }).then(function (c) {
      c.key = pg.key;
      mem[pg.key] = c;
      var Rb = null;
      try { Rb = build(c); peek(pg.key, Rb, c.where); } catch (e) { /* peek is only a nicety */ }
      keepLast(c);
      keep(c);
      if (Rb && isFirst(pg)) { save("sj.widgetWhere", c.where); publishWidget(Rb, c.where); }
      if (my !== token) return; // the page changed while this one loaded
      apply(c); state.offline = false;
      state.busy = false;
      render();
      aiWait(c, 4);
      if (!c.quick && !c.without) soon();
    }).catch(function (e) {
      if (my !== token) return;
      state.error = friendly(e); state.busy = false;
      if (!at) { render(); return; } // it couldn't tell where this is
      return showKept(pg, at, my).then(function (ok) {
        if (ok || my !== token) return;
        state.lost = true;
        if (state.result && !near(state.c.where, at, Off.MAX_KM)) state.result = null; // a forecast for somewhere else entirely
        render();
      });
    }).then(function () {
      if (my !== token) return;
      state.busy = false; spin(false); tryAgain();
    });
  }
  function spin(on) { $("refreshBtn").classList.toggle("spin", !!on); }

  /** The rain card changes fastest: renew it on its own every 10 minutes while the app is open. */
  function refreshNowcast() {
    var c = state.key && mem[state.key]; if (!c || c.m15Busy) return;
    c.m15Busy = true;
    minutely(c.where.lat, c.where.lon).then(function (m15) {
      c.raw.m15 = m15; c.m15At = Date.now();
      if (state.key === c.key && state.result) { state.result.nowcast = E.aiNow(E.nowcast(m15), state.result.hours); renderNowcast(state.result); }
    }).catch(function () { /* keep the last one */ }).then(function () { c.m15Busy = false; });
  }

  function goPage(i, dir) {
    var n = pages().length; if (!n) return;
    i = (i + n) % n;
    if (i === S.page && state.key === (page() || {}).key) return;
    S.page = i; saveSettings();
    var hero = $("now");
    if (dir) { hero.classList.remove("slide-l", "slide-r"); void hero.offsetWidth; hero.classList.add(dir > 0 ? "slide-l" : "slide-r"); }
    refresh(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  // ---------- sun and sky ----------
  function isDayAt(t, a) {
    a = a || (state.result && state.result.astro);
    if (a && a.sunrise && a.sunrise.length && t >= a.sunrise[0] - 86400 && t < a.sunset[a.sunset.length - 1] + 86400) {
      for (var i = 0; i < a.sunrise.length; i++) if (t >= a.sunrise[i] && t < a.sunset[i]) return true;
      return false;
    }
    var h = +hh(t);
    return h >= 7 && h < 18;
  }
  function phaseAt(t) {
    var a = state.result && state.result.astro;
    if (a && a.sunrise) for (var i = 0; i < a.sunrise.length; i++) {
      if (t >= a.sunrise[i] - 40 * 60 && t < a.sunrise[i] + 50 * 60) return "dawn";
      if (t >= a.sunset[i] - 60 * 60 && t < a.sunset[i] + 35 * 60) return "dusk";
    }
    return isDayAt(t) ? "day" : "night";
  }
  function sunEvents() {
    var a = state.result && state.result.astro, out = [];
    if (a && a.sunrise) a.sunrise.forEach(function (sr, i) { out.push({ t: sr, kind: "sunrise" }); out.push({ t: a.sunset[i], kind: "sunset" }); });
    return out.sort(function (x, y) { return x.t - y.t; });
  }
  // ---------- 1.11: what kind of place the picture shows ----------
  // The picture changes with where you are: the height of the ground around you (29 points out to 6 km, from
  // Open-Meteo's elevation service, where the sea counts as 0 m) says whether you are by the sea, in the hills or
  // mountains, or on flat land; a short list of well-known UK places (moors, mountains, downs, forests, the Broads,
  // the Fens, cities and towns) settles the rest. Worked out once per place and kept. By the sea, the real tide
  // and waves come from Open-Meteo's marine service, refreshed every hour.
  var REGIONS = [ // [lat, lon, radius km, land]
    [50.57, -3.92, 17, "moor"], [51.14, -3.64, 15, "moor"], [50.55, -4.62, 9, "moor"], [54.38, -0.89, 22, "moor"], [53.40, -1.80, 18, "moor"],
    [51.88, -3.43, 20, "moor"], [52.48, -3.78, 14, "moor"], [54.22, -2.15, 25, "dales"], [54.62, -2.45, 14, "dales"],
    [54.50, -3.10, 28, "mountains"], [53.07, -3.90, 25, "mountains"], [57.08, -3.67, 30, "mountains"], [56.10, -4.60, 18, "mountains"],
    [56.80, -5.00, 45, "mountains"], [57.50, -5.20, 80, "mountains"], [56.45, -4.10, 30, "mountains"],
    [50.86, -1.60, 14, "forest"], [51.80, -2.55, 10, "forest"], [55.23, -2.58, 18, "forest"], [52.45, 0.70, 12, "forest"], [53.18, -1.08, 6, "forest"],
    [52.70, 1.55, 16, "wetland"], [51.12, -2.85, 12, "wetland"], [52.45, 0.10, 30, "flat"], [53.00, -0.20, 18, "flat"],
    [50.92, -0.60, 30, "downs"], [51.18, -1.88, 24, "downs"], [51.45, -1.55, 20, "downs"], [51.85, -1.85, 28, "downs"], [51.70, -0.80, 22, "downs"], [51.25, 0.60, 22, "downs"]
  ];
  var TOWNS = [ // [lat, lon, radius km, "city" | "town"]
    [51.507, -0.128, 14, "city"], [52.48, -1.90, 9, "city"], [53.48, -2.24, 8, "city"], [53.80, -1.55, 6, "city"], [53.41, -2.98, 6, "city"], [51.45, -2.59, 6, "city"],
    [53.38, -1.47, 6, "city"], [54.98, -1.61, 6, "city"], [55.86, -4.25, 8, "city"], [55.95, -3.19, 6, "city"], [51.48, -3.18, 5, "city"], [52.95, -1.15, 5, "city"],
    [52.64, -1.13, 4, "city"], [52.41, -1.51, 5, "city"], [54.60, -5.93, 6, "city"], [57.15, -2.10, 5, "city"], [50.91, -1.40, 4, "city"], [51.45, -0.97, 4, "city"],
    [51.75, -1.26, 3, "town"], [52.205, 0.12, 3, "town"], [50.72, -3.53, 3, "town"], [51.38, -2.36, 3, "town"], [57.48, -4.22, 3, "town"], [53.96, -1.08, 3, "town"],
    [52.04, -0.76, 5, "town"], [51.416, -0.75, 3, "town"], [51.069, -1.795, 1.5, "town"], [51.06, -1.31, 2, "town"], [51.27, -1.09, 3, "town"], [51.56, -1.78, 4, "town"], [50.26, -5.05, 2, "town"]
  ];
  function ringPts(lat, lon) {
    var pts = [[lat, lon]], kLat = 1 / 111.2, kLon = 1 / (111.2 * Math.cos(lat * Math.PI / 180));
    [[1.5, 8], [3, 8], [6, 12]].forEach(function (r) { for (var i = 0; i < r[1]; i++) { var a = i / r[1] * 2 * Math.PI; pts.push([r4(lat + Math.cos(a) * r[0] * kLat), r4(lon + Math.sin(a) * r[0] * kLon)]); } });
    return pts;
  }
  function inCornwall(lat, lon) { return lat < 50.95 && lon < -4.2 || lat < 50.75 && lon < -4.17; }
  /** Decides the land from the heights around a place (el: centre, 8 at 1.5 km, 8 at 3 km, 12 at 6 km). */
  function classifyLand(lat, lon, el) {
    var sea = function (a, b) { var n = 0; for (var i = a; i < b; i++) if (el[i] === 0) n++; return n; };
    var c = el[0], max = Math.max.apply(null, el), min = Math.min.apply(null, el.filter(function (v) { return v > 0; }).concat([c])), relief = max - min;
    var corn = inCornwall(lat, lon);
    // standing on the sand can read 0 m; the Fens also have points at 0 m, but more of them below it, so they are not the coast
    var below = el.filter(function (v) { return v < 0; }).length;
    if (sea(1, 29) > below && (sea(1, 9) >= 2 || sea(9, 17) >= 3 || corn && sea(9, 29) >= 2 || c === 0 && sea(1, 29) >= 1)) return c <= (corn ? 45 : 20) ? "beach" : "cliffs";
    var p = { lat: lat, lon: lon }, i;
    for (i = 0; i < TOWNS.length; i++) if (distanceKm(p, { lat: TOWNS[i][0], lon: TOWNS[i][1] }) < TOWNS[i][2]) return TOWNS[i][3];
    for (i = 0; i < REGIONS.length; i++) if (distanceKm(p, { lat: REGIONS[i][0], lon: REGIONS[i][1] }) < REGIONS[i][2]) return REGIONS[i][3];
    if (c >= 350 || relief >= 400) return "mountains";
    if (c >= 220) return "moor";
    if (relief >= 120) return "downs";
    if (relief < 25 && c < 30) return "flat";
    return "lake";
  }
  var landBusy = {}, seaBusy = {};
  function landKey(lat, lon) { return "sj.land1:" + lat.toFixed(2) + "," + lon.toFixed(2); }
  /** The land for a place: from the store if known, else "lake" for now and looked up in the background. */
  function landFor(lat, lon) {
    var k = landKey(lat, lon), v = load(k, null);
    if (v) return v;
    if (!landBusy[k] && navigator.onLine !== false) {
      landBusy[k] = true;
      var pts = ringPts(lat, lon);
      getJSON("https://api.open-meteo.com/v1/elevation?latitude=" + pts.map(function (q) { return q[0]; }).join(",") + "&longitude=" + pts.map(function (q) { return q[1]; }).join(","))
        .then(function (j) {
          if (!j || !j.elevation || j.elevation.length !== pts.length) return;
          save(k, classifyLand(lat, lon, j.elevation.map(Number)));
          if (lastSky) setSky(lastSky);
        }).catch(function () { /* try again next time */ }).then(function () { setTimeout(function () { landBusy[k] = false; }, 600000); });
    }
    return "lake";
  }
  /** The tide (0 low to 1 high, and whether it is coming in) and the waves now, for a place by the sea. */
  function seaFor(lat, lon) {
    var k = "sj.sea1:" + lat.toFixed(2) + "," + lon.toFixed(2), v = load(k, null), now = Date.now() / 1000;
    if (!(v && now - v.at < 3600) && !seaBusy[k] && navigator.onLine !== false) {
      seaBusy[k] = true;
      getJSON("https://marine-api.open-meteo.com/v1/marine?" + ll(lat, lon) + "&hourly=sea_level_height_msl,wave_height,wave_period&past_days=1&forecast_days=2&cell_selection=sea&timeformat=unixtime")
        .then(function (j) { if (j && j.hourly && j.hourly.time) { save(k, { at: now, h: j.hourly }); if (lastSky) setSky(lastSky); } })
        .catch(function () { /* the picture uses a middling tide */ }).then(function () { seaBusy[k] = false; });
    }
    if (!v || !v.h) return null;
    var h = v.h, t = h.time, i, n = -1;
    for (i = 0; i < t.length - 1; i++) if (t[i] <= now && t[i + 1] > now) { n = i; break; }
    if (n < 0) return null;
    var f = (now - t[n]) / (t[n + 1] - t[n]), lv = function (a) { return a[n] == null || a[n + 1] == null ? null : a[n] + (a[n + 1] - a[n]) * f; };
    var cur = lv(h.sea_level_height_msl), lo = Infinity, hi = -Infinity;
    for (i = Math.max(0, n - 13); i < Math.min(t.length, n + 14); i++) { var s = h.sea_level_height_msl[i]; if (s != null) { lo = Math.min(lo, s); hi = Math.max(hi, s); } }
    return { tide: cur == null || hi - lo < 0.05 ? null : (cur - lo) / (hi - lo), tideUp: (h.sea_level_height_msl[n + 1] || 0) > (h.sea_level_height_msl[n] || 0), waveH: lv(h.wave_height), waveP: lv(h.wave_period) };
  }
  var lastSky = null;
  function setSky(H) {
    var now = Date.now() / 1000, w = state.where, o = { code: H.code, phase: phaseAt(now), sunUp: isDayAt(now), wind: H.wind || 10, temp: H.temp };
    lastSky = H;
    if (w && w.lat != null) {
      o.lat = w.lat; o.lon = w.lon; o.land = landFor(w.lat, w.lon);
      if (o.land === "beach" || o.land === "cliffs") { var sv = seaFor(w.lat, w.lon); if (sv) { o.tide = sv.tide; o.tideUp = sv.tideUp; o.waveH = sv.waveH; o.waveP = sv.waveP; } }
    }
    var col = SKY.set(o);
    document.documentElement.style.setProperty("--tint", col.tint);
    $("themeColor").setAttribute("content", col.top);
    document.body.style.backgroundColor = col.bottom;
  }

  function currentIndex(hours) {
    var now = Date.now() / 1000;
    for (var i = 0; i < hours.length; i++) if (hours[i].t > now) return Math.max(0, i - 1);
    return hours.length - 1;
  }

  function confBadge(label, score) {
    return '<span class="conf conf-' + label.toLowerCase() + '"><span class="conf-dot" aria-hidden="true"></span>' + label + " confidence" + (score != null ? ' <span class="conf-num">' + score + "</span>" : "") + "</span>";
  }

  // ---------- words ----------
  function summary(R, ci) {
    var hours = R.hours, next = hours.slice(ci + 1, ci + 25), cur = hours[ci], out = [];
    if (!next.length) return "";
    if (next.every(function (H) { return H.pop == null; })) out.push("The sources that answered don't forecast rain."); // 1.20: only averages of many runs got through
    else if (cur.pop >= 50) {
      var dry = next.find(function (H) { return H.pop < 40; });
      out.push(dry ? "Rain easing around " + when(dry.t) + "." : "Wet for most of the next 24 hours.");
    } else {
      var wet = next.find(function (H) { return H.pop >= 50; });
      if (wet) out.push(I.words(wet.code) + " likely from " + when(wet.t) + " (" + fP(wet.pop) + ").");
      else {
        var mx = next.reduce(function (a, H) { return H.pop > a.pop ? H : a; }, next[0]);
        out.push(mx.pop >= 25 ? "Mostly dry. Small chance of a shower around " + when(mx.t) + " (" + fP(mx.pop) + ")." : "Dry for the next 24 hours.");
      }
    }
    var g = next.reduce(function (a, H) { return (H.gust || 0) > (a.gust || 0) ? H : a; }, next[0]);
    if (g.gust >= 64) out.push("Gusts up to " + fW(g.gust) + " around " + when(g.t) + ".");
    var cold = next.reduce(function (a, H) { return H.temp < a.temp ? H : a; }, next[0]);
    if (cold.temp <= 0.5) out.push("Frost likely, down to " + fT(cold.temp) + " around " + when(cold.t) + ".");
    var y = yesterday(R);
    if (y && y.max != null && R.days[0]) {
      var d = cT(R.days[0].max) - cT(y.max);
      out.push(Math.abs(d) < 1.5 ? "Today's high is about the same as yesterday's." : "Today's high is " + Math.round(Math.abs(d)) + "° " + (d > 0 ? "warmer" : "colder") + " than yesterday's.");
    }
    return out.join(" ");
  }
  function yesterday(R) {
    var a = R.astro; if (!a || !a.time || !R.days.length) return null;
    var today = R.days[0].date;
    for (var i = 0; i < a.time.length; i++) {
      var d = localDate(a.time[i] + 43200);
      if (d < today && localDate(a.time[i] + 43200 + 86400) === today) return { max: a.temperature_2m_max ? a.temperature_2m_max[i] : null, min: a.temperature_2m_min ? a.temperature_2m_min[i] : null, code: a.weather_code ? a.weather_code[i] : null, pop: a.precipitation_probability_max ? a.precipitation_probability_max[i] : null };
    }
    return null;
  }

  // ---------- drawing ----------
  /** 1.19 (Jac): your own location is shown by its postcode instead of the closest town. Looked up again after 100 m. */
  function hereCode(p) {
    if (/[?&]widget=1/.test(location.search) || (Native && !has("postcode"))) return; // the widget and the watch keep the town
    var h = load("sj.here", null);
    if (h && h.code && near(h, p, 0.1)) return;
    function set(code) { save("sj.here", { lat: p.lat, lon: p.lon, code: code }); drawPlace(); }
    window.SJPostcode.at(p.lat, p.lon, p.acc, getJSON).then(set).catch(function () { set(null); }); // no answer: the town, as before
  }
  function myPostcode() { // while another place is showing, or your position is still being looked up: the last one
    var h = load("sj.here", null), w = state.where;
    return h && h.code && (state.key !== "gps" || !w || near(h, w, 5)) ? h.code : null;
  }
  function drawPlace() {
    var w = state.where, pg = page();
    $("placeIcon").innerHTML = pg && pg.gps ? I.UI.gps : I.UI.pin;
    $("placeName").textContent = state.km && pg ? (pg.gps ? "Your location" : pg.name) : w ? ((pg && pg.gps && myPostcode()) || w.name || (state.result && state.result.moPlace) || (r3(w.lat) + ", " + r3(w.lon))) : pg ? (pg.gps ? (state.error ? "Your location" : "Finding you…") : pg.name) : "Add a place";
    var n = pages().length;
    $("placeDots").innerHTML = n > 1 ? pages().map(function (p, i) { return '<i class="' + (i === S.page ? "on" : "") + (p.gps ? " gps" : "") + '"></i>'; }).join("") : "";
  }

  /** The weather now: the next-2-hours models are the most up to date, so if they say it is raining or snowing now, that wins. */
  function nowCode(R, H) {
    var code = H.code, N0 = R.nowcast && R.nowcast.steps[0];
    if (N0 && N0.chance >= 50 && N0.rate >= 0.2 && ["dry", "fog"].indexOf(E.group(code)) >= 0) {
      code = N0.snow >= 0.5 ? (N0.rate < 0.5 ? 71 : N0.rate < 4 ? 73 : 75) : (N0.rate < 0.5 ? 61 : N0.rate < 4 ? 63 : 65);
    }
    return code;
  }
  function nowTemp(R, ci) {
    var H = R.hours[ci], Hn = R.hours[ci + 1] || H, f = Math.min(1, Math.max(0, (Date.now() / 1000 - H.t) / 3600));
    return H.temp + (Hn.temp - H.temp) * f;
  }

  function render() {
    drawPlace();
    if (state.result && state.c) { // a forecast that has been on screen, or kept, for a while
      if (state.result.day !== localDate(Date.now() / 1000)) state.result = build(state.c);
      else if (state.result.nowcast && state.result.nowcast.steps[0].t < Date.now() / 1000 - 900) state.result.nowcast = E.aiNow(E.nowcast(state.raw.m15), state.result.hours);
    }
    var R = state.result;
    $("app").classList.toggle("empty", !R || !R.hours.length);
    if (!R || !R.hours.length) {
      var pg = page();
      if (!SKY.scene() || state.lost) setSky({ code: 2, wind: 10 });
      $("now").innerHTML = '<div class="hero-msg">' + esc(state.lost ? why() + ", and no forecast is kept for anywhere within " + (S.dist === "km" ? "80 km" : "50 miles") + ". Places you add are kept for times like this." : state.error ? state.error + "." : (pg ? "Getting forecasts from every model…" : "Add a place, or turn on your location, to see the forecast.")) + "</div>" +
        (state.error || !pg ? '<div class="hero-btns">' + (pg ? '<button class="btn glassy" type="button" id="retry">Try again</button> ' : "") + '<button class="btn glassy" type="button" id="choose">Places</button></div>' : "");
      if ($("retry")) $("retry").addEventListener("click", function () { refresh(true); });
      if ($("choose")) $("choose").addEventListener("click", showPlaces);
      return;
    }
    var hours = R.hours, ci = currentIndex(hours), H = hours[ci], Hn = hours[ci + 1] || H;
    var now = Date.now() / 1000, temp = nowTemp(R, ci);
    var today = R.days[0], day = isDayAt(now);
    var code = nowCode(R, H);
    setSky({ code: code, wind: H.wind, temp: temp });
    var told = notice(), status = told ? '<div class="warn' + ((state.quick || state.c.without) && !state.offline ? " soft" : "") + '">' + esc(told) + "</div>" : "";
    if (state.where && state.where.note) status += '<div class="warn">' + esc(state.where.note) + ". Using " + esc(state.where.name || "the last place") + ".</div>";

    $("now").innerHTML = status +
      '<div class="hero-temp">' + fT(temp) + "</div>" +
      '<div class="hero-words">' + esc(I.words(code, day)) + "</div>" +
      '<div class="hero-hilo"><span>↑' + fT(today.max) + " / ↓" + fT(today.min) + "</span><span>Feels like " + fT(H.feels) + "</span></div>" +
      '<div class="hero-foot"><button type="button" class="conf-btn" id="confBtn" aria-label="' + H.confLabel + ' confidence: see how sure it is in Settings">' + confBadge(H.confLabel) + '</button><span class="sub">Updated ' + clockDay(state.fetchedAt) + "</span></div>";

    $("summary").textContent = summary(R, ci);
    renderStrip(R, ci, temp);
    renderNowcast(R);
    renderDetails(R, H, Hn);
    drawCharts();
    renderDaily(R);
    renderUV(R);
  }

  // the hourly strip: swipe sideways for 7 days, with sunrise and sunset in their places
  var CW = 50;
  function renderStrip(R, ci, temp) {
    var list = R.hours.slice(ci, ci + 169), now = Date.now() / 1000, ev = sunEvents(), cols = [];
    list.forEach(function (x, k) {
      cols.push({ kind: "hour", H: x, temp: k === 0 ? temp : x.temp, t: x.t, first: k === 0 });
      var nx = list[k + 1]; if (!nx) return;
      ev.forEach(function (e) {
        if (e.t > Math.max(x.t, now) && e.t <= nx.t) cols.push({ kind: e.kind, t: e.t, temp: x.temp + (nx.temp - x.temp) * (e.t - x.t) / (nx.t - x.t) });
      });
    });
    var lo = Infinity, hi = -Infinity;
    cols.forEach(function (c) { lo = Math.min(lo, cT(c.temp)); hi = Math.max(hi, cT(c.temp)); });
    if (hi - lo < 4) { var mid = (hi + lo) / 2; lo = mid - 2; hi = mid + 2; }
    var GH = 50, top = 17, bottom = 5, Wd = cols.length * CW;
    var yOf = function (v) { return top + (1 - (cT(v) - lo) / (hi - lo)) * (GH - top - bottom); };
    var pts = cols.map(function (c, k) { return [k * CW + CW / 2, yOf(c.temp)]; });
    var path = pts.map(function (p, k) { return (k ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join("");
    var svg = '<svg class="strip-line" width="' + Wd + '" height="' + GH + '" viewBox="0 0 ' + Wd + " " + GH + '" aria-hidden="true">' +
      '<path d="' + path + '" class="sl-line"/>' +
      pts.map(function (p, k) {
        var c = cols[k];
        return '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="' + (c.kind === "hour" ? 3 : 2.5) + '" class="sl-dot' + (c.kind !== "hour" ? " sun" : "") + '"/>' +
          (c.kind === "hour" ? '<text x="' + p[0].toFixed(1) + '" y="' + (p[1] - 9).toFixed(1) + '" class="sl-val">' + fT(c.temp) + "</text>" : "");
      }).join("") + "</svg>";
    var html = cols.map(function (c) {
      if (c.kind !== "hour") {
        return '<div class="hour sunev" role="listitem"><span class="h-time">' + hhmm(c.t) + "</span>" + (c.kind === "sunrise" ? I.UI.sunrise : I.UI.sunset) +
          '<span class="h-rain">' + (c.kind === "sunrise" ? "Sunrise" : "Sunset") + "</span></div>";
      }
      var x = c.H, d = isDayAt(x.t), midnight = !c.first && hh(x.t) === "00";
      return '<button class="hour' + (midnight ? " newday" : "") + '" role="listitem" type="button" data-hour="' + x.i + '" aria-label="' + esc((c.first ? "Now" : dayShort(x.t) + " " + hhmm(x.t)) + ", " + fT(c.temp) + ", " + I.words(x.code, d) + ", rain " + fP(x.pop)) + '">' +
        (midnight ? '<span class="h-day">' + wkday(x.t) + "</span>" : "") +
        '<span class="h-time">' + (c.first ? "Now" : hh(x.t) + ":00") + "</span>" + I.icon(x.code, d, 28) +
        '<span class="h-rain' + (x.pop >= 50 ? " wet" : x.pop < 15 ? " dim" : "") + '">' + I.UI.umbrella + fP(x.pop) + "</span></button>";
    }).join("");
    var strip = $("hourly"), keep = strip.dataset.key === state.key ? strip.scrollLeft : 0;
    strip.innerHTML = '<div class="strip-inner" style="width:' + Wd + 'px"><div class="strip-cols">' + html + "</div>" + svg + "</div>";
    strip.dataset.key = state.key; strip.scrollLeft = keep;
  }

  // the next two hours, minute by minute (drawn every 5 minutes from the 15-minute forecasts)
  /** The next-2-hours words ("Light rain starting around 14:20...") and 5-minute bars; the card and the watch (1.14) share them. */
  function nowcastWords(R) {
    var N = R.nowcast;
    if (!N) return null;
    var now = Date.now() / 1000, steps = N.steps;
    // the rate at any moment: straight lines between the middles of the 15-minute steps
    var mids = steps.map(function (s) { return { t: s.t - 450, rate: s.rate, chance: s.chance, snow: s.snow }; });
    function at_(t) {
      if (t <= mids[0].t) return mids[0];
      for (var i = 1; i < mids.length; i++) if (t <= mids[i].t) {
        var a = mids[i - 1], b = mids[i], f = (t - a.t) / (b.t - a.t);
        return { rate: a.rate + (b.rate - a.rate) * f, chance: a.chance + (b.chance - a.chance) * f, snow: f < 0.5 ? a.snow : b.snow };
      }
      return mids[mids.length - 1];
    }
    var bars = [];
    for (var m = 0; m < 120; m += 5) { var v = at_(now + (m + 2.5) * 60); bars.push({ m: m, rate: v.rate, chance: v.chance, snow: v.snow }); }
    var likely = function (b) { return b.chance >= 50 && b.rate >= 0.2; }, possible = function (b) { return b.chance >= 25 && b.rate >= 0.1; };
    var word = function (b) { return b.snow >= 0.5 ? (E.intensity(b.rate) === "heavy" ? "heavy snow" : E.intensity(b.rate) === "moderate" ? "snow" : "light snow") : E.intensity(b.rate) + " rain"; };
    var cap = function (s) { return s.charAt(0).toUpperCase() + s.slice(1); };
    var at5 = function (m) { return hhmm(Math.round((now + m * 60) / 300) * 300); };
    var head;
    if (likely(bars[0])) {
      var stop = bars.find(function (b) { return !possible(b); });
      var peakB = bars.reduce(function (a, b) { return b.rate > a.rate ? b : a; }, bars[0]);
      head = stop ? cap(word(bars[0])) + " now, stopping around " + at5(stop.m) + " (in about " + Math.max(5, stop.m) + " min)." : cap(word(peakB)) + " for at least the next 2 hours.";
    } else {
      var start = bars.find(likely);
      if (start) {
        var end = bars.slice(start.m / 5).find(function (b) { return !possible(b); });
        var dur = end ? end.m - start.m : null;
        head = cap(word(start)) + " starting around " + at5(start.m) + " (in about " + Math.max(5, start.m) + " min)" + (dur ? ", lasting about " + dur + " min." : ".");
      } else {
        var maybe = bars.find(possible);
        head = maybe ? "Mostly dry. A small chance of a shower around " + at5(maybe.m) + "." : "No rain expected for the next 2 hours.";
      }
    }
    return { head: head, bars: bars, at5: at5 };
  }
  function renderNowcast(R) {
    var N = R.nowcast, at = $("nowcast");
    $("nowcastCard").hidden = !N;
    if (!N) return;
    var nw = nowcastWords(R), head = nw.head, bars = nw.bars, at5 = nw.at5;
    // chart: rate on a stretched scale so drizzle still shows (light up to 0.5 mm/h, moderate to 4, heavy above)
    var Wd = Math.max(260, Math.round(at.clientWidth || 320)), Hh = 86, top = 6, base = 66;
    var yOf = function (r) { var s = r <= 0 ? 0 : r < 0.5 ? r / 0.5 / 3 : r < 4 ? 1 / 3 + (r - 0.5) / 3.5 / 3 : Math.min(1, 2 / 3 + (r - 4) / 12 / 3); return base - s * (base - top); };
    var bw = Wd / bars.length;
    var svg = '<svg viewBox="0 0 ' + Wd + " " + Hh + '" width="' + Wd + '" height="' + Hh + '" class="nc-svg" role="img" aria-label="' + esc(head) + '">' +
      [[1 / 3, "Light"], [2 / 3, "Moderate"], [1, "Heavy"]].map(function (g) { var y = base - g[0] * (base - top); return '<line x1="0" x2="' + Wd + '" y1="' + y + '" y2="' + y + '" class="nc-grid"/><text x="' + (Wd - 2) + '" y="' + (y - 3) + '" class="nc-lab">' + g[1] + "</text>"; }).join("") +
      bars.map(function (b, i) {
        var y = yOf(b.rate), h = base - y;
        if (b.rate < 0.02) return '<rect x="' + (i * bw + 1.5).toFixed(1) + '" y="' + (base - 2) + '" width="' + (bw - 3).toFixed(1) + '" height="2" rx="1" class="nc-dry"/>';
        return '<rect x="' + (i * bw + 1.5).toFixed(1) + '" y="' + y.toFixed(1) + '" width="' + (bw - 3).toFixed(1) + '" height="' + Math.max(2, h).toFixed(1) + '" rx="2" class="nc-bar ' + (b.snow >= 0.5 ? "snow" : E.intensity(b.rate)) + '" style="opacity:' + (0.35 + 0.65 * Math.min(1, b.chance / 100)).toFixed(2) + '"/>';
      }).join("") +
      [0, 30, 60, 90].map(function (m) { var x = m / 120 * Wd; return '<text x="' + (x + 1) + '" y="' + (Hh - 4) + '" class="nc-time">' + (m === 0 ? "Now" : at5(m)) + "</text>"; }).join("") +
      '<text x="' + (Wd - 1) + '" y="' + (Hh - 4) + '" class="nc-time end">' + at5(120) + "</text></svg>";
    at.innerHTML = '<p class="nc-head">' + esc(head) + "</p>" + svg;
  }

  // ---------- Right now (1.8): square tiles like the phone's own weather app, each with a picture ----------
  var RN_ICON = {
    uv: '<circle cx="8" cy="8" r="3"/><path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1"/>',
    hum: '<path d="M8 1.8C6 4.6 3.8 7.2 3.8 9.8a4.2 4.2 0 0 0 8.4 0C12.2 7.2 10 4.6 8 1.8z"/>',
    wind: '<path d="M1.5 6h8.2a2.2 2.2 0 1 0-2.2-2.2M1.5 9.5h11a2 2 0 1 1-2 2M1.5 13h5"/>',
    dew: '<path d="M5 2v7.4a2.6 2.6 0 1 0 2 0V2a1 1 0 0 0-2 0z"/><path d="M12 4.5c-.9 1.3-1.9 2.4-1.9 3.6a1.9 1.9 0 0 0 3.8 0c0-1.2-1-2.3-1.9-3.6z"/>',
    press: '<circle cx="8" cy="8" r="6.3"/><path d="M8 8l3-3M8 3.3v1M3.3 8h1M12.7 8h-1"/>',
    vis: '<path d="M1.2 8S3.8 3.6 8 3.6 14.8 8 14.8 8 12.2 12.4 8 12.4 1.2 8 1.2 8z"/><circle cx="8" cy="8" r="2.2"/>',
    sun: '<path d="M1.5 12.5h13M4 12.5a4 4 0 0 1 8 0M8 4.6V3M3.7 6.6 2.6 5.5M12.3 6.6l1.1-1.1"/>',
    cloud: '<path d="M4.6 12.6h7a2.9 2.9 0 0 0 .3-5.8 4 4 0 0 0-7.7-.4A2.6 2.6 0 0 0 4.6 12.6z"/>'
  };
  function rnTile(key, label, say, fig, wide) {
    return '<div class="rn glass rn-' + key + (wide ? " rn-wide" : "") + '"><div class="rn-head"><svg viewBox="0 0 16 16" aria-hidden="true">' + RN_ICON[key] + "</svg>" + label + "</div>" +
      '<div class="rn-say">' + say + '</div><div class="rn-fig">' + fig + "</div></div>";
  }
  /** A colour part of the way along a list of [place 0..1, "#rrggbb"] stops. */
  function stopCol(stops, f) {
    f = Math.max(0, Math.min(1, f));
    for (var k = 1; k < stops.length; k++) if (f <= stops[k][0] || k === stops.length - 1) {
      var a = stops[k - 1], b = stops[k], q = b[0] > a[0] ? Math.max(0, Math.min(1, (f - a[0]) / (b[0] - a[0]))) : 0;
      var ca = parseInt(a[1].slice(1), 16), cb = parseInt(b[1].slice(1), 16), out = [16, 8, 0].map(function (sh) { var x = ca >> sh & 255, y = cb >> sh & 255; return Math.round(x + (y - x) * q); });
      return "rgb(" + out.join(",") + ")";
    }
    return stops[0][1];
  }
  function grad(stops) { return "linear-gradient(90deg," + stops.map(function (x) { return x[1] + " " + (x[0] * 100).toFixed(1) + "%"; }).join(",") + ")"; }
  /** A coloured scale: the whole range faint, filled in brightly up to the value, a knob at the value and words under each end. */
  function rnBar(frac, stops, ends, mark, ticks) {
    var f = Math.max(0, Math.min(1, frac || 0)), pc = (f * 100).toFixed(1), g = grad(stops), k = stopCol(stops, f);
    var tk = (ticks || []).map(function (t) { return '<i class="rn-tick" style="left:' + (t * 100).toFixed(1) + '%"></i>'; }).join("");
    return '<div class="rn-scale"><div class="rn-bar"><span class="rn-track" style="background:' + g + '"></span><span class="rn-fill" style="background:' + g + ";clip-path:inset(0 " + (100 - f * 100).toFixed(1) + '% 0 0 round 5px)"></span>' + tk +
      (mark != null ? '<span class="rn-mark" style="left:' + pc + "%;border-color:" + k + '">' + mark + "</span>" : '<span class="rn-knob" style="left:' + pc + "%;border-color:" + k + '"></span>') + "</div>" +
      (ends ? '<div class="rn-ends"><span>' + ends[0] + "</span><span>" + ends[1] + "</span></div>" : "") + "</div>";
  }
  var UV_STOPS = [[0, "#3fbf5f"], [0.18, "#9bcc34"], [0.3, "#f2d03b"], [0.5, "#f59a35"], [0.7, "#e8483a"], [0.86, "#c03a7a"], [1, "#9a5ad8"]];
  var HUM_STOPS = [[0, "#f3c46b"], [0.3, "#f6e7a6"], [0.45, "#9fe8c8"], [0.65, "#7fd9f4"], [0.85, "#4aa8f2"], [1, "#3f6fe6"]];
  var VIS_STOPS = [[0, "#8a93a3"], [0.38, "#a6b0bf"], [0.61, "#9cc6e4"], [0.77, "#6dbcf2"], [0.88, "#55d2ea"], [1, "#8ef0cf"]];
  var CLOUD_STOPS = [[0, "#5ec4ff"], [0.35, "#8fd0f6"], [0.65, "#c3d3e3"], [0.85, "#a4b1c1"], [1, "#7f8b9b"]];
  var DEW_STOPS = [[0, "#7aa7ff"], [0.3, "#76d6f2"], [0.5, "#7fe0a6"], [0.63, "#e8e06a"], [0.74, "#f5a943"], [0.86, "#ee6a45"], [1, "#c9386b"]];
  var PRESS_STOPS = [[0, "#9a6bff"], [0.22, "#5b7cff"], [0.42, "#3fc2ea"], [0.59, "#62d69a"], [0.72, "#e9d65a"], [0.88, "#f59a3c"], [1, "#ee6a4a"]];
  /** Beaufort scale words (km/h limits). */
  function beaufort(k) {
    var lim = [1, 6, 12, 20, 29, 39, 50, 62, 75, 89, 103, 118], words = ["Calm", "Light air", "Light breeze", "Gentle breeze", "Moderate breeze", "Fresh breeze", "Strong breeze", "Near gale", "Gale", "Severe gale", "Storm", "Violent storm", "Hurricane force"];
    for (var i = 0; i < lim.length; i++) if (k < lim[i]) return words[i];
    return words[12];
  }
  var WIND_STOPS = [[0, "#8fe3ff"], [0.15, "#6fd8e8"], [0.3, "#7fe0a6"], [0.45, "#e9d65a"], [0.6, "#f5a943"], [0.75, "#ee6a45"], [1, "#b04ad8"]];
  var f1 = function (x) { return x.toFixed(1); };
  /** A compass: a band of fine marks, the four points, a bright inner ring and a coloured fan that points the way the wind blows, coloured by its strength. */
  function windDial(H) {
    var C = 60, Ro = 56, Ri = 42, Rr = 33, ticks = "", i;
    for (i = 0; i < 180; i++) {
      var deg = i * 2, a = deg * Math.PI / 180, card = deg % 90 === 0, big = deg % 30 === 0, mid = deg % 10 === 0;
      if (card) continue; // the letters sit there
      var r0 = Ro - (big ? 6 : mid ? 4.5 : 2.6);
      ticks += '<line x1="' + f1(C + r0 * Math.sin(a)) + '" y1="' + f1(C - r0 * Math.cos(a)) + '" x2="' + f1(C + Ro * Math.sin(a)) + '" y2="' + f1(C - Ro * Math.cos(a)) + '" class="' + (big ? "tk-b" : mid ? "tk-m" : "tk") + '"/>';
    }
    var lab = [["N", 0], ["E", 90], ["S", 180], ["W", 270]].map(function (x) {
      var a = x[1] * Math.PI / 180, r = (Ro + Ri) / 2;
      return '<text x="' + f1(C + r * Math.sin(a)) + '" y="' + f1(C - r * Math.cos(a) + 3.3) + '" class="' + (x[0] === "N" ? "dl dl-n" : "dl") + '">' + x[0] + "</text>";
    }).join("");
    var nTri = '<path d="M' + C + " " + (C - Ro + 3.2) + "l-3.2 -4.6h6.4z" + '" class="dl-tri"/>';
    var fan = "", kph = H.wind || 0, col = stopCol(WIND_STOPS, Math.min(1, kph / 90));
    if (H.dir != null) { // the fan opens towards where the wind is going; a small notch on the ring marks where it comes from
      var spread = 26 * Math.PI / 180, R2 = Rr - 1, pts = [];
      for (i = 0; i <= 12; i++) { var b = -spread + 2 * spread * i / 12; pts.push(f1(C + R2 * Math.sin(b)) + " " + f1(C - R2 * Math.cos(b))); }
      fan = '<g transform="rotate(' + Math.round(H.dir + 180) + " " + C + " " + C + ')">' +
        '<path d="M' + C + " " + C + "L" + pts.join("L") + 'Z" fill="url(#sjFan)"/>' +
        '<path d="M' + C + " " + (C - Rr - 6.5) + "l-4 5.2h8z" + '" class="w-head" style="fill:' + col + '"/>' +
        '<circle cx="' + C + '" cy="' + (C + Rr) + '" r="2.4" class="w-tail"/></g>';
    }
    return '<svg viewBox="-2 -2 124 124" class="rn-dial rn-wind-dial" role="img" aria-label="Wind ' + esc(fW(H.wind)) + (compass(H.dir) ? " from the " + compass(H.dir) : "") + '">' +
      '<defs><radialGradient id="sjFan" cx="' + C + '" cy="' + C + '" r="' + Rr + '" gradientUnits="userSpaceOnUse"><stop offset="0.35" stop-color="' + col + '" stop-opacity="0"/><stop offset="1" stop-color="' + col + '" stop-opacity="0.62"/></radialGradient></defs>' +
      '<circle cx="' + C + '" cy="' + C + '" r="' + ((Ro + Ri) / 2) + '" class="dial-band" style="stroke-width:' + (Ro - Ri + 2) + '"/>' + ticks + lab + nTri +
      '<circle cx="' + C + '" cy="' + C + '" r="' + Rr + '" class="dial-in"/>' + fan +
      '<circle cx="' + C + '" cy="' + C + '" r="' + Rr + '" class="dial-ring"/>' +
      '<text x="' + C + '" y="' + (C - 11) + '" class="dc-s">' + (compass(H.dir) || "–") + "</text>" +
      '<text x="' + C + '" y="' + (C + 7) + '" class="dc-v">' + (H.wind == null ? "–" : Math.round(cW(H.wind))) + "</text>" +
      '<text x="' + C + '" y="' + (C + 19) + '" class="dc-s">' + WU[S.wind] + "</text></svg>";
  }
  /** A pressure dial: fine marks round the outside, a coloured scale from stormy (violet) to settled (amber), and a thick band that fills up to now. */
  function pressGauge(p, change) {
    var C = 60, R = 40, lo = 960, hi = 1050, a0 = -225, a1 = 45;
    var fr = function (v) { return (Math.max(lo, Math.min(hi, v)) - lo) / (hi - lo); };
    var ang = function (v) { return (a0 + fr(v) * (a1 - a0)) * Math.PI / 180; };
    var pt = function (a, r) { return f1(C + r * Math.cos(a)) + " " + f1(C + r * Math.sin(a)); };
    var seg = function (v0, v1, r, style) { var s0 = ang(v0), s1 = ang(v1); return '<path d="M' + pt(s0, r) + "A" + r + " " + r + " 0 " + (s1 - s0 > Math.PI ? 1 : 0) + " 1 " + pt(s1, r) + '" style="' + style + '"/>'; };
    var ticks = "", v, scale = "", fill = "";
    for (v = lo; v <= hi; v += 2) {
      var a = ang(v), big = v % 20 === 0, mid = v % 10 === 0, r1 = 50, r2 = 50 + (big ? 6.5 : mid ? 4.8 : 3);
      ticks += '<line x1="' + f1(C + r1 * Math.cos(a)) + '" y1="' + f1(C + r1 * Math.sin(a)) + '" x2="' + f1(C + r2 * Math.cos(a)) + '" y2="' + f1(C + r2 * Math.sin(a)) + '" class="' + (big ? "tk-b" : mid ? "tk-m" : "tk") + '"/>';
    }
    for (v = lo; v < hi; v += 2) scale += seg(v, v + 2.2, 47, "fill:none;stroke-width:2.6;stroke:" + stopCol(PRESS_STOPS, fr(v + 1)));
    if (p != null) {
      var top = Math.max(lo + 1, Math.min(hi, p)), n = Math.max(1, Math.ceil((top - lo) / 1.5));
      for (var k = 0; k < n; k++) {
        var u0 = lo + (top - lo) * k / n, u1 = lo + (top - lo) * Math.min(1, (k + 1.3) / n); // each piece overlaps the next, so no seams show
        fill += seg(u0, u1, R, "fill:none;stroke-width:11;stroke:" + stopCol(PRESS_STOPS, fr((u0 + u1) / 2)));
      }
    }
    var dot = p != null ? pt(ang(p), R).split(" ") : null;
    return '<svg viewBox="-2 -2 124 124" class="rn-dial" role="img" aria-label="Pressure ' + fPr(p) + " " + (S.press === "inHg" ? "inches" : "millibars") + '">' + ticks + scale +
      seg(lo, hi, R, "").replace('style=""', 'class="pg-track"') + '<g class="pg-fill">' + fill + "</g>" +
      (dot ? '<circle cx="' + dot[0] + '" cy="' + dot[1] + '" r="5.6" class="pg-dot" style="stroke:' + stopCol(PRESS_STOPS, fr(p)) + '"/>' : "") +
      '<circle cx="' + C + '" cy="' + C + '" r="30" class="dial-in"/>' +
      '<text x="' + C + '" y="' + (C + 5) + '" class="dc-v">' + fPr(p) + "</text>" +
      '<text x="' + C + '" y="' + (C + 17) + '" class="dc-s">' + (S.press === "inHg" ? "inHg" : "mb") + "</text>" +
      (change != null && Math.abs(change) >= 0.1 ? '<text x="' + C + '" y="' + (C - 12) + '" class="dc-s dc-trend">' + (change > 0 ? "▲" : "▼") + "</text>" : "") +
      '<text x="' + pt(ang(lo), 47).split(" ")[0] + '" y="' + (+pt(ang(lo), 47).split(" ")[1] + 14) + '" class="dc-e">Low</text>' +
      '<text x="' + pt(ang(hi), 47).split(" ")[0] + '" y="' + (+pt(ang(hi), 47).split(" ")[1] + 14) + '" class="dc-e">High</text></svg>';
  }
  /** The sun's path: a warm glow under the arc, the part already travelled in gold, the rest dotted, and the sun with a soft halo. */
  function sunArc(sr, ss, now) {
    var W = 140, Hh = 70, x0 = 12, x1 = W - 12, y0 = 60, top = 12;
    var f = sr && ss ? (now - sr) / (ss - sr) : null;
    var px = function (q) { return x0 + (x1 - x0) * q; }, py = function (q) { return y0 - (y0 - top) * Math.sin(Math.PI * q); };
    var line = function (q1) { return Array.apply(null, Array(33)).map(function (_, i) { var q = q1 * i / 32; return "L" + f1(px(q)) + " " + f1(py(q)); }).join(" "); };
    var path = "M" + x0 + " " + y0 + " " + line(1);
    var fc = f == null ? 0 : Math.max(0, Math.min(1, f));
    var done = fc > 0 ? "M" + x0 + " " + y0 + " " + line(fc) : "";
    var area = fc > 0 ? done + " L" + f1(px(fc)) + " " + y0 + "Z" : "";
    var up = f != null && f >= 0 && f <= 1;
    var sun = up ? '<circle cx="' + f1(px(f)) + '" cy="' + f1(py(f)) + '" r="11" fill="url(#sjHalo)"/><circle cx="' + f1(px(f)) + '" cy="' + f1(py(f)) + '" r="5.5" class="sa-sun"/>' : "";
    return '<svg viewBox="0 0 ' + W + " " + Hh + '" class="rn-arc" aria-hidden="true"><defs>' +
      '<linearGradient id="sjDay" x1="0" y1="' + top + '" x2="0" y2="' + y0 + '" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ffd54a" stop-opacity="0.42"/><stop offset="1" stop-color="#ff9d4a" stop-opacity="0.04"/></linearGradient>' +
      '<linearGradient id="sjArc" x1="' + x0 + '" y1="0" x2="' + x1 + '" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="#ff9e57"/><stop offset="0.5" stop-color="#ffe066"/><stop offset="1" stop-color="#ff8a5c"/></linearGradient>' +
      '<radialGradient id="sjHalo"><stop offset="0.3" stop-color="#fff3b0" stop-opacity="0.9"/><stop offset="1" stop-color="#ffd54a" stop-opacity="0"/></radialGradient></defs>' +
      (area ? '<path d="' + area + '" fill="url(#sjDay)"/>' : "") + '<path d="' + path + '" class="sa-path"/>' + (done ? '<path d="' + done + '" class="sa-done" stroke="url(#sjArc)"/>' : "") +
      '<line x1="4" y1="' + y0 + '" x2="' + (W - 4) + '" y2="' + y0 + '" class="sa-hz"/>' +
      [x0, x1].map(function (x) { return '<circle cx="' + x + '" cy="' + y0 + '" r="2.2" class="sa-end"/>'; }).join("") + sun + "</svg>";
  }
  /** The value at time t from Open-Meteo's own hourly blend (yesterday included). */
  function astroAt(R, key, t) {
    var h = R.astroH; if (!h || !h.time || !h[key]) return null;
    var best = null, bd = 5400;
    h.time.forEach(function (x, i) { var d = Math.abs(x - t); if (d < bd && h[key][i] != null) { bd = d; best = h[key][i]; } });
    return best;
  }
  function visF(m) { return (Math.log(Math.max(100, m)) - Math.log(100)) / (Math.log(40000) - Math.log(100)); }
  function renderDetails(R, H, Hn) {
    var now = Date.now() / 1000, ci = R.hours.indexOf(H), out = "";
    // UV
    var U_ = R.uv || [], today = R.days[0].date, uvNow = null, restMax = null, restAt = null, tmrMax = null;
    if (U_.length) {
      var curr = U_.reduce(function (a, x) { return Math.abs(x.t - 1800 - now) < Math.abs(a.t - 1800 - now) ? x : a; }, U_[0]);
      uvNow = isDayAt(now) ? curr.uv || 0 : 0;
      U_.forEach(function (x) {
        var d = localDate(x.t - 1800);
        if (d === today && x.t - 1800 > now && x.uv != null && (restMax == null || x.uv > restMax)) { restMax = x.uv; restAt = x.t - 1800; }
        if (R.days[1] && d === R.days[1].date && x.uv != null) tmrMax = Math.max(tmrMax || 0, x.uv);
      });
      var lvl = E.uvLevel(uvNow), say;
      if (!isDayAt(now)) say = tmrMax != null ? "Tomorrow up to " + uvTxt(tmrMax) + " (" + E.uvLevel(tmrMax).toLowerCase() + ")" : "None until morning";
      else if (restMax != null && E.uvLevel(restMax) !== lvl && restMax > uvNow) say = "Up to " + uvTxt(restMax) + " around " + hhmm(restAt);
      else say = lvl + " rest of day";
      out += rnTile("uv", "UV index", say, '<div class="rn-big">' + lvl + "</div>" + rnBar(Math.min(uvNow, 11) / 11, UV_STOPS, ["Low", "Extreme"], uvTxt(uvNow), [3 / 11, 6 / 11, 8 / 11]));
    }
    // humidity, compared with this time yesterday
    if (H.humidity != null) {
      var y = astroAt(R, "relative_humidity_2m", H.t - 86400), hs;
      if (y != null) { var dh = H.humidity - y; hs = Math.abs(dh) <= 5 ? "Similar to yesterday" : dh > 0 ? "Higher than yesterday" : "Lower than yesterday"; }
      else hs = H.humidity >= 90 ? "Very humid" : H.humidity >= 70 ? "Humid" : H.humidity >= 40 ? "Comfortable" : "Dry air";
      out += rnTile("hum", "Humidity", hs, '<div class="rn-big">' + Math.round(H.humidity) + "%</div>" + rnBar(H.humidity / 100, HUM_STOPS, ["Dry", "Humid"]));
    }
    // wind
    if (H.wind != null) {
      var ws = beaufort(H.wind);
      ws += H.gust != null && H.gust - H.wind >= 10 ? '<span class="rn-sub">Gusts up to ' + fW(H.gust) + "</span>" : "";
      out += rnTile("wind", "Wind", ws, windDial(H));
    }
    // dew point
    if (H.dew != null) {
      // how muggy it feels goes by the dew point itself; how close the air is to mist goes by the gap to the temperature
      var dw = H.dew, gap = H.temp != null ? H.temp - dw : null;
      var ds = dw < 0 ? "Very low dew point" : dw < 10 ? "Low dew point" : dw < 13 ? "Comfortable" : dw < 16 ? "A little humid" : dw < 18 ? "Muggy" : dw < 21 ? "Very muggy" : "Oppressive";
      if (gap != null && gap <= 1 && (H.humidity == null || H.humidity >= 94)) ds = "Near the temperature: mist or fog is likely";
      else if (gap != null) ds += '<span class="rn-sub">' + Math.round(cT(H.temp) - cT(dw)) + "° below the temperature</span>";
      out += rnTile("dew", "Dew point", ds, '<div class="rn-big">' + fT(dw) + "</div>" + rnBar((dw + 10) / 35, DEW_STOPS, ["Dry", "Muggy"], null, [20 / 35, 26 / 35]));
    }
    // pressure, with the Met Office's words for how fast it changed over the last 3 hours
    if (H.pressure != null) {
      var before = ci >= 3 && R.hours[ci - 3].pressure != null ? R.hours[ci - 3].pressure : astroAt(R, "pressure_msl", H.t - 10800), ch = null, ps;
      var nowP = H.pressure;
      if (before != null) {
        ch = nowP - before;
        var a = Math.abs(ch), dir = ch > 0 ? "Rising" : "Falling";
        ps = a < 0.1 ? "Steady" : a <= 1.5 ? dir + " slowly" : a <= 3.5 ? dir : a <= 6 ? dir + " quickly" : dir + " very rapidly";
      } else ps = nowP < 1000 ? "Low pressure" : nowP > 1020 ? "High pressure" : "Near average";
      out += rnTile("press", "Pressure", ps, pressGauge(nowP, ch));
    }
    // visibility, Met Office bands
    if (H.vis != null) {
      var v = H.vis, vs = v < 1000 ? "Very poor: fog" : v < 4000 ? "Poor visibility" : v < 10000 ? "Moderate visibility" : v < 20000 ? "Good visibility" : v < 40000 ? "Very good visibility" : "Excellent visibility";
      out += rnTile("vis", "Visibility", vs, '<div class="rn-big">' + fD(v) + "</div>" + rnBar(visF(v), VIS_STOPS, ["Fog", "Clear"], null, [visF(1000), visF(4000), visF(10000), visF(20000)]));
    }
    // sunrise and sunset
    var a = R.astro, sr = null, ss = null, dl = null;
    if (a && a.time) a.time.forEach(function (t, i) { if (localDate(t + 43200) === today) { sr = a.sunrise[i]; ss = a.sunset[i]; dl = a.daylight_duration ? a.daylight_duration[i] : null; } });
    if (sr && ss) {
      var sus = now < sr ? "Sunrise at " + hhmm(sr) : now < ss ? "Sunset at " + hhmm(ss) : "Sun has set";
      out += rnTile("sun", "Sun", sus + (dl ? '<span class="rn-sub">' + Math.floor(dl / 3600) + " h " + Math.round(dl % 3600 / 60) + " min of daylight</span>" : ""),
        sunArc(sr, ss, now) + '<div class="rn-times"><span>' + hhmm(sr) + "</span><span>" + hhmm(ss) + "</span></div>");
    }
    // cloud
    if (H.cloud != null) {
      var c = H.cloud, cs = c < 10 ? "Clear sky" : c < 40 ? "A few clouds" : c < 75 ? "Partly cloudy" : c < 95 ? "Mostly cloudy" : "Overcast";
      out += rnTile("cloud", "Cloud cover", cs, '<div class="rn-big">' + Math.round(c) + "%</div>" + rnBar(c / 100, CLOUD_STOPS, ["Clear", "Overcast"]));
    }
    $("details").innerHTML = out;
  }

  function drawCharts() {
    var R = state.result; if (!R) return;
    var ci = currentIndex(R.hours), hours = R.hours.slice(ci, ci + 49);
    var tipHtml = function (H) {
      return "<b>" + dayShort(H.t) + " " + hhmm(H.t) + "</b><br>" + fT(H.temp) + " (models " + fT(H.tempMin) + " to " + fT(H.tempMax) + ")<br>Rain " + fP(H.pop) + (H.precip >= 0.05 ? ", " + fR(H.precip) : "") + "<br>" + H.confLabel + " confidence";
    };
    C.draw($("tempChart"), { hours: hours, kind: "temp", height: 180, conv: cT, fmtDay: dayShort, tip: tipHtml, nowT: Date.now() / 1000, label: "Temperature for the next 48 hours" });
    C.draw($("rainChart"), { hours: hours, kind: "rain", height: 100, conv: cT, fmtDay: dayShort, tip: tipHtml, nowT: Date.now() / 1000, label: "Chance of rain for the next 48 hours" });
  }

  // the main screen shows 5 days; "Next 16 days" opens the whole run
  function renderDaily(R) { $("daily").innerHTML = dayRows(R, 5, false); }
  function dayRows(R, count, withYesterday) {
    var y = withYesterday ? yesterday(R) : null, rows = "";
    if (y && y.max != null) {
      rows += '<div class="day past" role="listitem"><span class="d-name">Yesterday</span><span class="d-rain">' + (y.pop != null ? I.UI.umbrella + fP(y.pop) : "") + "</span>" +
        I.icon(y.code, true, 30) + '<span class="d-gap"></span><span class="d-hi">' + fT(y.max) + '</span><span class="d-lo">' + fT(y.min) + '</span><span class="d-conf"></span></div>';
    }
    rows += R.days.slice(0, count).map(function (d, i) {
      return '<button class="day" role="listitem" type="button" data-day="' + i + '" aria-label="' + esc(dayName(d.date, i) + ": " + I.words(d.code, true) + ", night " + I.words(d.nightCode, false) + ", high " + fT(d.max) + ", low " + fT(d.min) + ", rain " + fP(d.pop)) + '">' +
        '<span class="d-name">' + dayName(d.date, i) + "</span>" +
        '<span class="d-rain' + (d.pop >= 50 ? " wet" : d.pop < 15 ? " dim" : "") + '">' + I.UI.umbrella + fP(d.pop) + "</span>" +
        I.icon(d.code, true, 30) + (d.nightCode != null ? I.icon(d.nightCode, false, 30) : '<span class="d-gap"></span>') +
        '<span class="d-hi">' + fT(d.max) + '</span><span class="d-lo">' + fT(d.min) + "</span>" +
        '<span class="d-conf conf-' + d.confLabel.toLowerCase() + '" title="' + d.confLabel + ' confidence"></span></button>';
    }).join("");
    return rows;
  }
  function showAllDays() {
    var R = state.result; if (!R) return;
    openSheet(R.days.length + "-day forecast", '<div class="days" id="allDays" role="list">' + dayRows(R, R.days.length, true) + "</div>", function () {
      $("allDays").addEventListener("click", function (e) { var b = e.target.closest("[data-day]"); if (b) showDay(+b.dataset.day, true); });
    });
  }

  // ---------- UV ----------
  var SKIN = [
    ["I", "Always burns, never tans", "#f6dccb"], ["II", "Usually burns, tans a little", "#ebc3a4"], ["III", "Sometimes burns, tans evenly", "#d4a07a"],
    ["IV", "Rarely burns, tans easily", "#b07a52"], ["V", "Very rarely burns, brown skin", "#7e5336"], ["VI", "Never burns, dark brown or black skin", "#4a2f20"]];
  var UVCOL = function (u) { var r = Math.round(u); return r <= 2 ? "#4cc46a" : r <= 5 ? "#f4d03f" : r <= 7 ? "#f39c3c" : r <= 10 ? "#e5533d" : "#a35ad8"; };
  var uvDay = 0;
  function renderUV(R) {
    var U_ = R.uv || [];
    $("uvCard").hidden = !U_.length;
    if (!U_.length) return;
    var now = Date.now() / 1000, days = {};
    U_.forEach(function (x) { var d = localDate(x.t - 1800); (days[d] = days[d] || []).push(x); }); // UV is the mean of the hour before
    var dates = Object.keys(days).sort().filter(function (d) { return d >= R.days[0].date; });
    var curr = U_.reduce(function (a, x) { return Math.abs(x.t - 1800 - now) < Math.abs(a.t - 1800 - now) ? x : a; }, U_[0]);
    var uvNow = isDayAt(now) ? curr.uv || 0 : 0;
    var showDate = dates[Math.min(uvDay, dates.length - 1)] || dates[0];
    var list = (days[showDate] || []).filter(function (x) { return x.uv != null; });
    var peak = list.reduce(function (a, x) { return x.uv > a.uv ? x : a; }, list[0] || { uv: 0, t: now });
    var strong = list.filter(function (x) { return x.uv >= 2.5; }), vitD = list.filter(function (x) { return x.uv >= 3; });
    var span = function (a) { return hhmm(a[0].t - 3600) + " to " + hhmm(a[a.length - 1].t); };
    var lvl = E.uvLevel(uvNow);
    // gauge: three quarters of a circle, coloured by the WHO bands, with today's value marked
    var ang = function (u) { return (-225 + Math.min(11, u) / 11 * 270) * Math.PI / 180; };
    var arc = function (u0, u1, col) {
      var r = 44, a0 = ang(u0), a1 = ang(u1), x0 = 54 + r * Math.cos(a0), y0 = 54 + r * Math.sin(a0), x1 = 54 + r * Math.cos(a1), y1 = 54 + r * Math.sin(a1);
      return '<path d="M' + x0.toFixed(1) + " " + y0.toFixed(1) + "A" + r + " " + r + " 0 " + (a1 - a0 > Math.PI ? 1 : 0) + " 1 " + x1.toFixed(1) + " " + y1.toFixed(1) + '" stroke="' + col + '" class="uv-arc"/>';
    };
    var mk = ang(uvNow), gauge = '<svg viewBox="0 0 108 100" class="uv-gauge" aria-hidden="true">' + arc(0, 2.5, "#4cc46a") + arc(2.6, 5.5, "#f4d03f") + arc(5.6, 7.5, "#f39c3c") + arc(7.6, 10.5, "#e5533d") + arc(10.6, 11, "#a35ad8") +
      '<circle cx="' + (54 + 44 * Math.cos(mk)).toFixed(1) + '" cy="' + (54 + 44 * Math.sin(mk)).toFixed(1) + '" r="6" class="uv-mark"/>' +
      '<text x="54" y="58" class="uv-num">' + uvTxt(uvNow) + '</text><text x="54" y="76" class="uv-lvl">' + lvl + "</text></svg>";
    var skin = S.skin || 2, burn = E.burnMinutes(uvNow, skin), peakBurn = E.burnMinutes(peak.uv, skin);
    var dayWord = showDate === R.days[0].date ? "today" : dayName(showDate, R.days.findIndex(function (d) { return d.date === showDate; })).toLowerCase();
    var facts =
      '<div class="uv-line"><b>Peak ' + uvTxt(peak.uv) + " (" + E.uvLevel(peak.uv).toLowerCase() + ")</b> around " + hhmm(peak.t - 1800) + " " + esc(dayWord) + ".</div>" +
      '<div class="uv-line">' + (strong.length ? "Protect your skin from " + span(strong) + ": shade, a hat and SPF 30+." : "No sun protection needed " + esc(dayWord) + " (UV stays low).") + "</div>" +
      '<div class="uv-line">Burn time, skin type ' + SKIN[skin - 1][0] + ": " + (showDate === R.days[0].date ? (burn ? "<b>about " + roundMin(burn) + "</b> right now" : "<b>no risk</b> right now") + (peakBurn && peak.t > now ? ", about " + roundMin(peakBurn) + " at the peak" : "") : peakBurn ? "about " + roundMin(peakBurn) + " at the peak" : "no risk") + ".</div>";
    var vit = vitD.length ? "Vitamin D: UV is strong enough from about " + span(vitD) + "." : "UV is too weak to make vitamin D " + esc(dayWord) + ".";
    // the day's hourly UV as small bars
    var dayList = (days[showDate] || []).filter(function (x) { var h = +hh(x.t - 1800); return h >= 6 && h <= 20; });
    var maxU = Math.max(3, dayList.reduce(function (a, x) { return Math.max(a, x.uv || 0, x.clear || 0); }, 0));
    var UW = Math.max(260, Math.round($("uv").clientWidth || 300)), bw = UW / Math.max(1, dayList.length);
    var bars = '<svg viewBox="0 0 ' + UW + ' 74" width="' + UW + '" height="74" class="uv-bars" aria-hidden="true">' + dayList.map(function (x, i) {
      var hc = (x.clear || 0) / maxU * 50, hu = (x.uv || 0) / maxU * 50, X = i * bw;
      return '<rect x="' + (X + 2).toFixed(1) + '" y="' + (56 - hc).toFixed(1) + '" width="' + (bw - 4).toFixed(1) + '" height="' + Math.max(0, hc).toFixed(1) + '" class="uv-clear" rx="2"/>' +
        '<rect x="' + (X + 2).toFixed(1) + '" y="' + (56 - hu).toFixed(1) + '" width="' + (bw - 4).toFixed(1) + '" height="' + Math.max(1.5, hu).toFixed(1) + '" fill="' + UVCOL(x.uv || 0) + '" rx="2"/>' +
        (i % 3 === 0 ? '<text x="' + (X + bw / 2).toFixed(1) + '" y="70" class="uv-t">' + hh(x.t - 1800) + "</text>" : "") +
        (x === peak ? '<text x="' + (X + bw / 2).toFixed(1) + '" y="' + (52 - hu).toFixed(1) + '" class="uv-pk">' + uvTxt(x.uv) + "</text>" : "");
    }).join("") + "</svg>";
    var tabs = dates.slice(0, 4).map(function (d, i) {
      var mx = (days[d] || []).reduce(function (a, x) { return Math.max(a, x.uv || 0); }, 0);
      return '<button type="button" class="uv-tab' + (d === showDate ? " on" : "") + '" data-uvday="' + i + '"><span>' + (i === 0 ? "Today" : i === 1 ? "Tomorrow" : wkday(dateOf(d))) + '</span><b style="color:' + UVCOL(mx) + '">' + uvTxt(mx) + "</b></button>";
    }).join("");
    $("uv").innerHTML = '<div class="uv-top">' + gauge + '<div class="uv-facts">' + facts + "</div></div>" +
      '<div class="uv-tabs">' + tabs + "</div>" + bars + '<p class="note">' + vit + "</p>";
  }
  // skin type now lives in Settings
  function skinPicker() {
    var skin = S.skin || 2;
    return '<div class="skins" id="skins">' + SKIN.map(function (s, i) { return '<button type="button" class="skin' + (skin === i + 1 ? " on" : "") + '" data-skin="' + (i + 1) + '" aria-pressed="' + (skin === i + 1) + '" aria-label="Skin type ' + s[0] + ": " + s[1] + '"><i style="background:' + s[2] + '"></i>' + s[0] + "</button>"; }).join("") +
      '</div><p class="note" id="skinWords"><b>Type ' + SKIN[skin - 1][0] + ":</b> " + esc(SKIN[skin - 1][1]) + ".</p>";
  }
  function uvTxt(u) { return u == null ? "–" : u < 2.95 ? (Math.round(u * 10) / 10).toFixed(1).replace(/\.0$/, "") : String(Math.round(u)); }
  function roundMin(m) {
    if (m >= 120) return Math.round(m / 60) + " hours";
    if (m >= 60) { var r = Math.round((m - 60) / 5) * 5; return "1 hour" + (r ? " " + r + " min" : ""); }
    return Math.max(5, Math.round(m / 5) * 5) + " min";
  }
  
  function partWords(n, kind) {
    if (kind === "temp") return n >= 75 ? "Models agree closely on temperature" : n >= 50 ? "Models differ by a degree or two on temperature" : "Models disagree on temperature by several degrees";
    if (kind === "rain") return n >= 75 ? "Clear signal on rain" : n >= 50 ? "Rain is fairly clear-cut" : "Rain is a toss-up: some models have it, some don't";
    return n >= 75 ? "Wind well agreed" : n >= 50 ? "Some spread on wind" : "Big spread on wind";
  }
  function bar(n) { return '<span class="pbar"><span style="width:' + n + '%"></span></span>'; }

  function confidenceHtml(R, H) {
    var d0 = R.days[0], d1 = R.days[1];
    var rows = [["Right now", H], ["Today", d0]].concat(d1 ? [["Tomorrow", d1]] : []).map(function (x) {
      var o = x[1];
      return '<div class="conf-row"><div class="conf-row-head"><b>' + x[0] + "</b>" + confBadge(o.confLabel, o.conf) + "</div>" +
        '<div class="conf-parts">' +
        "<div>" + bar(o.confParts.temp) + "<span>" + partWords(o.confParts.temp, "temp") + "</span></div>" +
        "<div>" + bar(o.confParts.rain) + "<span>" + partWords(o.confParts.rain, "rain") + "</span></div>" +
        "<div>" + bar(o.confParts.wind) + "<span>" + partWords(o.confParts.wind, "wind") + "</span></div>" +
        "</div></div>";
    }).join("");
    var drop = Object.keys(H.dropped);
    var dropText = drop.length ? "Left out right now as too far from the rest: " + drop.map(function (id) { return esc(M.byId[id].name); }).join(", ") + "." : "No source is far enough from the rest to be left out right now.";
    var fall = R.days.findIndex(function (d) { return d.conf < 45; });
    return rows + '<p class="note">' + dropText + "</p>" +
      '<p class="note">' + (fall > 0 ? "Confidence drops to low from " + dayName(R.days[fall].date, fall) + ": treat the forecast after that as a rough guide." : "No day in the forecast falls to low confidence.") + "</p>";
  }

  function juryHtml(R, H) {
    var now = Date.now() / 1000, members = {};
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
      } else if (meta.needsKey && !S[meta.needsKey]) { status = "Add a free key in Settings"; cls = "off"; }
      else if (meta.box && state.where && !M.covers(meta, state.where.lat, state.where.lon)) { status = "Doesn't cover this area"; cls = "off"; }
      else if (meta.native && !Native) { status = "Android app only"; cls = "off"; }
      else if (meta.needsKey) { var ks = Share.status(meta.id === "metoffice_blended" ? "blend" : "spot"); status = ks.error ? "Not answering: " + ks.error : "Not answering"; cls = "off"; }
      else if (meta.id === "dwd_mosmix") { status = has("kmz") ? "No weather station near enough" : "Needs the newest app"; cls = "off"; }
      else if (meta.regional) { status = "Doesn't cover this area"; cls = "off"; }
      else { status = "No data at the moment"; cls = "off"; }
      return { meta: meta, status: status, cls: cls, val: val, until: until, order: cls === "off" ? 2 : cls === "out" ? 1 : 0 };
    });
    rows.sort(function (a, b) { return a.order - b.order || b.meta.weight - a.meta.weight; });
    var n = rows.filter(function (r) { return r.cls !== "off"; }).length;
    return '<p class="note">' + n + " of " + rows.length + " sources answered for " + esc((state.where && state.where.name) || "this place") + ". " + H.agree + " of " + H.n + " agree within 1° right now. Tap one for details.</p>" +
      '<div id="sources">' + rows.map(function (r) {
      return '<button class="src src-' + r.cls + '" type="button" data-src="' + r.meta.id + '">' +
        '<span class="src-main"><span class="src-name">' + esc(r.meta.name) + '</span><span class="src-org">' + esc(r.meta.org) + "</span></span>" +
        '<span class="src-side"><span class="src-val">' + r.val + '</span><span class="src-status">' + esc(r.status) + (r.until ? " · " + r.until : "") + "</span></span></button>";
    }).join("") + "</div>";
  }

  function juryCount(R) { return R.members.filter(function (m) { return m.ok; }).length + " of " + M.all.length + " answered"; }
  function credits() {
    return 'Forecast data: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Weather data by Open-Meteo.com</a> (CC BY 4.0), from ECMWF, Google DeepMind, the Met Office, DWD, Météo-France, KNMI, DMI, MeteoSwiss, ItaliaMeteo, GeoSphere Austria, CHMI, NOAA, Environment Canada, JMA, CMA and others. ' +
      "UV also from the Copernicus Atmosphere Monitoring Service (CAMS)." +
      (Native ? ' Post-processed forecast from <a href="https://api.met.no/" target="_blank" rel="noopener">MET Norway</a> (CC BY 4.0).' : "") +
      (Native ? ' Station forecast from <a href="https://opendata.dwd.de/" target="_blank" rel="noopener">Deutscher Wetterdienst</a> (DWD MOSMIX, height adjusted).' : "") +
      (S.moKey || S.bpfKey ? " Contains Met Office data." : "") +
      ' Place names: <a href="https://www.bigdatacloud.com/" target="_blank" rel="noopener">BigDataCloud</a> and <a href="https://www.geonames.org/" target="_blank" rel="noopener">GeoNames</a>.' +
      ' Postcodes: <a href="https://postcodes.io/" target="_blank" rel="noopener">postcodes.io</a>. Contains Ordnance Survey data © Crown copyright and database right, Royal Mail data © Royal Mail copyright and database right, and National Statistics and NRS data © Crown copyright and database right.';
  }

  // ---------- sheets ----------
  function openSheet(title, html, after) {
    $("sheetTitle").textContent = title;
    $("sheetContent").innerHTML = html;
    $("sheetContent").scrollTop = 0;
    $("sheet").hidden = false;
    document.body.classList.add("noscroll");
    if (after) after();
  }
  // a "Back" link for sheets opened from another sheet
  function backLink(label) { return '<button type="button" class="link back" id="sheetBack">‹ ' + esc(label) + "</button>"; }
  function onBack(fn) { var b = $("sheetBack"); if (b) b.addEventListener("click", fn); }
  function closeSheet() { $("sheet").hidden = true; $("tip").hidden = true; document.body.classList.remove("noscroll"); }

  function modelTable(rows, cols) { // a row can carry a picture and a line of words under its name (1.18)
    return '<table class="mtable"><thead><tr><th>Source</th>' + cols.map(function (c) { return "<th>" + c.h + "</th>"; }).join("") + "</tr></thead><tbody>" +
      rows.map(function (r) {
        return "<tr>" + (r.pic ? '<td class="says"><div>' + r.pic + "<span>" + esc(r.name) + '<span class="says-w">' + esc(r.words) + "</span></span></div></td>" : "<td>" + esc(r.name) + "</td>") + cols.map(function (c) {
          var v = r[c.k], out = r[c.out];
          return '<td class="' + (out ? "dropped" : "") + '">' + (v == null ? "–" : c.f(v)) + (out ? ' <span class="tag">left out</span>' : "") + "</td>";
        }).join("") + "</tr>";
      }).join("") + "</tbody></table>";
  }

  // 1.17: the day and the night after it side by side; tapping one shows what each source says about it
  function showDay(i, fromAll) {
    var R = state.result, d = R.days[i], parts = [["day", "Day"], ["night", "Night"]].filter(function (p) { return d[p[0]]; }), ai = aiOn();
    if (!parts.length) return;
    var sel = parts[0][0] === "day" && d.day.over && d.night ? "night" : parts[0][0];
    var html = '<div class="dn" role="tablist" aria-label="Day or night">' + parts.map(function (p) {
      var o = d[p[0]];
      return '<button type="button" role="tab" class="dn-card" id="dn-' + p[0] + '" data-part="' + p[0] + '" aria-controls="dnBody">' +
        '<span class="dn-head"><b>' + p[1] + '</b><span class="dn-time">' + hhmm(o.from) + " to " + hhmm(o.to) + "</span></span>" +
        dayPicture(o, p[0] === "day", ai) +
        "<span>High " + fT(o.max) + " · Low " + fT(o.min) + "</span><span>Rain " + fP(o.pop) + (o.precip != null ? ", " + fR(o.precip) : "") + "</span>" +
        (o.gust != null ? "<span>Gusts up to " + fW(o.gust) + "</span>" : "") + confBadge(o.confLabel, o.conf) + "</button>";
    }).join("") + '</div><p class="note">Whole day, midnight to midnight: high ' + fT(d.max) + ", low " + fT(d.min) + ", rain " + fP(d.pop) + '.</p><div id="dnBody" role="tabpanel"></div>';
    function pick(which) {
      sel = which;
      parts.forEach(function (p) { var b = $("dn-" + p[0]), on = p[0] === sel; b.classList.toggle("on", on); b.setAttribute("aria-selected", on ? "true" : "false"); });
      $("dnBody").setAttribute("aria-labelledby", "dn-" + sel);
      if (ai) dayGraphs($("dnBody"), R, d[sel], sel); else $("dnBody").innerHTML = partDetails(d[sel], sel);
    }
    openSheet(dayLong(d.date), (fromAll ? backLink("All days") : "") + html, function () {
      onBack(showAllDays);
      parts.forEach(function (p) { $("dn-" + p[0]).addEventListener("click", function () { pick(p[0]); }); });
      pick(sel);
    });
  }
  /*
   * 1.18 (Jac: show what each source expects, not one word at the top when they disagree). When at least two thirds of the sources
   * expect the same weather the card names it; otherwise it shows both pictures and says "Rain or cloudy". Under it, how many
   * sources expect what. Sources without a rain figure (the ensemble means) are not counted.
   */
  var KIND_OF = { thunder: "thunder", snow: "snow", freezing: "rain", showers: "rain", rain: "rain", drizzle: "rain", fog: "fog" };
  function wx(code, day) { return code === 1 && day ? "Mostly sunny" : I.words(code, day); }
  function kindWord(k, day) { return { thunder: "Thunder", snow: "Snow", rain: "Rain", fog: "Fog", cloud: "Cloudy", part: "Partly cloudy", clear: day ? "Sunny" : "Clear", dry: "Dry" }[k]; }
  function sayIcon(code, day, size) { return code == null ? '<span class="says-no" style="width:' + size + 'px">–</span>' : I.icon(code, day, size); } // no picture where a source gives no cloud
  function dayPicture(o, day, own) { // own: only the forecast's own picture, without what each source says (1.23, the server setting)
    var sp = o.split, k = sp.kinds, one = '<span class="dn-pic">' + I.icon(o.code, day, 48) + "<b>" + esc(wx(o.code, day)) + "</b></span>";
    if (own || !k.length) return one;
    if (sp.agree) {
      var own = KIND_OF[E.group(o.code)] || (o.code === 3 ? "cloud" : o.code === 2 ? "part" : "clear");
      if (own !== k[0].kind && k[0].kind !== "dry") one = '<span class="dn-pic">' + I.icon(k[0].code, day, 48) + "<b>" + esc(wx(k[0].code, day)) + "</b></span>";
    } else {
      one = '<span class="dn-pic two">' + k.slice(0, 2).map(function (x) { return x.code == null ? "" : I.icon(x.code, day, 40); }).join("") + "<b>" + kindWord(k[0].kind, day) + " or " + kindWord(k[1].kind, day).toLowerCase() + "</b></span>";
    }
    function row(pic, word, n, of) { return '<span class="dn-say">' + pic + "<span>" + word + "</span><b>" + n + '<i> of ' + of + "</i></b></span>"; }
    return one + '<span class="dn-says">' + k.map(function (x) { return row(sayIcon(x.code, day, 22), x.kind === "part" ? "Part cloudy" : kindWord(x.kind, day), x.n, sp.n); }).join("") +
      (sp.windy ? row(I.UI.wind, "Windy", sp.windy, sp.windN) : "") + "</span>";
  }
  /** One source's weather in words, for the list. */
  function sayWords(v, day) {
    var w = v.kind == null ? "No weather given" : v.kind === "dry" ? "Dry, no cloud figure" : v.sky ? { fog: "Fog", cloud: "Cloudy sky", part: "Partly cloudy sky", clear: "Clear sky" }[v.kind] + ", no rain figure"
      : v.unsure ? "Probably snow" : wx(v.code, day) + (v.some ? ", some snow" : "");
    return w + (v.windy ? (v.sky ? ". Windy" : ", windy") : "");
  }
  function partDetails(o, which) {
    var order = o.split.kinds.map(function (k) { return k.kind; });
    var rows = Object.keys(o.values).map(function (id) { var v = o.values[id]; return { name: M.byId[id].name, max: v.max, min: v.min, sum: v.sum, outMax: v.outMax, outMin: v.outMin, outSum: v.outSum, w: M.byId[id].weight,
      pic: '<span class="says-i' + (v.says.sky ? " sky" : "") + '">' + sayIcon(v.says.code, which !== "night", 34) + (v.says.windy ? I.UI.wind : "") + "</span>", words: sayWords(v.says, which !== "night"), at: v.says.sky || !v.says.kind ? 99 : order.indexOf(v.says.kind) }; })
      .sort(function (a, b) { return a.at - b.at || b.w - a.w; }); // the same weather together, most votes first
    return '<h3 class="dn-title">' + { day: "Day", night: "Night", all: "All day" }[which] + ", every source</h3>" +
      (o.partial ? '<p class="note">Rain, wind and the picture cover only the hours still to come.</p>' : o.over ? '<p class="note">These hours have already passed.</p>' : "") +
      '<p class="note">Highs from the models kept run from ' + fT(o.maxRange[0]) + " to " + fT(o.maxRange[1]) + ", lows from " + fT(o.minRange[0]) + " to " + fT(o.minRange[1]) + ". " + o.n + " sources cover this " + (which === "all" ? "day" : which) + (o.split.n < o.n ? "; " + (o.n - o.split.n) + " of them give no rain figure, so they are not in the count above" : "") + ".</p>" +
      modelTable(rows, [{ h: "High", k: "max", out: "outMax", f: fT }, { h: "Low", k: "min", out: "outMin", f: fT }, { h: "Rain", k: "sum", out: "outSum", f: fR }]);
  }

  /*
   * 1.23 (Jac: with the server chosen the AI decides, so the day shows graphs of its forecast instead of every model). The hours are the ones the
   * rest of the app shows, so where the server has nothing yet they are the app's average, and a line says so. App models keeps the table.
   */
  var dayAgain = null; // draws the open graphs again when the screen turns
  function dayGraphs(box, R, o, which) {
    var L = R.hours.filter(function (H) { return H.t >= o.from && H.t <= o.to; }), now = Date.now() / 1000, all = which === "day" ? "all day" : "all night";
    var left = L.filter(function (H) { return H.t > now; }), todo = o.over || !left.length ? L : left; // rain and wind: the hours still to come, as on the card above
    var wet = L.filter(function (H) { return H.t > o.from; }), wetTodo = todo.filter(function (H) { return H.t > o.from; }); // rain counts for the hour before its time
    function has(k) { return L.filter(function (H) { return H[k] != null; }).length > 2; }
    function best(list, k, low) { return list.reduce(function (a, H) { return H[k] != null && (!a || (low ? H[k] < a[k] : H[k] > a[k])) ? H : a; }, null); }
    function pts(k, f) { return L.filter(function (H) { return H[k] != null; }).map(function (H) { return [H.t, f ? f(H[k]) : H[k]]; }); }
    function whole(v) { return String(Math.round(v)); }
    var at = {}; L.forEach(function (H) { at[H.t] = H; });
    var stops = L.map(function (H) { return H.t; }), main = [], more = [];
    function hourTip(f) { return function (t) { return "<b>" + hhmm(t) + "</b><br>" + f(at[t]); }; }
    function wetTip(f) { return function (t) { var H = at[t + 1800]; return "<b>" + hhmm(t - 1800) + " to " + hhmm(t + 1800) + "</b><br>" + f(H); }; }
    function wetBars(k, f) { return wet.filter(function (H) { return H[k] != null; }).map(function (H) { return [H.t - 3600, H.t, f ? f(H[k]) : H[k], "dg-bar" + (E.group(H.code) === "snow" ? " snow" : "")]; }); }
    function add(list, id, title, say, opts, key) { list.push({ id: id, title: title, say: say, opts: opts, key: key }); }
    /** "35% at 10:00 ..." for figures where both ends matter; one figure when it hardly changes. */
    function ends(k, f, close, words) {
      var hi = best(L, k), lo = best(L, k, true);
      return hi[k] - lo[k] < close ? "About " + f(hi[k]) + " " + all : words[0] + " " + f(hi[k]) + " at " + hhmm(hi.t) + ", " + words[1] + " " + f(lo[k]) + " at " + hhmm(lo.t);
    }

    // the cards above give the highs, gusts and rain in all, worked out over the whole part, so the words here only say when
    var tl = [{ pts: pts("temp", cT), cls: "one" }];
    if (has("feels")) tl.push({ pts: pts("feels", cT), cls: "two" });
    add(main, "temp", "Temperature", "Warmest at " + hhmm(best(L, "temp").t) + ", coldest at " + hhmm(best(L, "temp", true).t), { lines: tl, least: 4, height: 150, tick: function (v) { return Math.round(v) + "°"; },
      tip: hourTip(function (H) { return esc(I.words(H.code, isDayAt(H.t))) + "<br>" + fT(H.temp) + (H.feels != null ? ", feels like " + fT(H.feels) : ""); }) }, tl[1] && ["Temperature", "Feels like"]);

    var snowy = wet.some(function (H) { return E.group(H.code) === "snow"; }), fall = snowy ? "rain or snow" : "rain", pk = best(wetTodo, "pop"), mm = wetTodo.reduce(function (s, H) { return s + (H.precip || 0); }, 0), mk = best(wetTodo, "precip");
    if (has("pop") && pk) add(main, "rain", "Chance of " + fall, pk.pop < 15 ? "Little chance of " + fall + " " + all : "Most likely from " + hhmm(pk.t - 3600) + " to " + hhmm(pk.t) + ", " + fP(pk.pop),
      { bars: wetBars("pop"), lo: 0, hi: 100, step: 50, tick: function (v) { return v + "%"; }, wet: true, tip: wetTip(function (H) { return "Chance " + fP(H.pop); }) });
    if (has("precip") && mm >= 0.2 && mk) add(main, "rain", snowy ? "How much rain or snow" : "How much rain", "Most from " + hhmm(mk.t - 3600) + " to " + hhmm(mk.t),
      { bars: wetBars("precip", function (v) { return S.rain === "in" ? v / 25.4 : v; }), lo: 0, least: S.rain === "in" ? 0.04 : 1, tick: function (v) { return v === 0 ? "0" : S.rain === "in" ? v.toFixed(2) : v % 1 ? v.toFixed(1) : String(v); }, wet: true, tip: wetTip(function (H) { return fR(H.precip); }) });

    if (has("wind")) {
      var wl = [{ pts: pts("wind", cW), cls: "one" }], gk = best(todo, "gust"), wk = best(todo, "wind");
      if (has("gust")) wl.push({ pts: pts("gust", cW), cls: "two" });
      var top = gk || wk;
      add(main, "wind", "Wind, " + WU[S.wind], (gk ? "Strongest gusts" : "Strongest") + " at " + hhmm(top.t) + (top.dir != null ? ", from the " + compass(top.dir) : ""),
        { lines: wl, lo: 0, least: cW(20), height: 140, tick: whole, arrows: L.filter(function (H, i) { return i % 2 === 0 && H.dir != null; }).map(function (H) { return [H.t, H.dir + 180]; }),
          tip: hourTip(function (H) { return "Wind " + fW(H.wind) + " " + compass(H.dir) + (H.gust != null ? "<br>Gusts " + fW(H.gust) : ""); }) }, wl[1] && ["Wind", "Gusts"]);
    }
    if (has("cloud")) add(main, "cloud", "Cloud", ends("cloud", function (v) { return Math.round(v) + "%"; }, 10, ["Cloudiest", "clearest"]),
      { lines: [{ pts: pts("cloud"), cls: "one" }], area: true, lo: 0, hi: 100, step: 50, tick: function (v) { return v + "%"; }, tip: hourTip(function (H) { return Math.round(H.cloud) + "% of the sky"; }) });
    if (which === "day") {
      var uv = (R.uv || []).filter(function (u) { return u.uv != null && u.t - 3600 >= o.from && u.t <= o.to; }), ut = {}; // UV is the mean of the hour before
      uv.forEach(function (u) { ut[u.t - 1800] = u; });
      var up = uv.reduce(function (a, u) { return !a || u.uv > a.uv ? u : a; }, null);
      if (up && uv.length > 5 && up.uv >= 0.95) add(main, "uv", "UV", "Highest " + Math.round(up.uv) + " (" + E.uvLevel(up.uv).toLowerCase() + ") around " + hhmm(up.t - 1800),
        { lines: [{ pts: uv.map(function (u) { return [u.t - 1800, u.uv]; }), cls: "one" }], area: true, lo: 0, least: 3, tick: whole, stops: uv.map(function (u) { return u.t - 1800; }), tip: function (t) { return "<b>" + hhmm(t) + "</b><br>UV " + Math.round(ut[t].uv) + ", " + E.uvLevel(ut[t].uv).toLowerCase(); } });
      else if (up && uv.length > 5) add(main, "uv", "UV", "Under 1 all day", null);
    }
    if (has("humidity")) add(more, "rain", "Humidity", ends("humidity", function (v) { return Math.round(v) + "%"; }, 5, ["Highest", "lowest"]),
      { lines: [{ pts: pts("humidity"), cls: "one" }], lo: 0, hi: 100, step: 50, tick: function (v) { return v + "%"; }, tip: hourTip(function (H) { return "Humidity " + Math.round(H.humidity) + "%" + (H.dew != null ? "<br>Dew point " + fT(H.dew) : ""); }) });
    if (has("pressure")) {
      var pr = L.filter(function (H) { return H.pressure != null; }), dp = pr[pr.length - 1].pressure - pr[0].pressure, inch = S.press === "inHg", pc = function (h) { return inch ? h * 0.02953 : h; };
      add(more, "cloud", "Pressure, " + S.press, Math.abs(dp) < 1 ? "Steady at about " + fPr(pr[0].pressure) : (dp > 0 ? "Rising" : "Falling") + " from " + fPr(pr[0].pressure) + " to " + fPr(pr[pr.length - 1].pressure),
        { lines: [{ pts: pts("pressure", pc), cls: "one" }], least: inch ? 0.2 : 6, tick: function (v) { return inch ? v.toFixed(1) : whole(v); }, step: inch ? 0.1 : null, tip: hourTip(function (H) { return fPr(H.pressure) + " " + S.press; }) });
    }
    if (has("vis")) {
      var vl = best(L, "vis", true), vc = function (m) { return Math.min(S.dist === "km" ? m / 1000 : m / 1609.344, S.dist === "km" ? 40 : 25); };
      add(more, "wind", "Visibility, " + (S.dist === "km" ? "km" : "miles"), "Lowest " + fD(vl.vis) + " at " + hhmm(vl.t), { lines: [{ pts: pts("vis", vc), cls: "one" }], lo: 0, least: 4, tick: whole, tip: hourTip(function (H) { return fD(H.vis); }) });
    }

    function block(g, i, set) {
      return '<section class="dg dg-' + g.id + '"><div class="dg-head"><b>' + g.title + "</b>" + (g.key ? '<span class="dg-key"><span>' + g.key[0] + '</span><span class="two">' + g.key[1] + "</span></span>" : "") + "</div>" +
        '<p class="dg-say">' + g.say + ".</p>" + (set === "main" && i === 0 ? '<div class="dg-sky" aria-hidden="true"></div>' : "") + (g.opts ? '<div class="chart" data-g="' + set + i + '"></div>' : "") + "</section>";
    }
    box.innerHTML = '<h3 class="dn-title">' + (which === "day" ? "Day" : "Night") + ", hour by hour</h3>" +
      (o.partial ? '<p class="note">Rain, wind and the picture above cover only the hours still to come.</p>' : o.over ? '<p class="note">These hours have already passed.</p>' : "") +
      (R.ai ? "" : '<p class="note">Your server has no recent forecast for this place, so these are the app\'s own average.</p>') +
      main.map(function (g, i) { return block(g, i, "main"); }).join("") +
      (more.length ? '<details class="fold" id="dgMore"><summary>' + more.map(function (g, i) { var w = g.title.split(",")[0]; return i ? w.toLowerCase() : w; }).join(", ").replace(/, ([^,]*)$/, " and $1") + '</summary><div class="fold-body dg-more">' + more.map(function (g, i) { return block(g, i, "more"); }).join("") + "</div></details>" : "");
    function paint(set, list) {
      list.forEach(function (g, i) {
        var el = box.querySelector('[data-g="' + set + i + '"]'); if (!el) return;
        C.day(el, Object.assign({ t0: o.from, t1: o.to, height: 116, hour: hh, nowT: now, label: g.title + ". " + g.say + ".", stops: g.opts.wet ? wet.map(function (H) { return H.t - 1800; }) : stops }, g.opts));
      });
    }
    function draw() {
      paint("main", main);
      if ($("dgMore") && $("dgMore").open) paint("more", more);
      var sky = box.querySelector(".dg-sky"), w = sky.clientWidth - 50; // the pictures stand above their hours: the graph keeps 38 at the left and 12 at the right
      sky.innerHTML = L.filter(function (H) { return (H.t - o.from) % 7200 === 0; }).map(function (H) { return '<span style="left:' + (38 + (H.t - o.from) / (o.to - o.from) * w).toFixed(1) + 'px">' + I.icon(H.code, isDayAt(H.t), 28) + "</span>"; }).join("");
    }
    draw();
    dayAgain = function () { if (box.isConnected && !$("sheet").hidden) draw(); };
    if ($("dgMore")) $("dgMore").addEventListener("toggle", function () { if (this.open) paint("more", more); });
  }

  /** 1.23: what every model says about a day you pick, from Settings, whichever forecast is chosen there. */
  function showModels(i, which) {
    var R = state.result; if (!R || !R.days.length) return;
    i = Math.min(i || 0, R.days.length - 1);
    var kinds = [["all", "All day"], ["day", "Day"], ["night", "Night"]];
    openSheet("Every model", backLink("Settings") + '<div class="daypick" id="dayPick" role="group" aria-label="Which day">' + R.days.map(function (d, n) { return '<button type="button" data-n="' + n + '">' + dayName(d.date, n) + "</button>"; }).join("") + "</div>" +
      '<div class="seg" role="radiogroup" aria-label="Part of the day" id="partPick">' + kinds.map(function (k) { return '<label><input type="radio" name="mpart" value="' + k[0] + '"><span>' + k[1] + "</span></label>"; }).join("") + '</div><div id="modelDay"></div>', function () {
      onBack(function () { showSettings("models"); });
      function draw() {
        var d = R.days[i], o = which === "all" ? d : d[which];
        if (!o) { which = "all"; o = d; }
        Array.prototype.forEach.call($("dayPick").children, function (b, n) { b.setAttribute("aria-pressed", n === i ? "true" : "false"); });
        Array.prototype.forEach.call($("partPick").querySelectorAll("input"), function (r) { r.checked = r.value === which; r.disabled = r.value !== "all" && !d[r.value]; });
        $("modelDay").innerHTML = '<div class="dn-card mp-sum" style="cursor:default">' + '<span class="dn-head"><b>' + esc(dayLong(d.date)) + "</b></span>" + dayPicture(o, which !== "night") + "</div>" + partDetails(o, which);
      }
      which = which || "all"; draw();
      $("dayPick").addEventListener("click", function (e) { var b = e.target.closest("[data-n]"); if (b) { i = +b.dataset.n; draw(); } });
      $("partPick").addEventListener("change", function (e) { which = e.target.value; draw(); });
    });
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

  /** Says so when a source's forecast is for its nearest point instead of the exact place (1.19). */
  function nearNote(id) {
    var m = state.result && state.result.members.find(function (x) { return x.meta.id === id; });
    if (!m || m.near == null) return "";
    return "<p>Its area ends before this place, so this is its nearest point, " + Math.max(1, Math.round(S.dist === "mi" ? m.near / 1.609344 : m.near)) + (S.dist === "mi" ? " miles" : " km") + " away. It counts for less" + (m.near > 30 ? ", and its rain isn't used" : "") + ".</p>";
  }
  function showSource(id, fromSettings) {
    var meta = M.byId[id], R = state.result;
    var m = R && R.members.find(function (x) { return x.meta.id === id; });
    var html = "<p><b>" + esc(meta.org) + "</b><br>Resolution: " + esc(meta.res) + "</p>" +
      "<p>Starting weight " + meta.weight.toFixed(2) + (meta.hiRes ? ", counted 25% more in the first 48 hours (fine-detail model)" : "") + (meta.ai ? ", counted 10% more after 3 days (machine-learning model)" : "") + ". " +
      "Sources from the same family share their vote, so the family doesn't outvote the rest.</p>" +
      (id === "dwd_mosmix" && R && R.station ? "<p>Station: " + esc(R.station.name || R.station.id) + ", " + Math.round(S.dist === "mi" ? R.station.km / 1.609344 : R.station.km) + (S.dist === "mi" ? " miles" : " km") + " away." + (R.station.km > 30 ? " Too far for its rain to count here, so only its temperature, wind and cloud do." : "") + "</p>" : "") + nearNote(id);
    if (m && m.ok) {
      var days = R.days.filter(function (d) { return d.values[id]; });
      if (days.length) html += modelTable(days.map(function (d) { var v = d.values[id]; return { name: dayName(d.date, R.days.indexOf(d)), max: v.max, min: v.min, sum: v.sum, outMax: v.outMax, outMin: v.outMin, outSum: v.outSum }; }),
        [{ h: "High", k: "max", out: "outMax", f: fT }, { h: "Low", k: "min", out: "outMin", f: fT }, { h: "Rain", k: "sum", out: "outSum", f: fR }]).replace("<th>Source</th>", "<th>Day</th>");
    } else if (id === "metoffice_blended") {
      html += "<p>Add a free Met Office blended forecast key in Settings to include the Met Office's final forecast for sites across the UK. It has its own key, separate from the site forecast's.</p>";
    } else if (id === "dwd_mosmix") {
      html += "<p>DWD corrects this forecast with what each weather station has measured, so it is used only within 50 km of one, at a similar height" + (has("kmz") ? "" : ", and only in the newest version of the Android app") + ".</p>";
    } else if (id === "metoffice_datahub") {
      html += "<p>Add a free Met Office Weather DataHub key in Settings to include the Met Office's own site forecast. It is post-processed (blended and corrected) and is one of the best sources for the UK.</p>";
    } else if (meta.native && !Native) {
      html += "<p>MET Norway asks apps to identify themselves, which a web page can't do, so this source is used in the Android app only.</p>";
    } else {
      html += "<p>No forecast from this source for this place at the moment" + (meta.regional ? ": it only covers its own region." : ".") + "</p>";
    }
    openSheet(meta.name, (fromSettings ? backLink("Settings") : "") + html, function () { onBack(function () { showSettings("juryOpen"); }); });
  }

  // ---------- places ----------
  function showPlaces() {
    var pk = load("sj.peek", {}), canMove = S.saved.length > 1;
    var row = function (p, i) {
      var k = keyOf(p), v = pk[k], far = state.key === "gps" && state.km, town = p.gps && !far && (state.key === "gps" && state.where && state.where.name || v && v.name), code = p.gps && !far && myPostcode(), nm = p.gps ? code || town || "Where you are" : p.name;
      return '<div class="prow' + (i === S.page ? " on" : "") + '">' +
        (canMove && !p.gps ? '<button type="button" class="p-drag" data-move="' + (S.useGps ? i - 1 : i) + '" aria-label="Move ' + esc(p.name) + ", number " + (i + 1) + " of " + pages().length + '. Use the up and down arrow keys.">' + I.UI.drag + "</button>" : "") +
        '<button type="button" class="pgo" data-go="' + i + '">' +
        (canMove && !p.gps ? "" : '<span class="p-ic">' + (p.gps ? I.UI.gps : I.UI.pin) + "</span>") +
        '<span class="p-name"><b>' + esc(nm) + "</b><span class=\"sub\">" + esc(p.gps ? "Your location" + (code && town ? ", " + town : "") : p.area || "") + "</span></span>" +
        (v ? '<span class="p-wx">' + I.icon(v.code, v.day, 30) + "<b>" + fT(v.temp) + '</b><span class="sub">' + fT(v.hi) + " / " + fT(v.lo) + "</span></span>" : "") + "</button>" +
        (p.gps ? "" : '<button type="button" class="link sm" data-del="' + (S.useGps ? i - 1 : i) + '" aria-label="Remove ' + esc(p.name) + '">Remove</button>') + "</div>";
    };
    var html = '<div class="search"><input type="search" id="placeQ" placeholder="Search for a town, city or postcode" aria-label="Search for a town, city or postcode" autocomplete="off" autocorrect="off" spellcheck="false"><div id="placeResults"></div></div>' +
      '<div class="plist" id="plist">' + (pages().map(row).join("") || '<p class="note">No places yet. Search above, or turn on your location.</p>') + "</div>" +
      (canMove ? '<p class="note">Drag the three lines to change the order.' + (S.useGps ? " Where you are always stays first." : " The widget shows the first place.") + "</p>" : "") +
      '<label class="switch"><input type="checkbox" id="gpsToggle"' + (S.useGps ? " checked" : "") + "><span>Show where I am as the first place (GPS)</span></label>" +
      '<p class="note">Swipe left or right on the big temperature to move between places.</p>' +
      '<p class="note">' + esc(keptWords()) + "</p>";
    openSheet("Places", html, function () {
      var q = $("placeQ"), timer, asked = 0;
      q.addEventListener("input", function () {
        clearTimeout(timer);
        var v = q.value.trim(), mine = ++asked;
        if (v.length < 2) { $("placeResults").innerHTML = ""; return; }
        timer = setTimeout(function () {
          searchPlaces(v).then(function (r) {
            function whole(p) { return p.postcode && p.area.indexOf(p.postcode) === 0; } // a postcode leads its line; the place is saved under the town's name
            if (mine !== asked || !$("placeResults")) return; // more was typed while this was on its way
            var list = r.list;
            $("placeResults").innerHTML = list.length ? list.map(function (p, i) {
              return '<button type="button" class="result" data-res="' + i + '"><b>' + esc(whole(p) ? p.postcode : p.name) + '</b> <span class="sub">' + esc(whole(p) && p.name !== p.postcode ? p.name + p.area.slice(p.postcode.length) : p.area) + "</span></button>";
            }).join("") : '<div class="sub res-note">' + esc(r.note || "No places found.") + "</div>";
            Array.prototype.forEach.call($("placeResults").querySelectorAll("[data-res]"), function (b) {
              b.addEventListener("click", function () { addPlace(list[+b.dataset.res]); });
            });
          }).catch(function () { if (mine === asked && $("placeResults")) $("placeResults").innerHTML = '<div class="sub">Couldn\'t search just now. Check your internet connection.</div>'; });
        }, 350);
      });
      $("gpsToggle").addEventListener("change", function (e) {
        var k = page() && page().key;
        S.useGps = e.target.checked;
        S.page = Math.max(0, pages().findIndex(function (p) { return p.key === k; }));
        if (S.useGps && !k) S.page = 0;
        saveSettings(); state.key = null; showPlaces(); refresh(false);
      });
      sortable($("plist"), function (from, to, focus) {
        movePlace(from, to);
        var top = $("sheetContent").scrollTop, typed = q.value;
        showPlaces();
        $("sheetContent").scrollTop = top;
        if (typed) { $("placeQ").value = typed; $("placeQ").dispatchEvent(new Event("input")); }
        if (focus) { var h = document.querySelector('[data-move="' + to + '"]'); if (h) h.focus(); }
      });
      Array.prototype.forEach.call(document.querySelectorAll("[data-go]"), function (b) { b.addEventListener("click", function () { closeSheet(); goPage(+b.dataset.go); }); });
      Array.prototype.forEach.call(document.querySelectorAll("[data-del]"), function (b) {
        b.addEventListener("click", function () {
          var cur = page() && page().key;
          var gone = S.saved.splice(+b.dataset.del, 1)[0];
          if (gone) { var gk = keyOf(gone), kl = keptList(); delete mem[gk]; delete kl[gk]; save("sj.kept", kl); Kept.del(gk); }
          var idx = pages().findIndex(function (p) { return p.key === cur; });
          S.page = idx >= 0 ? idx : 0; saveSettings();
          if (idx < 0) { state.key = null; refresh(false); }
          drawPlace(); showPlaces();
        });
      });
    });
  }
  /** 1.22 (Jac): the saved places in your own order. Where you are stays first; the place that is open stays open. */
  function movePlace(from, to) {
    var cur = page() && page().key, first = pages()[0].key;
    S.saved.splice(to, 0, S.saved.splice(from, 1)[0]);
    S.page = Math.max(0, pages().findIndex(function (p) { return p.key === cur; }));
    saveSettings(); drawPlace();
    var pg = pages()[0];
    if (pg.key === first) return;
    // no GPS page, so another place is now the one on the widget and the watch
    if (mem[pg.key]) { save("sj.widgetWhere", mem[pg.key].where); publishWidget(build(mem[pg.key]), mem[pg.key].where); }
    else Kept.get(pg.key).then(function (c) { if (c && c.raw && isFirst(pg)) { save("sj.widgetWhere", c.where); return publishWidget(build(c), c.where, c.at); } }).catch(function () { /* the widget's own update brings it */ });
  }
  /**
   * Dragging the handles in a list of places. The row follows the finger, the others make room, and the sheet scrolls when
   * the finger is near its top or bottom. moved(from, to, byKey) is called once, when the row is let go somewhere else.
   */
  function sortable(list, moved) {
    var box = $("sheetContent"), handles = Array.prototype.slice.call(list.querySelectorAll(".p-drag")), rows = handles.map(function (h) { return h.parentNode; });
    var held = null; // the drag that is going on
    function place() { // puts every row where it belongs for the finger's position
      var d = held, r = d.at[d.from], y = d.y - d.y0 + box.scrollTop - d.scroll0;
      y = Math.max(d.at[0].top - r.top, Math.min(d.at[rows.length - 1].bottom - r.bottom, y));
      var to = d.from; // it changes places with a row once its edge is past that row's middle
      d.at.forEach(function (o, i) { var m = (o.top + o.bottom) / 2; if (i < d.from && r.top + y < m && i < to) to = i; if (i > d.from && r.bottom + y > m) to = i; });
      d.to = to;
      rows.forEach(function (el, i) {
        var s = i === d.from ? y : i > d.from && i <= to ? -(r.bottom - r.top) : i < d.from && i >= to ? r.bottom - r.top : 0;
        el.style.transform = s ? "translateY(" + s + "px)" : "";
      });
    }
    function creep() { // scrolls while the finger rests near an edge
      if (!held || !list.isConnected) return;
      var b = box.getBoundingClientRect(), up = b.top + 56 - held.y, down = held.y - (b.bottom - 72), v = up > 0 ? -up : down > 0 ? down : 0;
      if (v) { var was = box.scrollTop; box.scrollTop += Math.max(-12, Math.min(12, v / 5)); if (box.scrollTop !== was) place(); }
      requestAnimationFrame(creep);
    }
    function end(keep) {
      var d = held; if (!d) return;
      held = null;
      list.classList.remove("moving"); rows[d.from].classList.remove("held");
      rows.forEach(function (el) { el.style.transform = ""; });
      if (keep && d.to !== d.from && !$("sheet").hidden) moved(d.from, d.to, false);
    }
    handles.forEach(function (h, i) {
      h.addEventListener("pointerdown", function (e) {
        if (held || e.button) return;
        h.setPointerCapture(e.pointerId);
        held = { id: e.pointerId, from: i, to: i, y: e.clientY, y0: e.clientY, scroll0: box.scrollTop, at: rows.map(function (el) { var r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom }; }) };
        list.classList.add("moving"); rows[i].classList.add("held");
        requestAnimationFrame(creep);
      });
      h.addEventListener("pointermove", function (e) { if (held && held.id === e.pointerId) { held.y = e.clientY; place(); } });
      h.addEventListener("pointerup", function (e) { if (held && held.id === e.pointerId) end(true); });
      h.addEventListener("pointercancel", function (e) { if (held && held.id === e.pointerId) end(false); });
      h.addEventListener("contextmenu", function (e) { e.preventDefault(); }); // a long press is the start of a drag here
      h.addEventListener("keydown", function (e) {
        var to = i + (e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0);
        if (held || to === i) return;
        e.preventDefault();
        if (to >= 0 && to < rows.length) moved(i, to, true);
      });
    });
  }
  /** Places: which of them can be opened with no signal. */
  function keptWords() {
    var l = keptList(), ps = pages(), got = ps.filter(function (p) { return l[p.key]; });
    if (!ps.length) return "";
    var old = got.length ? Math.min.apply(null, got.map(function (p) { return l[p.key].at; })) : 0;
    return (got.length ? (got.length < ps.length ? got.length + " of " + ps.length + " places are" : ps.length === 1 ? "This place is" : "All " + ps.length + " places are") + " kept on this device for when there is no signal" + (got.length > 1 ? ", the oldest from " : ", from ") + clockDay(old) + ". " : "") +
      "Before a trip, add where you're going while you still have signal. For a spot with no name or postcode, type its latitude and longitude, like 57.05, -5.65.";
  }
  function addPlace(p) {
    var np = { name: p.name, area: p.area || "", lat: p.lat, lon: p.lon };
    var idx = S.saved.findIndex(function (x) { return near(x, np, p.postcode || p.spot ? 0.2 : 1); }); // a postcode is exact, so it may sit close to a saved town
    if (idx < 0) { S.saved.push(np); idx = S.saved.length - 1; }
    S.page = idx + (S.useGps ? 1 : 0); saveSettings();
    closeSheet(); state.key = null; refresh(false);
  }

  function moSummary() {
    var on = [["moKey", "spot"], ["bpfKey", "blend"]].filter(function (k) { return S[k[0]]; });
    if (!on.length) return "optional";
    return (on.some(function (k) { return Share.status(k[1]).error; }) ? "last try failed" : "on") + (Share.info().on ? ", shared" : "");
  }
  // 1.18: both Met Office keys, and one download between the phone and the tablet
  function moPanel() {
    var i = Share.info();
    function line(name, key) {
      if (!S[key]) return "";
      var c = Share.status(name);
      return '<p class="note">' + (c.full ? "Today's calls are used up. It carries on tomorrow." : c.error ? "Last try failed: " + esc(c.error) + "." : c.at ? "Last forecast " + (c.other ? "came from your other device" : "fetched by this device") + " at " + hhmm(c.at / 1000) + "." : "Not tried yet.") +
        " Calls today" + (i.on ? ", all devices" : "") + ": " + c.count + " of " + c.cap + ".</p>";
    }
    function box(id, value) { return '<input type="password" id="' + id + '" placeholder="Paste the API key" autocomplete="off" value="' + esc(value) + '">'; }
    return '<p class="note">Both keys are free from datahub.metoffice.gov.uk and stay on this device.</p>' +
      '<label class="key-l" for="moKey">Site forecast key</label><p class="note">The "Site Specific - Global Spot" plan. Used at most every 45 minutes for each place.</p>' + box("moKey", S.moKey) + line("spot", "moKey") +
      '<label class="key-l" for="bpfKey">Blended forecast key</label><p class="note">The "Blended Probabilistic Forecast" plan (UK only). Used at most every 2 hours for each place.</p>' + box("bpfKey", S.bpfKey) + line("blend", "bpfKey") +
      '<button type="button" class="btn" id="saveKey">Save keys</button>' +
      '<h4 class="key-l">One call for your phone and tablet</h4>' +
      (!canShare() ? '<p class="note">Install the newest Sky Jury app to use this.</p>'
        : i.on ? '<p class="note">' + (i.error ? "Not sharing at the moment: " + esc(i.error) + ". This device makes its own calls until it works again." : "On. Whichever device updates first makes the call, and the other one uses its answer.") + '</p><button type="button" class="btn ghost" id="shareOff">Stop sharing on this device</button>'
        : '<p class="note">The first device to update makes the call and leaves the forecast, encrypted, in a private file in your GitHub account. The other one reads it there. Use the same Met Office keys on both. Your Lab Book token works, or <a href="https://github.com/settings/tokens/new?scopes=gist&amp;description=Sky%20Jury" target="_blank" rel="noopener">make a new one</a>.</p>' +
          '<input type="password" id="shareToken" placeholder="Paste your GitHub token" autocomplete="off"><button type="button" class="btn" id="shareOn">Share between devices</button>') +
      '<p class="note" id="shareMsg" aria-live="polite"></p>';
  }

  function unitSub() { return "°" + S.temp + ", " + WU[S.wind] + ", " + S.rain; }
  function showSettings(focus) {
    function seg(name, opts) {
      return '<div class="seg" role="radiogroup">' + opts.map(function (o) {
        return '<label><input type="radio" name="' + name + '" value="' + o[0] + '"' + (S[name] === o[0] ? " checked" : "") + "><span>" + o[1] + "</span></label>";
      }).join("") + "</div>";
    }
    var R0 = state.result, H0 = R0 && R0.hours.length ? R0.hours[currentIndex(R0.hours)] : null;
    // 1.23 (Jac: neater, with drop-downs): short rows in groups; whatever takes room folds open, and each row says how things stand
    function fold(id, title, sub, body, open, subId) {
      return '<details class="fold" id="' + id + '"' + (open ? " open" : "") + "><summary>" + title + ' <span class="sub"' + (subId ? ' id="' + subId + '"' : "") + ">" + sub + '</span></summary><div class="fold-body">' + body + "</div></details>";
    }
    function go(id, title, sub) { return '<button type="button" class="set-row go" id="' + id + '"><span>' + title + '</span><span class="sub">' + sub + "</span></button>"; }
    function group(title, rows) { return (title ? '<h3 class="set-h">' + title + "</h3>" : "") + '<div class="set-g">' + rows + "</div>"; }
    var got = R0 && R0.hours.length;
    var html =
      group("", go("openPlaces", "Places", String(pages().length))) +
      group("Forecast",
        (got ? fold("confSec", "How sure is it?", H0.confLabel.toLowerCase() + " now", confidenceHtml(R0, H0), focus === "jury") +
          fold("jurySec", "The jury", juryCount(R0), juryHtml(R0, H0), focus === "juryOpen") +
          go("openModels", "Every model, day by day", "") : "") +
        '<div class="set-row" id="fromBox"><span id="serverSec">Forecast from</span>' + seg("tempFrom", [["server", "Server"], ["app", "App models"]]) + "</div>" +
        fold("aiFold", "Your server", aiSub(), '<div id="aiBox">' + aiPanel() + "</div>", false, "aiSub")) +
      group("Display",
        fold("unitSec", "Units", unitSub(), '<div id="unitBox">' +
      '<div class="unit-row"><span>Temperature</span>' + seg("temp", [["C", "°C"], ["F", "°F"]]) + "</div>" +
      '<div class="unit-row"><span>Wind</span>' + seg("wind", [["mph", "mph"], ["kmh", "km/h"], ["ms", "m/s"], ["kn", "knots"]]) + "</div>" +
      '<div class="unit-row"><span>Rain</span>' + seg("rain", [["mm", "mm"], ["in", "in"]]) + "</div>" +
      '<div class="unit-row"><span>Pressure</span>' + seg("press", [["mb", "mb"], ["inHg", "inHg"]]) + "</div>" +
      '<div class="unit-row"><span>Distance</span>' + seg("dist", [["mi", "miles"], ["km", "km"]]) + "</div></div>", false, "unitSub") +
        fold("skinSec", "Your skin type", "type " + SKIN[(S.skin || 2) - 1][0], '<p class="note">Used for the burn time under UV and sun.</p><div id="skinBox">' + skinPicker() + "</div>", false, "skinSub")) +
      group("Connections",
        fold("moSec", "Met Office forecasts", moSummary(), moPanel(), focus === "mo") +
        (Native && Native.widgetInfo ? fold("widgetSec", "Home-screen widget", "", '<div id="widgetBox"></div>', focus === "widget", "widgetSub") : "") +
        (watchInfo() ? fold("watchSec", "Garmin watch", "", '<div id="watchBox"></div>', false, "watchSub") : "")) +
      group("App",
        fold("updSec", "App updates", "", '<div id="updates"></div>', !!(U.state.newer || U.state.progress), "updSub") +
        fold("aboutSec", "About", "",
      '<p class="note">Sky Jury asks up to ' + M.all.length + " forecast sources for your exact spot, leaves out the ones far from the rest, and averages the others, giving more say to the most accurate models. With your server chosen in Settings, its AI decides the figures instead. " +
      "Confidence comes from how closely the sources agree. The next-2-hours rain uses the high-detail models that run every 15 minutes or every hour. Your location only goes to the weather services and to BigDataCloud for the place name. It also goes to postcodes.io for your postcode, and so does a postcode you search for. With sharing or your server on, it is also in the encrypted file in your own GitHub account.</p>" +
      '<p class="note credits">' + credits() + "</p>"));
    openSheet("Settings", html, function () {
      updatePanel();
      $("skinBox").addEventListener("click", function (e) {
        var b = e.target.closest("[data-skin]"); if (!b) return;
        S.skin = +b.dataset.skin; saveSettings();
        $("skinBox").innerHTML = skinPicker(); $("skinSub").textContent = "type " + SKIN[S.skin - 1][0];
        if (state.result) renderUV(state.result);
      });
      if ($("sources")) $("sources").addEventListener("click", function (e) { var b = e.target.closest("[data-src]"); if (b) showSource(b.dataset.src, true); });
      var to = $({ jury: "confSec", juryOpen: "jurySec", mo: "moSec", widget: "widgetSec" }[focus]); // the part that was asked for, open, at the top
      if ($("openModels")) $("openModels").addEventListener("click", function () { showModels(0, "all"); });
      $("openPlaces").addEventListener("click", showPlaces);
      // units save as soon as they are picked (1.8)
      $("unitBox").addEventListener("change", function (e) {
        var c = e.target; if (!c || !c.name) return;
        S[c.name] = c.value; saveSettings(); render(); $("unitSub").textContent = unitSub();
        if (state.result && isFirst(page())) publishWidget(state.result, state.where); // new units on the widget too
      });
      function storeKeys() { // a pasted key can bring spaces or line breaks with it; the keys themselves have none
        var key = $("moKey").value.replace(/\s+/g, ""), key2 = $("bpfKey").value.replace(/\s+/g, ""), c1 = key !== S.moKey, c2 = key2 !== S.bpfKey;
        S.moKey = key; S.bpfKey = key2; saveSettings();
        if (c1) Share.forget("spot");
        if (c2) Share.forget("blend");
        if (c1 || c2) { mem = {}; state.key = null; }
        return c1 || c2;
      }
      $("saveKey").addEventListener("click", function () { var changed = storeKeys(); closeSheet(); if (changed) refresh(true); });
      if ($("shareOn")) $("shareOn").addEventListener("click", function () {
        var t = $("shareToken").value.replace(/\s+/g, ""), b = $("shareOn"), msg = $("shareMsg");
        if (!t) { msg.textContent = "Paste a token first."; return; }
        b.disabled = true; msg.textContent = "Connecting…";
        Share.connect(t).then(function () { S.shareToken = t; saveSettings(); if (storeKeys()) refresh(true); showSettings("mo"); })
          .catch(function (e) { b.disabled = false; msg.textContent = friendly(e) + "."; });
      });
      function aiButtons() {
        if ($("aiTest")) $("aiTest").addEventListener("click", aiTest);
        if ($("aiOn")) $("aiOn").addEventListener("click", aiConnect);
        aiSubNow();
      }
      $("fromBox").addEventListener("change", function (e) {
        var draw = function () { if ($("aiBox") && !($("aiTest") && $("aiTest").disabled)) { $("aiBox").innerHTML = aiPanel(); aiButtons(); } };
        aiSwitch(e.target.value).then(draw); draw();
      });
      function aiConnect() {
        var t = $("aiToken").value.replace(/\s+/g, ""), b = $("aiOn"), msg = $("aiMsg");
        if (!t) { msg.textContent = "Paste a token first."; return; }
        b.disabled = true; msg.textContent = "Connecting…";
        Share.connect(t).then(function () { S.shareToken = t; saveSettings(); $("aiBox").innerHTML = aiPanel(); aiButtons(); refresh(true); })
          .catch(function (e) { b.disabled = false; msg.textContent = friendly(e) + "."; });
      }
      aiButtons();
      if ($("shareOff")) $("shareOff").addEventListener("click", function () { S.shareToken = ""; saveSettings(); Share.off(); showSettings("mo"); });
      widgetPanel();
      watchPanel();
      if (to) $("sheetContent").scrollTop += to.getBoundingClientRect().top - $("sheetContent").getBoundingClientRect().top - 10;
    });
  }

  // ---------- updates ----------
  function updatePanel() {
    var at = $("updates"); if (!at) return;
    var u = U.state, v = U.info();
    var html = '<p class="note">' + (v.name ? "This is version " + esc(v.name) + "." : "Updates arrive in the Android app.") + "</p>";
    if (u.progress) html += '<p><b>Updating…</b></p><progress max="' + u.progress.total + '" value="' + u.progress.done + '"></progress>';
    else if (u.newer) html += "<p><b>Version " + esc(u.newer.name) + ' is ready.</b></p><p class="note">' + esc(u.newer.notes || "") + '</p><button type="button" class="btn" data-upd="install">Update</button>';
    else html += '<button type="button" class="btn ghost" data-upd="check"' + (u.checking ? " disabled" : "") + ">" + (u.checking ? "Checking…" : "Check for updates") + "</button>";
    if (u.message) html += '<p class="note">' + esc(u.message) + "</p>";
    if (v.canRevert && !u.progress) html += ' <button type="button" class="btn ghost" data-upd="revert">Go back to the version before</button>';
    at.innerHTML = html;
    $("updSub").textContent = u.progress ? "updating…" : u.newer ? u.newer.name + " is ready" : v.name || "";
  }
  function updateBanner() {
    var u = U.state, at = $("updateBanner");
    $("settingsBtn").classList.toggle("dot", !!u.newer);
    if (!at) return;
    at.innerHTML = u.newer || u.progress ? '<section class="card glass update"><b>' + (u.progress ? "Updating…" : "Version " + esc(u.newer.name) + " is ready") + "</b>" +
      (u.progress ? '<progress max="' + u.progress.total + '" value="' + u.progress.done + '"></progress>'
        : '<p class="note">' + esc(u.newer.notes || "") + "</p>" + (u.message ? '<p class="note">' + esc(u.message) + "</p>" : "") + '<button type="button" class="btn" data-upd="install">Update</button>') + "</section>" : "";
  }
  U.listen(function () { updatePanel(); updateBanner(); });
  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-upd]"); if (!b) return;
    var a = b.dataset.upd;
    if (a === "check") U.check(true); else if (a === "install") U.install(); else if (a === "revert") U.revert();
  });

  // ---------- events ----------
  $("refreshBtn").innerHTML = I.UI.refresh;
  $("settingsBtn").innerHTML = I.UI.settings;
  $("placesBtn").innerHTML = I.UI.places;
  $("sheetClose").innerHTML = I.UI.close;
  $("refreshBtn").addEventListener("click", function () { refresh(true); });
  $("settingsBtn").addEventListener("click", showSettings);
  $("placeBtn").addEventListener("click", showPlaces);
  $("placesBtn").addEventListener("click", showPlaces);
  $("sheet").addEventListener("click", function (e) { if (e.target.closest("[data-close]")) closeSheet(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !$("sheet").hidden) closeSheet(); });
  $("hourly").addEventListener("click", function (e) { var b = e.target.closest("[data-hour]"); if (b) showHour(+b.dataset.hour); });
  $("daily").addEventListener("click", function (e) { var b = e.target.closest("[data-day]"); if (b) showDay(+b.dataset.day); });
  $("moreDays").addEventListener("click", showAllDays);
  $("now").addEventListener("click", function (e) { if (e.target.closest("#confBtn")) showSettings("jury"); });
  $("uv").addEventListener("click", function (e) {
    var t = e.target.closest("[data-uvday]");
    if (t) { uvDay = +t.dataset.uvday; renderUV(state.result); }
  });
  // swipe sideways on the big temperature (or the place name) to change place
  (function () {
    var x0 = null, y0 = 0, t0 = 0;
    function down(e) { var p = e.touches ? e.touches[0] : e; x0 = p.clientX; y0 = p.clientY; t0 = Date.now(); }
    function up(e) {
      if (x0 == null) return;
      var p = e.changedTouches ? e.changedTouches[0] : e, dx = p.clientX - x0, dy = p.clientY - y0;
      x0 = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5 && Date.now() - t0 < 800 && pages().length > 1) goPage(S.page + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
    }
    ["now", "top"].forEach(function (id) {
      var el = $(id);
      el.addEventListener("touchstart", down, { passive: true });
      el.addEventListener("touchend", up);
      el.addEventListener("mousedown", down);
      el.addEventListener("mouseup", up);
    });
  })();
  // the top bar gets a frosted back once the cards scroll under it
  window.addEventListener("scroll", function () { $("top").classList.toggle("scrolled", window.scrollY > 40); }, { passive: true });
  var rt; window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(function () { if (!state.result) return; if (dayAgain) dayAgain(); drawCharts(); renderNowcast(state.result); renderUV(state.result); }, 150); });
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState !== "visible") return;
    if (Date.now() - state.fetchedAt > 20 * 60000) refresh(false);
    else if (state.result) { render(); refreshNowcast(); }
  });
  setInterval(function () { // keep "now" moving and the rain card fresh while the app is open
    if (document.visibilityState !== "visible" || !state.result) return;
    var c = mem[state.key];
    if (c && Date.now() - (c.m15At || 0) > 10 * 60000) refreshNowcast();
    if ($("sheet").hidden) render();
  }, 5 * 60000);
  window.SJApp = { back: function () { if (!$("sheet").hidden) { closeSheet(); return true; } return false; } };

  // ---------- home-screen widget (1.7) ----------
  // The Android app keeps a widget like the phone's own weather widget. The pages work out what it shows and draw its
  // pictures; the app lays them out. It shows the first place: where you are, or your first saved place.
  function isFirst(pg) { var f = pages()[0]; return !!(pg && f && pg.key === f.key); }
  var WSTYLE = "<style>.i-sun{fill:#ffd54a}.i-ray line{stroke:#ffd54a;stroke-width:2.5;stroke-linecap:round}.i-moon{fill:#e9eef9}" +
    ".i-cloud{fill:#f6f8fb}.i-cloud.dark{fill:#c9d2dd}.i-rain{stroke:#8fd0ff;stroke-width:2.5;stroke-linecap:round}" +
    ".i-drizzle{stroke:#8fd0ff;stroke-width:2;stroke-linecap:round;stroke-dasharray:2 3}.i-snow{fill:#ffffff}.i-bolt{fill:#ffd54a}" +
    ".i-fog line{stroke:#eef2f7;stroke-width:3;stroke-linecap:round}</style>";
  /** One weather picture as a PNG (base64), with a soft shadow so it stands out on any wallpaper. */
  function iconPng(code, day, px) {
    return new Promise(function (resolve) {
      var svg = I.icon(code, day, px).replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" ').replace('aria-hidden="true">', 'aria-hidden="true">' + WSTYLE);
      var img = new Image();
      img.onload = function () {
        var cv = document.createElement("canvas"); cv.width = px; cv.height = px;
        var g = cv.getContext("2d");
        g.shadowColor = "rgba(0, 0, 0, 0.25)"; g.shadowBlur = px * 0.05; g.shadowOffsetY = px * 0.02;
        g.drawImage(img, px * 0.04, px * 0.02, px * 0.92, px * 0.92);
        try { resolve(cv.toDataURL("image/png").split(",")[1]); } catch (e) { resolve(""); }
      };
      img.onerror = function () { resolve(""); };
      img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
    });
  }
  /** A few words for the widget, like "Rain expected tomorrow". */
  function widgetLine(R, ci) {
    var next = R.hours.slice(ci, ci + 48), cur = next[0], today = localDate(Date.now() / 1000);
    var kind = function (H) { var g = E.group(H.code); return g === "snow" ? "Snow" : g === "thunder" ? "Thunderstorms" : "Rain"; };
    if (next.slice(0, 24).every(function (H) { return H.pop == null; })) return "";
    if (cur.pop >= 50) {
      var dry = next.find(function (H) { return H.pop < 40; });
      return dry ? kind(cur) + " until " + hhmm(dry.t) + (localDate(dry.t) !== today ? " tomorrow" : "") : kind(cur) + " for the next 2 days";
    }
    var wet = next.find(function (H) { return H.pop >= 50; });
    if (wet) {
      var d = localDate(wet.t);
      return kind(wet) + " expected " + (d === today ? "from " + hhmm(wet.t) : d === localDate(Date.now() / 1000 + 86400) ? "tomorrow" : "on " + fmt({ weekday: "long" }).format(new Date(wet.t * 1000)));
    }
    var cold = next.slice(0, 24).reduce(function (a, H) { return H.temp < a.temp ? H : a; }, next[0]);
    return cold.temp <= 0.5 ? "Frost expected" : "No rain expected";
  }
  var WDAY = new Intl.DateTimeFormat("en-GB", { weekday: "short", timeZone: "UTC" });
  function publishWidget(R, where, at) { // at: when it was fetched, if it is a kept one (the watch then keeps what it has)
    if (!at) publishWatch(R, where);
    if (!Native || !Native.widget || !R || !R.hours.length || !R.days.length) return Promise.resolve();
    var ci = currentIndex(R.hours), H = R.hours[ci], now = Date.now() / 1000, day = isDayAt(now, R.astro), code = nowCode(R, H), temp = nowTemp(R, ci);
    var days = R.days.slice(0, 4);
    var jobs = [iconPng(code, day, 240)]
      .concat(days.map(function (d) { return iconPng(d.code, true, 96); }))
      .concat(days.map(function (d) { return d.nightCode != null ? iconPng(d.nightCode, false, 96) : Promise.resolve(""); }));
    return Promise.all(jobs).then(function (p) {
      var place = (where && where.name) || "Where you are", line = widgetLine(R, ci);
      var data = {
        v: 1, temp: fT(temp), conf: H.confLabel, line: line, place: place, icon: p[0], at: at || Date.now(),
        spoken: place + ", " + fT(temp) + ", " + I.words(code, day) + ", " + H.confLabel.toLowerCase() + " confidence. " + line + ".",
        days: days.map(function (d, i) { return { name: WDAY.format(new Date(dateOf(d.date) * 1000)), hi: fT(d.max), lo: fT(d.min), dayIcon: p[1 + i], nightIcon: p[1 + days.length + i] }; })
      };
      try { Native.widget(JSON.stringify(data)); } catch (e) { /* an older app without the widget */ }
    });
  }
  /** The watch is for the phone only: this is empty on a tablet, in a browser and in older apps, and then there is no watch part at all. */
  function watchInfo() { try { return (Native && Native.watchInfo && Native.watchInfo()) || ""; } catch (e) { return ""; } }
  /**
   * 1.14: the forecast for Sky Jury on a Garmin watch (fenix 6X Pro). The phone does the jury and sends the result through
   * Garmin Connect (Watch.java); the watch only draws it. Whole numbers already in your units, words ready to show, the
   * place and units so the watch's own backup check matches. Layout (the watch's Full.mc reads it):
   *  now {t feels(f) code(c) day(dy) conf(cf) label(cl) line(ln) hi lo sources(n) kept(k) min(mn) max(mx) rain(p)}
   *  h [[hour, temp, rain %, code, day 1/0, conf, time]] 25 hours; d [[Mon, hi, lo, code, rain %, conf]] 6 days
   *  x {wi hu uv pr dw vi cc su} the Right now tiles; r {s words, c chance %, m mm/h x10} next 2 hours in 15 minutes
   *  j {cp [temp, rain, wind] confidence parts, l [[source, temp, left out 1/0]]}
   */
  function publishWatch(R, where) { // phone only
    if (!watchInfo() || !Native.watch || !R || !R.hours.length || !R.days.length) return;
    try {
      var ci = currentIndex(R.hours), H = R.hours[ci], now = Date.now() / 1000, code = nowCode(R, H);
      var rT = function (c) { return c == null || isNaN(c) ? null : Math.round(cT(c)); };
      var rW = function (k) { return k == null || isNaN(k) ? null : Math.round(cW(k)); };
      var rI = function (v) { return v == null || isNaN(v) ? null : Math.round(v); };
      var x = {}, today = R.days[0].date;
      if (H.wind != null) x.wi = [rW(H.wind), H.gust != null && H.gust - H.wind >= 10 ? rW(H.gust) : null, rI(H.dir), beaufort(H.wind), WU[S.wind]];
      if (H.humidity != null) {
        var y = astroAt(R, "relative_humidity_2m", H.t - 86400), hs;
        if (y != null) { var dh = H.humidity - y; hs = Math.abs(dh) <= 5 ? "Similar to yesterday" : dh > 0 ? "Higher than yesterday" : "Lower than yesterday"; }
        else hs = H.humidity >= 90 ? "Very humid" : H.humidity >= 70 ? "Humid" : H.humidity >= 40 ? "Comfortable" : "Dry air";
        x.hu = [rI(H.humidity), hs];
      }
      var U_ = R.uv || [];
      if (U_.length) {
        var curr = U_.reduce(function (a, u) { return Math.abs(u.t - 1800 - now) < Math.abs(a.t - 1800 - now) ? u : a; }, U_[0]);
        var uvNow = isDayAt(now, R.astro) ? curr.uv || 0 : 0, restMax = null, restAt = null, tmrMax = null;
        U_.forEach(function (u) {
          var d = localDate(u.t - 1800);
          if (d === today && u.t - 1800 > now && u.uv != null && (restMax == null || u.uv > restMax)) { restMax = u.uv; restAt = u.t - 1800; }
          if (R.days[1] && d === R.days[1].date && u.uv != null) tmrMax = Math.max(tmrMax || 0, u.uv);
        });
        var lvl = E.uvLevel(uvNow), say;
        if (!isDayAt(now, R.astro)) say = tmrMax != null ? "Tomorrow up to " + uvTxt(tmrMax) : "None until morning";
        else if (restMax != null && E.uvLevel(restMax) !== lvl && restMax > uvNow) say = "Up to " + uvTxt(restMax) + " at " + hhmm(restAt);
        else say = lvl + " rest of day";
        x.uv = [Math.round(uvNow * 10), lvl, say];
      }
      if (H.pressure != null) {
        var before = ci >= 3 && R.hours[ci - 3].pressure != null ? R.hours[ci - 3].pressure : astroAt(R, "pressure_msl", H.t - 10800), ch = null, ps;
        if (before != null) {
          ch = H.pressure - before;
          var a = Math.abs(ch), dir = ch > 0 ? "Rising" : "Falling";
          ps = a < 0.1 ? "Steady" : a <= 1.5 ? dir + " slowly" : a <= 3.5 ? dir : a <= 6 ? dir + " quickly" : dir + " very rapidly";
        } else ps = H.pressure < 1000 ? "Low pressure" : H.pressure > 1020 ? "High pressure" : "Near average";
        x.pr = [fPr(H.pressure), S.press === "inHg" ? "inHg" : "mb", ps, ch == null ? 0 : Math.round(ch * 10)];
      }
      if (H.dew != null) {
        var dw = H.dew, gap = H.temp != null ? H.temp - dw : null;
        var ds = dw < 0 ? "Very low dew point" : dw < 10 ? "Low dew point" : dw < 13 ? "Comfortable" : dw < 16 ? "A little humid" : dw < 18 ? "Muggy" : dw < 21 ? "Very muggy" : "Oppressive";
        if (gap != null && gap <= 1 && (H.humidity == null || H.humidity >= 94)) ds = "Mist or fog likely";
        x.dw = [fT(dw), ds];
      }
      if (H.vis != null) {
        var v = H.vis;
        x.vi = [fD(v), v < 1000 ? "Very poor: fog" : v < 4000 ? "Poor" : v < 10000 ? "Moderate" : v < 20000 ? "Good" : v < 40000 ? "Very good" : "Excellent"];
      }
      if (H.cloud != null) {
        var c = H.cloud;
        x.cc = [rI(c), c < 10 ? "Clear sky" : c < 40 ? "A few clouds" : c < 75 ? "Partly cloudy" : c < 95 ? "Mostly cloudy" : "Overcast"];
      }
      var A = R.astro;
      if (A && A.time) A.time.forEach(function (t, i) { if (localDate(t + 43200) === today && A.sunrise[i] && A.sunset[i]) x.su = [hhmm(A.sunrise[i]), hhmm(A.sunset[i]), A.sunrise[i], A.sunset[i]]; });

      var r = null, nw = R.nowcast ? nowcastWords(R) : null;
      if (nw) {
        var st = R.nowcast.steps.filter(function (q) { return q.t > now; }).slice(0, 8);
        r = { s: nw.head, c: st.map(function (q) { return rI(q.chance); }), m: st.map(function (q) { return Math.round((q.rate || 0) * 10); }) };
      }

      // the jury now: the eight sources that count most, plus any left out, by temperature
      var vals = Object.keys(H.values || {}).filter(function (id) { return M.byId[id]; }).map(function (id) {
        var v = H.values[id]; return { name: M.byId[id].name.replace(/\s*\(.*\)/, "").replace(" + Global", "").split(" / ")[0], temp: v.temp, out: v.out, w: v.w || 0 };
      });
      var top = vals.slice().sort(function (a, b) { return b.w - a.w; }).slice(0, 8);
      vals.forEach(function (v) { if (v.out && top.indexOf(v) < 0 && top.length < 10) top.push(v); });
      top.sort(function (a, b) { return b.temp - a.temp; });

      var P = {
        v: 1, s: "p", at: Math.round(Date.now() / 1000),
        pl: (where && where.name) || "Where you are", la: where ? Math.round(where.lat * 1000) / 1000 : null, lo: where ? Math.round(where.lon * 1000) / 1000 : null,
        u: { t: S.temp, w: S.wind },
        now: { t: rT(nowTemp(R, ci)), f: rT(H.feels), c: code, dy: isDayAt(now, R.astro) ? 1 : 0, cf: H.conf, cl: H.confLabel, ln: widgetLine(R, ci),
          hi: rT(R.days[0].max), lo: rT(R.days[0].min), n: H.n, k: H.kept, mn: rT(H.tempMin), mx: rT(H.tempMax), p: rI(H.pop) },
        h: R.hours.slice(ci, ci + 25).map(function (h) { return [+hh(h.t), rT(h.temp), rI(h.pop), h.code, isDayAt(h.t + 1800, R.astro) ? 1 : 0, h.conf, h.t]; }),
        d: R.days.slice(0, 6).map(function (d) { return [WDAY.format(new Date(dateOf(d.date) * 1000)), rT(d.max), rT(d.min), d.code, rI(d.pop), d.conf]; }),
        x: x,
        j: { cp: H.confParts ? [H.confParts.temp, H.confParts.rain, H.confParts.wind] : null, l: top.map(function (v) { return [v.name, rT(v.temp), v.out ? 1 : 0]; }) }
      };
      if (r) P.r = r;
      Native.watch(JSON.stringify(P));
    } catch (e) { /* the watch keeps its last forecast */ }
  }
  /** Settings > Home-screen widget (1.8): when it last updated, and one tap to stop battery saving holding it back. */
  function widgetPanel() {
    var box = $("widgetBox"); if (!box || !Native || !Native.widgetInfo) return;
    var w = {}; try { w = JSON.parse(Native.widgetInfo()) || {}; } catch (e) { w = {}; }
    var at = w.at ? (localDate(w.at / 1000) === localDate(Date.now() / 1000) ? hhmm(w.at / 1000) : dayShort(w.at / 1000) + " " + hhmm(w.at / 1000)) : "";
    $("widgetSub").textContent = !w.widgets ? "not added" : w.unrestricted ? "updates in the background" : "needs one tap";
    box.innerHTML = (!w.widgets ? '<p class="note">To add it, hold a blank part of your home screen, tap Widgets and pick Sky Jury.</p>' :
        '<p class="note">' + (at ? "Last updated " + at + "." : "Not updated yet.") + " It updates every half hour, even when Sky Jury is closed.</p>") +
      (w.unrestricted ? '<p class="note"><b>Battery saving: unrestricted.</b> The phone won\'t put Sky Jury to sleep.</p>' :
        '<p class="note">Samsung phones put apps to sleep to save battery, which can stop the widget updating. Tap below and choose Allow.</p><button type="button" class="btn" id="wUnrestrict">Let it update in the background</button>') +
      (w.widgets ? ' <button type="button" class="btn ghost" id="wNow">Update widget now</button>' : "");
    if ($("wUnrestrict")) $("wUnrestrict").addEventListener("click", function () { try { Native.widgetUnrestrict(); } catch (e) { /* older app */ } });
    if ($("wNow")) $("wNow").addEventListener("click", function () {
      if (state.result && isFirst(page())) publishWidget(state.result, state.where).then(widgetPanel);
      else try { Native.widgetRefresh(); } catch (e) { /* older app */ }
      this.textContent = "Updating…"; this.disabled = true;
    });
  }
  /** Settings > Garmin watch (1.14): which watch, when it last got the forecast, and a button to send it now. */
  function watchPanel() {
    var box = $("watchBox"); if (!box) return;
    var w = {}; try { w = JSON.parse(watchInfo()) || {}; } catch (e) { w = {}; }
    watchSeen = watchInfo();
    var when = function (ms) { return localDate(ms / 1000) === localDate(Date.now() / 1000) ? hhmm(ms / 1000) : dayShort(ms / 1000) + " " + hhmm(ms / 1000); };
    // 1.16: sent = known to have arrived, passed = handed to Garmin Connect. Apps before 1.16.0 only say how the last try went.
    var sent = w.sent || (w.sent == null && w.ok ? w.at : 0) || 0, passed = w.passed || 0, failed = w.failed || (w.sent == null && !w.ok ? w.at : 0) || 0;
    var last = Math.max(sent, passed), say = "";
    if (last) say = sent >= passed ? "The watch got the forecast at " + when(sent) + "." :
      failed > passed ? "Sent at " + when(passed) + ", but Garmin Connect did not say it arrived." : "Sent at " + when(passed) + ".";
    if (failed > last || (failed && !last)) say += (say ? " " : "") + "Last try " + when(failed) + ": " + esc(w.status || "not delivered") + ".";
    $("watchSub").textContent = w.garmin === false ? "needs Garmin Connect" : last ? "sent " + when(last) : w.device ? "not sent yet" : "no watch yet";
    box.innerHTML = '<p class="note">' + (w.garmin === false ? "Sky Jury talks to your watch through the Garmin Connect app. Install it and pair your watch." :
        w.device ? "Watch: <b>" + esc(w.device) + "</b>" + (w.connected ? "" : " (not connected right now)") + ". " +
          (say || "Nothing sent yet.") :
        "Pair your watch in Garmin Connect and copy Sky Jury onto it. It then gets the same forecast as here, in the same units, every 2 hours and whenever you open it on the watch.") + "</p>" +
      '<p class="note">The watch shows your first place. If the phone is out of reach, it checks six of the main models for itself.</p>' +
      '<button type="button" class="btn ghost" id="watchNow">Send to watch now</button>';
    $("watchNow").addEventListener("click", function () {
      if (state.result && isFirst(page())) publishWatch(state.result, state.where);
      else try { Native.watchResend(); } catch (e) { /* older app */ }
      this.textContent = "Sending…"; this.disabled = true;
      setTimeout(watchPanel, 12000);
    });
    clearTimeout(watchTimer);
    watchTimer = setTimeout(watchTick, 2000);
  }
  /** While Settings is open the watch lines follow what happens: the watch's answer can take a few seconds. */
  var watchTimer = 0, watchSeen = "";
  function watchTick() {
    var sec = $("watchSec");
    if (!sec || !sec.offsetParent) return; // Settings was closed; opening it draws the lines again
    if (watchInfo() !== watchSeen) watchPanel();
    else watchTimer = setTimeout(watchTick, 2000);
  }
  // back from Android's battery question: show the new answer
  document.addEventListener("visibilitychange", function () { if (!document.hidden && $("widgetBox")) widgetPanel(); });

  /** Run unseen by the widget's background job: fetch the first place's forecast, combine it, hand it over. */
  function widgetRun() {
    var pg = pages()[0], done = function () { try { Native.widgetDone(); } catch (e) { /* not in the app */ } };
    if (!pg || !Native) { done(); return; }
    var where = pg.gps ? load("sj.widgetWhere", null) : { lat: pg.lat, lon: pg.lon, name: pg.name, area: pg.area, gps: false };
    if (pg.gps && (!where || where.lat == null)) { var lc = load("sj.cache", null); if (lc && lc.key === "gps" && lc.where) where = lc.where; } // app not opened since 1.7: use the last forecast's place
    if (!where || where.lat == null) { done(); return; }
    var began = Date.now(), soFar = null;
    // 1.20: Android stops this job after 90 seconds, so on a very slow connection go on after 60 with what there is by then
    Promise.race([fetchAll(where, { part: function (c) { soFar = c; } }), new Promise(function (r, no) { setTimeout(function () { if (soFar) r(soFar); else no(new Error("timed out")); }, 60000); })]).then(function (c) {
      c.key = pg.key;
      var R = build(c);
      try { peek(pg.key, R, c.where); } catch (e) { /* only a nicety */ }
      var l = load("sj.cache", null); if (!l || l.key === pg.key) keepLast(c); // the app opens with it straight away
      return keep(c).then(function () { return publishWidget(R, where); }).then(function () { // 1.20: with time to spare, renew one other kept place too
        if (!c.quick && !c.without && Date.now() - began < 25000) { state.key = pg.key; return Promise.race([topUp(8 * 3600000, 1), new Promise(function (r) { setTimeout(r, 35000); })]); }
      });
    }, function () { // no internet: this hour's figures from the forecast kept for the place
      return Kept.get(pg.key).then(function (c) { if (c && c.raw && near(c.where, where, 20) && Date.now() - c.at < 5 * 86400000) return publishWidget(build(c), where, c.at); });
    }).catch(function () { /* keep what the widget shows */ }).then(done);
  }
  if (/[?&]widget=1/.test(location.search)) { widgetRun(); return; }

  // first paint from the last forecast, then update
  SKY.start($("sky"));
  var first = load("sj.cache", null), pg0 = page();
  if (first && first.where && !first.key) first.key = first.where.gps ? "gps" : keyOf(first.where); // saved by 1.1
  if (first && first.raw && pg0 && first.key === pg0.key) {
    try { mem[first.key] = first; apply(first); render(); } catch (e) { state.result = null; delete mem[first.key]; }
  }
  if (!state.result) render();
  refresh(false);
  if (Native && Native.started) { Native.started(); setTimeout(U.quietly, 1500); }

  if (!Native && "serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(function () { /* works without it */ });
})();
