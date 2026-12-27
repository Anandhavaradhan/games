shader_type spatial;
render_mode blend_mix, cull_disabled, diffuse_burley, specular_schlick_ggx;
// Wire mesh in the intakes: six-sided cells worked out from the place on the car, dark holes between bright wires. It fades to its mean tone before it can shimmer.
uniform float cell = 0.016;
uniform vec3 wire : source_color = vec3(0.16, 0.16, 0.165);
uniform vec3 hole : source_color = vec3(0.012);
varying vec3 lp; varying vec3 ln;
void vertex() { lp = VERTEX; ln = NORMAL; }
float hex(vec2 p) { p = abs(p); return max(dot(p, vec2(0.5, 0.8660254)), p.x); }
void fragment() {
	vec2 p = (abs(ln.y) > 0.75 ? lp.xz : lp.xy) / cell; vec2 r = vec2(1.0, 1.7320508); vec2 a = mod(p, r) - r * 0.5; vec2 b = mod(p - r * 0.5, r) - r * 0.5; vec2 g = dot(a, a) < dot(b, b) ? a : b;
	float d = 0.5 - hex(g); float w = fwidth(d) + 1e-5; float k = 1.0 - smoothstep(0.10 - w, 0.10 + w, d); float far = smoothstep(0.25, 0.8, w); k = mix(k, 0.36, far);
	ALBEDO = mix(hole, wire, k); ROUGHNESS = mix(0.9, 0.42, k); METALLIC = 0.5 * k; SPECULAR = 0.4 * k; vec2 t = normalize(g + 1e-5) * k * (1.0 - far) * smoothstep(0.10, 0.03, d);
	NORMAL = normalize(NORMAL + (VIEW_MATRIX * vec4(t.x, t.y, 0.0, 0.0)).xyz * 0.5); AO = mix(0.35, 1.0, k); AO_LIGHT_AFFECT = 0.6;
}
