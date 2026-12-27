shader_type spatial;
// Alpine snow marker pole, as in the concept art: orange with black bands at the top.
varying float h;
void vertex() { h = VERTEX.y; }
void fragment() {
	vec3 c = vec3(0.95, 0.30, 0.02);
	if (h > 0.98 || (h > 0.62 && h < 0.74)) { c = vec3(0.03); }
	ALBEDO = c;
	ROUGHNESS = 0.45;
}
