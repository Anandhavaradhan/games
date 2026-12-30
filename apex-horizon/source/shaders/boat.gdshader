shader_type spatial;
render_mode blend_mix, cull_back, diffuse_burley, specular_schlick_ggx;
// Yachts and motor boats: one material for polished white hulls, tinted glass, teak and steel. COLOR = brightness, glass, teak, occlusion; INSTANCE_CUSTOM.r changes the hull stripe.
uniform sampler2D macro : filter_linear_mipmap, repeat_enable;
uniform float night = 0.0;
varying vec3 p; varying float ic; varying vec3 wp;
void vertex() { p = VERTEX; ic = INSTANCE_CUSTOM.r; wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	float gl = smoothstep(0.4, 0.6, COLOR.g); float tk = smoothstep(0.4, 0.6, COLOR.b); float m = texture(macro, UV * 0.13 + ic).r;
	vec3 a = mix(vec3(0.03, 0.032, 0.036), vec3(0.83, 0.83, 0.82), pow(COLOR.r, 1.8));
	float plank = UV.x * 9.0; float fw = fwidth(plank); float seam = smoothstep(0.10 + fw, 0.04, abs(fract(plank) - 0.5) * 2.0 * -1.0 + 1.0) * (1.0 - smoothstep(0.3, 0.9, fw));
	vec3 teak = vec3(0.36, 0.215, 0.115) * (0.75 + 0.5 * texture(macro, vec2(floor(plank) * 0.17, UV.y * 0.11)).r) * (1.0 - 0.6 * seam);
	a = mix(a, teak, tk); a = mix(a, vec3(0.012, 0.015, 0.02), gl);
	ALBEDO = a * mix(0.55, 1.0, COLOR.a) * (0.94 + 0.12 * m); METALLIC = 0.0;
	ROUGHNESS = mix(mix(mix(0.5, 0.2, COLOR.r), 0.75, tk), 0.05, gl); SPECULAR = mix(0.5, 0.45, gl);
	EMISSION = vec3(1.0, 0.72, 0.42) * gl * night * 0.22 * step(0.62, fract(sin(floor(UV.x * 0.45 + ic * 17.0) * 41.3 + ic * 91.0) * 437.5));
	AO = COLOR.a; AO_LIGHT_AFFECT = 0.3;
}
