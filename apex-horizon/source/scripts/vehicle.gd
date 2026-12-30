class_name Vehicle
extends RigidBody3D
## Raycast vehicle: suspension, combined-slip tyres, drivetrain, aero, assists.

signal reset_requested

const CLASS_SPEC := {
	"hyper":   {"wb": 2.72, "tf": 1.70, "tr": 1.66, "r": 0.355, "k": 70000.0, "travel": 0.14, "mu": 1.72, "ks": 0.09, "as": 0.13, "steer": 30.0, "cg": 0.38, "bal": 0.45, "redline": 9000.0, "idle": 1100.0, "gears": [3.2, 2.35, 1.82, 1.46, 1.2, 1.0, 0.84], "final": 3.4},
	"gt3":     {"wb": 2.70, "tf": 1.68, "tr": 1.64, "r": 0.345, "k": 60000.0, "travel": 0.13, "mu": 1.70, "ks": 0.1, "as": 0.14, "steer": 32.0, "cg": 0.42, "bal": 0.43, "redline": 8200.0, "idle": 1000.0, "gears": [3.1, 2.2, 1.72, 1.4, 1.17, 1.0], "final": 3.6},
	"rally":   {"wb": 2.56, "tf": 1.60, "tr": 1.58, "r": 0.345, "k": 38000.0, "travel": 0.24, "mu": 1.56, "ks": 0.12, "as": 0.17, "steer": 34.0, "cg": 0.5, "bal": 0.4, "redline": 7800.0, "idle": 1100.0, "gears": [3.3, 2.3, 1.75, 1.38, 1.12, 0.94], "final": 4.1},
	"formula": {"wb": 3.55, "tf": 1.62, "tr": 1.56, "r": 0.352, "k": 110000.0, "travel": 0.07, "mu": 1.90, "ks": 0.08, "as": 0.11, "steer": 22.0, "cg": 0.28, "bal": 0.46, "redline": 12500.0, "idle": 4000.0, "gears": [3.0, 2.3, 1.9, 1.62, 1.4, 1.22, 1.08, 0.96], "final": 3.2},
}
const SURFACE_MU := {"asphalt": 1.0, "kerb": 0.92, "concrete": 0.95, "grass": 0.62, "gravel": 0.62, "snow": 0.5, "dirt": 0.7, "sand": 0.58, "stone": 0.92}
const CURVE_C := 1.35       # shape of the tyre curve: best grip at a slip of about 1.1, and still 85 % of it in a full slide
const CURVE_B := 2.1

var car: Dictionary
var spec: Dictionary
var track: TrackData
var model: Node3D
var is_player := false
var ai_driven := false

# inputs
var throttle := 0.0
var brake_in := 0.0
var steer_in := 0.0
var handbrake := false
var assists := {"abs": true, "tc": true, "steer": true, "auto": true, "esc": true}

# drivetrain state
var gear := 1
var rpm := 1000.0
var electric := false
var shift_timer := 0.0
var speed := 0.0
var weather_grip := 1.0      # base weather multiplier (already includes car wet factor)
var weather_grip_raw := 1.0
var grip_scale := 1.0        # tuning
var down_scale := 1.0
var top_scale := 1.0
var steer_angle := 0.0
var wheels: Array = []
var surface := "asphalt"
var slip_amount := 0.0       # for audio / smoke
var on_ground := false
var track_index := 0
var airborne_t := 0.0
var drift_t := 0.0           # > 0 while you hold a slide you started yourself with the handbrake
var throttle_cut := 1.0      # stability control eases the engine while the tail is out
var loose := false           # the Drift / Loose setup
var _dir := Vector3.ZERO     # which way the car travelled a tick ago
var stuck_t := 0.0
var rail_hit := false        # touched the barrier this step, where and which way it pushes back: for dents and sounds
var rail_p := Vector3.ZERO
var rail_n := Vector3.ZERO
var crawl_t := 0.0
var lights_on := false
var head_lights: Array = []
var _tail: OmniLight3D
var _nose: OmniLight3D
var _fill: OmniLight3D
var _mass := 1200.0
var _ray := PhysicsRayQueryParameters3D.new()

