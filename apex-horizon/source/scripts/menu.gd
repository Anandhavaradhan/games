extends Node3D
## Front end: night showroom with the selected car on a turntable, and the menus for every mode.

var ui: Control
var layer: CanvasLayer
var stage: Node3D
var car_node: Node3D
var cam: Camera3D
var sel_car := 0
var sel_track := 0
var sel_weather := 0
var weather_blend := 0.0
var laps := 3
var opponents := 7
var mode := "quick"
var screen_stack: Array = []
var _spin := 0.0
var name_edit: LineEdit
var ip_edit: LineEdit
var lobby_box: VBoxContainer
var hosts_box: VBoxContainer
var acc_name: Label
var acc_status: Label
var acc_credits: Label
var acc_page: Callable        # what to show again when the account changes while its page is open

const FORECAST := {"t01": [0, 1, 3], "t02": [0, 1, 1], "t03": [0, 2, 3], "t04": [2, 0, 3], "t05": [1, 2, 3]}

func _ready() -> void:
	_build_stage()
	layer = CanvasLayer.new()
	layer.layer = 10
	add_child(layer)
	ui = Control.new()
	ui.set_anchors_preset(Control.PRESET_FULL_RECT)
	ui.theme = UI.theme()
	layer.add_child(ui)
	var c: String = Game.event.get("car", "c01")
	for i in DB.CARS.size():
		if DB.CARS[i]["id"] == c:
			sel_car = i
	_show_car()
	Cloud.changed.connect(_refresh_account)
	Cloud.login_done.connect(_login_done)
	if Cloud.mode == Cloud.NONE and not Game.parse_args().has("menushot"):
		show_welcome()
	else:
		show_main()
	if Game.web and Cloud.mode != Cloud.GOOGLE:
		WebHost.login_soon(Cloud.PROJECT)

# ---------------------------------------------------------------- showroom
func _build_stage() -> void:
	stage = Node3D.new()
	add_child(stage)
	var e := Environment.new()
	e.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	var pm := PanoramaSkyMaterial.new()
	var p := "res://assets/sky/kloppenheim_06_puresky_2k.hdr"
	if ResourceLoader.exists(p):
		pm.panorama = load(p)
	pm.energy_multiplier = 0.5
	sky.sky_material = pm
	e.sky = sky
	e.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	e.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	e.tonemap_mode = Environment.TONE_MAPPER_ACES
	e.tonemap_exposure = 1.1
	e.glow_enabled = not Game.web
	e.glow_intensity = 0.5
	e.fog_enabled = true
	e.fog_light_color = Color(0.05, 0.06, 0.08)
	e.fog_density = 0.035
	e.fog_sky_affect = 0.85
	if RenderingServer.get_current_rendering_method() == "forward_plus":
		e.ssr_enabled = true
		e.ssao_enabled = true
	var we := WorldEnvironment.new()
	we.environment = e
	stage.add_child(we)
	var floor_mi := MeshInstance3D.new()
	var pl := PlaneMesh.new()
	pl.size = Vector2(80, 80)
	floor_mi.mesh = pl
	var fm := StandardMaterial3D.new()
	fm.albedo_color = Color(0.035, 0.038, 0.045)
	fm.roughness = 0.18
	fm.metallic = 0.2
	floor_mi.material_override = fm
	stage.add_child(floor_mi)
	var ring := MeshInstance3D.new()
	var tm := TorusMesh.new()
	tm.inner_radius = 3.55
	tm.outer_radius = 3.62
	tm.rings = 96
	ring.mesh = tm
	ring.position.y = 0.01
	var rm := StandardMaterial3D.new()
	rm.albedo_color = UI.ACCENT
	rm.emission_enabled = true
	rm.emission = UI.ACCENT
	rm.emission_energy_multiplier = 3.0
	ring.material_override = rm
	stage.add_child(ring)
	var key := DirectionalLight3D.new()
	key.rotation_degrees = Vector3(-50, 30, 0)
	key.light_energy = 1.4
	key.shadow_enabled = true
	stage.add_child(key)
	var spots := [[Vector3(-5, 4, -4), Color(0.4, 0.85, 1.0)], [Vector3(5, 3, 4), Color(1.0, 0.6, 0.3)]]
	for s: Array in spots:
		var sp := SpotLight3D.new()
		sp.light_color = s[1]
		sp.light_energy = 18.0
		sp.spot_range = 14.0
		sp.spot_angle = 40.0
		stage.add_child(sp)
		sp.position = s[0]
		sp.look_at(Vector3(0, 0.5, 0))
	cam = Camera3D.new()
	cam.fov = 38.0
	stage.add_child(cam)
	cam.current = true

