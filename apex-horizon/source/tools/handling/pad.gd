extends Node3D
## Handling pad: every car on a flat sheet of asphalt with a player's on/off inputs. Not in the game's packages.
## godot --headless --path . res://tools/handling/pad.tscn -- --grip=1.0
var runs: Array = []
var t := 0.0
var grips := [1.0]
var only := ""
var off: Array = []
const T_END := 9.0

func _ready() -> void:
	for a in OS.get_cmdline_user_args():
		if a.begins_with("--grip="):
			grips = Array(a.substr(7).split(",")).map(func(x): return float(x))
		if a.begins_with("--off="):
			off = Array(a.substr(6).split(","))
		if a.begins_with("--only="):
			only = a.substr(7)
	var sb := StaticBody3D.new(); sb.set_meta("surface", "asphalt"); sb.collision_layer = 1
	var cs := CollisionShape3D.new(); var bx := BoxShape3D.new(); bx.size = Vector3(8000, 2, 8000); cs.shape = bx
	cs.position.y = -1.0
	sb.add_child(cs); add_child(sb)
	var id := 0
	for g in grips:
		for c in DB.CARS:
			for test in ["launch", "brake", "turn60", "turn100", "turn160", "exit50", "exit90", "flick", "trail", "lift", "hand", "gust", "drift", "power"]:
				if only != "" and not test in only.split(","):
					continue
				var v := Vehicle.new()
				add_child(v)
				v.setup(c, null, "Drift / Loose" if test == "power" else "Balanced")
				for k in off:
					v.assists[k] = false
				v.is_player = true
				v.collision_layer = 0; v.collision_mask = 1
				v.weather_grip = DB.car_weather_grip(c, g)
				v.global_position = Vector3(0, 0.35, 0)
				var v0 := 0.0
				match test:
					"brake": v0 = 100.0
					"turn60": v0 = 60.0
					"turn100", "trail", "lift", "flick", "gust": v0 = 110.0
					"turn160": v0 = 160.0
					"exit50": v0 = 50.0
					"exit90": v0 = 90.0
					"hand", "drift": v0 = 70.0
					"power": v0 = 60.0
				if test == "turn100": v0 = 100.0
				v0 /= 3.6
				v.linear_velocity = Vector3(0, 0, -v0)
				for w in v.wheels:
					w["omega"] = v0 / float(w["r"])
				if not v.electric:
					var gg: Array = v.spec["gears"]
					for k in gg.size():
						v.gear = k + 1
						if v0 / float(v.spec["r"]) * float(gg[k]) * float(v.spec["final"]) * 60.0 / TAU < float(v.spec["redline"]) * 0.85:
							break
				runs.append({"v": v, "test": test, "g": g, "car": c["id"], "v0": v0, "beta": 0.0, "spin": -1.0, "lat": 0.0, "nl": 0, "t100": -1.0, "stop": -1.0, "kap": 0.0, "x": 0.0, "slide": 0.0, "end": 0.0, "yaw": 0.0, "py": 0.0, "h": 0.0})
	process_physics_priority = -10

func _physics_process(dt: float) -> void:
	t += dt
	for r in runs:
		var v: Vehicle = r["v"]
		var f := -v.global_transform.basis.z
		var rt := v.global_transform.basis.x
		var vel := v.linear_velocity
		var spd := vel.length()
		var beta := rad_to_deg(absf(atan2(vel.dot(rt), vel.dot(f)))) if spd > 4.0 else 0.0
		v.throttle = 0.0; v.brake_in = 0.0; v.steer_in = 0.0; v.handbrake = false
		var tt := t - 0.6
		var settled := tt > 0.0
		if not settled:
			v.throttle = clampf((float(r["v0"]) - spd) * 0.4, 0.0, 1.0)
			r["h"] = 0.0
			r["p0"] = v.global_position
			continue
		match r["test"]:
			"launch":
				v.throttle = 1.0
				if r["t100"] < 0.0 and spd > 27.78: r["t100"] = tt
				if tt < 6.0: r["end"] = spd * 3.6
			"brake":
				v.brake_in = 1.0
				if r["stop"] < 0.0 and spd < 0.6: r["stop"] = (v.global_position - r["p0"]).length()
				if r["stop"] > 0.0: v.brake_in = 0.0
			"turn60", "turn100", "turn160":
				v.steer_in = 1.0 if tt < 5.0 else 0.0
				v.throttle = clampf((float(r["v0"]) - spd) * 0.5, 0.0, 1.0) if tt < 5.0 else 0.0
				if tt > 1.2 and tt < 4.0 and r["spin"] < 0.0:
					var om := v.angular_velocity.y
					r["lat"] += absf(om) * spd / 9.81; r["nl"] += 1
			"exit50", "exit90":
				v.steer_in = 1.0 if tt < 3.0 else 0.0
				v.throttle = 0.0 if tt < 0.6 else 1.0
			"flick":
				v.throttle = 1.0
				v.steer_in = -1.0 if tt < 0.5 else (1.0 if tt < 1.1 else 0.0)
			"trail":
				v.steer_in = 1.0 if tt < 3.0 else 0.0
				v.brake_in = 1.0 if tt > 0.4 and tt < 2.2 else 0.0
			"lift":
				v.steer_in = 1.0 if tt < 3.5 else 0.0
				v.throttle = 1.0 if tt < 1.5 else 0.0
			"hand":
				v.steer_in = 1.0 if tt < 1.6 else (-1.0 if beta > 25.0 and tt < 3.5 else 0.0)
				v.handbrake = tt > 0.25 and tt < 0.9
				v.throttle = 1.0 if tt > 0.9 else 0.0
			"drift": # handbrake turn-in, then hold the wheel and the gas
				v.steer_in = 1.0 if tt < 5.0 else 0.0
				v.handbrake = tt > 0.25 and tt < 0.9
				v.throttle = 1.0 if tt > 0.7 and tt < 5.0 else 0.0
			"power": # the Drift / Loose setup, full gas in a bend
				v.steer_in = 1.0 if tt < 4.0 else 0.0
				v.throttle = 1.0 if tt < 4.0 else 0.0
			"gust":
				v.throttle = 0.6
				if tt < 0.3: v.apply_torque(Vector3(0, v.mass * 14.0, 0))
		for w in v.wheels:
			if absf(w["long_slip"]) > r["kap"]: r["kap"] = absf(w["long_slip"])
		if beta > r["beta"] and tt < 7.5: r["beta"] = beta
		if beta > 60.0 and r["spin"] < 0.0: r["spin"] = tt
		if beta > 9.0: r["slide"] += dt
	if t > T_END:
		_report()
		get_tree().quit()

func _report() -> void:
	var tests := []
	for r in runs:
		if not r["test"] in tests: tests.append(r["test"])
	for g in grips:
		print("== grip %.2f" % g)
		for test in tests:
			var line := "%-8s" % test
			for r in runs:
				if r["g"] != g or r["test"] != test: continue
				var s := ""
				match test:
					"launch": s = "%.1fs k%.2f" % [r["t100"], r["kap"]]
					"brake": s = "%.0fm b%.0f" % [r["stop"], r["beta"]]
					"turn60", "turn100", "turn160": s = "%.2fg b%.0f" % [r["lat"] / maxf(r["nl"], 1), r["beta"]]
					_: s = "b%.0f s%.1f" % [r["beta"], r["slide"]]
				if r["spin"] >= 0.0: s += "*"
				line += " %11s" % s
			print(line)
