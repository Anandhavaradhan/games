extends Node
## Global state: settings, save data, events and scene switching.

const SAVE_PATH := "user://apex_horizon_save.json"
const VERSION := "1.0.0"

var root: Node
var current: Node
var settings := {
	"quality": 2,            # 0 low, 1 medium, 2 high, 3 ultra
	"render_scale": 1.0,
	"camera": 1,             # default race camera index (1 = rear chase)
	"abs": true, "tc": true, "esc": true, "steer_assist": true, "auto_gears": true, "racing_line": false,
	"track_return": true,    # put the car back on the road when it leaves the track
	"touch_steer": "buttons", # buttons | tilt
	"master_vol": 0.9, "engine_vol": 0.9, "fx_vol": 0.8,
	"units_kmh": true,
	"player_name": "Driver",
}
var save := fresh_save()
var loaded_sync := {}        # what the online account last matched, kept in the same file as the progress it describes (see cloud.gd)
var event: Dictionary = {}
var last_result: Dictionary = {}
var shot_args: Dictionary = {}
var is_mobile := false
var web := false             # playing in a browser: the tablet's assets, drawn by Godot's Compatibility renderer (tools/web)
var touch := false           # show the on-screen controls

func _ready() -> void:
	web = OS.has_feature("web")
	is_mobile = web or OS.has_feature("mobile") or OS.get_name() == "Android" or (OS.is_debug_build() and "--as-tablet" in OS.get_cmdline_user_args())
	touch = DisplayServer.is_touchscreen_available() if web else is_mobile
	if is_mobile:
		# Android default: Medium (1) at 80% render scale, tuned for a high-end tablet such as the Galaxy Tab S10+;
		# High (2) is there for the picture, Low (0) for slower phones. The PC build starts on Ultra.
		settings["quality"] = 1
		settings["render_scale"] = 0.8
		if web and not touch: # a computer: more shadow detail and every dot, as far as WebPace lets it
			settings["quality"] = 2
			settings["render_scale"] = 1.0
		elif web:
			settings["render_scale"] = 1.0
	else:
		settings["quality"] = 3
	_setup_input()
	load_game()
	_setup_audio()
	apply_video()

func _setup_audio() -> void:
	for n in ["Engine", "SFX", "Ambient", "UI"]:
		if AudioServer.get_bus_index(n) < 0:
			AudioServer.add_bus()
			var i := AudioServer.bus_count - 1
			AudioServer.set_bus_name(i, n)
			AudioServer.set_bus_send(i, "Master")
	var ei := AudioServer.get_bus_index("Engine")
	if AudioServer.get_bus_effect_count(ei) == 0:
		var rv := AudioEffectReverb.new()
		rv.room_size = 0.75; rv.damping = 0.3; rv.wet = 0.35; rv.dry = 1.0; rv.spread = 0.8
		AudioServer.add_bus_effect(ei, rv)
		AudioServer.set_bus_effect_enabled(ei, 0, false)
		var lim := AudioEffectLimiter.new()
		AudioServer.add_bus_effect(0, lim)
	apply_audio()

func apply_audio() -> void:
	AudioServer.set_bus_volume_db(0, linear_to_db(maxf(float(settings["master_vol"]), 0.0001)))
	AudioServer.set_bus_volume_db(AudioServer.get_bus_index("Engine"), linear_to_db(maxf(float(settings["engine_vol"]), 0.0001)))
	AudioServer.set_bus_volume_db(AudioServer.get_bus_index("SFX"), linear_to_db(maxf(float(settings["fx_vol"]), 0.0001)))
	AudioServer.set_bus_volume_db(AudioServer.get_bus_index("Ambient"), linear_to_db(maxf(float(settings["fx_vol"]), 0.0001)))

func parse_args() -> Dictionary:
	var out := {}
	for a in OS.get_cmdline_user_args():
		var s := str(a)
		if s.begins_with("--"):
			s = s.substr(2)
		var p := s.split("=", true, 1)
		out[p[0]] = p[1] if p.size() > 1 else "1"
	return out

func start_from_args(args: Dictionary) -> void:
	shot_args = args
	if args.has("showcase"):
		_switch(load("res://scripts/showcase.gd").new())
		return
	var w := int(args.get("weather", "1")) - 1
	var ev := {
		"mode": "shot" if args.has("shot") and not args.has("live") else "quick",
		"track": args.get("track", "t01"),
		"car": args.get("car", "c01"),
		"weather": [w],
		"laps": int(args.get("laps", "3")),
		"opponents": int(args.get("opponents", "0" if args.has("shot") and not args.has("live") else "7")),
	}
	if args.has("quality"):
		settings["quality"] = int(args["quality"])
		apply_video()
	start_race(ev)

func goto_menu() -> void:
	_switch(load("res://scripts/menu.gd").new())
	if web:
		for i in 4: await get_tree().process_frame
		WebHost.shown()

