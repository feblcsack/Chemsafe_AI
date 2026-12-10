// Service Worker for ChemSafe
// Offline support and caching.

// SW_VERSION is stamped at BUILD TIME by scripts/inject-sw-version.js (the
// "prebuild" script): the git commit on Vercel, a timestamp locally. The
// script rewrites this one line by pattern, so it works on every build, not
// only on the first one. A new version clears the per-deploy caches below.
const SW_VERSION = '__SW_VERSION__';
const CACHE_NAME = `chemsafe-${SW_VERSION}`;
const RUNTIME_CACHE = `chemsafe-runtime-${SW_VERSION}`;
// Large, versioned-by-URL assets (the GHS model, the ONNX runtime from the
// CDN) live in a cache that survives deploys, so a deploy doesn't make every
// user download ~15 MB again. Bump this when a model file is replaced
// under the same name.
const ASSET_CACHE = 'chemsafe-assets-v1';

// App shell only. The GHS model is NOT precached any more: it used to be
// downloaded by every visitor of any page (3+ MB, also on mobile data). It
// is cached the first time the scanner actually loads it.
const PRECACHE_URLS = ['/', '/scan', '/login'];

const ORT_CDN = /^https:\/\/cdn\.jsdelivr\.net\/npm\/onnxruntime-web@/;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  const keep = new Set([CACHE_NAME, RUNTIME_CACHE, ASSET_CACHE]);
  event.waitUntil(
    caches.keys()
      .then((names) => Promise.all(names.filter((n) => !keep.has(n)).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

// Cache-first, never revalidated: for URLs whose content never changes
// (hashed Next.js chunks, versioned CDN files, the model).
function cacheFirst(request, cacheName) {
  return caches.open(cacheName).then((cache) =>
    cache.match(request).then((hit) => {
      if (hit) return hit;
      return fetch(request).then((response) => {
        if (response.ok) cache.put(request, response.clone());
        return response;
      });
    })
  );
}

// Network-first: pages always come fresh from the latest deploy; the cache
// is only an offline fallback.
function networkFirst(request) {
  return fetch(request)
    .then((response) => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
      }
      return response;
    })
    .catch(() => caches.match(request).then((hit) => hit || caches.match('/')));
}

// Stale-while-revalidate: other same-origin files (images, fonts, ...).
function staleWhileRevalidate(event, request) {
  return caches.match(request).then((hit) => {
    const update = fetch(request).then((response) => {
      if (response.ok) {
        const copy = response.clone();
        caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy));
      }
      return response;
    });
    if (hit) {
      event.waitUntil(update.catch(() => {}));
      return hit;
    }
    return update;
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (ORT_CDN.test(request.url)) {
    event.respondWith(cacheFirst(request, ASSET_CACHE));
    return;
  }
  // Everything else cross-origin (the FastAPI backend, its camera streams
  // and SSE, Supabase) always goes straight to the network.
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  if (url.pathname.startsWith('/models/')) {
    event.respondWith(cacheFirst(request, ASSET_CACHE));
  } else if (url.pathname.startsWith('/_next/static/')) {
    event.respondWith(cacheFirst(request, RUNTIME_CACHE));
  } else if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
  } else {
    event.respondWith(staleWhileRevalidate(event, request));
  }
});

// Background sync for failed requests (future enhancement)
self.addEventListener('sync', (event) => {
  console.log('🔄 Background sync triggered');
  if (event.tag === 'sync-data') {
    event.waitUntil(syncData());
  }
});

async function syncData() {
  // Implement background sync logic here
  console.log('📡 Syncing data...');
}

// Push notifications (future enhancement)
self.addEventListener('push', (event) => {
  console.log('📬 Push notification received');
  const data = event.data ? event.data.json() : {};
  
  const options = {
    body: data.body || 'New notification from ChemSafe',
    icon: '/icon-192.png',
    badge: '/badge-72.png',
    vibrate: [200, 100, 200],
    data: {
      url: data.url || '/',
    },
  };

  event.waitUntil(
    self.registration.showNotification(data.title || 'ChemSafe', options)
  );
});

// Handle notification clicks
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  
  event.waitUntil(
    clients.openWindow(event.notification.data.url || '/')
  );
});