shader_type spatial;
render_mode blend_mix, cull_back;
// Neo-Harbor's buildings (tools/world2/towers.py). COLOR = brightness of plain parts, layer of the sheet of fronts (x 8), paint of plain parts (x 16), occlusion.
// The fronts are pictures without sun and without sky: the sun, the shadows of the neighbours and the mirrored sky and skyline are laid on here.
uniform sampler2DArray fronts : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D skyline : filter_linear_mipmap, repeat_enable;   // R town in the way of the sky, G its light and dark
uniform sampler2D macro : filter_linear_mipmap, repeat_enable;
uniform sampler2D sunmap : filter_linear, repeat_disable;          // how high the shadow of the town reaches, in the sun's own axes (tools/world2/sunbake.py)
uniform vec4 sunrect = vec4(0.0);  // along0, across0, 1/length, 1/width
uniform vec3 sunax = vec3(0.0);    // unit vector towards the sun in x, z; metres along per metre up
uniform float sun_on = 0.0;
uniform vec4 fa[32];               // panes across, storeys, share of lit rooms, depth of the reveals in metres
uniform vec4 fb[32];               // metres across, metres high
uniform vec3 sun_dir = vec3(0.0, 0.7, 0.7);
uniform vec3 sky_lo = vec3(0.50, 0.62, 0.74);
uniform vec3 sky_hi = vec3(0.13, 0.27, 0.50);
uniform vec3 sky_sun = vec3(0.0);  // extra light round the sun
uniform vec3 town = vec3(0.12, 0.135, 0.15);
uniform vec3 bounce = vec3(0.0);   // light the sunny side of the street throws back into the shade
uniform float night = 0.0;
uniform float dusk = 0.0;
uniform float wetness = 0.0;
varying vec3 wn; varying vec2 ic; varying vec3 wp; varying flat int ly; varying flat int pt;
varying float vlit; varying float vgl;
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void vertex() {
	wn = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz); wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; ic = INSTANCE_CUSTOM.rg; ly = int(COLOR.g * 255.0 / 8.0 + 0.05); pt = int(COLOR.b * 255.0 / 16.0 + 0.05);
}
vec3 wall_tint(float s) { return s < 0.34 ? vec3(1.0) : (s < 0.52 ? vec3(1.05, 0.98, 0.88) : (s < 0.68 ? vec3(0.95, 0.89, 0.80) : (s < 0.84 ? vec3(0.93, 0.96, 1.0) : vec3(0.84, 0.80, 0.75)))); }
void fragment() {
	vec3 N = normalize(wn); vec3 T = normalize(vec3(N.z, 0.0, -N.x) + vec3(1e-5, 0.0, 0.0)); vec3 V = normalize(CAMERA_POSITION_WORLD - wp);
	float seed = fract(ic.y * 7.31 + 0.13); vec3 tint = wall_tint(seed); float g = 0.0; vec3 a; float hide = 1.0; float glow = 0.0; vec3 lamp = vec3(0.0); float r3 = 0.5; vec2 wob = vec2(0.0); vec3 hue = vec3(1.0);
	float mc = texture(macro, wp.xz * 0.013 + wp.y * 0.017).r; float st = texture(macro, vec2((wp.x + wp.z) * 0.31, wp.y * 0.012)).r;
	if (ly == 31) { // plain parts: concrete, paint, metal
		float t = COLOR.r; vec3 grey = mix(vec3(0.022, 0.024, 0.027), vec3(0.70, 0.69, 0.66), pow(t, 1.9)); float l = dot(grey, vec3(0.333));
		vec3 p = pt == 1 ? vec3(0.42, 0.78, 0.66) * 0.62 : (pt == 2 ? vec3(0.62, 0.30, 0.18) : (pt == 3 ? vec3(0.86, 0.72, 0.54) : (pt == 4 ? vec3(0.36, 0.21, 0.13) : vec3(0.16, 0.24, 0.08))));
		a = pt == 0 ? grey * mix(vec3(1.0), tint, smoothstep(0.55, 0.8, t)) : p * mix(0.45, 1.15, l); a *= mix(0.80, 1.06, mc) * mix(1.0, 0.80, smoothstep(0.52, 0.80, st));
	} else {
		vec4 t = ly == 30 ? vec4(0.07, 0.085, 0.09, 1.0) : texture(fronts, vec3(UV, float(ly))); vec4 q = fa[ly]; vec4 m = fb[ly]; g = t.a; hue = t.rgb / max(dot(t.rgb, vec3(0.3, 0.59, 0.11)), 0.02);
		if (ly == 30) g = 0.55;
		vec2 c = UV * q.xy; vec2 id = floor(c); vec2 fw = fwidth(c); float far = smoothstep(0.25, 0.9, max(fw.x, fw.y));
		float r1 = h(id + ic.y * 37.0), r2 = h(id * 1.31 + ic.y * 11.0 + 3.7); r3 = h(id * 0.77 + 9.1 + ic.y); wob = (vec2(r1, r2) - 0.5) * (1.0 - 0.8 * far);
		vec3 wall = t.rgb * tint * (0.86 + 0.24 * ic.x) * mix(0.84, 1.05, mc) * mix(1.0, 0.82, smoothstep(0.55, 0.85, st)); vec3 pane = t.rgb * mix(0.7, 1.25, r2);
		// the sun does not reach the panes under the head and beside the jamb of each window
		float nl = dot(sun_dir, N);
		if (sun_on > 0.0 && nl > 0.02 && ly != 30) { vec2 o = vec2(dot(sun_dir, T), -sun_dir.y) / max(nl, 0.18) * q.w / m.xy; o = clamp(o, vec2(-0.9 / q.x), vec2(0.9 / q.y)); hide = mix(1.0, smoothstep(0.25, 0.75, texture(fronts, vec3(UV + o * vec2(1.0, 1.0), float(ly))).a), g * (1.0 - far * 0.5)); }
		a = mix(wall, pane, g);
		float on = step(1.0 - q.z, mix(r1, h(vec2(floor(id.x / 3.0), id.y) + ic.y * 5.0), 0.55)); vec2 lv = exp2(ceil(log2(max(fw * vec2(2.6, 1.5), vec2(1.0))))); lv.x = max(lv.x, 3.0 * lv.y); vec2 lc = floor(c / lv); float hb = h(lc + ic.y * 23.0 + lv.x) * 0.72 + 0.28 * h(vec2(lc.y, ic.y * 9.0 + lv.y));
		on = mix(on, q.z * (0.10 + 5.5 * smoothstep(0.50, 0.95, hb) * hb), far); lamp = mix(vec3(1.0, 0.70, 0.40), vec3(0.86, 0.93, 1.0), step(0.62, h(vec2(floor(id.x / 3.0), id.y) + 21.0))); glow = ly == 30 ? 0.0 : g * on * max(night, dusk * 0.2) * (0.25 + 2.6 * dot(t.rgb, vec3(0.333))) * (0.4 + 0.9 * r2) * 0.8;
	}
	// what the glass mirrors: the sky, and the town across the street up to its rooflines
	vec3 W = normalize(N + T * wob.x * 0.014 + vec3(0.0, 1.0, 0.0) * wob.y * 0.014); vec3 R = reflect(-V, W); float fr = 0.0; vec3 mir = vec3(0.0);
	if (g > 0.02) {
		float up = clamp(R.y, 0.0, 1.0); vec3 sk = mix(sky_lo, sky_hi, pow(up, 0.55)); float sd = max(dot(R, sun_dir), 0.0); sk += sky_sun * mix(0.55 * pow(sd, 5.0) + 0.45 * pow(sd, 1.6), 0.95 * pow(sd, 14.0) + 0.16 * pow(sd, 2.5), dusk);
		vec2 tw = texture(skyline, vec2(atan(R.x, R.z) * 0.15915 + (wp.x + wp.z) * 0.0011 + ic.y, clamp(1.0 - (R.y + 0.06 + wp.y * 0.0022) / 0.72, 0.02, 0.98))).rg;
		mir = mix(sk, town * (0.35 + 1.5 * tw.y), tw.x); mir *= mix(vec3(1.0), clamp(hue, vec3(0.4), vec3(1.5)), 0.6); fr = g * (0.10 + 0.90 * pow(1.0 - clamp(dot(V, W), 0.0, 1.0), 3.2)); fr = mix(fr, g * 0.52, 0.55);
	}
	float sky_seen = mix(0.66, 1.0, smoothstep(-4.0, 55.0, wp.y)); // down in the streets less sky reaches the walls
	a *= mix(1.0, 0.74, wetness * (1.0 - g));
	a *= mix(1.0, 0.34, g * dusk); // low sun rakes past the rooms behind the glass
	ALBEDO = a * (1.0 - fr); METALLIC = 0.0; ROUGHNESS = mix(mix(0.86, 0.45, wetness), 0.10 + 0.05 * r3, g); SPECULAR = mix(0.25, 0.0, g);
	NORMAL = normalize((VIEW_MATRIX * vec4(W, 0.0)).xyz);
	EMISSION = mir * fr * mix(0.75, 1.0, sky_seen) + lamp * glow + a * bounce * (1.0 - 0.5 * g);
	AO = min(COLOR.a * 1.15, 1.0) * sky_seen; AO_LIGHT_AFFECT = 0.0;
	float s = 1.0; if (sun_on > 0.0) { vec2 k = vec2(dot(wp.xz, sunax.xy) - sunax.z * wp.y, dot(wp.xz, vec2(-sunax.y, sunax.x))); vec2 uv = (k - sunrect.xy) * sunrect.zw; if (all(greaterThan(uv, vec2(0.0))) && all(lessThan(uv, vec2(1.0)))) s = 1.0 - smoothstep(1.5, 4.5, texture(sunmap, uv).r - wp.y); }
	vlit = s * hide; vgl = g;
}
void light() {
	float nl = clamp(dot(NORMAL, LIGHT), 0.0, 1.0); float at = ATTENUATION * (LIGHT_IS_DIRECTIONAL ? vlit : 1.0);
	DIFFUSE_LIGHT += nl * at * LIGHT_COLOR / PI;
	vec3 H = normalize(LIGHT + VIEW); float nh = clamp(dot(NORMAL, H), 0.0, 1.0); float al = ROUGHNESS * ROUGHNESS; float d = nh * nh * (al * al - 1.0) + 1.0; float f = mix(0.03, 0.05 + 0.95 * pow(1.0 - clamp(dot(LIGHT, H), 0.0, 1.0), 5.0), vgl);
	SPECULAR_LIGHT += nl * at * LIGHT_COLOR / PI * min(al * al / (d * d), 60.0) * 0.25 * f;
}
