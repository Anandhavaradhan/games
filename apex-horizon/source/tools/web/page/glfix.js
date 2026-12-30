// The browser's renderer adds sunlight and shade after each has been turned into screen colours, and keeps the sky's light
// no brighter than white. That washes the picture out. This rewrites the engine's own shader text just before the browser
// compiles it: light is summed first and turned into screen colours once, and the sky's light keeps its full range.
// Shaders the game wrote in linear light carry a variable named apex_lin; the engine's conversion is left out for them.
(function () {
	'use strict';
	const K = '8.0'; // how much brighter than white the stored sky light can be
	const cut = (s, from, to) => { const i = s.indexOf(from); if (i < 0) { miss.add(from.slice(0, 60)); return s; } return s.slice(0, i) + to + s.slice(i + from.length); };
	const miss = new Set();
	const OUT = `
#ifndef MODE_RENDER_DEPTH
vec3 ax_out(vec3 c) {
	c = max(apply_tonemapping(max(c, vec3(0.0)) * exposure, white), vec3(0.0));
	c = linear_to_srgb(c);
	c = mix(vec3(0.5), c * brightness, contrast);
	return clamp(mix(vec3(dot(c, vec3(0.33333))), c, saturation), 0.0, 1.0);
}
#endif
`;
	function always_tonemap(s) {
		s = s.replace('layout(std140) uniform TonemapData', '#ifndef APPLY_TONEMAPPING\n#define APPLY_TONEMAPPING\n#endif\nlayout(std140) uniform TonemapData');
		return s.replace(/void main\(\) \{/, OUT + 'void main() {');
	}
	function scene(s) {
		s = always_tonemap(s);
		if (s.includes('apex_lin')) {
			s = cut(s, 'albedo = srgb_to_linear(albedo);', '');
			s = cut(s, 'emission = srgb_to_linear(emission);', '');
		} else {
			// an emission brighter than white keeps its colour and its strength
			s = cut(s, 'emission = srgb_to_linear(emission);', '{ float ax_m = max(1.0, max(emission.r, max(emission.g, emission.b))); emission = srgb_to_linear(emission / ax_m) * ax_m; }');
		}
		s = cut(s, 'specular_light = srgb_to_linear(specular_light);', 'specular_light = srgb_to_linear(specular_light) * ' + K + ';');
		s = cut(s, 'cubemap_ambient = srgb_to_linear(cubemap_ambient);', 'cubemap_ambient = srgb_to_linear(cubemap_ambient) * ' + K + ';');
		// shade first, sun second, one conversion
		s = s.replace(/frag_color\.rgb \*= exposure;\s*#ifdef APPLY_TONEMAPPING\s*frag_color\.rgb = apply_tonemapping\(frag_color\.rgb, white\);\s*#endif\s*frag_color\.rgb = linear_to_srgb\(frag_color\.rgb\);/,
			'\n#ifndef USE_ADDITIVE_LIGHTING\n	frag_color.rgb = ax_out(frag_color.rgb);\n#endif\n');
		s = s.replace(/additive_light_color \*= exposure;\s*#ifdef APPLY_TONEMAPPING\s*additive_light_color = apply_tonemapping\(additive_light_color, white\);\s*#endif\s*additive_light_color = linear_to_srgb\(additive_light_color\);\s*frag_color\.rgb \+= additive_light_color;/,
			'\n#ifdef BASE_PASS\n	frag_color.rgb = ax_out(frag_color.rgb + additive_light_color);\n#else\n	frag_color.rgb += linear_to_srgb(additive_light_color * exposure);\n#endif\n');
		// look the shadow up in the one map that covers this distance, not in all of them
		const one = (n) => `float shadow${n} = sample_shadow(directional_shadow_atlas, directional_shadows[directional_shadow_index].shadow_atlas_pixel_size, shadow_coord${n > 1 ? n : ''});`;
		if (s.includes(one(1))) {
			const four = 'depth_z < light_split_offsets.x ? shadow_coord : (depth_z < light_split_offsets.y ? shadow_coord2 : (depth_z < light_split_offsets.z ? shadow_coord3 : shadow_coord4))';
			const two = 'depth_z < light_split_offsets.x ? shadow_coord : shadow_coord2';
			const parts = s.split('#ifdef LIGHT_USE_PSSM4\n		float depth_z');
			const swap = (t, pick, last) => { t = t.replace(one(1), `vec4 ax_sc = ${pick};\n		float shadow1 = sample_shadow(directional_shadow_atlas, directional_shadows[directional_shadow_index].shadow_atlas_pixel_size, ax_sc);`); for (let k = 2; k <= last; k++) t = t.replace(one(k), `float shadow${k} = shadow1;`); return t; };
			if (parts.length === 2) s = swap(parts[0], two, 2) + '#ifdef LIGHT_USE_PSSM4\n		float depth_z' + swap(parts[1], four, 4);
			else miss.add('pssm4');
		} else miss.add('pssm');
		return s;
	}
	// where a scattered object has numbers of its own but no colour of its own, the engine reads rubbish for the colour
	function tint(s) {
		if (s.includes('apex_ic') || /cos\(\w*instance_custom\.x/.test(s)) return s;
		return cut(s, 'color_interp *= instance_color;', '');
	}
	function sky(s) {
		s = always_tonemap(s);
		if (s.includes('apex_lin')) s = cut(s, 'color = srgb_to_linear(color);', '');
		s = s.replace(/color \*= exposure;\s*#ifdef APPLY_TONEMAPPING\s*color = apply_tonemapping\(color, white\);\s*#endif\s*color = linear_to_srgb\(color\);/,
			'\n#ifdef USE_CUBEMAP_PASS\n	color = linear_to_srgb(min(color / ' + K + ', vec3(1.0)));\n#else\n	color = ax_out(color);\n#endif\n');
		return s;
	}
	function post(s) {
		// the colours are finished already: only bring the picture to the screen's size, a little crisper
		s = s.replace(/color\.rgb = srgb_to_linear\(color\.rgb\);\s*color\.rgb = apply_tonemapping\(color\.rgb, white\);\s*color\.rgb = linear_to_srgb\(color\.rgb\);/, '');
		s = s.replace(/#ifdef USE_BCS\s*color\.rgb = apply_bcs\(color\.rgb\);\s*#endif/, '');
		return s;
	}
	function fix(s) {
		if (s.includes('additive_light_color') && s.includes('frag_color')) return scene(s);
		if (s.includes('color_interp *= instance_color;')) return tint(s);
		if (s.includes('sky_energy_multiplier') && s.includes('cube_normal')) return sky(s);
		if (s.includes('uniform sampler2D source_color;') && s.includes('luminance_multiplier') && s.includes('apply_tonemapping(color.rgb, white)')) return post(s);
		return s;
	}
	const P = window.WebGL2RenderingContext && WebGL2RenderingContext.prototype;
	if (!P) return;
	const real = P.shaderSource;
	P.shaderSource = function (sh, src) { let t = src; try { t = fix(src); } catch (e) { console.error('glfix', e); } return real.call(this, sh, t); };
	// the engine asks for its copy of the depth picture with a kind of number the browser refuses
	const tex = P.texImage2D;
	P.texImage2D = function (...a) { if (a[6] === this.DEPTH_STENCIL && a[7] === this.UNSIGNED_INT) a[7] = this.UNSIGNED_INT_24_8; return tex.apply(this, a); };
	// every device is treated like the smallest: 16 pictures at a time (the engine takes the last places for itself)
	const param = P.getParameter;
	P.getParameter = function (k) { return k === this.MAX_TEXTURE_IMAGE_UNITS ? 16 : param.call(this, k); };
	// two formats that need twice the memory for the same picture stay out of sight, so the engine takes the small ones (S3TC or ETC2)
	const big = /texture_compression_bptc|compressed_texture_astc/, q = new URLSearchParams(location.search), hide = n => big.test(n) || (q.get('gl') === 'etc2' && /s3tc|rgtc/.test(n));
	const names = P.getSupportedExtensions, ext = P.getExtension;
	P.getSupportedExtensions = function () { return (names.call(this) || []).filter(n => !hide(n)); };
	P.getExtension = function (n) { return hide(n) ? null : ext.call(this, n); };
	// asking after a frame's target stops the page until the graphics card has caught up; the answer never changes for the same target
	const check = P.checkFramebufferStatus, bind = P.bindFramebuffer, parts = new WeakMap(), good = new WeakSet(); let cur = null;
	P.bindFramebuffer = function (t, f) { if (t !== this.READ_FRAMEBUFFER) cur = f; return bind.call(this, t, f); };
	for (const [n, k] of [['framebufferTexture2D', 3], ['framebufferTextureLayer', 2], ['framebufferRenderbuffer', 3]]) {
		const f = P[n]; P[n] = function (...a) { if (cur && a[0] !== this.READ_FRAMEBUFFER) { if (!parts.has(cur)) parts.set(cur, new Map()); a[k] ? parts.get(cur).set(a[1], a[k]) : parts.get(cur).delete(a[1]); } return f.apply(this, a); };
	}
	P.checkFramebufferStatus = function (t) {
		const m = t !== this.READ_FRAMEBUFFER && cur && parts.get(cur); if (m && m.size && [...m.values()].every(o => good.has(o))) return this.FRAMEBUFFER_COMPLETE;
		const r = check.call(this, t); if (m && r === this.FRAMEBUFFER_COMPLETE) for (const o of m.values()) good.add(o); return r;
	};
	window.apexGlMissing = () => [...miss];
})();
