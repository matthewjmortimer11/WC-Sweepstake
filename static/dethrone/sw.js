/* The Cursed Throne — offline shell for installed PWA */
var CACHE = "dethrone-20260701-p47";
var SHELL = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./css/styles.css",
  "./icons/icon.svg",
  "./cards/map/kingdom-background-v3b.jpg",
  "./js/data.js",
  "./js/cards-roles.js",
  "./js/cards-court.js",
  "./js/cards-map.js",
  "./js/cards-action.js",
  "./js/cards-extra.js",
  "./js/balance.js",
  "./js/report.js",
  "./js/state.js",
  "./js/bot.js",
  "./js/board.js",
  "./js/helpers.js",
  "./js/setup.js",
  "./js/net.js",
  "./js/playtest.js",
  "./js/app.js",
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) {
      return cache.addAll(SHELL);
    }).then(function () { return self.skipWaiting(); })
  );
});

// The origin is shared. On rollback leave newer builds and unknown names alone.
function olderShell(key) {
  var version = /^dethrone-(\d{8})-p(\d+)$/;
  var current = version.exec(CACHE);
  var found = version.exec(key);
  return current && found && (found[1] < current[1] ||
    (found[1] === current[1] && Number(found[2]) < Number(current[2])));
}

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(olderShell).map(function (k) {
        return caches.delete(k);
      }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var url = new URL(event.request.url);
  if (url.pathname.indexOf("/dethrone/ws") !== -1 || url.pathname.indexOf("/dethrone/api") !== -1) {
    return;
  }
  if (event.request.method !== "GET" || url.origin !== self.location.origin ||
      !url.pathname.startsWith("/dethrone/")) {
    return;
  }
  event.respondWith(
    caches.match(event.request, {
      cacheName: CACHE,
      // The server tags shell files with the same version as this cache.
      ignoreSearch: url.search === "?v=" + CACHE.slice("dethrone-".length)
    }).then(function (cached) {
      return cached || fetch(event.request).then(function (res) {
        if (res && res.status === 200 && event.request.method === "GET") {
          var copy = res.clone();
          caches.open(CACHE).then(function (cache) { cache.put(event.request, copy); });
        }
        return res;
      });
    })
  );
});
