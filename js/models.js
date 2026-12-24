/* Sky Jury: the forecast sources it asks, and how much each one counts.
 *
 * Every Open-Meteo id below was checked against Open-Meteo's own model list (openapi/forecast.yml and
 * ForecastapiController.swift in github.com/open-meteo/open-meteo) and with live requests on 2026-12-19.
 * Regional models simply return nothing outside their area, and the app leaves them out there.
 *
 * weight: a starting weight from published verification (ECMWF forecast evaluation 2025/2026, WMO
 * lead-centre intercomparison). The top global systems (ECMWF IFS and AIFS, DWD ICON, UK Met Office) start
 * at 1.0; the rest lower. These are judgement calls, documented in the build document, not measured here.
 * MET Norway's own forecast is built on ECMWF outside the Nordic countries, so it is counted in the ECMWF family.
 * family: models that share a starting analysis or parent model make similar mistakes, so each member of a
 * family is divided by the square root of how many from that family are present.
 * hiRes: convection-permitting at short range (2 km to 5 km), counted 25% more in the first 48 hours.
 * ai: machine-learned; ECMWF found these about 10% better for medium-range rain, so 10% more after 72 hours.
 *
 * 1.9 (Jac asked for the best-rated models and a good variety for each place): checked again against Open-Meteo's
 * model lists (open-meteo-website docs/options.ts and docs/ensemble-mean-api/options.ts) on 2026-12-21 and against
 * the Brightband independent scoreboard (Europe, last 30 days). Added: the ensemble means below; DWD AICON (DWD's
 * machine-learned model; temperature, rain and wind only); and regional models for Switzerland (ICON-CH1), Austria
 * (C-LAEF), central Europe (Czech ALADIN) and North America (RRFS). Removed: GraphCast (no longer listed), KMA
 * (discontinued 2026-03-31) and BOM ACCESS-G (discontinued 2025-06-26), which all came back empty. NOAA GFS 0.8 -> 0.6,
 * as it scored worst of the global models. The "seamless" versions of MET Norway, KNMI, DMI, the Czech and the
 * Austrian models are never used: outside their own areas they hand back ECMWF, which would count ECMWF twice.
 *
 * 1.18 (Jac asked for any more models worth adding, none taken away): six more ensemble means, DWD's hourly-updated
 * ICON-D2 RUC, DWD MOSMIX station forecasts, the Met Office blended forecast (own key), and regional models for the
 * Netherlands, western Canada, Switzerland and Czechia. Checked with live requests on 2026-12-24.
 * kin: near-copies of one another (the same model at another size, its ensemble, or a site forecast made from it). Sources
 * with the same kin share one vote, so more versions of a model add detail but not extra say (engine.js tally).
 * box: [south, north, west, east]. Asked for only inside it, which keeps each update small; outside it a regional
 * model has no forecast anyway. The boxes are drawn wider than the models' own areas.
 */
