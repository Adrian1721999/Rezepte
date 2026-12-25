/* Offline-Betrieb: App-Dateien aus dem Netz (sonst Zwischenspeicher), Texterkennung nach dem ersten Laden aus dem Zwischenspeicher */
const PRE = 'rezepte-app-', SHELL = PRE + 'shell-7', OCR = PRE + 'ocr-7';
const FILES = ['./', 'logik.js', 'bild.js', 'naehrwerte.js', 'lizenzen.txt', 'manifest.webmanifest', 'apple-touch-icon.png', 'icon-512.png'];
const HEAVY = /(?:tesseract[\w.-]*\.js|worker\.min\.js|traineddata\.gz)$/;

self.addEventListener('install', e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys()
  // Nur eigene Speicher löschen: andere Apps unter derselben github.io-Adresse teilen sich die Liste
  .then(ks => Promise.all(ks.filter(k => k.startsWith(PRE) && k !== SHELL && k !== OCR).map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  if (HEAVY.test(u.pathname)) {
    e.respondWith(caches.open(OCR).then(async c => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      const r = await fetch(e.request);
      if (r.ok) await c.put(e.request, r.clone());
      return r;
    }));
    return;
  }
  e.respondWith((async () => {
    const c = await caches.open(SHELL), key = e.request.mode === 'navigate' && /(?:\/|\/index\.html)$/.test(u.pathname) ? './' : e.request; // nur die App selbst, nicht z. B. lizenzen.txt
    const net = fetch(e.request.url, { cache: 'no-cache' }).then(async r => { if (r.ok) await c.put(key, r.clone()); return r; });
    net.catch(() => {});
    const hit = await c.match(key);
    if (!hit) return net;
    return Promise.race([net.catch(() => hit), new Promise(res => setTimeout(() => res(hit), 2500))]);
  })());
});
