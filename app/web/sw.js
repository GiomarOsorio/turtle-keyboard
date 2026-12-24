// Keeps a copy of the whole app, so that it opens without internet. build.js fills in FILES and VERSION.
const VERSION = '{version}', FILES = [/* files */];

self.addEventListener('install', (ev) => ev.waitUntil((async () => {
  await (await caches.open(VERSION)).addAll(FILES.map((f) => new Request(f, { cache: 'reload' })));
  await self.skipWaiting();
})()));
self.addEventListener('activate', (ev) => ev.waitUntil((async () => {
  for (const name of await caches.keys()) if (name !== VERSION) await caches.delete(name);
  await self.clients.claim();
})()));
// All the files come from the same version: a page never mixes old and new ones.
self.addEventListener('fetch', (ev) => ev.respondWith((async () => (await (await caches.open(VERSION)).match(ev.request, { ignoreSearch: true })) || fetch(ev.request))()));
