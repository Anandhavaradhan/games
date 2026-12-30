shader_type spatial;
render_mode blend_mix, cull_disabled, depth_draw_opaque, diffuse_burley, specular_schlick_ggx;
// Land around the circuits. COLOR = rock, plant cover, stony ground, ambient occlusion; UV = height in the pile of rock beds / 128 m, thin-bedded rock (all baked by tools/world2).
// Two scans of rock are laid on from the sides at the same place and scale as the relief that shaped the mesh, soils from above.
uniform sampler2D rock_a : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D rock_n : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D rock2_a : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D rock2_n : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D big : filter_linear_mipmap_anisotropic, repeat_enable; // rg: bend of the normal, b: brightness, half is the mean
uniform float big_m = 45.0;
uniform sampler2D g0_a : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D g0_n : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D g1_a : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D g1_n : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D g2_a : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D g2_n : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D macro : filter_linear_mipmap, repeat_enable;
uniform sampler2D strata_tex : filter_linear_mipmap, repeat_enable;
uniform float rock_m = 9.0;            // metres per repeat
uniform float rock2_m = 6.0;
uniform vec3 g_m = vec3(3.0, 4.0, 3.0);
uniform vec4 rough = vec4(0.9, 0.95, 0.95, 0.92);
uniform float rock_bump = 1.0;
uniform float strata = 0.0;            // how much the beds colour the rock
uniform float beds = 0.0;              // 1: the second rock shows where the beds are thin
uniform float varnish = 0.0;           // dark water streaks down the faces
uniform vec3 rock_mean = vec3(0.2);    // mean colours of the two rock scans
uniform vec3 rock2_mean = vec3(0.2);
uniform float moss = 0.0;              // plants and moss on ledges
uniform vec3 moss_col = vec3(0.06, 0.09, 0.02);
uniform vec3 far_tint = vec3(1.0);     // plant cover seen from afar (scrub, macchia, forest)
uniform float far_cover = 0.0;
uniform float far_fill = 0.0;          // how closed that cover is
uniform sampler2D aerial_a : source_color, filter_linear_mipmap_anisotropic, repeat_enable; // woods and scrub from the air
uniform sampler2D aerial_b : source_color, filter_linear_mipmap_anisotropic, repeat_enable; // a suburb from the air
uniform float aerial = 0.0;
uniform float quay_tide = -3.0;         // height of the harbour water
uniform float far_vary = 0.0;          // woods, scrub and dry clearings side by side
uniform float ledge_snow = 0.0;        // snow lies on every ledge the relief shows
uniform float wetness = 0.0;
uniform float snow_cover = 0.0;
uniform float snow_land = 0.0;         // snowy country: snow lies wherever it is not too steep
uniform float snowy = 0.0;             // mountains under snow: the mask is redrawn per pixel from the slope and fine relief
uniform float simple = 0.0;            // tablets: fewer texture reads
varying vec3 wp;
varying vec3 wn;
void vertex() {
	wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	wn = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}