func _show_car() -> void:
	if car_node:
		car_node.queue_free()
	var def: Dictionary = DB.CARS[sel_car]
	CarModels.open_glass = int(Game.settings["quality"]) >= 2 and not Game.is_mobile
	car_node = CarModels.build(def)
	stage.add_child(car_node)
	var spec: Dictionary = Vehicle.CLASS_SPEC[def["cls"]]
	var names := ["wheel_FL", "wheel_FR", "wheel_RL", "wheel_RR"]
	for i in 4:
		var w := car_node.find_child(names[i], true, false) as Node3D
		if w == null:
			continue
		var front := i < 2
		var left := i % 2 == 0
		var tw: float = (float(spec["tf"]) if front else float(spec["tr"])) * 0.5
		var wb: float = spec["wb"]
		w.position = Vector3(-tw if left else tw, float(spec["r"]), -wb * 0.5 if front else wb * 0.5)

func _process(dt: float) -> void:
	_spin += dt * 0.25
	if car_node:
		car_node.rotation.y = _spin
	var L: float = DB.CARS[sel_car]["len"]
	cam.position = Vector3(L * 1.05 - 0.8, 1.15, L * 1.05)
	cam.look_at(Vector3(-0.6, 0.45, 0), Vector3.UP)

# ---------------------------------------------------------------- layout helpers
func _clear() -> void:
	acc_page = Callable()
	for c in ui.get_children():
		c.queue_free()

func _page(title: String, sub := "") -> VBoxContainer:
	_clear()
	var m := MarginContainer.new()
	m.set_anchors_preset(Control.PRESET_FULL_RECT)
	for side: String in ["left", "top", "right", "bottom"]:
		m.add_theme_constant_override("margin_" + side, 60)
	ui.add_child(m)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 10)
	m.add_child(vb)
	vb.add_child(UI.label(title, 54, "display"))
	if sub != "":
		vb.add_child(UI.label(sub, 24, "bold", UI.ACCENT))
	return vb

func _col(parent: Control, w := 520.0) -> VBoxContainer:
	var pc := PanelContainer.new()
	pc.custom_minimum_size = Vector2(w, 0)
	pc.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	parent.add_child(pc)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 10)
	pc.add_child(vb)
	return vb

func _btn(parent: Control, text: String, cb: Callable, size := 28) -> Button:
	var b := UI.button(text, func() -> void:
		_click()
		cb.call(), size)
	parent.add_child(b)
	return b

func _click() -> void:
	var p := AudioStreamPlayer.new()
	p.stream = load("res://assets/audio/k/select_001.ogg")
	p.bus = "UI"
	add_child(p)
	p.play()
	p.finished.connect(p.queue_free)

func _focus_first(c: Control) -> void:
	for b in c.find_children("*", "BaseButton", true, false):
		(b as Control).grab_focus.call_deferred()
		return

func _unhandled_input(e: InputEvent) -> void:
	if e.is_action_pressed("ui_cancel") and screen_stack.size() > 1:
		screen_stack.pop_back()
		var f: Callable = screen_stack.pop_back()
		f.call()

func _push(f: Callable) -> void:
	screen_stack.append(f)

# ---------------------------------------------------------------- screens
func show_main() -> void:
	screen_stack.clear()
	_push(show_main)
	var vb := _page("APEX HORIZON 170", "ZERO LIMIT")
	var col := _col(vb, 480)
	_btn(col, "Horizon World Tour", show_career)
	_btn(col, "Zero Limit Endurance Finale", show_finale)
	_btn(col, "Dynamic Weather Gauntlet", show_gauntlet)
	_btn(col, "Quick Race", func() -> void:
		mode = "quick"
		show_cars())
	_btn(col, "Time Trial", func() -> void:
		mode = "trial"
		show_cars())
	if not Game.web: # a browser can't find other players on the network
		_btn(col, "LAN Multiplayer", show_lan)
	_btn(col, "Garage & Mastery", show_garage)
	_btn(col, "Settings", show_settings)
	if not Game.is_mobile:
		_btn(col, "Quit", func() -> void: get_tree().quit())
	_account_corner()
	_focus_first(col)

