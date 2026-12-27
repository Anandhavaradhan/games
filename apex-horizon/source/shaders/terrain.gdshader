shader_type spatial;
render_mode blend_mix, cull_back, depth_draw_opaque, diffuse_burley, specular_schlick_ggx;
// 4-layer splat terrain. COLOR = weights (r,g,b,a). Layer 1 (g) is projected biplanar (cliffs).
uniform sampler2D alb0 : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D nrm0 : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D alb1 : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D nrm1 : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D alb2 : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D nrm2 : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D alb3 : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D nrm3 : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D macro : filter_linear_mipmap, repeat_enable;
uniform vec4 scales = vec4(0.12, 0.05, 0.15, 0.1);
uniform vec4 rough = vec4(0.92, 0.85, 0.9, 0.6);
uniform vec3 tint0 = vec3(1.0);
uniform vec3 tint1 = vec3(1.0);
uniform vec3 tint2 = vec3(1.0);
uniform vec3 tint3 = vec3(1.0);
uniform float wetness = 0.0;
uniform float snow_cover = 0.0;
uniform float strata = 0.0;
// distant slopes read as unbroken forest canopy (the forest art's far hills)
uniform float canopy = 0.0;
uniform vec3 canopy_col = vec3(0.07, 0.1, 0.06);
// the forest floor lies in the redwoods' shade, broken by sun flecks (the forest art)
uniform float dapple = 0.0;
varying vec3 wpos;
varying vec3 wnrm;
void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	wnrm = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}
vec3 bp(sampler2D t, float s) {
	vec3 w = abs(wnrm); w = pow(w, vec3(4.0)); w /= (w.x + w.y + w.z);
	return texture(t, wpos.zy * s).rgb * w.x + texture(t, wpos.xz * s).rgb * w.y + texture(t, wpos.xy * s).rgb * w.z;
}
void fragment() {
	vec4 wt = COLOR;
	float m = texture(macro, wpos.xz * 0.0021).r;
	float m2 = texture(macro, wpos.xz * 0.013 + 0.37).r;
	// sharpen blends using height-ish noise
	wt = max(wt + (vec4(m2, 1.0 - m2, m, 1.0 - m) - 0.5) * 0.25 * wt, vec4(0.0));
	wt /= max(wt.r + wt.g + wt.b + wt.a, 0.001);
	vec2 uv = wpos.xz;
	vec3 a0 = mix(texture(alb0, uv * scales.x).rgb, texture(alb0, uv * scales.x * 0.21).rgb, 0.4) * tint0;
	vec3 a1 = bp(alb1, scales.y) * tint1;
	// layered rock: horizontal bands of lighter and darker stone on cliffs
	float band = 0.5 + 0.5 * sin(wpos.y * 0.62 + m * 7.0) * sin(wpos.y * 0.11 + 1.3);
	a1 *= mix(vec3(1.0), mix(vec3(0.72, 0.66, 0.62), vec3(1.18, 1.1, 1.02), band), strata);
	vec3 a2 = texture(alb2, uv * scales.z).rgb * tint2;
	vec3 a3 = mix(texture(alb3, uv * scales.w).rgb, texture(alb3, uv * scales.w * 0.23).rgb, 0.35) * tint3;
	vec3 n0 = texture(nrm0, uv * scales.x).rgb;
	vec3 n1 = bp(nrm1, scales.y);
	vec3 n2 = texture(nrm2, uv * scales.z).rgb;
	vec3 n3 = texture(nrm3, uv * scales.w).rgb;
	vec3 alb = a0 * wt.r + a1 * wt.g + a2 * wt.b + a3 * wt.a;
	vec3 nm = n0 * wt.r + n1 * wt.g + n2 * wt.b + n3 * wt.a;
	float r = dot(rough, wt);
	alb *= mix(0.82, 1.12, m);
	float cano = 0.0;
	if (canopy > 0.0) {
		float cd = smoothstep(70.0, 280.0, distance(wpos, CAMERA_POSITION_WORLD));
		cano = cd * canopy;
		alb = mix(alb, canopy_col * mix(0.7, 1.3, m2) * mix(0.85, 1.15, m), cano);
	}
	if (dapple > 0.0) {
		float d = texture(macro, wpos.xz * 0.045 + 0.11).r * 0.6 + texture(macro, wpos.xz * 0.15 + 0.53).r * 0.4;
		float fleck = smoothstep(0.5, 0.6, d);
		float under = clamp(wt.b + wt.a * 0.5 + wt.g, 0.0, 1.0);
		alb *= mix(1.0, mix(0.4, 1.05, fleck), dapple * under);
	}
	// snow dusting on flat ground (blizzard)
	float up = clamp(wnrm.y, 0.0, 1.0);
	float sn = smoothstep(0.6, 0.9, up) * snow_cover * smoothstep(0.2, 0.6, m2 + snow_cover * 0.6);
	alb = mix(alb, vec3(0.9, 0.92, 0.96), sn);
	r = mix(r, 0.6, sn);
	// wet darkening
	float wet = wetness * (1.0 - sn) * (0.6 + 0.4 * up);
	// soaked ground darkens and gets a soft sheen; it never turns mirror-like (that read as ice)
	alb *= mix(1.0, 0.62, wet);
	r = mix(r, max(r * 0.85, 0.7), wet);
	// a canopy seen from afar is matt: no glints off the ground texture's fine relief
	SPECULAR = mix(0.5, 0.35, wet) * (1.0 - 0.9 * cano);
	ALBEDO = alb;
	ROUGHNESS = mix(r, 1.0, cano);
	NORMAL_MAP = mix(nm, vec3(0.5, 0.5, 1.0), max(sn * 0.7, cano));
	NORMAL_MAP_DEPTH = mix(1.2, 0.8, wetness);
}
