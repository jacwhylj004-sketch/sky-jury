/* Sky Jury: one Met Office call for all your devices (1.18).
 *
 * Jac's phone and tablet use the same Met Office keys, and each key has a small daily allowance. So whichever device
 * needs a new forecast first makes the one call and puts the answer in a secret gist (a private file) in Jac's own GitHub
 * account; the other device reads it there instead of calling the Met Office. Lab Book and Road Ready sync the same way.
 *
 * - The answer is encrypted before it leaves the device (AES-GCM), with a key made from the Met Office key itself. Only a
 *   device that already holds the same Met Office key can read it. Neither the key nor the place is ever sent in the clear.
 * - Each key has its own file in the gist, named after a fingerprint of the key, so two different keys never mix.
 * - Before calling, a device writes "I'm on it" and looks again a moment later. If both start at the same time, the one
 *   whose note is there makes the call and the other waits for the answer.
 * - If GitHub can't be reached, or no token is set, each device makes its own calls, as it did before 1.18.
 *
 * 1.21: the same private file is also the mailbox between the app and the Sky Jury server (the AI, sky-jury-forecaster\server). ask() leaves
 * a note of the places this device wants; answer() reads the finished temperatures. Both are encrypted with a key made from the GitHub
 * token, which the server holds too.
 *
 * get(source, lat, lon) is the only way the app reaches the two Met Office services.
 */
