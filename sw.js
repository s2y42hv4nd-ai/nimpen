/**
 * Nimpiz — Service Worker (offline-stöd)
 *
 * VIKTIGT FÖR UTVECKLING: cache-namnet är knutet till app/deploy-namnet
 * (nimpiz). Bumpa versionssuffixet (v1 → v2 → v3...) varje gång du gör
 * en ny deploy med ändrad kod, annars kan webbläsaren fortsätta servera
 * gamla app.js/styles.css från en tidigare service worker-installation
 * även på en ny URL, vilket gör att fixade buggar kan se ut att
 * "komma tillbaka".
 *
 * VIKTIGT — DEXIE-CDN: Dexie laddas i index.html från unpkg.com (extern
 * CDN), inte från en egen fil. Den resursen ingick INTE i ASSETS tidigare,
 * vilket gjorde att appen kraschade vid en andra offline-start: webbläsarens
 * EGNA http-cache för CDN-länken är inte garanterat kvar mellan sessioner,
 * och Service Worker cachade aldrig den filen själv. Resultatet blev att
 * `Dexie` var odefinierad → `new Dexie('CCC')` kastade ett fel → hela
 * app.js kraschade direkt vid start → inga konsoler, inga klick fungerade.
 * Dexie-URL:en måste därför cachas explicit här, precis som de egna filerna.
 */
const CACHE = 'nimpiz-v5';
const ASSETS = [
  '/', '/index.html', '/app.js', '/styles.css', '/manifest.json',
  'https://unpkg.com/dexie@latest/dist/dexie.js',
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(async cache => {
      await Promise.all(
        ASSETS.map(url =>
          cache.add(url).catch(err =>
            console.warn('[Nimpiz SW] Kunde inte cacha vid install:', url, err)
          )
        )
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys =>
      Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE).then(c => c.put(e.request, clone));
        }
        return res;
      })
      .catch(() =>
        caches.match(e.request).then(cached => cached || caches.match('/index.html'))
      )
  );
});
