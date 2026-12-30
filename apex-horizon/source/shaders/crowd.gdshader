shader_type spatial;
render_mode blend_mix, cull_disabled, diffuse_burley, specular_disabled, depth_draw_opaque;
// People in the stands, cut from pictures (tools/world2/photocity.py crowd). COLOR = side of the card (0 left, 1 right), width / 1.5 m, chance, occlusion.
uniform sampler2D alb : source_color, filter_linear_mipmap, repeat_disable;
uniform float lift = 0.9;
uniform float night = 0.0; // the roof keeps the floodlights off the back rows
varying float rnd;
void vertex() {
	// every card turns part of the way towards the eye, so a stand seen along its length still looks full
	float w = COLOR.g * 1.5; vec3 piv = VERTEX - vec3((COLOR.r - 0.5) * w, 0.0, 0.0);
	vec3 cam = (inverse(MODEL_MATRIX) * vec4(CAMERA_POSITION_WORLD, 1.0)).xyz - piv;
	float a = clamp(atan(cam.x, -cam.z), -0.95, 0.95); float s = (COLOR.r - 0.5) * w;
	float up = step(0.86, COLOR.b) * max(sin(TIME * (3.0 + 4.0 * COLOR.b) + COLOR.b * 90.0), 0.0) * 0.05;
	VERTEX = piv + vec3(cos(a) * s, up, sin(a) * s);
	rnd = COLOR.b;
}
void fragment() {
	vec4 t = texture(alb, UV);
	vec3 c = t.rgb * mix(0.72, 1.08, fract(rnd * 7.31)); float l = dot(c, vec3(0.3, 0.59, 0.11));
	ALBEDO = mix(c, vec3(l), 0.25 * fract(rnd * 3.7) + 0.2 * night) * lift * mix(1.0, 0.62, night); ROUGHNESS = 0.9;
	ALPHA = t.a; ALPHA_SCISSOR_THRESHOLD = 0.42;
	AO = COLOR.a; AO_LIGHT_AFFECT = 0.35;
}
