shader_type spatial;
render_mode blend_mul, depth_draw_never, cull_disabled, unshaded, shadows_disabled, fog_disabled;
// rubber left on the road by a sliding tyre: strips that darken what is under them
varying float v_k;
void vertex() {
	v_k = INSTANCE_CUSTOM.x;
	vec4 p = MODELVIEW_MATRIX * vec4(VERTEX, 1.0);
	POSITION = PROJECTION_MATRIX * vec4(p.xyz * 0.9965, 1.0);
}
void fragment() {
	float e = smoothstep(0.0, 0.18, UV.x) * smoothstep(1.0, 0.82, UV.x);
	float rib = 0.82 + 0.18 * smoothstep(0.25, 0.75, abs(fract(UV.x * 4.0) - 0.5) * 2.0);
	float a = v_k * e * rib;
	ALBEDO = mix(vec3(1.0), vec3(0.34, 0.33, 0.33), a);
}
