// The page around the game: fetches its files, shows how far that is, starts it, and brings each circuit when a race needs it.
(async function () {
	'use strict';
	const $ = i => document.getElementById(i), veil = $('veil'), q = new URLSearchParams(location.search), touch = matchMedia('(pointer: coarse)').matches;
	let pic = 0;
	const say = t => { $('say').textContent = t; };
	const head = t => { if (t) $('title').textContent = t; else $('title').innerHTML = 'Apex Horizon <b>170</b>'; };
	const bar = f => { $('bar').hidden = f === null; $('bar').className = f < 0 ? 'busy' : ''; if (f >= 0) $('fill').style.transform = 'scaleX(' + f + ')'; };
	const show = id => { if (id) { const p = $('p' + (pic ^= 1)); p.style.backgroundImage = 'url(pics/' + id + '.jpg)'; p.className = 'pic on'; $('p' + (pic ^ 1)).className = 'pic'; } veil.className = ''; };
	const ask = (a, b) => new Promise(done => { // one or two buttons under the bar
		for (const [i, t] of [['a', a], ['b', b]]) { $(i).hidden = !t; $(i).textContent = t || ''; $(i).onclick = () => { $('a').hidden = $('b').hidden = true; done(i === 'a'); }; }
		$('a').focus();
	});
	const stop = t => { head(); say(t); bar(null); show(); };

	const test = document.createElement('canvas').getContext('webgl2');
	if (!test) return stop('This browser can’t draw the game: it needs WebGL 2. A current Chrome, Edge, Firefox or Safari has it.');
	if (!window.DecompressionStream || !window.Worker) return stop('This browser is too old for the game. Update it, or try a current Chrome, Edge, Firefox or Safari.');
	test.getExtension('WEBGL_lose_context')?.loseContext();

	// sound stops while the page is out of sight
	const ears = [];
	for (const k of ['AudioContext', 'webkitAudioContext']) if (window[k]) window[k] = class extends window[k] { constructor(...a) { super(...a); ears.push(this); } };
	document.addEventListener('visibilitychange', () => { for (const e of ears) document.hidden ? e.suspend() : e.resume(); });
	$('canvas').addEventListener('webglcontextlost', () => { stop('The browser took the graphics card back. Reload the page to go on.'); ask('Reload').then(() => location.reload()); });
	addEventListener('contextmenu', e => e.preventDefault());

	const list = await fetch('packs.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => null);
	if (!list) { stop('No connection. The game needs the internet the first time.'); await ask('Try again'); return location.reload(); }

	/** the packs of one set -> [bytes]; tell(part done, 0 to 1) */
	function fetch_set(set, tell) {
		const all = set.reduce((s, p) => s + p[1], 0), got = set.map(() => 0);
		return Promise.all(set.map(([file, size, total], k) => new Promise((ok, no) => {
			const w = new Worker('worker.js'); w.onerror = e => no(new Error(e.message || 'worker'));
			w.onmessage = m => { const d = m.data; if (d.error) { w.terminate(); return no(new Error(d.error)); } got[k] = d.got; tell(got.reduce((s, g) => s + g, 0) / all); if (d.data) { w.terminate(); ok(d.data); } };
			w.postMessage({ url: new URL(file, location.href).href, total, id: k });
		})));
	}
	async function insist(set, tell, back) { // until it works, or the player goes back
		for (;;) {
			try { return await fetch_set(set, tell); } catch (e) {
				console.warn('packs', e); say('The connection dropped. What has arrived is kept.'); bar(null);
				if (!await ask('Try again', back)) return null;
				bar(0); say('Fetching the rest');
			}
		}
	}

	// ---- the game itself
	show('menu'); say('Fetching the game'); bar(0);
	const parts = [0, 0], weigh = [list.engine[1], list.base.reduce((s, p) => s + p[1], 0)], whole = weigh[0] + weigh[1];
	const both = () => bar((parts[0] * weigh[0] + parts[1] * weigh[1]) / whole);
	const real = window.fetch; // the engine asks for its program under a plain name: hand it the zipped one
	window.fetch = (u, o) => {
		if (!String(u && u.url || u).endsWith('index.wasm')) return real(u, o);
		return (async () => {
			const url = new URL(list.engine[0], location.href).href, shelf = await caches.open('apex-horizon-packs').catch(() => null); let r = shelf && await shelf.match(url), n = 0;
			if (!r) { r = await real(url); if (!r.ok) throw new Error('engine ' + r.status); if (shelf) shelf.put(url, r.clone()).catch(() => {}); }
			const b = r.body.pipeThrough(new TransformStream({ transform(c, out) { n += c.byteLength; parts[0] = Math.min(1, n / list.engine[1]); both(); out.enqueue(c); } })).pipeThrough(new DecompressionStream('gzip'));
			return new Response(b, { headers: { 'content-type': 'application/wasm' } });
		})();
	};
	const args = q.get('args') ? ['--'].concat(q.get('args').split(' ')) : [];
	const engine = new Engine({ args: [], canvasResizePolicy: 2, executable: 'index', fileSizes: { 'index.wasm': list.engine[2] }, focusCanvas: true, gdextensionLibs: [], canvas: $('canvas'), unloadAfterInit: false });
	let base;
	try { [base] = await Promise.all([insist(list.base, f => { parts[1] = f; both(); }), engine.init('index')]); }
	catch (e) { console.error(e); stop('The game didn’t arrive in one piece.'); await ask('Try again'); return location.reload(); }

	const wide = () => { // the whole screen, sideways, on a tablet or phone
		if (!touch) return; const d = document.documentElement;
		if (!document.fullscreenElement && d.requestFullscreen) d.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation.lock('landscape')).catch(() => {});
	};
	if (!args.length) { bar(null); say(touch ? 'Ten cars, five circuits, any weather. Best held sideways.' : 'Ten cars, five circuits, any weather. Arrow keys or W A S D to drive, or a gamepad.'); await ask('Play'); wide(); }
	say('Starting'); bar(-1);
	$('turn').className = 'live';
	document.addEventListener('pointerup', () => { if (!document.fullscreenElement) wide(); });
	await new Promise(r => setTimeout(r, 60));

	let door = null;
	window.apexPage = {
		lean: 0,
		/** a circuit's files: done(names, joined by commas) or done('') when the player goes back */
		track(id, name, done) {
			head(name); show(id); say('Fetching the circuit'); bar(0);
			insist(list[id], bar, 'Back to the menu').then(async got => {
				if (!got) { veil.className = 'off'; return done(''); }
				const names = got.map((b, i) => '/packs/' + id + '-' + i + '.pck');
				got.forEach((b, i) => engine.copyToFS(names[i], b));
				say('Building the circuit'); bar(-1); done(names.join(','));
			}).catch(e => { console.error(e); done(''); });
		},
		building(name) { head(name); show(); say('Building the circuit'); bar(-1); },
		/** fetches Firebase's own script while the player reads the menu: Google's window only opens right after a press */
		login_soon(project) {
			const lib = u => new Promise((ok, no) => { const s = document.createElement('script'); s.src = u; s.onload = ok; s.onerror = () => no({ code: 'network' }); document.head.append(s); });
			const at = 'https://www.gstatic.com/firebasejs/12.19.0/firebase-';
			if (!door) door = (async () => {
				if (!window.firebase) { await lib(at + 'app-compat.js'); await lib(at + 'auth-compat.js'); }
				if (!firebase.apps.length) await lib('https://' + project + '.firebaseapp.com/__/firebase/init.js');
				const auth = firebase.auth(); await auth.setPersistence(firebase.auth.Auth.Persistence.NONE); return auth; // the game keeps the login itself
			})();
			door.catch(() => { door = null; }); return door;
		},
		/** Google's login in its own window: done(what the game needs to stay logged in, as JSON) */
		login(project, done) {
			(async () => {
				const auth = await apexPage.login_soon(project), by = new firebase.auth.GoogleAuthProvider(); by.setCustomParameters({ prompt: 'select_account' });
				const u = (await auth.signInWithPopup(by)).user, t = await u.getIdTokenResult();
				return { localId: u.uid, email: u.email || '', displayName: u.displayName || '', refreshToken: u.refreshToken, idToken: t.token, expiresIn: String(Math.max(60, Math.round((new Date(t.expirationTime) - Date.now()) / 1000))), key: firebase.app().options.apiKey };
			})().catch(e => ({ error: String(e && (e.code || e.message) || e) })).then(r => done(JSON.stringify(r)));
		},
		shown() { veil.className = 'off'; $('canvas').focus(); },
	};
	const other = /iPad|iPhone|Macintosh/.test(navigator.userAgent) ? 1 : -1; // Apple counts the pull the other way round
	addEventListener('devicemotion', e => {
		const g = e.accelerationIncludingGravity, a = (screen.orientation ? screen.orientation.angle : 0) * Math.PI / 180;
		if (g && g.x !== null) apexPage.lean = other * (g.x * Math.cos(a) - g.y * Math.sin(a));
	});
	engine.copyToFS('/packs/base-0.pck', base[0]);
	for (let i = 1; i < base.length; i++) engine.copyToFS('/packs/base-' + i + '.pck', base[i]);
	base = null;
	try { await engine.start({ args: ['--main-pack', '/packs/base-0.pck'].concat(args) }); }
	catch (e) { console.error(e); stop('The game couldn’t start: ' + (e.message || e)); return; }

	// packs of older versions leave the shelf
	try {
		const keep = new Set([list.engine, ...Object.values(list).flat().filter(p => Array.isArray(p))].map(p => new URL(p[0], location.href).href)), shelf = await caches.open('apex-horizon-packs');
		for (const r of await shelf.keys()) if (!keep.has(r.url)) await shelf.delete(r);
	} catch (e) { /* no shelf */ }
	if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