# ---------------------------------------------------------------- account
func _account_corner() -> void:
	var m := MarginContainer.new()
	m.set_anchors_preset(Control.PRESET_TOP_RIGHT)
	m.grow_horizontal = Control.GROW_DIRECTION_BEGIN
	for side: String in ["top", "right"]:
		m.add_theme_constant_override("margin_" + side, 60)
	ui.add_child(m)
	var pc := PanelContainer.new()
	m.add_child(pc)
	var vb := VBoxContainer.new()
	vb.add_theme_constant_override("separation", 6)
	pc.add_child(vb)
	acc_name = UI.label("", 28, "bold")
	vb.add_child(acc_name)
	acc_status = UI.label("", 20, "ui", UI.DIM)
	acc_status.autowrap_mode = TextServer.AUTOWRAP_WORD
	acc_status.custom_minimum_size = Vector2(330, 0)
	vb.add_child(acc_status)
	acc_credits = UI.label("", 22, "bold", UI.ACCENT)
	vb.add_child(acc_credits)
	_btn(vb, "Account" if Cloud.mode == Cloud.GOOGLE else "Log in with Google", show_account, 22)
	_refresh_account()

func _refresh_account() -> void:
	var again := acc_page
	if again.is_valid():
		again.call()
	elif acc_name != null and is_instance_valid(acc_name) and not acc_name.is_queued_for_deletion():
		acc_name.text = Cloud.title()
		acc_status.text = Cloud.status()
		acc_credits.text = "Credits: %d" % int(Game.save["credits"])
		acc_status.add_theme_color_override("font_color", UI.ACCENT2 if Cloud.needs_login else UI.DIM)

func _note(parent: Control, text: String, w := 620.0, col := UI.DIM) -> Label:
	var l := UI.label(text, 24, "ui", col)
	l.autowrap_mode = TextServer.AUTOWRAP_WORD
	l.custom_minimum_size = Vector2(w, 0)
	parent.add_child(l)
	return l

## The first start: one choice, asked once.
func show_welcome(problem := "") -> void:
	screen_stack.clear()
	_push(show_welcome)
	var vb := _page("APEX HORIZON 170", "WELCOME")
	var col := _col(vb, 660)
	_btn(col, "Continue with Google", _start_login)
	_note(col, "Saves your progress online and brings it to your other devices. You log in once, and the game opens logged in from then on, with or without internet.")
	_btn(col, "Play as a guest", func() -> void:
		Cloud.play_as_guest()
		show_main())
	_note(col, "Progress stays on this device. You can log in later and take it with you.")
	if problem != "":
		_note(col, problem, 620.0, UI.ACCENT2)
	_focus_first(col)

func show_account(problem := "") -> void:
	_push(show_account)
	var vb := _page("ACCOUNT", Cloud.title().to_upper())
	var col := _col(vb, 660)
	if Cloud.mode == Cloud.GOOGLE:
		if Cloud.email != "":
			col.add_child(UI.label(Cloud.email, 26, "bold"))
		_note(col, Cloud.status(), 620.0, UI.ACCENT2 if Cloud.needs_login else UI.DIM)
		if Cloud.needs_login:
			_btn(col, "Log in with Google again", _start_login)
		_btn(col, "Log out", show_logout)
	else:
		_note(col, "Log in once with Google to save your progress online and use it on your other devices. What you've done as a guest comes with you.")
		_btn(col, "Continue with Google", _start_login)
	if problem != "":
		_note(col, problem, 620.0, UI.ACCENT2)
	_btn(col, "Back", show_main)
	_focus_first(col)
	acc_page = func() -> void:
		screen_stack.pop_back()
		show_account(problem)

func show_logout() -> void:
	_push(show_logout)
	var vb := _page("LOG OUT", Cloud.title().to_upper())
	var col := _col(vb, 660)
	_note(col, "Your progress stays in your account and comes back when you log in again. Anything not sent yet waits on this device for you.")
	var b := _btn(col, "Log out", func() -> void:
		await Cloud.logout()
		show_welcome())
	b.pressed.connect(func() -> void:
		b.disabled = true
		b.text = "Saving and logging out")
	_btn(col, "Stay logged in", show_main)
	(col.get_child(-1) as Control).grab_focus.call_deferred()

