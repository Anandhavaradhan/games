shader_type spatial;
render_mode blend_mix, cull_back;
// Box buildings with world-scaled facade atlas (3 styles), night windows.
uniform sampler2D facade : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D facade_e : source_color, filter_linear_mipmap, repeat_enable;
uniform sampler2D facade_r : hint_default_white, filter_linear_mipmap, repeat_enable;
uniform float night = 0.0;
uniform float wetness = 0.0;
varying vec3 lp;
varying vec3 sc;
varying flat float style;
varying vec3 ln;
varying flat vec3 org;  // flat: a hash of an interpolated value flickers per pixel
varying flat float shed;
float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void vertex() {
	sc = vec3(length(MODEL_MATRIX[0].xyz), length(MODEL_MATRIX[1].xyz), length(MODEL_MATRIX[2].xyz));
	lp = VERTEX * sc;
	ln = NORMAL;
	style = INSTANCE_CUSTOM.r;
	shed = INSTANCE_CUSTOM.g;
	org = (MODEL_MATRIX * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
}
void fragment() {
	vec2 uv;
	if (abs(ln.x) > 0.5) uv = vec2(lp.z, lp.y);
	else if (abs(ln.z) > 0.5) uv = vec2(lp.x, lp.y);
	else uv = vec2(0.0);
	float cell = 3.6;  // floor height
	vec2 fuv = uv / vec2(cell * 8.0 * 0.9, cell * 16.0);
	float s = floor(style * 2.99);
	vec2 auv = vec2(fract(fuv.x), fract(fuv.y));
	vec3 c = texture(facade, (auv + vec2(s, 0.0)) * vec2(1.0 / 3.0, 1.0)).rgb;
	vec3 e = texture(facade_e, (auv + vec2(s, 0.0)) * vec2(1.0 / 3.0, 1.0)).rgb;
	float r = texture(facade_r, (auv + vec2(s, 0.0)) * vec2(1.0 / 3.0, 1.0)).r;
	float metal = r < 0.2 ? 0.6 : 0.0;
	// the art's skyline is mostly glass towers: blue-green curtain walls with thin light mullions and floor bands
	float seed0 = h21(org.xz * 0.021);
	if (abs(ln.y) < 0.5) {
		// the art's waterfront skyline: blue-green glass towers, pale concrete blocks with ribbon windows,
		// dark smoked glass and stone-framed towers with punched windows
		float hb0 = uv.y + sc.y * 0.5;
		float fl = fract(hb0 / 3.6);
		// far away the window grid is finer than a pixel: fade every pattern to its average tone so the towers
		// read as smooth glass and stone, as in the art, instead of shimmering speckle
		float aa = smoothstep(0.3, 0.9, length(fwidth(uv)));
		float vr = mix(h21(floor(vec2(uv.x / 1.6, hb0 / 3.6)) + seed0 * 13.0), 0.5, aa);
		vec3 sky_tint = mix(vec3(0.0), vec3(0.06, 0.08, 0.1), smoothstep(0.0, sc.y, hb0));
		if (seed0 < 0.22) {
			// smoked glass with fine mullions
			float m = mix(max(step(fract(uv.x / 1.6), 0.04), step(fl, 0.06)), 0.1, aa);
			c = mix(vec3(0.07, 0.09, 0.11) + sky_tint + 0.03 * vr, vec3(0.3, 0.32, 0.34), m);
			r = mix(0.06, 0.4, m); metal = mix(0.9, 0.5, m);
		} else if (seed0 < 0.5) {
			// blue-green curtain wall
			float m = mix(max(step(fract(uv.x / 1.6), 0.05), step(fl, 0.08)), 0.12, aa);
			vec3 g = mix(vec3(0.17, 0.31, 0.38), vec3(0.26, 0.37, 0.45), seed0 * 3.0 - 0.66) + sky_tint;
			g *= 0.88 + 0.24 * vr;
			c = mix(g, vec3(0.76, 0.78, 0.8), m);
			r = mix(0.05, 0.4, m); metal = mix(0.85, 0.4, m);
		} else if (seed0 < 0.82) {
			// pale concrete or cream block with continuous ribbon windows
			vec3 wall = mix(vec3(0.64, 0.63, 0.6), vec3(0.68, 0.63, 0.54), step(0.66, seed0));
			float win = step(0.32, fl) * step(fl, 0.86);
			float pier = step(fract(uv.x / 3.2), 0.06);
			win *= 1.0 - pier;
			win = mix(win, 0.5, aa);
			vec3 gl = vec3(0.14, 0.2, 0.25) + sky_tint + 0.04 * vr;
			c = mix(wall * (0.95 + 0.05 * vr), gl, win);
			r = mix(0.75, 0.08, win); metal = mix(0.0, 0.75, win);
		} else {
			// stone frame with deep punched windows
			vec2 pc = fract(vec2(uv.x / 2.4, hb0 / 3.6));
			float win = mix(step(0.18, pc.x) * step(pc.x, 0.82) * step(0.22, pc.y) * step(pc.y, 0.86), 0.41, aa);
			vec3 stone = vec3(0.6, 0.57, 0.5) * (0.94 + 0.06 * vr);
			c = mix(stone, vec3(0.12, 0.16, 0.2) + sky_tint, win);
			r = mix(0.8, 0.1, win); metal = mix(0.0, 0.7, win);
		}
		// screen-space reflections off near-mirror glass break up into speckle on distant faces: keep the glass
		// a little rough and only partly metallic, so it reflects the sky softly as in the art
		metal = min(metal, 0.45); r = max(r, 0.2);
		// ground floor lobby glass and a darker plinth
		float lob = step(hb0, 4.5) * step(1.0, sc.y / 10.0);
		c = mix(c, vec3(0.1, 0.12, 0.13), lob * 0.8);
		e *= 0.4;
	}
	if (shed > 0.5 && abs(ln.y) < 0.5) {
		// port sheds in the drop art: pale ribbed steel cladding, a dark plinth and roller doors along the quay side
		float rib = 0.5 + 0.5 * sin(uv.x * 6.2832 / 0.25);
		vec3 clad = mix(vec3(0.62, 0.66, 0.68), vec3(0.7, 0.62, 0.5), step(0.6, seed0));
		c = clad * (0.84 + 0.16 * rib);
		float door = step(0.2, fract(uv.x / 15.0)) * step(fract(uv.x / 15.0), 0.62) * step(uv.y + sc.y * 0.5, 6.0);
		c = mix(c, vec3(0.36, 0.38, 0.4) * (0.9 + 0.1 * step(0.5, fract((uv.y + sc.y * 0.5) / 0.35))), door);
		c = mix(c, vec3(0.3, 0.3, 0.3), step(uv.y + sc.y * 0.5, 0.9));
		c = mix(c, vec3(0.2, 0.36, 0.55), step(sc.y * 0.5 - 1.2, uv.y));
		r = 0.55; metal = 0.35; e = vec3(0.0);
	}
	if (abs(ln.y) > 0.5) { c = shed > 0.5 ? vec3(0.55, 0.57, 0.58) : vec3(0.28, 0.29, 0.31); e = vec3(0.0); r = 0.8; metal = 0.0; }
	ALBEDO = c * mix(1.0, 0.7, wetness);
	ROUGHNESS = mix(r, r * 0.5, wetness);
	METALLIC = metal;
	// night: rows of small office windows, a random share lit warm or cool, as in the night art
	vec2 wc = uv / vec2(2.6, 3.6);
	vec2 id = floor(wc); vec2 f = fract(wc);
	float win = step(0.14, f.x) * step(f.x, 0.86) * step(0.22, f.y) * step(f.y, 0.84);
	float seed = h21(org.xz * 0.013 + ln.xz * 3.1);
	float hh = h21(id + seed * 91.0);
	// about a quarter of the offices still lit late at night, whole floors dark here and there, as in the night art
	float floor_on = step(0.3, h21(vec2(id.y, seed * 57.0)));
	float lit = step(0.55 + 0.2 * seed, hh) * floor_on * (1.0 - step(0.5, shed)) * step(0.5, abs(ln.y) < 0.5 ? 1.0 : 0.0);
	vec3 wcol = mix(vec3(1.0, 0.74, 0.42), vec3(0.78, 0.88, 1.0), step(0.78, h21(id * 1.7 + seed)));
	float aa = clamp(length(fwidth(wc)) * 1.2 - 0.5, 0.0, 1.0);
	float wl = mix(win * lit, 0.13, aa);
	// a faint glow off the glass and lobby floors keeps each tower's shape readable against the night sky, as in the art
	float lobby = (1.0 - smoothstep(4.0, 9.0, lp.y + sc.y * 0.5)) * step(abs(ln.y), 0.5);
	float hb = lp.y + sc.y * 0.5;
	float crown = smoothstep(sc.y - 5.0, sc.y - 1.5, hb) * step(0.55, seed0) * step(abs(ln.y), 0.5) * step(60.0, sc.y);
	vec3 shell = c * 0.22 + vec3(1.0, 0.8, 0.55) * lobby * 0.35 + mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.85, 0.6), step(0.8, seed0)) * crown * 0.9;
	EMISSION = (e * 0.06 + wl * wcol * (0.6 + 0.8 * h21(id + 3.3)) + shell) * night * 1.5;
}
