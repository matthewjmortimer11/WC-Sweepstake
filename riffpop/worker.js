// Generated values include only the game shell and static assets.
const prefix = 'riffpop-guest-';
const cacheName = prefix + '__VERSION__';
const paths = new Set(__PATHS__);
const home = '/riffpop/';

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(cacheName);
  await cache.addAll([...paths].map(path => new Request(path, {
    credentials: 'omit', cache: 'reload', redirect: 'error'
  })));
  await self.skipWaiting();
})()));

self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
  }
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin ||
      !url.pathname.startsWith(home) || !paths.has(url.pathname)) return;
  // Serve one coherent release, including ?A/B/C navigation. Never cache
  // unlisted responses, query parameters, the dashboard or another game.
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    return (await cache.match(url.pathname)) || fetch(request);
  })());
});
