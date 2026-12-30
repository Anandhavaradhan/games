shader_type spatial;
render_mode blend_mix, cull_back, diffuse_burley, specular_schlick_ggx;
// Parked cars, vans, lorries and marquees: COLOR = brightness of the paint, glass, bare part (tyres, trim, canvas keep their own grey), occlusion. INSTANCE_CUSTOM.r picks the paint.
uniform sampler2D macro : filter_linear_mipmap, repeat_enable;
uniform float white = 0.0; // 1 = everything keeps white paint (lorries, tents)
uniform float wetness = 0.0;
varying float ic; varying vec3 wp;
void vertex() { ic = INSTANCE_CUSTOM.r; wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
vec3 pick(float k) {
	// what stands in a real street: white, silver, greys and black first, then blue, red, sand and dark green
	if (k < 0.24) return vec3(0.72, 0.72, 0.71); if (k < 0.40) return vec3(0.36, 0.37, 0.385); if (k < 0.58) return vec3(0.12, 0.125, 0.135); if (k < 0.72) return vec3(0.018, 0.019, 0.022);
	if (k < 0.82) return vec3(0.025, 0.07, 0.19); if (k < 0.90) return vec3(0.33, 0.022, 0.02); if (k < 0.95) return vec3(0.34, 0.29, 0.21); return vec3(0.03, 0.085, 0.06);
}
void fragment() {
	float gl = smoothstep(0.4, 0.6, COLOR.g); float ba = smoothstep(0.4, 0.6, COLOR.b); float m = texture(macro, wp.xz * 0.21 + wp.y * 0.3).r;
	vec3 grey = mix(vec3(0.012), vec3(0.82), pow(COLOR.r, 1.8)); vec3 paint = mix(pick(ic), vec3(0.78), white) * mix(0.4, 1.0, COLOR.r);
	vec3 a = mix(mix(paint, grey, ba), vec3(0.012, 0.015, 0.018), gl);
	ALBEDO = a * mix(0.5, 1.0, COLOR.a) * (0.92 + 0.16 * m); METALLIC = 0.0; ROUGHNESS = mix(mix(0.22, 0.75, ba), 0.05, gl); SPECULAR = mix(mix(0.5, 0.35, ba), 0.32, gl);
	AO = COLOR.a; AO_LIGHT_AFFECT = 0.35;
}
