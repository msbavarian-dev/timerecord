// Offline-Cache. Der Name enthält die App-Version und muss immer zu APP_VERSION in app.js passen.
// Nur eine neue Versionsnummer lädt neue Dateien, und zwar immer alle zusammen.
// So passen Oberfläche (index.html) und Programm (app.js) immer zueinander.
const CACHE = 'stundenzettel-1.3.0';
const ASSETS = [
  './',
  'index.html',
  'app.css',
  'app.js',
  'i18n.js',
  'jspdf.umd.min.js',
  'manifest.webmanifest',
  'icon-192.png',
  'icon-512.png'
];

self.addEventListener('install', (e) => {
  // cache: 'reload' holt jede Datei frisch vom Server, nicht aus dem HTTP-Cache des Browsers
  // (GitHub Pages erlaubt dort 10 Minuten alte Kopien, die sonst alte und neue Dateien mischen).
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Immer aus dem Cache antworten (auch ohne Netz). Der Cache wird hier bewusst nicht einzeln
// aktualisiert, damit nie eine Mischung aus alten und neuen Dateien entsteht.
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE)
      .then((cache) => cache.match(e.request, { ignoreSearch: true }))
      .then((hit) => hit || fetch(e.request))
  );
});