func setup(car_def: Dictionary, trk: TrackData, tuning: String = "Balanced") -> void:
	car = car_def
	track = trk
	spec = CLASS_SPEC[car["cls"]]
	electric = car["id"] == "c02"
	_mass = float(car["mass"])
	mass = _mass
	gravity_scale = 1.0
	continuous_cd = true
	can_sleep = false
	contact_monitor = true
	max_contacts_reported = 4
	collision_layer = 2
	collision_mask = 1 | 2
	linear_damp_mode = RigidBody3D.DAMP_MODE_REPLACE
	angular_damp_mode = RigidBody3D.DAMP_MODE_REPLACE
	linear_damp = 0.0
	angular_damp = 0.3
	center_of_mass_mode = RigidBody3D.CENTER_OF_MASS_MODE_CUSTOM
	var h: float = car["hgt"]
	var l: float = car["len"]
	var w: float = car["wid"]
	center_of_mass = Vector3(0, float(spec["cg"]) - 0.05, (0.5 - float(spec["bal"])) * float(spec["wb"]) * -0.2)
	inertia = Vector3(_mass / 12.0 * (h * h + l * l) * 0.9, _mass / 12.0 * (w * w + l * l) * 0.85, _mass / 12.0 * (w * w + h * h) * 0.8)
	var pm := PhysicsMaterial.new()
	pm.friction = 0.25
	pm.bounce = 0.05
	physics_material_override = pm
	var cs := CollisionShape3D.new()
	var box := BoxShape3D.new()
	if car["cls"] == "formula":
		box.size = Vector3(w * 0.85, 0.55, l * 0.92)
		cs.position = Vector3(0, 0.45, 0)
	else:
		box.size = Vector3(w * 0.92, h * 0.62, l * 0.94)
		cs.position = Vector3(0, float(spec["r"]) * 0.55 + h * 0.31, 0)
	cs.shape = box
	add_child(cs)
	# stats -> performance
	var st: Array = car["stats"]
	var hand: float = st[2]
	grip_scale = 0.96 + 0.035 * (hand - 8.0)
	match tuning:
		"Wet Grip": grip_scale *= 1.02; down_scale = 1.15; top_scale = 0.97
		"Top Speed": down_scale = 0.7; top_scale = 1.04
		"Max Downforce": down_scale = 1.3; top_scale = 0.96; grip_scale *= 1.01
		"Drift / Loose": grip_scale *= 0.96; loose = true
	# wheels
	var wb: float = spec["wb"]
	var r: float = spec["r"]
	var mount_y: float = r + float(spec["travel"]) * 0.6
	var drive: String = car["drive"]
	for i in 4:
		var front := i < 2
		var left := i % 2 == 0
		var tw: float = (float(spec["tf"]) if front else float(spec["tr"])) * 0.5
		var wd := {
			"mount": Vector3(-tw if left else tw, mount_y, -wb * 0.5 if front else wb * 0.5),
			"front": front, "left": left, "r": r * (0.97 if front and car["cls"] == "formula" else 1.0),
			"omega": 0.0, "comp": 0.0, "prev_comp": 0.0, "contact": false, "point": Vector3.ZERO, "normal": Vector3.UP,
			"fz": 0.0, "slip": 0.0, "surface": "asphalt", "node": null, "spin": 0.0, "drive": 0.0, "lat_slip": 0.0, "long_slip": 0.0,
		}
		if drive == "awd":
			wd["drive"] = 0.38 if front else 0.62
		elif not front:
			wd["drive"] = 1.0
		wheels.append(wd)
	_ray.collision_mask = Track.L_GROUND | Track.L_KERB
	_ray.exclude = [get_rid()]

var model_y := 0.0

var damage: CarDamage

func attach_model(m: Node3D) -> void:
	model = m
	add_child(m)
	if damage == null:
		damage = CarDamage.new()
		damage.name = "Damage"
		add_child(damage)
	# put the model's ground plane where the tyres touch at rest
	model_y = -0.4 * float(spec["travel"]) + _mass * 9.81 * 0.25 / float(spec["k"])
	m.position.y = model_y
	var names := ["wheel_FL", "wheel_FR", "wheel_RL", "wheel_RR"]
	for i in 4:
		var wn := m.find_child(names[i], true, false)
		if wn:
			wheels[i]["node"] = wn
			wheels[i]["base_basis"] = (wn as Node3D).transform.basis
			var cal := (wn as Node3D).find_child("caliper_*", false, false) as Node3D
			wheels[i]["cal"] = cal; wheels[i]["cal_basis"] = cal.transform.basis if cal else Basis()
	for c in m.find_children("*", "MeshInstance3D", true, false):
		(c as MeshInstance3D).layers = 2 # a layer of their own: the red glow behind a car falls on the spray and the road, not on its own boot
	for c in m.find_children("headlight_spot*", "SpotLight3D", true, false):
		head_lights.append(c)
	for c in m.find_children("headlight_flare*", "MeshInstance3D", true, false):
		head_lights.append(c)

