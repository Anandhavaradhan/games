shader_type spatial;
render_mode blend_mix, cull_disabled, depth_draw_opaque, diffuse_burley, specular_schlick_ggx;
// Land around the circuits. COLOR = rock, plant cover, stony ground, ambient occlusion (all baked by tools/world2).
// Rock is projected from three sides, soils from above; every layer is read at two sizes so no tile repeats in view.
uniform sampler2D rock_a : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D rock_n : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D g0_a : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D g0_n : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D g1_a : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D g1_n : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D g2_a : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D g2_n : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D macro : filter_linear_mipmap, repeat_enable;
uniform sampler2D strata_tex : source_color, filter_linear_mipmap, repeat_enable;
uniform float rock_m = 9.0;           // metres per repeat
uniform vec3 g_m = vec3(3.0, 4.0, 3.0);
uniform vec4 rough = vec4(0.9, 0.95, 0.95, 0.92);
uniform float rock_bump = 1.3;
uniform float strata = 0.0;
uniform vec2 relief_s = vec2(1.3, 0.8); // its proportions: wide beds or tall joints
uniform float relief = 0.0;           // how much big relief is shaded into far walls
uniform float varnish = 0.0;          // dark water streaks down the faces
uniform vec3 far_tint = vec3(1.0);    // plant cover seen from afar (scrub, macchia, forest)
uniform float far_cover = 0.0;
uniform float wetness = 0.0;
uniform float snow_cover = 0.0;
uniform float snow_land = 0.0;        // snowy country: snow lies wherever it is not too steep
uniform float snowy = 0.0;            // mountains under snow: the mask is redrawn per pixel from the slope and fine relief
uniform float simple = 0.0;           // Android: fewer texture reads
varying vec3 wp;
varying vec3 wn;
void vertex() {
	wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	wn = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}