(function (root) {
  "use strict";
  var MODELS = [
    { id: "ecmwf_ifs", name: "ECMWF IFS", org: "European Centre (ECMWF)", res: "9 km", family: "ecmwf", weight: 1.0 },
    { id: "ecmwf_aifs025_single", name: "ECMWF AIFS", org: "ECMWF machine-learning model", res: "28 km", family: "ecmwf", weight: 1.0, ai: true },
    { id: "ukmo_seamless", name: "Met Office UKV + Global", org: "UK Met Office", res: "2 km UK, 10 km global", family: "ukmo", weight: 1.0, hiRes: true },
    { id: "icon_seamless", name: "DWD ICON", org: "German Weather Service (DWD)", res: "2 to 13 km", family: "dwd", weight: 1.0, hiRes: true, kin: "icon" },
    { id: "dwd_aicon_global_native", name: "DWD AICON", org: "DWD machine-learning model", res: "about 13 km", family: "dwd", weight: 0.85, ai: true },
    { id: "meteofrance_seamless", name: "Météo-France AROME / ARPEGE", org: "Météo-France", res: "1.3 to 25 km", family: "meteofrance", weight: 0.9, hiRes: true },
    { id: "knmi_harmonie_arome_europe", name: "KNMI HARMONIE-AROME", org: "Dutch Met Service (KNMI)", res: "5.5 km", family: "harmonie", weight: 0.85, hiRes: true, regional: true, kin: "knmi" },
    { id: "dmi_harmonie_arome_europe", name: "DMI HARMONIE-AROME", org: "Danish Met Institute (DMI)", res: "2 km", family: "harmonie", weight: 0.85, hiRes: true, regional: true },
    { id: "metno_nordic", name: "MET Norway Nordic", org: "Norwegian Met Institute", res: "1 km", family: "metno", weight: 0.9, hiRes: true, regional: true },
    { id: "meteoswiss_icon_ch2", name: "MeteoSwiss ICON-CH2", org: "MeteoSwiss", res: "2 km", family: "dwd", weight: 0.85, hiRes: true, regional: true, kin: "ch2", box: [42, 51, -1, 18] },
    { id: "italia_meteo_arpae_icon_2i", name: "ItaliaMeteo ICON-2I", org: "ItaliaMeteo ARPAE", res: "2 km", family: "dwd", weight: 0.8, hiRes: true, regional: true, box: [32, 50, 2, 24] },
    { id: "meteoswiss_icon_ch1", name: "MeteoSwiss ICON-CH1", org: "MeteoSwiss", res: "1 km", family: "dwd", weight: 0.85, hiRes: true, regional: true, kin: "ch1", box: [42, 51, -1, 18] },
    { id: "geosphere_claef_austria", name: "GeoSphere C-LAEF", org: "GeoSphere Austria", res: "2.5 km", family: "geosphere", weight: 0.75, hiRes: true, regional: true, box: [41, 53, 4, 24] },
    { id: "chmi_aladin_central_europe_2km", name: "CHMI ALADIN", org: "Czech Hydrometeorological Institute", res: "2 km", family: "aladin", weight: 0.75, hiRes: true, regional: true, kin: "aladin", box: [43, 55, 2, 28] },
    { id: "geosphere_arome_austria", name: "GeoSphere AROME", org: "GeoSphere Austria", res: "2.5 km", family: "geosphere", weight: 0.8, hiRes: true, regional: true, box: [41, 53, 4, 24] },
    { id: "gfs_seamless", name: "NOAA GFS (+ HRRR in the US)", org: "US National Weather Service (NOAA)", res: "13 km (3 km US)", family: "noaa", weight: 0.6 },
    { id: "ncep_rrfs_north_america", name: "NOAA RRFS", org: "US National Weather Service (NOAA)", res: "3 km", family: "noaa", weight: 0.8, hiRes: true, regional: true, box: [0, 85, -180, -25] },
    { id: "ncep_aigfs025", name: "NOAA AIGFS", org: "NOAA machine-learning model", res: "25 km", family: "noaa", weight: 0.8, ai: true },
    { id: "ncep_nbm_conus", name: "NOAA National Blend", org: "NOAA (US only)", res: "2.5 km", family: "noaa", weight: 0.9, regional: true, box: [15, 60, -140, -55] },
    { id: "gem_seamless", name: "Canada GEM", org: "Environment Canada", res: "15 km (2.5 km Canada)", family: "cmc", weight: 0.7, kin: "gem" },
    { id: "jma_seamless", name: "JMA GSM / MSM", org: "Japan Meteorological Agency", res: "5 to 55 km", family: "jma", weight: 0.6 },
    { id: "cma_grapes_global", name: "CMA GRAPES", org: "China Meteorological Administration", res: "15 km", family: "cma", weight: 0.5 },
    // 1.18
    { id: "dwd_icon_d2_ruc_native", name: "DWD ICON-D2 RUC", edge: "d2", org: "German Weather Service (DWD), new run every hour", res: "2 km", family: "dwd", weight: 0.9, hiRes: true, regional: true, kin: "icon", box: [42, 59, -6, 22] },
    { id: "knmi_harmonie_arome_netherlands", name: "KNMI HARMONIE Netherlands", org: "Dutch Met Service (KNMI)", res: "2 km", family: "harmonie", weight: 0.85, hiRes: true, regional: true, kin: "knmi", box: [48, 57, -1, 12] },
    { id: "cmc_gem_hrdps_west", name: "Canada HRDPS West", org: "Environment Canada", res: "1 km", family: "cmc", weight: 0.8, hiRes: true, regional: true, kin: "gem", box: [46, 62, -142, -105] },
    { id: "chmi_aladin_cz_1km", name: "CHMI ALADIN Czechia", org: "Czech Hydrometeorological Institute", res: "1 km", family: "aladin", weight: 0.75, hiRes: true, regional: true, kin: "aladin", box: [47, 52.5, 10, 21] }
  ];

  /*
   * 1.9: ensemble means, from Open-Meteo's ensemble API. (1.18: in four requests, by group; one request for all of them took up
   * to a minute. Each group has at least one worldwide model, because a request with none that covers the place is refused.) Each is the average of a forecast run
   * 30 to 64 times from slightly different starts; on the Brightband scoreboard these beat every single run after
   * about day 3 (Europe, temperature error at day 7: Google WeatherNext 3 2.01 °C, ECMWF ensemble 2.19 °C, ECMWF single
   * run 2.45 °C). They count less than the single runs for the first 3 days and more after (engine.js), and they do not
   * vote on rain, the rain chance or the weather picture, because averaging many runs smears rain into drizzle.
   */
  var ENSEMBLE = [
    { id: "google_weathernext3_ensemble_mean", name: "Google WeatherNext 3 (ensemble mean)", org: "Google DeepMind machine-learning ensemble", res: "about 25 km", family: "google", weight: 1.0, ai: true, ens: true, group: 1 },
    { id: "ecmwf_ifs025_ensemble_mean", name: "ECMWF ensemble (mean)", org: "European Centre (ECMWF), 51 runs", res: "25 km", family: "ecmwf", weight: 1.0, ens: true, group: 1 },
    { id: "ecmwf_aifs025_ensemble_mean", name: "ECMWF AIFS ensemble (mean)", org: "ECMWF machine-learning ensemble", res: "25 km", family: "ecmwf", weight: 1.0, ai: true, ens: true, group: 1 },
    { id: "ukmo_uk_ensemble_mean_2km", name: "Met Office MOGREPS-UK (mean)", org: "UK Met Office, UK only, 5 days", res: "2 km", family: "ukmo", weight: 0.9, hiRes: true, regional: true, ens: true, kin: "mogreps", box: [47, 64, -14, 6], group: 2 },
    { id: "dwd_icon_eps_ensemble_mean", name: "DWD ICON ensemble (mean)", org: "German Weather Service (DWD), 40 runs", res: "26 km", family: "dwd", weight: 0.9, ens: true, kin: "iconeps", group: 2 },
    // 1.18. HGEFS (half of its runs come from an older system that scores badly in Europe) and the Canadian ensemble (no
    // European score found) count for less.
    { id: "ukmo_global_ensemble_mean_20km", name: "Met Office MOGREPS-G (mean)", org: "UK Met Office, worldwide, 10 days", res: "20 km", family: "ukmo", weight: 0.9, ens: true, kin: "mogreps", group: 2 },
    { id: "google_weathernext2_ensemble_mean", name: "Google WeatherNext 2 (ensemble mean)", org: "Google DeepMind machine-learning ensemble", res: "about 25 km", family: "google", weight: 0.9, ai: true, ens: true, group: 3 },
    { id: "dwd_icon_eu_eps_ensemble_mean", name: "DWD ICON-EU ensemble (mean)", org: "German Weather Service (DWD), Europe, 5 days", res: "13 km", family: "dwd", weight: 0.9, regional: true, ens: true, kin: "iconeps", group: 3, box: [28, 72, -26, 64] },
    { id: "dwd_icon_d2_eps_ensemble_mean", name: "DWD ICON-D2 ensemble (mean)", edge: "d2", org: "German Weather Service (DWD), 2 days", res: "2 km", family: "dwd", weight: 0.9, hiRes: true, regional: true, ens: true, kin: "iconeps", group: 3, box: [42, 59, -6, 22] },
    { id: "ncep_hgefs025_ensemble_mean", name: "NOAA HGEFS (mean)", org: "US National Weather Service (NOAA), 62 runs, half of them machine-learned", res: "25 km", family: "noaa", weight: 0.5, ens: true, group: 4 },
    { id: "cmc_gem_geps_ensemble_mean", name: "Canada GEPS (mean)", org: "Environment Canada", res: "39 km", family: "cmc", weight: 0.5, ens: true, group: 4 },
    { id: "meteoswiss_icon_ch1_ensemble_mean", name: "MeteoSwiss ICON-CH1 ensemble (mean)", org: "MeteoSwiss", res: "1 km", family: "dwd", weight: 0.85, hiRes: true, regional: true, ens: true, kin: "ch1", group: 4, box: [42, 51, -1, 18] },
    { id: "meteoswiss_icon_ch2_ensemble_mean", name: "MeteoSwiss ICON-CH2 ensemble (mean)", org: "MeteoSwiss", res: "2 km", family: "dwd", weight: 0.85, hiRes: true, regional: true, ens: true, kin: "ch2", group: 4, box: [42, 51, -1, 18] }
  ];
  // what the ensemble request asks for (no rain or weather picture, see above; gusts are not offered by them all)
  var ENS_VARS = ["temperature_2m", "apparent_temperature", "relative_humidity_2m", "cloud_cover", "wind_speed_10m", "wind_direction_10m", "dew_point_2m", "pressure_msl"];

  // Sources outside Open-Meteo. They are fetched by the Android app itself (MET Norway asks every app to
  // identify itself, which a web page cannot do, and the Met Office needs a key).
  var EXTRA = [
    { id: "metno_locationforecast", name: "MET Norway / Yr", org: "Norwegian Met Institute, post-processed", res: "1 km Nordic, ECMWF elsewhere", family: "ecmwf", weight: 0.9, native: true },
    { id: "metoffice_datahub", name: "Met Office site forecast", org: "UK Met Office DataHub (your key)", res: "post-processed BestData", family: "ukmo", weight: 1.2, native: true, needsKey: "moKey", kin: "mosite" },
    // 1.18
    { id: "metoffice_blended", name: "Met Office blended forecast", org: "UK Met Office DataHub (your blended forecast key)", res: "about 8,700 sites, UK and nearby", family: "ukmo", weight: 1.3, native: true, needsKey: "bpfKey", regional: true, kin: "mosite", box: [49, 61.5, -11, 2.5] },
    { id: "dwd_mosmix", name: "DWD MOSMIX station forecast", org: "German Weather Service (DWD): ICON and ECMWF, corrected at the nearest weather station", res: "one weather station", family: "dwd", weight: 1.0, native: true }
  ];

  // Minute-by-minute rain (the "Next 2 hours" card). Open-Meteo's 15-minute data: ICON-D2 and AROME France HD
  // run natively every 15 minutes and both cover England; the Met Office UKV and the two HARMONIE runs are
  // hourly models that Open-Meteo spreads over 15-minute steps, so they count for a little less.
  // Checked with live requests on 2026-12-20 (Birmingham: all five answer; Glasgow: UKV and HARMONIE only).
  var NOWCAST = [
    { id: "icon_d2", name: "DWD ICON-D2", family: "dwd", weight: 1.0, native15: true, kin: "icon" },
    { id: "dwd_icon_d2_ruc_native", name: "DWD ICON-D2 RUC", family: "dwd", weight: 1.0, native15: true, kin: "icon", box: [42, 59, -6, 22] }, // 1.18: a new run every hour
    { id: "meteofrance_arome_france_hd", name: "Météo-France AROME HD", family: "meteofrance", weight: 1.0, native15: true },
    { id: "ukmo_uk_deterministic_2km", name: "Met Office UKV 2 km", family: "ukmo", weight: 0.85 },
    { id: "knmi_harmonie_arome_europe", name: "KNMI HARMONIE-AROME", family: "harmonie", weight: 0.75 },
    { id: "dmi_harmonie_arome_europe", name: "DMI HARMONIE-AROME", family: "harmonie", weight: 0.75 }
  ];

  var VARS = ["temperature_2m", "apparent_temperature", "relative_humidity_2m", "precipitation", "precipitation_probability",
    "weather_code", "cloud_cover", "wind_speed_10m", "wind_direction_10m", "wind_gusts_10m",
    "dew_point_2m", "pressure_msl", "visibility"]; // the last three for the Right now tiles (1.8)

  var api = { MODELS: MODELS, ENSEMBLE: ENSEMBLE, ENS_VARS: ENS_VARS, EXTRA: EXTRA, VARS: VARS, NOWCAST: NOWCAST, all: MODELS.concat(ENSEMBLE, EXTRA) };
  /** Is this source worth asking for a forecast here? */
  api.covers = function (m, lat, lon) { return !m.box || (lat >= m.box[0] && lat <= m.box[1] && lon >= m.box[2] && lon <= m.box[3]); };
  /*
   * 1.19 (Jac): a source with no forecast for the exact spot uses its nearest point within reason, NEAR km. DWD's 2 km area ends in
   * the west of Great Britain, along this line of [latitude, longitude], found on 24 Dec 2026 by asking for points on both sides.
   */
  var NEAR = 50, D2_WEST = [[49.5, -1.69], [50, -1.73], [51, -2.04], [51.5, -2.21], [52, -2.34], [52.5, -2.46], [53, -2.59], [53.5, -2.72], [54, -2.85], [54.5, -3.02], [55, -3.15], [55.5, -3.33], [56, -3.5], [56.5, -3.67], [57, -3.8]];
  api.NEAR = NEAR;
  /** The nearest point a model covers, { lat, lon, km }, when the place is just outside its area; null when it is inside or too far. */
  api.nearest = function (m, lat, lon) {
    if (m.edge !== "d2" || lat < D2_WEST[0][0] || lat > D2_WEST[D2_WEST.length - 1][0]) return null;
    var i = 1; while (lat > D2_WEST[i][0]) i++;
    var a = D2_WEST[i - 1], b = D2_WEST[i], west = a[1] + (b[1] - a[1]) * (lat - a[0]) / (b[0] - a[0]) + 0.05; // a little inside the line
    var km = (west - lon) * 111.2 * Math.cos(lat * Math.PI / 180);
    return lon >= west - 0.05 || km > NEAR ? null : { lat: lat, lon: Math.round(west * 1000) / 1000, km: km };
  };
  api.byId = {};
  api.all.forEach(function (m) { api.byId[m.id] = m; });
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SJModels = api;
})(this);
