shader_type spatial;
render_mode blend_mix, depth_draw_never, cull_disabled, shadows_disabled, specular_disabled, diffuse_lambert_wrap;
// one soft puff of dust, smoke or spray thrown up by a car: turned to the camera, lit as a rounded cloud
uniform sampler2D puff : filter_linear_mipmap, repeat_disable;
uniform sampler2D depth_tex : hint_depth_texture, filter_nearest;
uniform float size0 = 0.5;
uniform float size1 = 3.0;
uniform float grow = 0.55;
uniform float soft = 0.6;
uniform float fade_in = 0.02;
uniform float fade_pow = 1.6;
uniform float through = 0.45;
varying float v_a;
varying vec2 v_rot;
varying flat vec2 v_cell;
varying float v_up;
void vertex() {
	float life = clamp(INSTANCE_CUSTOM.y, 0.0, 1.0);
	float rn = fract(INSTANCE_CUSTOM.x * 7.13);
	float ang = INSTANCE_CUSTOM.x + (rn - 0.5) * 1.6 * life;
	float s = mix(size0, size1, pow(life, grow)) * (0.7 + 0.6 * rn);
	float f = floor(INSTANCE_CUSTOM.z * 3.999);
	v_cell = vec2(mod(f, 2.0), floor(f * 0.5));
	v_rot = vec2(cos(ang), sin(ang));
	// it sits on the road: the bigger it grows the higher its middle
	vec3 wc = MODEL_MATRIX[3].xyz + vec3(0.0, s * 0.27, 0.0);
	vec3 c = (VIEW_MATRIX * vec4(wc, 1.0)).xyz;
	vec2 q = VERTEX.xy;
	q = vec2(q.x * v_rot.x - q.y * v_rot.y, q.x * v_rot.y + q.y * v_rot.x) * s;
	VERTEX = c + vec3(q, 0.0);
	v_up = (wc.y + (INV_VIEW_MATRIX * vec4(q, 0.0, 0.0)).y - INSTANCE_CUSTOM.w) / (0.30 * s + 0.05);
	NORMAL = vec3(0.0, 0.0, 1.0);
	MODELVIEW_MATRIX = mat4(1.0);
	v_a = smoothstep(0.0, fade_in, life) * pow(1.0 - life, fade_pow) * smoothstep(0.5, 2.6, -c.z - s * 0.12);
}
void fragment() {
	vec4 t = texture(puff, (clamp(UV, 0.004, 0.996) + v_cell) * 0.5);
	vec2 n = t.rg * 2.0 - 1.0;
	NORMAL = normalize(vec3(n.x * v_rot.x - n.y * v_rot.y, n.x * v_rot.y + n.y * v_rot.x, 0.75));
	float d = texture(depth_tex, SCREEN_UV).r;
	vec4 p = INV_PROJECTION_MATRIX * vec4(SCREEN_UV * 2.0 - 1.0, d, 1.0);
	float gap = VERTEX.z - p.z / p.w;
	ALBEDO = COLOR.rgb * mix(0.75, 1.0, t.b);
	ALPHA = clamp(t.a * COLOR.a * v_a * smoothstep(0.0, soft, gap) * smoothstep(0.0, 1.0, v_up), 0.0, 1.0);
	BACKLIGHT = COLOR.rgb * through;
	ROUGHNESS = 1.0;
}
