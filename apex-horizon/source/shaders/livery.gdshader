shader_type spatial;
// Car livery for the bodies made from the concept art by the image-to-3D step. Their baked texture has the
// right dark parts (glass, tyres, grilles, vents) but scrambles the paint scheme into camouflage, so the
// painted areas are redrawn here from the car's own shape: the livery of the concept, in clean panels.
uniform sampler2D tex : source_color, filter_linear_mipmap_anisotropic;
uniform vec3 bmin = vec3(-1.0);
uniform vec3 bsize = vec3(2.0);
uniform int livery = 0;
uniform vec3 c_base : source_color = vec3(0.8, 0.1, 0.1);
uniform vec3 c_acc : source_color = vec3(0.95);
uniform vec3 c_acc2 : source_color = vec3(0.03);
uniform float nose_sign = -1.0; // the nose points along -z (+1: +z)
uniform float dark_cut = 0.06;  // texture darker than this (grilles, vents, arches) stays as baked
uniform float glass_v = 0.7;    // the windows: the steep faces of the cabin above this height

varying vec3 lp;
varying vec3 ln;

void vertex() {
	lp = (VERTEX - bmin) / bsize;
	ln = NORMAL;
}

void fragment() {
	vec4 t = texture(tex, UV);
	float lum = dot(t.rgb, vec3(0.3, 0.59, 0.11));
	float u = nose_sign < 0.0 ? 1.0 - lp.z : lp.z; // 0 tail .. 1 nose
	float v = lp.y;                                   // 0 ground .. 1 roof
	float w = lp.x;                                   // 0 .. 1 across
	float side = abs(ln.x);
	float top = ln.y;
	vec3 col = c_base;
	float carbon = 0.0;
	if (livery == 1) {
		// twin white racing stripes over the bonnet, roof and tail
		float d = abs(w - 0.5);
		if (top > 0.25 && d > 0.035 && d < 0.11) col = c_acc;
		if (v < 0.16) col = c_acc2;
	} else if (livery == 2) {
		// a white swoosh rising along each flank toward the nose
		if (side > 0.45 && abs(v - (0.24 + 0.3 * u)) < 0.055 && u > 0.12) col = c_acc;
		if (v < 0.14) col = c_acc2;
	} else if (livery == 3) {
		// carbon bonnet and black sills on the bright body
		if (top > 0.45 && u > 0.52) carbon = 1.0;
		if (v < 0.17) col = c_acc2;
	} else if (livery == 4) {
		// white rally car with big angular red panels: red nose and bonnet, red slashes down the flanks
		float s = fract(u * 1.5 + v * 1.2);
		if ((u > 0.9 && v < 0.42) || (side > 0.4 && s < 0.28 && u > 0.2 && u < 0.8) || (top > 0.45 && u > 0.66 && abs(w - 0.5) > 0.12)) col = c_acc;
		if (v < 0.12) col = c_acc2;
	} else if (livery == 5) {
		// gold rally car with black bonnet centre and black slashes on the flanks
		float s2 = fract(u * 2.1 - v * 1.4);
		if (top > 0.4 && abs(w - 0.5) < 0.17 && u > 0.5) col = c_acc2;
		if (side > 0.4 && s2 < 0.22 && u > 0.15 && u < 0.85) col = c_acc2;
		if (v < 0.12) col = c_acc2;
	}
	float paint = smoothstep(dark_cut - 0.03, dark_cut + 0.03, lum);
	// the cabin glass: steep faces above the waistline in the middle of the car (the roof stays painted)
	float glass = step(glass_v, v) * step(top, 0.82) * step(0.2, u) * step(u, 0.82);
	vec3 carbon_col = vec3(0.045, 0.045, 0.05) * (0.85 + 0.3 * step(0.5, fract((UV.x + UV.y) * 220.0)));
	vec3 pc = mix(col, carbon_col, carbon);
	vec3 base = mix(t.rgb, pc, paint);
	ALBEDO = mix(base, vec3(0.015, 0.018, 0.022), glass);
	ROUGHNESS = mix(mix(0.5, mix(0.22, 0.35, carbon), paint), 0.04, glass);
	METALLIC = mix(0.05, 0.25, paint) * (1.0 - glass);
	CLEARCOAT = max(paint, glass);
	CLEARCOAT_ROUGHNESS = 0.06;
}
