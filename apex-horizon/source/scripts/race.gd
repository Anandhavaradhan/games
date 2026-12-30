extends Node3D
## Race scene: circuit, weather schedule, grid of cars (player, AI, LAN peers), timing and positions,
## slipstream, bridge crosswinds, standing water, countdown, pause, results, replay and photo mode.
## In screenshot mode (--shot=...) it frames a shot, saves the PNG and quits.

const GRID_GAP := 8.0
const REC_HZ := 30.0

var td: TrackData
var track: Track
var weather: Weather
var cam: CamRig
var hud: HUD
var touch: Node
var cars: Array = []         # Vehicle
var info: Dictionary = {}    # Vehicle -> race state
var ais: Dictionary = {}     # Vehicle -> AIDriver
var remote: Dictionary = {}  # peer id -> Vehicle
var player: Vehicle
var q := 2
var shot := false
var autopilot := false
var _thumb: RefCounted
var _live_t := 0.0
var _live_log := 0.0
var ev: Dictionary
var laps := 3
var state := "intro"         # intro, countdown, racing, finished, replay
var t_race := 0.0
var t_state := 0.0
var _frames := 0
var sched: Array = []        # weather index per lap
var w_now := 0.0             # continuous weather value (0..3)
var w_target := 0.0
var _w_done := -1.0
var base_grip := 1.0
var puddles: Array = []      # [index_from, index_to, lateral_center, half_width]
var rec: Dictionary = {}     # Vehicle -> PackedFloat32Array, 10 floats per frame
var rec_t := 0.0
var rec_frames := 0
var replay_f := 0.0
var replay_car := 0
var replay_cam_t := 0.0
var finish_order: Array = []
var pause_menu: Control
var results_panel: Control
var lights: Array = []
var _section := ""
var _gust := 0.0
var _gust_t := 0.0
var _rng := RandomNumberGenerator.new()
var _thunder: AudioStreamPlayer
var _rain_snd: AudioStreamPlayer
var _amb_wind: AudioStreamPlayer
var _thunder_pending := false
var net_mode := false
var fxs: Dictionary = {}     # Vehicle -> CarFx: dust, tyre smoke, spray and skid marks

func _ready() -> void:
	ev = Game.event
	q = int(Game.settings["quality"])
	shot = str(ev.get("mode", "")) == "shot"
	autopilot = Game.shot_args.has("live")
	if autopilot and Game.shot_args.has("thumb"):
		_thumb = load("res://tools/handling/%s.gd" % ("edge" if str(Game.shot_args["thumb"]) == "edge" else "thumb")).new() # a test driver with on/off buttons; not in the packages
	net_mode = ev.has("net")
	laps = int(ev.get("laps", 3))
	_rng.seed = int(ev.get("seed", Time.get_ticks_usec()))
	td = TrackData.new()
	td.load_track(str(ev.get("track", "t01")))
	track = Track.new()
	track.name = "Track"
	add_child(track)
	track.build(td, q)
	for k in 5:
		var l := track.find_child("StartLight%d" % k, true, false)
		if l:
			lights.append(l)
	cam = CamRig.new()
	add_child(cam)
	cam.current = true
	# camera motion blur on desktop at High and above (the Mobile renderer skips it)
	cam.enable_blur(q >= 2 and not Game.is_mobile and not Game.shot_args.has("noblur"))
	weather = Weather.new()
	weather.name = "Weather"
	add_child(weather)
	weather.setup(track, td.id, q)
	weather.camera = cam
	sched = ev.get("weather", [0])
	if sched.is_empty():
		sched = [0]
	w_now = clampf(float(sched[0]) + float(ev.get("weather_blend", 0.0)), 0.0, 3.0)
	w_target = w_now
	_apply_weather(true)
	_make_puddles()
	_spawn_cars()
	_update_car_lamp()
	_setup_ambient_audio()
	if shot:
		_load_batch()
		_frame_shot()
		return
	hud = HUD.new()
	var cl := CanvasLayer.new()
	cl.layer = 5
	add_child(cl)
	cl.add_child(hud)
	hud.theme = UI.theme()
	hud.setup(self, player, td)
	if Game.touch or bool(Game.settings.get("touch_force", false)):
		touch = load("res://scripts/touch.gd").new()
		cl.add_child(touch)
	cam.target = player
	cam.set_mode(int(Game.settings["camera"]))
	state = "intro"
	t_state = 0.0
	hud.flash(str(DB.track(td.id)["name"]).to_upper(), 3.0, DB.weather_name(int(sched[0]), td.id))
	if net_mode:
		Net.race_ready(self)
	if Game.web:
		add_child(load("res://scripts/web_pace.gd").new())

