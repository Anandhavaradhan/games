shader_type sky;
render_mode use_debanding;
// Procedural atmosphere: gradient, sun disc + glow, layered clouds, stars, lightning flash.
uniform vec3 zenith : source_color = vec3(0.16, 0.36, 0.72);
uniform vec3 horizon : source_color = vec3(0.62, 0.74, 0.88);
uniform vec3 ground : source_color = vec3(0.30, 0.30, 0.32);
uniform vec3 sun_col : source_color = vec3(1.0, 0.95, 0.85);
uniform float sun_size = 0.9995;
uniform float sun_glow = 0.6;
uniform float clouds = 0.35;
uniform vec3 cloud_col : source_color = vec3(1.0);
uniform vec3 cloud_shade : source_color = vec3(0.55, 0.6, 0.68);
uniform float overcast = 0.0;
uniform float stars = 0.0;
uniform float flash = 0.0;
uniform float exposure = 1.0;
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;
float fbm(vec2 p) {
	float v = 0.0; float a = 0.5;
	for (int i = 0; i < 5; i++) { v += a * texture(noise_tex, p).r; p *= 2.03; a *= 0.5; }
	return v;
}
void sky() {
	vec3 d = EYEDIR;
	float h = d.y;
	vec3 col = mix(horizon, zenith, pow(clamp(h, 0.0, 1.0), 0.45));
	col = mix(col, ground, smoothstep(0.0, -0.08, h));
	vec3 sd = LIGHT0_DIRECTION;
	float sdot = dot(d, sd);
	float glow = pow(max(sdot, 0.0), 8.0) * sun_glow + pow(max(sdot, 0.0), 64.0) * sun_glow;
	col += sun_col * glow * (1.0 - overcast * 0.8);
	if (sdot > sun_size && h > -0.02) col += sun_col * 18.0 * (1.0 - overcast);
	if (h > 0.0) {
		vec2 cp = d.xz / (h + 0.12) * 0.18 + vec2(TIME * 0.0015, TIME * 0.0006);
		float c = fbm(cp);
		float cov = smoothstep(1.0 - clouds - 0.05, 1.0 - clouds + 0.35, c);
		float shade = fbm(cp + sd.xz * 0.02);
		vec3 cc = mix(cloud_col, cloud_shade, clamp(shade * 1.2 - 0.2, 0.0, 1.0));
		cc += sun_col * pow(max(sdot, 0.0), 6.0) * 0.6;
		col = mix(col, cc, cov * smoothstep(0.0, 0.12, h));
		if (stars > 0.0) {
			float s = texture(noise_tex, d.xz / (h + 0.3) * 3.0).r;
			col += vec3(pow(max(s - 0.72, 0.0) * 3.5, 6.0)) * stars * (1.0 - cov);
		}
	}
	col = mix(col, vec3(0.55, 0.58, 0.62) * dot(horizon, vec3(0.333)) * 1.6, overcast * 0.85 * smoothstep(-0.05, 0.2, h));
	col += vec3(0.7, 0.75, 1.0) * flash * smoothstep(-0.1, 0.4, h);
	COLOR = col * exposure;
}
