/* Sky Jury web version: keeps the app's own files so it opens without a connection.
 * Forecasts are not cached here; the app keeps the last one itself. Raise VERSION with every change. */
var VERSION = "skyjury-1.21.0-2";
var FILES = ["./", "index.html", "css/style.css", "js/models.js", "js/engine.js", "js/icons.js", "js/chart.js", "js/animals.js", "js/sky.js", "js/update.js", "js/stations.js", "js/share.js", "js/postcode.js", "js/offline.js", "js/app.js", "version.json",
  "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png"];
self.addEventListener("install", function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener("fetch", function (e) {
  var url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== "GET") return;
  e.respondWith(fetch(e.request).then(function (r) {
    var copy = r.clone();
    caches.open(VERSION).then(function (c) { c.put(e.request, copy); });
    return r;
  }).catch(function () { return caches.match(e.request, { ignoreSearch: true }); }));
});
