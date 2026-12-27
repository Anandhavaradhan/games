shader_type spatial;
render_mode blend_mix, cull_back, diffuse_burley, specular_schlick_ggx;
// Weathered precast concrete and dressed stone. COLOR.a = baked occlusion, INSTANCE_CUSTOM = (tone, paint kind, seed, -).
uniform sampler2D alb : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D nrm : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D wear : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D marks : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D macro : filter_linear_mipmap, repeat_enable;
uniform vec3 tint : source_color = vec3(0.94, 0.93, 0.9);
uniform float scale = 1.5;       // metres per tile
uniform float stains = 0.6;
uniform float scuffs = 0.8;
uniform float moss = 0.0;
uniform vec3 moss_col : source_color = vec3(0.29, 0.33, 0.15);
uniform vec3 dirt_col : source_color = vec3(0.6, 0.42, 0.31);
uniform float dirt_h = 0.35;     // splash height, metres
uniform float dirt = 0.8;
uniform float wetness = 0.0;
uniform float snow_cover = 0.0;
varying vec3 wp; varying vec3 wn; varying vec3 lp; varying vec3 ln; varying vec4 ic;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz); lp = VERTEX; ln = NORMAL; ic = INSTANCE_CUSTOM; }
vec3 un(vec4 t) { vec2 q = t.xy * 2.0 - 1.0; return vec3(q, sqrt(max(1.0 - dot(q, q), 0.0))); }
void fragment() {
	vec3 N = normalize(wn); vec3 w = pow(abs(N), vec3(4.0)); w /= w.x + w.y + w.z;
	vec3 p = wp / scale + ic.z * 3.7;
	vec3 a = texture(alb, p.zy).rgb * w.x + texture(alb, p.xz).rgb * w.y + texture(alb, p.xy).rgb * w.z;
	vec3 tx = un(texture(nrm, p.zy)), ty = un(texture(nrm, p.xz)), tz = un(texture(nrm, p.xy));
	vec3 n = normalize(N + w.x * vec3(0.0, -tx.y, tx.x) + w.y * vec3(ty.x, 0.0, -ty.y) + w.z * vec3(tz.x, -tz.y, 0.0));
	float m = texture(macro, wp.xz * 0.19 + wp.y * 0.07).r; float m2 = texture(macro, vec2(wp.x + wp.z, wp.y) * 0.6).r;
	a *= tint * (0.86 + 0.24 * ic.x);
	float ao = COLOR.a;
	if (ic.y > 0.5) {
		// painted blocks: red and white bands, or chevrons pointing along the road
		float s = ic.y < 1.5 ? step(0.5, fract(lp.x / 1.0 + 0.25)) : step(0.5, fract((lp.x * (ic.y < 2.5 ? 1.0 : -1.0) + abs(lp.y - 0.44) * 0.9) / 0.74));
		float left = smoothstep(0.25, 0.6, texture(wear, p.xy * 0.8 + p.z * 0.6).r * 0.8 + (m2 - 0.5) * 0.6 + 0.3);
		a = mix(a, mix(vec3(0.62, 0.6, 0.56), vec3(0.36, 0.035, 0.028), s) * (0.7 + 0.5 * a), left * step(0.09, lp.y) * smoothstep(0.35, 0.6, abs(ln.z)));
	}
	// rain streaks from the top edge
	float st = texture(macro, vec2((wp.x + wp.z * 1.3) * 0.9, wp.y * 0.05)).r;
	a *= 1.0 - stains * 0.55 * smoothstep(0.5, 0.75, st) * (1.0 - w.y);
	a *= 1.0 - stains * 0.3 * smoothstep(0.55, 0.8, m) ;
	// rubber and paint rubbed off along the face
	float sc = texture(marks, vec2(lp.y * 0.55 + ic.z, (wp.x + wp.z) / 38.0 + ic.z)).r;
	a = mix(a, vec3(0.035), scuffs * clamp(sc * 1.4, 0.0, 1.0) * smoothstep(0.75, 0.5, lp.y) * smoothstep(0.08, 0.2, lp.y) * (1.0 - w.y) * 0.75);
	float d = dirt * smoothstep(dirt_h * (0.4 + 1.3 * m2), 0.0, lp.y);
	a = mix(a, dirt_col * dirt_col * (0.8 + 0.4 * m2), clamp(d, 0.0, 1.0) * 0.85);
	a = mix(a, moss_col * (0.7 + 0.8 * m2), clamp(moss * smoothstep(0.42, 0.62, m2 * 0.6 + m * 0.4 + 0.18 * N.y + 0.1 * (1.0 - ao)), 0.0, 1.0));
	float sn = snow_cover * smoothstep(0.6, 0.9, N.y);
	a = mix(a, vec3(0.84, 0.87, 0.93), sn);
	a *= mix(1.0, 0.55, wetness);
	ALBEDO = a * mix(0.5, 1.0, ao);
	ROUGHNESS = mix(0.88, 0.45, wetness);
	SPECULAR = 0.35;
	NORMAL = normalize((VIEW_MATRIX * vec4(mix(n, N, sn * 0.6), 0.0)).xyz);
	AO = ao; AO_LIGHT_AFFECT = 0.3;
}
