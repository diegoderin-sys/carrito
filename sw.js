// Service worker: guarda la app para usarla sin wifi.
// Al haber red, baja la versión nueva y la activa enseguida (la página se recarga sola).
importScripts('js/version.js');
const CACHE = 'carrito-v' + self.VERSION;
const ARCHIVOS = [
  './',
  './index.html',
  './css/estilos.css',
  './js/version.js',
  './js/catalogo.js',
  './js/db.js',
  './js/xlsx.js',
  './js/drive.js',
  './js/app.js',
  './manifest.webmanifest',
  './iconos/icono-192.png',
  './iconos/icono-512.png',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' baja los archivos del servidor, no de la memoria del navegador.
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(ARCHIVOS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  // Primero caché (funciona sin wifi); en segundo plano se actualiza para la próxima vez.
  e.respondWith(
    caches.match(e.request).then((cached) => {
      const red = fetch(e.request)
        .then((resp) => {
          if (resp.ok) caches.open(CACHE).then((c) => c.put(e.request, resp.clone()));
          return resp;
        })
        .catch(() => cached);
      return cached || red;
    })
  );
});
