shader_type spatial;
render_mode blend_mix, cull_back, diffuse_burley, specular_schlick_ggx;
// Parapets, plant, frames and other small parts of the photographed buildings: COLOR = brightness, -, -, occlusion.
uniform sampler2D macro : filter_linear_mipmap, repeat_enable;
uniform float wetness = 0.0;
varying vec3 wp;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	float m = texture(macro, wp.xz * 0.11 + wp.y * 0.07).r; float st = texture(macro, vec2((wp.x + wp.z) * 0.9, wp.y * 0.06)).r;
	float t = COLOR.r; vec3 a = mix(vec3(0.022, 0.024, 0.027), vec3(0.60, 0.595, 0.575), pow(t, 1.9));
	a *= (0.86 + 0.24 * m) * mix(1.0, 0.74, smoothstep(0.52, 0.8, st) * 0.7) * mix(0.78, 1.0, COLOR.a);
	ALBEDO = a * mix(1.0, 0.75, wetness); METALLIC = 0.0; ROUGHNESS = mix(mix(0.5, 0.78, m), 0.35, wetness); SPECULAR = 0.4;
	AO = COLOR.a; AO_LIGHT_AFFECT = 0.25;
}