# ------------------------------------------------------------------ setup
func _spawn_cars() -> void:
	var car_id := str(ev.get("car", "c01"))
	var opp := int(ev.get("opponents", 7))
	if shot:
		opp = int(Game.shot_args.get("opponents", "0"))
	var tuning: String = Game.save["tuning"].get(car_id, "Balanced")
	var grid: Array = []
	if net_mode:
		grid = Net.grid_order()   # array of {"peer": id, "car": cid, "name": n}
	else:
		grid.append({"peer": 0, "car": car_id, "name": Game.settings["player_name"]})
		var pool: Array = []
		var featured: Array = DB.track(td.id).get("cars", [])
		for c in featured:
			if c != car_id and not pool.has(c):
				pool.append(c)
		for c in DB.CARS:
			if c["id"] != car_id and not pool.has(c["id"]):
				pool.append(c["id"])
		for k in opp:
			grid.append({"peer": -1, "car": pool[k % pool.size()], "name": "AI"})
	# single player: the player starts 4th on the grid
	var order: Array = range(grid.size())
	if not net_mode and grid.size() > 2:
		order.erase(0)
		order.insert(mini(grid.size() - 1, 3), 0)
	var skill_base := float(ev.get("ai_skill", Game.settings.get("ai_skill", 0.93)))
	for slot in order.size():
		var g: Dictionary = grid[order[slot]]
		var def := DB.car(str(g["car"]))
		var v := Vehicle.new()
		v.name = "Car_%s_%d" % [def["id"], slot]
		add_child(v)
		var is_me: bool = (int(g["peer"]) == 0) or (net_mode and int(g["peer"]) == Net.my_id())
		v.setup(def, td, tuning if is_me else "Balanced")
		CarModels.open_glass = int(Game.settings["quality"]) >= 2 and not Game.is_mobile
		v.attach_model(CarModels.build(def))
		var lat := (-1.0 if slot % 2 == 0 else 1.0) * td.width * 0.5 * 0.42
		v.place_at(td.start, lat, GRID_GAP * (slot + 1))
		cars.append(v)
		if q >= 1:
			var fx := CarFx.new(); add_child(fx); v.is_player = is_me; fx.setup(v, track.biome, q); fxs[v] = fx; fx.set_ground(float(weather.cur.get("wet", 0.0)), float(weather.cur.get("road_snow", weather.cur.get("snow_cover", 0.0))))
		info[v] = {"lap": 0, "idx": td.start, "half": false, "lap_start": 0.0, "best": 0.0, "last": 0.0,
			"finished": false, "finish": 0.0, "progress": -0.01 * slot, "slot": slot, "name": str(g["name"]),
			"sec": 0, "sec_start": 0.0, "splits": [0.0, 0.0, 0.0], "sec_best": [0.0, 0.0, 0.0], "sec_delta": [0.0, 0.0, 0.0], "sec_flash": -1}
		rec[v] = PackedFloat32Array()
		if is_me:
			player = v
			v.is_player = true
			v.assists = {"abs": Game.settings["abs"], "tc": Game.settings["tc"], "steer": Game.settings["steer_assist"], "auto": Game.settings["auto_gears"], "esc": Game.settings.get("esc", true)}
			if autopilot:
				var pa := AIDriver.new()
				pa.setup(v, td, 0.95, 5)
				ais[v] = pa
		elif int(g["peer"]) == -1:
			var ai := AIDriver.new()
			var sk := clampf(skill_base + _rng.randf_range(-0.035, 0.02) - slot * 0.002, 0.8, 1.0)
			ai.setup(v, td, sk, slot * 31 + 7)
			ais[v] = ai
		else:
			remote[int(g["peer"])] = v
			v.freeze_mode = RigidBody3D.FREEZE_MODE_KINEMATIC
			v.set_physics_process(false)
		if not shot:
			var au := CarAudio.new()
			v.add_child(au)
			au.setup(v, is_me)
		v.freeze = true
		v.set_lights(w_now >= 1.6, 1.0 + 1.6 * float(weather.cur.get("rain", 0.0)), weather.night)
	_update_grip()

func _make_puddles() -> void:
	puddles.clear()
	var r := RandomNumberGenerator.new()
	r.seed = hash(td.id) & 0xffff
	var i := 40
	while i < td.n - 60:
		i += r.randi_range(60, 160)
		if i >= td.n or td.covered[i] == 1:
			continue
		var lat := r.randf_range(-td.width * 0.35, td.width * 0.35)
		puddles.append([i, i + r.randi_range(4, 9), lat, r.randf_range(1.2, 2.6)])

func _setup_ambient_audio() -> void:
	if shot:
		return
	_thunder = AudioStreamPlayer.new(); _thunder.bus = "Ambient"; add_child(_thunder)
	_thunder.stream = CarAudio.stream("thunder", false)
	_rain_snd = AudioStreamPlayer.new(); _rain_snd.bus = "Ambient"; add_child(_rain_snd)
	_rain_snd.stream = CarAudio.stream("rain")
	_rain_snd.volume_db = -80.0
	_rain_snd.play()
	_amb_wind = AudioStreamPlayer.new(); _amb_wind.bus = "Ambient"; add_child(_amb_wind)
	_amb_wind.stream = CarAudio.stream("wind")
	_amb_wind.volume_db = -30.0
	_amb_wind.play()

# ------------------------------------------------------------------ weather
func _apply_weather(force := false) -> void:
	var w0 := int(floor(w_now))
	var fr := w_now - w0
	if w0 >= 3:
		w0 = 3; fr = 0.0
	weather.apply(w0, w0 + 1 if fr > 0.001 else -1, fr)
	base_grip = lerpf(DB.weather_grip(w0, td.id), DB.weather_grip(mini(w0 + 1, 3), td.id), fr)
	if not force:
		_update_grip()
	_update_car_lamp()
	for v: Vehicle in fxs:
		fxs[v].set_ground(float(weather.cur.get("wet", 0.0)), float(weather.cur.get("road_snow", weather.cur.get("snow_cover", 0.0))))

var _car_lamp: OmniLight3D

# at night a soft overhead lamp travels with your car, like the street and track lights in the art, so a dark body still shows its shape
func _update_car_lamp() -> void:
	if player == null:
		return
	if _car_lamp == null:
		_car_lamp = OmniLight3D.new()
		_car_lamp.name = "NightLamp"
		_car_lamp.position = Vector3(1.6, 4.6, 1.2)
		_car_lamp.omni_range = 10.0
		_car_lamp.omni_attenuation = 1.2
		_car_lamp.light_color = Color(1.0, 0.88, 0.74)
		_car_lamp.light_energy = 2.2
		_car_lamp.light_specular = 1.4
		_car_lamp.shadow_enabled = false
		player.add_child(_car_lamp)
	_car_lamp.visible = bool(weather.cur.get("night", false))

func _update_grip() -> void:
	for v in cars:
		v.weather_grip_raw = base_grip
		v.weather_grip = DB.car_weather_grip(v.car, base_grip)
	for v in ais:
		ais[v].refresh_profile()

func vis() -> float:
	var w0 := clampi(int(floor(w_now)), 0, 3); var fr := w_now - w0
	var a: float = DB.WEATHERS[w0]["vis"]
	var b: float = DB.WEATHERS[mini(w0 + 1, 3)]["vis"]
	return lerpf(a, b, fr)

# ------------------------------------------------------------------ main loop
var _drawn := 0
func _process(dt: float) -> void:
	if Game.web and _drawn < 4: # the first pictures take long: the page keeps its loading screen up until they are through
		_drawn += 1
		if _drawn == 4: WebHost.shown()
	if shot:
		_shot_tick()
		return
	if autopilot:
		_live_tick(dt)
	t_state += dt
	match state:
		"intro":
			if t_state > (2.5 if not net_mode else 0.5) and (not net_mode or Net.all_ready()):
				_start_countdown()
		"countdown":
			_countdown_tick()
		"racing", "finished":
			t_race += dt
			_race_tick(dt)
		"replay":
			_replay_tick(dt)
	_ambient_tick()
	_input_tick()