func set_lights(on: bool, boost := 1.0, dark := false) -> void:
	lights_on = on
	for l in head_lights:
		(l as Node3D).visible = on
		if l is SpotLight3D: (l as SpotLight3D).light_energy = 34.0 * boost # wet tarmac drinks the beams
	if model and model.has_meta("lens_mat"):
		var lm := model.get_meta("lens_mat") as StandardMaterial3D; lm.emission_enabled = on; lm.emission = Color(1.0, 0.93, 0.78); lm.emission_energy_multiplier = 2.6
	if is_player or not Game.is_mobile:
		# the red lamps colour the spray behind the car
		if _tail == null:
			_tail = OmniLight3D.new(); _tail.light_color = Color(1.0, 0.10, 0.05); _tail.light_energy = 1.5; _tail.omni_range = 5.5; _tail.shadow_enabled = false; _tail.light_cull_mask = 1; _tail.light_specular = 0.5; _tail.position = Vector3(0, 0.55, float(car["len"]) * 0.5 + 1.0); add_child(_tail)
		_tail.visible = on; _tail.light_energy = 1.5 if dark else (0.45 if boost > 1.0 else 0.12)
		# the white lamps show as streaks on the soaked road in front of the car
		if _nose == null:
			_nose = OmniLight3D.new(); _nose.light_color = Color(1.0, 0.96, 0.9); _nose.omni_range = 7.0; _nose.omni_attenuation = 1.3; _nose.shadow_enabled = false; _nose.light_cull_mask = 1; _nose.light_specular = 1.0; _nose.position = Vector3(0, 0.62, -float(car["len"]) * 0.5 - 0.9); add_child(_nose)
		_nose.visible = on; _nose.light_energy = 1.1 * boost if dark else 0.4
	if is_player:
		# storm light from the cloud above: the car stays readable against the dark road, as in the art
		if _fill == null:
			_fill = OmniLight3D.new(); _fill.light_color = Color(0.74, 0.83, 1.0); _fill.omni_range = 9.0; _fill.omni_attenuation = 0.7; _fill.shadow_enabled = false; _fill.light_cull_mask = 2; _fill.light_specular = 0.8; _fill.position = Vector3(1.2, 5.0, 0.6); add_child(_fill)
		_fill.visible = on and dark; _fill.light_energy = 2.6
	if model and model.has_meta("head_mat"):
		(model.get_meta("head_mat") as StandardMaterial3D).emission_energy_multiplier = 16.0 if on else 6.0

func gear_ratio() -> float:
	if electric:
		return 3.9 if gear >= 0 else -3.9
	var g: Array = spec["gears"]
	if gear < 0:
		return -3.2 * float(spec["final"])
	if gear == 0:
		return 0.0
	return float(g[clampi(gear - 1, 0, g.size() - 1)]) * float(spec["final"])

func max_gear() -> int:
	return 1 if electric else (spec["gears"] as Array).size()

func engine_torque(r_rpm: float) -> float:
	var st: Array = car["stats"]
	var acc: float = st[1]
	var p_kw: float = float(car["power"]) * (0.92 + 0.02 * (acc - 8.5))
	var red: float = spec["redline"]
	if electric:
		var w := maxf(r_rpm, 1.0) * TAU / 60.0
		return minf(1100.0, p_kw * 1000.0 / maxf(w, 200.0))
	var x := clampf(r_rpm / red, 0.0, 1.05)
	var peak_w := red * 0.88 * TAU / 60.0
	var tq_peak := p_kw * 1000.0 / peak_w * 1.18
	var shape := 0.62 + 0.55 * x - 0.32 * x * x
	if x > 0.98:
		shape *= maxf(0.0, 1.0 - (x - 0.98) * 18.0)
	return tq_peak * clampf(shape, 0.0, 1.0)

