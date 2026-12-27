class_name AIDriver
extends RefCounted
## Drives a Vehicle along the racing line using a precomputed speed profile, with simple overtaking and avoidance.

var car: Vehicle
var td: TrackData
var skill := 0.95          # 0.85 .. 1.0 fraction of the limit speed
var aggression := 0.5
var vprof := PackedFloat32Array()
var lane := 0.0            # extra lateral offset used to pass or avoid
var _lane_t := 0.0
var _steer_i := 0.0
var _prev_err := 0.0
var _rng := RandomNumberGenerator.new()

static var _cache := {}

## Speed profile along the racing line for a given grip multiplier (shared by all AIs on the track).
static func profile(t: TrackData, grip: float, mu: float, cla_per_mass: float) -> PackedFloat32Array:
	var key := "%s_%.2f_%.2f_%.4f" % [t.id, grip, mu, cla_per_mass]
	if _cache.has(key):
		return _cache[key]
	var n := t.n
	var pts := PackedVector2Array(); pts.resize(n)
	for i in n:
		var p := t.line_point(i)
		pts[i] = Vector2(p.x, p.z)
	var v := PackedFloat32Array(); v.resize(n)
	var g := 9.81
	for i in n:
		var a := pts[(i - 4 + n) % n]; var b := pts[i]; var c := pts[(i + 4) % n]
		var ab := b - a; var bc := c - b
		var cross := ab.x * bc.y - ab.y * bc.x
		var k := 2.0 * absf(cross) / maxf(ab.length() * bc.length() * (c - a).length(), 0.001)
		var m := mu * grip
		# v^2 * k = m * (g + cla_m * v^2)  ->  v^2 = m g / (k - m cla_m)
		var vm := 60.0
		for it in 5: # tyres grip a little less per kilo as the wings press harder, so settle on the speed step by step
			var me := m * clampf(1.08 - 0.08 * (1.0 + cla_per_mass * vm * vm / g), 0.75, 1.1); var den := k - me * cla_per_mass
			vm = lerpf(vm, 95.0 if den <= 0.00005 else minf(sqrt(me * g / den), 95.0), 0.7)
		v[i] = minf(vm, 95.0)
	# braking backward pass (2 laps to wrap) and acceleration forward pass
	var dec := 9.81 * mu * grip * 0.82
	for rep in 2:
		for j in range(n - 1, -1, -1):
			var nx := v[(j + 1) % n]
			v[j] = minf(v[j], sqrt(nx * nx + 2.0 * dec * t.step))
	var acc := 7.0 * grip
	for rep in 2:
		for j in n:
			var pv := v[(j - 1 + n) % n]
			v[j] = minf(v[j], sqrt(pv * pv + 2.0 * acc * t.step))
	_cache[key] = v
	return v

func setup(c: Vehicle, t: TrackData, sk: float, seed_v: int) -> void:
	car = c
	td = t
	skill = sk
	_rng.seed = seed_v
	aggression = _rng.randf_range(0.3, 0.9)
	car.ai_driven = true
	refresh_profile()

func refresh_profile() -> void:
	var mu: float = float(car.spec["mu"]) * car.grip_scale
	var cla_m: float = float(car.car["cla"]) * 0.5 * 1.2 / float(car.car["mass"])
	vprof = profile(td, car.weather_grip, mu * lerpf(0.86, 0.92, clampf((car.weather_grip - 0.6) / 0.35, 0.0, 1.0)), cla_m) # a wider margin on a wet road

func drive(dt: float, others: Array, active: bool) -> void:
	if not active:
		car.throttle = 0.0
		car.brake_in = 1.0
		car.steer_in = 0.0
		return
	var i := car.track_index
	var spd := car.speed
	var look := int(clampf(4.0 + spd * 0.55 / td.step, 4.0, 30.0))
	# avoidance: look for a car close ahead in our path
	var want_lane := 0.0
	var my_lat := td.lateral(car.global_position, i)
	for o in others:
		if o == car:
			continue
		var ov: Vehicle = o
		var rel := ov.global_position - car.global_position
		var fwd := -car.global_transform.basis.z
		var ahead := rel.dot(fwd)
		if ahead < -2.0 or ahead > 18.0 + spd * 0.3:
			continue
		var olat := td.lateral(ov.global_position, ov.track_index)
		var line_lat: float = td.line_off[i] + lane
		if absf(olat - line_lat) < 2.4:
			var closing := spd - ov.speed
			if closing > -1.0:
				var room_l := olat - (-td.width * 0.5 + 1.4)
				var room_r := (td.width * 0.5 - 1.4) - olat
				want_lane = (-2.8 if room_l > room_r else 2.8) * (0.6 + aggression * 0.5)
				want_lane = clampf(olat + want_lane, -td.width * 0.5 + 1.3, td.width * 0.5 - 1.3) - float(td.line_off[i])
	_lane_t = move_toward(_lane_t, want_lane, dt * 2.2)
	lane = _lane_t
	var target := td.line_point(i + look) + td.right[(i + look) % td.n] * lane
	var to := target - car.global_position
	var fwd := -car.global_transform.basis.z
	var rgt := car.global_transform.basis.x
	var err := atan2(to.dot(rgt), to.dot(fwd))
	var max_st := deg_to_rad(float(car.spec["steer"]))
	var d := (err - _prev_err) / maxf(dt, 0.001)
	_prev_err = err
	var s := clampf((err * 1.6 + d * 0.08) / max_st, -1.0, 1.0)
	# counter-steer when the rear steps out
	var vel := car.linear_velocity
	if vel.length() > 5.0:
		var slip := atan2(vel.dot(rgt), vel.dot(fwd))
		s = clampf(s + slip * 0.6, -1.0, 1.0)
	car.steer_in = s
	var vt: float = vprof[(i + 3) % td.n] * skill
	if lane != 0.0:
		vt *= 0.985
	var dv := vt - spd
	if dv > 0.5:
		car.throttle = clampf(dv * 0.35 + 0.35, 0.0, 1.0)
		car.brake_in = 0.0
	elif dv < -1.5:
		car.throttle = 0.0
		car.brake_in = clampf(-dv * 0.18, 0.0, 1.0)
	else:
		car.throttle = clampf((dv + 1.5) * 0.25, 0.0, 0.5) # ease off as the speed goes over the target, so a strong car settles down before a hairpin
		car.brake_in = 0.0
	# stability: lift if sliding a lot
	if car.slip_amount > 0.6:
		car.throttle *= lerpf(0.6, 0.6 if car.weather_grip > 0.85 else 0.22, clampf((car.slip_amount - 0.6) / 0.35, 0.0, 1.0)) # on snow and in the wet, off the power until it grips again
