shader_type spatial;
render_mode blend_mix, cull_disabled, depth_draw_always, diffuse_burley, specular_schlick_ggx;
// Sea, harbour and river: colour from the real depth under the surface, surf where it meets rock, wind patches far out.
uniform sampler2D wave : hint_normal, filter_linear_mipmap, repeat_enable;
uniform sampler2D noise : filter_linear_mipmap, repeat_enable;
uniform sampler2D depth_tex : hint_depth_texture, filter_nearest;
uniform vec3 shallow = vec3(0.030, 0.25, 0.29);
uniform vec3 deep = vec3(0.008, 0.062, 0.135);
uniform float roughness = 0.05;
uniform float storm = 0.0;
uniform float night = 0.0;
uniform float rose = 0.0;    // away from the sun it mirrors a mauve evening sky
uniform float sunset = 0.0;  // the burning sky lies on the water
uniform vec3 sun_dir = vec3(0.0, 0.2, -1.0);
uniform float blue = 0.0;    // a clear day: the tilted waves mirror the deep blue overhead, not the pale horizon
uniform vec3 mir_lo = vec3(0.20, 0.46, 0.82); // the sky it mirrors: low down and overhead
uniform vec3 mir_hi = vec3(0.06, 0.24, 0.66);
uniform float gloss = 1.0;  // less of the bright sky by day, where the water lies towards the sun
uniform float nrm = 0.8;    // ripple strength: a sheltered harbour is calmer than the open sea
uniform float scale = 1.0;  // ripple size
uniform float clear = 0.20; // how fast the bed disappears with depth
uniform float rapids = 0.0; // white water over a stony river bed
varying vec3 wpos;
void vertex() {
	wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}
void fragment() {
	float dist = length(VERTEX); float far = smoothstep(60.0, 700.0, dist);
	vec2 flow = vec2(TIME * 0.012, TIME * 0.008) * (1.0 + 5.0 * rapids);
	vec3 a = texture(wave, wpos.xz * 0.02 * scale + flow).rgb * 2.0 - 1.0;
	vec3 b = texture(wave, wpos.xz * 0.053 * scale - flow.yx * 1.6).rgb * 2.0 - 1.0;
	vec3 c = texture(wave, wpos.xz * 0.0047 * scale + flow * 0.35).rgb * 2.0 - 1.0;
	vec3 n = normalize(vec3(a.xy * mix(1.0, 0.45, far) + b.xy * mix(1.0, 0.2, far) + c.xy * (0.5 + 0.9 * far), 1.6));
	float d = texture(depth_tex, SCREEN_UV).r;
	vec4 v = INV_PROJECTION_MATRIX * vec4(SCREEN_UV * 2.0 - 1.0, d, 1.0); v.xyz /= v.w;
	vec3 bed = (INV_VIEW_MATRIX * vec4(v.xyz, 1.0)).xyz;
	float vd = d <= 0.0 ? 40.0 : max(wpos.y - bed.y, 0.0);  // metres of water straight down
	float k = 1.0 - exp(-vd * clear);
	vec3 col = mix(shallow, deep, smoothstep(0.35, 1.0, k));
	float wind = texture(noise, wpos.xz * 0.00061 + TIME * 0.0006).r * 0.6 + texture(noise, wpos.xz * vec2(0.0031, 0.0012)).r * 0.4;
	col *= 0.82 + 0.4 * wind;
	col = mix(col, vec3(0.032, 0.046, 0.05), clamp(storm, 0.0, 1.0) * 0.8);
	float n1 = texture(noise, wpos.xz * 0.09 + flow * 2.0).r; float n2 = texture(noise, wpos.xz * 0.31 - flow * 3.0).r;
	float lap = vd + 0.35 * sin(TIME * 0.9 + n1 * 9.0);
	float foam = smoothstep(1.5 + 1.3 * storm, 0.1, lap) * smoothstep(0.36, 0.62, n1 * 0.55 + n2 * 0.55);
	foam = max(foam, smoothstep(0.50, 0.70, n1 * 0.5 + n2 * 0.45 + 0.22 * exp(-vd * 0.35)) * rapids);
	foam = max(foam, smoothstep(0.30, 0.62, 1.0 - n.z) * clamp(storm, 0.0, 1.0) * smoothstep(0.45, 0.7, n1 * 0.4 + n2 * 0.6));
	foam *= 1.0 - 0.85 * far * (1.0 - storm * 0.5);
	ALBEDO = mix(col, vec3(0.80, 0.84, 0.85), foam);
	ROUGHNESS = roughness + far * (0.12 + 0.12 * wind) + storm * 0.25 + foam * 0.6;
	// waves turn steeper parts of the surface towards the eye, so a low view never becomes a plain mirror of the pale horizon
	float low = smoothstep(0.42, 0.06, dot(normalize(NORMAL), normalize(VIEW)));
	SPECULAR = mix(mix(0.5, 0.30, low) * mix(gloss, 1.0, clamp(max(storm, night), 0.0, 1.0)), 0.2, foam);
	if (blue > 0.0) {
		vec3 wv = normalize(CAMERA_POSITION_WORLD - wpos); vec3 wn = normalize(vec3(n.x * 0.5, 1.0, n.y * 0.5)); vec3 rd = reflect(-wv, wn);
		float fr = 0.02 + 0.62 * pow(1.0 - clamp(dot(wv, wn), 0.0, 1.0), 3.0);
		EMISSION = mix(mir_lo, mir_hi, smoothstep(0.02, 0.45, rd.y + 0.25 * (wind - 0.4))) * fr * blue * (1.0 - foam);
		SPECULAR *= 1.0 - 0.8 * blue;
	}
	if (sunset > 0.0) {
		vec3 wv = normalize(CAMERA_POSITION_WORLD - wpos); vec3 wn = normalize(vec3(n.x * 0.35, 1.0, n.y * 0.35)); vec3 rd = reflect(-wv, wn);
		float fr = 0.02 + 0.98 * pow(1.0 - clamp(dot(wv, wn), 0.0, 1.0), 4.0);
		float near = smoothstep(0.55, 1.0, dot(normalize(vec3(rd.x, 0.0, rd.z)), normalize(vec3(sun_dir.x, 0.0, sun_dir.z)) ));
		vec3 away = mix(vec3(0.24, 0.085, 0.05), mix(vec3(0.34, 0.19, 0.20), vec3(0.10, 0.12, 0.26), smoothstep(0.04, 0.34, rd.y + 0.35 * (wind - 0.4))), rose);
		EMISSION = mix(away, vec3(0.62, 0.23, 0.055), near) * mix(1.0, 0.72, smoothstep(0.05, 0.4, rd.y)) * fr * sunset * (1.0 - foam);
		SPECULAR *= 1.0 - 0.75 * sunset;
	}
	NORMAL_MAP = vec3(n.xy, n.z) * 0.5 + 0.5;
	NORMAL_MAP_DEPTH = mix(nrm, nrm * 0.45, far) + storm * 0.6;
	ALPHA = clamp(max(mix(0.30, 0.985, k), foam), 0.0, 1.0);
}
