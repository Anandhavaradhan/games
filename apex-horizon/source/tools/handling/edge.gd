extends RefCounted
## Checks when your car is put back on the track (--live --thumb=edge): at places all round the lap it is driven along the
## strip beside the road, pushed against the barrier, stopped across the road, rolled on its roof, hung on the barrier,
## driven at it flat out, and thrown over it on both sides. Only the last may bring it back. Not in the packages.
var CASES := Array(str(Game.shot_args.get("only", "strip,push,stop,roof,hung,crash,over_l,over_r")).split(","))
const LEN := {"strip": 5.0, "push": 8.0, "stop": 7.0, "roof": 8.0, "hung": 5.0, "crash": 9.0, "scrape": 45.0, "over_l": 4.0, "over_r": 4.0}
var places := int(Game.shot_args.get("places", "6"))
var k := -1
var t := 0.0
var t_end := 0.0
var side := 1.0
var i0 := 0
var n0 := 0
var res0 := 0
var resets := 0
var p0 := Vector3.ZERO
var hooked := false
var out_t := 0.0
var worst_out := 0.0
var was_out := false
var wheels_off := 0.0
var back_at := -1.0
var v_was := Vector3.ZERO
var skip_t := 0.0
var snags: Array = []
var res := {}
var bad: Array = []
var last := ""
var hist: Array = []

## whole car past the barrier line, or fallen off: worked out from its eight corners, apart from the game's own rule
func _outside(race: Node) -> bool:
	var v: Vehicle = race.player
	var td: TrackData = race.td
	var i := v.track_index
	if v.global_position.y - td.pts[i].y < -3.0:
		return true
	var line: float = td.width * 0.5 + race.track.SHOULDER_W + 0.25
	var lo := 1e9
	for x: float in [-0.5, 0.5]:
		for z: float in [-0.5, 0.5]:
			var c := v.global_transform * Vector3(x * float(v.car["wid"]), 0.4, z * float(v.car["len"]))
			lo = minf(lo, absf(td.lateral(c, i)))
	return lo > line - 0.1

