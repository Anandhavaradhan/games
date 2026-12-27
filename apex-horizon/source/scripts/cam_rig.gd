class_name CamRig
extends Camera3D
## The five camera rigs from the design: 0 low front 3/4, 1 rear chase, 2 cockpit/hood, 3 side pan, 4 overhead drone. 5 = free cam.

const NAMES := ["Low Front 3/4", "Rear Chase", "Cockpit / Hood", "Side Pan", "Overhead Drone", "Free Cam"]
var target: Vehicle
var mode := 1
var look_back := false
var shake := 0.0
var _pos := Vector3.ZERO
var _vel_dir := Vector3.FORWARD
var _primed := false
var _pan_anchor := Vector3.ZERO
var _pan_t := 0.0
var free_yaw := 0.0
var free_pitch := -0.2

var blur: MotionBlur

func _ready() -> void:
	near = 0.06
	far = 20000.0
	fov = 66.0

## Desktop camera motion blur (off on the Mobile renderer).
func enable_blur(on: bool) -> void:
	if on and blur == null:
		blur = MotionBlur.new()
		blur.name = "MotionBlur"
		add_child(blur)
		blur.setup(self)
	elif not on and blur:
		blur.queue_free()
		blur = null

func cut() -> void:
	_primed = false

func set_mode(m: int) -> void:
	mode = m
	_primed = false

func _process(dt: float) -> void:
	if target == null or not is_instance_valid(target):
		return
	var xf := target.global_transform
	var f := -xf.basis.z
	var r := xf.basis.x
	var up := Vector3.UP
	var v := target.linear_velocity
	var spd := v.length()
	if spd > 3.0:
		# Stay close behind the car: a view that trails the turn shows the car sideways and looks like sliding.
		# In a real slide it sits between the nose and the way the car travels, so the angle still shows.
		var way := (v.normalized() * 0.6 + f * 0.4 * (1.0 if v.dot(f) > 0.0 else 0.0)).normalized()
		_vel_dir = _vel_dir.slerp(way, 1.0 - exp(-dt * 7.0)) if _primed else way
	else:
		_vel_dir = _vel_dir.slerp(f, clampf(dt * 2.0, 0.0, 1.0))
	var hf := Vector3(_vel_dir.x, 0.0, _vel_dir.z).normalized() if Vector2(_vel_dir.x, _vel_dir.z).length() > 0.1 else f
	var L: float = target.car["len"]
	var H: float = target.car["hgt"]
	var want := _pos
	var look := xf.origin + up * 0.7
	var want_fov := 66.0
	match mode:
		0:
			want = xf.origin + f * (L * 1.15) + r * (L * 0.55) + up * 0.55
			look = xf.origin + up * 0.5 - f * 0.4
			want_fov = 48.0
		1:
			# close chase as in the rear-chase concepts: wing and tail fill the lower middle, road ahead above it
			var back := 3.7 + L * 0.27
			if look_back:
				hf = -hf
			want = xf.origin - hf * back + up * (1.45 + H * 0.5)
			look = xf.origin + hf * 9.0 - up * 0.1
			want_fov = 58.0 + clampf(spd * 0.2, 0.0, 20.0)
		2:
			var hood := 0.25 if target.car["cls"] == "formula" else 0.0
			want = xf * Vector3(0, H * 0.9 + 0.05 + hood, -L * 0.08)
			look = want + f * 20.0 + xf.basis.y * -0.6
			want_fov = 72.0 + clampf(spd * 0.15, 0.0, 14.0)
		3:
			_pan_t -= dt
			if _pan_t <= 0.0 or (_pan_anchor - xf.origin).length() > 90.0 or not _primed:
				_pan_anchor = xf.origin + f * 40.0 + r * 11.0 + up * 1.4
				_pan_t = 3.5
			want = _pan_anchor
			look = xf.origin + up * 0.5
			want_fov = clampf(1800.0 / maxf((want - xf.origin).length(), 1.0), 9.0, 55.0)
		4:
			want = xf.origin - hf * 26.0 + up * 42.0
			look = xf.origin + hf * 18.0
			want_fov = 55.0
		5:
			want = _pos
			look = _pos + Basis(Vector3.UP, free_yaw) * Basis(Vector3.RIGHT, free_pitch) * Vector3.FORWARD
	if not _primed or mode == 2 or mode == 3 or mode == 5:
		_pos = want
		_primed = true
	else:
		var k := 1.0 - exp(-dt * (9.0 if mode == 1 else 5.0))
		_pos = _pos.lerp(want, k)
		if mode == 1:
			# never fall below the car roof line or into the ground
			_pos.y = maxf(_pos.y, xf.origin.y + 0.85)
	global_position = _pos
	if shake > 0.0:
		global_position += Vector3(randf() - 0.5, randf() - 0.5, randf() - 0.5) * shake * 0.08
		shake = maxf(0.0, shake - dt * 2.0)
	if (look - _pos).length() > 0.01:
		look_at(look, Vector3.UP)
	fov = lerpf(fov, want_fov, clampf(dt * 4.0, 0.0, 1.0)) if mode != 3 else want_fov
