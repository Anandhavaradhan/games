shader_type spatial;
// Tyre: tread and side wall worked out from the distance to the axle; x is the axle, outside to +x. Drawn by tools/cars2.
uniform float R = 0.345;
uniform float rim = 0.245;
uniform int tread = 0;            // 0 road, 1 slick, 2 gravel
uniform vec3 letter : source_color = vec3(0.10);
uniform float letter_on = 0.5;
uniform float dust = 0.0;
uniform vec3 dust_col : source_color = vec3(0.35, 0.25, 0.18);
uniform sampler2D word : filter_linear_mipmap_anisotropic, repeat_disable;
varying vec3 lp; varying vec3 ln;
void vertex() { lp = VERTEX; ln = NORMAL; }
float h1(float p) { return fract(sin(p * 91.7) * 4358.5); }
void fragment() {
	float r = length(lp.yz); float an = atan(lp.z, lp.y); vec3 n = normalize(ln); float side = smoothstep(0.55, 0.85, abs(n.x)); float t = (r - rim) / (R - rim);
	float g = 0.0; float edge = smoothstep(0.004, 0.012, R - r);
	if (tread == 0) { float x = abs(lp.x) / 0.028; g = smoothstep(0.86, 0.95, abs(fract(x) * 2.0 - 1.0)) * step(abs(lp.x), 0.1); float s = fract(an * 9.5 + abs(lp.x) * 16.0); g = max(g, smoothstep(0.90, 0.97, abs(s * 2.0 - 1.0)) * 0.7); }
	else if (tread == 2) { float row = floor((lp.x + 0.2) / 0.034); float u = fract(an * 8.0 + mod(row, 2.0) * 0.5); float v = fract((lp.x + 0.2) / 0.034); g = max(smoothstep(0.66, 0.78, abs(u * 2.0 - 1.0)), smoothstep(0.72, 0.86, abs(v * 2.0 - 1.0))); }
	else { g = 0.10 * step(0.5, h1(floor(r * 900.0))) * side; }
	g *= 1.0 - side;
	vec3 a = mix(vec3(0.030, 0.029, 0.028), vec3(0.023, 0.0225, 0.022), side); a *= 1.0 - 0.75 * g;
	// rings and fine ribs on the side wall
	float ring = smoothstep(0.5, 0.0, abs(t - 0.26) * 26.0) + smoothstep(0.5, 0.0, abs(t - 0.80) * 26.0); float ribs = step(0.5, fract(an * 60.0)) * smoothstep(0.84, 0.88, t) * (1.0 - step(0.98, t));
	a *= 1.0 + side * (0.5 * ring - 0.25 * ribs);
	// lettering, twice around the outer wall
	if (lp.x > 0.0) { float k = an / 6.28318 * 2.0; float u = fract(k + 0.5); float U = (0.5 - u) / 0.60 + 0.5; float V = 1.0 - (t - 0.36) / 0.36; if (U > 0.0 && U < 1.0 && V > 0.0 && V < 1.0) { a = mix(a, letter, texture(word, vec2(U, V)).r * letter_on * side); } }
	float d = dust * mix(0.55 + 0.45 * g, 0.75, side);
	ALBEDO = mix(a, dust_col, d); ROUGHNESS = mix(mix(0.86, 0.62, side), 0.95, d); SPECULAR = 0.18; METALLIC = 0.0;
	AO = COLOR.a * (1.0 - 0.6 * g); AO_LIGHT_AFFECT = 0.4;
}
