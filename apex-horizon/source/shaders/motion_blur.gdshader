shader_type spatial;
// Camera motion blur: each pixel is re-projected with last frame's view to find how far it moved on screen,
// then the frame is sampled along that path. Close-up pixels (the player's car) are left sharp.
render_mode unshaded, depth_draw_never, depth_test_disabled, cull_disabled, fog_disabled, shadows_disabled;

uniform sampler2D screen_tex : hint_screen_texture, filter_linear_mipmap, repeat_disable;
uniform sampler2D depth_tex : hint_depth_texture, filter_nearest;
uniform mat4 prev_view;
uniform float strength = 0.7;
uniform float max_len = 0.035;
uniform float near_keep = 9.0;

void vertex() {
	POSITION = vec4(VERTEX.xy, 1.0, 1.0);
}

void fragment() {
	float d = texture(depth_tex, SCREEN_UV).r;
	vec3 ndc = vec3(SCREEN_UV * 2.0 - 1.0, d);
	vec4 vpos = INV_PROJECTION_MATRIX * vec4(ndc, 1.0);
	vpos.xyz /= vpos.w;
	float dist = -vpos.z;
	if (d <= 0.000001) {
		vpos.xyz = normalize(vpos.xyz) * 50000.0;
		dist = 50000.0;
	}
	vec4 world = INV_VIEW_MATRIX * vec4(vpos.xyz, 1.0);
	vec4 pc = PROJECTION_MATRIX * (prev_view * world);
	vec2 puv = (pc.xy / max(pc.w, 0.0001)) * 0.5 + 0.5;
	vec2 vel = (SCREEN_UV - puv) * strength * smoothstep(near_keep, near_keep * 2.2, dist);
	float l = length(vel);
	// pixels that barely move (the player's car, the sky straight ahead) are left exactly as rendered
	if (l < 0.0012) discard;
	if (l > max_len) vel *= max_len / l;
	vec3 c = vec3(0.0);
	for (int i = 0; i < 10; i++) {
		float t = float(i) / 9.0 - 0.5;
		c += textureLod(screen_tex, SCREEN_UV - vel * t, 0.0).rgb;
	}
	ALBEDO = c / 10.0;
}