func _start_login() -> void:
	_push(_cancel_login)
	var vb := _page("LOG IN WITH GOOGLE", "PICK YOUR ACCOUNT" if Game.web else "FINISH IT IN YOUR BROWSER")
	var col := _col(vb, 660)
	if Game.web:
		_note(col, "Google's own login opens in a window of its own. Pick your account there.", 620.0, UI.TEXT)
	else:
		_note(col, "Google's own login page opens in your browser. Pick your account there, then come back here.", 620.0, UI.TEXT)
		if Game.is_mobile:
			_note(col, "If that page keeps loading at the end, just switch back to the game.")
		_btn(col, "Open the page again", Cloud.open_login_page)
	_btn(col, "Cancel", _cancel_login)
	(col.get_child(-1) as Control).grab_focus.call_deferred()
	Cloud.cancel_login() # an earlier try left with the back button
	Cloud.login()

func _cancel_login() -> void:
	Cloud.cancel_login()
	if Cloud.mode == Cloud.NONE:
		show_welcome()
	else:
		show_main()

func _login_done(ok: bool, message: String) -> void:
	if ok:
		show_main()
	elif Cloud.mode == Cloud.NONE:
		show_welcome(message)
	else:
		show_main()
		show_account(message)

func _stat_bar(parent: Control, nm: String, v: float) -> void:
	var hb := HBoxContainer.new()
	parent.add_child(hb)
	var l := UI.label(nm, 22, "bold", UI.DIM)
	l.custom_minimum_size = Vector2(170, 0)
	hb.add_child(l)
	var pb := ProgressBar.new()
	pb.min_value = 0
	pb.max_value = 10
	pb.value = v
	pb.show_percentage = false
	pb.custom_minimum_size = Vector2(260, 14)
	pb.size_flags_vertical = Control.SIZE_SHRINK_CENTER
	var fg := StyleBoxFlat.new()
	fg.bg_color = UI.ACCENT
	var bg := StyleBoxFlat.new()
	bg.bg_color = Color(1, 1, 1, 0.1)
	pb.add_theme_stylebox_override("fill", fg)
	pb.add_theme_stylebox_override("background", bg)
	hb.add_child(pb)
	hb.add_child(UI.label("%.1f" % v, 22, "bold"))

func _cycle_car(d: int) -> void:
	sel_car = (sel_car + DB.CARS.size() + d) % DB.CARS.size()
	_show_car()

func show_cars(next: Callable = Callable()) -> void:
	_push(show_cars.bind(next))
	var def: Dictionary = DB.CARS[sel_car]
	var vb := _page("CHOOSE YOUR CAR", "%s  ·  #%s" % [String(DB.CLASS_NAMES[def["cls"]]).to_upper(), def["num"]])
	var col := _col(vb, 560)
	col.add_child(UI.label(def["name"], 46, "display_m"))
	var st: Array = def["stats"]
	_stat_bar(col, "Speed", st[0])
	_stat_bar(col, "Acceleration", st[1])
	_stat_bar(col, "Handling", st[2])
	_stat_bar(col, "Wet / Loose", st[3])
	var lvl := Game.mastery_level(int(Game.save["mastery_car"].get(def["id"], 0)))
	col.add_child(UI.label("Mastery level %d" % lvl, 22, "bold", UI.ACCENT))
	var hb := HBoxContainer.new()
	col.add_child(hb)
	_btn(hb, "◀", func() -> void:
		_cycle_car(-1)
		screen_stack.pop_back()
		show_cars(next))
	_btn(hb, "▶", func() -> void:
		_cycle_car(1)
		screen_stack.pop_back()
		show_cars(next))
	var go := _btn(col, "Select", func() -> void:
		if next.is_valid():
			next.call()
		else:
			show_tracks())
	_btn(col, "Back", show_main)
	go.grab_focus.call_deferred()

