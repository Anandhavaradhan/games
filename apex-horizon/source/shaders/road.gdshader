shader_type spatial;
render_mode blend_mix, cull_back, diffuse_burley, specular_schlick_ggx;
// Asphalt with rubbered racing line (COLOR.r), wetness, puddles and rain ripples.
uniform sampler2D alb : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D nrm : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D rgh : hint_default_white, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D macro : filter_linear_mipmap, repeat_enable;
uniform sampler2D ripple : hint_normal, filter_linear_mipmap, repeat_enable;
uniform vec3 tint = vec3(0.92, 0.92, 0.95);
uniform float uv_scale = 0.16;
uniform float wetness = 0.0;
uniform float puddles = 1.0;
uniform float rain = 0.0;
uniform float snow_edge = 0.0;
// packed snow on the lanes only inside this stretch (metres along the lap); elsewhere the tarmac is ploughed dry
uniform vec2 snow_zone = vec2(-1.0, 1e9);
uniform float snow_outside = 1.0;
uniform float dust = 0.0;
uniform vec3 dust_col = vec3(0.62, 0.36, 0.24);
uniform float covered = 0.0;
uniform float half_width = 6.0;
uniform float start_s = 0.0;
uniform float lap_len = 3000.0;
varying vec3 wpos;
void vertex() { wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	vec2 tuv = UV * uv_scale;
	vec3 a = texture(alb, tuv).rgb * tint;
	vec3 a2 = texture(alb, tuv * 0.27 + 0.5).rgb * tint;
	a = mix(a, a2, 0.35);
	float r = texture(rgh, tuv).r * 0.9 + 0.08;
	vec3 n = texture(nrm, tuv).rgb;
	float m = texture(macro, wpos.xz * 0.004).r;
	a *= mix(0.86, 1.08, m);
	// rubber line and tyre marks
	float rub = COLOR.r;
	a *= mix(1.0, 0.68, rub);
	r = mix(r, 0.62, rub * 0.5);
	float w = wetness * (1.0 - covered);
	float pn = texture(macro, wpos.xz * 0.035).r * 0.7 + texture(macro, wpos.xz * 0.11).r * 0.3;
	float puddle = smoothstep(0.66, 0.74, pn + rub * 0.08) * w * puddles;
	float wet = clamp(w * 0.85 + puddle, 0.0, 1.0);
	a *= mix(1.0, 0.42, wet);
	// wet asphalt keeps a soft sheen; only the few puddles turn to mirror
	r = mix(r, 0.23, clamp(w * 0.8, 0.0, 1.0));
	r = mix(r, 0.05, clamp(puddle, 0.0, 1.0));
	vec3 rip = texture(ripple, wpos.xz * 0.35 + vec2(TIME * 0.11, TIME * 0.07)).rgb;
	vec3 rip2 = texture(ripple, wpos.xz * 0.29 - vec2(TIME * 0.09, -TIME * 0.12)).rgb;
	vec3 flatn = mix(vec3(0.5, 0.5, 1.0), (rip + rip2) * 0.5, rain * 0.5);
	n = mix(n, flatn, clamp(puddle * 1.2 + w * 0.5, 0.0, 1.0));
	// snow pushed to the edges (UV.x is metres across, 0 at centre)
	float edge = smoothstep(2.0, 0.0, (abs(UV.x) - 0.0) ) ;
	float zone0 = smoothstep(snow_zone.x - 40.0, snow_zone.x, UV.y) * (1.0 - smoothstep(snow_zone.y, snow_zone.y + 40.0, UV.y));
	// away from the snowy hairpin the art's road is dry: snow lies only in a ragged band along the edges
	float edge_band = smoothstep(half_width - 2.6, half_width - 0.4, abs(UV.x) + (texture(macro, wpos.xz * 0.09).r - 0.5) * 1.6);
	float sn = snow_edge * smoothstep(0.45, 0.75, texture(macro, wpos.xz * 0.05).r + abs(UV.x) * 0.08 - 0.25) * (1.0 - rub) * mix(mix(edge_band, 1.0, snow_outside), 1.0, zone0);
	// packed snow over the whole lane with darker wheel ruts (heavy snow cover only, as in the clear-day Stelvio art)
	float sp_lnd = abs(abs(UV.x) - half_width * 0.5);
	float sp_strk = texture(macro, vec2(UV.x * 0.7, UV.y * 0.015)).r;
	float sp_rut = clamp((1.0 - smoothstep(0.2, 0.75, abs(sp_lnd - 0.85))) * mix(0.8, 1.4, sp_strk), 0.0, 1.0);
	float sp_pn = texture(macro, wpos.xz * 0.11).r * 0.6 + texture(macro, wpos.xz * 0.37).r * 0.4;
	float zone = smoothstep(snow_zone.x - 40.0, snow_zone.x, UV.y) * (1.0 - smoothstep(snow_zone.y, snow_zone.y + 40.0, UV.y));
	float snow_lane = snow_edge * mix(snow_outside, 1.0, zone);
	float sp_pk = clamp((snow_lane - 0.5) * 2.2, 0.0, 1.0) * (1.0 - sp_rut * 0.97) * smoothstep(0.22, 0.62, sp_pn + 0.12) * 0.82;
	sn = max(sn, sp_pk);
	a = mix(a, vec3(0.68, 0.71, 0.77) * mix(0.84, 1.04, sp_pn), sn);
	// desert dust blown over the edges and in drifts across the lanes
	float dn = texture(macro, wpos.xz * 0.06).r * 0.65 + texture(macro, wpos.xz * 0.23).r * 0.35;
	float du = dust * clamp(smoothstep(half_width - 4.2, half_width + 0.1, abs(UV.x)) + smoothstep(0.62, 0.85, dn) * 0.1 + 0.02, 0.0, 1.0) * (1.0 - rub * 0.7) * (1.0 - wet * 0.6);
	a = mix(a, dust_col * mix(0.82, 1.12, dn), du);
	r = mix(r, 0.92, du);
	r = mix(r, 0.55, sn);
	// painted edge lines, start/finish line and grid boxes
	float ax = abs(UV.x);
	float edge_line = smoothstep(half_width - 0.62, half_width - 0.58, ax) * (1.0 - smoothstep(half_width - 0.32, half_width - 0.28, ax));
	float ds = mod(UV.y - start_s + lap_len * 0.5, lap_len) - lap_len * 0.5;
	float sf = (1.0 - smoothstep(0.4, 0.45, abs(ds))) * step(ax, half_width - 0.6);
	float chk = mod(floor(UV.x * 2.0) + floor(UV.y * 2.0), 2.0);
	// grid slots: 2 columns, 8 m apart, staggered 
	float g = 0.0;
	for (int k = 0; k < 8; k++) {
		float side = (k % 2 == 0) ? -1.0 : 1.0;
		float gz = -8.0 - float(k) * 8.0;
		float cx = side * half_width * 0.42;
		vec2 q = vec2(UV.x - cx, ds - gz);
		float box = step(abs(q.x), 1.4) * step(abs(q.y), 2.6) * (1.0 - step(abs(q.x), 1.25) * step(q.y, 2.45));
		g = max(g, box);
	}
	float paint = max(edge_line, g);
	float wear = texture(macro, wpos.xz * 0.21).r;
	paint *= smoothstep(0.12, 0.35, wear + 0.2) * (1.0 - rub * 0.5);
	a = mix(a, vec3(0.82, 0.82, 0.8), paint);
	a = mix(a, mix(vec3(0.03), vec3(0.85), chk), sf);
	r = mix(r, 0.55 * (1.0 - wet * 0.8), max(paint, sf));
	ALBEDO = a;
	ROUGHNESS = r;
	SPECULAR = mix(0.32, 0.5, wet);  // dry asphalt keeps a soft sheen into the sun, not a white glare
	NORMAL_MAP = n;
	NORMAL_MAP_DEPTH = mix(1.0, 0.3, wet);
}
