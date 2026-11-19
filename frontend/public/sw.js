// MedRescue Service Worker - Offline Resilience & Background Sync API
const CACHE_NAME = 'medrescue-v1';
const STATIC_ASSETS = [
  '/',
  '/counter',
  '/merchant',
  '/manifest.json',
  '/favicon.ico',
];

// 1. Install Event: Cache Core App Shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[ServiceWorker] Pre-caching offline app shell');
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

// 2. Activate Event: Clean up outdated caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            console.log('[ServiceWorker] Removing old cache:', key);
            return caches.delete(key);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// 3. Fetch Event: Network-first for dynamic API, cache-first for static assets
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Ignore non-GET requests or browser extension schemes
  if (event.request.method !== 'GET' || !url.protocol.startsWith('http')) {
    return;
  }

  // API calls: Network-first with cache fallback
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

  // App Shell Navigation & Same-Origin Static Resources: Stale-While-Revalidate
  if (url.origin !== self.location.origin) {
    return;
  }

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
  console.log('[ServiceWorker] Background Sync event triggered for offline redemptions');
  // Broadcast message to open client windows to trigger sync replay via IndexedDB
  const allClients = await self.clients.matchAll({ includeUncontrolled: true });
  for (const client of allClients) {
    client.postMessage({ type: 'TRIGGER_OFFLINE_SYNC' });
  }
}