func _physics_process(dt: float) -> void:
	if car.is_empty():
		return
	var xf := global_transform
	var up := xf.basis.y
	var fwd := -xf.basis.z
	var v := linear_velocity
	speed = v.dot(fwd)
	var aspeed := absf(speed)
	shift_timer = maxf(0.0, shift_timer - dt)
	# --- steering
	var max_st: float = deg_to_rad(float(spec["steer"]))
	var as_: float = spec["as"]
	var half_wb: float = float(spec["wb"]) * 0.5
	var fwd_v := maxf(aspeed, 3.0)
	var rgt := xf.basis.x
	var yaw := angular_velocity.dot(up)                       # + turns left
	var going := signf(speed) if aspeed > 3.0 else 1.0
	var slide_r := atan2(v.dot(rgt) + yaw * half_wb, fwd_v)   # how far the tail runs out: + to the right of the nose
	var slide_f := atan2(v.dot(rgt) - yaw * half_wb, fwd_v)   # which way the front axle travels
	if handbrake and aspeed > 6.0:
		drift_t = 1.2
	elif drift_t > 0.0 and (absf(slide_r) < 0.12 or throttle < 0.15 or absf(steer_in) < 0.2): # let go of the gas or the wheel and it gathers itself up
		drift_t = maxf(0.0, drift_t - dt * 2.0)
	var drifting := drift_t > 0.0
	var target := steer_in * max_st
	var rate := 2.4 if not ai_driven else 3.5
	if assists["steer"]:
		if ai_driven:
			target = steer_in * lerpf(max_st, max_st * 0.18, clampf(aspeed / 75.0, 0.0, 1.0))
		if going > 0.0:
			# A full press asks for all the grip the front tyres have and no more: past that they only scrub.
			# When the tail runs out, the wheels point where the car is going, as a driver's hands would let them.
			var w_as := clampf((aspeed - 4.0) / 5.0, 0.0, 1.0)
			var hold := as_ * 1.05
			if ai_driven:
				target = lerpf(target, clampf(target, slide_f - hold * 1.15, slide_f + hold * 1.15), w_as)
			else:
				var out := signf(slide_r) * maxf(absf(slide_r) - as_ * 0.8, 0.0)
				var into := hold
				if steer_in * slide_r < 0.0: # steering further into the slide
					into = hold * (1.0 - 0.75 * clampf((absf(slide_r) - as_ * 1.1) / 0.3, 0.0, 1.0))
				var edge := clampf(slide_f + signf(steer_in) * into, -max_st, max_st)
				var asked := lerpf(clampf(out, -max_st, max_st), edge, absf(steer_in))
				target = lerpf(target, asked, w_as)
				rate = lerpf(2.4, 1.0, clampf((aspeed - 8.0) / 45.0, 0.0, 1.0)) * (1.0 if absf(target) > absf(steer_angle) and target * steer_angle >= 0.0 else 1.7)
	steer_angle = move_toward(steer_angle, target, rate * dt)
	# --- gearbox
	_auto_gearbox()
	var drive_ratio := gear_ratio()
	# driven wheel average speed -> rpm
	var w_avg := 0.0
	var dn := 0.0
	for w in wheels:
		if float(w["drive"]) > 0.0:
			w_avg += absf(float(w["omega"])); dn += 1.0
	w_avg /= maxf(dn, 1.0)
	var idle: float = spec["idle"]
	var red: float = spec["redline"]
	var wheel_rpm := w_avg * absf(drive_ratio) * 60.0 / TAU
	if gear == 0 or shift_timer > 0.0:
		rpm = lerpf(rpm, idle + throttle * (red - idle) * 0.8, 6.0 * dt)
	else:
		rpm = maxf(wheel_rpm, idle * (1.0 + throttle * 0.6) if aspeed < 4.0 else idle)
	rpm = clampf(rpm, idle * 0.9, red * 1.02)
	var eng_t := engine_torque(rpm) * throttle * throttle_cut
	throttle_cut = 1.0
	if rpm > red:
		eng_t = 0.0
	if shift_timer > 0.0:
		eng_t *= 0.15
	var axle_t := eng_t * drive_ratio * 0.9
	# --- aero
	var rho := 1.2
	var cda: float = float(car["cda"])
	var cla: float = float(car["cla"]) * down_scale
	var st: Array = car["stats"]
	var spd: float = st[0]
	cda *= (1.12 - 0.012 * spd) / top_scale
	var v2 := v.length_squared()
	if v2 > 1.0:
		apply_central_force(-v.normalized() * 0.5 * rho * cda * v2)
	var down := 0.5 * rho * cla * maxf(speed, 0.0) * maxf(speed, 0.0)
	var bal: float = spec["bal"]
	var wb: float = spec["wb"]
	apply_force(-up * down * bal, xf.basis * Vector3(0, 0.3, -wb * 0.5))
	apply_force(-up * down * (1.0 - bal), xf.basis * Vector3(0, 0.3, wb * 0.5))
	# --- wheels
	var space := get_world_3d().direct_space_state
	var k: float = spec["k"]
	var travel: float = spec["travel"]
	var corner_m := _mass * 0.25
	var damp := 2.0 * 0.42 * sqrt(k * corner_m)
	var mu_base: float = float(spec["mu"]) * grip_scale
	var ks: float = spec["ks"]
	var brake_tq := 4200.0 if car["cls"] != "formula" else 3600.0
	var contacts := 0
	slip_amount = 0.0
	var cov := track.covered[track_index] == 1 if track else false
	var wgrip := 1.0 if cov else weather_grip
	var comps := [0.0, 0.0, 0.0, 0.0]
	for i in 4:
		var w: Dictionary = wheels[i]
		var r: float = w["r"]
		var mount: Vector3 = xf * (w["mount"] as Vector3)
		var ray_len := travel + r
		_ray.from = mount + up * 0.2
		_ray.to = mount - up * ray_len
		var hit := space.intersect_ray(_ray)
		w["prev_comp"] = w["comp"]
		if hit.is_empty():
			w["contact"] = false
			w["comp"] = 0.0
			w["fz"] = 0.0
			# free spin decay / drive
			var om: float = w["omega"]
			om += (axle_t * float(w["drive"]) / 1.6) * dt
			om *= 0.995
			w["omega"] = om
			continue
		contacts += 1
		var dist: float = (hit["position"] as Vector3).distance_to(mount + up * 0.2) - 0.2
		var comp := clampf(ray_len - dist, 0.0, travel + 0.05)
		w["comp"] = comp
		comps[i] = comp
		w["contact"] = true
		w["point"] = hit["position"]
		var n: Vector3 = hit["normal"]
		w["normal"] = n
		var col: Object = hit["collider"]
		var surf := "asphalt"
		if col and col.has_meta("surface"):
			surf = str(col.get_meta("surface"))
		w["surface"] = surf
		var dcomp := (comp - float(w["prev_comp"])) / dt
		var fs := k * comp + damp * dcomp * (1.0 if dcomp > 0.0 else 0.7)
		if comp >= travel:
			fs += (comp - travel) * k * 12.0  # bump stop
		fs = maxf(fs, 0.0)
		w["fz"] = fs
	# anti-roll bars
	var arb_f := k * 0.6
	var arb_r := k * 0.45
	for axle in 2:
		var li := axle * 2
		var ri := axle * 2 + 1
		var diff: float = (float(comps[li]) - float(comps[ri])) * (arb_f if axle == 0 else arb_r)
		if wheels[li]["contact"]:
			wheels[li]["fz"] = maxf(0.0, float(wheels[li]["fz"]) + diff)
		if wheels[ri]["contact"]:
			wheels[ri]["fz"] = maxf(0.0, float(wheels[ri]["fz"]) - diff)
	for i in 4:
		var w: Dictionary = wheels[i]
		if not w["contact"]:
			continue
		var r: float = w["r"]
		var n: Vector3 = w["normal"]
		var p: Vector3 = w["point"]
		var fz: float = w["fz"]
		apply_force(n * fz, p - global_position)
		var front: bool = w["front"]
		var wf := fwd
		if front:
			wf = fwd.rotated(up, -steer_angle if true else 0.0)
		# note: positive steer_in = right; rotate forward clockwise when viewed from above
		wf = (wf - n * wf.dot(n)).normalized()
		var wr := wf.cross(n).normalized()
		var cv := v + angular_velocity.cross(p - (global_position + xf.basis * center_of_mass))
		var vx := cv.dot(wf)
		var vy := cv.dot(wr)
		var surf: String = w["surface"]
		var smu: float = SURFACE_MU.get(surf, 0.6)
		if surf != "asphalt" and surf != "kerb" and surf != "concrete":
			var wet: float = st[3]
			var wfac := clampf((wet - 7.0) / 3.0, 0.0, 1.0)
			smu = 1.0 - (1.0 - smu) * (1.0 - 0.5 * wfac)
		var mu := mu_base * smu * wgrip
		# load sensitivity
		var fz_n := fz / (corner_m * 9.81)
		mu *= clampf(1.08 - 0.08 * fz_n, 0.75, 1.1)
		# drive / brake torques
		var om: float = w["omega"]
		var t_drive := axle_t * float(w["drive"]) * 0.5
		var bt := brake_in * brake_tq * (0.6 if front else 0.4) * 2.0
		if handbrake and not front:
			bt += 6000.0
		var iw := 1.4
		var denom := maxf(absf(vx), 4.0)
		var fx := 0.0
		var fy := 0.0
		var subs := 6
		var hdt := dt / subs
		var locked := handbrake and not front
		# The aids share the tyre out: what cornering uses is not there for the engine or the brakes,
		# so a full press on the pedal takes only what is left.
		var side := absf(atan2(vy, denom)) / as_
		var left := sqrt(maxf(1.0 - 0.85 * minf(side * side, 1.0), 0.0))
		var free_drive := (3.2 if drifting else 1.7 if loose else 1.0) * (left if not (drifting or loose) else 1.0)
		var kd := ks * maxf(free_drive, 0.3)
		var kb := ks * maxf(left, 0.3)
		for s in subs:
			var kappa := (om * r - vx) / denom
			var alpha := atan2(vy, denom)
			var sx := kappa / ks
			var sy := alpha / as_
			var sl := sqrt(sx * sx + sy * sy)
			var fmag := mu * fz * sin(CURVE_C * atan(CURVE_B * sl)) / maxf(sl, 0.0001)
			if locked:
				fmag *= 0.6
			var gx := fmag * sx
			fx += gx / subs
			fy -= fmag * sy / subs
			# the tyre pushes back harder the faster the wheel slips: solved with that in mind, the wheel can't chatter
			om += (t_drive - gx * r) / iw * hdt / (1.0 + hdt * r * r * fmag / (iw * ks * denom))
			if assists["tc"] and absf(t_drive) > 1.0:
				if t_drive > 0.0 and (om * r - vx) / denom > kd:
					om = (vx + kd * denom) / r
				elif t_drive < 0.0 and (om * r - vx) / denom < -kd:
					om = (vx - kd * denom) / r
			# brake: never reverse the wheel
			var bdw := bt / iw * hdt
			if bt > 0.0:
				var om0 := om
				if absf(om) <= bdw:
					om = 0.0 if absf(vx) < 0.5 or bt > 50.0 else om
				else:
					om -= signf(om) * bdw
				if assists["abs"] and not locked and absf(vx) > 1.5:
					var keep := (vx - signf(vx) * kb * denom) / r
					if absf(om) < absf(keep) and keep * vx > 0.0:
						om = keep if absf(om0) > absf(keep) else om0
		w["omega"] = om
		w["long_slip"] = (om * r - vx) / denom
		w["lat_slip"] = atan2(vy, denom)
		var sl_tot := absf(float(w["long_slip"])) / ks + absf(float(w["lat_slip"])) / as_
		slip_amount = maxf(slip_amount, clampf((sl_tot - 0.9) * 0.8, 0.0, 1.0) * clampf(aspeed / 6.0, 0.0, 1.0))
		# low-speed stiction to stop creeping
		if absf(vx) < 1.2 and throttle < 0.05:
			fx += -vx * corner_m * 6.0 * clampf(fz / (corner_m * 9.81), 0.0, 1.5)
		if absf(vy) < 2.0 and aspeed < 3.0:
			fy += -vy * corner_m * 4.0
		apply_force(wf * fx + wr * fy, p - global_position)
	on_ground = contacts >= 2
	_hold_line(dt, v, slide_r, yaw, up, wgrip * mu_base, drifting)
	# limited slip: pull wheel speeds on each axle together
	for axle in 2:
		var a: Dictionary = wheels[axle * 2]
		var b2: Dictionary = wheels[axle * 2 + 1]
		var m := (float(a["omega"]) + float(b2["omega"])) * 0.5
		a["omega"] = lerpf(float(a["omega"]), m, 0.25)
		b2["omega"] = lerpf(float(b2["omega"]), m, 0.25)
	# rolling resistance
	if on_ground and aspeed > 0.5:
		apply_central_force(-v.normalized() * _mass * 9.81 * 0.012)
	# progress / recovery
	if track:
		track_index = track.nearest(global_position, track_index, 30)
		_barrier(dt)
	if not on_ground:
		airborne_t += dt
	else:
		airborne_t = 0.0
	if is_player and not ai_driven:
		# your own car is not taken away from where it is: on its side or roof, or hung up with the wheels in the air, it is
		# set back on its wheels on the spot. race.gd puts it back on the road once it is completely off the track.
		stuck_t = stuck_t + dt if (up.y < 0.5 or contacts < 2) and v.length() < 2.0 else 0.0
		if stuck_t > 1.5:
			set_upright()
		if global_position.y < -200.0:
			respawn()
		return
	if up.y < 0.3 or (aspeed < 1.0 and throttle > 0.5) or airborne_t > 4.0:
		stuck_t += dt
	else:
		stuck_t = 0.0
	# a rival wedged against a wall or another car may still creep along: put it back on the road too
	if ai_driven and aspeed < 4.0 and throttle > 0.25:
		crawl_t += dt
	else:
		crawl_t = maxf(0.0, crawl_t - dt * 0.5)
	if crawl_t > 3.5 or stuck_t > (2.5 if up.y < 0.3 or ai_driven else 5.0) or global_position.y < -200.0:
		respawn()

