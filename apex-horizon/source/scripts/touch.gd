extends Control
## On-screen touch controls for phones and tablets: steer (buttons or tilt), throttle, brake, handbrake, camera, pause.

var buttons: Array = []
var tilt := false

func _ready() -> void:
	set_anchors_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_IGNORE
	tilt = str(Game.settings.get("touch_steer", "buttons")) == "tilt"
	if not tilt:
		_add("steer_left", "◀", Vector2(0.08, 0.80), 110)
		_add("steer_right", "▶", Vector2(0.22, 0.80), 110)
	_add("brake", "BRAKE", Vector2(0.76, 0.82), 105)
	_add("accelerate", "GAS", Vector2(0.91, 0.74), 125)
	_add("handbrake", "HB", Vector2(0.76, 0.62), 70)
	_add("camera_next", "CAM", Vector2(0.95, 0.40), 58)
	_add("pause", "II", Vector2(0.5, 0.06), 52)
	get_viewport().size_changed.connect(_layout)
	_layout()

func _circle(r: int, label: String) -> Texture2D:
	var img := Image.create(r * 2, r * 2, false, Image.FORMAT_RGBA8)
	for y in r * 2:
		for x in r * 2:
			var d := Vector2(x - r + 0.5, y - r + 0.5).length()
			var a := clampf(r - d, 0.0, 1.0)
			var ring := clampf(1.0 - absf(d - (r - 3.0)) / 2.0, 0.0, 1.0)
			img.set_pixel(x, y, Color(1, 1, 1, a * 0.16 + ring * 0.55))
	return ImageTexture.create_from_image(img)

func _add(action: String, label: String, anchor: Vector2, r: int) -> void:
	var b := TouchScreenButton.new()
	b.texture_normal = _circle(r, label)
	b.action = action
	b.passby_press = true
	var sh := CircleShape2D.new(); sh.radius = r * 1.05
	b.shape = sh
	b.shape_centered = true
	add_child(b)
	var l := UI.label(label, int(r * 0.42), "bold", Color(1, 1, 1, 0.85))
	l.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	l.vertical_alignment = VERTICAL_ALIGNMENT_CENTER
	l.size = Vector2(r * 2, r * 2)
	l.mouse_filter = Control.MOUSE_FILTER_IGNORE
	b.add_child(l)
	b.set_meta("anchor", anchor)
	b.set_meta("r", r)
	buttons.append(b)

func _layout() -> void:
	var sz := get_viewport().get_visible_rect().size
	var s := sz.y / 1080.0
	for b in buttons:
		var a: Vector2 = b.get_meta("anchor")
		var r: float = b.get_meta("r")
		b.scale = Vector2(s, s)
		b.position = Vector2(a.x * sz.x, a.y * sz.y) - Vector2(r, r) * s

## Called by the race each physics tick: returns the steering value.
func steer(current: float) -> float:
	if not tilt:
		return current
	if Game.web:
		return clampf(WebHost.tilt() / 5.5, -1.0, 1.0)
	var acc := Input.get_accelerometer()
	var landscape := absf(acc.x) > absf(acc.y)
	var v := (acc.y if landscape else acc.x) / 5.5
	return clampf(v, -1.0, 1.0)
