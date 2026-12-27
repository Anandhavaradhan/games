shader_type spatial;
render_mode blend_mix, cull_back, depth_draw_never, diffuse_burley, specular_schlick_ggx;
// Tinted cabin glass on the window areas of the body's plans.
uniform sampler2D plan : filter_linear_mipmap_anisotropic, repeat_disable;
uniform vec3 tint : source_color = vec3(0.012, 0.015, 0.018);
uniform float dark = 0.42;
varying vec3 lp; varying vec3 ln;
void vertex() { lp = VERTEX; ln = NORMAL; }
const vec2 AT = vec2(4096.0, 2048.0); const float PX = 640.0;
void fragment() {
	vec3 n = normalize(ln); float ax = abs(lp.x); float az = lp.z + 2.5;
	vec4 sd = texture(plan, vec2(az, 1.5 - lp.y) * PX / AT); vec4 tp = texture(plan, (vec2(0.0, 960.0) + vec2(az, ax) * PX) / AT);
	float cg = max(sd.r * smoothstep(0.30, 0.36, abs(n.x)), tp.r * smoothstep(0.10, 0.16, n.y)) * (1.0 - smoothstep(0.3, 0.7, COLOR.g));
	if (cg <= 0.5) discard;
	float f = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 4.0); float band = smoothstep(0.98, 1.0, lp.y / 1.0) * 0.0;
	float li = max(sd.a, tp.a); // panel lines and wiper marks stay solid
	ALBEDO = tint; METALLIC = 0.0; ROUGHNESS = 0.03; SPECULAR = 0.7; ALPHA = clamp(dark + 0.6 * f + li * 0.5 + band, 0.0, 0.97);
}
