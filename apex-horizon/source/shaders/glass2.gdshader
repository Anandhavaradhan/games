shader_type spatial;
render_mode blend_mix, cull_back, diffuse_burley, specular_schlick_ggx;
// Windows of the harbour city: coated panes that mirror the sky, each hung a hair out of true, with rooms and blinds behind them.
// UV in metres along and up the wall. INSTANCE_CUSTOM = (tone, seed, -, -).
uniform vec2 pane = vec2(1.6, 4.0);
uniform vec2 frame = vec2(0.035, 0.05);
uniform vec3 mirror : source_color = vec3(0.55, 0.64, 0.68);
uniform vec3 frame_col : source_color = vec3(0.62, 0.64, 0.66);
uniform float coat = 0.62;     // how much of the sky the coating throws back
uniform float blinds = 0.35;
uniform float room = 5.0;
uniform float lit_share = 0.3;
uniform float night = 0.0;
uniform float day = 1.0;
uniform float wetness = 0.0;
varying vec3 wp; varying vec3 wn; varying float seed; varying float tone;
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz); seed = INSTANCE_CUSTOM.g; tone = INSTANCE_CUSTOM.r; }
void fragment() {
	vec3 N = normalize(wn); vec3 T = normalize(vec3(N.z, 0.0, -N.x) + vec3(1e-5, 0.0, 0.0)); vec3 V = normalize(wp - CAMERA_POSITION_WORLD);
	vec2 g = UV / pane; vec2 id = floor(g); vec2 f = fract(g); vec2 fw = fwidth(UV) + 1e-4; float far = smoothstep(0.14, 0.5, max(fw.x / pane.x, fw.y / pane.y));
	vec2 e = min(f, 1.0 - f) * pane; vec2 fr = 1.0 - smoothstep(frame - fw * 0.5, frame + fw * 0.5, e); float fl = clamp(max(fr.x * min(1.0, frame.x * 2.0 / fw.x), fr.y * min(1.0, frame.y * 2.0 / fw.y)), 0.0, 1.0);
	fl = mix(fl, clamp(frame.x * 2.0 / pane.x + frame.y * 2.0 / pane.y, 0.0, 1.0), far);
	float r1 = h(id + seed * 37.0), r2 = h(id * 1.31 + seed * 11.0 + 3.7), r3 = h(id * 0.77 + 9.1 + seed);
	// a room behind each pair of panes: hit its back wall, sides, floor or ceiling
	vec2 rs = vec2(pane.x * 2.0, pane.y); vec2 rid = floor(UV / rs); vec2 q = fract(UV / rs) * rs; vec3 d = vec3(dot(V, T), V.y, max(-dot(V, N), 0.02));
	vec3 t = vec3(((d.x > 0.0 ? rs.x : 0.0) - q.x) / (abs(d.x) < 1e-3 ? 1e-3 : d.x), ((d.y > 0.0 ? rs.y : 0.0) - q.y) / (abs(d.y) < 1e-3 ? 1e-3 : d.y), room / d.z); float tm = min(t.x, min(t.y, t.z));
	vec3 c = tm == t.y ? (d.y > 0.0 ? vec3(0.55) : vec3(0.16, 0.14, 0.12)) : (tm == t.z ? vec3(0.34, 0.33, 0.30) * (0.6 + 0.7 * h(rid + 5.0)) : vec3(0.40, 0.38, 0.35)); float depth = clamp(d.z * tm / room, 0.0, 1.0);
	float rl = h(rid * 1.7 + seed * 91.0 + 0.3); vec3 lamp = mix(vec3(1.0, 0.72, 0.42), vec3(0.85, 0.92, 1.0), step(0.6, h(rid + 21.0)));
	vec3 inside = c * mix(0.34, 0.05, depth) * day + c * lamp * step(1.0 - lit_share, rl) * (night * 2.7 + 0.03 * day);
	inside = mix(inside, vec3(0.05) * day + lamp * lit_share * night * 0.7, far);
	// blinds drawn part of the way down
	float bl = r1 < blinds ? smoothstep(0.0, 0.02, f.y - (1.0 - r2 * 0.95)) : 0.0; bl = mix(bl, blinds * 0.45, far); vec3 bc = vec3(0.34, 0.33, 0.30) * (0.7 + 0.4 * r3) * mix(0.86 + 0.14 * step(0.5, fract(UV.y * 12.0)), 0.93, smoothstep(0.02, 0.06, fw.y));
	inside = mix(inside, bc * (0.42 * day + 0.3 * night * step(1.0 - lit_share, rl)), bl);
	vec3 frc = frame_col * (0.8 + 0.4 * tone);
	ALBEDO = mix(mirror * coat * (0.9 + 0.2 * mix(r3, 0.5, far)), frc, fl);
	METALLIC = mix(1.0, 0.35, fl); ROUGHNESS = mix(0.045 + 0.04 * r2, 0.45, fl); SPECULAR = 0.6;
	vec2 w = (vec2(r1, r2) - 0.5) * 0.018 + 0.006 * vec2(sin(f.x * 6.28 + r3 * 6.0), sin(f.y * 6.28 + r1 * 6.0)); w *= 1.0 - far;
	NORMAL = normalize((VIEW_MATRIX * vec4(normalize(N + (T * w.x + vec3(0.0, 1.0, 0.0) * w.y) * (1.0 - fl)), 0.0)).xyz);
	EMISSION = inside * (1.0 - fl) * (1.0 - coat * 0.7);
	AO = mix(COLOR.a, 1.0, 0.3); AO_LIGHT_AFFECT = 0.1;
}