## Stability control: when the tail runs out further than the tyres can use, it turns the nose back towards
## the way the car is going, with no more force than braking one wheel would give. Off while you drift on purpose,
## apart from a stop before the car spins right round.
func _hold_line(dt: float, v: Vector3, slide: float, yaw: float, up: Vector3, mu: float, drifting: bool) -> void:
	var flat := v - up * v.dot(up)
	var turn := 0.0
	if flat.length() > 6.0 and _dir.length() > 6.0:
		turn = _dir.signed_angle_to(flat, up) / dt
	_dir = flat
	if not assists["esc"] or not on_ground or absf(speed) + absf(v.dot(global_transform.basis.x)) < 6.0:
		return
	var from: float = float(spec["as"]) * 0.9
	if drifting or loose:
		from = 0.55
	var over := absf(slide) - from
	if over <= 0.0:
		return
	var out := yaw - turn # how fast the nose leaves the way the car travels
	var want := -signf(slide) * over * 26.0 - out * 7.0 * clampf(over / 0.05, 0.0, 1.0)
	if want * slide > 0.0:
		want = 0.0 # it is coming back by itself
	want = clampf(want, -4.0 * mu, 4.0 * mu)
	apply_torque(up * want * inertia.y)
	throttle_cut = clampf(1.0 - over * 6.0, 0.15, 1.0)

