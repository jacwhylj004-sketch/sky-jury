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
 */
(function (root) {
  "use strict";
  var MODELS = [
    { id: "ecmwf_ifs", name: "ECMWF IFS", org: "European Centre (ECMWF)", res: "9 km", family: "ecmwf", weight: 1.0 },
    { id: "ecmwf_aifs025_single", name: "ECMWF AIFS", org: "ECMWF machine-learning model", res: "28 km", family: "ecmwf", weight: 1.0, ai: true },
    { id: "ukmo_seamless", name: "Met Office UKV + Global", org: "UK Met Office", res: "2 km UK, 10 km global", family: "ukmo", weight: 1.0, hiRes: true },
    { id: "icon_seamless", name: "DWD ICON", org: "German Weather Service (DWD)", res: "2 to 13 km", family: "dwd", weight: 1.0, hiRes: true },
    { id: "meteofrance_seamless", name: "Météo-France AROME / ARPEGE", org: "Météo-France", res: "1.3 to 25 km", family: "meteofrance", weight: 0.9, hiRes: true },
    { id: "knmi_harmonie_arome_europe", name: "KNMI HARMONIE-AROME", org: "Dutch Met Service (KNMI)", res: "5.5 km", family: "harmonie", weight: 0.85, hiRes: true, regional: true },
    { id: "dmi_harmonie_arome_europe", name: "DMI HARMONIE-AROME", org: "Danish Met Institute (DMI)", res: "2 km", family: "harmonie", weight: 0.85, hiRes: true, regional: true },
    { id: "metno_nordic", name: "MET Norway Nordic", org: "Norwegian Met Institute", res: "1 km", family: "metno", weight: 0.9, hiRes: true, regional: true },
    { id: "meteoswiss_icon_ch2", name: "MeteoSwiss ICON-CH2", org: "MeteoSwiss", res: "2 km", family: "dwd", weight: 0.85, hiRes: true, regional: true },
    { id: "italia_meteo_arpae_icon_2i", name: "ItaliaMeteo ICON-2I", org: "ItaliaMeteo ARPAE", res: "2 km", family: "dwd", weight: 0.8, hiRes: true, regional: true },
    { id: "geosphere_arome_austria", name: "GeoSphere AROME", org: "GeoSphere Austria", res: "2.5 km", family: "geosphere", weight: 0.8, hiRes: true, regional: true },
    { id: "gfs_seamless", name: "NOAA GFS (+ HRRR in the US)", org: "US National Weather Service (NOAA)", res: "13 km (3 km US)", family: "noaa", weight: 0.8 },
    { id: "ncep_aigfs025", name: "NOAA AIGFS", org: "NOAA machine-learning model", res: "25 km", family: "noaa", weight: 0.8, ai: true },
    { id: "gfs_graphcast025", name: "GraphCast", org: "Google DeepMind, run by NOAA", res: "25 km", family: "noaa", weight: 0.8, ai: true },
    { id: "ncep_nbm_conus", name: "NOAA National Blend", org: "NOAA (US only)", res: "2.5 km", family: "noaa", weight: 0.9, regional: true },
    { id: "gem_seamless", name: "Canada GEM", org: "Environment Canada", res: "15 km (2.5 km Canada)", family: "cmc", weight: 0.7 },
    { id: "jma_seamless", name: "JMA GSM / MSM", org: "Japan Meteorological Agency", res: "5 to 55 km", family: "jma", weight: 0.6 },
    { id: "cma_grapes_global", name: "CMA GRAPES", org: "China Meteorological Administration", res: "15 km", family: "cma", weight: 0.5 },
    { id: "bom_access_global", name: "BOM ACCESS-G", org: "Australian Bureau of Meteorology", res: "15 km", family: "bom", weight: 0.6 },
    { id: "kma_seamless", name: "KMA GDPS / LDPS", org: "Korea Meteorological Administration", res: "1.5 to 12 km", family: "kma", weight: 0.6 }
  ];

  // Sources outside Open-Meteo. They are fetched by the Android app itself (MET Norway asks every app to
  // identify itself, which a web page cannot do, and the Met Office needs a key).
  var EXTRA = [
    { id: "metno_locationforecast", name: "MET Norway / Yr", org: "Norwegian Met Institute, post-processed", res: "1 km Nordic, ECMWF elsewhere", family: "ecmwf", weight: 0.9, native: true },
    { id: "metoffice_datahub", name: "Met Office site forecast", org: "UK Met Office DataHub (your key)", res: "post-processed BestData", family: "ukmo", weight: 1.2, native: true, needsKey: true }
  ];

  // Minute-by-minute rain (the "Next 2 hours" card). Open-Meteo's 15-minute data: ICON-D2 and AROME France HD
  // run natively every 15 minutes and both cover England; the Met Office UKV and the two HARMONIE runs are
  // hourly models that Open-Meteo spreads over 15-minute steps, so they count for a little less.
  // Checked with live requests on 2026-12-20 (Birmingham: all five answer; Glasgow: UKV and HARMONIE only).
  var NOWCAST = [
    { id: "icon_d2", name: "DWD ICON-D2", family: "dwd", weight: 1.0, native15: true },
    { id: "meteofrance_arome_france_hd", name: "Météo-France AROME HD", family: "meteofrance", weight: 1.0, native15: true },
    { id: "ukmo_uk_deterministic_2km", name: "Met Office UKV 2 km", family: "ukmo", weight: 0.85 },
    { id: "knmi_harmonie_arome_europe", name: "KNMI HARMONIE-AROME", family: "harmonie", weight: 0.75 },
    { id: "dmi_harmonie_arome_europe", name: "DMI HARMONIE-AROME", family: "harmonie", weight: 0.75 }
  ];

  var VARS = ["temperature_2m", "apparent_temperature", "relative_humidity_2m", "precipitation", "precipitation_probability",
    "weather_code", "cloud_cover", "wind_speed_10m", "wind_direction_10m", "wind_gusts_10m",
    "dew_point_2m", "pressure_msl", "visibility"]; // the last three for the Right now tiles (1.8)

  var api = { MODELS: MODELS, EXTRA: EXTRA, VARS: VARS, NOWCAST: NOWCAST, all: MODELS.concat(EXTRA) };
  api.byId = {};
  api.all.forEach(function (m) { api.byId[m.id] = m; });
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SJModels = api;
})(this);
