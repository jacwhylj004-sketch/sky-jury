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
  function consensusCode(pop, amount, cloud, codes) {
    var wet = 0, kinds = { thunder: 0, snow: 0, freezing: 0, showers: 0, rain: 0, drizzle: 0 }, fog = 0, all = 0;
    codes.forEach(function (c) {
      var g = group(c.v); all += c.w;
      if (g === "fog") fog += c.w;
      if (kinds.hasOwnProperty(g)) { kinds[g] += c.w; wet += c.w; }
    });
    if (pop >= 50 && amount >= 0.05 && wet > 0) {
      var level = amount < 0.5 ? 0 : amount < 4 ? 1 : 2;
      if (kinds.thunder >= 0.3 * wet) return 95;
      if (kinds.snow >= 0.5 * wet) return [71, 73, 75][level];
      if (kinds.freezing >= 0.5 * wet) return level ? 67 : 66;
      if (kinds.drizzle > kinds.rain + kinds.showers && level === 0) return 53;
      if (kinds.showers >= kinds.rain) return [80, 81, 82][level];
      return [61, 63, 65][level];
    }
    if (all > 0 && fog >= 0.5 * all) return 45;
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
   */
  function fromEnsemble(json, grid) {
    var h = (json && json.hourly) || {}, times = h.time || [], idx = indexOf(grid);
    return Models.ENSEMBLE.map(function (m) {
      var d = blank(grid), any = false;
      Models.ENS_VARS.forEach(function (v) {
        var arr = h[v + "_" + m.id];
        if (!arr) return;
        for (var k = 0; k < times.length; k++) {
          var i = idx[times[k]];
          if (i == null || arr[k] == null || isNaN(arr[k])) continue;
          d[v][i] = arr[k];
          if (v === "temperature_2m") any = true;
        }
      });
      return { meta: m, d: d, ok: any };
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
  function fromMetNo(json, grid) {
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
  function weightOf(meta, lead, famCount) {
    var w = meta.weight;
    if (meta.hiRes && lead <= 48) w *= 1.25;
    if (meta.ai && lead > 72) w *= 1.1;
    if (meta.ens) w *= lead <= 72 ? 0.7 : lead <= 168 ? 1.25 : 1.5; // 1.9: ensemble means win after about day 3
    return w / Math.sqrt(famCount);
  }

  /** Gathers [{id, v, w}] for one quantity at one hour. */
  function collect(members, v, i, lead) {
    var present = [], fam = {};
    members.forEach(function (m) {
      var arr = m.d[v];
      if (!m.ok || !arr || arr[i] == null || isNaN(arr[i])) return;
      present.push(m);
      fam[m.meta.family] = (fam[m.meta.family] || 0) + 1;
    });
    return present.map(function (m) { return { id: m.meta.id, v: m.d[v][i], w: weightOf(m.meta, lead, fam[m.meta.family]) }; });
  }

  function consensus(grid, members, opts) {
    opts = opts || {};
    var now = opts.now != null ? opts.now : Date.now() / 1000;
    var local = dayFormatter(grid.tz);
    var hours = [];
    var used = members.filter(function (m) { return m.ok; });

    grid.times.forEach(function (t, i) {
      var lead = Math.max(0, (t - now) / 3600);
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
      H.code = consensusCode(H.pop || 0, H.precip || 0, H.cloud, codes);

      var cT = scoreSpread(rt.sd, 1.5), cR = H.pop == null ? 60 : scoreRain(H.pop), cW = H.windSd == null ? 60 : scoreSpread(H.windSd, 6);
      var conf = 0.4 * cT + 0.4 * cR + 0.2 * cW;
      if (rt.n < 3) conf *= 0.7;
      H.conf = Math.round(conf); H.confLabel = label(conf);
      H.confParts = { temp: Math.round(cT), rain: Math.round(cR), wind: Math.round(cW) };
      hours.push(H);
    });

    return { hours: hours, days: daily(grid, used, hours, local, now), members: members, grid: grid };
  }

  function daily(grid, members, hours, local, now) {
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
      var idxs = byDate[date];
      var lead = Math.max(0, (grid.times[idxs[0]] - now) / 3600 + 12);
      // Rain, wind and the day's picture only count the hours still to come (rain is labelled by the end of its
      // hour, so the hour in progress counts). Highs and lows use the whole day.
      var ahead = idxs.filter(function (i) { return grid.times[i] > now; });
      if (!ahead.length) ahead = idxs;
      var isAhead = {};
      ahead.forEach(function (i) { isAhead[i] = true; });
      var per = [], fam = {};
      members.forEach(function (m) {
        var T = m.d.temperature_2m; if (!T) return;
        var vals = idxs.map(function (i) { return T[i]; }).filter(function (x) { return x != null; });
        if (vals.length < Math.min(20, idxs.length - 2)) return; // the source must cover nearly the whole day
        var P = m.d.precipitation, G = m.d.wind_gusts_10m, W = m.d.wind_speed_10m, PP = m.d.precipitation_probability;
        var sum = 0, hasP = false, gmax = null, wmax = null, ppmax = null;
        ahead.forEach(function (i) {
          if (P && P[i] != null) { sum += P[i]; hasP = true; }
          if (G && G[i] != null) gmax = gmax == null ? G[i] : Math.max(gmax, G[i]);
          if (W && W[i] != null) wmax = wmax == null ? W[i] : Math.max(wmax, W[i]);
          if (PP && PP[i] != null) ppmax = ppmax == null ? PP[i] : Math.max(ppmax, PP[i]);
        });
        per.push({ m: m, max: Math.max.apply(null, vals), min: Math.min.apply(null, vals), sum: hasP ? sum : null, gust: gmax, wind: wmax, ppmax: ppmax });
        fam[m.meta.family] = (fam[m.meta.family] || 0) + 1;
      });
      if (!per.length) return;
      per.forEach(function (p) { p.w = weightOf(p.m.meta, lead, fam[p.m.meta.family]); p.id = p.m.meta.id; });
      function pick(key, floor, tf) {
        return robust(per.filter(function (p) { return p[key] != null; }).map(function (p) { return { id: p.id, v: p[key], w: p.w }; }), floor, tf);
      }
      var rMax = pick("max", 0.8), rMin = pick("min", 0.8), rSum = pick("sum", FLOOR.precipitation, Math.log1p), rGust = pick("gust", 6), rWind = pick("wind", 4);
      var wetW = 0, allW = 0, ppS = 0, ppW = 0;
      per.forEach(function (p) {
        if (p.sum != null) { allW += p.w; if (p.sum >= WET_DAY) wetW += p.w; }
        if (p.ppmax != null) { ppS += p.w * p.ppmax; ppW += p.w; }
      });
      var frac = allW ? wetW / allW * 100 : null, ens = ppW ? ppS / ppW : null;
      var pop = frac != null && ens != null ? 0.5 * frac + 0.5 * ens : frac != null ? frac : ens;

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
          else if ((g.drizzle || 0) > (g.rain || 0)) code = 53;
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
      var tSd = ((rMax ? rMax.sd : 0) + (rMin ? rMin.sd : 0)) / 2;
      var cT = scoreSpread(tSd, 1.5), cR = pop == null ? 60 : scoreRain(pop), cW = rWind ? scoreSpread(rWind.sd, 6) : 60;
      var conf = 0.45 * cT + 0.4 * cR + 0.15 * cW;
      if (per.length < 3) conf *= 0.7;
      var values = {};
      per.forEach(function (p) {
        values[p.id] = { max: p.max, min: p.min, sum: p.sum, outMax: !!(rMax && rMax.dropped[p.id]), outMin: !!(rMin && rMin.dropped[p.id]), outSum: !!(rSum && rSum.dropped[p.id]) };
      });
      days.push({ date: date, partial: ahead.length < idxs.length, max: rMax.mean, min: rMin.mean, maxSd: rMax.sd, minSd: rMin.sd, maxRange: [rMax.min, rMax.max], minRange: [rMin.min, rMin.max],
        precip: rSum ? rSum.mean : null, pop: pop, gust: rGust ? rGust.mean : null, wind: rWind ? rWind.mean : null, code: code, nightCode: nightCode,
        n: per.length, kept: Math.min(rMax.kept, rMin.kept), conf: Math.round(conf), confLabel: label(conf),
        confParts: { temp: Math.round(cT), rain: Math.round(cR), wind: Math.round(cW) }, values: values });
    });
    return days;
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
      if ((g.drizzle || 0) > (g.rain || 0)) return 53;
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
        if (sn && sn[i] != null && p.v >= NOW_WET) { snowAll += p.w; if (sn[i] * 0.7 >= p.v * 0.5) snowW += p.w; } // 1 cm of snow is about 0.7 mm of water
      });
      out.push({ t: t, rate: Math.max(0, r.mean) * 4, chance: allW ? wetW / allW * 100 : 0, snow: snowAll ? snowW / snowAll : 0, n: items.length,
        values: pts.map(function (p) { return { id: p.id, rate: p.v * 4, out: !!r.dropped[p.id] }; }) });
    });
    if (!out.length) return null;
    return { steps: out, models: list.map(function (x) { return x.id; }), blend: blend };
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

  var api = { robust: robust, wmedian: wmedian, circularMean: circularMean, group: group, consensusCode: consensusCode,
    fromOpenMeteo: fromOpenMeteo, fromEnsemble: fromEnsemble, fromMetNo: fromMetNo, fromMetOffice: fromMetOffice, metnoCode: metnoCode,
    consensus: consensus, label: label, dayFormatter: dayFormatter, picture: picture,
    nowcast: nowcast, intensity: intensity, uvBlend: uvBlend, uvLevel: uvLevel, burnMinutes: burnMinutes };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SJEngine = api;
})(this);