func _auto_gearbox() -> void:
	if electric:
		if brake_in > 0.5 and speed < 0.8 and throttle < 0.1:
			gear = -1
		elif throttle > 0.05 and gear < 0 and speed > -1.0:
			gear = 1
		elif gear == 0:
			gear = 1
		return
	if not assists["auto"]:
		return
	var red: float = spec["redline"]
	if gear < 0:
		if throttle > 0.05 and speed > -1.0:
			gear = 1
		return
	if brake_in > 0.5 and speed < 0.8 and throttle < 0.1:
		gear = -1
		return
	if gear == 0:
		gear = 1
	if shift_timer > 0.0:
		return
	if rpm > red * 0.93 and gear < max_gear():
		gear += 1
		shift_timer = 0.12
	elif gear > 1:
		var g: Array = spec["gears"]
		var lower := float(g[gear - 2]) / float(g[gear - 1])
		if rpm * lower < red * 0.78 and (rpm < red * 0.55 or brake_in > 0.3):
			gear -= 1
			shift_timer = 0.08

func shift(dir: int) -> void:
	if electric or shift_timer > 0.0:
		return
	gear = clampi(gear + dir, -1, max_gear())
	shift_timer = 0.12

## how far a point lies from the middle of the road, measured on the smooth line between the track's samples
func _across(p: Vector3) -> Array:
	var i := track_index
	var fr := 0.0
	for k in 3:
		var a := (p - track.pts[i]).dot(track.fwd[i]) / track.step
		var w := floori(a)
		if w == 0 or k == 2:
			fr = clampf(a, 0.0, 1.0)
			break
		i = ((i + clampi(w, -6, 6)) % track.n + track.n) % track.n
	var j := (i + 1) % track.n
	var r := track.right[i].lerp(track.right[j], fr).normalized()
	var c := track.pts[i].lerp(track.pts[j], fr)
	return [(p - c).dot(r), r, p.y - c.y, track.covered[i] == 1]

