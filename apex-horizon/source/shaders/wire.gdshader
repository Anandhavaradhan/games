shader_type spatial;
render_mode blend_mix, cull_disabled, depth_draw_never, shadows_disabled;
// Chain-link mesh of the catch fences. UV in metres. Thins to an even veil where the wires are finer than a pixel.
uniform float cell = 0.075;
uniform float wire = 0.0042;
uniform vec3 col : source_color = vec3(0.36, 0.37, 0.38);
void fragment() {
	vec2 p = vec2(UV.x + UV.y, UV.x - UV.y) / cell; vec2 fw = fwidth(p) + 1e-5; vec2 d = abs(fract(p - 0.5) - 0.5); float w = wire / cell * 0.7071 * 2.0;
	vec2 a = clamp((w * 0.5 + fw * 0.5 - d) / fw, 0.0, 1.0); float k = max(a.x, a.y); float avg = 1.0 - (1.0 - w) * (1.0 - w); k = mix(k, avg, smoothstep(0.4, 0.9, max(fw.x, fw.y)));
	float cd = abs(fract(UV.y / 0.62 + 0.3) - 0.5) * 0.62; float cw = fwidth(UV.y) + 1e-5; k = max(k, clamp((0.009 + cw * 0.5 - cd) / cw, 0.0, 1.0) * clamp(0.018 / cw, 0.15, 1.0));
	ALBEDO = col; METALLIC = 0.4; ROUGHNESS = 0.55; ALPHA = k;
}
