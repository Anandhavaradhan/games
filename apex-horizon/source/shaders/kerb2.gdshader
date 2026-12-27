shader_type spatial;
render_mode blend_mix, cull_back, diffuse_burley, specular_schlick_ggx;
// Precast kerb blocks with worn red and white paint. UV = metres across the kerb and along the lap.
uniform sampler2D wear : filter_linear_mipmap_anisotropic, repeat_enable; // R paint left, G texture
uniform sampler2D nrm : hint_normal, filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D marks : filter_linear_mipmap_anisotropic, repeat_enable;
uniform sampler2D macro : filter_linear_mipmap, repeat_enable;
uniform vec3 col_a : source_color = vec3(0.55, 0.115, 0.095);
uniform vec3 col_b : source_color = vec3(0.8, 0.78, 0.74);
uniform vec3 base_col : source_color = vec3(0.56, 0.53, 0.49);
uniform float block = 1.2;
uniform float worn = 0.55;
uniform float wetness = 0.0;
uniform float dust = 0.0;
uniform vec3 dust_col : source_color = vec3(0.62, 0.42, 0.3);
uniform float snow_edge = 0.0;
varying vec3 wpos;
void vertex() { wpos = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz; }
void fragment() {
	float b = UV.y / block; float id = floor(b); float f = fract(b);
	float h = fract(sin(id * 78.233) * 43758.5453);
	float px = fwidth(b) + 0.004;
	vec4 w0 = texture(wear, UV * 0.42 + vec2(h * 7.0, 0.0));
	float g = texture(wear, UV * 1.7 + h).g * 2.0;
	float m = texture(macro, wpos.xz * 0.31).r;
	vec3 paint = (mod(id, 2.0) < 0.5 ? col_a : col_b) * (0.88 + 0.24 * h);
	// paint goes first where wheels run and on the raised edges
	float left = smoothstep(worn - 0.28, worn + 0.12, w0.r * 0.75 + (m - 0.5) * 0.7 + 0.42);
	vec3 a = mix(base_col * g, paint * (0.72 + 0.28 * g), left);
	vec4 mk = texture(marks, vec2(UV.x * 0.09 + 0.3 + 0.1 * h, UV.y / 90.0));
	a *= 1.0 - 0.55 * clamp(mk.r * 1.3 + mk.a * 0.25, 0.0, 1.0);
	float joint = smoothstep(0.012 + px, 0.012, min(f, 1.0 - f));
	a *= 1.0 - 0.75 * joint;
	float du = dust * clamp(smoothstep(0.25, 1.05, UV.x + (m - 0.5) * 1.0) * 0.95 + (1.0 - left) * 0.3 + joint * 0.5, 0.0, 1.0);
	a = mix(a, dust_col * (0.8 + 0.3 * m), du * 0.85);
	float sn = snow_edge * smoothstep(0.62, 0.8, m * 0.8 + g * 0.12 + UV.x * 0.22) * 0.9;
	a = mix(a, vec3(0.78, 0.81, 0.87), sn);
	a *= mix(1.0, 0.55, wetness);
	ALBEDO = a;
	ROUGHNESS = mix(mix(0.82, 0.55, left), 0.2, wetness * 0.85);
	SPECULAR = 0.4;
	NORMAL_MAP = texture(nrm, UV * 0.42 + vec2(h * 7.0, 0.0)).rgb;
	NORMAL_MAP_DEPTH = mix(0.8, 0.3, wetness);
	AO = 1.0 - joint * 0.6; AO_LIGHT_AFFECT = 0.5;
}
