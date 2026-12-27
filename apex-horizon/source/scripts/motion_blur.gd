class_name MotionBlur
extends MeshInstance3D
## Full-screen camera motion blur (desktop, quality 2+). Lives under the camera; feeds last frame's view to the shader.

var cam: Camera3D
var _prev := Transform3D.IDENTITY
var _have := false
## For still screenshots: pretend the camera was this far behind along its view last frame, so speed reads as blur.
var fake_motion := Vector3.ZERO
var mat: ShaderMaterial

func setup(c: Camera3D) -> void:
	cam = c
	var q := QuadMesh.new()
	q.size = Vector2(2, 2)
	mesh = q
	mat = ShaderMaterial.new()
	mat.shader = load("res://shaders/motion_blur.gdshader")
	mat.render_priority = 100
	material_override = mat
	extra_cull_margin = 16384.0
	cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	position = Vector3(0, 0, -0.5)

func _process(dt: float) -> void:
	if cam == null:
		return
	var cur := cam.global_transform
	var prev: Transform3D = _prev if _have else cur
	# a fixed 1/60 s shutter: at a lower frame rate the camera moves further each frame, so only take
	# the last 1/60 s of that move, or the whole screen smears on slower PCs
	if dt > 1.0 / 60.0:
		prev = cur.interpolate_with(prev, (1.0 / 60.0) / dt)
	if fake_motion != Vector3.ZERO:
		prev = Transform3D(cur.basis, cur.origin - fake_motion)
	mat.set_shader_parameter("prev_view", Projection(prev.affine_inverse()))
	_prev = cur
	_have = true
