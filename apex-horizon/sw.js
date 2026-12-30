// Lets the game open without the internet once it has been played: newest files first, the kept ones when there is no answer.
const SHELF = 'apex-horizon-page';
const FIRST = ['./', 'packs.json', 'glfix.js', 'glless.js', 'index.js', 'page.js', 'worker.js', 'unpack.js', 'index.audio.worklet.js', 'index.audio.position.worklet.js', 'manifest.webmanifest', 'icon-64.png', 'icon-512.png',
	'fonts/Orbitron.ttf', 'fonts/Rajdhani-SemiBold.ttf', 'fonts/Rajdhani-Bold.ttf', 'pics/menu.jpg', 'pics/t01.jpg', 'pics/t02.jpg', 'pics/t03.jpg', 'pics/t04.jpg', 'pics/t05.jpg'];
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(SHELF).then(s => Promise.all(FIRST.map(f => s.add(f).catch(() => {}))))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
	const u = new URL(e.request.url);
	if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.endsWith('.apx')) return; // the packs have a shelf of their own (worker.js)
	const same = /\.[0-9a-f]{8}\./.test(u.pathname); // a name with its fingerprint never changes
	e.respondWith((async () => {
		const shelf = await caches.open(SHELF), old = await shelf.match(e.request, { ignoreSearch: true });
		if (same && old) return old;
		try { const r = await fetch(e.request); if (r.ok) shelf.put(u.origin + u.pathname, r.clone()); return r; } catch (x) { if (old) return old; throw x; }
	})());
});