func show_tracks() -> void:
	_push(show_tracks)
	var t: Dictionary = DB.TRACKS[sel_track]
	var vb := _page("CHOOSE CIRCUIT", String(t["region"]).to_upper())
	var col := _col(vb, 620)
	col.add_child(UI.label(t["name"], 42, "display_m"))
	var bl := UI.label(t["blurb"], 22, "ui", UI.DIM)
	bl.autowrap_mode = TextServer.AUTOWRAP_WORD
	bl.custom_minimum_size = Vector2(560, 0)
	col.add_child(bl)
	var hb := HBoxContainer.new()
	col.add_child(hb)
	_btn(hb, "◀", func() -> void:
		sel_track = (sel_track + 4) % 5
		screen_stack.pop_back()
		show_tracks())
	_btn(hb, "▶", func() -> void:
		sel_track = (sel_track + 1) % 5
		screen_stack.pop_back()
		show_tracks())
	var tl := Game.mastery_level(int(Game.save["mastery_track"].get(t["id"], 0)))
	col.add_child(UI.label("Weather", 22, "bold", UI.DIM))
	var ob := OptionButton.new()
	for i in 4:
		ob.add_item(DB.weather_name(i, t["id"]))
	ob.selected = sel_weather
	ob.item_selected.connect(func(i: int) -> void:
		sel_weather = i
		weather_blend = 0.0)
	col.add_child(ob)
	if tl >= 3:
		col.add_child(UI.label("Time-of-day weather slider (unlocked)", 20, "bold", UI.ACCENT))
		var s := HSlider.new()
		s.min_value = 0
		s.max_value = 3
		s.step = 0.05
		s.value = sel_weather + weather_blend
		s.value_changed.connect(func(v: float) -> void:
			sel_weather = int(floor(minf(v, 2.999)))
			weather_blend = v - sel_weather)
		col.add_child(s)
	if mode != "trial":
		var hb2 := HBoxContainer.new()
		col.add_child(hb2)
		hb2.add_child(UI.label("Laps ", 22, "bold", UI.DIM))
		var sp := SpinBox.new()
		sp.min_value = 1
		sp.max_value = 12
		sp.value = laps
		sp.value_changed.connect(func(v: float) -> void: laps = int(v))
		hb2.add_child(sp)
		hb2.add_child(UI.label("   Rivals ", 22, "bold", UI.DIM))
		var so := SpinBox.new()
		so.min_value = 0
		so.max_value = 11
		so.value = opponents
		so.value_changed.connect(func(v: float) -> void: opponents = int(v))
		hb2.add_child(so)
	var go := _btn(col, "Race", func() -> void:
		Game.start_race({"mode": mode, "track": t["id"], "car": DB.CARS[sel_car]["id"], "weather": [sel_weather],
			"weather_blend": weather_blend, "laps": laps if mode != "trial" else 3,
			"opponents": opponents if mode != "trial" else 0}))
	_btn(col, "Back", func() -> void: show_cars())
	go.grab_focus.call_deferred()

func show_career() -> void:
	_push(show_career)
	var vb := _page("HORIZON WORLD TOUR", "FIVE REGIONAL CHAMPIONSHIPS")
	var col := _col(vb, 760)
	for i in DB.TRACKS.size():
		var t: Dictionary = DB.TRACKS[i]
		var c: Dictionary = Game.save["career"].get(t["id"], {})
		var unlocked := Game.career_unlocked(i)
		var status := "New"
		if c.has("best_pos"):
			status = "Best P%d · %d pts" % [int(c["best_pos"]), int(c.get("points", 0))]
		elif not unlocked:
			status = "Locked"
		var b := _btn(col, "%d. %s   —   %s" % [i + 1, t["name"], status], func() -> void:
			sel_track = i
			show_briefing(i), 24)
		b.disabled = not unlocked
	_btn(col, "Back", show_main)
	_focus_first(col)

func show_briefing(i: int) -> void:
	_push(show_briefing.bind(i))
	var t: Dictionary = DB.TRACKS[i]
	var fc: Array = FORECAST[t["id"]]
	var vb := _page("EVENT BRIEFING", String(t["name"]).to_upper())
	var col := _col(vb, 760)
	var wn: PackedStringArray = []
	for w: int in fc:
		wn.append(DB.weather_name(w, t["id"]))
	col.add_child(UI.label("Forecast:  " + "  →  ".join(wn), 24, "bold"))
	var rec: PackedStringArray = []
	for cid: String in t["cars"]:
		var n: String = DB.car(cid)["name"]
		if not rec.has(n):
			rec.append(n)
	var tip := UI.label("Featured cars: " + ", ".join(rec) + "\nSetup tip: " + _tip(fc), 22, "ui", UI.DIM)
	tip.autowrap_mode = TextServer.AUTOWRAP_WORD
	tip.custom_minimum_size = Vector2(700, 0)
	col.add_child(tip)
	_btn(col, "Choose car and start (3 laps, 7 rivals)", func() -> void:
		mode = "career"
		show_cars(func() -> void:
			Game.start_race({"mode": "career", "track": t["id"], "car": DB.CARS[sel_car]["id"],
				"weather": fc, "laps": 3, "opponents": 7})))
	_btn(col, "Back", show_career)
	_focus_first(col)

func _tip(fc: Array) -> String:
	if fc.has(3):
		return "the storm arrives on the last lap; the Wet Grip preset and an AWD or wet-tuned GT3 pay off."
	if fc.has(2):
		return "fog cuts visibility to 35%; brake earlier and learn the landmarks."
	return "dry and fast; Top Speed or Max Downforce presets suit the hypercars and formula cars."