func start_race(ev: Dictionary) -> void:
	event = ev
	if web:
		if current and is_instance_valid(current): # out of the way first: a browser has little memory
			current.queue_free(); current = null
			await get_tree().process_frame
		if not await WebHost.bring(str(ev["track"])):
			goto_menu()
			return
	_switch(load("res://scripts/race.gd").new())

func show_results(res: Dictionary) -> void:
	last_result = res
	_award(res)
	save_game()

func _switch(n: Node) -> void:
	if current and is_instance_valid(current):
		current.queue_free()
		await get_tree().process_frame
	current = n
	root.add_child(n)

# ---------------------------------------------------------------- progression
func mastery_level(xp: int) -> int:
	return int(floor(sqrt(float(xp) / 120.0))) + 1

func _award(res: Dictionary) -> void:
	var car_id: String = event.get("car", "c01")
	var trk: String = event.get("track", "t01")
	var pos: int = res.get("position", 8)
	var xp: int = 60 + maxi(0, 9 - pos) * 25
	save["mastery_car"][car_id] = int(save["mastery_car"].get(car_id, 0)) + xp
	save["mastery_track"][trk] = int(save["mastery_track"].get(trk, 0)) + xp
	save["credits"] = int(save["credits"]) + xp * 10
	var best: float = res.get("best_lap", 0.0)
	if best > 0.0:
		var key := trk + "_" + car_id
		if not save["best_laps"].has(key) or best < float(save["best_laps"][key]):
			save["best_laps"][key] = best
	match str(event.get("mode", "")):
		"career":
			var c: Dictionary = save["career"].get(trk, {"best_pos": 99, "points": 0, "done": false})
			c["best_pos"] = min(int(c["best_pos"]), pos)
			c["points"] = int(c["points"]) + max(0, [25, 18, 15, 12, 10, 8, 6, 4, 2, 1][min(pos - 1, 9)] if pos <= 10 else 0)
			c["done"] = c["done"] or pos <= 3
			save["career"][trk] = c
		"finale":
			if pos <= 3:
				save["finale_done"] = true
		"gauntlet":
			var wk: String = event.get("week", "")
			var t: float = res.get("total_time", 0.0)
			if t > 0.0 and (not save["gauntlet"].has(wk) or t < float(save["gauntlet"][wk])):
				save["gauntlet"][wk] = t

func career_unlocked(idx: int) -> bool:
	if idx == 0:
		return true
	var prev: String = DB.TRACKS[idx - 1]["id"]
	return bool(save["career"].get(prev, {}).get("done", false))

func finale_unlocked() -> bool:
	for t in DB.TRACKS:
		if not bool(save["career"].get(t["id"], {}).get("done", false)):
			return false
	return true

func tuning_presets(car_id: String) -> Array:
	var lvl := mastery_level(int(save["mastery_car"].get(car_id, 0)))
	var p := ["Balanced"]
	if lvl >= 2: p.append("Wet Grip")
	if lvl >= 3: p.append("Top Speed")
	if lvl >= 4: p.append("Max Downforce")
	if lvl >= 5: p.append("Drift / Loose")
	return p

func gauntlet_week() -> Dictionary:
	var d := Time.get_date_dict_from_system()
	var days := int(Time.get_unix_time_from_datetime_dict({"year": d["year"], "month": d["month"], "day": d["day"]}) / 86400)
	var week := int((days + 3) / 7)
	var rng := RandomNumberGenerator.new()
	rng.seed = week * 7919 + 17
	var t: Dictionary = DB.TRACKS[rng.randi() % DB.TRACKS.size()]
	var c: Dictionary = DB.CARS[rng.randi() % DB.CARS.size()]
	return {"week": "W%d" % week, "track": t["id"], "car": c["id"], "seed": week}

# ---------------------------------------------------------------- persistence
static func fresh_save() -> Dictionary:
	return {
		"career": {},            # track_id -> {"best_pos": int, "points": int, "done": bool}
		"finale_done": false,
		"mastery_car": {},       # car_id -> xp
		"mastery_track": {},     # track_id -> xp
		"best_laps": {},         # "t01_c01" -> seconds
		"gauntlet": {},          # week key -> best seconds
		"tuning": {},            # car_id -> preset name
		"credits": 0,
	}

func save_game() -> void:
	write_save()
	Cloud.touched()

func write_save() -> void:
	write_json(SAVE_PATH, {"settings": settings, "save": save, "sync": Cloud.sync_state(), "version": VERSION})

func load_game() -> void:
	var d := read_json(SAVE_PATH)
	for k in d.get("settings", {}):
		settings[k] = d["settings"][k]
	for k in d.get("save", {}):
		save[k] = d["save"][k]
	loaded_sync = d.get("sync", {})

## Writes beside the old file first and swaps afterwards, so a crash or an empty battery never leaves half a save.
static func write_json(path: String, d: Dictionary) -> void:
	var f := FileAccess.open(path + ".tmp", FileAccess.WRITE)
	if f == null:
		return
	f.store_string(JSON.stringify(d))
	f.close()
	swap_in(path)