func tick(race: Node, dt: float) -> void:
	var v: Vehicle = race.player
	var td: TrackData = race.td
	var hw := td.width * 0.5
	var line: float = hw + race.track.SHOULDER_W + 0.25
	if not hooked:
		hooked = true
		v.reset_requested.connect(func(): resets += 1)
	v.ai_driven = false
	if k >= places * CASES.size():
		return
	t += dt
	if t >= t_end:
		if k >= 0:
			_finish(race)
		k += 1
		if k >= places * CASES.size():
			Game.shot_args["live"] = "0"
			return
		_begin(race)
	var c: String = CASES[k % CASES.size()]
	var lat := td.lateral(v.global_position, v.track_index)
	var f := -v.global_transform.basis.z
	var out := _outside(race)
	if race.returns > n0 and back_at < 0.0:
		back_at = t
		print("PUTBACK %s t=%.1f last=%s" % [c, t, last])
		for hh in range(0, hist.size(), 6): print("   ", hist[hh])
		if not was_out:
			bad.append("%s i=%d side=%d: put back at %.1fs while not completely off" % [c, i0, side, t])
	if out and back_at < 0.0:
		out_t += dt
		worst_out = maxf(worst_out, out_t)
	else:
		out_t = 0.0
	was_out = out
	last = "i=%d lat=%.1f h=%.1f v=%s" % [v.track_index, lat, v.global_position.y - td.pts[v.track_index].y, v.linear_velocity.round()]
	if c == "scrape":
		hist.append(last)
		if hist.size() > 90: hist.pop_front()
	if Game.shot_args.has("trace") and int(t * 60.0) % 15 == 0:
		print("  %.2fs i=%d lat=%.1f h=%.1f up=%.2f v=%s out=%s" % [t, v.track_index, lat, v.global_position.y - td.pts[v.track_index].y, v.global_transform.basis.y.y, v.linear_velocity.round(), out])
	match c:
		"strip": # as far beside the road as the barrier allows, at speed
			var want := side * (line - float(v.car["wid"]) * 0.5 - 0.35)
			var tgt := td.pts[(v.track_index + 5) % td.n] + td.right[(v.track_index + 5) % td.n] * want
			var d := tgt - v.global_position
			v.steer_in = clampf(atan2(d.dot(v.global_transform.basis.x), d.dot(f)) * 2.5, -1.0, 1.0)
			var sp := v.linear_velocity.length()
			v.throttle = 0.7 if sp < 16.0 else 0.0
			v.brake_in = 0.5 if sp > 19.0 else 0.0
			if absf(lat) + float(v.car["wid"]) * 0.5 > hw + 0.6:
				wheels_off += dt
		"push", "crash":
			v.steer_in = 0.0; v.throttle = 1.0; v.brake_in = 0.0
		"scrape": # along the barrier with the wheel turned into it: a joint or a wall's end must not catch the car
			skip_t -= dt
			var sp2 := v.linear_velocity.length()
			var rg := td.right[v.track_index] * side
			var fw := td.fwd[v.track_index]
			v.steer_in = clampf(-f.cross(fw).y * -4.0, -1.0, 1.0) + 0.12 * side
			v.throttle = 1.0 if sp2 < 40.0 else 0.0
			v.brake_in = 0.0
			var dv := v.linear_velocity - v_was
			if skip_t <= 0.0 and (dv.dot(fw) < -6.0 or dv.y > 3.5) and v.linear_velocity.length() >= 0.0:
				var why := ""
				var st := PhysicsServer3D.body_get_direct_state(v.get_rid())
				for cc in st.get_contact_count():
					var o := st.get_contact_collider_object(cc)
					var cp := st.get_contact_collider_position(cc)
					why += " %s at lat %.2f h %.2f n=%s," % [str(o.get_meta("surface", o.name)) if o else "?", td.lateral(cp, v.track_index), cp.y - td.pts[v.track_index].y, st.get_contact_local_normal(cc).snapped(Vector3.ONE * 0.1)]
				print("SNAGAT i=%d side=%d%s fwd=%s" % [v.track_index, int(side), why, fw.snapped(Vector3.ONE * 0.1)])
				snags.append([v.track_index, int(side), dv.dot(fw), dv.y])
				skip_t = 1.0
				var i2 := (v.track_index + 5) % td.n
				race._road_i = i2
				_place(v, i2, td, side * (line - float(v.car["wid"]) * 0.5 - 0.3), 0.3, td.fwd[i2], 38.0)
				res0 += 1
			v_was = v.linear_velocity
		"stop":
			v.steer_in = 0.0; v.throttle = 0.0; v.brake_in = 1.0
		"roof", "hung":
			v.steer_in = 0.0; v.throttle = 0.0; v.brake_in = 0.0

func _place(v: Vehicle, i: int, td: TrackData, lat: float, up: float, dir: Vector3, speed: float) -> void:
	v.respawn((i + 6) % td.n)
	var u := td.right[i].cross(td.fwd[i]).normalized() if td.right[i].cross(td.fwd[i]).y > 0.0 else Vector3.UP
	v.global_transform = Transform3D(Basis.looking_at(dir, u), td.pts[i] + td.right[i] * lat + u * up)
	v.linear_velocity = dir * speed
	for w in v.wheels:
		w["omega"] = speed / float(w["r"])

