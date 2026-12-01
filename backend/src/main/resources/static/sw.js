// Service Worker PWA (caché resiliente) + notificaciones persistentes de "Voy a bordo"

const SHELL_CACHE = 'donrutero-shell-v1.1.1';
const DATA_CACHE = 'donrutero-data-v1.1.0';

const SHELL_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  '/css/styles.css',
  '/js/api.js',
  '/js/auth.js',
  '/js/map.js',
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

async function networkFirstWithCache(request, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const networkResponse = await fetch(request);
    if (networkResponse && networkResponse.ok) {
      cache.put(request, networkResponse.clone()).catch(() => {});
    }
    return networkResponse;
  } catch (err) {
    const cached = await cache.match(request);
    if (cached) return cached;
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

  // Catálogo público bootstrap: red primero, respaldo offline en caché si pierde señal en el camión
  if (url.pathname === '/api/routes/bootstrap') {
    event.respondWith(networkFirstWithCache(req, DATA_CACHE));
    return;
  }

  // Resto de endpoints API dinámicos van directo a red
  if (url.pathname.startsWith('/api/')) {
    return;
  }

  // Shell estático de la app (HTML, CSS, JS, íconos y manifest)
  event.respondWith(networkFirstWithCache(req, SHELL_CACHE));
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
