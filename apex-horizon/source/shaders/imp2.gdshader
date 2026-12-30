shader_type spatial;
render_mode blend_mix, cull_disabled, depth_draw_opaque, diffuse_lambert, specular_disabled;
// Far plants: one quad turned to the viewer, showing the nearest of eight pictures taken round the plant.
uniform sampler2D alb : source_color, filter_linear_mipmap, repeat_disable;
uniform sampler2D nrm : hint_normal, filter_linear_mipmap, repeat_disable;
uniform float views = 8.0;
uniform vec2 size = vec2(2.0, 4.0); // radius, height
uniform vec3 tint = vec3(1.0);
uniform float warm = 1.0; // how far single plants drift towards yellow
uniform vec3 dry_col = vec3(0.4, 0.31, 0.17);
uniform float snow_cover = 0.0;
uniform float crisp = 0.0;
uniform float wetness = 0.0;
uniform float show_from = 0.0; // several patches drawn as one (the browser's list, tools/web/squeeze.py): each plant shows
uniform float show_to = 0.0;   // only while the middle of its own patch is this far away; 0 = no patches joined
varying vec3 ic; varying vec3 R; varying vec3 Z; varying vec2 q;
void vertex() {
	ic = INSTANCE_CUSTOM.rgb;
	vec3 o = MODEL_MATRIX[3].xyz;
	vec3 v = CAMERA_POSITION_WORLD - o; v.y = 0.0; v = normalize(v + vec3(1e-4, 0.0, 0.0));
	float sc = length(MODEL_MATRIX[1].xyz);
	if (show_to > 0.0) {
		float code = floor(INSTANCE_CUSTOM.a * 64.0 + 0.5); vec2 k = vec2(mod(code, 45.0), floor(code / 45.0));
		vec2 m = (k + 45.0 * floor((o.xz / 6.0 - k) / 45.0 + 0.5)) * 6.0; float d = distance(CAMERA_POSITION_WORLD, vec3(m.x, o.y, m.y));
		if (d < show_from || d > show_to) sc = 0.0;
	}
	float yaw = atan(MODEL_MATRIX[2].x, MODEL_MATRIX[2].z);
	float f = mod(floor((atan(v.x, v.z) - yaw) / TAU * views + 0.5), views);
	R = vec3(v.z, 0.0, -v.x); Z = v;
	vec3 w = o + (R * VERTEX.x * size.x + vec3(0.0, VERTEX.y * size.y, 0.0)) * sc;
	VERTEX = w;
	q = vec2(UV.x * 2.0 - 1.0, 1.0 - UV.y);
	UV = vec2((f + clamp(UV.x, 0.004, 0.996)) / views, UV.y);
	NORMAL = Z;
	POSITION = PROJECTION_MATRIX * VIEW_MATRIX * vec4(w, 1.0);
	MODELVIEW_MATRIX = VIEW_MATRIX;
}
void fragment() {
	vec4 t = texture(alb, UV);
	vec2 px = UV * vec2(textureSize(alb, 0));
	float lod = max(0.0, 0.5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px)))));
	ALPHA = clamp(t.a * (1.0 + lod * 0.3), 0.0, 1.0);
	ALPHA_SCISSOR_THRESHOLD = 0.4;
	vec3 a = t.rgb; float l = dot(a, vec3(0.3, 0.59, 0.11));
	a = mix(a, l * dry_col * 3.4, clamp(ic.y, 0.0, 1.0));
	a *= tint * (0.76 + 0.56 * ic.x) * mix(vec3(1.0), vec3(1.1, 1.0, 0.76), ic.z * 0.55 * warm);
	a *= mix(1.0, clamp(pow(max(l, 0.002) / 0.05, 0.35), 0.5, 1.3), crisp);
	vec3 nm = texture(nrm, UV).xyz * 2.0 - 1.0; nm.z = sqrt(max(1.0 - dot(nm.xy, nm.xy), 0.0));
	vec3 dome = normalize(vec3(q.x * 0.9, q.y * 0.8 - 0.1, 0.55));
	vec3 n = normalize(mix(dome, nm, 0.4));
	vec3 wn = R * n.x + vec3(0.0, n.y, 0.0) + Z * n.z;
	float sn = snow_cover * 0.75 * smoothstep(0.35, 0.8, wn.y * 0.9 + (l - 0.06) * 2.6);
	a = mix(a, vec3(0.8, 0.83, 0.89), sn * 0.42);
	ALBEDO = a * mix(0.72, 1.0, clamp(q.y * 1.3 + abs(q.x) * 0.5, 0.0, 1.0)) * mix(1.0, 0.7, wetness * (1.0 - sn));
	NORMAL = normalize((VIEW_MATRIX * vec4(wn, 0.0)).xyz);
	ROUGHNESS = 1.0;
}
void light() {
	float nl = dot(NORMAL, LIGHT);
	DIFFUSE_LIGHT += clamp(nl * 0.80 + 0.20, 0.0, 1.0) * ATTENUATION * LIGHT_COLOR / PI;
}