func _physics_process(dt: float) -> void:
	if state != "racing" and state != "finished":
		return
	for v in cars:
		if ais.has(v):
			ais[v].drive(dt, cars, true)
	if _thumb:
		_thumb.tick(self, dt)
	if player and state == "racing" and not info[player]["finished"] and not autopilot:
		_player_input()
	elif player and not ais.has(player):
		var ai := AIDriver.new()
		ai.setup(player, td, 0.86, 99)
		ais[player] = ai
	if player and not remote.values().has(player):
		_watch_track(dt)
	_forces(dt)
	_record(dt)
	if net_mode:
		Net.send_state(player)

# ------------------------------------------------------------------ back on the track
var _road_i := -1            # the last place where your car was on the track
var _off_t := 0.0
var _lost_t := 0.0
var _ghost_t := 0.0
var returns := 0

## Your car is put back only when it is completely off the track: the whole car past the barrier, or over the edge and
## well below the road. On the kerbs, on the strip beside the road or against the barrier it is left alone.
func _watch_track(dt: float) -> void:
	if _ghost_t > 0.0:
		_ghost_t -= dt
		if _ghost_t <= 0.0:
			for o in cars: # stay a ghost while another car is still inside yours
				if o != player and o.global_position.distance_to(player.global_position) < 5.5:
					_ghost_t = 0.2
			if _ghost_t <= 0.0:
				player.collision_layer = 2
				player.collision_mask = 3
	if state != "racing" or info[player]["finished"] or player.freeze or not bool(Game.settings.get("track_return", true)):
		return
	var i := player.track_index
	var b := player.global_transform.basis
	var h := player.global_position.y - td.pts[i].y
	if _road_i < 0:
		_road_i = i
	var past := absf(td.lateral(player.global_position, i)) - (td.width * 0.5 + track.SHOULDER_W + 0.25) # middle of the car past the barrier line
	if past < 0.0 and absf(h) < 2.5 and player.on_ground and b.y.y > 0.7:
		# only count forward progress along the road, so a jump to a stretch far below or above is not taken for it
		var step := (i - _road_i + td.n) % td.n
		_lost_t = 0.0 if step < 60 or step > td.n - 60 else _lost_t + dt
		if _lost_t <= 0.0 or _lost_t > 2.0:
			_road_i = i
		_off_t = 0.0
		return
	var r := td.right[i]
	var half := absf(b.x.dot(r)) * float(player.car["wid"]) * 0.5 + absf(b.z.dot(r)) * float(player.car["len"]) * 0.5
	if past > half or h < -3.0:
		_off_t += dt
	elif past > 0.0 and player.linear_velocity.length() < 1.0: # hung up on the barrier, more than half over it
		_off_t += dt * 0.2
	else:
		_off_t = maxf(0.0, _off_t - dt)
	if _off_t > 0.5:
		_return_to_track()

func _return_to_track() -> void:
	var i := (_road_i - 2 + td.n) % td.n
	var spd := clampf(player.linear_velocity.length() * 0.6, 9.0, 22.0)
	returns += 1
	_off_t = 0.0
	_lost_t = 0.0
	player.respawn((i + 6) % td.n)
	player.linear_velocity = td.fwd[i] * spd
	for w in player.wheels:
		w["omega"] = spd / float(w["r"])
	player.drift_t = 0.0
	player.steer_angle = 0.0
	if not player.electric:
		player.gear = 2 if spd > 12.0 else 1
	player.collision_layer = 0 # nobody can hit you for a moment
	player.collision_mask = 1
	_ghost_t = 1.8
	if cam:
		cam.set_mode(cam.mode)
	if hud:
		hud.cover_t = 0.45
		hud.flash("BACK ON TRACK", 1.3)

func _player_input() -> void:
	var s := Input.get_axis("steer_left", "steer_right")
	if touch and touch.has_method("steer"):
		s = touch.steer(s)
	player.steer_in = s
	player.throttle = Input.get_action_strength("accelerate")
	player.brake_in = Input.get_action_strength("brake")
	player.handbrake = Input.is_action_pressed("handbrake")
	if Input.is_action_just_pressed("shift_up"):
		player.shift(1)
	if Input.is_action_just_pressed("shift_down"):
		player.shift(-1)
	if Input.is_action_just_pressed("reset_car"):
		player.respawn()

func _input_tick() -> void:
	if state == "replay":
		if Input.is_action_just_pressed("camera_next"):
			replay_cam_t = 9999.0
			cam.set_mode((cam.mode + 1) % 5)
		if Input.is_action_just_pressed("ui_right"):
			replay_car = (replay_car + 1) % cars.size()
		if Input.is_action_just_pressed("pause"):
			_show_results()
		return
	if Input.is_action_just_pressed("camera_next"):
		cam.set_mode((cam.mode + 1) % 5)
		Game.settings["camera"] = cam.mode
	cam.look_back = Input.is_action_pressed("look_back")
	if Input.is_action_just_pressed("toggle_hud") and hud:
		hud.show_all = not hud.show_all
	if Input.is_action_just_pressed("pause") and state in ["racing", "countdown", "intro"]:
		toggle_pause()
	if Input.is_action_just_pressed("photo_mode") and state in ["racing", "finished"]:
		open_photo_mode()

func _start_countdown() -> void:
	state = "countdown"
	t_state = 0.0
	for v in cars:
		if not remote.values().has(v):
			v.freeze = false
	for l in lights:
		l.visible = false

func _countdown_tick() -> void:
	# five red lights come on one per second, then all go out = GO
	var k := int(floor(t_state))
	for i in lights.size():
		lights[i].visible = i < k and k <= 5
	var c := 5 - k
	if hud:
		var prev := hud.countdown
		hud.countdown = c if c > 0 and c <= 3 else -1
		if prev != hud.countdown and hud.countdown > 0:
			_ui_sound("beep_lo")
	for v in cars:
		v.brake_in = 1.0
		if v == player:
			v.throttle = Input.get_action_strength("accelerate")
		elif ais.has(v):
			v.throttle = 0.4 + 0.3 * sin(t_state * 3.0 + v.get_index())
	if t_state >= 5.0:
		state = "racing"
		t_state = 0.0
		t_race = 0.0
		for l in lights:
			l.visible = false
		if hud:
			hud.countdown = 0
			get_tree().create_timer(0.9).timeout.connect(func(): if hud: hud.countdown = -1)
		_ui_sound("beep_hi")
		for v in cars:
			v.brake_in = 0.0
			info[v]["lap_start"] = 0.0