func _begin(race: Node) -> void:
	var v: Vehicle = race.player
	var td: TrackData = race.td
	var c: String = CASES[k % CASES.size()]
	var pl := k / CASES.size()
	side = 1.0 if (pl + k % CASES.size()) % 2 == 0 else -1.0
	if Game.shot_args.has("side"): side = float(Game.shot_args["side"])
	i0 = (int(Game.shot_args.get("at", td.start + 25)) + pl * td.n / places) % td.n
	var hw := td.width * 0.5
	var line: float = hw + race.track.SHOULDER_W + 0.25
	var f := td.fwd[i0]
	var r := td.right[i0]
	race._ghost_t = 0.0; race._off_t = 0.0; race._lost_t = 0.0; race._road_i = i0
	v.collision_layer = 2; v.collision_mask = 3
	match c:
		"strip": _place(v, i0, td, side * (line - float(v.car["wid"]) * 0.5 - 0.4), 0.35, f, 15.0)
		"scrape":
			_place(v, i0, td, side * (line - float(v.car["wid"]) * 0.5 - 0.3), 0.3, f, 38.0)
			v_was = v.linear_velocity; skip_t = 0.5
		"push": _place(v, i0, td, side * (line - float(v.car["len"]) * 0.5 - 0.6), 0.35, (r * side).normalized(), 0.0)
		"stop": _place(v, i0, td, side * (hw - 0.5), 0.35, (r * side).normalized(), 0.0)
		"roof":
			_place(v, i0, td, side * 3.0, 1.6, f, 6.0)
			v.global_transform.basis = v.global_transform.basis.rotated(f, PI)
		"hung": _place(v, i0, td, side * (line + 0.35), 1.5, f, 0.0)
		"crash": _place(v, i0, td, 0.0, 0.35, (f + r * side * 0.8).normalized(), 45.0)
		"over_l": side = -1.0; _place(v, i0, td, -(line + 5.0), 2.5, f, 15.0)
		"over_r": side = 1.0; _place(v, i0, td, line + 5.0, 2.5, f, 15.0)
	t = 0.0
	t_end = LEN[c]
	n0 = race.returns; res0 = resets; p0 = v.global_position
	out_t = 0.0; worst_out = 0.0; was_out = c.begins_with("over"); wheels_off = 0.0; back_at = -1.0

func _finish(race: Node) -> void:
	var v: Vehicle = race.player
	var td: TrackData = race.td
	var c: String = CASES[k % CASES.size()]
	var got: int = race.returns - n0
	var other: int = resets - res0 - got
	var up := v.global_transform.basis.y.y
	var lat := td.lateral(v.global_position, v.track_index)
	var moved := v.global_position.distance_to(p0)
	var line: float = td.width * 0.5 + race.track.SHOULDER_W + 0.25
	if not res.has(c):
		res[c] = {"n": 0, "back": 0, "slow": 0.0, "off": 0.0}
	var R: Dictionary = res[c]
	R["n"] += 1; R["back"] += got; R["off"] += wheels_off
	if back_at > 0.0: R["slow"] = maxf(R["slow"], back_at)
	var why := ""
	if other > 0: why = "reset another way"
	elif c in ["strip", "push", "stop", "roof"] and got > 0: why = "put back"
	elif c.begins_with("over") and got != 1 and not (got == 0 and worst_out < 0.6 and absf(lat) < line): why = "put back %d times" % got
	elif worst_out > 1.0: why = "left outside for %.1fs" % worst_out
	elif up < 0.7: why = "still on its side"
	elif absf(lat) > line: why = "ends outside, lat %.1f" % lat
	elif c == "roof" and moved > 30.0: why = "moved %.0f m" % moved
	if why != "":
		bad.append("%s i=%d side=%d: %s (lat=%.1f h=%.1f up=%.2f v=%.1f)" % [c, i0, side, why, lat, v.global_position.y - td.pts[v.track_index].y, up, v.linear_velocity.length()])

func report(race: Node) -> void:
	for c in CASES:
		if res.has(c):
			print("EDGE %s %-7s places=%d put back=%d slowest=%.1fs%s" % [race.td.id, c, res[c]["n"], res[c]["back"], res[c]["slow"], " beside the road for %.0fs" % res[c]["off"] if c == "strip" else ""])
	for g in snags:
		print("EDGE SNAG %s i=%d side=%d along=%.0f up=%.0f tag=%s covered=%d" % [race.td.id, g[0], g[1], g[2], g[3], race.td.tag[g[0]], race.td.covered[g[0]]])
	for b in bad:
		print("EDGE BAD %s %s" % [race.td.id, b])
	print("THUMB edge %s wrong=%d" % [race.td.id, bad.size()])
