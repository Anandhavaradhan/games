shader_type spatial;
render_mode blend_mix, cull_back, diffuse_burley, specular_schlick_ggx;
// City streets: UV = metres across (0 in the middle) and along; COLOR.r = half width / 20, COLOR.g = 1 on a street, 0 on a yard
uniform sampler2D alb : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D nrm : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D macro : filter_linear_mipmap, repeat_enable;
uniform float wetness = 0.0;
varying vec3 wp;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	float g = texture(alb, UV / 2.3).g / 0.214; float m = texture(macro, wp.xz * 0.012).r; float m2 = texture(macro, wp.xz * 0.11).r;
	vec3 a = vec3(0.115, 0.114, 0.113) * mix(0.8, 1.2, g * 0.5) * mix(0.72, 1.25, m) * mix(0.88, 1.1, m2);
	float hw = COLOR.r * 20.0; float px = fwidth(UV.x) + 0.01; float ax = abs(UV.x);
	float edge = smoothstep(0.07 + px, 0.07, abs(ax - (hw - 2.4))) * step(fract(UV.y / 6.0), 0.96); // parking bays' outer line
	float bay = smoothstep(0.06 + px, 0.06, abs(fract(UV.y / 5.6) * 5.6 - 0.1)) * step(hw - 2.4, ax);
	float mid = smoothstep(0.07 + px, 0.07, ax) * step(fract(UV.y / 9.0), 0.45);
	float p = max(max(edge, bay), mid) * COLOR.g * smoothstep(0.25, 0.55, m2 * 0.6 + g * 0.2 + 0.12);
	a = mix(a, vec3(0.62, 0.61, 0.58), p * 0.85);
	float oil = smoothstep(0.62, 0.8, texture(macro, wp.xz * 0.31).r); a *= 1.0 - 0.35 * oil;
	ALBEDO = a * mix(1.0, 0.45, wetness); ROUGHNESS = mix(0.86, 0.16 + 0.3 * m2, wetness); SPECULAR = mix(0.25, 0.5, wetness);
	NORMAL_MAP = texture(nrm, UV / 2.3).rgb; NORMAL_MAP_DEPTH = 0.5;
}
