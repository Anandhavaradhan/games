shader_type spatial;
render_mode blend_mix, cull_disabled, diffuse_burley, specular_schlick_ggx;
// Hot-dip galvanised crash barrier. UV = metres along and up the beam's face, COLOR.a = occlusion in the corrugation.
uniform sampler2D macro : filter_linear_mipmap, repeat_enable;
uniform sampler2D marks : filter_linear_mipmap_anisotropic, repeat_enable;
uniform vec3 col : source_color = vec3(0.7, 0.71, 0.72);
uniform vec3 dirt_col : source_color = vec3(0.42, 0.38, 0.32);
uniform float metal = 0.75;
uniform float bolts = 1.0;
uniform float wetness = 0.0;
uniform float snow_cover = 0.0;
varying vec3 wp; varying vec3 wn;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz); }
void fragment() {
	float panel = floor(UV.x / 4.0); float h = fract(sin(panel * 41.31) * 9341.77);
	float sp = texture(macro, UV * vec2(2.3, 3.1) + h).r; float m = texture(macro, UV * vec2(0.13, 0.5) + h).r;
	vec3 a = col * (0.82 + 0.26 * h) * (0.86 + 0.28 * sp);
	float r = 0.4 + 0.16 * sp + 0.12 * m; float me = metal;
	float jx = fract(UV.x / 4.0) * 4.0; float px = fwidth(UV.x);
	float seam = smoothstep(0.012 + px, 0.0, abs(jx - 0.16)) ; a *= 1.0 - 0.6 * seam;
	float st = texture(macro, vec2(UV.x * 1.7, UV.y * 0.12)).r;
	float d = clamp(smoothstep(0.5, 0.8, st) * 0.45 + smoothstep(0.55, 0.8, m) * 0.35 + (1.0 - COLOR.a) * 0.7, 0.0, 1.0);
	a = mix(a, dirt_col * 0.6, d * 0.75); r = mix(r, 0.85, d); me *= 1.0 - d * 0.8;
	float sc = texture(marks, vec2(UV.y * 0.9 + h, UV.x / 45.0)).r; a = mix(a, vec3(0.05), clamp(sc * 1.1, 0.0, 1.0) * 0.5); me *= 1.0 - sc * 0.5;
	if (bolts > 0.0) { vec2 q = vec2(fract(UV.x / 2.0) * 2.0 - 1.0, UV.y - 0.215); float b = smoothstep(0.026 + px, 0.026, length(q)); a = mix(a, vec3(0.3), b); a *= 1.0 - 0.6 * smoothstep(0.045, 0.028, length(q)) * (1.0 - b); }
	float sn = snow_cover * smoothstep(0.35, 0.8, wn.y); a = mix(a, vec3(0.84, 0.87, 0.93), sn); me *= 1.0 - sn; r = mix(r, 0.6, sn);
	a *= mix(1.0, 0.75, wetness);
	ALBEDO = a; METALLIC = me; ROUGHNESS = mix(r, 0.22, wetness * 0.7); SPECULAR = 0.5;
	AO = COLOR.a; AO_LIGHT_AFFECT = 0.3;
}
