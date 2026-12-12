const VERSION = '__VERSION__';
const ASSETS = '__ASSETS__';
const PREFIX = 'wheesht-christmas-display-';
const CACHE = PREFIX + VERSION;
const OFFLINE = '/christmas/offline-display';

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll([OFFLINE, ...ASSETS])).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(PREFIX) && key !== CACHE)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const tvPage = url.pathname === '/christmas' || url.pathname === '/christmas/' ||
    url.pathname.startsWith('/christmas/display/');
  if (request.mode === 'navigate' && tvPage) {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.status < 500) return response;
        return (await caches.match(OFFLINE)) || response;
      } catch {
        return (await caches.match(OFFLINE)) || Response.error();
      }
    })());
  } else if (ASSETS.includes(url.pathname)) {
    event.respondWith(caches.open(CACHE).then(async cache => (await cache.match(request)) || fetch(request)));
  }
});