func _race_tick(dt: float) -> void:
	var total := float(td.n)
	for v in cars:
		var st: Dictionary = info[v]
		if st["finished"]:
			continue
		var i: int = v.track_index
		var rel := float((i - td.start + td.n) % td.n)
		var prel := float((int(st["idx"]) - td.start + td.n) % td.n)
		if rel > total * 0.45 and rel < total * 0.55:
			st["half"] = true
		if prel > total * 0.85 and rel < total * 0.15:
			# crossing the line forwards; the grid sits behind the line, so the first crossing starts lap 1
			if st["half"] or int(st["lap"]) == 0:
				st["lap"] = int(st["lap"]) + 1
				st["half"] = false
				if int(st["lap"]) >= 2:
					_on_sector(v, 2)
				_on_lap(v, t_race - float(st["lap_start"]))
				st["lap_start"] = t_race
				st["sec"] = 0
				st["sec_start"] = t_race
		elif prel < total * 0.15 and rel > total * 0.85 and int(st["lap"]) > 0:
			st["lap"] = int(st["lap"]) - 1
			st["half"] = true
		# sector splits: the lap is cut into three equal thirds of the racing line
		var sec := mini(int(rel * 3.0 / total), 2)
		if int(st["lap"]) >= 1 and sec == int(st["sec"]) + 1 and sec <= 2:
			_on_sector(v, int(st["sec"]))
			st["sec"] = sec
			st["sec_start"] = t_race
		st["idx"] = i
		st["progress"] = float(st["lap"]) * total + rel
	# weather schedule: the leader's lap picks the weather (finale cycles all four)
	var lead := 0
	for v in cars:
		lead = maxi(lead, int(info[v]["lap"]))
	var want := w_target
	if sched.size() > 1:
		want = float(sched[clampi(lead - 1, 0, sched.size() - 1)])
	if str(ev.get("mode", "")) == "gauntlet":
		want = 3.0 * clampf(float(info[player]["progress"]) / (total * laps), 0.0, 1.0)
	w_target = want
	if absf(w_now - w_target) > 0.001:
		w_now = move_toward(w_now, w_target, dt / 25.0)
		if not Game.web or absf(w_now - _w_done) > 0.008 or w_now == w_target: # in small steps in a browser: each one lights the whole sky anew
			_w_done = w_now
			_apply_weather()
		for v in cars:
			v.set_lights(w_now >= 1.6, 1.0 + 1.6 * float(weather.cur.get("rain", 0.0)), weather.night)
	var tg := td.tag[player.track_index]
	if tg != _section:
		_section = tg
		if hud and DB.SECTION_NAMES.has(tg):
			hud.flash(str(DB.SECTION_NAMES[tg]).to_upper(), 1.6)
	if state == "finished" and t_state > 6.0 and results_panel == null:
		_show_results()

func _on_sector(v: Vehicle, k: int) -> void:
	var st: Dictionary = info[v]
	var t := t_race - float(st["sec_start"])
	var splits: Array = st["splits"]
	var best: Array = st["sec_best"]
	var delta: Array = st["sec_delta"]
	splits[k] = t
	delta[k] = (t - float(best[k])) if float(best[k]) > 0.0 else 0.0
	if float(best[k]) <= 0.0 or t < float(best[k]):
		best[k] = t
	st["sec_flash"] = k
	if autopilot:
		print("SECTOR %s S%d %.3f delta %.3f" % [v.car["id"], k + 1, t, float(delta[k])])
	if v == player and hud:
		hud.sector_flash(k, t, float(delta[k]))
		_ui_tick()

func _on_lap(v: Vehicle, lt: float) -> void:
	var st: Dictionary = info[v]
	var lap := int(st["lap"])
	if lap >= 2:
		st["last"] = lt
		if float(st["best"]) <= 0.0 or lt < float(st["best"]):
			st["best"] = lt
		if v == player and hud:
			hud.flash("LAP %d" % (lap - 1), 1.5, UI.fmt_time(lt))
	if lap > laps:
		st["finished"] = true
		st["finish"] = t_race
		finish_order.append(v)
		if v == player:
			state = "finished"
			t_state = 0.0
			if hud:
				hud.flash("FINISH", 4.0, "P%d" % position_of(v))
			if net_mode:
				Net.report_finish(t_race, float(st["best"]))
	elif lap == laps and v == player and hud and laps > 1:
		hud.flash("FINAL LAP", 2.0)

func position_of(v: Vehicle) -> int:
	var p := 1
	var b: Dictionary = info[v]
	for o in cars:
		if o == v:
			continue
		var a: Dictionary = info[o]
		if a["finished"] and b["finished"]:
			if float(a["finish"]) < float(b["finish"]):
				p += 1
		elif a["finished"]:
			p += 1
		elif not b["finished"] and float(a["progress"]) > float(b["progress"]):
			p += 1
	return p

func hud_info() -> Dictionary:
	var st: Dictionary = info[player]
	var d := {"lap": clampi(int(st["lap"]), 1, laps), "laps": laps, "best": st["best"],
		"lap_time": (t_race - float(st["lap_start"])) if state == "racing" and int(st["lap"]) >= 1 else 0.0,
		"weather": DB.weather_name(clampi(int(round(w_now)), 0, 3), td.id).to_upper(), "grip": player.weather_grip, "vis": vis(),
		"dots": [], "sec": int(st["sec"]), "splits": st["splits"], "sec_best": st["sec_best"], "sec_delta": st["sec_delta"],
		"sec_time": (t_race - float(st["sec_start"])) if state == "racing" and int(st["lap"]) >= 1 else 0.0}
	if cars.size() > 1:
		d["pos"] = position_of(player)
		d["count"] = cars.size()
	for v in cars:
		d["dots"].append([v.global_position, v == player])
	var f := -player.global_transform.basis.z
	d["wrong_way"] = state == "racing" and player.speed > 5.0 and f.dot(td.fwd[player.track_index]) < -0.3
	return d