static func swap_in(path: String) -> void:
	if FileAccess.file_exists(path):
		DirAccess.rename_absolute(path, path + ".bak")
	DirAccess.rename_absolute(path + ".tmp", path)

static func read_json(path: String) -> Dictionary:
	for p: String in [path, path + ".tmp", path + ".bak"]:
		if FileAccess.file_exists(p):
			var j := JSON.new()
			if j.parse(FileAccess.get_file_as_string(p)) == OK and j.data is Dictionary:
				return j.data
	return {}

static func remove_file(path: String) -> void:
	for p: String in [path, path + ".tmp", path + ".bak"]:
		if FileAccess.file_exists(p):
			DirAccess.remove_absolute(p)

func apply_video() -> void:
	var vp := get_viewport()
	if vp == null:
		return
	var q: int = settings["quality"]
	vp.scaling_3d_scale = float(settings["render_scale"])
	vp.mesh_lod_threshold = [6.0, 3.0, 1.7, 1.0][clampi(q, 0, 3)] * (2.0 if is_mobile else 1.0) # how many pixels a simplified shape may be off
	if web:
		WebHost.apply_video(vp, q)
		return
	if is_mobile:
		# softer but same content: fewer pixels, 2x MSAA, one shadow atlas size down
		vp.scaling_3d_mode = Viewport.SCALING_3D_MODE_BILINEAR
		vp.msaa_3d = Viewport.MSAA_2X if q >= 1 else Viewport.MSAA_DISABLED
		vp.screen_space_aa = Viewport.SCREEN_SPACE_AA_DISABLED
		vp.use_taa = false
		RenderingServer.directional_shadow_atlas_set_size(4096 if q >= 2 else 2048, true)
		return
	if q >= 2 and not is_mobile:
		vp.scaling_3d_mode = Viewport.SCALING_3D_MODE_FSR2 if float(settings["render_scale"]) < 0.99 else Viewport.SCALING_3D_MODE_BILINEAR
	vp.msaa_3d = Viewport.MSAA_4X if q >= 3 else (Viewport.MSAA_2X if q >= 1 else Viewport.MSAA_DISABLED)
	vp.screen_space_aa = Viewport.SCREEN_SPACE_AA_FXAA if q <= 2 else Viewport.SCREEN_SPACE_AA_DISABLED
	vp.use_taa = q >= 3 and not is_mobile
	RenderingServer.directional_shadow_atlas_set_size(8192 if q >= 3 else (4096 if q >= 2 else 2048), true)

# ---------------------------------------------------------------- input
func _add_key(action: String, keys: Array, joy_buttons: Array = [], joy_axis: Array = []) -> void:
	if not InputMap.has_action(action):
		InputMap.add_action(action, 0.15)
	for k in keys:
		var e := InputEventKey.new()
		e.physical_keycode = k
		InputMap.action_add_event(action, e)
	for b in joy_buttons:
		var e := InputEventJoypadButton.new()
		e.button_index = b
		InputMap.action_add_event(action, e)
	if joy_axis.size() == 2:
		var e := InputEventJoypadMotion.new()
		e.axis = joy_axis[0]
		e.axis_value = joy_axis[1]
		InputMap.action_add_event(action, e)

func _setup_input() -> void:
	_add_key("accelerate", [KEY_W, KEY_UP], [], [JOY_AXIS_TRIGGER_RIGHT, 1.0])
	_add_key("brake", [KEY_S, KEY_DOWN], [], [JOY_AXIS_TRIGGER_LEFT, 1.0])
	_add_key("steer_left", [KEY_A, KEY_LEFT], [JOY_BUTTON_DPAD_LEFT], [JOY_AXIS_LEFT_X, -1.0])
	_add_key("steer_right", [KEY_D, KEY_RIGHT], [JOY_BUTTON_DPAD_RIGHT], [JOY_AXIS_LEFT_X, 1.0])
	_add_key("handbrake", [KEY_SPACE], [JOY_BUTTON_A])
	_add_key("shift_up", [KEY_E, KEY_SHIFT], [JOY_BUTTON_RIGHT_SHOULDER])
	_add_key("shift_down", [KEY_Q, KEY_CTRL], [JOY_BUTTON_LEFT_SHOULDER])
	_add_key("camera_next", [KEY_C], [JOY_BUTTON_Y])
	_add_key("look_back", [KEY_B], [JOY_BUTTON_RIGHT_STICK])
	_add_key("reset_car", [KEY_R], [JOY_BUTTON_BACK])
	_add_key("pause", [KEY_ESCAPE, KEY_P], [JOY_BUTTON_START])
	_add_key("photo_mode", [KEY_F2], [JOY_BUTTON_LEFT_STICK])
	_add_key("toggle_hud", [KEY_H], [])
	_add_key("screenshot", [KEY_F12], [])
	_add_key("ui_accept_alt", [KEY_ENTER], [JOY_BUTTON_A])
	_add_key("free_up", [KEY_SPACE, KEY_E], [])
	_add_key("free_down", [KEY_CTRL, KEY_Q], [])
