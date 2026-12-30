// Undoes tools/web/squeeze.py: puts the numbers in a pack back the way the game's files have them.
// A pack on the site is gzip of: length of the list (4 bytes), the list (JSON: {size, steps}), the pack, the sky's extra bytes.
(function (root) {
	'use strict';
	function records(d, off, n, widths, tmp) {
		let st = 0; for (const c of widths) st += c === 'f' ? 4 : +c;
		const view = widths.includes('f') ? new DataView(d.buffer, d.byteOffset) : null;
		const len = n * st, src = tmp(len); src.set(d.subarray(off, off + len));
		let p = 0, o = off;
		for (const c of widths) {
			if (c === '1') { let v = 0; for (let i = 0, q = o; i < n; i++, q += st) { const z = src[p + i]; v += (z >>> 1) ^ -(z & 1); d[q] = v; } p += n; o += 1; }
			else if (c === '2') { let v = 0; const a = p, b = p + n; for (let i = 0, q = o; i < n; i++, q += st) { const z = (src[a + i] << 8) | src[b + i]; v += (z >>> 1) ^ -(z & 1); d[q] = v; d[q + 1] = v >> 8; } p += 2 * n; o += 2; }
			else if (c === 'f') { let v = 0; const a = p, b = a + n, e = b + n, f = e + n; for (let i = 0, q = o; i < n; i++, q += st) { const z = (src[a + i] << 24) | (src[b + i] << 16) | (src[e + i] << 8) | src[f + i]; v = (v + ((z >>> 1) ^ -(z & 1))) | 0; view.setFloat32(q, v / 16384, true); } p += 4 * n; o += 4; }
			else { let v = 0; const a = p, b = a + n, e = b + n, f = e + n; for (let i = 0, q = o; i < n; i++, q += st) { const z = (src[a + i] << 24) | (src[b + i] << 16) | (src[e + i] << 8) | src[f + i]; v = (v + ((z >>> 1) ^ -(z & 1))) | 0; d[q] = v; d[q + 1] = v >> 8; d[q + 2] = v >> 16; d[q + 3] = v >> 24; } p += 4 * n; o += 4; }
		}
	}
	function corners(d, off, n, w, x, m, tmp) { // each corner: 0 = the next new point, else how many new points ago
		const src = tmp(n * w); src.set(d.subarray(off, off + n * w));
		const at = new Uint32Array(m); let v = 0, k = 0;
		for (let i = 0; i < m; i++) { const z = (x[i] << 24) | (x[m + i] << 16) | (x[2 * m + i] << 8) | x[3 * m + i]; at[i] = v = v + ((z >>> 1) ^ -(z & 1)); }
		for (let i = 0, q = off; i < n; i++, q += w) {
			let c = 0; for (let j = 0; j < w; j++) c = (c << 8) | src[j * n + i];
			const p = c === 0 ? at[k++] : at[k - c];
			d[q] = p; d[q + 1] = p >> 8; if (w === 4) { d[q + 2] = p >> 16; d[q + 3] = p >> 24; }
		}
	}
	function flora(d, off, n, tmp) {
		const src = tmp(n * 32); src.set(d.subarray(off, off + n * 32));
		const out = new DataView(d.buffer, d.byteOffset + off, n * 64), q = new Int32Array(16); let x = 0, y = 0, z = 0;
		for (let i = 0; i < n; i++) {
			for (let c = 0; c < 16; c++) { const k = c * n + i, v = (src[k] << 8) | src[16 * n + k]; q[c] = (v >>> 1) ^ -(v & 1); }
			x = q[3] = (q[3] + x) << 16 >> 16; y = q[7] = (q[7] + y) << 16 >> 16; z = q[11] = (q[11] + z) << 16 >> 16;
			q[8] -= q[2]; q[10] += q[0]; q[5] += Math.floor(Math.sqrt(q[0] * q[0] + q[2] * q[2])); q[15] += Math.floor(q[5] / 4);
			for (let c = 0; c < 16; c++) out.setFloat32((i * 16 + c) * 4, q[c] / (c < 11 && (c & 3) !== 3 ? 256 : 64), true);
		}
	}
	function plane(get, w, h) { // each dot was stored as the difference to a guess from its left and upper neighbours
		const p = new Int32Array(w * h);
		for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
			const l = x ? p[i - 1] : 0, u = y ? p[i - w] : 0, c = x && y ? p[i - w - 1] : 0, lo = l < u ? l : u, hi = l < u ? u : l, z = get(i);
			p[i] = ((z >>> 1) ^ -(z & 1)) + (c >= hi ? lo : (c <= lo ? hi : l + u - c));
		}
		return p;
	}
	function sky(d, off, w, h, x, tmp) {
		const n = w * h, s = tmp(n * 4); s.set(d.subarray(off, off + 4 * n));
		const e = plane(i => x[i], w, h), g = plane(i => ((s[i] & 3) << 8) | s[n + i], w, h), r = plane(i => (((s[i] >> 2) & 3) << 8) | s[2 * n + i], w, h), b = plane(i => (((s[i] >> 4) & 3) << 8) | s[3 * n + i], w, h);
		const out = new DataView(d.buffer, d.byteOffset + off, n * 4);
		for (let i = 0; i < n; i++) out.setUint32(i * 4, ((r[i] + g[i]) | (g[i] << 9) | ((b[i] + g[i]) << 18) | (e[i] << 27)) >>> 0, true);
	}
	/** raw: the gunzipped bytes (Uint8Array) -> the pack (Uint8Array over the same memory) */
	root.apexUnpack = function (raw) {
		const n = new DataView(raw.buffer, raw.byteOffset, 4).getUint32(0, true), info = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + n)));
		const d = raw.subarray(4 + n, 4 + n + info.size); let more = 4 + n + info.size, buf = new Uint8Array(1 << 20);
		const tmp = len => { if (buf.length < len) buf = new Uint8Array(len * 1.5 | 0); return buf.length === len ? buf : buf.subarray(0, len); };
		for (const [o, c, w, h] of info.steps) {
			if (w === 'flora') flora(d, o, c, tmp);
			else if (w === 'sky') { sky(d, o, c, h, raw.subarray(more, more + c * h), tmp); more += c * h; }
			else if (w === 'same') d.copyWithin(o, h, h + c);
			else if (w[0] === 'i') { corners(d, o, c, +w[1], raw.subarray(more, more + 4 * h), h, tmp); more += 4 * h; }
			else records(d, o, c, w, tmp);
		}
		return d;
	};
})(typeof self !== 'undefined' ? self : globalThis);