const BARRIER_H := 1.1

## The barrier on both sides of the road, met as one smooth line: the car slides along it, turns with it and loses speed
## to it, with no joint or wall end to trip over. A car high enough goes over, and one that is past it is let go.
func _barrier(dt: float) -> void:
	rail_hit = false
	if freeze:
		return
	var line := track.width * 0.5 + float(Track.SHOULDERS.get(str(track.world["biome"]), 3.0)) + 0.25
	var lat0 := track.lateral(global_position, track_index)
	var v := linear_velocity
	if absf(lat0) >= line: # more than half over it: it tips over to the far side instead of hanging in the barrier
		var rs := track.right[track_index] * signf(lat0)
		var b0 := global_transform.basis
		var half := absf(b0.x.dot(rs)) * float(car["wid"]) * 0.5 + absf(b0.z.dot(rs)) * float(car["len"]) * 0.5
		var h0 := global_position.y - track.pts[track_index].y
		if absf(lat0) < line + half + 0.3 and h0 < 0.9 and h0 > -2.0 and linear_velocity.dot(rs) < 4.0:
			linear_velocity += rs * minf(4.0 - linear_velocity.dot(rs), 30.0 * dt)
		return
	if absf(lat0) + float(car["len"]) * 0.6 + v.length() * dt < line:
		return
	var b := global_transform.basis
	var hx := float(car["wid"]) * 0.46
	var hz := float(car["len"]) * 0.47
	var y0 := float(spec["r"]) * 0.55
	var heights := [y0] if b.y.y > 0.8 else [y0, y0 + float(car["hgt"]) * 0.6]
	var com := global_transform * center_of_mass
	var cons: Array = []
	for x: float in [-hx, hx]:
		for z: float in [-hz, 0.0, hz]:
			for y: float in heights:
				var p := global_transform * Vector3(x, y, z)
				var q := _across(p)
				var lat: float = q[0]
				var gap := line - absf(lat)
				if gap > 1.5 or float(q[2]) > (4.0 if q[3] else BARRIER_H) or float(q[2]) < -2.0:
					continue
				var n := -(q[1] as Vector3) * signf(lat)
				n.y = 0.0
				n = n.normalized()
				var rc := p - com
				rc.y = 0.0
				var tg := Vector3(-n.z, 0.0, n.x)
				var rn := Vector3.UP.cross(rc).dot(n)
				var rt := Vector3.UP.cross(rc).dot(tg)
				cons.append([n, tg, rn, rt, gap, 1.0 / (1.0 / _mass + rn * rn / inertia.y), 1.0 / (1.0 / _mass + rt * rt / inertia.y), 0.0, 0.0, p])
	if cons.is_empty():
		return
	var wy := angular_velocity.y
	var v0 := v
	var w0 := wy
	for c in cons: # how fast each corner may still move towards the barrier, and how much it springs back
		var vn := v.dot(c[0]) + wy * float(c[2])
		var gap: float = c[4]
		var goal := -gap / dt if gap > 0.0 else minf(-gap * 6.0, 2.5)
		if vn < -3.0 and vn < goal:
			goal = maxf(goal, -vn * 0.08)
		c.append(goal)
	for it in 6:
		for c in cons:
			var n: Vector3 = c[0]
			var jn := maxf(float(c[7]) + (float(c[10]) - (v.dot(n) + wy * float(c[2]))) * float(c[5]), 0.0)
			var dj := jn - float(c[7])
			c[7] = jn
			v += n * dj / _mass
			wy += float(c[2]) * dj / inertia.y
			var tg: Vector3 = c[1]
			var jt := clampf(float(c[8]) - (v.dot(tg) + wy * float(c[3])) * float(c[6]), -0.25 * jn, 0.25 * jn)
			dj = jt - float(c[8])
			c[8] = jt
			v += tg * dj / _mass
			wy += float(c[3]) * dj / inertia.y
	var best := 0.0
	for c in cons:
		if float(c[7]) > best:
			best = c[7]
			rail_hit = true
			rail_p = c[9]
			rail_n = c[0]
	if rail_hit:
		linear_velocity += v - v0
		angular_velocity.y += wy - w0

