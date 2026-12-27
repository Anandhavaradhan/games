shader_type spatial;
// Conifer foliage cards. Flat cards all lit the same read as cardboard layers, so the crown is shaded as one
// volume: normals point out from the trunk (a cone), the inside of each whorl and the lower crown fall into
// shadow, and branch tips catch the light, as in the photographic forest of the concept art.
render_mode cull_disabled, depth_prepass_alpha;

uniform sampler2D albedo_tex : source_color, filter_linear_mipmap_anisotropic, repeat_enable;
uniform vec3 tint = vec3(1.0);
uniform float tree_h = 24.0;     // height of the crown top in the mesh
uniform float crown_r = 4.6;     // branch reach at the crown base
uniform float crown0 = 2.4;      // height where the branches start
uniform float inner_dark = 0.3;  // brightness deep inside a whorl
uniform float low_dark = 0.6;    // brightness of the lowest branches
uniform float snow_cover = 0.0;
uniform float snow_edge = 0.0;
uniform float scissor = 0.45;

varying float v_ao;
varying float v_up;

void vertex() {
	float y = VERTEX.y;
	float span = max(tree_h - crown0, 1.0);
	float f = clamp((tree_h - y) / span, 0.0, 1.0);
	float reach = 0.5 + crown_r * f;
	float r = length(VERTEX.xz);
	float rr = clamp(r / reach, 0.0, 1.0);
	float h = clamp((y - crown0) / span, 0.0, 1.0);
	v_ao = mix(inner_dark, 1.0, smoothstep(0.05, 0.95, rr)) * mix(low_dark, 1.0, h);
	// cone normal: out from the trunk and up the crown's slope
	vec3 cone = normalize(vec3(VERTEX.x, max(r, 0.2) * (crown_r / span) + 0.15, VERTEX.z + 0.0001));
	vec3 nn = normalize(mix(NORMAL, cone, 0.8));
	v_up = nn.y;
	NORMAL = nn;
}

void fragment() {
	vec4 t = texture(albedo_tex, UV);
	if (t.a < scissor) {
		discard;
	}
	vec3 c = t.rgb * tint * v_ao;
	// snow settles on the upper side of the branches
	float sn = snow_cover * smoothstep(0.25, 0.7, v_up + (t.g - 0.25) * 0.6);
	c = mix(c, vec3(0.92, 0.95, 1.0) * mix(0.7, 1.0, v_ao), sn * 0.85);
	ALBEDO = c;
	ROUGHNESS = 0.88;
	SPECULAR = 0.2;
	// a little light passes through the needles: sunlit sides glow, as backlit conifers do
	BACKLIGHT = vec3(0.16, 0.2, 0.09) * v_ao;
}
