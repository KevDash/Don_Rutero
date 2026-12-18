// Service Worker PWA (caché resiliente) + notificaciones persistentes de "Voy a bordo"

const SHELL_CACHE = 'donrutero-shell-v1.2.8';
const DATA_CACHE = 'donrutero-data-v1.2.2';

const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/css/styles.css',
  '/js/i18n.js',
  '/js/routing-worker.js',
  '/js/api.js',
  '/js/auth.js',
  '/js/map.js',
  '/js/osm-search.js',
  '/js/app.js',
  '/assets/icono_esquina.svg',
  '/assets/horizontal_compacto.svg',
  '/assets/icon-192.png',
  '/assets/icon-512.png',
  '/assets/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => Promise.allSettled(
        SHELL_ASSETS.map((asset) => cache.add(asset))
      ))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys
          .filter((key) => key !== SHELL_CACHE && key !== DATA_CACHE)
          .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

async function isValidBootstrapResponse(response) {
  if (!response || !response.ok) return false;
  try {
    const json = await response.clone().json();
    return Boolean(json && Array.isArray(json.routes) && json.routes.length > 0);
  } catch (_) {
    return false;
  }
}

async function networkFirstWithCache(request, cacheName, cacheKey) {
  const cache = await caches.open(cacheName);
  const resolvedKey = cacheKey || request;
  try {
    const networkResponse = await fetch(request);
    if (networkResponse && networkResponse.ok) {
      if (cacheName !== DATA_CACHE || await isValidBootstrapResponse(networkResponse)) {
        cache.put(resolvedKey, networkResponse.clone()).catch(() => {});
      }
    }
    return networkResponse;
  } catch (err) {
    const cached = await cache.match(resolvedKey) || (resolvedKey !== request ? await cache.match(request) : null);
    if (cached) return cached;
    if (request.mode === 'navigate') {
      const indexCached = await cache.match('/index.html');
      if (indexCached) return indexCached;
    }
    throw err;
  }
}

async function staleWhileRevalidateWithCache(request, cacheName, event, cacheKey) {
  const cache = await caches.open(cacheName);
  const resolvedKey = cacheKey || request;
  let cached = await cache.match(resolvedKey);
  if (!cached && request.mode === 'navigate') {
    cached = await cache.match('/index.html');
  }
  if (cached && cacheName === DATA_CACHE && !(await isValidBootstrapResponse(cached))) {
    cached = null;
  }

  const networkPromise = fetch(request).then(async (networkResponse) => {
    if (networkResponse && networkResponse.ok) {
      if (cacheName !== DATA_CACHE || await isValidBootstrapResponse(networkResponse)) {
        cache.put(resolvedKey, networkResponse.clone()).catch(() => {});
      }
    }
    return networkResponse;
  });

  if (cached) {
    if (event && typeof event.waitUntil === 'function') {
      event.waitUntil(networkPromise.catch(() => {}));
    } else {
      networkPromise.catch(() => {});
    }
    return cached;
  }

  try {
    return await networkPromise;
  } catch (err) {
    if (request.mode === 'navigate') {
      const indexCached = await cache.match('/index.html');
      if (indexCached) return indexCached;
    }
    throw err;
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (!req || req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Nunca cachear endpoints privados, de sesión ni admin
  if (url.pathname.startsWith('/api/auth/') || url.pathname.startsWith('/api/admin/') || url.pathname === '/admin.html') {
    return;
  }

  // Catálogo público bootstrap: pintura instantánea en caché y actualización silenciosa en segundo plano
  if (url.pathname === '/api/routes/bootstrap') {
    const canonicalUrl = url.origin + url.pathname;
    if (url.searchParams.has('fresh')) {
      event.respondWith(networkFirstWithCache(req, DATA_CACHE, canonicalUrl));
    } else {
      event.respondWith(staleWhileRevalidateWithCache(req, DATA_CACHE, event, canonicalUrl));
    }
    return;
  }

  // Resto de endpoints API dinámicos van directo a red
  if (url.pathname.startsWith('/api/')) {
    return;
  }

  // Shell estático de la app: apertura inmediata con actualización silenciosa en segundo plano
  event.respondWith(staleWhileRevalidateWithCache(req, SHELL_CACHE, event));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const action = event.action || '';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientsList) => {
      for (const client of clientsList) {
        if ('focus' in client) client.focus();
        if (action === 'stop-onboard') {
          client.postMessage({ type: 'STOP_ONBOARD' });
        }
        return;
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow('/');
      }
    })
  );
});