# ------------------------------------------------------------------ forces: slipstream, crosswind, puddles
func _forces(dt: float) -> void:
	_gust_t -= dt
	if _gust_t <= 0.0:
		_gust_t = _rng.randf_range(1.5, 4.0)
		_gust = _rng.randf_range(-1.0, 1.0)
	var wet := float(weather.cur.get("wet", 0.0))
	for v: Vehicle in cars:
		if remote.values().has(v):
			continue
		var i: int = v.track_index
		var fwd := -v.global_transform.basis.z
		var spd := v.linear_velocity.length()
		# slipstream: up to 30% less drag within 25 m behind another car
		for o in cars:
			if o == v:
				continue
			var rel: Vector3 = o.global_position - v.global_position
			var ahead := rel.dot(fwd)
			if ahead > 3.0 and ahead < 25.0 and absf(rel.dot(v.global_transform.basis.x)) < 1.6 and spd > 25.0:
				v.apply_central_force(fwd * 0.5 * 1.2 * float(v.car["cda"]) * spd * spd * (1.0 - ahead / 25.0) * 0.3)
				break
		# crosswind gusts on bridges
		if td.tag[i] == "bridge" and spd > 10.0:
			v.apply_central_force(v.global_transform.basis.x * _gust * float(v.car["mass"]) * 1.1 * (1.0 + float(weather.cur.get("rain", 0.0))))
		# standing water: aquaplaning inside puddles
		var g := DB.car_weather_grip(v.car, base_grip)
		if wet > 0.6 and td.covered[i] == 0:
			var lat := td.lateral(v.global_position, i)
			for p in puddles:
				if i >= int(p[0]) and i <= int(p[1]) and absf(lat - float(p[2])) < float(p[3]):
					g *= lerpf(1.0, 0.75, clampf((spd - 20.0) / 30.0, 0.0, 1.0))
					break
		v.weather_grip = g

# ------------------------------------------------------------------ ambient
func _ambient_tick() -> void:
	if shot or _rain_snd == null or player == null:
		return
	var rain := float(weather.cur.get("rain", 0.0)) + float(weather.cur.get("snow", 0.0)) * 0.3
	var cov := td.covered[player.track_index] == 1
	_rain_snd.volume_db = linear_to_db(maxf(rain * (0.25 if cov else 1.0), 0.0001)) - 4.0
	_amb_wind.volume_db = -14.0 if td.tag[player.track_index] == "bridge" else -28.0
	var bi := AudioServer.get_bus_index("Engine")
	if bi >= 0 and AudioServer.get_bus_effect_count(bi) > 0:
		AudioServer.set_bus_effect_enabled(bi, 0, cov)
	if weather.flash_light.light_energy > 1.0 and not _thunder.playing and not _thunder_pending:
		_thunder_pending = true
		_thunder.pitch_scale = _rng.randf_range(0.8, 1.1)
		get_tree().create_timer(_rng.randf_range(0.4, 2.5)).timeout.connect(func():
			_thunder_pending = false
			if is_instance_valid(_thunder): _thunder.play())

func _ui_tick() -> void:
	# sector split chime (Kenney Interface Sounds, CC0)
	if Game.shot_args.has("shot"):
		return
	var p := AudioStreamPlayer.new()
	p.stream = load("res://assets/audio/k/tick_001.ogg")
	p.bus = "UI"
	add_child(p)
	p.play()
	p.finished.connect(p.queue_free)

func _ui_sound(n: String) -> void:
	var p := AudioStreamPlayer.new()
	p.stream = CarAudio.stream(n, false)
	p.bus = "UI"
	add_child(p)
	p.play()
	p.finished.connect(p.queue_free)

# ------------------------------------------------------------------ replay
func _record(dt: float) -> void:
	rec_t += dt
	if rec_t < 1.0 / REC_HZ:
		return
	rec_t -= 1.0 / REC_HZ
	if rec_frames > int(REC_HZ * 60 * 30):
		return
	rec_frames += 1
	for v in cars:
		var xf: Transform3D = v.global_transform
		var qt := xf.basis.get_rotation_quaternion()
		var a: PackedFloat32Array = rec[v]
		a.append_array([xf.origin.x, xf.origin.y, xf.origin.z, qt.x, qt.y, qt.z, qt.w, v.steer_angle, v.rpm, v.throttle])
		rec[v] = a

func start_replay() -> void:
	if results_panel:
		results_panel.queue_free()
		results_panel = null
	if rec_frames < 3:
		return
	state = "replay"
	replay_f = 0.0
	replay_cam_t = 0.0
	for v in cars:
		v.freeze_mode = RigidBody3D.FREEZE_MODE_KINEMATIC
		v.freeze = true
		v.set_physics_process(false)
	if hud:
		hud.show_all = false
		hud.flash("REPLAY", 2.5, "C: camera   →: next car   ESC: exit")
	replay_car = cars.find(player)

func _replay_tick(dt: float) -> void:
	replay_f += dt * REC_HZ
	if int(replay_f) >= rec_frames - 1:
		replay_f = 0.0
	var f0 := int(replay_f); var fr := replay_f - f0
	for v in cars:
		var a: PackedFloat32Array = rec[v]
		var o0 := f0 * 10; var o1 := (f0 + 1) * 10
		if o1 + 9 >= a.size():
			continue
		var p0 := Vector3(a[o0], a[o0 + 1], a[o0 + 2]); var p1 := Vector3(a[o1], a[o1 + 1], a[o1 + 2])
		var qa := Quaternion(a[o0 + 3], a[o0 + 4], a[o0 + 5], a[o0 + 6]).slerp(Quaternion(a[o1 + 3], a[o1 + 4], a[o1 + 5], a[o1 + 6]), fr)
		var vel := (p1 - p0) * REC_HZ
		v.global_transform = Transform3D(Basis(qa), p0.lerp(p1, fr))
		v.linear_velocity = vel
		v.speed = vel.length()
		v.steer_angle = a[o0 + 7]
		v.rpm = a[o0 + 8]
		v.throttle = a[o0 + 9]
		for w in v.wheels:
			w["omega"] = vel.length() / float(w["r"])
			w["contact"] = true
	replay_cam_t -= dt
	if replay_cam_t <= 0.0:
		replay_cam_t = 6.0
		var rigs := [1, 0, 3, 4, 2]
		cam.set_mode(rigs[_rng.randi() % rigs.size()])
	cam.target = cars[replay_car]

# ------------------------------------------------------------------ pause / results / photo
func toggle_pause() -> void:
	if pause_menu:
		pause_menu.queue_free()
		pause_menu = null
		get_tree().paused = false
		return
	get_tree().paused = true
	pause_menu = _panel("PAUSED", [
		["Resume", toggle_pause],
		["Back to the track", func(): toggle_pause(); if state == "racing" and not info[player]["finished"]: _return_to_track()],
		["Restart", func(): get_tree().paused = false; Game.start_race(ev)],
		["Next camera", func(): cam.set_mode((cam.mode + 1) % 5)],
		["Photo mode", func(): toggle_pause(); open_photo_mode()],
		["Quit to menu", func(): get_tree().paused = false; Game.goto_menu()],
	])

