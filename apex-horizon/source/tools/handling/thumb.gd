extends RefCounted
## A person with two thumbs on a tablet: each button is either down or up, seen and pressed a moment late,
## and corners are sometimes taken too fast. Drives the player's car in the live test (--live --thumb) and counts slides and spins.
var steer := 0.0
var q: Array = []
var think := 0.0
var spins := 0
var in_spin := false
var slide_t := 0.0
var off_t := 0.0
var t := 0.0
var over := 1.0
var over_t := 0.0
var rng := RandomNumberGenerator.new()
var prev := 0.0
var respawns := 0
var hooked := false
var worst := 0.0
var view_sum := 0.0
var view_max := 0.0
var view_n := 0
var stuck := 0.0
var hit_t := -1.0
var hit_n := 0
var clumsy := str(Game.shot_args.get("thumb", "")) == "2" # presses later, brakes later, never catches a slide

func tick(race: Node, dt: float) -> void:
	var v: Vehicle = race.player
	var td: TrackData = race.td
	if not hooked:
		hooked = true
		rng.seed = 11
		v.reset_requested.connect(func(): respawns += 1)
		var S: Dictionary = Game.settings
		for k in v.assists:
			v.assists[k] = true
	v.ai_driven = false
	t += dt
	var ai: AIDriver = race.ais[v]
	var vel := v.linear_velocity
	var spd := vel.length()
	var f := -v.global_transform.basis.z
	var r := v.global_transform.basis.x
	var slip := atan2(vel.dot(r), vel.dot(f)) if spd > 5.0 else 0.0
	think -= dt
	over_t -= dt
	if over_t <= 0.0:
		over_t = rng.randf_range(2.0, 5.0)
		over = rng.randf_range(0.95, 1.22) if clumsy else rng.randf_range(0.93, 1.1)
	if think <= 0.0:
		think = 0.15 if clumsy else 0.09
		var i := v.track_index
		var look := int(clampf(3.0 + spd * 0.75 / td.step, 3.0, 40.0))
		var to := td.line_point(i + look) - v.global_position
		var err := atan2(to.dot(r), to.dot(f))
		var want := err * 1.0 + slip * (0.0 if clumsy else 0.5) - (-v.angular_velocity.y) * 0.18
		var on := 0.035 if absf(prev) < 0.5 else 0.012
		var s := 0.0 if absf(want) < on else signf(want)
		prev = s
		var vt: float = ai.vprof[(i + 3) % td.n] * over
		var g := 1.0 if spd < vt else 0.0
		var b := 1.0 if spd > vt + 2.0 else 0.0
		q.append([t + (0.22 if clumsy else 0.14), s, g, b])
	if str(Game.shot_args.get("thumb", "")) == "3": # leaves the road on purpose: steers off, is thrown over the barrier, lands on its roof
		var ph := fmod(t, 14.0)
		if ph > 8.0 and ph < 11.0 and int(t / 14.0) % 3 == 0:
			q.clear(); v.steer_in = 1.0; v.throttle = 1.0; v.brake_in = 0.0
		elif ph > 8.0 and ph - dt <= 8.0:
			var i2 := v.track_index
			if int(t / 14.0) % 3 == 1:
				v.global_position = td.pts[i2] + td.right[i2] * 22.0 + Vector3.UP * 3.0
			else:
				v.global_transform.basis = v.global_transform.basis.rotated(-v.global_transform.basis.z, PI)
				v.global_position += Vector3.UP * 1.5
			hit_t = t; hit_n = race.returns
		if hit_t > 0.0 and race.returns > hit_n:
			print("BACK after %.1fs lat=%.1f h=%.1f speed=%.0f" % [t - hit_t, td.lateral(v.global_position, v.track_index), v.global_position.y - td.pts[v.track_index].y, v.linear_velocity.length() * 3.6]); hit_t = -1.0
	while q.size() > 0 and float(q[0][0]) <= t:
		var c: Array = q.pop_front()
		v.steer_in = c[1]; v.throttle = c[2]; v.brake_in = c[3]
	stuck = stuck + dt if spd < 3.0 else 0.0
	if stuck > 4.5: # turned round or against a wall: a player presses reset
		stuck = 0.0
		v.respawn()
	var a := absf(rad_to_deg(atan2(vel.dot(r), vel.dot(f)))) if spd > 2.0 else 0.0
	worst = maxf(worst, a)
	if a > 12.0: slide_t += dt
	if a > 60.0 and not in_spin:
		in_spin = true; spins += 1
	elif a < 15.0:
		in_spin = false
	var cf: Vector3 = -race.cam.global_transform.basis.z
	if spd > 12.0:
		var ca := absf(rad_to_deg(Vector2(cf.x, cf.z).angle_to(Vector2(f.x, f.z))))
		view_n += 1; view_sum += ca; view_max = maxf(view_max, ca)
	var off := 0
	for w in v.wheels:
		if not w["surface"] in ["asphalt", "kerb", "concrete"]: off += 1
	if off >= 2: off_t += dt

func report(race: Node) -> void:
	var st: Dictionary = race.info[race.player]
	print("THUMB returns=%d %s %s view=%.1f/%.0f spins=%d slide=%.1fs worst=%.0f off=%.1fs reset=%d of %.0fs best=%.1f lap=%d idx=%d" % [race.returns, race.player.car["id"], race.td.id, view_sum / maxi(view_n, 1), view_max, spins, slide_t, worst, off_t, respawns, t, float(st["best"]), int(st["lap"]), int(st["idx"])])
