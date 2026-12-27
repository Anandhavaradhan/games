shader_type spatial;
render_mode blend_mix, cull_disabled, diffuse_lambert_wrap, specular_disabled;
// Vertex-coloured foliage with wind sway. COLOR.a = sway weight.
uniform sampler2D tex : source_color, filter_linear_mipmap, repeat_enable;
uniform vec3 tint = vec3(1.0);
uniform float wind = 0.3;
uniform float snow = 0.0;
uniform float alpha_cut = 0.0;
void vertex() {
	vec3 w = (MODEL_MATRIX * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
	float s = sin(TIME * 1.3 + w.x * 0.11 + w.z * 0.07) * wind * COLOR.a;
	VERTEX.x += s * VERTEX.y * 0.02;
	VERTEX.z += s * VERTEX.y * 0.012;
}
void fragment() {
	vec4 t = texture(tex, UV);
	vec3 c = COLOR.rgb * t.rgb * tint;
	float up = clamp(dot(NORMAL, (VIEW_MATRIX * vec4(0.0, 1.0, 0.0, 0.0)).xyz), 0.0, 1.0);
	c = mix(c, vec3(0.88, 0.9, 0.95), snow * smoothstep(0.3, 0.8, up));
	ALBEDO = c;
	ROUGHNESS = 0.85;
	BACKLIGHT = c * 0.35;
	if (alpha_cut > 0.0 && t.a < alpha_cut) discard;
}
