/* Sky Jury engine: turns many forecasts into one, with outliers removed and a confidence score.
 * No screen code here, so tools/test-engine.js can run it in Node with saved forecasts.
 *
 * Method, for every hour and every quantity:
 *  1. Collect each source's value with its weight (starting weight, family share, lead-time adjustment).
 *  2. Find the weighted median and the spread around it (median absolute deviation, MAD).
 *  3. Drop values further than 2.5 x max(MAD x 1.4826, a floor) from the median. At most a third of the
 *     sources can be dropped, and none when fewer than 4 answered.
 *  4. Average what is left, weighted. The weighted standard deviation of what is left is the spread.
 *  5. Confidence comes from that spread (temperature, wind) and from how one-sided the rain chance is.
 * Rain amounts are compared on a log scale, since 0 mm versus 0.2 mm matters as much as 5 versus 8.
 * Rain chance uses every source, dropped or not: disagreement about rain is exactly what it measures.
 * Daily highs and lows are worked out for each source first, then combined, so timing differences
 * between models don't flatten the peaks.
 */
(function (root) {
  "use strict";
  var Models = root.SJModels || (typeof require !== "undefined" ? require("./models.js") : null);

  var K = 2.5;
  // Smallest spread treated as real disagreement, per quantity, in Open-Meteo's units.
  var FLOOR = { temperature_2m: 0.8, apparent_temperature: 1.0, relative_humidity_2m: 6, cloud_cover: 15,
    wind_speed_10m: 4, wind_gusts_10m: 6, precipitation: 0.35 /* on the log1p scale */,
    dew_point_2m: 0.8, pressure_msl: 0.8 /* hPa */, visibility: 0.35 /* on the log scale */ };
  var WET = 0.1; // mm in an hour that counts as rain
  var WET_DAY = 0.5; // mm in a day

  // ---------- small statistics ----------
  function wmedian(items) { // items: [{v, w}]
    var a = items.slice().sort(function (x, y) { return x.v - y.v; });
    var total = 0, i;
    for (i = 0; i < a.length; i++) total += a[i].w;
    var acc = 0;
    for (i = 0; i < a.length; i++) {
      acc += a[i].w;
      if (acc >= total / 2 - 1e-9) {
        // exactly half: average with the next value, as an ordinary median does
        if (Math.abs(acc - total / 2) < 1e-9 && i + 1 < a.length) return (a[i].v + a[i + 1].v) / 2;
        return a[i].v;
      }
    }
    return a.length ? a[a.length - 1].v : null;
  }

  /** Robust weighted average. items: [{id, v, w}]. Returns null when empty. */
  function robust(items, floor, transform) {
    var n = items.length;
    if (!n) return null;
    var tf = transform || function (x) { return x; };
    var t = items.map(function (it) { return { id: it.id, v: tf(it.v), raw: it.v, w: it.w }; });
    var med = wmedian(t);
    var dev = t.map(function (it) { return { id: it.id, v: Math.abs(it.v - med), w: it.w }; });
    var mad = wmedian(dev) * 1.4826;
    var thr = K * Math.max(mad, floor);
    var maxDrop = n >= 4 ? Math.floor((n - 1) / 3) : 0;
    var order = dev.slice().sort(function (a, b) { return b.v - a.v; });
    var dropped = {};
    for (var i = 0; i < order.length && i < maxDrop; i++) { if (order[i].v > thr) dropped[order[i].id] = true; else break; }
    var sw = 0, sx = 0, mn = Infinity, mx = -Infinity;
    t.forEach(function (it) {
      if (dropped[it.id]) return;
      sw += it.w; sx += it.w * it.raw;
      if (it.raw < mn) mn = it.raw;
      if (it.raw > mx) mx = it.raw;
    });
    var mean = sx / sw, sv = 0;
    t.forEach(function (it) { if (!dropped[it.id]) sv += it.w * (it.raw - mean) * (it.raw - mean); });
    return { mean: mean, sd: Math.sqrt(sv / sw), n: n, kept: n - Object.keys(dropped).length, dropped: dropped, min: mn, max: mx };
  }

  function circularMean(items) { // items: [{deg, w}]
    var x = 0, y = 0;
    items.forEach(function (it) { var r = it.deg * Math.PI / 180; x += it.w * Math.sin(r); y += it.w * Math.cos(r); });
    if (Math.abs(x) < 1e-9 && Math.abs(y) < 1e-9) return null;
    var d = Math.atan2(x, y) * 180 / Math.PI;
    return (d + 360) % 360;
  }

  function scoreSpread(sd, scale) { return 100 / (1 + (sd / scale) * (sd / scale)); }
  function scoreRain(p) { return 20 + 0.8 * Math.abs(p - 50) * 2; }
  function label(score) { return score >= 70 ? "High" : score >= 45 ? "Medium" : "Low"; }

  // ---------- weather codes (WMO, as Open-Meteo uses) ----------
  function group(code) {
    if (code == null) return null;
    if (code >= 95) return "thunder";
    if (code === 85 || code === 86 || (code >= 71 && code <= 77)) return "snow";
    if (code === 56 || code === 57 || code === 66 || code === 67) return "freezing";
    if (code >= 80 && code <= 82) return "showers";
    if (code >= 61 && code <= 65) return "rain";
    if (code >= 51 && code <= 55) return "drizzle";
    if (code === 45 || code === 48) return "fog";
    return "dry";
  }

  /** One code for the hour from the combined numbers and the sources' own codes. */
  function consensusCode(pop, amount, cloud, codes, snow, foggy) { // snow: the AI's chance that what falls is snow, 0 to 1 (1.21); foggy: the AI's own visibility says fog or no fog (1.22)
    var wet = 0, kinds = { thunder: 0, snow: 0, freezing: 0, showers: 0, rain: 0, drizzle: 0 }, fog = 0, all = 0;
    codes.forEach(function (c) {
      var g = group(c.v); all += c.w;
      if (g === "fog") fog += c.w;
      if (kinds.hasOwnProperty(g)) { kinds[g] += c.w; wet += c.w; }
    });
    if (pop >= 50 && amount >= 0.05 && (wet > 0 || snow != null)) {
      var level = amount < 0.5 ? 0 : amount < 4 ? 1 : 2;
      if (wet > 0 && kinds.thunder >= 0.3 * wet) return 95;
      if (snow != null) { wet -= kinds.snow; kinds.snow = 0; if (wet <= 0) { kinds.rain = 1; wet = 1; } }
      if (snow != null ? snow >= 0.5 : kinds.snow >= 0.5 * wet) return [71, 73, 75][level];
      if (kinds.freezing >= 0.5 * wet) return level ? 67 : 66;
      if (kinds.drizzle > kinds.rain + kinds.showers && level === 0) return 53;
      if (kinds.showers >= kinds.rain) return [80, 81, 82][level];
      return [61, 63, 65][level];
    }
    if (foggy != null ? foggy : all > 0 && fog >= 0.5 * all) return 45;
    if (cloud == null) return null;
    return cloud < 20 ? 0 : cloud < 45 ? 1 : cloud < 75 ? 2 : 3;
  }

  // ---------- reading sources ----------
  /** Open-Meteo multi-model JSON (timeformat=unixtime) -> grid and members. */
  function fromOpenMeteo(json, models) {
    models = models || Models.MODELS;
    var h = json.hourly || {};
    var grid = { times: h.time || [], tz: json.timezone || "UTC", offset: json.utc_offset_seconds || 0, elevation: json.elevation };
    var members = [];
    models.forEach(function (m) {
      var d = {}, any = false;
      Models.VARS.forEach(function (v) {
        var arr = h[v + "_" + m.id];
        if (!arr) return;
        d[v] = arr;
        if (v === "temperature_2m") for (var i = 0; i < arr.length; i++) if (arr[i] != null) { any = true; break; }
      });
      members.push({ meta: m, d: d, ok: any });
    });
    return { grid: grid, members: members };
  }

  /**
   * 1.20: the hours to line everything up with when the main request failed but other services answered: the ensembles' own hours,
   * or else every hour from today's midnight for ten days (tz: the time zone to use). No model of the main request counts then.
   */
  function gridWithout(ens, tz, now) {
    var j = (Array.isArray(ens) ? ens : [ens]).filter(function (x) { return x && !x.error && x.hourly && x.hourly.time && x.hourly.time.length; })[0];
    if (j) return fromOpenMeteo({ hourly: { time: j.hourly.time }, timezone: j.timezone, utc_offset_seconds: j.utc_offset_seconds, elevation: j.elevation });
    var t = Math.floor((now != null ? now : Date.now() / 1000) / 3600) * 3600, local = dayFormatter(tz || "UTC"), times = [];
    for (var back = 0; back < 24 && local(t).hour !== 0; back++) t -= 3600;
    for (var i = 0; i < 240; i++) times.push(t + i * 3600);
    return fromOpenMeteo({ hourly: { time: times }, timezone: tz || "UTC" });
  }

  function blank(grid) {
    var d = {};
    Models.VARS.forEach(function (v) { d[v] = new Array(grid.times.length).fill(null); });
    return d;
  }
  function indexOf(grid) {
    var idx = {};
    grid.times.forEach(function (t, i) { idx[t] = i; });
    return idx;
  }

  /**
   * 1.9: Open-Meteo's ensemble means (models.js ENSEMBLE), lined up hour by hour with the main forecast's hours.
   * They carry no rain, rain chance or weather picture, so they never vote on those.
   * 1.18: asked for in several smaller requests, so json can be a list of answers (a missing one is skipped).
   */
  function fromEnsemble(json, grid) {
    var idx = indexOf(grid), list = (Array.isArray(json) ? json : [json]).filter(function (j) { return j && !j.error && j.hourly; });
    return Models.ENSEMBLE.map(function (m) {
      var d = blank(grid), any = false;
      list.forEach(function (j) {
        var h = j.hourly, times = h.time || [];
        Models.ENS_VARS.forEach(function (v) {
          // an answer for one model alone has no model name on its lists
          var arr = h[v + "_" + m.id] || (j.only === m.id ? h[v] : null);
          if (!arr) return;
          for (var k = 0; k < times.length; k++) {
            var i = idx[times[k]];
            if (i == null || arr[k] == null || isNaN(arr[k])) continue;
            d[v][i] = arr[k];
            if (v === "temperature_2m") any = true;
          }
        });
      });
      return { meta: m, d: d, ok: any };
    });
  }

  /** How much a forecast for a point this many km away counts: all of it up to 5 km, half at 30 km, a quarter from 42 km. */
  function nearScale(km) { return km == null || km <= 5 ? 1 : Math.max(0.25, 1 - (km - 5) / 50); }
  var RAIN_KM = 30; // rain and the weather picture change too much over a longer distance
  function dropRain(d) { ["precipitation", "precipitation_probability", "weather_code"].forEach(function (v) { if (d[v]) d[v] = d[v].map(function () { return null; }); }); }

  /**
   * 1.19: sources whose area ends just short of the place, asked for their nearest point: [{ id, km, json }]. Up to 30 km away
   * everything counts; further away the rain and the weather picture are left out.
   */
  function fromNearby(list, grid) {
    var idx = indexOf(grid);
    return (list || []).filter(function (a) { return a && a.json && a.json.hourly && Models.byId[a.id]; }).map(function (a) {
      var d = blank(grid), h = a.json.hourly, times = h.time || [];
      Models.VARS.forEach(function (v) {
        var arr = h[v] || h[v + "_" + a.id];
        if (arr) times.forEach(function (t, k) { var i = idx[t]; if (i != null && arr[k] != null && !isNaN(arr[k])) d[v][i] = arr[k]; });
      });
      if (a.km > RAIN_KM) dropRain(d);
      return { meta: Models.byId[a.id], d: d, ok: d.temperature_2m.some(function (x) { return x != null; }), scale: nearScale(a.km), near: a.km };
    });
  }

  var METNO_CODES = { clearsky: 0, fair: 1, partlycloudy: 2, cloudy: 3, fog: 45,
    lightrainshowers: 80, rainshowers: 81, heavyrainshowers: 82, lightrain: 61, rain: 63, heavyrain: 65,
    lightsleet: 71, sleet: 73, heavysleet: 75, lightsleetshowers: 85, sleetshowers: 85, heavysleetshowers: 86,
    lightsnow: 71, snow: 73, heavysnow: 75, lightsnowshowers: 85, snowshowers: 85, heavysnowshowers: 86 };
  function metnoCode(sym) {
    if (!sym) return null;
    var s = sym.replace(/_(day|night|polartwilight)$/, "");
    if (s.indexOf("thunder") >= 0) return 95;
    return METNO_CODES.hasOwnProperty(s) ? METNO_CODES[s] : null;
  }

  /** MET Norway Locationforecast 2.0 (compact or complete). Only the hourly part is used. */
  function fromMetNo(json, grid, alone) { // alone (1.20): Open-Meteo is down, so its six-hourly part is filled in between
    var meta = Models.byId.metno_locationforecast, d = blank(grid), idx = indexOf(grid), any = false;
    var ts = (json && json.properties && json.properties.timeseries) || [];
    ts.forEach(function (e) {
      var t = Date.parse(e.time) / 1000, i = idx[t];
      var inst = e.data && e.data.instant && e.data.instant.details;
      if (i != null && inst) {
        if (inst.air_temperature != null) { d.temperature_2m[i] = inst.air_temperature; any = true; }
        if (inst.apparent_air_temperature != null) d.apparent_temperature[i] = inst.apparent_air_temperature;
        if (inst.relative_humidity != null) d.relative_humidity_2m[i] = inst.relative_humidity;
        if (inst.cloud_area_fraction != null) d.cloud_cover[i] = inst.cloud_area_fraction;
        if (inst.wind_speed != null) d.wind_speed_10m[i] = inst.wind_speed * 3.6;
        if (inst.wind_from_direction != null) d.wind_direction_10m[i] = inst.wind_from_direction;
        if (inst.wind_speed_of_gust != null) d.wind_gusts_10m[i] = inst.wind_speed_of_gust * 3.6;
        if (inst.dew_point_temperature != null) d.dew_point_2m[i] = inst.dew_point_temperature;
        if (inst.air_pressure_at_sea_level != null) d.pressure_msl[i] = inst.air_pressure_at_sea_level;
      }
      // next_1_hours covers t..t+1h; Open-Meteo labels rain by the end of the hour, so it goes on t+1h
      var n1 = e.data && e.data.next_1_hours, j = idx[t + 3600];
      if (n1 && j != null) {
        if (n1.details && n1.details.precipitation_amount != null) d.precipitation[j] = n1.details.precipitation_amount;
        if (n1.details && n1.details.probability_of_precipitation != null) d.precipitation_probability[j] = n1.details.probability_of_precipitation;
        if (n1.summary) d.weather_code[j] = metnoCode(n1.summary.symbol_code);
      }
      var n6 = alone && !n1 && e.data && e.data.next_6_hours;
      if (n6) for (var h = 1; h <= 6; h++) { // the six hours' rain, spread evenly
        var k = idx[t + h * 3600]; if (k == null) continue;
        if (n6.details && n6.details.precipitation_amount != null) d.precipitation[k] = n6.details.precipitation_amount / 6;
        if (n6.details && n6.details.probability_of_precipitation != null) d.precipitation_probability[k] = n6.details.probability_of_precipitation;
        if (n6.summary) d.weather_code[k] = metnoCode(n6.summary.symbol_code);
      }
    });
    if (alone) ["temperature_2m", "apparent_temperature", "relative_humidity_2m", "cloud_cover", "wind_speed_10m", "wind_gusts_10m", "dew_point_2m", "pressure_msl"].forEach(function (v) {
      var a = d[v], last = null;
      a.forEach(function (x, i) {
        if (x == null) return;
        if (last != null && i - last > 1 && i - last <= 6) for (var q = last + 1; q < i; q++) a[q] = a[last] + (x - a[last]) * (q - last) / (i - last);
        last = i;
      });
    });
    return { meta: meta, d: d, ok: any };
  }

  var MO_CODES = { "-1": 51, 0: 0, 1: 0, 2: 2, 3: 2, 4: 2, 5: 45, 6: 45, 7: 3, 8: 3, 9: 80, 10: 80, 11: 53, 12: 61, 13: 82, 14: 82, 15: 65,
    16: 85, 17: 85, 18: 73, 19: 82, 20: 82, 21: 82, 22: 85, 23: 85, 24: 71, 25: 86, 26: 86, 27: 75, 28: 95, 29: 95, 30: 95 };

  /** Met Office DataHub site-specific hourly GeoJSON. Units: degC, m/s, mm, %. */
  function fromMetOffice(json, grid) {
    var meta = Models.byId.metoffice_datahub, d = blank(grid), idx = indexOf(grid), any = false;
    var f = json && json.features && json.features[0];
    var ts = (f && f.properties && f.properties.timeSeries) || [];
    ts.forEach(function (e) {
      var t = Date.parse(e.time) / 1000, i = idx[t];
      if (i == null) return;
      if (e.screenTemperature != null) { d.temperature_2m[i] = e.screenTemperature; any = true; }
      if (e.feelsLikeTemperature != null) d.apparent_temperature[i] = e.feelsLikeTemperature;
      if (e.screenRelativeHumidity != null) d.relative_humidity_2m[i] = e.screenRelativeHumidity;
      if (e.windSpeed10m != null) d.wind_speed_10m[i] = e.windSpeed10m * 3.6;
      if (e.windDirectionFrom10m != null) d.wind_direction_10m[i] = e.windDirectionFrom10m;
      if (e.windGustSpeed10m != null) d.wind_gusts_10m[i] = e.windGustSpeed10m * 3.6;
      if (e.screenDewPointTemperature != null) d.dew_point_2m[i] = e.screenDewPointTemperature;
      if (e.mslp != null) d.pressure_msl[i] = e.mslp / 100; // Pa to hPa
      if (e.visibility != null) d.visibility[i] = e.visibility; // metres
      if (e.totalPrecipAmount != null) d.precipitation[i] = e.totalPrecipAmount;
      if (e.probOfPrecipitation != null) d.precipitation_probability[i] = e.probOfPrecipitation;
      if (e.significantWeatherCode != null && MO_CODES.hasOwnProperty(e.significantWeatherCode)) d.weather_code[i] = MO_CODES[e.significantWeatherCode];
    });
    var loc = f && f.properties && f.properties.location;
    return { meta: meta, d: d, ok: any, place: loc && loc.name };
  }

  // ---------- Met Office blended forecast (1.18) ----------
  /*
   * The Met Office's final blend of its own and other centres' models, for about 8,700 sites. The answer (CoverageJSON) gives
   * each quantity at 5% to 95% likelihood; the middle one (50%) is the forecast, and the rain chance is read off where
   * the hourly rain passes 0.1 mm. Hourly to about 5 days, then every 3 hours. Units as the Met Office's own published
   * files (checked 2026-12-24): kelvin, pascals, metres (rain too), m/s, and 0 to 1 for cloud and humidity.
   */
  var BPF_NAMES = { temp: /^airTemperature(1p5m)?$/, feels: /^feelsLikeTemperature(1p5m)?$/, hum: /^relativeHumidity(1p5m)?$/, press: /^airPressureAtSeaLevel$/,
    wind: /^windSpeed10m$/, gust1: /^windSpeedOfGust10mMaximumPt01h$/, gust3: /^windSpeedOfGust10mMaximumPt03h$/, dir: /^windFromDirection10m(Mean)?$/, vis: /^visibilityInAir(1p5m)?$/,
    cloud: /^cloudAreaFraction$/, rain1: /^lweThicknessOfPrecipitationAmountSumPt01h$/, rain3: /^lweThicknessOfPrecipitationAmountSumPt03h$/, code1: /^weatherCodePt01h$/, code3: /^weatherCodePt03h$/ };

  /** Chance (0 to 100) that a quantity is at least limit, from its values at rising percentiles. */
  function chanceOver(pct, vals, limit) {
    var a = [];
    pct.forEach(function (p, i) { if (vals[i] != null) a.push([+p, vals[i]]); });
    if (!a.length) return null;
    a.sort(function (x, y) { return x[0] - y[0]; });
    var first = a[0], last = a[a.length - 1];
    if (first[1] >= limit) return 100 - first[0] / 2;
    if (last[1] < limit) return (100 - last[0]) * Math.max(0, last[1]) / limit;
    for (var i = 1; i < a.length; i++) if (a[i][1] >= limit) {
      var x0 = a[i - 1], x1 = a[i];
      return 100 - (x0[0] + (x1[0] - x0[0]) * (limit - x0[1]) / (x1[1] - x0[1]));
    }
    return 0;
  }

  /** The Met Office's answer cut down to what the app uses: { site: {lat, lon, alt}, s: { name: {t, v, p} } }. */
  function bpfCompact(json) {
    var covs = json && (json.coverages || (json.ranges ? [json] : [])), out = { site: null, s: {} };
    (covs || []).forEach(function (c) {
      var dom = c.domain && c.domain.axes ? c.domain : json.domain, ax = dom && dom.axes;
      if (!ax || !ax.t || !ax.t.values) return;
      if (!out.site && ax.x && ax.y && ax.x.values && ax.y.values) out.site = { lat: +ax.y.values[0], lon: +ax.x.values[0], alt: ax.z && ax.z.values ? +ax.z.values[0] : null };
      var times = ax.t.values.map(function (t) { return Date.parse(t) / 1000; });
      Object.keys(c.ranges || {}).forEach(function (id) {
        var name = Object.keys(BPF_NAMES).find(function (k) { return BPF_NAMES[k].test(id); }), R = c.ranges[id];
        if (!name || !R || !R.values) return;
        var names = R.axisNames || ["t"], shape = R.shape || [R.values.length], step = [], k = 1;
        for (var q = names.length - 1; q >= 0; q--) { step[q] = k; k *= shape[q]; }
        var ti = names.indexOf("t"), pi = names.findIndex(function (a) { return /percentile/i.test(a); });
        if (ti < 0) return;
        var pct = pi >= 0 && ax[names[pi]] && ax[names[pi]].values ? ax[names[pi]].values.map(Number) : null;
        var mid = pct ? pct.indexOf(50) : 0;
        if (mid < 0) return;
        var at = function (p, t) { return R.values[p * (pi >= 0 ? step[pi] : 0) + t * step[ti]]; };
        var P = (c.parameters || json.parameters || {})[id], unit = P && P.unit ? JSON.stringify(P.unit) : "";
        var conv = function (v) {
          if (v == null || isNaN(v)) return null;
          if (name === "temp" || name === "feels") return v > 150 ? v - 273.15 : v;
          if (name === "press") return v > 2000 ? v / 100 : v;
          if (name === "wind" || name === "gust1" || name === "gust3") return v * 3.6;
          if (name === "cloud" || name === "hum") return /%/.test(unit) ? v : v * 100;
          if (name === "rain1" || name === "rain3") return /mm|kg/.test(unit) ? v : v * 1000;
          return v;
        };
        var o = { t: [], v: [] }, rain = name === "rain1" || name === "rain3";
        if (rain && pct) o.p = [];
        times.forEach(function (t, i) {
          var v = conv(at(mid, i));
          if (v == null) return;
          o.t.push(t); o.v.push(Math.round(v * 100) / 100);
          if (o.p) o.p.push(Math.round(chanceOver(pct, pct.map(function (x, j) { return conv(at(j, i)); }), WET)));
        });
        if (o.t.length) out.s[name] = o;
      });
    });
    return out;
  }

  /** The cut-down blended forecast lined up with the app's hours. Three-hourly parts are filled in between. */
  function fromBlended(c, grid) {
    var meta = Models.byId.metoffice_blended, d = blank(grid), idx = indexOf(grid), S = (c && c.s) || {};
    function smooth(name, v) { // quantities at a moment: straight line between the times given, up to 3 hours apart
      var o = S[name]; if (!o) return;
      o.t.forEach(function (t, k) {
        if (idx[t] != null) d[v][idx[t]] = o.v[k];
        if (!k) return;
        var t0 = o.t[k - 1], gap = t - t0;
        if (gap <= 3600 || gap > 3 * 3600) return;
        for (var x = t0 + 3600; x < t; x += 3600) if (idx[x] != null) d[v][idx[x]] = o.v[k - 1] + (o.v[k] - o.v[k - 1]) * (x - t0) / gap;
      });
    }
    function hold(name, v, hours, share, prob) { // quantities over a period: given at its end, used for each hour in it
      var o = S[name]; if (!o) return;
      o.t.forEach(function (t, k) {
        for (var h = 0; h < hours; h++) {
          var i = idx[t - h * 3600];
          if (i == null || d[v][i] != null) continue;
          d[v][i] = share ? o.v[k] / hours : o.v[k];
          if (prob && o.p && o.p[k] != null) d.precipitation_probability[i] = o.p[k];
        }
      });
    }
    smooth("temp", "temperature_2m"); smooth("feels", "apparent_temperature"); smooth("hum", "relative_humidity_2m"); smooth("press", "pressure_msl");
    smooth("wind", "wind_speed_10m"); smooth("cloud", "cloud_cover"); smooth("vis", "visibility");
    hold("dir", "wind_direction_10m", 1); hold("dir", "wind_direction_10m", 3);
    hold("gust1", "wind_gusts_10m", 1); hold("gust3", "wind_gusts_10m", 3);
    hold("rain1", "precipitation", 1, true, true); hold("rain3", "precipitation", 3, true, true);
    ["code1", "code3"].forEach(function (n) {
      var o = S[n]; if (!o) return;
      o.t.forEach(function (t, k) {
        for (var h = 0; h < (n === "code1" ? 1 : 3); h++) {
          var i = idx[t - h * 3600];
          if (i != null && d.weather_code[i] == null && MO_CODES.hasOwnProperty(o.v[k])) d.weather_code[i] = MO_CODES[o.v[k]];
        }
      });
    });
    dewFrom(d);
    return { meta: meta, d: d, ok: d.temperature_2m.some(function (x) { return x != null; }), site: c && c.site };
  }

  /** Dew point from temperature and humidity (Magnus formula), where a source gives only those. */
  function dewFrom(d) {
    d.temperature_2m.forEach(function (T, i) {
      var h = d.relative_humidity_2m[i];
      if (T == null || !h || d.dew_point_2m[i] != null) return;
      var g = Math.log(h / 100) + 17.62 * T / (243.12 + T);
      d.dew_point_2m[i] = 243.12 * g / (17.62 - g);
    });
  }

  // ---------- DWD MOSMIX (1.18) ----------
  /** DWD's file (over 100 quantities, 300 KB) cut down to the ones used here. */
  function mosmixTrim(xml) {
    xml = xml || "";
    var a = xml.indexOf("<dwd:TimeStep>"), b = xml.lastIndexOf("</dwd:TimeStep>"); if (a < 0 || b < 0) return null;
    return xml.slice(a, b + 15).replace(/\s+/g, "") + ["TTT", "Td", "N", "FF", "DD", "FX1", "RR1c", "R101", "PPPP", "VV", "ww"].map(function (n) {
      var at = xml.indexOf('elementName="' + n + '"'), e = xml.indexOf("</dwd:value>", at);
      return at < 0 || e < 0 ? "" : xml.slice(at, e + 12).replace(/\s+/g, " ");
    }).join("");
  }
  /*
   * DWD's station forecast: ICON and ECMWF corrected with what that weather station has measured over the years. Kelvin, m/s and
   * pascals; rain is for the hour before the time given. station: { id, km, elev }. The temperature is moved to the
   * height of the place (6.5 °C a kilometre), and a station further away counts for less.
   */
  function fromMosmix(xml, grid, station) {
    var meta = Models.byId.dwd_mosmix, d = blank(grid), idx = indexOf(grid);
    var times = [], re = /<dwd:TimeStep>([^<]+)</g, m;
    while ((m = re.exec(xml || ""))) times.push(Date.parse(m[1]) / 1000);
    function el(name) {
      var at = (xml || "").indexOf('elementName="' + name + '"'); if (at < 0) return null;
      var a = xml.indexOf("<dwd:value>", at), b = xml.indexOf("</dwd:value>", a); if (a < 0 || b < 0) return null;
      return xml.slice(a + 11, b).trim().split(/\s+/).map(function (x) { return x === "-" ? null : +x; });
    }
    var up = station && station.elev != null && grid.elevation != null ? (station.elev - grid.elevation) * 0.0065 : 0;
    function put(name, v, f) {
      var a = el(name); if (!a || a.length !== times.length) return;
      a.forEach(function (x, k) { var i = idx[times[k]]; if (i != null && x != null && !isNaN(x)) { var y = f(x, k); if (y != null) d[v][i] = y; } });
    }
    put("TTT", "temperature_2m", function (x) { return x - 273.15 + up; });
    put("Td", "dew_point_2m", function (x) { return x - 273.15; });
    put("N", "cloud_cover", function (x) { return x; });
    put("FF", "wind_speed_10m", function (x) { return x * 3.6; });
    put("DD", "wind_direction_10m", function (x) { return x; });
    put("FX1", "wind_gusts_10m", function (x) { return x * 3.6; });
    put("RR1c", "precipitation", function (x) { return x; });
    put("R101", "precipitation_probability", function (x) { return x; });
    put("PPPP", "pressure_msl", function (x) { return x / 100; });
    put("VV", "visibility", function (x) { return x; });
    var SLEET = { 49: 48, 68: 71, 69: 73, 83: 85, 84: 86 };
    put("ww", "weather_code", function (x) { return x < 4 ? null : SLEET[x] || (group(x) !== "dry" ? x : null); });
    d.weather_code.forEach(function (c, i) { var n = d.cloud_cover[i]; if (c == null && n != null) d.weather_code[i] = n < 20 ? 0 : n < 45 ? 1 : n < 75 ? 2 : 3; });
    d.temperature_2m.forEach(function (T, i) { // humidity from temperature and dew point
      var D = d.dew_point_2m[i]; if (T == null || D == null) return;
      if (D > T) D = d.dew_point_2m[i] = T;
      d.relative_humidity_2m[i] = Math.min(100, 100 * Math.exp(17.62 * D / (243.12 + D) - 17.62 * T / (243.12 + T)));
    });
    var km = station && station.km != null ? station.km : 0;
    if (km > RAIN_KM) dropRain(d);
    return { meta: meta, d: d, ok: d.temperature_2m.some(function (x) { return x != null; }), scale: nearScale(km), station: station };
  }

  // ---------- local dates ----------
  function dayFormatter(tz) {
    var f;
    try { f = new Intl.DateTimeFormat("en-GB", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }); }
    catch (e) { f = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }); }
    return function (t) {
      var p = {};
      f.formatToParts(new Date(t * 1000)).forEach(function (x) { p[x.type] = x.value; });
      return { date: p.year + "-" + p.month + "-" + p.day, hour: +p.hour % 24 };
    };
  }

  // ---------- the consensus ----------
  // share: how many different forecasts of the family are present (near-copies count as one, see tally)
  function weightOf(meta, lead, famCount) {
    var w = meta.weight;
    if (meta.hiRes && lead <= 48) w *= 1.25;
    if (meta.ai && lead > 72) w *= 1.1;
    if (meta.ens) w *= lead <= 72 ? 0.7 : lead <= 168 ? 1.25 : 1.5; // 1.9: ensemble means win after about day 3
    return w / Math.sqrt(famCount);
  }

  /**
   * 1.18: how a family's vote is split. Sources marked with the same "kin" in models.js are near-copies of one
   * another (the same model at another size, or a site forecast made from it), so together they get the vote of one;
   * then the family's different forecasts share as before (each divided by the square root of how many there are).
   * A source's own scale (a weather station further away counts less) comes on top.
   */
  function tally(members) {
    var kin = {}, fam = {};
    members.forEach(function (m) {
      var k = m.meta.kin || m.meta.id;
      if (!kin[k]) { kin[k] = 0; fam[m.meta.family] = (fam[m.meta.family] || 0) + 1; }
      kin[k]++;
    });
    return function (m, lead) {
      var n = kin[m.meta.kin || m.meta.id], w = weightOf(m.meta, lead, fam[m.meta.family]);
      if (n > 1) w /= n;
      return m.scale != null ? w * m.scale : w;
    };
  }

  /** Gathers [{id, v, w}] for one quantity at one hour. */
  function collect(members, v, i, lead) {
    var present = members.filter(function (m) { var arr = m.d[v]; return m.ok && arr && arr[i] != null && !isNaN(arr[i]); });
    var weigh = tally(present);
    return present.map(function (m) { return { id: m.meta.id, v: m.d[v][i], w: weigh(m, lead) }; });
  }

  function consensus(grid, members, opts) {
    opts = opts || {};
    var now = opts.now != null ? opts.now : Date.now() / 1000;
    // 1.20: a kept forecast is as old as its fetching (opts.at, seconds), so its hours are further ahead than they look, and it is less sure
    var from = opts.at != null ? Math.min(now, opts.at) : now, trust = keptTrust((now - from) / 3600, opts.km);
    var local = dayFormatter(grid.tz);
    var hours = [];
    var used = members.filter(function (m) { return m.ok; });

    grid.times.forEach(function (t, i) {
      var lead = Math.max(0, (t - from) / 3600);
      var temp = collect(used, "temperature_2m", i, lead);
      if (temp.length === 0) return;
      var H = { t: t, i: i, lead: lead, local: local(t) };
      var rt = robust(temp, FLOOR.temperature_2m);
      H.temp = rt.mean; H.tempSd = rt.sd; H.tempMin = rt.min; H.tempMax = rt.max; H.n = rt.n; H.kept = rt.kept;
      H.dropped = rt.dropped;
      H.agree = temp.filter(function (x) { return !rt.dropped[x.id] && Math.abs(x.v - rt.mean) <= 1; }).length;
      H.values = {};
      temp.forEach(function (x) { H.values[x.id] = { temp: x.v, w: x.w, out: !!rt.dropped[x.id] }; });

      var simple = { apparent_temperature: "feels", relative_humidity_2m: "humidity", cloud_cover: "cloud", wind_speed_10m: "wind", wind_gusts_10m: "gust",
        dew_point_2m: "dew", pressure_msl: "pressure" };
      Object.keys(simple).forEach(function (v) {
        var r = robust(collect(used, v, i, lead), FLOOR[v]);
        H[simple[v]] = r ? r.mean : null;
        if (v === "wind_speed_10m") H.windSd = r ? r.sd : null;
      });
      if (H.gust != null && H.wind != null && H.gust < H.wind) H.gust = H.wind;
      if (H.dew != null && H.temp != null && H.dew > H.temp) H.dew = H.temp;
      // visibility runs from a few metres in fog to tens of kilometres, so sources are compared on a log scale
      var rv = robust(collect(used, "visibility", i, lead).filter(function (x) { return x.v > 0; }), FLOOR.visibility, Math.log);
      H.vis = rv ? rv.mean : null;

      var dirs = collect(used, "wind_direction_10m", i, lead);
      H.dir = circularMean(dirs.map(function (x) { return { deg: x.v, w: x.w }; }));

      var pr = collect(used, "precipitation", i, lead);
      var rp = robust(pr, FLOOR.precipitation, Math.log1p);
      H.precip = rp ? rp.mean : null;
      pr.forEach(function (x) { if (H.values[x.id]) { H.values[x.id].precip = x.v; H.values[x.id].precipOut = !!(rp && rp.dropped[x.id]); } });
      var wetW = 0, allW = 0;
      pr.forEach(function (x) { allW += x.w; if (x.v >= WET) wetW += x.w; });
      var frac = allW ? wetW / allW : null;
      var probs = collect(used, "precipitation_probability", i, lead);
      var ens = null;
      if (probs.length) { var s = 0, w = 0; probs.forEach(function (x) { s += x.w * x.v; w += x.w; }); ens = s / w; }
      H.popEnsemble = ens; H.popModels = frac == null ? null : frac * 100;
      H.pop = ens != null && frac != null ? 0.6 * ens + 0.4 * frac * 100 : ens != null ? ens : frac != null ? frac * 100 : null;

      var codes = collect(used, "weather_code", i, lead);
      if (opts.wx) { H.codes = codes; aiWeather(H, opts.wx); } // 1.21: the server's wind, humidity, pressure and chance of rain
      H.code = consensusCode(H.pop || 0, H.precip || 0, H.cloud, codes, H.snowAI, H.was && H.was.vis != null ? (H.vis < 1000 ? true : H.vis >= 3000 ? false : null) : null);

      var cT = scoreSpread(rt.sd, 1.5), cR = H.pop == null ? 60 : scoreRain(H.pop), cW = H.windSd == null ? 60 : scoreSpread(H.windSd, 6);
      var conf = 0.4 * cT + 0.4 * cR + 0.2 * cW;
      if (rt.n < 3) conf *= 0.7;
      conf *= trust;
      H.conf = Math.round(conf); H.confLabel = label(conf);
      H.confParts = { temp: Math.round(cT), rain: Math.round(cR), wind: Math.round(cW) };
      hours.push(H);
    });

    return { hours: hours, days: daily(grid, used, hours, local, now, from, trust), members: members, grid: grid };
  }

  /**
   * 1.20: how much of its confidence a kept forecast still has. Judgement calls: a fifth less for each day of age (about how much faster
   * errors grow with each day ahead), and less with distance, down to 60% at 50 miles. Never under 30%.
   */
  function keptTrust(hours, km) {
    var age = hours > 1 ? 1 - 0.2 * (hours - 1) / 24 : 1, far = km > 5 ? 1 - 0.4 * Math.min(1, (km - 5) / 75) : 1;
    return Math.max(0.3, age * far);
  }

  function daily(grid, members, hours, local, now, from, trust) {
    var today = local(now).date;
    var byDate = {}, dates = [];
    grid.times.forEach(function (t, i) {
      var l = local(t);
      if (!byDate[l.date]) { byDate[l.date] = []; dates.push(l.date); }
      byDate[l.date].push(i);
    });
    var hourByIndex = {};
    hours.forEach(function (H) { hourByIndex[H.i] = H; });

    var days = [];
    dates.forEach(function (date, di) {
      if (date < today) return; // 1.20: a forecast kept since yesterday or before starts at today
      var idxs = byDate[date];
      var lead = Math.max(0, (grid.times[idxs[0]] - from) / 3600 + 12);
      // Rain, wind and the day's picture only count the hours still to come (rain is labelled by the end of its
      // hour, so the hour in progress counts). Highs and lows use the whole day.
      var ahead = idxs.filter(function (i) { return grid.times[i] > now; });
      if (!ahead.length) ahead = idxs;
      var isAhead = {};
      ahead.forEach(function (i) { isAhead[i] = true; });
      var st = aiSpan(spanStats(members, idxs, ahead, lead), ahead.map(function (i) { return hourByIndex[i]; }));
      if (!st) return;
      var rSum = st.rSum, pop = st.pop;

      // the day's picture comes from the combined daytime hours (07:00 to 19:00)
      var dayHours = ahead.map(function (i) { return hourByIndex[i]; }).filter(function (H) { return H && H.local.hour >= 7 && H.local.hour <= 19; });
      if (!dayHours.length) dayHours = ahead.map(function (i) { return hourByIndex[i]; }).filter(Boolean);
      var code = null;
      if (dayHours.length) {
        var cloud = 0, nc = 0, wetCodes = [];
        dayHours.forEach(function (H) { if (H.cloud != null) { cloud += H.cloud; nc++; } if (group(H.code) !== "dry" && group(H.code) !== "fog") wetCodes.push(H.code); });
        cloud = nc ? cloud / nc : null;
        if (pop != null && pop >= 50 && !wetCodes.length) { // the rain falls at night: take the type from any hour of the day
          ahead.forEach(function (i) { var H = hourByIndex[i]; if (H && group(H.code) !== "dry" && group(H.code) !== "fog") wetCodes.push(H.code); });
        }
        if (pop != null && pop >= 50 && wetCodes.length) {
          var g = {}; wetCodes.forEach(function (c) { g[group(c)] = (g[group(c)] || 0) + 1; });
          var amount = rSum ? rSum.mean : 0, level = amount < 2 ? 0 : amount < 10 ? 1 : 2;
          if (g.thunder) code = 95;
          else if ((g.snow || 0) >= wetCodes.length / 2) code = [71, 73, 75][level];
          else if ((g.showers || 0) >= (g.rain || 0) + (g.drizzle || 0)) code = [80, 81, 82][level];
          else if ((g.drizzle || 0) > (g.rain || 0) && !tooWet(amount, ahead.filter(function (i) { var k = hourByIndex[i] ? group(hourByIndex[i].code) : "dry"; return k !== "dry" && k !== "fog"; }).length)) code = 53;
          else code = [61, 63, 65][level];
        } else if (pop != null && pop >= 50) { // rain likely but spread thinly over the hours
          var amt = rSum ? rSum.mean : 0;
          code = amt < 2 ? 61 : amt < 10 ? 63 : 65;
        } else if (cloud != null) {
          code = cloud < 20 ? 0 : cloud < 45 ? 1 : cloud < 75 ? 2 : 3;
          if (pop != null && pop >= 35 && wetCodes.length) code = 80;
        }
      }
      // the night's picture: 19:00 to 07:00 the next morning, from the combined hours still to come
      var nightHours = idxs.concat(byDate[dates[di + 1]] || []).map(function (i) { return hourByIndex[i]; }).filter(function (H) {
        return H && H.t > now - 3600 && ((H.local.date === date && H.local.hour >= 19) || (H.local.date !== date && H.local.hour < 7));
      });
      var nightCode = picture(nightHours);
      // 1.17: the day (07:00 to 19:00) and the night after it (19:00 to 07:00) on their own
      var next = byDate[dates[di + 1]] || [];
      function hourOf(i) { return local(grid.times[i]).hour; }
      var dayPart = spanPart(idxs.filter(function (i) { var h = hourOf(i); return h >= 7 && h <= 19; }));
      var nightPart = spanPart(idxs.filter(function (i) { return hourOf(i) >= 19; }).concat(next.filter(function (i) { return hourOf(i) <= 7; })));
      function spanPart(span) {
        if (span.length < 3) return null;
        // rain is labelled by the end of its hour, so the first hour's rain fell before this part began
        var wet = span.slice(1), left = wet.filter(function (i) { return grid.times[i] > now; }), use = left.length ? left : wet;
        var s = aiSpan(spanStats(members, span, use, Math.max(0, (grid.times[span[0]] - from) / 3600 + 6)), use.map(function (i) { return hourByIndex[i]; }));
        if (!s) return null;
        var o = spanResult(s, trust);
        o.code = spanPicture(s, use.map(function (i) { return hourByIndex[i]; }).filter(Boolean));
        o.from = grid.times[span[0]]; o.to = grid.times[span[span.length - 1]];
        o.partial = left.length > 0 && left.length < wet.length; o.over = !left.length;
        return o;
      }
      var out = spanResult(st, trust);
      out.date = date; out.partial = ahead.length < idxs.length; out.code = code; out.nightCode = nightCode;
      out.day = dayPart; out.night = nightPart;
      days.push(out);
    });
    return days;
  }

  /** What every source says about one run of hours: highs and lows over span, rain and wind over ahead. */
  function spanStats(members, span, ahead, lead) {
    var per = [];
    members.forEach(function (m) {
      var T = m.d.temperature_2m; if (!T) return;
      var vals = span.map(function (i) { return T[i]; }).filter(function (x) { return x != null; });
      if (vals.length < Math.min(20, span.length - 2)) return; // the source must cover nearly all of it
      var P = m.d.precipitation, G = m.d.wind_gusts_10m, W = m.d.wind_speed_10m, PP = m.d.precipitation_probability;
      var sum = 0, hasP = false, gmax = null, wmax = null, ppmax = null;
      ahead.forEach(function (i) {
        if (P && P[i] != null) { sum += P[i]; hasP = true; }
        if (G && G[i] != null) gmax = gmax == null ? G[i] : Math.max(gmax, G[i]);
        if (W && W[i] != null) wmax = wmax == null ? W[i] : Math.max(wmax, W[i]);
        if (PP && PP[i] != null) ppmax = ppmax == null ? PP[i] : Math.max(ppmax, PP[i]);
      });
      per.push({ m: m, max: Math.max.apply(null, vals), min: Math.min.apply(null, vals), sum: hasP ? sum : null, gust: gmax, wind: wmax, ppmax: ppmax,
        says: sourceSays(m, ahead, hasP ? sum : null, gmax, wmax) });
    });
    if (!per.length) return null;
    var weigh = tally(per.map(function (p) { return p.m; }));
    per.forEach(function (p) { p.w = weigh(p.m, lead); p.id = p.m.meta.id; });
    function pick(key, floor, tf) {
      return robust(per.filter(function (p) { return p[key] != null; }).map(function (p) { return { id: p.id, v: p[key], w: p.w }; }), floor, tf);
    }
    var wetW = 0, allW = 0, ppS = 0, ppW = 0;
    per.forEach(function (p) {
      if (p.sum != null) { allW += p.w; if (p.sum >= WET_DAY) wetW += p.w; }
      if (p.ppmax != null) { ppS += p.w * p.ppmax; ppW += p.w; }
    });
    var frac = allW ? wetW / allW * 100 : null, ens = ppW ? ppS / ppW : null;
    return { per: per, rMax: pick("max", 0.8), rMin: pick("min", 0.8), rSum: pick("sum", FLOOR.precipitation, Math.log1p), rGust: pick("gust", 6), rWind: pick("wind", 4),
      pop: frac != null && ens != null ? 0.5 * frac + 0.5 * ens : frac != null ? frac : ens };
  }

  // ---------- the AI's wind, humidity, pressure and chance of rain (1.21) ----------
  /**
   * x: the server's answer, { t0, t1 (its newest measurement), wind, gust, dew, press, rain (%), snow (%: how likely what falls is snow) } by the hour, with only the figures it does better
   * than the average. They count in full up to 60 hours ahead, and until 84 hours it changes
   * over to the average moved the AI's usual way (x.far, 1.22; without it, the average alone). The average stays in H.was.
   * 1.22: also vis (metres), dir (degrees), mm (rain in the hour) and cl (points of cloud cover to add, from how much sunshine the AI expects); uvx is for aiUV.
   * Chance of rain: part (0 to 1) says how much the AI counts next to the chance from the sources' own groups of forecasts; the server learns it.
   */
  function aiWeather(H, x) {
    var i = (H.t - x.t0) / 3600, part = Math.min(1, (84 - (H.t - x.t1) / 3600) / 24), was = {};
    var far = x.far; // 1.22: beyond the AI's own hours, and in any gap: the average, moved by what the AI has decided here lately
    part = Math.max(0, part);
    if (!part && !far) return;
    function later(k) { // the average, moved the AI's way
      var v = H[k];
      if (!far) return v;
      if (k === "wind" || k === "gust" || k === "precip" || k === "vis") return v * (far[k] == null ? 1 : far[k]);
      if (k === "pop") { var o = Math.max(0.1, Math.min(99.9, v)) / 100; return v <= 0 ? 0 : 100 / (1 + (1 - o) / o * Math.exp(-(far.pop || 0))); }
      return v + (far[k] || 0);
    }
    function mix(k, name) {
      var v = x[name] && x[name][i];
      if (H[k] == null) return;
      if (v == null || isNaN(v) || !part) { if (far) { was[k] = H[k]; H[k] = later(k); } return; }
      if (k === "pop" && H.popEnsemble != null) { var a = x.part == null ? 0.4 : x.part; v = (1 - a) * H.popEnsemble + a * v; }
      was[k] = H[k]; H[k] = part * v + (1 - part) * later(k);
    }
    mix("wind", "wind"); mix("gust", "gust"); mix("dew", "dew"); mix("pressure", "press"); mix("pop", "rain"); mix("vis", "vis"); mix("precip", "mm");
    var cl = x.cl && x.cl[i], dir = x.dir && x.dir[i];
    if ((cl != null && part || far) && H.cloud != null) { was.cloud = H.cloud; H.cloud = Math.max(0, Math.min(100, H.cloud + (cl != null ? part * cl + (1 - part) * (far && far.cloud || 0) : far.cloud || 0))); }
    if ((dir != null && part || far) && H.dir != null) { was.dir = H.dir; var turned = (H.dir + (far && far.dir || 0) + 360) % 360; H.dir = dir != null ? circularMean([{ deg: dir, w: part }, { deg: turned, w: 1 - part }]) : turned; }
    var sn = x.snow && x.snow[i];
    if (sn != null && part >= 0.5) H.snowAI = sn / 100;
    else if (far && H.temp != null && H.dew != null) H.snowAI = snowChance(H.temp + (far.temp || 0), H.dew);
    if (!Object.keys(was).length) return;
    if (H.gust != null && H.gust < H.wind) { if (was.gust == null) was.gust = H.gust; H.gust = H.wind; }
    if (H.feels != null) { was.feels = H.feels; H.feels += (was.dew != null ? 0.33 * (vapour(H.dew) - vapour(was.dew)) : 0) - (was.wind != null ? 0.7 * (H.wind - was.wind) / 3.6 : 0); } // Steadman's formula
    H.was = was;
  }
  /**
   * The chance that what falls is snow, from the temperature the air cools to as rain or snow falls through it (the wet-bulb temperature).
   * Measured from 30,890 reports of rain and snow at 17 UK airports, February 2024 to December 2026: even chances at 0.65 °C.
   */
  function snowChance(t, dew) {
    var a = Math.min(t, dew), b = t, e = vapour(a);
    for (var i = 0; i < 20; i++) { var m = (a + b) / 2; if (vapour(m) - 0.665 * (t - m) > e) b = m; else a = m; }
    return 1 / (1 + Math.exp(((a + b) / 2 - 0.65) * 1.8));
  }
  function vapour(dew) { return 6.105 * Math.exp(17.27 * dew / (237.7 + dew)); } // hPa
  /** Humidity from the AI's dew point and whichever temperature is showing. */
  function aiHumidity(H) {
    if (!H.was || H.was.dew == null || H.temp == null) return;
    if (H.dew > H.temp) H.dew = H.temp;
    if (H.was.humidity == null) H.was.humidity = H.humidity;
    H.humidity = Math.min(100, 100 * vapour(H.dew) / vapour(H.temp));
  }
  /** Moves a day's or a night's wind, gusts and chance of rain by as much as its hours moved. */
  function aiSpan(s, hours) {
    var L = hours.filter(function (H) { return H && H.was; });
    if (!s || !L.length || L.length < 0.75 * hours.length) return s;
    function top(k, before) { var m = null; hours.forEach(function (H) { var v = H && (before && H.was && H.was[k] != null ? H.was[k] : H[k]); if (v != null) m = m == null ? v : Math.max(m, v); }); return m; }
    [["rWind", "wind"], ["rGust", "gust"]].forEach(function (p) {
      if (!s[p[0]] || !L.some(function (H) { return H.was[p[1]] != null; })) return;
      s[p[0]] = Object.assign({}, s[p[0]], { mean: Math.max(0, s[p[0]].mean + top(p[1]) - top(p[1], true)) });
    });
    if (s.rWind && s.rGust && s.rGust.mean < s.rWind.mean) s.rGust = Object.assign({}, s.rGust, { mean: s.rWind.mean });
    if (s.rSum && L.some(function (H) { return H.was.precip != null; })) { // the day's rain moves with its hours
      var p = 0, q = 0;
      hours.forEach(function (H) { if (!H || H.precip == null) return; p += H.precip; q += H.was && H.was.precip != null ? H.was.precip : H.precip; });
      s.rSum = Object.assign({}, s.rSum, { mean: s.rSum.mean * Math.max(0.3, Math.min(3, (p + 0.1) / (q + 0.1))) });
    }
    if (s.pop != null && L.some(function (H) { return H.was.pop != null; })) {
      var a = 0, b = 0;
      hours.forEach(function (H) { if (!H || H.pop == null) return; b += H.pop / 100; a += (H.was && H.was.pop != null ? H.was.pop : H.pop) / 100; });
      var r = Math.max(0.3, Math.min(3, (b + 0.02) / (a + 0.02)));
      s.pop = Math.max(top("pop"), 100 * (1 - Math.pow(1 - Math.min(0.995, s.pop / 100), r))); // never under its wettest hour
    }
    return s;
  }

  // ---------- the AI's temperatures (1.21) ----------
  /**
   * Puts the AI's temperatures (a: the server's answer for this place, { at, t0, temp }) in place of the average, for the hours and days it
   * covers. Everything else stays as it is: confidence and what each source says. The average is kept as avg.
   */
  function useAI(R, a) {
    if (!a || !a.temp) return R;
    var by = {}, n = 0;
    if (a.wx) R.ai = a;
    R.hours.forEach(function (H) {
      var v = a.temp[(H.t - a.t0) / 3600];
      if (v == null || isNaN(v)) return;
      H.avg = H.temp; H.temp = v; H.ai = true; n++;
      if (H.feels != null) H.feels += v - H.avg;
      if (H.dew != null && H.dew > v) H.dew = v;
    });
    R.hours.forEach(aiHumidity);
    if (!n) return R;
    function span(o, list) {
      if (!o || !list.length || list.filter(function (H) { return H.ai; }).length < 0.75 * list.length) return;
      var t = list.map(function (H) { return H.temp; });
      o.avgMax = o.max; o.avgMin = o.min; o.ai = true;
      o.max = Math.max.apply(null, t); o.min = Math.min.apply(null, t);
    }
    R.hours.forEach(function (H) { (by[H.local.date] = by[H.local.date] || []).push(H); });
    R.days.forEach(function (d) {
      span(d, by[d.date] || []);
      ["day", "night"].forEach(function (p) { if (d[p]) span(d[p], R.hours.filter(function (H) { return H.t >= d[p].from && H.t <= d[p].to; })); });
    });
    R.ai = a;
    return R;
  }

  // ---------- what each source expects (1.18) ----------
  var GUSTY = 56, WINDY = 39; // km/h: gusts of 35 mph, or a steady wind of force 6 where a source gives no gusts
  var KINDS = ["thunder", "snow", "rain", "fog", "cloud", "part", "clear", "dry"]; // worst first; dry = no rain expected, and the source gives no cloud

  /**
   * One source's own weather for a run of hours: { kind, code, windy, sky, mm }. Rain or snow when its own total is at least
   * WET_DAY, otherwise fog or the sky from its own cloud. Sources that give no rain figure (the ensemble means) are
   * marked sky: true; they only describe the cloud, so they are never counted as a vote for a dry day.
   */
  function sourceSays(m, idxs, mm, gust, wind) {
    var C = m.d.weather_code || [], N = m.d.cloud_cover || [], P = m.d.precipitation || [], T = m.d.temperature_2m || [];
    var windy = gust != null ? gust >= GUSTY : wind != null ? wind >= WINDY : null;
    var o = { kind: null, code: null, windy: windy, sky: mm == null, mm: mm };
    if (mm != null && mm >= WET_DAY) {
      var all = 0, snow = 0, thunder = 0, codes = [], cold = 0, wetHours = 0;
      idxs.forEach(function (i) {
        var g = group(C[i]);
        if (g === "thunder") thunder++;
        if (P[i] == null || P[i] < WET / 2) return;
        wetHours++; all += P[i];
        if (g && g !== "dry" && g !== "fog") codes.push(C[i]);
        if (g === "snow") snow += P[i];
        if (T[i] != null && T[i] <= 0.5) cold += P[i];
      });
      if (!codes.length && cold >= all / 2 && all > 0) { o.kind = "snow"; o.code = 73; o.unsure = true; return o; } // no weather type given and freezing
      if (thunder) { o.kind = "thunder"; o.code = 95; return o; }
      if (all > 0 && snow >= all / 2) { o.kind = "snow"; o.code = [71, 73, 75][mm < 2 ? 0 : mm < 10 ? 1 : 2]; return o; }
      o.kind = "rain"; o.some = all > 0 && snow >= all / 5; // some of it falls as snow
      o.code = wetPicture(codes.filter(function (c) { return group(c) !== "snow"; }), mm);
      return o;
    }
    var fog = 0, sky = 0, n = 0, nc = 0;
    idxs.forEach(function (i) {
      if (C[i] != null) { nc++; if (group(C[i]) === "fog") fog++; }
      var c = N[i] != null ? N[i] : C[i] != null && C[i] <= 3 ? [0, 30, 60, 100][C[i]] : null;
      if (c != null) { sky += c; n++; }
    });
    if (nc && fog >= nc / 2) { o.kind = "fog"; o.code = 45; return o; }
    if (!n) { if (mm != null) o.kind = "dry"; return o; }
    sky /= n;
    o.code = sky < 20 ? 0 : sky < 45 ? 1 : sky < 75 ? 2 : 3;
    o.kind = o.code === 3 ? "cloud" : o.code === 2 ? "part" : "clear";
    return o;
  }

  /**
   * How the sources split: { n, kinds: [{kind, n, code}] most votes first, windy, windN, lead, agree }. Every source that gives
   * a rain figure has one vote here, left out as an outlier or not, because the disagreement is what this shows.
   * agree is true when at least two thirds of them expect the same thing.
   */
  function split(per) {
    var by = {}, n = 0, windy = 0, windN = 0;
    per.forEach(function (p) {
      var o = p.says;
      if (o.sky || !o.kind) return;
      n++;
      if (o.windy != null) { windN++; if (o.windy) windy++; }
      var k = by[o.kind] || (by[o.kind] = { kind: o.kind, n: 0, codes: {} });
      k.n++; k.codes[o.code] = (k.codes[o.code] || 0) + 1;
    });
    var kinds = Object.keys(by).map(function (k) {
      var c = by[k].codes, best = Object.keys(c).sort(function (a, b) { return c[b] - c[a] || b - a; })[0];
      return { kind: k, n: by[k].n, code: k === "dry" ? null : +best };
    }).sort(function (a, b) { return b.n - a.n || KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind); });
    return { n: n, kinds: kinds, windy: windy, windN: windN, agree: kinds.length > 0 && kinds[0].n * 3 >= n * 2 };
  }

  /** The combined figures, the confidence and each source's own figures for one run of hours. */
  function spanResult(s, trust) {
    var rMax = s.rMax, rMin = s.rMin, rSum = s.rSum, rGust = s.rGust, rWind = s.rWind, pop = s.pop;
    var tSd = ((rMax ? rMax.sd : 0) + (rMin ? rMin.sd : 0)) / 2;
    var cT = scoreSpread(tSd, 1.5), cR = pop == null ? 60 : scoreRain(pop), cW = rWind ? scoreSpread(rWind.sd, 6) : 60;
    var conf = 0.45 * cT + 0.4 * cR + 0.15 * cW;
    if (s.per.length < 3) conf *= 0.7;
    conf *= trust;
    var values = {};
    s.per.forEach(function (p) {
      values[p.id] = { max: p.max, min: p.min, sum: p.sum, outMax: !!(rMax && rMax.dropped[p.id]), outMin: !!(rMin && rMin.dropped[p.id]), outSum: !!(rSum && rSum.dropped[p.id]), says: p.says };
    });
    return { max: rMax.mean, min: rMin.mean, maxSd: rMax.sd, minSd: rMin.sd, maxRange: [rMax.min, rMax.max], minRange: [rMin.min, rMin.max],
      precip: rSum ? rSum.mean : null, pop: pop, gust: rGust ? rGust.mean : null, wind: rWind ? rWind.mean : null,
      n: s.per.length, kept: Math.min(rMax.kept, rMin.kept), conf: Math.round(conf), confLabel: label(conf),
      confParts: { temp: Math.round(cT), rain: Math.round(cR), wind: Math.round(cW) }, values: values, split: split(s.per) };
  }

  /** The picture for the day or the night on its own, so that it agrees with the rain chance shown beside it. */
  function spanPicture(s, hours) {
    if (!hours.length) return null;
    var pop = s.pop, wetCodes = hours.map(function (H) { return H.code; }).filter(function (c) { var g = group(c); return g !== "dry" && g !== "fog"; });
    if (pop != null && pop >= 50) return wetPicture(wetCodes, s.rSum ? s.rSum.mean : 0);
    var fog = hours.filter(function (H) { return group(H.code) === "fog"; }).length;
    if (fog >= hours.length / 2) return 45;
    if (pop != null && pop >= 35 && wetCodes.length) return 80;
    var cloud = 0, n = 0;
    hours.forEach(function (H) { if (H.cloud != null) { cloud += H.cloud; n++; } });
    if (!n) return null;
    cloud /= n;
    return cloud < 20 ? 0 : cloud < 45 ? 1 : cloud < 75 ? 2 : 3;
  }

  /** Too much to call drizzle, whatever the hours are called: over 0.5 mm an hour, or 10 mm in all. */
  function tooWet(amount, hours) { return amount >= 10 || amount / hours > 0.5; }

  /** The kind and strength of rain or snow from the wet hours' codes and the total amount. */
  function wetPicture(codes, amount) {
    var level = amount < 2 ? 0 : amount < 10 ? 1 : 2;
    if (!codes.length) return [61, 63, 65][level]; // rain likely but spread thinly over the hours
    var g = {}; codes.forEach(function (c) { g[group(c)] = (g[group(c)] || 0) + 1; });
    if (g.thunder) return 95;
    if ((g.snow || 0) >= codes.length / 2) return [71, 73, 75][level];
    if ((g.freezing || 0) >= codes.length / 2) return 66;
    if ((g.showers || 0) >= (g.rain || 0) + (g.drizzle || 0)) return [80, 81, 82][level];
    if ((g.drizzle || 0) > (g.rain || 0) && !tooWet(amount, codes.length)) return 53;
    return [61, 63, 65][level];
  }

  /** One picture for a run of combined hours (used for the night): rain if at least two hours are likely wet. */
  function picture(hours) {
    if (!hours.length) return null;
    var wet = hours.filter(function (H) { var g = group(H.code); return H.pop >= 50 && g !== "dry" && g !== "fog"; });
    if (wet.length >= 2 || (wet.length === 1 && hours.length <= 3)) {
      var g = {}, worst = 0, amount = 0;
      wet.forEach(function (H) { var k = group(H.code); g[k] = (g[k] || 0) + 1; amount += H.precip || 0; worst = Math.max(worst, H.code); });
      var level = amount < 2 ? 0 : amount < 10 ? 1 : 2;
      if (g.thunder) return 95;
      if ((g.snow || 0) >= wet.length / 2) return [71, 73, 75][level];
      if ((g.freezing || 0) >= wet.length / 2) return 66;
      if ((g.showers || 0) >= (g.rain || 0) + (g.drizzle || 0)) return [80, 81, 82][level];
      if ((g.drizzle || 0) > (g.rain || 0) && !tooWet(amount, wet.length)) return 53;
      return [61, 63, 65][level];
    }
    var fog = hours.filter(function (H) { return group(H.code) === "fog"; }).length;
    if (fog >= hours.length / 2) return 45;
    var cloud = 0, n = 0;
    hours.forEach(function (H) { if (H.cloud != null) { cloud += H.cloud; n++; } });
    if (!n) return null;
    cloud /= n;
    var code = cloud < 20 ? 0 : cloud < 45 ? 1 : cloud < 75 ? 2 : 3;
    if (wet.length === 1) code = 80;
    return code;
  }

  // ---------- the next two hours, in 15-minute steps ----------
  var NOW_WET = 0.05; // mm in 15 minutes (0.2 mm an hour) counts as rain
  /**
   * Open-Meteo minutely_15 JSON (several models) -> steps for the next two hours.
   * Each step: t (end of the 15 minutes, as Open-Meteo labels sums), rate (combined mm an hour, outliers left out),
   * chance (weighted share of models with rain), snow (share of the rain falling as snow), n (models).
   * Uses the high-detail models; Open-Meteo's own blend (best_match) only where none of them covers the place.
   */
  function nowcast(json, now, steps) {
    var m = json && json.minutely_15;
    if (!m || !m.time || !Models) return null;
    now = now != null ? now : Date.now() / 1000;
    steps = steps || 8;
    var has = function (id) { var a = m["precipitation_" + id]; return a && a.some(function (v) { return v != null; }); };
    var list = Models.NOWCAST.filter(function (x) { return has(x.id); });
    var blend = false;
    if (!list.length && has("best_match")) { list = [{ id: "best_match", name: "Open-Meteo best match", family: "blend", weight: 1 }]; blend = true; }
    if (!list.length) return null;
    var out = [];
    m.time.forEach(function (t, i) {
      if (t <= now || out.length >= steps) return;
      var items = [], fam = {};
      list.forEach(function (x) { var v = m["precipitation_" + x.id][i]; if (v != null) { items.push({ x: x, v: v }); fam[x.family] = (fam[x.family] || 0) + 1; } });
      if (!items.length) return;
      var pts = items.map(function (it) { return { id: it.x.id, v: it.v, w: it.x.weight / Math.sqrt(fam[it.x.family]) }; });
      var r = robust(pts, FLOOR.precipitation / 2, Math.log1p);
      var wetW = 0, allW = 0, snowW = 0, snowAll = 0;
      pts.forEach(function (p) {
        if (r.dropped[p.id]) return;
        allW += p.w; if (p.v >= NOW_WET) wetW += p.w;
        var sn = m["snowfall_" + p.id];
        if (sn && sn[i] != null && p.v >= NOW_WET) { snowAll += p.w; if (sn[i] / 0.7 >= p.v * 0.5) snowW += p.w; } // Open-Meteo: 7 cm of snow is 10 mm of water, so 1 cm is about 1.43 mm (the wrong way round before 1.21)
      });
      out.push({ t: t, rate: Math.max(0, r.mean) * 4, chance: allW ? wetW / allW * 100 : 0, snow: snowAll ? snowW / snowAll : 0, n: items.length,
        values: pts.map(function (p) { return { id: p.id, rate: p.v * 4, out: !!r.dropped[p.id] }; }) });
    });
    if (!out.length) return null;
    return { steps: out, models: list.map(function (x) { return x.id; }), blend: blend };
  }
  /** 1.22: the next 2 hours, moved by as much as the AI moved the rain and the chance of it in the same hours. hours: from consensus() with the AI's figures. */
  function aiNow(N, hours) {
    if (!N || !hours) return N;
    var by = {}, any = false;
    hours.forEach(function (H) { by[H.t] = H; });
    var steps = N.steps.map(function (s) {
      var H = by[Math.ceil(s.t / 3600) * 3600], w = H && H.was; // an hour's rain is labelled with its end
      if (!w || (w.pop == null && w.precip == null)) return s;
      any = true;
      var odds = function (p) { p = Math.max(1, Math.min(99, p)) / 100; return Math.log(p / (1 - p)); };
      var rate = s.rate, chance = s.chance;
      if (w.precip != null) rate *= Math.max(0.3, Math.min(3, (H.precip + 0.05) / (w.precip + 0.05)));
      if (w.pop != null && chance > 0) chance = 100 / (1 + Math.exp(-odds(chance) - (odds(H.pop) - odds(w.pop))));
      return Object.assign({}, s, { rate: rate, chance: chance, snow: H.snowAI != null ? H.snowAI : s.snow });
    });
    return any ? Object.assign({}, N, { steps: steps, ai: true }) : N;
  }
  /** Rain rate words, as the Met Office uses them (mm an hour). */
  function intensity(rate) { return rate < 0.5 ? "light" : rate < 4 ? "moderate" : "heavy"; }

  // ---------- UV ----------
  /**
   * Hourly UV from two independent cloud-aware sources: Open-Meteo's forecast API (Met Office UKV in the UK,
   * NOAA GFS elsewhere) and the CAMS atmosphere service (Open-Meteo air-quality API). Averaged where both answer.
   */
  function uvBlend(fc, cams) {
    var by = {};
    function add(h, src) {
      if (!h || !h.time) return;
      h.time.forEach(function (t, i) {
        var u = h.uv_index ? h.uv_index[i] : null, c = h.uv_index_clear_sky ? h.uv_index_clear_sky[i] : null;
        if (u == null && c == null) return;
        var e = by[t] || (by[t] = { t: t, uv: [], clear: [] });
        if (u != null) e.uv.push(u);
        if (c != null) e.clear.push(c);
        e[src] = u;
      });
    }
    add(fc && fc.hourly, "fc"); add(cams && cams.hourly, "cams");
    var mean = function (a) { return a.length ? a.reduce(function (x, y) { return x + y; }, 0) / a.length : null; };
    return Object.keys(by).map(Number).sort(function (a, b) { return a - b; }).map(function (t) {
      var e = by[t];
      return { t: t, uv: mean(e.uv), clear: mean(e.clear), fc: e.fc == null ? null : e.fc, cams: e.cams == null ? null : e.cams };
    });
  }
  /** 1.22: the UV moved by how much more or less sunshine the AI expects than the average does (x.uvx, by the hour). The two sources' own average stays as avg. */
  function aiUV(list, x) {
    if (!x || !x.uvx) return list;
    return list.map(function (u) {
      var i = (u.t - x.t0) / 3600, f = x.uvx[i], part = Math.min(1, (84 - (u.t - x.t1) / 3600) / 24);
      var g = x.far && x.far.uv || null; part = Math.max(0, part);
      if (u.uv == null || ((f == null || !part) && !g)) return u;
      var v = u.uv * (f == null || !part ? g : part * f + (1 - part) * (g || 1));
      return Object.assign({}, u, { avg: u.uv, uv: u.clear != null ? Math.min(v, Math.max(u.uv, u.clear * 1.1)) : v });
    });
  }

  /** WHO UV index bands. */
  function uvLevel(uv) {
    if (uv == null) return null;
    var u = Math.round(uv);
    return u <= 2 ? "Low" : u <= 5 ? "Moderate" : u <= 7 ? "High" : u <= 10 ? "Very high" : "Extreme";
  }
  // Minimal erythema dose (J/m² erythemally weighted) by Fitzpatrick skin type I to VI.
  var MED = [200, 250, 300, 450, 600, 1000];
  /** Minutes in the sun before reddening, unprotected. 1 UV index = 0.025 W/m², so minutes = MED / (UV × 1.5). */
  function burnMinutes(uv, skin) {
    if (uv == null || uv < 0.5) return null;
    return MED[Math.max(0, Math.min(5, (skin || 2) - 1))] / (uv * 1.5);
  }

  var api = { useAI: useAI, aiNow: aiNow, snowChance: snowChance, aiWeather: aiWeather, aiUV: aiUV, tally: tally, robust: robust, wmedian: wmedian, circularMean: circularMean, group: group, consensusCode: consensusCode,
    fromOpenMeteo: fromOpenMeteo, fromEnsemble: fromEnsemble, fromMetNo: fromMetNo, fromMetOffice: fromMetOffice, metnoCode: metnoCode,
    fromBlended: fromBlended, bpfCompact: bpfCompact, chanceOver: chanceOver, fromMosmix: fromMosmix, fromNearby: fromNearby, nearScale: nearScale, mosmixTrim: mosmixTrim, sourceSays: sourceSays, split: split,
    gridWithout: gridWithout, keptTrust: keptTrust, consensus: consensus, label: label, dayFormatter: dayFormatter, picture: picture,
    nowcast: nowcast, intensity: intensity, uvBlend: uvBlend, uvLevel: uvLevel, burnMinutes: burnMinutes };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SJEngine = api;
})(this);
