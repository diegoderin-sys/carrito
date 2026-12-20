/* Service worker de AEROBURGER.
   Versión de la caché: subila en cada publicación. Si no cambia este
   archivo, la tablet sigue con la copia anterior.
   Nunca toca IndexedDB: una actualización no borra ventas ni stock. */
const CACHE = "aeroburger-v1";

const ARCHIVOS = [
  "./",
  "./index.html",
  "./css/estilos.css",
  "./js/catalogo.js",
  "./js/db.js",
  "./js/xlsx.js",
  "./js/drive.js",
  "./js/app.js",
  "./manifest.webmanifest",
  "./iconos/icono-192.png",
  "./iconos/icono-512.png"
];

self.addEventListener("install", (evento) => {
  evento.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ARCHIVOS)));
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches.keys()
      .then((claves) => Promise.all(
        claves.filter((clave) => clave !== CACHE).map((clave) => caches.delete(clave))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("message", (evento) => {
  if (evento.data && evento.data.tipo === "activar") self.skipWaiting();
});

self.addEventListener("fetch", (evento) => {
  const pedido = evento.request;
  if (pedido.method !== "GET") return;
  const url = new URL(pedido.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.endsWith("/sw.js")) return;

  if (pedido.mode === "navigate") {
    evento.respondWith(
      caches.match("./index.html").then((cacheado) => cacheado || fetch(pedido))
    );
    return;
  }

  evento.respondWith(
    caches.match(pedido).then((cacheado) => cacheado || fetch(pedido))
  );
});
