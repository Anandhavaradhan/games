// Fetches one pack of the game's files, unzips it and puts its numbers back in order (unpack.js), away from the page's own work.
importScripts('unpack.js');
const SHELF = 'apex-horizon-packs';
self.onmessage = async (m) => {
	const { url, total, id } = m.data; let told = 0, got = 0, shelf = null;
	const tell = () => { const t = performance.now(); if (t - told > 80) { told = t; postMessage({ id, got }); } };
	try {
		let r = null;
		try { shelf = await caches.open(SHELF); r = await shelf.match(url); } catch (e) { /* no shelf in a private window */ }
		const kept = !!r;
		if (!r) { r = await fetch(url); if (!r.ok) throw new Error('HTTP ' + r.status); }
		let body = r.body, store = null;
		if (!kept && shelf) { const [x, y] = body.tee(); body = x; store = shelf.put(url, new Response(y, { headers: { 'content-type': 'application/octet-stream' } })).catch(() => {}); }
		const rd = body.pipeThrough(new TransformStream({ transform(c, out) { got += c.byteLength; tell(); out.enqueue(c); } })).pipeThrough(new DecompressionStream('gzip')).getReader();
		let raw = new Uint8Array(total), n = 0;
		for (;;) { const { done, value } = await rd.read(); if (done) break; raw.set(value, n); n += value.length; }
		if (n !== total) throw new Error('short pack');
		const d = apexUnpack(raw); const out = d.slice(); raw = null; // slice: only the pack itself travels, not its list
		if (store) await store;
		postMessage({ id, got, data: out.buffer }, [out.buffer]);
	} catch (e) { // a copy that is not whole must not stay
		try { if (shelf) await shelf.delete(url); } catch (x) { /* nothing kept */ }
		postMessage({ id, error: String(e && e.message || e) });
	}
};
