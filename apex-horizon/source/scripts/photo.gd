extends CanvasLayer
## Photo mode: freezes the race, free camera, FOV / exposure / roll / time-of-day controls, save PNG.

var race: Node
var cam: CamRig
var prev_mode := 1
var panel: PanelContainer
var yaw := 0.0
var pitch := -0.15
var roll := 0.0
var pos := Vector3.ZERO
var info_l: Label

func open(r: Node) -> void:
	race = r
	cam = r.cam
	layer = 30
	process_mode = Node.PROCESS_MODE_ALWAYS
	get_tree().paused = true
	prev_mode = cam.mode
	cam.process_mode = Node.PROCESS_MODE_ALWAYS
	cam.set_process(false)
	pos = cam.global_position
	var e := cam.global_transform.basis.get_euler()
	yaw = e.y; pitch = e.x
	if r.hud:
		r.hud.visible = false
	panel = PanelContainer.new()
	panel.theme = UI.theme()
	panel.position = Vector2(30, 30)
	add_child(panel)
	var vb := VBoxContainer.new()
	panel.add_child(vb)
	vb.add_child(UI.label("PHOTO MODE", 34, "display"))
	info_l = UI.label("WASD / left stick: move   Mouse drag / right stick: look\nQ/E: down/up   H: hide panel", 18, "ui", UI.DIM)
	vb.add_child(info_l)
	_slider(vb, "Field of view", 10, 100, cam.fov, func(v): cam.fov = v)
	_slider(vb, "Roll", -30, 30, 0, func(v): roll = deg_to_rad(v))
	_slider(vb, "Exposure", 0.4, 2.5, r.weather.env.tonemap_exposure, func(v): r.weather.env.tonemap_exposure = v)
	_slider(vb, "Weather / time of day", 0, 3, r.w_now, func(v): r.w_now = v; r.w_target = v; r._apply_weather())
	_slider(vb, "Depth of field", 0, 1, 0, func(v): _dof(v))
	vb.add_child(UI.button("Save photo", _save))
	vb.add_child(UI.button("Close", close))

func _slider(vb: VBoxContainer, label: String, a: float, b: float, v: float, cb: Callable) -> void:
	vb.add_child(UI.label(label, 20, "bold", UI.DIM))
	var s := HSlider.new()
	s.min_value = a; s.max_value = b; s.step = (b - a) / 200.0; s.value = v
	s.custom_minimum_size = Vector2(380, 28)
	s.value_changed.connect(cb)
	vb.add_child(s)

func _dof(v: float) -> void:
	var ca := cam.attributes if cam.attributes else CameraAttributesPractical.new()
	ca.dof_blur_far_enabled = v > 0.01
	ca.dof_blur_far_distance = lerpf(200.0, 12.0, v)
	ca.dof_blur_near_enabled = v > 0.01
	ca.dof_blur_near_distance = lerpf(0.5, 3.0, v)
	ca.dof_blur_amount = 0.1 * v
	cam.attributes = ca

func _process(dt: float) -> void:
	if Input.is_key_pressed(KEY_H) and Input.is_action_just_pressed("toggle_hud"):
		panel.visible = not panel.visible
	var mv := Vector3(Input.get_axis("steer_left", "steer_right"), 0, -Input.get_axis("brake", "accelerate"))
	var mvj := Vector2(Input.get_joy_axis(0, JOY_AXIS_LEFT_X), Input.get_joy_axis(0, JOY_AXIS_LEFT_Y))
	if mvj.length() > 0.2:
		mv.x = mvj.x; mv.z = mvj.y
	var up := (1.0 if Input.is_key_pressed(KEY_E) else 0.0) - (1.0 if Input.is_key_pressed(KEY_Q) else 0.0)
	var lj := Vector2(Input.get_joy_axis(0, JOY_AXIS_RIGHT_X), Input.get_joy_axis(0, JOY_AXIS_RIGHT_Y))
	if lj.length() > 0.2:
		yaw -= lj.x * dt * 1.8
		pitch = clampf(pitch - lj.y * dt * 1.4, -1.5, 1.5)
	var b := Basis(Vector3.UP, yaw) * Basis(Vector3.RIGHT, pitch)
	pos += (b * mv + Vector3.UP * up) * dt * 12.0
	# keep the camera within 60 m of the car
	var c: Vector3 = race.player.global_position
	if pos.distance_to(c) > 60.0:
		pos = c + (pos - c).normalized() * 60.0
	cam.global_transform = Transform3D(b * Basis(Vector3.FORWARD, roll), pos)

func _unhandled_input(e: InputEvent) -> void:
	if e is InputEventMouseMotion and (e.button_mask & MOUSE_BUTTON_MASK_LEFT or e.button_mask & MOUSE_BUTTON_MASK_RIGHT):
		yaw -= e.relative.x * 0.004
		pitch = clampf(pitch - e.relative.y * 0.004, -1.5, 1.5)
	if e is InputEventScreenDrag:
		yaw -= e.relative.x * 0.004
		pitch = clampf(pitch - e.relative.y * 0.004, -1.5, 1.5)
	if e.is_action_pressed("pause"):
		close()

func _save() -> void:
	panel.visible = false
	await RenderingServer.frame_post_draw
	await RenderingServer.frame_post_draw
	var img := get_viewport().get_texture().get_image()
	var dir := OS.get_system_dir(OS.SYSTEM_DIR_PICTURES)
	if dir == "" or Game.is_mobile:
		dir = OS.get_user_data_dir()
	var path := dir.path_join("ApexHorizon_%s.png" % Time.get_datetime_string_from_system().replace(":", "-"))
	img.save_png(path)
	panel.visible = true
	info_l.text = "Saved: " + path

func close() -> void:
	cam.set_process(true)
	cam.set_mode(prev_mode)
	if race.hud:
		race.hud.visible = true
	get_tree().paused = false
	queue_free()