func _panel(title: String, items: Array, extra: Control = null) -> Control:
	var cl := CanvasLayer.new()
	cl.layer = 20
	cl.process_mode = Node.PROCESS_MODE_ALWAYS
	add_child(cl)
	var root := Control.new()
	root.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.theme = UI.theme()
	cl.add_child(root)
	root.tree_exiting.connect(cl.queue_free)
	var dim := ColorRect.new()
	dim.color = Color(0, 0, 0, 0.45)
	dim.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.add_child(dim)
	var cc := CenterContainer.new()
	cc.set_anchors_preset(Control.PRESET_FULL_RECT)
	root.add_child(cc)
	var pc := PanelContainer.new()
	pc.custom_minimum_size = Vector2(560, 0)
	cc.add_child(pc)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 12)
	pc.add_child(vb)
	vb.add_child(UI.label(title, 44, "display"))
	if extra:
		vb.add_child(extra)
	var first: Button
	for it in items:
		var b := UI.button(it[0], it[1])
		vb.add_child(b)
		if first == null:
			first = b
	if first:
		first.grab_focus.call_deferred()
	return root

func _show_results() -> void:
	if results_panel:
		return
	if state == "replay":
		state = "finished"
		cam.target = player
		cam.set_mode(int(Game.settings["camera"]))
	var sorted := cars.duplicate()
	sorted.sort_custom(func(a, b): return position_of(a) < position_of(b))
	var grid := GridContainer.new()
	grid.columns = 4
	grid.add_theme_constant_override("h_separation", 28)
	for v in sorted:
		var st: Dictionary = info[v]
		var nm: String = Game.settings["player_name"] if v == player else str(st["name"])
		if nm == "AI":
			nm = "Rival"
		var tm := UI.fmt_time(float(st["finish"])) if st["finished"] else "DNF"
		var col := UI.ACCENT if v == player else UI.TEXT
		grid.add_child(UI.label("P%d" % position_of(v), 24, "bold", col))
		grid.add_child(UI.label(nm, 24, "ui", col))
		grid.add_child(UI.label(str(v.car["name"]), 24, "ui", UI.DIM))
		grid.add_child(UI.label(tm, 24, "ui", col))
	var res := {"position": position_of(player), "best_lap": float(info[player]["best"]), "total_time": float(info[player]["finish"])}
	Game.show_results(res)
	results_panel = _panel("RESULTS", [
		["Watch replay", start_replay],
		["Restart", func(): Game.start_race(ev)],
		["Continue", func(): Game.goto_menu()],
	], grid)
	if hud:
		hud.show_all = false

func open_photo_mode() -> void:
	var pm = load("res://scripts/photo.gd").new()
	add_child(pm)
	pm.open(self)

