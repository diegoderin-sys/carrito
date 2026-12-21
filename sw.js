// Service worker: guarda la app para usarla sin wifi.
// Al haber red, baja la versión nueva y la activa la próxima vez que se abre la app.
const CACHE = 'carrito-v5';
const ARCHIVOS = [
  './',
  './index.html',
  './css/estilos.css',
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
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))
    )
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