(function (root) {
  "use strict";
  var API = "https://api.github.com", PREFIX = "sky-jury-", ABOUT = "Sky Jury shared forecasts (do not delete)";
  var NEAR = 3; // km: places this close share a forecast
  var KEEP = 4; // places kept for each key

  function km(a, b) {
    var p = Math.PI / 180, x = Math.pow(Math.sin((b.lat - a.lat) * p / 2), 2) + Math.cos(a.lat * p) * Math.cos(b.lat * p) * Math.pow(Math.sin((b.lon - a.lon) * p / 2), 2);
    return 12742 * Math.asin(Math.sqrt(x));
  }
  function bytes(s) { return new TextEncoder().encode(s); }
  function b64(u8) { var s = ""; for (var i = 0; i < u8.length; i += 8192) s += String.fromCharCode.apply(null, u8.subarray(i, i + 8192)); return btoa(s); }
  function unb64(s) { var b = atob(s), u = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
  function pipe(u8, stream) { return new Response(new Blob([u8]).stream().pipeThrough(stream)).arrayBuffer().then(function (b) { return new Uint8Array(b); }); }

  /**
   * env: { load(name, fallback), save(name, value), token() }, and for the tests fetch, now, wait.
   * sources: { name: { key(), store, minutes, cap, call(lat, lon, stored) -> Promise(data) } }
   */
  function create(env, sources) {
    var doFetch = env.fetch || function (u, o) { return root.fetch(u, o); };
    var now = env.now || function () { return Date.now(); };
    var wait = env.wait || function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    var me = env.load("sj.share", {});
    if (!me.dev) { me.dev = Math.random().toString(36).slice(2, 10); env.save("sj.share", me); }
    var running = {}; // one get at a time for each source

    function today() { return new Date(now()).toISOString().slice(0, 10); }
    function on() { return !!env.token(); }
    function note(o) { me = Object.assign(env.load("sj.share", me), o); env.save("sj.share", me); }

    // ---- GitHub ----
    function api(path, opt) {
      opt = opt || {};
      var ctl = typeof AbortController !== "undefined" ? new AbortController() : null, timer = ctl ? setTimeout(function () { ctl.abort(); }, 12000) : null;
      return doFetch(API + path, { method: opt.method || "GET", body: opt.body, cache: "no-store", signal: ctl ? ctl.signal : undefined,
        headers: { Authorization: "Bearer " + (opt.token || env.token()), Accept: "application/vnd.github+json" } }).then(function (r) {
        clearTimeout(timer);
        if (r.status === 401) throw new Error("GitHub did not accept the token. It may have expired");
        if (r.status === 403 || r.status === 429) throw new Error("GitHub refused. The token may be missing the gist permission");
        if (!r.ok) { var e = new Error("GitHub answered " + r.status); e.status = r.status; throw e; }
        return r.status === 204 ? null : r.json();
      }, function () { clearTimeout(timer); throw new Error("Couldn't reach GitHub"); });
    }
    /** The oldest Sky Jury gist in the account, so that every device settles on the same one. */
    function find(token) {
      var all = [];
      function page(p) {
        return api("/gists?per_page=100&page=" + p, { token: token }).then(function (l) {
          (l || []).forEach(function (g) { if (g.description === ABOUT) all.push(g); });
          return l && l.length === 100 && p < 10 ? page(p + 1) : null;
        });
      }
      return page(1).then(function () {
        all.sort(function (a, b) { return String(a.created_at).localeCompare(String(b.created_at)) || String(a.id).localeCompare(String(b.id)); });
        return all.length ? all[0].id : null;
      });
    }
    function connect(token) {
      return find(token).then(function (id) {
        if (id) return id;
        var files = {}; files[PREFIX + "readme.txt"] = { content: "Sky Jury keeps the last Met Office forecasts here, encrypted, so that your devices share one download." };
        return api("/gists", { method: "POST", token: token, body: JSON.stringify({ description: ABOUT, public: false, files: files }) }).then(function (g) {
          return find(token).then(function (first) { // another device may have made one at the same moment: keep the older
            if (!first || first === g.id) return g.id;
            return api("/gists/" + g.id, { method: "DELETE", token: token }).catch(function () { }).then(function () { return first; });
          });
        });
      }).then(function (id) { note({ id: id, error: null, okAt: now() }); return id; });
    }
    var linking = null; // both keys can ask at the same moment
    function gistId() {
      var c = env.load("sj.share", me); if (c.id) return Promise.resolve(c.id);
      if (!linking) { linking = connect(); linking.then(function () { linking = null; }, function () { linking = null; }); }
      return linking;
    }

    // ---- encryption ----
    var made = {};
    function secret(key) {
      if (made[key]) return made[key];
      var S = root.crypto && root.crypto.subtle;
      if (!S) return Promise.reject(new Error("This device can't encrypt the forecast"));
      return (made[key] = Promise.all([S.digest("SHA-256", bytes("Sky Jury file|" + key)), S.digest("SHA-256", bytes("Sky Jury lock|" + key))]).then(function (d) {
        var name = Array.prototype.map.call(new Uint8Array(d[0]).subarray(0, 5), function (x) { return ("0" + x.toString(16)).slice(-2); }).join("");
        return S.importKey("raw", d[1], "AES-GCM", false, ["encrypt", "decrypt"]).then(function (k) { return { name: name, key: k }; });
      }));
    }
    function lock(k, obj) {
      var plain = bytes(JSON.stringify(obj)), zip = typeof CompressionStream !== "undefined", iv = root.crypto.getRandomValues(new Uint8Array(12));
      return (zip ? pipe(plain, new CompressionStream("deflate")) : Promise.resolve(plain)).then(function (u) {
        return root.crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, k, u);
      }).then(function (c) { return JSON.stringify({ v: 1, z: zip ? 1 : 0, iv: b64(iv), d: b64(new Uint8Array(c)) }); });
    }
    function unlock(k, text) {
      var o = JSON.parse(text);
      return root.crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(o.iv) }, k, unb64(o.d)).then(function (p) {
        p = new Uint8Array(p);
        return o.z ? pipe(p, new DecompressionStream("deflate")) : p;
      }).then(function (u) { return JSON.parse(new TextDecoder().decode(u)); });
    }

    // ---- the shared file for one key: { day, count, places: [{lat, lon, at, by, data}], claim: {by, at, lat, lon} } ----
    function pull(src, again) {
      return Promise.all([gistId(), secret(src.key())]).then(function (a) {
        return api("/gists/" + a[0]).then(function (g) {
          var f = g.files && g.files[PREFIX + a[1].name + ".txt"];
          if (!f) return {};
          var text = f.truncated ? Promise.reject(new Error("The shared file is too big")) : Promise.resolve(f.content);
          return text.then(function (t) { return unlock(a[1].key, t); }).catch(function () { return {}; }); // unreadable: start again
        }, function (e) {
          if (e.status !== 404 || again) throw e;
          note({ id: null }); // the gist was deleted: look for another, or make one
          return pull(src, true);
        });
      }).then(function (f) { f.places = f.places || []; if (f.day !== today()) { f.day = today(); f.count = 0; f.full = null; } return f; });
    }
    function push(src, f) {
      f.places.sort(function (a, b) { return b.at - a.at; }); f.places = f.places.slice(0, KEEP);
      return Promise.all([gistId(), secret(src.key())]).then(function (a) {
        return lock(a[1].key, f).then(function (text) {
          var files = {}; files[PREFIX + a[1].name + ".txt"] = { content: text };
          return api("/gists/" + a[0], { method: "PATCH", body: JSON.stringify({ files: files }) });
        });
      }).then(function () { note({ error: null, okAt: now() }); });
    }

    // ---- what this device has ----
    function open(src) {
      var c = env.load(src.store, null) || {};
      if (!Array.isArray(c.places)) c.places = []; // before 1.18 the places were kept another way
      if (c.day !== today()) { c.day = today(); c.count = 0; c.full = null; }
      return c;
    }
    function nearest(list, p) {
      return list.filter(function (x) { return km(x, p) <= NEAR; }).sort(function (a, b) { return b.at - a.at; })[0] || null;
    }
    function keep(src, c) { c.places.sort(function (a, b) { return b.at - a.at; }); c.places = c.places.slice(0, KEEP); env.save(src.store, c); }
    function merge(src, f) { // newer answers from the shared file, and the calls of all devices together
      var c = open(src);
      f.places.forEach(function (x) {
        c.places = c.places.filter(function (y) { return !(km(x, y) <= NEAR && y.at <= x.at); });
        if (!c.places.some(function (y) { return km(x, y) <= NEAR; })) c.places.push(x);
      });
      c.count = Math.max(c.count || 0, f.count || 0); c.full = c.full || f.full;
      keep(src, c);
      return c;
    }
    function fresh(src, e) { return e && now() - e.at < src.minutes * 60000; }
    function cap(src) { return on() ? src.cap * 2 : src.cap; }

    /** Makes the call, keeps the answer here and hands back { data, entry }. */
    function call(src, p) {
      var c = open(src); c.count = (c.count || 0) + 1; keep(src, c);
      return src.call(p.lat, p.lon, c).then(function (data) {
        var e = { lat: p.lat, lon: p.lon, at: now(), by: me.dev, data: data };
        c = open(src);
        c.places = c.places.filter(function (y) { return km(e, y) > NEAR; }); c.places.push(e);
        c.error = null; c.lastAt = e.at; if (src.plainNext != null) c.plain = src.plainNext;
        keep(src, c);
        return e;
      }).catch(function (err) {
        c = open(src);
        if (err.status === 429) c.full = today(); // today's allowance is used up: don't ask again until tomorrow
        if (src.plainNext != null) c.plain = src.plainNext;
        c.error = err.message; keep(src, c);
        throw err;
      });
    }

    function own(src, p) { // without sharing, or when GitHub can't be reached
      var c = open(src), had = nearest(c.places, p);
      if (fresh(src, had)) return Promise.resolve(had);
      if (c.full === today() || (c.count || 0) >= cap(src)) return Promise.resolve(had);
      return call(src, p).catch(function () { return had; });
    }

    function shared(src, p) {
      function ready(c) { var e = nearest(c.places, p); return fresh(src, e) ? e : null; }
      function mine(f) { return f.claim && f.claim.by === me.dev; }
      function busy(f) { return f.claim && f.claim.by !== me.dev && now() - f.claim.at < 45000 && km(f.claim, p) <= NEAR; }
      function waitFor(times) { // the other device is asking: give it up to about 15 seconds
        return wait(3000).then(function () { return pull(src); }).then(function (f) {
          var e = ready(merge(src, f));
          if (e) return e;
          if (times > 1 && busy(f)) return waitFor(times - 1);
          return nearest(open(src).places, p);
        });
      }
      return pull(src).then(function (f) {
        var c = merge(src, f), e = ready(c);
        if (e) return e;
        if (busy(f)) return waitFor(5);
        if (c.full === today() || c.count >= cap(src)) return nearest(c.places, p);
        f.claim = { by: me.dev, at: now(), lat: p.lat, lon: p.lon };
        return push(src, f).then(function () { return wait(1500); }).then(function () { return pull(src); }).then(function (f2) {
          var e2 = ready(merge(src, f2));
          if (e2) return e2;
          if (!mine(f2) && busy(f2)) return waitFor(5);
          return call(src, p).then(function (got) {
            return pull(src).then(function (f3) {
              f3.places = f3.places.filter(function (y) { return km(got, y) > NEAR; }); f3.places.push(got);
              f3.count = Math.max((f3.count || 0) + 1, open(src).count || 0);
              if (mine(f3)) f3.claim = null;
              return push(src, f3);
            }).catch(function (err) { note({ error: err.message }); }).then(function () { return got; });
          }, function () { // the call failed: tell the other device it may try, and count the call
            return pull(src).then(function (f3) { f3.count = (f3.count || 0) + 1; f3.full = open(src).full; if (mine(f3)) f3.claim = null; return push(src, f3); })
              .catch(function () { }).then(function () { return nearest(open(src).places, p); });
          });
        });
      });
    }

    // ---- 1.21: the mailbox to and from the AI's server ----
    function withGist(fn, again) {
      return Promise.all([gistId(), secret("ai|" + env.token())]).then(function (a) {
        return fn(a[0], a[1]).catch(function (e) { if (e.status !== 404 || again) throw e; note({ id: null }); return withGist(fn, true); });
      });
    }
    /** test: a number the server sends back in its next answer (pong), to show that it is running. */
    function ask(places, test) {
      return withGist(function (id, s) {
        return lock(s.key, { dev: me.dev, at: now(), places: places, test: test || undefined }).then(function (text) {
          var files = {}; files[PREFIX + "ask-" + s.name + "-" + me.dev + ".txt"] = { content: text };
          return api("/gists/" + id, { method: "PATCH", body: JSON.stringify({ files: files }) });
        });
      });
    }
    /** { at, places: [{ lat, lon, at, t0, temp: [°C for each hour from t0], st, score }] }, or null when the server has never sent anything. */
    function answer() {
      return withGist(function (id, s) {
        return api("/gists/" + id).then(function (g) {
          var f = g.files && g.files[PREFIX + "ai-" + s.name + ".txt"];
          return f && !f.truncated ? unlock(s.key, f.content) : null;
        });
      });
    }

    function get(name, lat, lon) {
      var src = sources[name], p = { lat: lat, lon: lon };
      if (!src.key()) return Promise.resolve(null);
      var before = running[name] || Promise.resolve();
      var job = before.then(function () {
        var had = nearest(open(src).places, p);
        if (fresh(src, had)) return had; // nothing to ask anyone
        if (!on()) return own(src, p);
        return shared(src, p).catch(function (e) { note({ error: e.message }); return own(src, p); });
      }).then(function (e) { return e ? e.data : null; }, function () { return null; });
      running[name] = job;
      return job;
    }

    /** For Settings: calls today, the last answer and who made it. */
    function status(name) {
      var src = sources[name], c = open(src), last = c.places.slice().sort(function (a, b) { return b.at - a.at; })[0];
      return { count: c.count || 0, cap: cap(src), error: c.error || null, full: c.full === today(), at: last ? last.at : null, other: !!(last && last.by && last.by !== me.dev) };
    }
    function info() { var c = env.load("sj.share", me); return { on: on(), error: c.error || null, okAt: c.okAt || null }; }
    function forget(name) { env.save(sources[name].store, { places: [] }); }
    function off() { note({ id: null, error: null, okAt: null }); }

    return { get: get, ask: ask, answer: answer, status: status, info: info, connect: connect, forget: forget, off: off };
  }

  root.SJShare = { create: create, km: km };
  if (typeof module !== "undefined" && module.exports) module.exports = root.SJShare;
})(typeof window !== "undefined" ? window : globalThis);
