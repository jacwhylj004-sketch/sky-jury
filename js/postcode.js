/*
 * Sky Jury: finding a place by its UK postcode (1.19). Open-Meteo's place search knows postcodes of other countries but not
 * of the UK, so these come from postcodes.io: free, open source, no key, with Ordnance Survey and ONS data.
 */
(function (root) {
  "use strict";
  var API = "https://api.postcodes.io/";

  /**
   * What was typed, if it looks like a UK postcode, with or without spaces and in any case: { full: "SP1 2AA" } for a whole one,
   * { part: "SP12", out: "SP12" } for the start of one ("SP12" can be the district SP12 or the start of SP1 2AA). Otherwise null.
   */
  function read(text) {
    var s = String(text || "").toUpperCase().trim(), z = s.replace(/[\s.\-]+/g, "");
    var m = /^([A-Z]{1,2}\d[A-Z\d]?)(\d[A-Z]{2})$/.exec(z);
    if (m) return { full: m[1] + " " + m[2] };
    m = /^([A-Z]{1,2}\d[A-Z\d]?)[\s.\-]+(\d[A-Z]?)$/.exec(s);
    if (m) return { part: m[1] + " " + m[2], out: null };
    if (/^[A-Z]{1,2}\d[A-Z\d]?$/.test(z)) return { part: z, out: z };
    if (/^[A-Z]{1,2}\d[A-Z\d]?\d[A-Z]?$/.test(z)) return { part: z, out: null };
    return null;
  }

  function real(x) { return x && !/unparished area/i.test(x) ? x : null; } // towns without a parish council
  function place(r) { // one postcode, as a search result
    var town = real(r.parish) || r.admin_district || r.region || r.country || "";
    return { name: town || r.postcode, area: [r.postcode, r.admin_district !== town ? r.admin_district : null].filter(Boolean).join(", "), lat: r.latitude, lon: r.longitude, postcode: r.postcode };
  }
  function first(x) { return Array.isArray(x) ? (x.length === 1 ? real(x[0]) : null) : real(x); }

  /**
   * Places for a postcode or the start of one. get(url) gives parsed JSON and rejects with an Error "HTTP 404" when there is none.
   * Resolves to { list, note }; note is a sentence to show when the postcode is known but can't be placed, or is wrong.
   */
  function find(p, get) {
    function missing(e) { if (/^HTTP 40[04]$/.test(e && e.message)) return null; throw e; }
    if (p.full) {
      return get(API + "postcodes/" + encodeURIComponent(p.full)).catch(missing).then(function (d) {
        var r = d && d.result;
        if (r && r.latitude != null && r.longitude != null) return { list: [place(r)] };
        if (r) return { list: [], note: p.full + " has no position on the map. Search for the town instead." }; // Channel Islands, Isle of Man
        return get(API + "terminated_postcodes/" + encodeURIComponent(p.full)).catch(missing).then(function (t) {
          var o = t && t.result;
          if (o && o.latitude != null && o.longitude != null) return { list: [{ name: o.postcode, area: "Old postcode, ended " + o.year_terminated, lat: o.latitude, lon: o.longitude, postcode: o.postcode }] };
          return { list: [], note: p.full + " isn't a postcode in use. Check it, or search for the town." };
        });
      });
    }
    function places(d) { return ((d && d.result) || []).filter(function (r) { return r.latitude != null && r.longitude != null; }); }
    function starting() { return get(API + "postcodes?limit=6&q=" + encodeURIComponent(p.part)).catch(missing).then(function (d) { return { list: places(d).map(place) }; }); }
    if (!p.out) return starting();
    return get(API + "outcodes/" + p.out).catch(missing).then(function (a) {
      var o = a && a.result; if (!o || o.latitude == null || o.longitude == null) return starting();
      var d = first(o.admin_district), n = function (x) { return Math.round(x * 1e4) / 1e4; };
      var area = { name: o.outcode + " area", area: [first(o.parish), d, d ? null : first(o.country)].filter(Boolean).join(", "), lat: o.latitude, lon: o.longitude, postcode: o.outcode };
      // Searching for "SP1" gives SP10 before SP1, with or without a space, so a real district lists postcodes near its middle.
      return get(API + "postcodes?limit=40&radius=2000&lon=" + n(o.longitude) + "&lat=" + n(o.latitude)).catch(function () { return null; }).then(function (near) {
        return { list: [area].concat(places(near).filter(function (r) { return r.outcode === o.outcode; }).slice(0, 6).map(place)) };
      });
    });
  }

  /**
   * The postcode nearest to a position ("SP1 2AA"), or null outside the UK, more than 2 km from one, or when acc (how many metres
   * the position may be out) is too poor to tell postcodes apart.
   */
  function at(lat, lon, acc, get) {
    if (acc > 1000 || lat < 49.8 || lat > 61 || lon < -8.7 || lon > 1.9) return Promise.resolve(null);
    var n = function (x) { return Math.round(x * 1e4) / 1e4; };
    return get(API + "postcodes?limit=1&radius=2000&lon=" + n(lon) + "&lat=" + n(lat)).then(function (d) { return d && d.result && d.result[0] ? d.result[0].postcode : null; });
  }

  var api = { read: read, find: find, at: at };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.SJPostcode = api;
})(this);