vec3 un(vec4 t) { vec2 q = t.xy * 2.0 - 1.0; return vec3(q, sqrt(max(1.0 - dot(q, q), 0.0))); }
void fragment() {
	vec3 N = normalize(wn);
	vec4 W = COLOR;
	float dist = length(VERTEX);
	float m1 = texture(macro, wp.xz * 0.0031).r;
	float m2 = texture(macro, wp.xz * 0.021 + 0.37).r;
	float m3 = texture(macro, wp.xz * 0.11 + 0.71).r;
	float rk = W.r; vec3 Nd = N;
	if (snowy > 0.0) {
		vec3 w = pow(abs(N), vec3(3.0)); w /= w.x + w.y + w.z; vec3 a = wp / 310.0, b = wp / 83.0 + 0.3, c = wp / 21.0 + 0.7; float fc = 1.0 - smoothstep(500.0, 2600.0, dist);
		vec2 x = (texture(rock_n, a.zy).xy - 0.5) * 1.5 + (texture(rock_n, b.zy).xy - 0.5) * 1.3 + (texture(rock_n, c.zy).xy - 0.5) * fc;
		vec2 y = (texture(rock_n, a.xz).xy - 0.5) * 1.5 + (texture(rock_n, b.xz).xy - 0.5) * 1.3 + (texture(rock_n, c.xz).xy - 0.5) * fc;
		vec2 z = (texture(rock_n, a.xy).xy - 0.5) * 1.5 + (texture(rock_n, b.xy).xy - 0.5) * 1.3 + (texture(rock_n, c.xy).xy - 0.5) * fc;
		vec3 dn = w.x * vec3(0.0, -x.y, x.x) + w.y * vec3(y.x, 0.0, -y.y) + w.z * vec3(z.x, -z.y, 0.0);
		Nd = normalize(N + dn * 1.7); float far = smoothstep(45.0, 170.0, dist);
		float r2 = 1.0 - smoothstep(0.56, 0.70, Nd.y + 0.22 * (m2 - 0.5) + 0.10 * (m3 - 0.5) + 0.04);
		rk = mix(rk, max(r2, rk * 0.25), far * snowy); N = normalize(mix(N, normalize(N + dn * 0.9), far * snowy));
	}
	// ---- soils, seen from above
	vec3 ga = vec3(0.0), gn = vec3(0.0, 1.0, 0.0); float gr = 0.9;
	if (rk < 0.995) {
		vec2 u0 = wp.xz / g_m.x, u1 = wp.xz / g_m.y, u2 = wp.xz / g_m.z;
		float k = 0.35 + 0.4 * smoothstep(20.0, 120.0, dist);
		vec3 a0 = mix(texture(g0_a, u0).rgb, texture(g0_a, u0.yx * 0.23 + 0.3).rgb, k);
		vec3 a1 = mix(texture(g1_a, u1).rgb, texture(g1_a, u1.yx * 0.21 + 0.1).rgb, k);
		vec3 a2 = texture(g2_a, u2).rgb;
		// blend by which layer stands higher there: stones poke through soil, soil fills between them
		float h0 = dot(a0, vec3(0.6)), h1 = dot(a1, vec3(0.6)), h2 = dot(a2, vec3(0.8));
		float w1 = clamp((W.g * 1.3 - 0.15 + (m3 - 0.5) * 0.7 + (h1 - h0) * 0.8 - 0.35) * 3.0 + 0.5, 0.0, 1.0);
		float w2 = clamp((W.b * 1.2 - 0.2 + (m2 - 0.5) * 0.6 + (h2 - h0) * 0.9 - 0.4) * 3.5 + 0.5, 0.0, 1.0);
		ga = mix(mix(a0, a1, w1), a2, w2);
		vec3 t = mix(mix(un(texture(g0_n, u0)), un(texture(g1_n, u1)), w1), un(texture(g2_n, u2)), w2);
		t.xy *= mix(1.0, 0.35, smoothstep(30.0, 160.0, dist));
		gn = normalize(vec3(N.x + t.x * N.y, N.y, N.z - t.y * N.y));
		gr = mix(mix(rough.y, rough.z, w1), rough.w, w2);
		// from afar single bushes merge into a cover of green-grey scrub
		// (from afar single bushes and their shadows show as dots, then merge)
		float dots = texture(macro, wp.xz * 0.083 + 0.19).r;
		float cov = far_cover * smoothstep(70.0, 260.0, dist) * smoothstep(0.52, 0.66, dots * 0.75 + W.g * 0.22 + (m2 - 0.5) * 0.35);
		ga = mix(ga, far_tint * (0.7 + 0.6 * m3), cov);
		ga *= mix(0.84, 1.14, m1) * mix(0.92, 1.08, m2);
	}
	// ---- rock faces
	vec3 ra = vec3(0.0), rn = N; float rr = rough.x;
	if (rk > 0.005) {
		vec3 w = pow(abs(N), vec3(5.0)); w /= w.x + w.y + w.z;
		float s = 1.0 / rock_m; vec3 p = wp * s; vec3 q = wp * s * 0.27 + 0.4; vec3 tx = vec3(0.0), ty = vec3(0.0), tz = vec3(0.0);
		float k = 0.25 + 0.45 * smoothstep(60.0, 300.0, dist);
		vec3 fp = wp * s * 0.043 + 0.17; float fk = smoothstep(250.0, 1400.0, dist) * 0.8;
		if (w.x > 0.03) { ra += w.x * mix(mix(texture(rock_a, p.zy).rgb, texture(rock_a, q.zy).rgb, k), texture(rock_a, fp.zy).rgb, fk); tx = un(texture(rock_n, p.zy)); tx.xy += un(texture(rock_n, q.zy)).xy * 0.8; }
		if (w.y > 0.03) { ra += w.y * mix(mix(texture(rock_a, p.xz).rgb, texture(rock_a, q.xz).rgb, k), texture(rock_a, fp.xz).rgb, fk); ty = un(texture(rock_n, p.xz)); ty.xy += un(texture(rock_n, q.xz)).xy * 0.8; }
		if (w.z > 0.03) { ra += w.z * mix(mix(texture(rock_a, p.xy).rgb, texture(rock_a, q.xy).rgb, k), texture(rock_a, fp.xy).rgb, fk); tz = un(texture(rock_n, p.xy)); tz.xy += un(texture(rock_n, q.xy)).xy * 0.8; }
		float b = rock_bump * mix(1.0, 0.6, smoothstep(80.0, 500.0, dist));
		// texture v runs down the image: flip it for faces drawn with y up
		rn = normalize(N + b * (w.x * vec3(0.0, -tx.y, tx.x) + w.y * vec3(ty.x, 0.0, -ty.y) + w.z * vec3(tz.x, -tz.y, 0.0)));
		if (strata > 0.0) {
			float yw = wp.y + (texture(macro, wp.xz * 0.00045).r - 0.5) * 14.0 + (texture(macro, wp.xz * 0.013).r - 0.5) * 1.2 + 0.03 * wp.x;
			vec3 bed = texture(strata_tex, vec2(0.5, yw / 64.0)).rgb / 0.318;
			ra *= mix(vec3(1.0), bed, strata * mix(0.35, 1.0, smoothstep(0.35, 0.65, m1)));
		}
		if (varnish > 0.0) {
			float st = texture(macro, vec2((wp.x + wp.z) * 0.045, wp.y * 0.0035)).r * 0.65 + texture(macro, vec2((wp.x - wp.z) * 0.17, wp.y * 0.009 + 0.3)).r * 0.35;
			ra *= mix(vec3(1.0), vec3(0.5, 0.44, 0.44), varnish * mix(1.0, 0.25 + 0.6 * smoothstep(0.45, 0.65, m2), smoothstep(50.0, 220.0, dist)) * smoothstep(0.52, 0.72, st) * (1.0 - w.y));
		}
		// far walls: buttresses, joints and alcoves too small for the distant mesh are shaded in
		float fw = relief * smoothstep(50.0, 240.0, dist) * (1.0 - w.y);
		if (fw > 0.01) {
			vec2 s1 = relief_s / 60.0, s2 = relief_s / 22.0; float bend = (m1 - 0.5) * 0.6; vec3 dn = vec3(0.0); float l = 0.0;
			float mean = textureLod(rock_a, vec2(0.5), 11.0).g; float hw = w.x + w.z;
			if (w.x > 0.03) { vec2 u = wp.zy * s1 + bend, v = wp.zy * s2 + 0.37; vec2 t = (texture(rock_n, u).xy - 0.5) * 2.2 + (texture(rock_n, v).xy - 0.5) * 1.5; dn += w.x * vec3(0.0, -t.y, t.x); l += w.x / hw * (texture(rock_a, u).g * 0.6 + texture(rock_a, v).g * 0.4); }
			if (w.z > 0.03) { vec2 u = wp.xy * s1 + bend, v = wp.xy * s2 + 0.37; vec2 t = (texture(rock_n, u).xy - 0.5) * 2.2 + (texture(rock_n, v).xy - 0.5) * 1.5; dn += w.z * vec3(t.x, -t.y, 0.0); l += w.z / hw * (texture(rock_a, u).g * 0.6 + texture(rock_a, v).g * 0.4); }
			rn = normalize(rn + dn * 1.5 * fw); float c = clamp(l / max(mean, 0.01), 0.3, 1.6); ra *= mix(1.0, mix(c * c, c, 0.3), 0.75 * fw);
		}
		ra *= mix(0.86, 1.12, m1);
	}
	vec3 alb = mix(ga, ra, rk);
	vec3 n = normalize(mix(gn, rn, rk));
	float r = mix(gr, rr, rk);
	float ao = W.a;
	// dust and soil gather on the ledges
	// ---- snow
	float up = N.y;
	float sn = smoothstep(0.62, 0.86, up + (m3 - 0.5) * 0.16) * snow_cover * smoothstep(0.15, 0.55, m2 * 0.5 + snow_cover * 0.7) * (1.0 - snow_land);
	alb = mix(alb, vec3(0.84, 0.87, 0.93), sn);
	r = mix(r, 0.6, sn);
	n = normalize(mix(n, N, sn * 0.6));
	// ---- rain: darker, a little shinier, never a mirror
	float wet = wetness * (1.0 - sn) * (0.55 + 0.45 * up);
	alb *= mix(1.0, 0.55, wet);
	r = mix(r, 0.62, wet * 0.8);
	if (!FRONT_FACING) { alb *= 0.12; ao = 0.2; } // a hairline gap between two pieces of land reads as a crack in the rock
	ALBEDO = alb * mix(0.55, 1.0, smoothstep(0.1, 0.9, ao));
	ROUGHNESS = r;
	SPECULAR = mix(0.28, 0.45, wet);
	NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.0)).xyz);
	AO = ao;
	AO_LIGHT_AFFECT = 0.25;
}
