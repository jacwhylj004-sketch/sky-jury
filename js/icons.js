/* Sky Jury: weather pictures (drawn here as SVG, so nothing is downloaded) and words for each code. */
(function (root) {
  "use strict";
  var SUN = '<circle cx="24" cy="24" r="8" class="i-sun"/><g class="i-ray">' +
    [0, 45, 90, 135, 180, 225, 270, 315].map(function (a) {
      var r = a * Math.PI / 180, x1 = 24 + 12 * Math.cos(r), y1 = 24 + 12 * Math.sin(r), x2 = 24 + 16 * Math.cos(r), y2 = 24 + 16 * Math.sin(r);
      return '<line x1="' + x1.toFixed(1) + '" y1="' + y1.toFixed(1) + '" x2="' + x2.toFixed(1) + '" y2="' + y2.toFixed(1) + '"/>';
    }).join("") + "</g>";
  var MOON = '<path class="i-moon" d="M29 9a14 14 0 1 0 10 22A12 12 0 0 1 29 9z"/>';
  var SMALL_SUN = '<g transform="translate(-3 -4) scale(.75)">' + SUN + "</g>";
  var SMALL_MOON = '<g transform="translate(-5 -6) scale(.75)">' + MOON + "</g>";
  var CLOUD = '<path class="i-cloud" d="M14 38h22a8 8 0 0 0 0-16 11 11 0 0 0-21-2 9 9 0 0 0-1 18z"/>';
  var DARK_CLOUD = '<path class="i-cloud dark" d="M14 34h22a8 8 0 0 0 0-16 11 11 0 0 0-21-2 9 9 0 0 0-1 18z"/>';
  function drops(n, cls) {
    var out = "";
    for (var i = 0; i < n; i++) { var x = 16 + i * 8; out += '<line class="' + cls + '" x1="' + x + '" y1="38" x2="' + (x - 3) + '" y2="45"/>'; }
    return out;
  }
  function flakes(n) {
    var out = "";
    for (var i = 0; i < n; i++) { var x = 16 + i * 8; out += '<circle class="i-snow" cx="' + x + '" cy="' + (41 + (i % 2) * 3) + '" r="2"/>'; }
    return out;
  }
  var BOLT = '<path class="i-bolt" d="M25 33l-5 8h5l-3 7 8-10h-5l3-5z"/>';
  var FOG = '<g class="i-fog"><line x1="10" y1="20" x2="38" y2="20"/><line x1="6" y1="27" x2="42" y2="27"/><line x1="10" y1="34" x2="38" y2="34"/></g>';

  function svg(inner, size) { return '<svg class="wx" viewBox="0 0 48 48" width="' + (size || 40) + '" height="' + (size || 40) + '" aria-hidden="true">' + inner + "</svg>"; }

  function icon(code, isDay, size) {
    var g = root.SJEngine.group(code), body;
    var small = isDay === false ? SMALL_MOON : SMALL_SUN;
    if (code == null) body = CLOUD;
    else if (code === 0) body = isDay === false ? MOON : SUN;
    else if (code === 1) body = (isDay === false ? MOON : SUN) + '<g transform="translate(19 19) scale(.6)">' + CLOUD + "</g>";
    else if (code === 2) body = small + CLOUD;
    else if (code === 3) body = CLOUD;
    else if (g === "fog") body = FOG;
    else if (g === "thunder") body = DARK_CLOUD + BOLT + drops(1, "i-rain");
    else if (g === "snow") body = DARK_CLOUD.replace("dark", "") + flakes(code === 71 || code === 85 ? 2 : 3);
    else if (g === "showers") body = small + DARK_CLOUD + drops(code === 80 ? 2 : 3, "i-rain");
    else if (g === "drizzle") body = CLOUD + drops(3, "i-drizzle");
    else body = DARK_CLOUD + drops(code === 61 || code === 66 ? 2 : 3, "i-rain");
    return svg(body, size);
  }

  var WORDS = { 0: "Clear", 1: "Mostly clear", 2: "Partly cloudy", 3: "Cloudy", 45: "Fog", 48: "Freezing fog",
    51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle", 56: "Freezing drizzle", 57: "Freezing drizzle",
    61: "Light rain", 63: "Rain", 65: "Heavy rain", 66: "Freezing rain", 67: "Heavy freezing rain",
    71: "Light snow", 73: "Snow", 75: "Heavy snow", 77: "Snow grains",
    80: "Light showers", 81: "Showers", 82: "Heavy showers", 85: "Snow showers", 86: "Heavy snow showers",
    95: "Thunderstorms", 96: "Thunderstorms with hail", 99: "Thunderstorms with hail" };
  function words(code, isDay) {
    if (code === 0 && isDay !== false) return "Sunny";
    return WORDS[code] || "—";
  }

  // small interface pictures
  var UI = {
    wind: '<svg class="i-wind" viewBox="0 0 16 16" width="22" height="22" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" d="M1.5 6h8.2a2.2 2.2 0 1 0-2.2-2.2M1.5 9.5h11a2 2 0 1 1-2 2M1.5 13h5"/></svg>',
    refresh: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/></svg>',
    settings: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="17" x2="20" y2="17"/><circle cx="9" cy="7" r="2.6" fill="currentColor"/><circle cx="15" cy="17" r="2.6" fill="currentColor"/></g></svg>',
    close: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><path stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M6 6l12 12M18 6L6 18"/></svg>',
    gps: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M21 3L3 10.5l7 2.5 2.5 7z"/></svg>',
    drag: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M5 7.5h14M5 12h14M5 16.5h14"/></svg>',
    pin: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6a2.5 2.5 0 0 1 0 5.5z"/></svg>',
    arrow: function (deg) { // points the way the wind blows to
      return '<svg class="wind-arrow" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" style="transform:rotate(' + Math.round((deg || 0) + 180) + 'deg)"><path fill="currentColor" d="M12 3l5 14-5-3-5 3z"/></svg>';
    },
    drop: '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M12 3s-6 7-6 11a6 6 0 0 0 12 0c0-4-6-11-6-11z"/></svg>',
    places: '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 21s6-6.2 6-11a6 6 0 0 0-12 0c0 4.8 6 11 6 11z"/><circle cx="12" cy="10" r="2.2"/></g><path stroke="currentColor" stroke-width="2" stroke-linecap="round" d="M19 3v5M16.5 5.5h5"/></svg>',
    sunrise: '<svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true"><path class="i-sun" d="M12 34a12 12 0 0 1 24 0z"/><g class="i-ray"><line x1="24" y1="14" x2="24" y2="18"/><line x1="10" y1="22" x2="13" y2="24"/><line x1="38" y1="22" x2="35" y2="24"/></g><line x1="6" y1="35" x2="42" y2="35" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M24 44v-6m-3 3 3-3 3 3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    sunset: '<svg viewBox="0 0 48 48" width="34" height="34" aria-hidden="true"><path class="i-sun dusk" d="M12 34a12 12 0 0 1 24 0z"/><g class="i-ray dusk"><line x1="24" y1="14" x2="24" y2="18"/><line x1="10" y1="22" x2="13" y2="24"/><line x1="38" y1="22" x2="35" y2="24"/></g><line x1="6" y1="35" x2="42" y2="35" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><path d="M24 38v6m-3-3 3 3 3-3" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    umbrella: '<svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M12 2a10 10 0 0 0-10 10h9v7a1.5 1.5 0 0 1-3 0h-2a3.5 3.5 0 0 0 7 0v-7h9A10 10 0 0 0 12 2z"/></svg>'
  };

  root.SJIcons = { icon: icon, words: words, UI: UI };
})(this);
