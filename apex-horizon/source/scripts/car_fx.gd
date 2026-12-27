class_name CarFx
extends Node3D
## What the wheels throw up: canyon dust, tyre smoke, spray on a wet road, powder snow; and the rubber a sliding tyre leaves behind.
## One per car. Rivals far from the camera switch theirs off.

const GROUND := {"canyon": Color(0.82, 0.68, 0.555), "coast": Color(0.72, 0.64, 0.51), "forest": Color(0.42, 0.34, 0.25), "alpine": Color(0.93, 0.95, 0.98), "city": Color(0.56, 0.54, 0.51)}
const LOOSE := ["grass", "gravel", "snow", "dirt", "sand"]
const MARKS := 420

static var _tex: Texture2D
var car: Vehicle
var biome := "coast"
var quality := 2
var wet := 0.0
var snow := 0.0
var ground: GPUParticles3D
var smoke: GPUParticles3D
var marks: MultiMesh
var _mark_i := 0
var _last: Array = [Vector3.INF, Vector3.INF, Vector3.INF, Vector3.INF]
var _g := 0.0
var _s := 0.0
var _was := Vector3.INF

var s_long := 0.1; var s_lat := 0.13 # the slip at which this car's tyres grip best: smoke and marks start past it

func setup(v: Vehicle, biome_: String, q: int) -> void:
	s_long = float(v.spec["ks"]); s_lat = float(v.spec["as"])
	car = v; biome = biome_; quality = q; top_level = true
	var me := v.is_player; var n := (210 if me else 72) if q >= 2 else (90 if me else 30)
	if Game.is_mobile:
		n = 48 if me else 16
	ground = _emitter(n, 2.2, {"size0": 0.85, "size1": 5.2, "soft": 0.8, "fade_pow": 1.75, "grow": 0.5})
	smoke = _emitter(n * 2 / 3, 1.9, {"size0": 0.5, "size1": 3.6, "soft": 0.5, "fade_pow": 1.5, "through": 0.6, "grow": 0.5})
	var sm := smoke.process_material as ShaderMaterial
	sm.set_shader_parameter("tint", Color(0.86, 0.87, 0.88, 0.5)); sm.set_shader_parameter("up_v", 0.7); sm.set_shader_parameter("inherit", 0.10); sm.set_shader_parameter("spread_v", 0.7); sm.set_shader_parameter("rise", 0.5)
	marks = MultiMesh.new(); marks.transform_format = MultiMesh.TRANSFORM_3D; marks.use_custom_data = true
	var pm := PlaneMesh.new(); pm.size = Vector2.ONE; marks.mesh = pm; marks.instance_count = MARKS if me else MARKS / 3
	for i in marks.instance_count: marks.set_instance_transform(i, Transform3D(Basis.from_scale(Vector3.ZERO), Vector3.ZERO))
	var mi := MultiMeshInstance3D.new(); mi.multimesh = marks; mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; mi.custom_aabb = AABB(Vector3(-4000, -1000, -4000), Vector3(8000, 3000, 8000))
	var mm := ShaderMaterial.new(); mm.shader = load("res://shaders/skid.gdshader"); mm.render_priority = 104; mi.material_override = mm; add_child(mi)
	set_ground(0.0, 0.0)

func _emitter(n: int, life: float, look: Dictionary) -> GPUParticles3D:
	if _tex == null:
		_tex = load("res://assets/fx/puff.png")
	var p := GPUParticles3D.new(); p.amount = maxi(n, 4); p.lifetime = life; p.local_coords = false; p.emitting = false; p.randomness = 0.3; p.fixed_fps = 30; p.interpolate = true
	p.visibility_aabb = AABB(Vector3(-90, -20, -90), Vector3(180, 50, 180)); p.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; p.draw_order = GPUParticles3D.DRAW_ORDER_VIEW_DEPTH
	var pm := ShaderMaterial.new(); pm.shader = load("res://shaders/puff_move.gdshader"); p.process_material = pm
	var q := QuadMesh.new(); q.size = Vector2.ONE; var m := ShaderMaterial.new(); m.shader = load("res://shaders/puff.gdshader"); m.set_shader_parameter("puff", _tex); m.render_priority = 111 # after motion blur, which would erase it
	for k: String in look: m.set_shader_parameter(k, look[k])
	q.material = m; p.draw_pass_1 = q; add_child(p)
	pm.set_shader_parameter("half_track", float(car.spec["tr"]) * 0.5); return p

## the weather decides what lies on the road: water, snow or dust
func set_ground(wet_: float, snow_: float) -> void:
	wet = wet_; snow = snow_
	var pm := ground.process_material as ShaderMaterial; var m := (ground.draw_pass_1 as QuadMesh).material as ShaderMaterial; var spray := wet > 0.3 and snow < 0.3
	var c: Color = Color(0.78, 0.82, 0.86) if spray else (Color(0.93, 0.95, 0.98) if snow >= 0.3 else GROUND.get(biome, GROUND["coast"]))
	c.a = 0.15 if spray else 0.54
	pm.set_shader_parameter("tint", c); pm.set_shader_parameter("up_v", 1.05 if spray else 1.3); pm.set_shader_parameter("inherit", 0.34 if spray else 0.15); pm.set_shader_parameter("spread_v", 1.7 if spray else 0.9); pm.set_shader_parameter("rise", -0.9 if spray else 0.1); pm.set_shader_parameter("drag", 1.9 if spray else 1.5)
	m.set_shader_parameter("size1", 3.3 if spray else 5.2); m.set_shader_parameter("through", 0.7 if spray else 0.35); ground.lifetime = 1.05 if spray else 2.4