# ------------------------------------------------------------------ screenshot harness
func _frame_shot() -> void:
	var a := Game.shot_args
	var i := td.start
	if a.has("car") and str(a["car"]) != str(player.car["id"]):
		CarModels.open_glass = int(Game.settings["quality"]) >= 2 and not Game.is_mobile
		player.model.queue_free(); player.head_lights.clear(); player.car = DB.car(str(a["car"])); player.attach_model(CarModels.build(player.car))
	if a.has("section"):
		i = td.section_index(str(a["section"]))
	# the Neo Harbor art is taken on the waterfront bend, not the inland hairpin
	if str(a.get("section", "")) == "hairpin" and td.id == "t01":
		i = 1345
	# the Glacier Pass art sits on a hairpin with rock peaks behind and the road bending away
	if str(a.get("section", "")) == "hairpin" and td.id == "t03":
		i = 431
	# the Red Mesa art looks down on the hairpin exit, with the canyon wall and the arch behind
	if str(a.get("section", "")) == "hairpin" and td.id == "t02":
		i = 468
	# the Blackwood art sits just past the hairpin, with the bend and its rail wrapping away behind the car
	if str(a.get("section", "")) == "hairpin" and td.id == "t04":
		i = 375
	# the Azure Cliff art looks back along the coast road: sea and cypresses on the left, the cliff on the right
	if str(a.get("section", "")) == "hairpin" and td.id == "t05":
		i = 645
	if a.has("at"):
		i = int(a["at"])
	var lat: float = td.line_off[i]
	if str(a.get("section", "")) == "hairpin" and td.id == "t01":
		lat = 0.0 # mid-road, as in the art; on the racing line the camera sat over the inside wall
	if str(a.get("cam", "hero")) == "concept" and td.id == "t05":
		lat = 0.0 # mid-road on the coast road, so the sea and the road ahead both show, as in the art
	player.place_at(i, lat if not a.has("lat") else float(a["lat"]), 0.0)
	if a.has("rev"):
		# face the car the other way along the road (a still shot only), to frame a view the driving line never faces
		player.global_transform.basis = player.global_transform.basis.rotated(Vector3.UP, PI)
	print("SHOT idx=%d curv=%.5f" % [i, td.curv[i]])
	var k := 1
	for v in cars:
		if v != player:
			v.place_at(i, (2.6 if k % 2 else -2.6), 10.0 * k)
			k += 1
	cam.target = player
	cam.set_process(false)
	var p := player.global_transform
	var f := -p.basis.z
	var r := p.basis.x
	var L: float = player.car["len"]
	var H: float = player.car["hgt"]
	var tgt := p.origin + Vector3.UP * 0.55
	# frame from the outside of the bend so the corner wraps round behind the car, as in the art
	var t01_hp := td.id == "t01" and str(a.get("section", "hairpin")) == "hairpin"
	if str(a.get("cam", "hero")) == "concept" and (td.curv[i] < 0.0 or t01_hp):
		r = -r # t01: look back across the bend at the skyline, as in the art
	if str(a.get("cam", "hero")) == "concept" and td.id == "t05":
		r = -r # Azure Coast: from the inland side, with the cliff on the right and the sea on the left, as in the art
		if str(a.get("section", "hairpin")) != "hairpin":
			# other corniche views: stand on the cliff side of the road so the sea opens up beyond the car
			var c := Vector3(0, 0, 0)
			for kc in range(0, td.n, 8):
				c += td.pts[kc]
			c /= float((td.n + 7) / 8)
			var rr := player.global_transform.basis.x
			r = rr if (c - player.global_position).dot(rr) > 0.0 else -rr
	if a.has("flip"):
		r = -r
	match str(a.get("cam", "hero")):
		"hero":
			cam.fov = 42.0
			cam.global_position = p.origin + f * (L * 1.25) + r * (L * 0.7) + Vector3.UP * 0.55
			tgt = p.origin + Vector3.UP * 0.45 - f * 0.3
		"concept":
			# matches the concept pack framing: low front three-quarter, a little above the roof, looking down
			# raised so the road curve and the scenery behind the car fill the frame, as in the art
			# the art looks only slightly down, so the scenery fills the top half of the frame
			if t01_hp or (td.id == "t05" and str(a.get("section", "hairpin")) == "hairpin"):
				# the hypercar art is a close three-quarter: about 65 degrees across
				cam.fov = 40.0
				cam.global_position = p.origin + (f * (L * 1.0) + r * (L * 0.68)) * float(a.get("dist", "0.95" if td.id == "t01" else "1.0")) + Vector3.UP * (H * 0.9 + 0.7 + float(a.get("up", "0.6" if td.id == "t05" else ("0.2" if td.id == "t01" else "0"))))
				tgt = p.origin + Vector3.UP * (H * 0.75 + float(a.get("aim", "0"))) - f * (L * 0.2)
			else:
				# the rally art is shot from low down, about a metre up, a little further back
				cam.fov = 46.0
				var side_k := 0.8
				if str(a.get("section", "")) == "straight":
					side_k = 0.2 # the straightaway art looks straight back down the road at the car
				if str(a.get("section", "")) == "tunnel":
					side_k = 0.35 # the tunnel art looks back along the road at the portal behind the car
				var along_view := (td.id == "t05" and str(a.get("section", "")) in ["chicane", "drop", "bridge"]) or (td.id == "t01" and str(a.get("section", "")) in ["bridge", "tunnel", "drop"])
				if along_view:
					side_k = 0.3 # the corniche art looks along the road: sea on one hand, cliff or village on the other
				var dist_k := float(a.get("dist", {"t04": "1.15", "t02": "1.0"}.get(td.id, "1.0")))
				if str(a.get("section", "")) == "straight" and not a.has("dist"):
					dist_k = 1.7
				if along_view and not a.has("dist"):
					dist_k = 1.7
				var drop_shot := str(a.get("section", "")) == "drop" and not a.has("up")
				if drop_shot:
					dist_k *= 2.0
					# stand on the hill side of the road, so the valley opens up beyond the car
					var hp := p.origin + r * 40.0
					var hm := p.origin - r * 40.0
					if td.height_at(hp.x, hp.z) < td.height_at(hm.x, hm.z) and not a.has("flip"):
						r = -r
				cam.global_position = p.origin + (f * (L * 1.15) + r * (L * side_k)) * dist_k + Vector3.UP * (H * 0.55 + 0.65 + float(a.get("up", {"t04": "0.45", "t02": "0.55"}.get(td.id, "0"))))
				tgt = p.origin + Vector3.UP * (H * 0.9 + float(a.get("aim", "0"))) - f * (L * 0.1)
				if along_view and not a.has("up"):
					# the corniche art is shot from about head height above the wall, looking down the road past the car
					cam.global_position += Vector3.UP * 1.8
					tgt += Vector3.UP * 0.2 - f * (L * 0.6)
				if drop_shot:
					# the elevation-drop art is shot from higher up, looking over the car into the valley below
					cam.global_position += Vector3.UP * 2.6
					tgt += Vector3.UP * 1.6
		"art":
			# a picture described by numbers: yaw round the car from its nose, distance, height, side and aim
			var sd := float(a.get("side", "1"))
			var dv := f.rotated(Vector3.UP, -deg_to_rad(float(a.get("yaw", "35"))) * sd)
			cam.fov = 42.0
			cam.global_position = p.origin + dv * float(a.get("dist", "6.6")) + Vector3.UP * float(a.get("up", "1.4"))
			tgt = p.origin + Vector3.UP * float(a.get("aim", "0.9")) - f * float(a.get("back", "0.9")) + r * float(a.get("pan", "0"))
		"chase":
			cam.fov = 68.0
			cam.global_position = p.origin - f * (3.7 + L * 0.27) + Vector3.UP * (1.45 + H * 0.5)
			tgt = p.origin + f * 9.0 - Vector3.UP * 0.1
			# a still shot has no movement, so feed the blur one frame of travel at about 200 km/h
			if cam.blur:
				cam.blur.fake_motion = f * float(a.get("speed", "200")) / 3.6 / 60.0
		"hood":
			cam.fov = 74.0
			cam.global_position = p * Vector3(0, H * 0.9 + 0.05, -L * 0.08)
			tgt = cam.global_position + f * 20.0 - Vector3.UP * 0.6
		"side":
			cam.fov = 30.0
			cam.global_position = p.origin + r * 13.0 + f * 2.0 + Vector3.UP * 1.0
		"drone":
			cam.fov = 55.0
			cam.global_position = p.origin - f * 26.0 + Vector3.UP * 42.0
			tgt = p.origin + f * 18.0
		"high":
			cam.fov = 60.0
			cam.global_position = p.origin - f * 30.0 + r * 18.0 + Vector3.UP * 22.0
			tgt = p.origin + f * 30.0
		"aerial":
			cam.fov = 55.0
			cam.global_position = p.origin - f * 120.0 + r * 80.0 + Vector3.UP * 110.0
			tgt = p.origin + f * 60.0
	if a.has("cx"):
		cam.global_position = Vector3(float(a["cx"]), float(a["cy"]), float(a["cz"]))
		tgt = Vector3(float(a["tx"]), float(a["ty"]), float(a["tz"]))
	if a.has("fov"):
		cam.fov = float(a["fov"])
	cam.look_at(tgt, Vector3.UP)
	print("CAM pos=%s dir=%s" % [cam.global_position, -cam.global_basis.z])
	if a.has("sun_view"):
		# put the sun in the frame: its bearing is the camera's, turned by sun_view degrees (negative is left)
		var vd := -cam.global_basis.z
		weather.sun_az_override = rad_to_deg(atan2(vd.x, -vd.z)) + float(a["sun_view"])
		_apply_weather(true)
	for v in cars:
		v.set_lights(w_now >= 1.0, 1.0 + 1.6 * float(weather.cur.get("rain", 0.0)), weather.night)
	weather.camera = cam
	weather.snap_particles()
	for v: Vehicle in fxs:
		var kmh := float(a.get("speed", "170")); fxs[v].pose(kmh / 3.6, float(a["dust"]) if a.has("dust") else fxs[v].usual(kmh / 3.6), float(a.get("smoke", "0")))

