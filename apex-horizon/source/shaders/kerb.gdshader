shader_type spatial;
render_mode blend_mix, cull_back, diffuse_burley, specular_schlick_ggx;
// Red/white rumble strip. UV.y = metres along the track.
uniform sampler2D nrm : hint_normal, filter_linear_mipmap, repeat_enable;
uniform vec3 col_a : source_color = vec3(0.74, 0.07, 0.06); // sRGB: deep racing red, not coral
uniform vec3 col_b : source_color = vec3(0.93, 0.93, 0.91);
uniform float stripe = 3.0;
uniform float wetness = 0.0;
uniform float dust = 0.0;
uniform vec3 dust_col : source_color = vec3(0.62, 0.42, 0.32);
void fragment() {
	float s = step(0.5, fract(UV.y / (stripe * 2.0)));
	vec3 c = mix(col_a, col_b, s);
	float dirt = texture(nrm, UV * 0.5).r;
	c *= mix(0.86, 1.0, dirt);
	// desert kerbs are faded and caked with red dust, heaviest at the outer edge
	c = mix(c, dust_col * mix(0.85, 1.1, dirt), dust * clamp(0.45 + UV.x * 0.4 + (dirt - 0.5), 0.0, 1.0));
	c *= mix(1.0, 0.6, wetness);
	ALBEDO = c;
	ROUGHNESS = mix(0.45, 0.08, wetness);
	NORMAL_MAP = texture(nrm, UV * vec2(1.0, 0.5)).rgb;
	NORMAL_MAP_DEPTH = 0.5;
}
