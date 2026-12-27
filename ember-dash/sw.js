// Lets the website open and play with no internet. tools/site.mjs fills in the lists.
const GAME = 'game-9781f46105', HAND = 'hand-e042f332c2';
const NOW = ["./","icon-192.png","icon-512.png","icon-mask.png","manifest.webmanifest","src/firebase-4UDYEWF6.js","src/game-3C3A7KVF.js","src/hand-worker.js","style-8c4cf2049f.css","vendor/fonts/grandstander.woff2"];
const LATER = ["vendor/mediapipe/hand_landmarker.task","vendor/mediapipe/vision_bundle.js","vendor/mediapipe/vision_wasm_internal.js","vendor/mediapipe/vision_wasm_internal.wasm"];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(GAME).then((c) => c.addAll(NOW.map((f) => new Request(f, { cache: 'reload' })))));
});
// The page says when it's a good moment to change over, so a run is never cut short.
self.addEventListener('message', (e) => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const name of await caches.keys()) if (/^(game|hand)-/.test(name) && name !== GAME && name !== HAND) await caches.delete(name);
    await self.clients.claim();
  })());
});

const base = new URL('./', self.location).href;
self.addEventListener('fetch', (e) => {
  const { request } = e, url = request.url.split(/[?#]/)[0];
  if (request.method !== 'GET' || !url.startsWith(base)) return; // signing in and saving go straight out
  const path = url.slice(base.length);
  e.respondWith((async () => {
    if (path === '' || path === 'index.html') return (await (await caches.open(GAME)).match('./')) ?? fetch(request);
    const kept = await caches.match(url);
    if (kept || !LATER.includes(path)) return kept ?? fetch(request);
    const fresh = await fetch(request);
    if (fresh.status === 200) { const copy = fresh.clone(); e.waitUntil(caches.open(HAND).then((c) => c.put(url, copy)).catch(() => {})); } // no room is fine
    return fresh;
  })());
});
