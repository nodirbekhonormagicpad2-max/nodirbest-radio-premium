
const CACHE = 'nodirbest-shell-v5';

const CORE = [
  '/',
  '/index.html',
  '/manifest.webmanifest'
];

// Install
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);

    await Promise.allSettled(
      CORE.map(url => cache.add(url))
    );

    await self.skipWaiting();
  })());
});

// Activate
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();

    await Promise.all(
      keys
        .filter(key =>
          key.startsWith('nodirbest-shell-') &&
          key !== CACHE
        )
        .map(key => caches.delete(key))
    );

    await self.clients.claim();
  })());
});

// Fetch
self.addEventListener('fetch', event => {
  const req = event.request;

  if (
    req.method !== 'GET' ||
    new URL(req.url).origin !== self.location.origin
  ) return;

  const url = new URL(req.url);

  // Radio API va audio oqimiga tegmaymiz
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/listen/')
  ) return;

  // Sahifani doim serverdan yangilab olish
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req, { cache: 'no-store' })
        .then(response => response)
        .catch(async () => {
          return (
            await caches.match('/index.html') ||
            await caches.match('/')
          ) || Response.error();
        })
    );
  }
});
