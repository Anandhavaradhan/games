// Car body: paint or carbon under clear coat, with glass, black openings, second colour and panel joints read from flat plans
// (side, top, front, rear) projected on the shape. Drawn by tools/cars2.
uniform sampler2D plan : filter_linear_mipmap_anisotropic, repeat_disable;
uniform sampler2D weave : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform vec3 c_base : source_color = vec3(0.03);
uniform vec3 c_acc : source_color = vec3(0.9);
uniform vec3 c_glass : source_color = vec3(0.012, 0.014, 0.017);
uniform float metal = 0.4;
uniform float rough = 0.32;
uniform float coat = 1.0;
uniform float carbon = 0.0;       // body in bare carbon
uniform float acc_carbon = 0.0;   // second colour is bare carbon
uniform float acc_metal = 0.2;
uniform float flake = 0.0;
uniform float dirt = 0.0;
uniform float lamp_red = 0.25;
uniform vec3 dirt_col : source_color = vec3(0.35, 0.25, 0.18);
varying vec3 lp; varying vec3 ln;
void vertex() { lp = VERTEX; ln = NORMAL; }
const vec2 AT = vec2(4096.0, 2048.0); const float PX = 640.0;
vec4 pick(vec2 o, float u, float v) { return texture(plan, (o + vec2(u, v) * PX) / AT); }
vec3 cloth(vec3 p, vec3 n) {
	vec3 w = pow(abs(n), vec3(8.0)); w /= w.x + w.y + w.z; p *= 11.0;
	return texture(weave, p.zy).rgb * w.x + texture(weave, p.xz).rgb * w.y + texture(weave, p.xy).rgb * w.z;
}
void fragment() {
	vec3 n = normalize(ln); float ax = abs(lp.x); float az = lp.z + 2.5;
	vec4 sd = pick(vec2(0.0, 0.0), az, 1.5 - lp.y); vec4 tp = pick(vec2(0.0, 960.0), az, ax);
	vec4 fr = pick(vec2(3240.0, 0.0), ax, 1.5 - lp.y); vec4 re = pick(vec2(3240.0, 970.0), ax, 1.5 - lp.y);
	float ws = smoothstep(0.30, 0.36, abs(n.x)); float wt = smoothstep(0.10, 0.16, n.y);
	float wf = smoothstep(0.20, 0.28, -n.z) * step(lp.z, 0.0); float wr = smoothstep(0.20, 0.28, n.z) * step(0.0, lp.z);
	vec4 m = max(max(sd * ws, tp * wt), max(fr * wf, re * wr));
#ifdef SEE
	float cg = max(sd.r * ws, tp.r * wt) * (1.0 - smoothstep(0.3, 0.7, COLOR.g));
	if (cg > 0.5) discard;
#endif
	float gl = smoothstep(0.42, 0.58, m.r) * (1.0 - smoothstep(0.3, 0.7, COLOR.g)); float bk = max(smoothstep(0.42, 0.58, m.g), smoothstep(0.3, 0.7, COLOR.g)); float ac = smoothstep(0.42, 0.58, m.b); float li = m.a;
	float cb = mix(carbon, acc_carbon, ac);
	vec3 w = cloth(lp, n); float wl = dot(w, vec3(0.33)) / 0.0041;
	vec3 a = mix(c_base, c_acc, ac); a = mix(a, a * (0.15 + 0.95 * wl), cb);
	float mt = mix(metal, acc_metal, ac); float ro = mix(rough, mix(rough, 0.42, acc_carbon), ac);
	float edge = pow(1.0 - clamp(dot(NORMAL, VIEW), 0.0, 1.0), 2.0);
	a *= 1.0 + flake * (edge * 0.6 - 0.15);
	a = mix(a, c_glass, gl); mt = mix(mt, 0.0, gl); ro = mix(ro, 0.03, gl);
	// lamp covers: red behind the rear ones, a reflector behind the front ones
	float rl = smoothstep(0.42, 0.58, re.r * wr) * gl; float hl = smoothstep(0.42, 0.58, fr.r * wf) * gl * (1.0 - step(0.9, lp.y));
	a = mix(a, vec3(0.16, 0.002, 0.003) * (0.55 + 0.45 * step(0.5, fract(lp.x * 60.0))), rl); ro = mix(ro, 0.08, rl);
	float cr = length((fract(vec2(ax * 11.0 + 0.1, lp.y * 15.0)) - 0.5) * vec2(1.0, 0.8)); float ring = smoothstep(0.24, 0.28, cr) * (1.0 - smoothstep(0.32, 0.36, cr)); float eye = 1.0 - smoothstep(0.10, 0.22, cr); float slat = smoothstep(0.6, 0.95, abs(fract(lp.y * 38.0 + ax * 9.0) * 2.0 - 1.0)); // small projectors in a dark housing
	a = mix(a, vec3(0.030, 0.032, 0.035) + vec3(0.05) * ring + vec3(0.50, 0.53, 0.57) * eye + vec3(0.09) * slat, hl * 0.9); mt = mix(mt, 0.7, hl * 0.8); ro = mix(ro, 0.14, hl);
	a = mix(a, vec3(0.012), bk); mt = mix(mt, 0.0, bk); ro = mix(ro, 0.75, bk);
	a *= 1.0 - 0.86 * li; ro = mix(ro, 0.8, li * (1.0 - gl));
	float d = dirt * smoothstep(0.75, 0.15, lp.y) * (0.5 + 0.4 * wl) * (1.0 - gl * 0.6) * (1.0 - bk * 0.8);
	a = mix(a, dirt_col, clamp(d, 0.0, 0.85)); ro = mix(ro, 0.9, clamp(d, 0.0, 1.0)); mt *= 1.0 - clamp(d, 0.0, 1.0);
	ALBEDO = a; METALLIC = mt; ROUGHNESS = ro; SPECULAR = mix(0.5, 0.08, bk);
	CLEARCOAT = coat * (1.0 - bk) * (1.0 - li) * (1.0 - clamp(d, 0.0, 1.0)) * (1.0 - 0.85 * gl); CLEARCOAT_ROUGHNESS = 0.04;
	EMISSION = vec3(0.30, 0.0, 0.0) * rl * lamp_red;
	AO = mix(0.12, 1.0, COLOR.a); AO_LIGHT_AFFECT = 0.55;
#ifdef SEE
	if (!FRONT_FACING) { NORMAL = -NORMAL; ALBEDO = vec3(0.02, 0.021, 0.022); METALLIC = 0.0; ROUGHNESS = 0.85; CLEARCOAT = 0.0; EMISSION = vec3(0.0); AO = 0.55; } // the lining
#endif
}
