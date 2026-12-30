class_name CarDamage
extends Node
## Visible body damage: hard knocks against walls, barriers or other cars leave scrapes and dents (projected decals)
## where the car was hit, and heavy damage costs a little top speed. Respawning to the track does not repair it.

const MAX_MARKS := 10
static var _tex_scuff: ImageTexture
static var _tex_norm: ImageTexture

var car: RigidBody3D
var amount := 0.0          # 0 = clean, 1 = wrecked
var _prev_v := Vector3.ZERO
var _marks: Array = []
var _cool := 0.0
var _base_top := -1.0
var _snd: AudioStreamPlayer3D
const HIT_SOUNDS := ["impactMetal_heavy_000", "impactMetal_heavy_001", "impactPlate_heavy_000", "impactPlate_heavy_002"]
const KNOCK_SOUNDS := ["impactMetal_medium_000", "impactMetal_medium_001"]
const SCRAPE_SOUNDS := ["scratch_001", "scratch_002"]

func _ready() -> void:
	car = get_parent() as RigidBody3D
	if _tex_scuff == null:
		_make_textures()
	# collision sounds (Kenney Impact Sounds, CC0)
	_snd = AudioStreamPlayer3D.new()
	_snd.bus = "SFX"
	_snd.unit_size = 8.0
	_snd.max_polyphony = 3
	car.add_child.call_deferred(_snd)

func _sound(names: Array, db: float) -> void:
	if _snd == null or not _snd.is_inside_tree() or Game.shot_args.has("shot"):
		return
	_snd.stream = load("res://assets/audio/k/%s.ogg" % names[randi() % names.size()])
	_snd.volume_db = db
	_snd.pitch_scale = randf_range(0.85, 1.1)
	_snd.play()

func _physics_process(dt: float) -> void:
	if car == null:
		return
	_cool = maxf(0.0, _cool - dt)
	var v := car.linear_velocity
	var dv := (v - _prev_v).length()
	_prev_v = v
	if _cool > 0.0 or dv < 2.0:
		return
	var st := PhysicsServer3D.body_get_direct_state(car.get_rid())
	var rail: bool = car.get("rail_hit") == true
	if st == null or (st.get_contact_count() == 0 and not rail):
		return
	if dv < 5.5:
		# a glancing touch: a scrape or a light knock, no marks
		_sound(SCRAPE_SOUNDS if dv < 3.5 else KNOCK_SOUNDS, -10.0 + dv * 1.5)
		_cool = 0.3
		return
	_sound(HIT_SOUNDS, clampf(-6.0 + dv * 0.6, -6.0, 4.0))
	if rail:
		hit(car.to_local(car.rail_p), car.global_transform.basis.inverse() * car.rail_n, dv)
		_cool = 0.25
		return
	# strongest contact this step
	var best := -1
	var bi := 0.0
	for i in st.get_contact_count():
		var imp := st.get_contact_impulse(i).length()
		if imp >= bi:
			bi = imp
			best = i
	if best < 0:
		return
	var p_world := st.get_contact_local_position(best)
	var n_world := st.get_contact_local_normal(best)
	hit(car.to_local(p_world), car.global_transform.basis.inverse() * n_world, dv)
	_cool = 0.25

## Record a knock at a point in the car's own space; strength is the speed change in m/s.
func hit(p_local: Vector3, n_local: Vector3, strength: float) -> void:
	amount = clampf(amount + strength / 90.0, 0.0, 1.0)
	if OS.is_debug_build() and Game.shot_args.has("live"):
		print("DAMAGE %s hit %.1f m/s at %s, total %.2f" % [car.get("car")["id"], strength, p_local, amount])
	if "top_scale" in car:
		if _base_top < 0.0:
			_base_top = car.top_scale
		car.top_scale = _base_top * (1.0 - 0.08 * amount)
	var model: Node3D = car.get("model")
	if model == null or p_local.length() > 3.2:
		return
	var d := Decal.new()
	d.texture_albedo = _tex_scuff
	d.texture_normal = _tex_norm
	d.albedo_mix = 1.0
	d.normal_fade = 0.35
	d.upper_fade = 0.05
	d.lower_fade = 0.05
	var sz := clampf(0.45 + strength * 0.05, 0.5, 1.6)
	d.size = Vector3(sz, 0.9, sz * 0.7)
	d.cull_mask = 2
	model.add_child(d)
	# the decal projects along its own -Y, so point -Y into the body
	var n := n_local.normalized()
	if n.length() < 0.5:
		n = Vector3.UP
	var into := -n
	var up := -into
	var side := up.cross(Vector3.FORWARD if absf(up.dot(Vector3.FORWARD)) < 0.9 else Vector3.RIGHT).normalized()
	var fwd := side.cross(up).normalized()
	d.transform = Transform3D(Basis(side, up, fwd).rotated(up, randf() * TAU), model.to_local(car.to_global(p_local)) + up * 0.1)
	_marks.append(d)
	if _marks.size() > MAX_MARKS:
		(_marks.pop_front() as Node).queue_free()

static func _make_textures() -> void:
	var S := 256
	var img := Image.create(S, S, false, Image.FORMAT_RGBA8)
	var nrm := Image.create(S, S, false, Image.FORMAT_RGBA8)
	img.fill(Color(0, 0, 0, 0))
	nrm.fill(Color(0.5, 0.5, 1.0, 1.0))
	var rng := RandomNumberGenerator.new()
	rng.seed = 1700
	var c := Vector2(S, S) * 0.5
	# dented core: dull primer grey with dark creases, fading out to the edge
	for y in S:
		for x in S:
			var q := (Vector2(x, y) - c) / (S * 0.5)
			var r := q.length()
			if r < 1.0:
				var a := pow(1.0 - r, 1.6) * 0.55
				var g := 0.32 + 0.1 * sin(q.x * 9.0 + q.y * 5.0)
				img.set_pixel(x, y, Color(g, g, g * 1.02, a))
				var dn := q * (1.0 - r) * 0.9
				nrm.set_pixel(x, y, Color(0.5 + dn.x * 0.5, 0.5 + dn.y * 0.5, 1.0, 1.0))
	# scratches: bright bare-metal lines running mostly one way
	for k in 70:
		var p := c + Vector2(rng.randf_range(-90, 90), rng.randf_range(-70, 70))
		var dir := Vector2.RIGHT.rotated(rng.randf_range(-0.35, 0.35))
		var ln := rng.randf_range(20, 110)
		var br := rng.randf_range(0.55, 0.95)
		for t in int(ln):
			var pp := p + dir * (t - ln * 0.5)
			var xi := int(pp.x); var yi := int(pp.y)
			if xi < 1 or yi < 1 or xi >= S - 1 or yi >= S - 1:
				continue
			var fade := 1.0 - (pp - c).length() / (S * 0.5)
			if fade <= 0.0:
				continue
			var a2 := clampf(fade * 1.4, 0.0, 0.95)
			img.set_pixel(xi, yi, Color(br, br, br, a2))
			nrm.set_pixel(xi, yi + 1, Color(0.5, 0.25, 1.0, 1.0))
	img.generate_mipmaps()
	nrm.generate_mipmaps()
	_tex_scuff = ImageTexture.create_from_image(img)
	_tex_norm = ImageTexture.create_from_image(nrm)