func respawn(idx: int = -1) -> void:
	if not track:
		return
	var i := track_index if idx < 0 else idx
	i = (i - 6 + track.n) % track.n
	var p := track.pts[i] + track.right[i] * track.line_off[i] * 0.5 + Vector3.UP * 0.9
	var f := track.fwd[i]
	global_transform = Transform3D(Basis.looking_at(f, Vector3.UP), p)
	linear_velocity = f * 12.0
	angular_velocity = Vector3.ZERO
	for w in wheels:
		w["omega"] = 12.0 / float(w["r"])
	stuck_t = 0.0
	crawl_t = 0.0
	airborne_t = 0.0
	track_index = i
	reset_requested.emit()

## back on its wheels where it lies, facing the way it faced, clear of the barrier beside it
func set_upright() -> void:
	stuck_t = 0.0
	var f := -global_transform.basis.z
	f.y = 0.0
	f = f.normalized() if f.length() > 0.3 else (track.fwd[track_index] if track else Vector3.FORWARD)
	var p := global_position
	if track:
		var r := track.right[track_index]
		var lat := track.lateral(p, track_index)
		var line := track.width * 0.5 + float(Track.SHOULDERS.get(str(track.world["biome"]), 3.0)) + 0.25
		var room := line - 0.15 - absf(f.cross(Vector3.UP).dot(r)) * float(car["wid"]) * 0.5 - absf(f.dot(r)) * float(car["len"]) * 0.5
		if absf(lat) < line:
			p -= r * (lat - clampf(lat, -room, room))
	var q := PhysicsRayQueryParameters3D.create(p + Vector3.UP * 1.5, p + Vector3.DOWN * 6.0, Track.L_GROUND | Track.L_KERB)
	var hit := get_world_3d().direct_space_state.intersect_ray(q)
	if not hit.is_empty():
		p.y = (hit["position"] as Vector3).y + 0.35
	global_transform = Transform3D(Basis.looking_at(f, Vector3.UP), p)
	linear_velocity = Vector3.ZERO
	angular_velocity = Vector3.ZERO

func place_at(i: int, lateral: float, back: float) -> void:
	i = (i % track.n + track.n) % track.n
	var p := track.pts[i] + track.right[i] * lateral - track.fwd[i] * back + Vector3.UP * (0.4 * float(spec["travel"]) - _mass * 9.81 * 0.25 / float(spec["k"]) + 0.012)
	global_transform = Transform3D(Basis.looking_at(track.fwd[i], Vector3.UP), p)
	linear_velocity = Vector3.ZERO
	angular_velocity = Vector3.ZERO
	track_index = i

func _process(dt: float) -> void:
	# visual wheels
	var up := global_transform.basis.y
	for i in wheels.size():
		var w: Dictionary = wheels[i]
		var node: Node3D = w["node"]
		if node == null:
			continue
		var r: float = w["r"]
		var mount: Vector3 = w["mount"]
		var y := mount.y - float(spec["travel"]) - r + float(w["comp"]) if w["contact"] else mount.y - float(spec["travel"]) - r + 0.02
		node.position = Vector3(mount.x, y + r - model_y, mount.z)
		w["spin"] = fmod(float(w["spin"]) + float(w["omega"]) * dt, TAU)
		var st := -steer_angle if w["front"] else 0.0
		var b: Basis = w.get("base_basis", Basis())
		var spun := Basis(Vector3.RIGHT, -float(w["spin"])) * b
		node.transform.basis = Basis(Vector3.UP, st) * spun
		if w.get("cal") != null:
			(w["cal"] as Node3D).transform.basis = spun.inverse() * (w["cal_basis"] as Basis) # the caliper holds still