func show_finale() -> void:
	_push(show_finale)
	var vb := _page("ZERO LIMIT ENDURANCE FINALE", "12 LAPS · ALL FOUR WEATHERS")
	var col := _col(vb, 720)
	if not Game.finale_unlocked():
		var l := UI.label("Finish all five championships to unlock the finale for real.", 24, "ui", UI.DIM)
		l.autowrap_mode = TextServer.AUTOWRAP_WORD
		l.custom_minimum_size = Vector2(680, 0)
		col.add_child(l)
		_btn(col, "Race it as practice (no reward)", func() -> void: _finale(true))
	else:
		_btn(col, "Start the finale", func() -> void: _finale(false))
	_btn(col, "Back", show_main)
	_focus_first(col)

func _finale(practice: bool) -> void:
	mode = "finale"
	show_cars(func() -> void: show_finale_track(practice))

func show_finale_track(practice: bool) -> void:
	_push(show_finale_track.bind(practice))
	var vb := _page("FINALE CIRCUIT", "CLEAR → SUNSET → FOG → NIGHT STORM, THREE LAPS EACH")
	var col := _col(vb, 600)
	for i in DB.TRACKS.size():
		var t: Dictionary = DB.TRACKS[i]
		_btn(col, t["name"], func() -> void:
			Game.start_race({"mode": "practice" if practice else "finale", "track": t["id"], "car": DB.CARS[sel_car]["id"],
				"weather": [0, 0, 0, 1, 1, 1, 2, 2, 2, 3, 3, 3], "laps": 12, "opponents": 7}))
	_btn(col, "Back", show_finale)
	_focus_first(col)

func show_gauntlet() -> void:
	_push(show_gauntlet)
	var g := Game.gauntlet_week()
	var t := DB.track(g["track"])
	var c := DB.car(g["car"])
	var vb := _page("DYNAMIC WEATHER GAUNTLET", "THIS WEEK")
	var col := _col(vb, 720)
	col.add_child(UI.label("%s  ·  %s" % [t["name"], c["name"]], 30, "display_m"))
	var d := UI.label("Time attack in a set car. The storm builds from clear skies to a night storm over three laps.", 22, "ui", UI.DIM)
	d.autowrap_mode = TextServer.AUTOWRAP_WORD
	d.custom_minimum_size = Vector2(680, 0)
	col.add_child(d)
	var best: float = Game.save["gauntlet"].get(g["week"], 0.0)
	col.add_child(UI.label("Your best this week: " + UI.fmt_time(best), 24, "bold", UI.ACCENT))
	_btn(col, "Start", func() -> void:
		for i in DB.CARS.size():
			if DB.CARS[i]["id"] == g["car"]:
				sel_car = i
		Game.start_race({"mode": "gauntlet", "week": g["week"], "track": g["track"], "car": g["car"],
			"weather": [0], "laps": 3, "opponents": 0, "seed": g["seed"]}))
	_btn(col, "Back", show_main)
	_focus_first(col)

func show_garage() -> void:
	_push(show_garage)
	var def: Dictionary = DB.CARS[sel_car]
	var vb := _page("GARAGE & MASTERY", String(def["name"]).to_upper())
	var col := _col(vb, 640)
	var xp := int(Game.save["mastery_car"].get(def["id"], 0))
	col.add_child(UI.label("Car mastery level %d  (%d XP)" % [Game.mastery_level(xp), xp], 24, "bold", UI.ACCENT))
	col.add_child(UI.label("Tuning preset", 22, "bold", UI.DIM))
	var ob := OptionButton.new()
	var presets := Game.tuning_presets(def["id"])
	var cur: String = Game.save["tuning"].get(def["id"], "Balanced")
	for i in presets.size():
		ob.add_item(presets[i])
		if presets[i] == cur:
			ob.selected = i
	ob.item_selected.connect(func(i: int) -> void:
		Game.save["tuning"][def["id"]] = presets[i]
		Game.save_game())
	col.add_child(ob)
	var info := UI.label("Presets unlock at car mastery levels 2 to 5. Track mastery level 3 unlocks the time-of-day weather slider.", 20, "ui", UI.DIM)
	info.autowrap_mode = TextServer.AUTOWRAP_WORD
	info.custom_minimum_size = Vector2(600, 0)
	col.add_child(info)
	for t: Dictionary in DB.TRACKS:
		var tx := int(Game.save["mastery_track"].get(t["id"], 0))
		var bl: float = Game.save["best_laps"].get(String(t["id"]) + "_" + String(def["id"]), 0.0)
		col.add_child(UI.label("%s: level %d · best lap %s" % [t["name"], Game.mastery_level(tx), UI.fmt_time(bl)], 20, "ui"))
	var hb := HBoxContainer.new()
	col.add_child(hb)
	_btn(hb, "◀", func() -> void:
		_cycle_car(-1)
		screen_stack.pop_back()
		show_garage())
	_btn(hb, "▶", func() -> void:
		_cycle_car(1)
		screen_stack.pop_back()
		show_garage())
	_btn(col, "Back", show_main)
	_focus_first(col)