## how much dust and smoke right now (0 to 1 each)
func _want(v: float) -> Vector2:
	var loose := 0.0; var slip := 0.0; var touch := 1.0 if car.freeze else 0.0
	for w: Dictionary in ([] if car.freeze else car.wheels):
		if not w["contact"]: continue
		touch += 0.25; var off: bool = str(w["surface"]) in LOOSE
		if off: loose += 0.25
		else: slip = maxf(slip, clampf((absf(float(w["long_slip"])) - s_long * 1.25) * 3.0, 0.0, 1.0) + clampf((absf(float(w["lat_slip"])) - s_lat * 1.12) * 4.5, 0.0, 1.0))
	if touch <= 0.0: return Vector2.ZERO
	var covered: bool = car.track != null and car.track.covered[car.track_index] == 1; var run := smoothstep(8.0, 45.0, v)
	var base := 0.0
	if not covered:
		if wet > 0.3 and snow < 0.3: base = run * clampf(wet, 0.0, 1.0)
		elif snow >= 0.3: base = run * (0.16 + 0.5 * smoothstep(0.5, 0.95, snow))
		elif biome == "canyon": base = run * 0.28
		elif biome == "alpine": base = run * 0.10
	var g := maxf(base, loose * smoothstep(2.0, 16.0, v)) + (minf(slip, 1.0) * 0.5 if biome == "canyon" and wet < 0.3 else 0.0)
	var s := minf(slip, 1.0) * smoothstep(3.0, 12.0, v + absf(float(car.wheels[2]["omega"])) * 0.2) * (1.0 - clampf(wet * 1.4, 0.0, 1.0)) * (0.0 if loose > 0.5 else 1.0)
	return Vector2(clampf(g, 0.0, 1.0), clampf(s, 0.0, 1.0))

## what the car would throw up here at this speed on a clean run
func usual(speed: float) -> float:
	var f := car.freeze; car.freeze = true; var g := _want(speed).x; car.freeze = f; return g

func _process(dt: float) -> void:
	if car == null or not is_instance_valid(car) or _posed: return
	var cam := get_viewport().get_camera_3d(); var near := cam != null and cam.global_position.distance_squared_to(car.global_position) < (26000.0 if quality >= 2 else 8000.0)
	var vel := car.linear_velocity
	if car.freeze: # a replay, or a friend's car over the network: it is moved from outside, so read its speed from the way it moves
		vel = vel.lerp((car.global_position - _was) / maxf(dt, 0.001), 1.0) if _was != Vector3.INF else Vector3.ZERO
		if vel.length() > 120.0: vel = Vector3.ZERO
	_was = car.global_position; var w := _want(vel.length()) if near else Vector2.ZERO
	_g = move_toward(_g, w.x, dt * (3.0 if w.x > _g else 1.5)); _s = move_toward(_s, w.y, dt * (6.0 if w.y > _s else 2.5)); _drive(vel)
	if near and not car.freeze: _lay()

func _drive(vel: Vector3) -> void:
	var b := car.global_transform.basis; global_position = car.global_position + b.z * (float(car.spec["wb"]) * 0.5 + 0.1)
	for p: Array in [[ground, _g], [smoke, _s]]:
		var e: GPUParticles3D = p[0]; var k: float = p[1]
		e.emitting = k > 0.03; e.amount_ratio = clampf(k, 0.05, 1.0)
		var pm := e.process_material as ShaderMaterial; pm.set_shader_parameter("car_vel", vel); pm.set_shader_parameter("side", b.x)

func _lay() -> void:
	for i in 4:
		var w: Dictionary = car.wheels[i]; var k := 0.0
		if w["contact"] and str(w["surface"]) in ["asphalt", "concrete", "kerb"]:
			k = (clampf((absf(float(w["long_slip"])) - s_long * 1.15) * 4.0, 0.0, 1.0) + clampf((absf(float(w["lat_slip"])) - s_lat * 1.08) * 5.0, 0.0, 1.0)) * (1.0 - 0.8 * clampf(wet, 0.0, 1.0)) * clampf(car.linear_velocity.length() / 5.0, 0.0, 1.0)
		if k < 0.12: _last[i] = Vector3.INF; continue
		var p: Vector3 = w["point"]; var a: Vector3 = _last[i]
		if a == Vector3.INF: _last[i] = p; continue
		var d := p - a; var L := d.length()
		if L < 0.45: continue
		_last[i] = p
		if L > 6.0: continue
		var n: Vector3 = w["normal"]; var x := d.cross(n).normalized() * (0.30 if car.car["cls"] == "formula" and i > 1 else 0.24)
		marks.set_instance_transform(_mark_i, Transform3D(Basis(x, n, d * 1.04), (p + a) * 0.5 + n * 0.012)); marks.set_instance_custom_data(_mark_i, Color(minf(k, 1.0) * 0.9, 0, 0)); _mark_i = (_mark_i + 1) % marks.instance_count

var _posed := false
## For a picture: the car stands still, so let the ground run away under it at this speed (m/s) and start with the trail already there.
func pose(speed: float, dust: float, smoke_k: float) -> void:
	_posed = true; _g = dust; _s = smoke_k; _drive(-car.global_transform.basis.z * speed)
	for e: GPUParticles3D in [ground, smoke]:
		(e.process_material as ShaderMaterial).set_shader_parameter("still_run", 1.0); e.preprocess = e.lifetime
		e.visible = e.emitting
		if e.emitting: e.restart()
