shader_type spatial;
render_mode blend_mix, cull_back, diffuse_burley, specular_schlick_ggx;
// Bridges, tunnels, galleries and buildings. COLOR = tone, soot, growth, occlusion; UV = metres along and around the piece.
uniform sampler2D alb : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D nrm : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D rust : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D macro : filter_linear_mipmap, repeat_enable;
uniform vec3 tint : source_color = vec3(1.0);
uniform vec2 scale = vec2(3.0, 3.0);  // metres per tile, across and up
uniform bool use_uv = false;
uniform float bump = 1.0;
uniform float rough = 0.88;
uniform float metal = 0.0;
uniform float rusty = 0.0;
uniform vec3 rust_tint : source_color = vec3(1.0);
uniform float stains = 0.6;
uniform float joint = 0.0;            // metres between construction joints along UV.x
uniform float moss = 0.0;
uniform vec3 moss_col : source_color = vec3(0.29, 0.33, 0.15);
uniform float wetness = 0.0;
uniform float snow_cover = 0.0;
varying vec3 wp; varying vec3 wn;
void vertex() { wp = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; wn = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz); }
vec3 un(vec4 t) { vec2 q = t.xy * 2.0 - 1.0; return vec3(q, sqrt(max(1.0 - dot(q, q), 0.0))); }
float h1(float x) { return fract(sin(x * 91.17) * 43758.5); }
void fragment() {
	vec3 N = normalize(wn); vec3 w = pow(abs(N), vec3(6.0)); w /= w.x + w.y + w.z;
	vec3 a, n;
	// walls keep the texture upright whichever way they face
	vec2 side = vec2(dot(wp.xz, normalize(vec2(-N.z, N.x) + 1e-4)), -wp.y) / scale; vec2 flat_uv = wp.xz / scale.x;
	float up = smoothstep(0.55, 0.8, abs(N.y));
	if (use_uv) { side = vec2(UV.x, -UV.y) / scale; up = 0.0; }
	a = mix(texture(alb, side).rgb, texture(alb, flat_uv).rgb, up);
	vec3 T = normalize(vec3(-N.z, 0.0, N.x) + vec3(1e-4, 0.0, 0.0)); vec3 B = cross(T, N) * -1.0;
	vec3 ts = un(texture(nrm, side)), tf = un(texture(nrm, flat_uv));
	n = normalize(N + bump * (1.0 - 0.75 * smoothstep(25.0, 90.0, length(VERTEX))) * mix(T * ts.x + vec3(0.0, 1.0, 0.0) * ts.y, vec3(tf.x, 0.0, -tf.y), up));
	float m = texture(macro, wp.xz * 0.13 + wp.y * 0.09).r; float m2 = texture(macro, vec2(wp.x + wp.z, wp.y) * 0.55).r;
	float ao = COLOR.a;
	a *= tint * (0.84 + 0.32 * COLOR.r) * (0.86 + 0.28 * m);
	float r = rough;
	if (joint > 0.0) {
		float j = UV.x / joint; float d = min(fract(j), 1.0 - fract(j)) * joint; float fw = fwidth(UV.x);
		a *= 0.90 + 0.20 * h1(floor(j)); a *= 1.0 - 0.7 * smoothstep(0.014 + fw, 0.004, d) * clamp(0.03 / (fw + 0.001), 0.0, 1.0);
	}
	if (rusty > 0.0) {
		vec2 q = mix(vec2(wp.x + wp.z, -wp.y), wp.xz, up) / 1.7; vec3 rc = texture(rust, q).rgb;
		float k = smoothstep(0.02, -0.05, rc.b - rc.r * 0.62) ; k = clamp(max(k, smoothstep(0.62, 0.8, m2 + 0.25 * COLOR.g)) * smoothstep(1.02 - rusty, 1.25 - rusty, m * 0.7 + 0.55 * m2 + 0.25 * k), 0.0, 1.0);
		a = mix(a, rc * rust_tint * vec3(0.95, 0.72, 0.6), k); r = mix(r, 0.93, k);
		n = normalize(mix(n, N, 0.4));
	}
	// rain streaks, soot under ledges and in tunnels
	float st = texture(macro, vec2((wp.x + wp.z * 1.3) * 0.7, wp.y * 0.04)).r;
	a *= 1.0 - stains * 0.6 * smoothstep(0.48, 0.74, st) * (1.0 - up);
	a *= 1.0 - 0.78 * clamp(COLOR.g * (0.55 + 0.9 * m2), 0.0, 1.0);
	float g = moss * smoothstep(0.70, 0.48, m2 * 0.75 + (1.0 - m) * 0.45 + 0.42 - 0.62 * COLOR.b - 0.35 * max(N.y, 0.0));
	a = mix(a, moss_col * (0.6 + 1.0 * m2), clamp(g, 0.0, 0.95)); r = mix(r, 0.95, g);
	float sn = snow_cover * smoothstep(0.55, 0.85, N.y);
	a = mix(a, vec3(0.84, 0.87, 0.93), sn);
	a *= mix(1.0, 0.55, wetness * (1.0 - sn));
	ALBEDO = a * mix(0.55, 1.0, ao);
	METALLIC = metal * (1.0 - sn) ; ROUGHNESS = mix(r, r * 0.45, wetness); SPECULAR = 0.4;
	NORMAL = normalize((VIEW_MATRIX * vec4(mix(n, N, sn * 0.7), 0.0)).xyz);
	AO = ao; AO_LIGHT_AFFECT = 0.25;
}