func show_settings() -> void:
	_push(show_settings)
	var vb := _page("SETTINGS")
	var sc := ScrollContainer.new()
	sc.size_flags_vertical = Control.SIZE_EXPAND_FILL
	sc.custom_minimum_size = Vector2(720, 0)
	sc.size_flags_horizontal = Control.SIZE_SHRINK_BEGIN
	vb.add_child(sc)
	var col := VBoxContainer.new()
	col.add_theme_constant_override("separation", 8)
	sc.add_child(col)
	var S := Game.settings
	_opt(col, "Graphics quality", ["Low", "Medium", "High", "Ultra"], int(S["quality"]), func(i: int) -> void:
		S["quality"] = i
		Game.apply_video())
	_slide(col, "Render scale", 0.5, 1.0, float(S["render_scale"]), func(v: float) -> void:
		S["render_scale"] = v
		Game.apply_video())
	_opt(col, "Default camera", CamRig.NAMES.slice(0, 5), int(S["camera"]), func(i: int) -> void: S["camera"] = i)
	_check(col, "ABS", "abs")
	_check(col, "Traction control", "tc")
	_check(col, "Stability control", "esc")
	_check(col, "Steering assist", "steer_assist")
	_check(col, "Automatic gears", "auto_gears")
	_check(col, "Bring me back to the track", "track_return")
	_check(col, "Speed in km/h", "units_kmh")
	_opt(col, "Touch steering", ["Buttons", "Tilt"], 1 if S["touch_steer"] == "tilt" else 0, func(i: int) -> void:
		S["touch_steer"] = "tilt" if i == 1 else "buttons")
	_slide(col, "Rival skill", 0.82, 1.0, float(S.get("ai_skill", 0.93)), func(v: float) -> void: S["ai_skill"] = v)
	_slide(col, "Master volume", 0, 1, float(S["master_vol"]), func(v: float) -> void:
		S["master_vol"] = v
		Game.apply_audio())
	_slide(col, "Engine volume", 0, 1, float(S["engine_vol"]), func(v: float) -> void:
		S["engine_vol"] = v
		Game.apply_audio())
	_slide(col, "Effects volume", 0, 1, float(S["fx_vol"]), func(v: float) -> void:
		S["fx_vol"] = v
		Game.apply_audio())
	col.add_child(UI.label("Driver name", 22, "bold", UI.DIM))
	var le := LineEdit.new()
	le.text = S["player_name"]
	le.max_length = 20
	le.text_changed.connect(func(t: String) -> void: S["player_name"] = t)
	col.add_child(le)
	_btn(col, "Save and back", func() -> void:
		Game.save_game()
		show_main())
	_focus_first(col)

func _opt(p: Control, label: String, items: Array, cur: int, cb: Callable) -> void:
	p.add_child(UI.label(label, 22, "bold", UI.DIM))
	var ob := OptionButton.new()
	for it in items:
		ob.add_item(str(it))
	ob.selected = cur
	ob.item_selected.connect(cb)
	p.add_child(ob)

func _slide(p: Control, label: String, a: float, b: float, v: float, cb: Callable) -> void:
	p.add_child(UI.label(label, 22, "bold", UI.DIM))
	var s := HSlider.new()
	s.min_value = a
	s.max_value = b
	s.step = (b - a) / 100.0
	s.value = v
	s.custom_minimum_size = Vector2(600, 30)
	s.value_changed.connect(cb)
	p.add_child(s)

func _check(p: Control, label: String, key: String) -> void:
	var c := CheckButton.new()
	c.text = label
	c.button_pressed = bool(Game.settings[key])
	c.toggled.connect(func(on: bool) -> void: Game.settings[key] = on)
	p.add_child(c)

