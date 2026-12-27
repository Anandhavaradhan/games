shader_type particles;
// how the puffs leave the rear wheels: thrown up and sideways, dragged along by the car's wake, then slowed by the air
uniform vec3 car_vel = vec3(0.0);
uniform vec3 side = vec3(1.0, 0.0, 0.0);
uniform float half_track = 0.8;
uniform float across = 0.14;
uniform float inherit = 0.16;
uniform float still_run = 0.0;
uniform float up_v = 1.2;
uniform float spread_v = 0.9;
uniform float drag = 1.6;
uniform float rise = 0.15;
uniform vec3 wind = vec3(0.4, 0.0, 0.2);
uniform vec4 tint : source_color = vec4(0.7, 0.6, 0.5, 0.4);
uniform float step_t = 0.034;
uint hash(uint x) { x = ((x >> 16u) ^ x) * 0x45d9f3bu; x = ((x >> 16u) ^ x) * 0x45d9f3bu; x = (x >> 16u) ^ x; return x; }
float rnd(inout uint s) { s = hash(s + 0x9e3779b9u); return float(s & 0xffffffu) / 16777215.0; }
void start() {
	uint s = hash(NUMBER + 1u + RANDOM_SEED);
	if (rnd(s) > AMOUNT_RATIO) { ACTIVE = false; }
	float sd = rnd(s) < 0.5 ? -1.0 : 1.0;
	float lat = sd * half_track + (rnd(s) - 0.5) * 2.0 * across;
	TRANSFORM = mat4(1.0);
	TRANSFORM[3].xyz = EMISSION_TRANSFORM[3].xyz + side * lat + vec3(0.0, 0.05 + rnd(s) * 0.12, 0.0) - car_vel * step_t * rnd(s);
	VELOCITY = car_vel * inherit * (0.5 + rnd(s)) + vec3(0.0, up_v * (0.35 + rnd(s)), 0.0) + side * (sd * 0.35 + (rnd(s) - 0.5) * 2.0) * spread_v;
	CUSTOM = vec4(rnd(s) * 6.2832, 0.0, rnd(s), EMISSION_TRANSFORM[3].y);
	COLOR = vec4(tint.rgb * (0.9 + 0.2 * rnd(s)), tint.a * (0.6 + 0.8 * rnd(s)));
}
void process() {
	CUSTOM.y += DELTA / LIFETIME;
	vec3 w = wind;
	VELOCITY += (w - VELOCITY) * (1.0 - exp(-drag * DELTA)) + vec3(0.0, rise * DELTA, 0.0);
	// a picture has no moving car, so the ground runs away under it instead
	TRANSFORM[3].xyz -= car_vel * still_run * DELTA;
	if (CUSTOM.y >= 1.0) { ACTIVE = false; }
}
