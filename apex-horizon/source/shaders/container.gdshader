shader_type spatial;
render_mode blend_mix, cull_back, diffuse_burley, specular_schlick_ggx;
// Shipping containers drawn on plain boxes: pressed steel walls, frame, door gear, rust and washed-out paint. COLOR = paint.
uniform sampler2D macro : filter_linear_mipmap, repeat_enable;
uniform vec3 half_size = vec3(6.0, 1.275, 1.2);
uniform float wetness = 0.0;
varying vec3 p; varying vec3 n0; varying vec3 id; varying vec3 paint; varying vec3 wt; varying vec3 wn;
void vertex() { p = VERTEX; n0 = NORMAL; id = (MODEL_MATRIX * vec4(0.0, 0.0, 0.0, 1.0)).xyz; paint = COLOR.rgb; wn = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz); wt = normalize((MODEL_MATRIX * vec4(abs(NORMAL.x) > 0.5 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), 0.0)).xyz); }
void fragment() {
	vec3 a = abs(n0); float along = a.z > 0.5 || a.y > 0.5 ? p.x : p.z; float L = a.z > 0.5 || a.y > 0.5 ? half_size.x : half_size.z; float up = a.y > 0.5 ? p.z : p.y; float H = a.y > 0.5 ? half_size.z : half_size.y;
	float rail = max(smoothstep(H - 0.17, H - 0.14, abs(up)), smoothstep(L - 0.17, L - 0.14, abs(along)));
	float fw = fwidth(along); float vis = (1.0 - smoothstep(0.05, 0.16, fw)) * (1.0 - rail); float ph = along / 0.278 * TAU; float door = a.x > 0.5 ? 1.0 : 0.0;
	float wave = clamp(sin(ph) * 1.8, -1.0, 1.0); float slope = (abs(sin(ph)) < 0.55 ? cos(ph) : 0.0) * 0.75 * vis * (1.0 - door);
	float h1 = fract(sin(dot(id, vec3(12.98, 78.2, 37.7))) * 43758.5); vec2 q = vec2(along, up) + h1 * 31.0;
	float m = texture(macro, q * 0.13).r; float st = texture(macro, vec2(q.x * 0.55, q.y * 0.05)).r; float f = texture(macro, q * 0.9).r;
	float l = dot(paint, vec3(0.3, 0.59, 0.11)); vec3 c = mix(paint, vec3(l) * 1.25, 0.16 + 0.34 * h1) * (0.78 + 0.45 * m); c *= mix(1.0, 0.86 + 0.14 * wave, vis * (1.0 - door)); c *= 1.0 - 0.22 * rail;
	if (door > 0.5) { float bar = smoothstep(0.035, 0.02, abs(abs(abs(p.z) - 0.55) - 0.28)) * (1.0 - rail); float gap = smoothstep(0.02, 0.008, abs(p.z)); c = mix(c, vec3(0.42), bar * 0.8); c *= 1.0 - 0.7 * gap; }
	float rust = smoothstep(0.60, 0.78, st * 0.6 + f * 0.4 + 0.10 * rail + 0.06 * h1); c = mix(c, vec3(0.16, 0.075, 0.04) * (0.7 + 0.6 * f), rust * 0.75); c *= 1.0 - 0.35 * smoothstep(0.55, 0.85, st);
	ALBEDO = c * mix(1.0, 0.72, wetness); ROUGHNESS = mix(mix(0.55, 0.85, rust), 0.3, wetness); SPECULAR = 0.4;
	NORMAL = normalize((VIEW_MATRIX * vec4(normalize(wn - wt * slope), 0.0)).xyz);
}