func _shot_tick() -> void:
	_frames += 1
	if Game.shot_args.has("times"):
		print("FRAME %d %.1fs" % [_frames, Time.get_ticks_msec() / 1000.0])
	if _frames == 2:
		weather.snap_particles()
	# stills: hold every car where it was placed, so a car on a slope does not roll out of the framed shot
	if _frames <= 3:
		for v in cars:
			v.brake_in = 1.0
			v.handbrake = true
			v.linear_velocity = Vector3.ZERO
			v.angular_velocity = Vector3.ZERO
	if _frames == 3:
		for v in cars:
			v.freeze_mode = RigidBody3D.FREEZE_MODE_STATIC
			v.freeze = true
	var wait := int(Game.shot_args.get("wait", "40"))
	if _frames == wait and Game.shot_args.has("flash"):
		weather.force_flash(0.8)
	if _frames == wait + 2:
		await RenderingServer.frame_post_draw
		var pic := get_viewport().get_texture().get_image()
		if Game.web: WebHost.picture("%s%d" % [Game.shot_args["shot"], _batch_i], pic)
		else: pic.save_png(str(Game.shot_args["shot"]))
		print("SHOT saved ", Game.shot_args["shot"])
		if Game.shot_args.has("times"):
			print("LOAD prims %.2fM draws %d objects %d vram %d MB tex %d MB" % [RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_PRIMITIVES_IN_FRAME) / 1e6, RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_DRAW_CALLS_IN_FRAME), RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TOTAL_OBJECTS_IN_FRAME), RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_VIDEO_MEM_USED) / 1048576, RenderingServer.get_rendering_info(RenderingServer.RENDERING_INFO_TEXTURE_MEM_USED) / 1048576])
			print("LOAD shadow draws %d, prims %.2fM" % [get_viewport().get_render_info(Viewport.RENDER_INFO_TYPE_SHADOW, Viewport.RENDER_INFO_DRAW_CALLS_IN_FRAME), get_viewport().get_render_info(Viewport.RENDER_INFO_TYPE_SHADOW, Viewport.RENDER_INFO_PRIMITIVES_IN_FRAME) / 1e6])
		_batch_i += 1
		if _batch_i < _batch.size():
			# next framed view on the same loaded circuit
			var base: Dictionary = _batch_base.duplicate()
			base.merge(_batch[_batch_i], true)
			Game.shot_args = base
			_frames = 0
			for v in cars:
				v.freeze = true
			if base.has("weather"):
				w_now = clampf(float(base["weather"]) - 1.0, 0.0, 3.0)
				w_target = w_now
			weather.sun_az_override = NAN
			_apply_weather(true)
			_frame_shot()
		else:
			print("SHOTS done")
			if Game.web: RenderingServer.render_loop_enabled = false
			else: get_tree().quit()

var _batch: Array = []
var _batch_base: Dictionary = {}
var _batch_i := 0
## --batch=jobs.json: a list of argument sets rendered one after the other without reloading the circuit.
func _load_batch() -> void:
	if not Game.shot_args.has("batch"):
		return
	var list := str(Game.shot_args["batch"])
	_batch = JSON.parse_string(list if list.begins_with("[") else FileAccess.get_file_as_string(list))
	_batch_base = Game.shot_args.duplicate()
	var a: Dictionary = _batch_base.duplicate()
	a.merge(_batch[0], true)
	Game.shot_args = a
	if a.has("weather"):
		w_now = clampf(float(a["weather"]) - 1.0, 0.0, 3.0)
		w_target = w_now
		_apply_weather(true)

# ------------------------------------------------------------------ live test harness (--live=SECONDS)
func _live_tick(dt: float) -> void:
	_live_t += dt
	_live_log += dt
	if Game.shot_args.has("blind"): RenderingServer.render_loop_enabled = false # to time the driving alone
	if _live_log >= 5.0:
		_live_log = 0.0
		if Game.shot_args.has("times"):
			print("PACE fps=%.1f process=%.2fms tick=%.2fms draws=%d" % [Performance.get_monitor(Performance.TIME_FPS), Performance.get_monitor(Performance.TIME_PROCESS) * 1000.0, Performance.get_monitor(Performance.TIME_PHYSICS_PROCESS) * 1000.0, Performance.get_monitor(Performance.RENDER_TOTAL_DRAW_CALLS_IN_FRAME)])
		var line := "LIVE t=%.1f state=%s race=%.1f |" % [_live_t, state, t_race]
		for v: Vehicle in cars:
			var st: Dictionary = info[v]
			line += " %s L%d i%d %.0fkmh%s" % [v.car["id"], int(st["lap"]), int(st["idx"]), v.linear_velocity.length() * 3.6, "*" if v == player else ""]
		print(line)
		if state == "racing":
			for v: Vehicle in cars:
				if v.linear_velocity.length() < 1.0 and not info[v]["finished"]:
					var tp := td.pts[v.track_index]
					print("  STALLED %s pos=%s track=%s up=%s gear=%d thr=%.2f brk=%.2f rpm=%.0f" % [v.car["id"], v.global_position, tp, v.global_transform.basis.y, v.gear, v.throttle, v.brake_in, v.rpm])
	var a := Game.shot_args
	var end := float(a.get("live", "60"))
	if _live_t >= end or state == "results":
		if _thumb:
			_thumb.report(self)
		for v: Vehicle in cars:
			var st: Dictionary = info[v]
			print("RESULT %s lap=%d best=%.2f last=%.2f finished=%s" % [v.car["id"], int(st["lap"]), float(st["best"]), float(st["last"]), str(st["finished"])])
		if a.has("shot") and DisplayServer.get_name() != "headless":
			await RenderingServer.frame_post_draw
			var pic := get_viewport().get_texture().get_image()
			if Game.web: WebHost.picture(str(a["shot"]), pic)
			else: pic.save_png(str(a["shot"]))
			print("SHOT saved ", a["shot"])
		get_tree().quit()
		set_process(false)