# ---------------------------------------------------------------- LAN
func show_lan() -> void:
	_push(show_lan)
	var vb := _page("LAN MULTIPLAYER", "UP TO 16 PLAYERS ON THE SAME NETWORK")
	var col := _col(vb, 720)
	col.add_child(UI.label("Your name", 22, "bold", UI.DIM))
	name_edit = LineEdit.new()
	name_edit.text = Game.settings["player_name"]
	col.add_child(name_edit)
	_btn(col, "Host a race", func() -> void:
		Game.settings["player_name"] = name_edit.text
		if Net.host(name_edit.text, DB.CARS[sel_car]["id"]) == OK:
			show_lobby()
		else:
			col.add_child(UI.label("Could not open port %d." % Net.PORT, 22, "bold", UI.ACCENT2)))
	col.add_child(UI.label("Games on your network", 22, "bold", UI.DIM))
	hosts_box = VBoxContainer.new()
	col.add_child(hosts_box)
	Net.start_discovery()
	if not Net.hosts_changed.is_connected(_refresh_hosts):
		Net.hosts_changed.connect(_refresh_hosts)
	_refresh_hosts()
	col.add_child(UI.label("Or join by address", 22, "bold", UI.DIM))
	ip_edit = LineEdit.new()
	ip_edit.placeholder_text = "192.168.1.20"
	col.add_child(ip_edit)
	_btn(col, "Join", func() -> void: _join(ip_edit.text))
	_btn(col, "Back", func() -> void:
		Net.stop_discovery()
		show_main())
	_focus_first(col)

func _refresh_hosts() -> void:
	if hosts_box == null or not is_instance_valid(hosts_box):
		return
	for c in hosts_box.get_children():
		c.queue_free()
	if Net.hosts.is_empty():
		hosts_box.add_child(UI.label("Searching…", 20, "ui", UI.DIM))
	for ip: String in Net.hosts:
		var h: Dictionary = Net.hosts[ip]
		_btn(hosts_box, "%s  (%d players)  %s" % [h["name"], int(h["count"]), ip], func() -> void: _join(ip), 22)

func _join(ip: String) -> void:
	Game.settings["player_name"] = name_edit.text
	Net.stop_discovery()
	if Net.join(ip.strip_edges(), name_edit.text, DB.CARS[sel_car]["id"]) == OK:
		show_lobby()

func show_lobby() -> void:
	_push(show_lobby)
	var vb := _page("LOBBY", "HOST" if Net.is_host() else "CONNECTED")
	var col := _col(vb, 760)
	lobby_box = VBoxContainer.new()
	col.add_child(lobby_box)
	if not Net.lobby_changed.is_connected(_refresh_lobby):
		Net.lobby_changed.connect(_refresh_lobby)
	_refresh_lobby()
	_btn(col, "Change my car", func() -> void:
		show_cars(func() -> void:
			Net.set_car(DB.CARS[sel_car]["id"])
			show_lobby()))
	if Net.is_host():
		var tnames: Array = []
		for t: Dictionary in DB.TRACKS:
			tnames.append(t["name"])
		_opt(col, "Circuit", tnames, sel_track, func(i: int) -> void: sel_track = i)
		var wn: Array = []
		for i in 4:
			wn.append(DB.weather_name(i, DB.TRACKS[sel_track]["id"]))
		_opt(col, "Weather", wn, sel_weather, func(i: int) -> void: sel_weather = i)
		var lap_opts := [1, 2, 3, 5, 8, 12]
		_opt(col, "Laps", lap_opts, 2, func(i: int) -> void: laps = lap_opts[i])
		_btn(col, "Start race", func() -> void:
			Net.start({"mode": "lan", "track": DB.TRACKS[sel_track]["id"], "weather": [sel_weather], "laps": laps, "opponents": 0}))
	else:
		col.add_child(UI.label("Waiting for the host to start…", 22, "ui", UI.DIM))
	_btn(col, "Leave", func() -> void:
		Net.leave()
		show_lan())
	_focus_first(col)

func _refresh_lobby() -> void:
	if lobby_box == null or not is_instance_valid(lobby_box):
		return
	for c in lobby_box.get_children():
		c.queue_free()
	if not Net.active:
		lobby_box.add_child(UI.label("Not connected.", 22, "ui", UI.ACCENT2))
		return
	for id: int in Net.players:
		var p: Dictionary = Net.players[id]
		lobby_box.add_child(UI.label("%s   ·   %s%s" % [p["name"], DB.car(p["car"])["name"], "   (host)" if id == 1 else ""], 24))
