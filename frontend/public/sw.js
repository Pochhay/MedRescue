// MedRescue Service Worker - Offline Resilience & Background Sync API
const CACHE_NAME = 'medrescue-v2';
const STATIC_ASSETS = [
  '/manifest.json',
  '/favicon.ico',
];

// 1. Install Event: Cache Minimal Static Manifest Assets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

// 2. Activate Event: Clean up outdated caches immediately
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// 3. Fetch Event: Network-first for HTML & API, cache static images/icons safely
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  if (event.request.method !== 'GET' || !url.protocol.startsWith('http')) {
    return;
  }

  // Never intercept cross-origin requests or Next.js HMR/dev chunks
  if (url.origin !== self.location.origin || url.pathname.startsWith('/_next/')) {
    return;
  }

  // API calls: Network-first with offline JSON response
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(
      fetch(event.request).catch(async () => {
        const cached = await caches.match(event.request);
        if (cached) return cached;
        return new Response(
          JSON.stringify({
            success: false,
            offline: true,
            error: { code: 'OFFLINE_MODE', message: 'You are currently offline. Actions queued locally.' },
          }),
          { headers: { 'Content-Type': 'application/json' } }
        );
      })
    );
    return;
  }

  // Page Navigations: Network-first so fresh UI updates always appear immediately
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(async () => {
          const cached = await caches.match(event.request);
          return cached || new Response('Offline', { status: 503, statusText: 'Service Unavailable' });
        })
    );
    return;
  }

  // Same-Origin Static Assets (/images/, icons): Stale-While-Revalidate
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => cachedResponse || new Response('Offline', { status: 503, statusText: 'Service Unavailable' }));

      return cachedResponse || fetchPromise;
    })
  );
});

// 4. Background Sync API: Replay queued offline POS redemptions when connection restores
self.addEventListener('sync', (event) => {
  if (event.tag === 'sync-redemptions') {
    event.waitUntil(syncPendingRedemptions());
  }
});

async function syncPendingRedemptions() {
  const allClients = await self.clients.matchAll({ includeUncontrolled: true });
  for (const client of allClients) {
    client.postMessage({ type: 'TRIGGER_OFFLINE_SYNC' });
  }
}
