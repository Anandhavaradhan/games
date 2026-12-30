shader_type sky;
render_mode use_debanding;
// Equirectangular HDRI sky with rotation, exposure, tint, haze toward a fog colour, night stars and lightning.
uniform sampler2D pano : filter_linear, repeat_enable;
uniform sampler2D pano_b : filter_linear, repeat_enable;
uniform float blend_b = 0.0;
uniform float rot = 0.0;
uniform float rot_b = 0.0;
uniform float exposure = 1.0;
uniform vec3 tint = vec3(1.0);
uniform float desat = 0.0;
uniform vec3 haze_col = vec3(0.7, 0.72, 0.75);
uniform float haze = 0.0;
uniform float haze_height = 0.25;
uniform float stars = 0.0;
uniform float flash = 0.0;
uniform float dusk = 0.0; // a painted sunset: fire under the clouds, rose and gold between them
uniform float rose = 0.0; // away from the sun the painted clouds go mauve and pink, over a peach horizon
uniform vec3 sun_dir = vec3(0.0, 0.2, -1.0);
uniform float deep = 0.0; // a clear day's own blue in place of the photo's paler one, clouds kept
uniform vec3 deep_top = vec3(0.085, 0.31, 0.86);
uniform vec3 deep_low = vec3(0.66, 0.90, 1.16);
uniform float show = 1.0; // the sky as seen, against the light it gives
uniform float radiance_boost = 1.0; // extra light in reflections/ambient only (night paint needs something to mirror)
uniform sampler2D noise_tex : filter_linear_mipmap, repeat_enable;
// Light the sky casts on the world (the cubemap pass). The sun is already a lamp of its own, so its disc is capped here,
// and below the horizon the scene sees sunlit ground, not the photo's black: that bounce fills the shadows as it does outdoors.
uniform float cube_cap = 6.0;
uniform float cube_desat = 0.4;
uniform vec3 shade = vec3(1.0); // colour of the light from the sky away from the sun: at sunset the shade is lit by the cool side
uniform vec3 bounce = vec3(0.0);
uniform float bounce_on = 0.0;
uniform float cloud_con = 0.0;  // storm clouds: deepens the dark ones, keeps the thin ones
uniform vec4 rift = vec4(0.0);  // a break in the storm clouds that lights the wet road: bearing, height, strength, width
uniform vec4 bolt = vec4(0.0);  // bearing, seed, strength, height
float zig(float y, float s) { return (textureLod(noise_tex, vec2(y * 0.55 + s, s * 1.7), 0.0).r - 0.5) * 0.30 + (textureLod(noise_tex, vec2(y * 2.6 + s * 3.1, s), 0.0).r - 0.5) * 0.10 + (textureLod(noise_tex, vec2(y * 11.0, s * 5.3), 0.0).r - 0.5) * 0.035; }
vec3 strike(vec3 d, float l) {
	float a = atan(d.x, -d.z) - bolt.x; a -= 6.2831853 * floor(a / 6.2831853 + 0.5); float y = d.y; float top = bolt.w; float s = bolt.y; float z0 = zig(0.0, s);
	float g = 0.0; float x = a - (zig(y, s) - z0); float in_ = smoothstep(top, top - 0.05, y) * step(-0.02, y);
	g += in_ * (smoothstep(0.0034, 0.0009, abs(x)) * 34.0 + 0.007 / (abs(x) + 0.005));
	for (int k = 0; k < 4; k++) { // side branches running down and out from the trunk
		float fk = float(k); float y1 = top * (0.86 - 0.19 * fk); float len = top * (0.34 - 0.05 * fk); float sd = mod(fk, 2.0) * 2.0 - 1.0; float q = (y1 - y) / len;
		if (q > 0.0 && q < 1.0) { float bx = a - (zig(y1, s) - z0) - sd * (q * len * (0.55 + 0.2 * fk)) - (zig(y * 1.7, s + 1.3 + fk) - zig(y1 * 1.7, s + 1.3 + fk)) * 0.8; g += (1.0 - q) * (smoothstep(0.0026, 0.0006, abs(bx)) * 16.0 + 0.0022 / (abs(bx) + 0.004)); }
	}
	// the cloud round the strike lights up from within
	float cl = exp(-(a * a) / 0.10 - pow(y - top * 0.95, 2.0) / 0.020) * (0.25 + 1.3 * clamp(l, 0.0, 1.5));
	return (vec3(0.86, 0.84, 1.0) * g + vec3(0.42, 0.42, 0.72) * cl * 1.1) * bolt.z;
}
vec2 eq_uv(vec3 d, float r) {
	return vec2(0.5 + atan(d.x, -d.z) / 6.2831853 + r, acos(clamp(d.y, -1.0, 1.0)) / 3.1415927);
}
void sky() {
	vec3 d = EYEDIR;
	vec3 c = textureLod(pano, eq_uv(d, rot), 0.0).rgb;
	if (blend_b > 0.0) {
		c = mix(c, textureLod(pano_b, eq_uv(d, rot_b), 0.0).rgb, blend_b);
	}
	float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
	c = mix(c, vec3(l), desat) * tint * exposure; float l0 = l;
	if (cloud_con > 0.0) c *= pow(max(l * 0.75, 0.02), cloud_con);
	if (dusk > 0.0) {
		float ang = max(dot(normalize(vec3(d.x, d.y * 0.6, d.z)), normalize(vec3(sun_dir.x, sun_dir.y * 0.6, sun_dir.z))), 0.0); float near = smoothstep(0.45, 1.0, ang); float up = smoothstep(0.0, 0.55, d.y);
		float L = dot(c, vec3(0.2126, 0.7152, 0.0722)); float cloud = clamp(1.25 - (c.b / (c.r + 1e-3) - 1.0) * 1.1, 0.0, 1.0);
		vec3 gap = mix(mix(vec3(1.60, 0.66, 0.30), vec3(0.78, 0.62, 0.92), up), mix(vec3(1.9, 0.86, 0.22), vec3(1.25, 0.66, 0.36), up), near);
		vec3 fire = mix(mix(vec3(1.90, 0.36, 0.13), vec3(1.42, 0.36, 0.30), up), mix(vec3(2.3, 0.66, 0.12), vec3(1.85, 0.50, 0.17), up), near);
		float k = pow(clamp(L / max(exposure, 1e-3), 0.02, 3.0), 0.35); // thick clouds go to plum, thin ones burn
		float L0 = L / max(exposure, 1e-3);
		if (!AT_CUBEMAP_PASS) L *= pow(clamp(L / max(exposure, 1e-3) / 0.8, 0.25, 2.2), 0.55);
		float lit = smoothstep(0.30, 1.05 - 0.35 * near, L0); // cloud bellies stay dark plum and crimson, thin edges burn
		vec3 body = mix(vec3(0.74, 0.27, 0.27), vec3(0.62, 0.26, 0.20), near);
		vec3 g = L * mix(gap, mix(body, fire * vec3(1.0, 0.92, 0.9), clamp(k * 1.15 - 0.12, 0.0, 1.2) * lit), cloud);
		c = mix(c, g, AT_CUBEMAP_PASS ? dusk * 0.4 : dusk);
		if (rose > 0.0) {
			// the photo's clouds keep their shape, but over the far side they float in the evening's own colours
			float far = rose * dusk * (1.0 - smoothstep(0.30, 0.92, ang)) * (AT_CUBEMAP_PASS ? 0.4 : 1.0); float y = max(d.y, 0.0);
			vec3 air = mix(vec3(1.10, 0.62, 0.52), vec3(0.60, 0.40, 0.78), smoothstep(0.0, 0.20, y)); air = mix(air, vec3(0.20, 0.28, 0.74), smoothstep(0.14, 0.55, y));
			vec3 puff = mix(vec3(1.50, 0.70, 0.50), vec3(1.36, 0.54, 0.60), smoothstep(0.05, 0.45, y));
			vec2 q = d.xz / (y + 0.16) * vec2(0.055, 0.085); float n = 0.0; float a = 0.5; for (int k = 0; k < 4; k++) { n += a * texture(noise_tex, q).r; q = q * 2.07 + vec2(0.31, 0.17); a *= 0.5; }
			float puffy = clamp(smoothstep(0.40, 0.62, n) * 0.85 + smoothstep(0.2, 1.4, L0) * 0.3, 0.0, 1.0);
			c = mix(c, mix(air * 0.85, puff * (0.75 + 0.5 * smoothstep(0.5, 0.75, n)), puffy) * exposure * 1.75, far * 0.94);
		}
		c += (vec3(2.6, 1.25, 0.42) * exp((ang - 1.0) * 60.0) * 0.5 + vec3(3.0, 1.7, 0.7) * exp((ang - 1.0) * 900.0) * 3.0 + vec3(1.5, 0.62, 0.2) * exp((ang - 1.0) * 6.0) * 0.32) * dusk * exposure * smoothstep(-0.03, 0.02, d.y);
	}
	if (deep > 0.0 && !AT_CUBEMAP_PASS) {
		float cl = smoothstep(0.35, 0.9, 1.25 - (c.b / (c.r + 1e-3) - 1.0) * 1.1); float ang = max(dot(d, sun_dir), 0.0);
		vec3 z = mix(deep_low, deep_top, 1.0 - exp(-max(d.y, 0.0) * 4.2)); z += vec3(1.0, 0.95, 0.85) * (0.25 * pow(ang, 8.0) + 1.2 * pow(ang, 90.0));
		c = mix(mix(c, z / max(show, 0.05), deep), c, cl * (1.0 - 0.5 * deep));
	}
	float hz = 1.0 - smoothstep(-0.05, haze_height, d.y);
	c = mix(c, haze_col, clamp(haze * (0.35 + 0.65 * hz), 0.0, 1.0));
	if (stars > 0.0 && d.y > 0.0) {
		float s = texture(noise_tex, d.xz / (d.y + 0.3) * 3.0).r;
		c += vec3(pow(max(s - 0.72, 0.0) * 3.5, 6.0)) * stars;
	}
	c += vec3(0.75, 0.8, 1.0) * flash * smoothstep(-0.1, 0.5, d.y) * (0.6 + 0.4 * l / (l + 0.2));
	if (rift.z > 0.0) {
		float ra = atan(d.x, -d.z) - rift.x; ra -= 6.2831853 * floor(ra / 6.2831853 + 0.5); float ry = d.y - rift.y;
		float rg = exp(-ra * ra / (rift.w * rift.w) - ry * ry / 0.011) * smoothstep(-0.03, 0.05, d.y);
		c += vec3(0.62, 0.74, 1.0) * rift.z * rg * (AT_CUBEMAP_PASS ? 1.7 : 0.05 + 0.95 * pow(clamp(l0 * 1.1, 0.0, 1.4), 1.5));
	}
	if (bolt.z > 0.0 && !AT_CUBEMAP_PASS) c += strike(d, l0);
	if (AT_CUBEMAP_PASS) {
		// boost only the high sky: car roofs catch it, but grazing road reflections stay dark
		c *= mix(1.0, radiance_boost, smoothstep(0.5, 0.9, d.y));
		c = min(c, vec3(cube_cap));
		float cl = dot(c, vec3(0.2126, 0.7152, 0.0722));
		c = mix(c, vec3(cl), cube_desat);
		c *= mix(shade, vec3(1.0), smoothstep(0.55, 0.98, dot(d, normalize(sun_dir))));
		c = mix(c, bounce, bounce_on * smoothstep(0.02, -0.12, d.y));
	}
	if (!AT_CUBEMAP_PASS) c *= show;
	COLOR = c;
}
