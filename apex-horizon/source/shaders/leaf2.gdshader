shader_type spatial;
render_mode blend_mix, cull_disabled, depth_draw_opaque, diffuse_lambert, specular_disabled, alpha_to_coverage;
// Twig cards photographed from scanned plants. COLOR = occlusion, height, random, -; INSTANCE_CUSTOM = tone, dryness, hue, -.
uniform sampler2D alb : source_color, filter_linear_mipmap_anisotropic, repeat_disable;
uniform sampler2D nrm : hint_normal, filter_linear_mipmap, repeat_disable;
uniform vec3 tint = vec3(1.0);
uniform float warm = 1.0; // how far single plants drift towards yellow
uniform vec3 dry_col = vec3(0.4, 0.31, 0.17);
uniform float sway = 0.08;
uniform float translucent = 0.38;
uniform float bump = 0.6;
uniform float crisp = 0.0; // conifers: dark inside the crown, needles picked out
uniform float snow_cover = 0.0;
uniform float wetness = 0.0;
varying vec3 ic; varying vec3 wn; varying float fade;
void vertex() {
	ic = INSTANCE_CUSTOM.rgb;
	vec3 o = (MODEL_MATRIX * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
	vec3 w = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
	float g = 0.6 + 0.4 * sin(TIME * 0.7 + o.x * 0.05 + o.z * 0.04);
	vec3 d = vec3(sin(TIME * 1.9 + w.x * 0.7 + w.z * 0.5), 0.35 * sin(TIME * 2.7 + w.x * 1.3), cos(TIME * 1.6 + w.z * 0.8)) * sway * g * COLOR.g * COLOR.g;
	VERTEX += (inverse(MODEL_MATRIX) * vec4(d, 0.0)).xyz;
	wn = normalize((MODEL_MATRIX * vec4(NORMAL, 0.0)).xyz);
}
void fragment() {
	vec4 t = texture(alb, UV);
	vec2 px = UV * vec2(textureSize(alb, 0));
	float lod = max(0.0, 0.5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px)))));
	// thin leaves lose cover in the small mipmaps: give it back so far crowns stay full
	ALPHA = clamp(t.a * (1.0 + lod * 0.28), 0.0, 1.0);
	ALPHA_SCISSOR_THRESHOLD = 0.42;
	ALPHA_ANTIALIASING_EDGE = 0.3;
	ALPHA_TEXTURE_COORDINATE = px;
	vec3 a = t.rgb;
	float l = dot(a, vec3(0.3, 0.59, 0.11));
	a = mix(a, l * dry_col * 3.4, clamp(ic.y, 0.0, 1.0));
	a *= tint * (0.66 + 0.5 * ic.x) * (0.86 + 0.28 * COLOR.b);
	a *= mix(vec3(1.0), vec3(1.1, 1.0, 0.76), ic.z * 0.55 * warm);
	float sn = snow_cover * smoothstep(0.35, 0.75, wn.y * 0.9 + (l - 0.06) * 2.6 + 0.3 * COLOR.b);
	a = mix(a, vec3(0.8, 0.83, 0.89), sn * 0.55);
	a *= mix(1.0, 0.7, wetness * (1.0 - sn));
	a *= mix(1.0, clamp(pow(max(l, 0.002) / 0.055, 0.3), 0.55, 1.25), crisp);
	ALBEDO = a * mix(0.45, 1.0, COLOR.r) * mix(1.0, mix(0.7, 1.08, smoothstep(0.5, 1.0, COLOR.r)), crisp);
	vec3 n = normalize(NORMAL); if (!FRONT_FACING) n = -n;
	n = normalize((VIEW_MATRIX * vec4(wn, 0.0)).xyz);
	vec3 dp1 = dFdx(VERTEX), dp2 = dFdy(VERTEX); vec2 u1 = dFdx(UV), u2 = dFdy(UV);
	vec3 p1 = cross(n, dp1), p2 = cross(dp2, n); vec3 T = p2 * u1.x + p1 * u2.x; vec3 B = p2 * u1.y + p1 * u2.y;
	float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-12));
	vec2 q = texture(nrm, UV).xy * 2.0 - 1.0;
	NORMAL = normalize(n + bump * (T * k * q.x - B * k * q.y));
	ROUGHNESS = 1.0;
	AO = COLOR.r; AO_LIGHT_AFFECT = 0.35;
}
void light() {
	float nl = dot(NORMAL, LIGHT);
	float wrap = clamp(nl * 0.78 + 0.22, 0.0, 1.0);
	float back = translucent * pow(clamp(dot(-LIGHT, VIEW) * 0.5 + 0.5, 0.0, 1.0), 3.0) * clamp(0.6 - nl * 0.5, 0.0, 1.0);
	DIFFUSE_LIGHT += (wrap + back * vec3(1.1, 1.2, 0.5)) * ATTENUATION * LIGHT_COLOR / PI * 1.0;
}
