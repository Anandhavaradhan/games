shader_type spatial;
render_mode blend_mix, cull_back, diffuse_burley, specular_schlick_ggx;
// Snow thrown up by the plough: broken clods on the face, softer drifted snow on top, a little road grit low down.
uniform sampler2D alb : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D nrm : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D macro : filter_linear_mipmap, repeat_enable;
uniform float wetness = 0.0;
varying vec3 wp; varying vec3 wn;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz); }
vec3 un(vec4 t) { vec2 q = t.xy * 2.0 - 1.0; return vec3(q, sqrt(max(1.0 - dot(q, q), 0.0))); }
float h3(vec3 p) { p = fract(p * vec3(443.897, 441.423, 437.195)); p += dot(p, p.yzx + 19.19); return fract((p.x + p.y) * p.z); }
void fragment() {
	vec3 N = normalize(wn); vec3 w = pow(abs(N), vec3(5.0)); w /= w.x + w.y + w.z; float dist = length(VERTEX);
	float m = texture(macro, wp.xz * 0.11).r; float m2 = texture(macro, wp.xz * 0.47 + wp.y * 0.2).r;
	float rough_part = clamp(smoothstep(0.99, 0.86, N.y) * 0.75 + smoothstep(0.50, 0.68, m2 * 0.6 + m * 0.4) * 0.55, 0.08, 1.0);
	vec3 a = vec3(0.0); vec3 d = vec3(0.0);
	for (int k = 0; k < 2; k++) {
		float s = k == 0 ? 0.62 : 1.9; float g = k == 0 ? 0.62 : 0.38;
		vec3 q = wp * s + (k == 0 ? vec3(0.0) : vec3(0.37, 0.61, 0.13));
		a += g * (texture(alb, q.zy).rgb * w.x + texture(alb, q.xz).rgb * w.y + texture(alb, q.xy).rgb * w.z);
		vec3 tx = un(texture(nrm, q.zy)), ty = un(texture(nrm, q.xz)), tz = un(texture(nrm, q.xy)); float f = (k == 0 ? 1.1 : 0.7 * (1.0 - smoothstep(12.0, 40.0, dist)));
		d += f * (vec3(0.0, -tx.y, tx.x) * w.x + vec3(ty.x, 0.0, -ty.y) * w.y + vec3(tz.x, -tz.y, 0.0) * w.z);
	}
	a = mix(vec3(0.83, 0.85, 0.88), a * vec3(1.10, 1.115, 1.13), rough_part * 0.9);
	d *= rough_part * (1.0 - 0.6 * smoothstep(40.0, 160.0, dist));
	float grit = smoothstep(0.55, 0.80, m2 + 0.25 * COLOR.g) * COLOR.g; a = mix(a, a * vec3(0.74, 0.70, 0.66), grit * 0.55);
	float sp = step(0.9965, h3(floor(wp * 260.0))) * (1.0 - smoothstep(3.0, 14.0, dist));
	ALBEDO = clamp(a, 0.0, 0.95) * mix(vec3(0.62, 0.68, 0.78), vec3(1.0), COLOR.a) * mix(1.0, 0.8, wetness);
	NORMAL = normalize((VIEW_MATRIX * vec4(normalize(N + d), 0.0)).xyz);
	ROUGHNESS = mix(mix(0.86, 0.35, sp), 0.55, wetness); SPECULAR = 0.35 + 0.5 * sp; METALLIC = 0.0;
	BACKLIGHT = vec3(0.10, 0.13, 0.17);
}
