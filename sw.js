const APP_VERSION = '20260508-v12-no-signature';
const CACHE_PREFIX = 'barangay-water-access-offline-';
const CACHE_NAME = CACHE_PREFIX + APP_VERSION;
const APP_SHELL = [
  './',
  './index.html',
  './styles.css',
  './styles.css?v=20260508-v12-no-signature',
  './app.js',
  './app.js?v=20260508-v12-no-signature',
  './manifest.json',
  './iloilo_city_logo.png',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll(APP_SHELL.map(url => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys
        .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME)
        .map(key => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if(event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

function isAppAsset(url) {
  return url.origin === self.location.origin && (
    url.pathname.endsWith('/') ||
    url.pathname.endsWith('/index.html') ||
    url.pathname.endsWith('/styles.css') ||
    url.pathname.endsWith('/app.js') ||
    url.pathname.endsWith('/manifest.json')
  );
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const fresh = await fetch(request, { cache: 'no-store' });
    if(fresh && (fresh.status === 200 || fresh.type === 'opaque')) {
      cache.put(request, fresh.clone()).catch(() => {});
    }
    return fresh;
  } catch(error) {
    const cached = await caches.match(request);
    if(cached) return cached;
    if(request.mode === 'navigate') return caches.match('./index.html');
    return new Response('Offline', { status: 504, statusText: 'Offline' });
  }
}

async function cacheFirst(request) {
  const cached = await caches.match(request);
  if(cached) return cached;
  try {
    const response = await fetch(request);
    if(response && (response.status === 200 || response.type === 'opaque')) {
      const cache = await caches.open(CACHE_NAME);
      cache.put(request, response.clone()).catch(() => {});
    }
    return response;
  } catch(error) {
    if(request.mode === 'navigate') return caches.match('./index.html');
    return new Response('Offline', { status: 504, statusText: 'Offline' });
  }
}

self.addEventListener('fetch', event => {
  if(event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  if(event.request.mode === 'navigate' || isAppAsset(url)) {
    event.respondWith(networkFirst(event.request));
    return;
  }

  event.respondWith(cacheFirst(event.request));
});
