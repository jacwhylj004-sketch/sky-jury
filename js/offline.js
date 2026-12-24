/* Sky Jury 1.20 (Jac: "have a solution for if im at a remote location and need a weather update", "where ever i am i
 * always want a few options"): what the app does with a weak signal, or none.
 *
 * 1. Every forecast is kept on the device, for where you are and for each saved place, in the browser's own database
 *    (IndexedDB; the small store the settings use is too small for more than one or two).
 * 2. With no signal, the kept forecast nearest to you is shown, with how far away it is and when it was fetched.
 * 3. With a weak signal, a small request (about a tenth of the size of the main one) brings seven worldwide models first.
 */
(function (root) {
  "use strict";
  var MAX_KM = 80;               // a kept forecast from further away than this is not shown as yours
  var MAX_AGE = 10 * 86400000;   // forecasts reach 16 days, and this long after fetching there is little left worth showing

  // ---------- the store ----------
  /** A tiny key-value store. factory: indexedDB; without one it keeps things only while the app is open. */
  function store(factory) {
    var ram = {}, opening = null;
    function open() {
      if (!factory) return Promise.resolve(null);
      if (!opening) opening = new Promise(function (resolve) {
        var q; try { q = factory.open("skyjury", 1); } catch (e) { return resolve(null); }
        q.onupgradeneeded = function () { q.result.createObjectStore("kept"); };
        q.onsuccess = function () { resolve(q.result); };
        q.onerror = q.onblocked = function () { resolve(null); };
      });
      return opening;
    }
    function run(mode, f, plain) {
      return open().then(function (db) {
        if (!db) return plain();
        return new Promise(function (resolve, reject) {
          var tx = db.transaction("kept", mode), r = f(tx.objectStore("kept"));
          tx.oncomplete = function () { resolve(r && r.result); };
          tx.onerror = tx.onabort = function () { reject(tx.error); };
        });
      });
    }
    return {
      get: function (k) { return run("readonly", function (s) { return s.get(k); }, function () { return ram[k]; }).catch(function () { return null; }).then(function (v) { return v || null; }); },
      put: function (k, v) { return run("readwrite", function (s) { s.put(v, k); }, function () { ram[k] = v; }).then(function () { return true; }, function () { return false; }); },
      del: function (k) { return run("readwrite", function (s) { s.delete(k); }, function () { delete ram[k]; }).catch(function () { /* nothing to remove */ }); }
    };
  }

  // ---------- which kept forecast ----------
  function km(a, b) {
    var k = Math.PI / 180, x = Math.pow(Math.sin((b.lat - a.lat) * k / 2), 2) + Math.cos(a.lat * k) * Math.cos(b.lat * k) * Math.pow(Math.sin((b.lon - a.lon) * k / 2), 2);
    return 2 * 6371 * Math.asin(Math.sqrt(x));
  }
  /**
   * The kept forecast to use at a place: list of { key, at, lat, lon }. Nearest first, but an old one has to be nearer: each hour
   * of age counts as one kilometre. Null when none is near enough. Resolves to { key, km }.
   */
  function pick(list, where, now) {
    var best = null;
    list.forEach(function (c) {
      if (c.lat == null || now - c.at > MAX_AGE) return;
      var d = km(c, where), score = d + Math.max(0, now - c.at) / 3600000;
      if (d <= MAX_KM && (!best || score < best.score)) best = { key: c.key, km: d, score: score };
    });
    return best ? { key: best.key, km: best.km } : null;
  }
  /** Places whose kept forecast is older than maxAge, oldest first. have: { key: { at } }. */
  function due(places, have, now, maxAge) {
    return places.filter(function (p) { return !have[p.key] || now - have[p.key].at > maxAge; })
      .sort(function (a, b) { return (have[a.key] ? have[a.key].at : 0) - (have[b.key] ? have[b.key].at : 0); });
  }

  /** "57.05, -5.65" or "57.05 N 5.65 W" -> { lat, lon }; null for anything else. */
  function readSpot(text) {
    var m = /^\s*([+-]?\d{1,2}(?:\.\d+)?)\s*°?\s*([ns])?(?:\s*,\s*|\s+)([+-]?\d{1,3}(?:\.\d+)?)\s*°?\s*([ew])?\s*$/i.exec(String(text || ""));
    if (!m || (!/\./.test(m[1] + m[3]) && !(m[2] && m[4]))) return null; // two plain whole numbers are not a place
    var lat = +m[1] * (/s/i.test(m[2] || "") ? -1 : 1), lon = +m[3] * (/w/i.test(m[4] || "") ? -1 : 1);
    return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat: lat, lon: lon } : null;
  }

  // ---------- the small request ----------
  // Worldwide models from seven different centres or methods, so there are still several opinions anywhere on Earth.
  var QUICK = ["ecmwf_ifs", "ukmo_seamless", "icon_seamless", "meteofrance_seamless", "gfs_seamless", "gem_seamless", "ecmwf_aifs025_single"];
  var QUICK_VARS = ["temperature_2m", "apparent_temperature", "precipitation", "weather_code", "cloud_cover", "wind_speed_10m", "wind_gusts_10m"];
  var QUICK_DAYS = 5;
  function quickUrl(lat, lon) {
    return "https://api.open-meteo.com/v1/forecast?latitude=" + Math.round(lat * 1e3) / 1e3 + "&longitude=" + Math.round(lon * 1e3) / 1e3 + "&hourly=" + QUICK_VARS.join(",") + "&models=" + QUICK.join(",") +
      "&forecast_days=" + QUICK_DAYS + "&timezone=auto&timeformat=unixtime&wind_speed_unit=kmh";
  }

  // ---------- the sun, worked out here ----------
  /** Sunrise and sunset for the days that start at these times (seconds), in the shape of Open-Meteo's daily figures. Good to about two minutes. */
  function sun(lat, lon, dayStarts) {
    var o = { time: [], sunrise: [], sunset: [], daylight_duration: [] }, k = Math.PI / 180;
    dayStarts.forEach(function (t0) {
      var noon = t0 + 43200, n = noon / 86400 - 10957.5, g = (357.529 + 0.98560028 * n) * k, q = 280.459 + 0.98564736 * n;
      var L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * k, e = 23.439 * k, dec = Math.asin(Math.sin(e) * Math.sin(L));
      var ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / k, eq = ((q - ra + 540) % 360 + 360) % 360 - 180; // the sun fast or slow of the clock, in degrees
      var utcDay = Math.floor(noon / 86400) * 86400, mid = utcDay + 43200 - (lon + eq) * 240; // the sun highest
      while (mid - noon > 43200) mid -= 86400;
      while (noon - mid > 43200) mid += 86400;
      var c = (Math.sin(-0.833 * k) - Math.sin(lat * k) * Math.sin(dec)) / (Math.cos(lat * k) * Math.cos(dec));
      var half = Math.acos(Math.max(-1, Math.min(1, c))) / k * 240; // 0 in the polar night, half a day in the midnight sun
      o.time.push(t0); o.sunrise.push(Math.round(mid - half)); o.sunset.push(Math.round(mid + half)); o.daylight_duration.push(Math.round(2 * half));
    });
    return o;
  }

  var api = { store: store, pick: pick, due: due, km: km, QUICK: QUICK, quickUrl: quickUrl, readSpot: readSpot, sun: sun, MAX_KM: MAX_KM };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SJOffline = api;
})(this);