vec3 un(vec4 t) { vec2 q = t.xy * 2.0 - 1.0; return vec3(q, sqrt(max(1.0 - dot(q, q), 0.0))); }
float lum(vec3 c) { return dot(c, vec3(0.3, 0.55, 0.15)); }
// one scan from the three sides: colour, and the bend of the normal
void tri(sampler2D ta, sampler2D tn, vec3 p, vec3 w, inout vec3 c, inout vec3 d) {
	if (w.x > 0.03) { c += w.x * texture(ta, p.zy).rgb; vec2 t = texture(tn, p.zy).xy * 2.0 - 1.0; d += w.x * vec3(0.0, -t.y, t.x); }
	if (w.y > 0.03) { c += w.y * texture(ta, p.xz).rgb; vec2 t = texture(tn, p.xz).xy * 2.0 - 1.0; d += w.y * vec3(t.x, 0.0, -t.y); }
	if (w.z > 0.03) { c += w.z * texture(ta, p.xy).rgb; vec2 t = texture(tn, p.xy).xy * 2.0 - 1.0; d += w.z * vec3(t.x, -t.y, 0.0); }
}
void tri_big(vec3 p, vec3 w, inout float l, inout vec3 d) {
	if (w.x > 0.03) { vec3 t = texture(big, p.zy).xyz * 2.0; l += w.x * t.z; d += w.x * vec3(0.0, 1.0 - t.y, t.x - 1.0); }
	if (w.y > 0.03) { vec3 t = texture(big, p.xz).xyz * 2.0; l += w.y * t.z; d += w.y * vec3(t.x - 1.0, 0.0, 1.0 - t.y); }
	if (w.z > 0.03) { vec3 t = texture(big, p.xy).xyz * 2.0; l += w.z * t.z; d += w.z * vec3(t.x - 1.0, 1.0 - t.y, 0.0); }
}
void fragment() {
	vec3 N = normalize(wn);
	vec4 W = COLOR;
	float dist = length(VERTEX);
	float m1 = texture(macro, wp.xz * 0.0031).r;
	float m2 = texture(macro, wp.xz * 0.021 + 0.37).r;
	float m3 = texture(macro, wp.xz * 0.11 + 0.71).r;
	float rk = W.r;
	if (snowy > 0.0) {
		vec3 w = pow(abs(N), vec3(3.0)); w /= w.x + w.y + w.z; vec3 a = wp / 310.0, b = wp / 83.0 + 0.3, c = wp / 21.0 + 0.7; float fc = 1.0 - smoothstep(500.0, 2600.0, dist);
		vec2 x = (texture(rock_n, a.zy).xy - 0.5) * 1.5 + (texture(rock_n, b.zy).xy - 0.5) * 1.3 + (texture(rock_n, c.zy).xy - 0.5) * fc;
		vec2 y = (texture(rock_n, a.xz).xy - 0.5) * 1.5 + (texture(rock_n, b.xz).xy - 0.5) * 1.3 + (texture(rock_n, c.xz).xy - 0.5) * fc;
		vec2 z = (texture(rock_n, a.xy).xy - 0.5) * 1.5 + (texture(rock_n, b.xy).xy - 0.5) * 1.3 + (texture(rock_n, c.xy).xy - 0.5) * fc;
		vec3 dn = w.x * vec3(0.0, -x.y, x.x) + w.y * vec3(y.x, 0.0, -y.y) + w.z * vec3(z.x, -z.y, 0.0);
		vec3 Nd = normalize(N + dn * 1.7); float far = smoothstep(45.0, 170.0, dist);
		float r2 = 1.0 - smoothstep(0.635, 0.775, Nd.y + 0.22 * (m2 - 0.5) + 0.10 * (m3 - 0.5) + 0.04);
		rk = mix(rk, max(r2, rk * 0.25), far * snowy); N = normalize(mix(N, normalize(N + dn * 0.9), far * snowy));
	}
	// the edge between rock and what lies on it is ragged, never the straight side of a triangle
	float rag = 0.0;
	if (simple < 0.5 && dist < 220.0 && (snowy > 0.0 || (rk > 0.004 && rk < 0.996))) {
		vec3 w = pow(abs(N), vec3(3.0)); w /= w.x + w.y + w.z;
		float q1 = texture(macro, wp.zy * 0.23 + 0.2).r * w.x + texture(macro, wp.xz * 0.23 + 0.2).r * w.y + texture(macro, wp.xy * 0.23 + 0.2).r * w.z;
		float q2 = texture(macro, wp.zy * 0.91).r * w.x + texture(macro, wp.xz * 0.91).r * w.y + texture(macro, wp.xy * 0.91).r * w.z;
		rag = ((q1 - 0.5) * 1.5 + (q2 - 0.5) * 0.8) * (1.0 - smoothstep(120.0, 220.0, dist));
		rk = clamp(rk + rag * mix(0.55, 1.0, snowy) * smoothstep(0.0, 0.22, rk) * smoothstep(1.0, 0.78, rk), 0.0, 1.0);
	}
	// ---- rock faces
	vec3 ra = vec3(0.0), rn = N; float rr = rough.x; float rh = 0.5;
	if (rk > 0.005) {
		vec3 w = pow(abs(N), vec3(5.0)); w /= w.x + w.y + w.z;
		bool loose = UV.y < -0.5; // a fallen block: no bed of its own
		vec4 bed = texture(strata_tex, vec2(0.5, UV.x)); bed.rgb /= 0.6; if (loose) bed = vec4(1.0, 1.0, 1.0, 0.0);
		float far1 = smoothstep(60.0, 420.0, dist);
		vec3 rp = vec3(wp.x, beds > 0.0 && !loose ? UV.x * 128.0 : wp.y, wp.z); // layered rock follows its beds up and down
		vec3 c1 = vec3(0.0), d1 = vec3(0.0), c2 = vec3(0.0), d2 = vec3(0.0);
		// which scan: thin beds or massive rock, with an edge that follows the stones
		float k2 = clamp(max(bed.a * beds, max(UV.y, 0.0)) + (m3 - 0.5) * 0.25, 0.0, 1.0);
		if (k2 < 0.98) tri(rock_a, rock_n, rp / rock_m, w, c1, d1);
		if (k2 > 0.02) tri(rock2_a, rock2_n, rp / rock2_m, w, c2, d2);
		float k = clamp((k2 - 0.5) * 3.0 + 0.5 + (lum(c2) / max(lum(rock2_mean), 0.01) - lum(c1) / max(lum(rock_mean), 0.01)) * 0.35 * step(0.02, k2) * step(k2, 0.98), 0.0, 1.0);
		vec3 dn = mix(d1, d2, k) * mix(1.0, 0.55, far1);
		ra = mix(c1, c2, k); vec3 mean = mix(rock_mean, rock2_mean, k);
		// relief the size of whole walls, as shade and bend: it is what the eye reads from far away
		float l3 = 0.0; vec3 d3 = vec3(0.0); tri_big(rp / big_m, w, l3, d3);
		ra *= mix(1.0, clamp(l3, 0.25, 1.9), mix(0.5, 0.9, far1)); dn += d3 * mix(0.5, 1.1, far1);
		if (dist > 260.0) {
			float l4 = 0.0; vec3 d4 = vec3(0.0); tri_big(rp / big_m * 0.27 + 0.17, w, l4, d4);
			float fk = smoothstep(260.0, 1500.0, dist); ra *= mix(1.0, clamp(l4, 0.3, 1.8), 0.7 * fk); dn = mix(dn, d4 * 1.1 + d3 * 0.7, fk * 0.8);
		}
		// close up the picture's own detail runs out: the scan once more, small, as grain
		if (simple < 0.5 && dist < 26.0) {
			vec3 c5 = vec3(0.0), d5 = vec3(0.0); tri(rock2_a, rock2_n, wp / rock2_m * 4.7 + 0.21, w, c5, d5); float nk = 1.0 - smoothstep(9.0, 26.0, dist);
			ra *= mix(1.0, clamp(lum(c5) / max(lum(rock2_mean), 0.01), 0.4, 1.8), 0.55 * nk); dn += d5 * 0.6 * nk;
		}
		rn = normalize(N + rock_bump * dn);
		rh = lum(ra) / max(lum(mean), 0.01);
		ra *= mix(vec3(1.0), bed.rgb, strata * mix(0.6, 1.0, m2));
		if (varnish > 0.0) {
			float al = (wp.x * w.z + wp.z * w.x) / max(w.x + w.z, 0.01);
			float st = texture(macro, vec2(al * 0.036, wp.y * 0.0030 + 0.1)).r * 0.6 + texture(macro, vec2(al * 0.15, wp.y * 0.007 + 0.3)).r * 0.4;
			float v = varnish * smoothstep(0.50, 0.66, st + (m1 - 0.5) * 0.2) * (1.0 - w.y) * (1.0 - 0.7 * k);
			ra *= mix(vec3(1.0), vec3(0.42, 0.36, 0.37), v); rr = mix(rr, 0.72, v);
		}
		ra *= mix(0.88, 1.12, m1);
		if (moss > 0.0) {
			float mo = moss * smoothstep(0.35, 0.75, rn.y + (m3 - 0.5) * 0.7 + (m2 - 0.5) * 0.5); ra = mix(ra, moss_col * (0.6 + 0.8 * m3) * clamp(rh, 0.5, 1.4), mo);
		}
	}
	// ---- soils, seen from above
	vec3 ga = vec3(0.0), gn = vec3(0.0, 1.0, 0.0); float gr = 0.9; float gh = 0.5;
	if (rk < 0.995) {
		vec2 u0 = wp.xz / g_m.x, u1 = wp.xz / g_m.y, u2 = wp.xz / g_m.z;
		float k = 0.18 + 0.5 * smoothstep(14.0, 110.0, dist);
		vec3 a0 = mix(texture(g0_a, u0).rgb, texture(g0_a, u0.yx * 0.23 + 0.3).rgb, k);
		vec3 a1 = mix(texture(g1_a, u1).rgb, texture(g1_a, u1.yx * 0.21 + 0.1).rgb, k);
		vec3 a2 = mix(texture(g2_a, u2).rgb, texture(g2_a, u2.yx * 0.27 + 0.2).rgb, k * 0.8);
		// blend by which layer stands higher there: stones poke through soil, soil fills between them
		float h0 = lum(a0), h1 = lum(a1), h2 = lum(a2);
		float w1 = clamp((W.g * 1.3 - 0.15 + (m3 - 0.5) * 0.7 + (h1 - h0) * 1.2 - 0.35) * 3.0 + 0.5, 0.0, 1.0);
		float w2 = clamp((W.b * 1.3 - 0.2 + (m2 - 0.5) * 0.7 + (h2 - h0) * 1.6 - 0.4) * 3.5 + 0.5, 0.0, 1.0);
		ga = mix(mix(a0, a1, w1), a2, w2);
		vec3 t = mix(mix(un(texture(g0_n, u0)), un(texture(g1_n, u1)), w1), un(texture(g2_n, u2)), w2);
		t.xy *= mix(1.15, 0.4, smoothstep(30.0, 200.0, dist));
		gn = normalize(vec3(N.x + t.x * N.y, N.y, N.z - t.y * N.y));
		gr = mix(mix(rough.y, rough.z, w1), rough.w, w2);
		// from afar single bushes and their shadows show as dots, then merge into a cover of scrub
		float dots = texture(macro, wp.xz * 0.083 + 0.19).r;
		float cov = far_cover * smoothstep(70.0, 260.0, dist) * smoothstep(0.52 - 0.34 * far_fill, 0.66 - 0.34 * far_fill, dots * 0.75 + W.g * 0.22 + (m2 - 0.5) * 0.45);
		float d3 = texture(macro, wp.xz * 0.0067 + 0.11).r * 0.62 + m2 * 0.38; float wood = smoothstep(0.42, 0.56, d3); cov *= 1.0 - far_vary * 0.75 * smoothstep(0.47, 0.36, d3 + (dots - 0.5) * 0.3);
		float d2 = texture(macro, wp.xz * 0.031 + 0.53).r; ga = mix(ga, far_tint * (0.45 + 0.75 * dots + 0.7 * (d2 - 0.35)) * mix(vec3(1.0), mix(vec3(1.45, 1.30, 1.15), vec3(0.62, 0.74, 0.70), wood), far_vary), cov);
		if (aerial > 0.0) { // past a few hundred metres the hills are a photograph taken from above: tree by tree, roof by roof
			float af = smoothstep(180.0, 650.0, dist) * aerial * smoothstep(5.0, 11.0, wp.y); vec2 au = wp.xz / 235.0; vec3 p1 = mix(texture(aerial_a, au).rgb, texture(aerial_a, au.yx * 0.43 + 0.37).rgb, 0.45);
			vec3 p2 = texture(aerial_b, mat2(vec2(0.8, 0.6), vec2(-0.6, 0.8)) * wp.xz / 215.0).rgb; float town = smoothstep(0.46, 0.60, texture(macro, wp.xz * 0.00043 + 0.31).r + 0.10 * smoothstep(190.0, 40.0, wp.y) - 0.05 + 0.12 * (m1 - 0.5));
			vec3 wild = mix(p1, p2, town * smoothstep(300.0, 120.0, wp.y)); float mt = smoothstep(1500.0, 3400.0, dist); float w1 = texture(macro, wp.xz * 0.00023 + 0.7).r, w2 = texture(macro, wp.xz * 0.0011 + 0.2).r; float w3 = texture(macro, wp.zx * 0.0047 + 0.4).r, w4 = texture(macro, wp.xz * 0.017).r;
			wild = mix(wild, mix(vec3(0.33, 0.31, 0.21), vec3(0.115, 0.165, 0.085), smoothstep(0.44, 0.54, w1 * 0.36 + w2 * 0.28 + w3 * 0.24 + w4 * 0.12 + 0.10 * (N.y - 0.8))) * (0.62 + 0.9 * lum(p1)) * mix(0.72, 1.28, w4), mt * (1.0 - 0.6 * town * smoothstep(200.0, 60.0, wp.y))); // mountains: woods, clearings and bare shoulders
			ga = mix(ga, wild * 0.92, af); cov *= 1.0 - af; }
		gn = normalize(gn + cov * vec3(dots - 0.5, 0.0, d2 - 0.5) * 1.1 + cov * far_vary * vec3(d3 - m1, 0.0, m2 - d3) * 1.2); // crowns: lit side, shaded side
		ga *= mix(0.80, 1.18, m1) * mix(0.88, 1.12, m2);
		if (strata > 0.0) ga *= mix(vec3(1.0), texture(strata_tex, vec2(0.5, UV.x), 3.0).rgb / 0.6, 0.55 * strata * smoothstep(0.995, 0.93, N.y)); // the beds stain the rubble below them
		gh = lum(ga);
	}
	// soil keeps to the hollows of the rock, rock shows where it stands proud
	float e = clamp((rk - 0.5) * 3.2 + 0.5 + (rh - 1.0) * 0.45 * (1.0 - abs(rk - 0.5) * 2.0), 0.0, 1.0);
	if (ledge_snow > 0.0) { float s1 = smoothstep(0.36, 0.60, rn.y + (m3 - 0.5) * 0.35 + (rh - 1.0) * 0.16 + rag * 0.75) * ledge_snow; e *= 1.0 - s1 * smoothstep(0.12, 0.55, N.y + 0.06 + rag * 0.5); }
	vec3 alb = mix(ga, ra, e);
	vec3 n = normalize(mix(gn, rn, e));
	float r = mix(gr, rr, e);
	float ao = W.a;
	if (aerial > 0.0) { // the harbour's edge: a concrete quay with joints, stains and a dark tide line
		float q = smoothstep(0.90, 0.72, N.y) * smoothstep(3.4, 2.2, wp.y) * smoothstep(1500.0, 1100.0, length(wp.xz - vec2(550.0, 0.0)));
		if (q > 0.01) {
			vec2 t = normalize(vec2(N.z, -N.x) + vec2(1e-4, 0.0)); float u = dot(wp.xz, t); float jt = smoothstep(0.012, 0.004, abs(fract(u / 6.0) - 0.5) - 0.0) * 0.45; float st = texture(macro, vec2(u * 0.11, wp.y * 0.02)).r;
			vec3 c = vec3(0.31, 0.30, 0.275) * mix(0.72, 1.12, st) * (1.0 - jt) * mix(0.9, 1.08, m2); c = mix(c, vec3(0.055, 0.065, 0.045), smoothstep(quay_tide + 0.9, quay_tide + 0.25, wp.y + (st - 0.5) * 0.5) * 0.85); c = mix(c, vec3(0.44, 0.43, 0.40), smoothstep(0.35, 0.5, wp.y));
			alb = mix(alb, c, q); n = normalize(mix(n, N, q)); r = mix(r, 0.85, q); }
	}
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
