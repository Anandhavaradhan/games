// Fewer orders to the graphics card. The engine sets up every one of its two thousand drawings a picture from scratch, some
// twenty orders each, and in a browser every order has its price. Here the page remembers what is already set and passes on
// only what changes. Loaded after glfix.js, before the engine; ?gl=plain in the address leaves it out.
(function () {
	'use strict';
	const P = window.WebGL2RenderingContext && WebGL2RenderingContext.prototype, q = new URLSearchParams(location.search);
	if (!P || q.get('gl') === 'plain') return;
	const O = {}, take = n => (O[n] = P[n]);
	const ARRAY = 0x8892, CORNERS = 0x8893, POINT = 16, SCISSOR = 0x0C11;
	let gl = null;            // the engine's own; any other one is passed through
	const none = {};          // the drawing's inputs when no set of them is chosen
	let set, want, have, unit, unitHave, pics, prog, cut = false;
	// the inputs of a set: is it on, should it be, one per copy or per point, and where its numbers are
	const slots = v => v.apex || (v.apex = { late: false, corners: null, a: Array.from({ length: POINT }, () => ({ on: false, want: false, div: 0, buf: null, size: 0, type: 0, norm: false, stride: 0, at: -1, whole: false })) });
	const start = g => { gl = g; none.apex = null; set = null; want = have = null; unit = unitHave = 0; pics = []; prog = null; cut = false; };
	const mine = g => { if (g === gl) return true; if (g.canvas && g.canvas.id === 'canvas') { start(g); return true; } return false; };
	const here = () => slots(set || none);
	const buffer = g => { if (have !== want) { O.bindBuffer.call(g, ARRAY, want); have = want; } };
	const place = g => { if (unit !== unitHave) { O.activeTexture.call(g, 0x84C0 + unit); unitHave = unit; } };

	take('bindVertexArray'); P.bindVertexArray = function (v) { if (!mine(this)) return O.bindVertexArray.call(this, v); if (v !== set) { set = v; O.bindVertexArray.call(this, v); } };
	take('deleteVertexArray'); P.deleteVertexArray = function (v) { if (mine(this) && v && v === set) set = null; O.deleteVertexArray.call(this, v); };
	take('enableVertexAttribArray'); P.enableVertexAttribArray = function (i) { if (!mine(this)) return O.enableVertexAttribArray.call(this, i); const s = here().a[i]; s.want = true; if (!s.on) { s.on = true; O.enableVertexAttribArray.call(this, i); } };
	take('disableVertexAttribArray'); P.disableVertexAttribArray = function (i) { if (!mine(this)) return O.disableVertexAttribArray.call(this, i); const h = here(), s = h.a[i]; s.want = false; if (s.on) h.late = true; };
	take('vertexAttribDivisor'); P.vertexAttribDivisor = function (i, d) { if (!mine(this)) return O.vertexAttribDivisor.call(this, i, d); const s = here().a[i]; if (s.div !== d) { s.div = d; O.vertexAttribDivisor.call(this, i, d); } };
	take('vertexAttribPointer'); P.vertexAttribPointer = function (i, size, type, norm, stride, at) {
		if (!mine(this)) return O.vertexAttribPointer.call(this, i, size, type, norm, stride, at); const s = here().a[i]; norm = !!norm;
		if (s.at === at && s.buf === want && s.stride === stride && s.size === size && s.type === type && s.norm === norm && !s.whole) return;
		buffer(this); s.buf = want; s.size = size; s.type = type; s.norm = norm; s.stride = stride; s.at = at; s.whole = false; O.vertexAttribPointer.call(this, i, size, type, norm, stride, at);
	};
	take('vertexAttribIPointer'); P.vertexAttribIPointer = function (i, size, type, stride, at) {
		if (!mine(this)) return O.vertexAttribIPointer.call(this, i, size, type, stride, at); const s = here().a[i];
		if (s.at === at && s.buf === want && s.stride === stride && s.size === size && s.type === type && s.whole) return;
		buffer(this); s.buf = want; s.size = size; s.type = type; s.norm = false; s.stride = stride; s.at = at; s.whole = true; O.vertexAttribIPointer.call(this, i, size, type, stride, at);
	};
	// an input is switched off only when a drawing without it comes
	const settle = g => { const h = here(); if (!h.late) return; h.late = false; for (let i = 0; i < POINT; i++) { const s = h.a[i]; if (s.on && !s.want) { s.on = false; O.disableVertexAttribArray.call(g, i); } } };
	for (const n of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced', 'drawRangeElements']) {
		const f = take(n); P[n] = function (a, b, c, d, e, h) { if (mine(this)) settle(this); return f.call(this, a, b, c, d, e, h); };
	}

	take('bindBuffer'); P.bindBuffer = function (t, b) {
		if (t === ARRAY && mine(this)) { want = b; return; }
		if (t === CORNERS && mine(this)) { const h = here(); if (h.corners === b) return; h.corners = b; } // belongs to the set of inputs
		O.bindBuffer.call(this, t, b);
	};
	take('deleteBuffer'); P.deleteBuffer = function (b) { if (mine(this) && b) { if (want === b) want = null; if (have === b) have = null; const h = here(); if (h.corners === b) h.corners = null; } O.deleteBuffer.call(this, b); };
	for (const n of ['bufferData', 'bufferSubData', 'getBufferSubData', 'copyBufferSubData', 'getBufferParameter']) { const f = take(n); P[n] = function (...a) { if (mine(this)) buffer(this); return f.apply(this, a); }; }

	take('activeTexture'); P.activeTexture = function (u) { if (mine(this)) unit = u - 0x84C0; else O.activeTexture.call(this, u); };
	take('bindTexture'); P.bindTexture = function (t, x) {
		if (!mine(this)) return O.bindTexture.call(this, t, x); const p = pics[unit] || (pics[unit] = {});
		if (p[t] === x) return; place(this); p[t] = x; O.bindTexture.call(this, t, x);
	};
	take('deleteTexture'); P.deleteTexture = function (x) { if (mine(this) && x) for (const p of pics) if (p) for (const t in p) if (p[t] === x) p[t] = null; O.deleteTexture.call(this, x); };
	for (const n of Object.getOwnPropertyNames(P)) if (/^(texParameter|texImage|texSubImage|texStorage|compressedTex|copyTex|generateMipmap|getTexParameter)/.test(n)) { const f = take(n); P[n] = function (...a) { if (mine(this)) place(this); return f.apply(this, a); }; }
	const get = take('getParameter'); P.getParameter = function (k) { if (mine(this)) { if (k === SCISSOR) return cut; buffer(this); place(this); } return get.call(this, k); };
	// asked at the end of every picture, and answered by the graphics side only after all it still has to do: the page knows it itself
	take('enable'); P.enable = function (k) { if (k === SCISSOR && mine(this)) cut = true; O.enable.call(this, k); };
	take('disable'); P.disable = function (k) { if (k === SCISSOR && mine(this)) cut = false; O.disable.call(this, k); };

	take('useProgram'); P.useProgram = function (p) { if (!mine(this)) return O.useProgram.call(this, p); if (p !== prog) { prog = p; O.useProgram.call(this, p); } };
	take('linkProgram'); P.linkProgram = function (p) { if (prog === p) prog = null; O.linkProgram.call(this, p); };
	for (const n of ['uniform1ui', 'uniform1i', 'uniform1f']) { const f = take(n); P[n] = function (l, v) { if (l) { if (l.apex === v) return; l.apex = v; } f.call(this, l, v); }; }
	for (const [n, w] of [['uniform2fv', 2], ['uniform3fv', 3], ['uniform4fv', 4]]) {
		const f = take(n); P[n] = function (l, d, at = 0, len = 0) {
			if (l && (len || d.length) === w) {
				const k = l.apexv; if (k) { let same = true; for (let i = 0; i < w; i++) if (k[i] !== d[at + i]) { same = false; k[i] = d[at + i]; } if (same) return; }
				else { const m = l.apexv = new Float64Array(w); for (let i = 0; i < w; i++) m[i] = d[at + i]; }
			} else if (l) l.apexv = null;
			f.call(this, l, d, at, len);
		};
	}
})();
