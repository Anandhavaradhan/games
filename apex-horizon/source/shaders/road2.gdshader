shader_type spatial;
render_mode blend_mix, cull_back, diffuse_burley, specular_schlick_ggx;
// Race-track asphalt: scanned chippings, drawn tyre rubber, paver seams, worn paint, dust, snow, rain.
// UV = metres across (0 at the centre) and along the lap. COLOR.r = racing line.
uniform sampler2D alb : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D nrm : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D marks : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D macro : filter_linear_mipmap, repeat_enable;
uniform sampler2D ripple : hint_normal, filter_linear_mipmap, repeat_enable;
uniform vec3 tint = vec3(0.42, 0.41, 0.4);
uniform float rubber = 0.75;
uniform float wetness = 0.0;
uniform float puddles = 1.0;
uniform float rain = 0.0;
uniform float snow_edge = 0.0;
uniform vec2 snow_zone = vec2(-1.0, 1e9);
uniform float snow_outside = 1.0;
uniform float dust = 0.0;
uniform vec3 dust_col : source_color = vec3(0.62, 0.42, 0.3);
uniform float covered = 0.0;
uniform float half_width = 6.0;
uniform float start_s = 0.0;
uniform float lap_len = 3000.0;
uniform vec3 line_col : source_color = vec3(0.86, 0.85, 0.82);
varying vec3 wpos;
void vertex() { wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	float dist = length(VERTEX);
	float ax = abs(UV.x);
	vec2 tuv = UV / 1.7;
	float a0 = texture(alb, tuv).g;
	float a1 = texture(alb, tuv.yx * 0.31 + 0.5).g;
	float grain = mix(a0, a1, 0.35 + 0.35 * smoothstep(12.0, 60.0, dist)) / 0.214; // linear mean of the graded scan
	vec3 n = texture(nrm, tuv).rgb;
	float m = texture(macro, wpos.xz * 0.0047).r;
	float m2 = texture(macro, wpos.xz * 0.043).r;
	float m3 = texture(macro, wpos.xz * 0.23).r;
	vec4 mk = texture(marks, vec2(UV.x / (half_width * 2.0) + 0.5, UV.y / 160.0));
	vec4 mk2 = texture(marks, vec2(0.5 - UV.x / (half_width * 2.0), UV.y / 187.0 + 0.4));
	grain = mix(grain, grain * grain, 0.45); // stones stand out from the binder
	grain = mix(1.0, grain, 0.74);
	vec3 a = tint * grain * mix(0.8, 1.16, m) * mix(0.9, 1.1, mk.g);
	a = mix(a, a * vec3(1.03, 1.0, 0.965), m2);
	a *= 0.93 + 0.14 * mk.a;
	// repair strips: whole sections of the lap were laid at different times
	float sect = fract(sin(floor(UV.y / 61.0 + 0.13) * 12.9898) * 43758.5453);
	a *= mix(0.9, 1.08, sect);
	float r = 0.86 - 0.1 * grain * 0.4;
	// rubber: a dark band on the racing line made of many overlapping streaks, single skids elsewhere
	float rub = clamp(COLOR.r * (0.55 + 0.6 * mk.a) + max(mk.r, mk2.r * 0.75) * (0.55 + 0.75 * COLOR.r), 0.0, 1.0) * rubber;
	a *= mix(vec3(1.0), vec3(0.30, 0.30, 0.31), rub * 0.97);
	r = mix(r, 0.62, rub * 0.6);
	a *= 1.0 - 0.6 * mk.b * (1.0 - rub * 0.5);
	// paint
	float edge_line = smoothstep(half_width - 0.56, half_width - 0.545, ax) * (1.0 - smoothstep(half_width - 0.375, half_width - 0.36, ax));
	float ds = mod(UV.y - start_s + lap_len * 0.5, lap_len) - lap_len * 0.5;
	float sf = (1.0 - smoothstep(0.4, 0.43, abs(ds))) * step(ax, half_width - 0.6);
	float chk = mod(floor(UV.x * 2.0) + floor(UV.y * 2.0), 2.0);
	float g = 0.0;
	if (ds < 0.0 && ds > -74.0) {
		for (int k = 0; k < 8; k++) {
			float side = (k % 2 == 0) ? -1.0 : 1.0;
			vec2 q = vec2(UV.x - side * half_width * 0.42, ds + 8.0 + float(k) * 8.0);
			g = max(g, step(abs(q.x), 1.4) * step(abs(q.y), 2.6) * (1.0 - step(abs(q.x), 1.28) * step(q.y, 2.48)));
		}
	}
	// paint sits on the stones and wears off them in patches; tyres grey it
	float left = smoothstep(0.2, 0.55, m3 * 0.7 + m2 * 0.3 + 0.32 - (grain - 1.0) * 0.1);
	float paint = max(max(edge_line, g) * left, sf * 0.96);
	vec3 pc = mix(line_col, mix(vec3(0.03), line_col, chk), step(0.01, sf) * (1.0 - step(0.01, max(edge_line, g))));
	a = mix(a, pc * (0.8 + 0.2 * grain) * mix(0.72, 1.0, m2) * (1.0 - rub * 0.45), paint);
	r = mix(r, 0.6, paint);
	n = mix(n, vec3(0.5, 0.5, 1.0), paint * 0.4);
	// dust and grit: thick against the edge with a ragged margin, thin drifts on the lanes, swept off the line
	float grit = texture(alb, UV * 1.3).g / 0.214;
	float reach = (texture(macro, UV * vec2(0.09, 0.021)).r - 0.5) * 2.6 + (m3 - 0.5) * 0.9;
	float du = smoothstep(half_width - 1.0, half_width + 0.15, ax + reach) * 0.9;
	du = max(du, smoothstep(0.55, 0.85, m2 * 0.6 + mk.g * 0.4 + 0.08) * 0.35 * (1.0 - COLOR.r));
	du = clamp(du * dust * (0.55 + 0.6 * smoothstep(1.25, 0.65, grit)), 0.0, 1.0) * (1.0 - rub * 0.75) * (1.0 - wetness * 0.6);
	du = max(du, smoothstep(half_width - 0.34, half_width - 0.04, ax + (m3 - 0.5) * 0.5 + (m2 - 0.5) * 0.3) * smoothstep(0.0, 0.3, dust) * (1.0 - wetness * 0.35)); // loose ground laps over the edge of the tarmac
	a = mix(a, dust_col * mix(0.8, 1.12, m3) * (0.75 + 0.25 * grit), du);
	r = mix(r, 0.93, du);
	// ---- weather
	float w = wetness * (1.0 - covered);
	float pn = m2 * 0.65 + m3 * 0.2 + mk.g * 0.15;
	float puddle = smoothstep(0.655, 0.735 + 0.06 * (1.0 - rain), pn + rub * 0.05) * w * puddles;
	float wet = clamp(w * 0.85 + puddle, 0.0, 1.0);
	float film = clamp(rain * 1.4, 0.0, 1.0);
	a *= mix(1.0, mix(0.30, 0.15, film), wet); // water lying on top takes the light away from the stones and gives it back as shine
	r = mix(r, 0.17 + 0.05 * smoothstep(0.3, 0.75, m2) + 0.03 * (m3 - 0.5) + 0.10 * (grain - 1.0), clamp(w * 0.95, 0.0, 1.0));
	float run = smoothstep(0.30, 0.70, m2 * 0.45 + mk.a * 0.35 + m3 * 0.20);
	r = mix(r, mix(r * 1.75, r * 0.62, run), film * w);
	r = mix(r, mix(0.10, 0.05, film), clamp(puddle, 0.0, 1.0));
	vec3 rip = texture(ripple, wpos.xz * 0.35 + vec2(TIME * 0.11, TIME * 0.07)).rgb;
	vec3 rip2 = texture(ripple, wpos.xz * 0.29 - vec2(TIME * 0.09, -TIME * 0.12)).rgb;
	vec3 flatn = mix(vec3(0.5, 0.5, 1.0), (rip + rip2) * 0.5, rain * 0.5);
	n = mix(n, flatn, clamp(puddle * 1.2 + w * 0.4, 0.0, 1.0));
	// snow: ploughed dry in the middle, a ragged crust along the edges; packed with ruts inside snow_zone
	float zone = smoothstep(snow_zone.x - 40.0, snow_zone.x, UV.y) * (1.0 - smoothstep(snow_zone.y, snow_zone.y + 40.0, UV.y));
	float band = smoothstep(half_width - 1.7, half_width - 0.2, ax + reach * 1.1);
	float lanes = mix(snow_outside, 1.0, zone);
	// drawn out along the road by wind and tyres, thin enough to show the stones where it is worn
	float st1 = texture(macro, UV * vec2(0.21, 0.017) + 0.13).r; float st2 = texture(macro, UV * vec2(1.10, 0.075) + 0.41).r; float st3 = texture(macro, UV * vec2(3.1, 0.62)).r;
	float veil = st1 * 0.42 + st2 * 0.34 + st3 * 0.24;
	float crust = smoothstep(0.62, 0.95, band * 0.86 + (veil - 0.5) * 1.15);
	float rut = 1.0 - smoothstep(0.18, 0.62, abs(abs(ax - half_width * 0.5) - 0.85 + (st1 - 0.5) * 0.7));
	float packed = lanes * smoothstep(0.36, 0.64, veil + 0.10 + band * 0.22 - rut * 0.40 * (0.6 + 0.6 * mk.a) - COLOR.r * 0.16 + (1.0 - grain) * 0.10);
	float sn = clamp(snow_edge * max(crust, packed * 0.92), 0.0, 1.0); sn *= mix(1.0, clamp(1.35 - 0.55 * grain, 0.35, 1.0), 1.0 - smoothstep(0.55, 0.95, sn));
	a = mix(a, vec3(0.74, 0.77, 0.83) * mix(0.86, 1.05, m3), sn);
	r = mix(r, 0.6, sn);
	n = mix(n, vec3(0.5, 0.5, 1.0), sn * 0.5);
	ALBEDO = a;
	AO = COLOR.a; AO_LIGHT_AFFECT = 0.0;
	ROUGHNESS = r;
	// after rain the stones stand through a thin film: dark tarmac with a broken sheen; in the storm water lies on top and shines
	SPECULAR = mix(0.26, mix(0.27 + 0.05 * puddle, mix(0.30, 0.66, max(run, puddle)), film), wet);
	NORMAL_MAP = n;
	NORMAL_MAP_DEPTH = mix(0.9, mix(0.55 - 0.35 * puddle, 0.25, film), wet) * mix(1.0, 0.45, smoothstep(15.0, 70.0, dist));
}
