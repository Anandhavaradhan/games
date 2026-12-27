extends Node3D
## A race-circuit corner like the one in every car picture of the concept pack: grey asphalt with red and white
## kerbs, mown grass, steel barriers, a concrete wall and catch fencing, with trees on low hills behind.
## Run with --showcase=1 --car=cXX --shot=out.png to take the car's concept-style picture.

const HW := 6.5          # half the road width
var pts: Array[Vector3] = []
var fwd: Array[Vector3] = []
var rgt: Array[Vector3] = []
var curv: Array[float] = []
var car_i := 0
var cam: Camera3D
var car_node: Node3D
var env: Environment
var sun: DirectionalLight3D
var _frames := 0

func _ready() -> void:
	_path([["S", 160.0], ["A", 52.0, 95.0], ["S", 45.0], ["A", 38.0, -150.0], ["S", 70.0], ["A", 60.0, 70.0], ["S", 200.0]])
	car_i = int(Game.shot_args.get("at", str(int(160 + 52.0 * deg_to_rad(95.0) * 0.45))))
	_environment()
	_ground()
	_road()
	_edges()
	_trees()
	_car()
	_camera()

# ------------------------------------------------------------------ centre line (1 m steps)
func _path(segs: Array) -> void:
	var p := Vector3.ZERO
	var h := 0.0  # heading, radians; 0 = -Z
	for sg: Array in segs:
		if sg[0] == "S":
			for k in int(sg[1]):
				_add(p, h, 0.0)
				p += Vector3(sin(h), 0.0, -cos(h))
		else:
			var r: float = sg[1]
			var ang := deg_to_rad(float(sg[2]))
			var n := int(absf(ang) * r)
			var dh := ang / n
			for k in n:
				_add(p, h, signf(ang) / r)
				h += dh
				p += Vector3(sin(h), 0.0, -cos(h))
	# centre the scene on the car's spot later; keep raw coordinates here

func _add(p: Vector3, h: float, c: float) -> void:
	pts.append(p)
	var f := Vector3(sin(h), 0.0, -cos(h))
	fwd.append(f)
	rgt.append(f.cross(Vector3.UP).normalized())
	curv.append(c)

# ------------------------------------------------------------------ sky and light
func _environment() -> void:
	env = Environment.new()
	var sky := Sky.new()
	var sm := ShaderMaterial.new()
	sm.shader = load("res://shaders/sky_hdri.gdshader")
	sm.set_shader_parameter("noise_tex", Mats.noise_tex())
	var hdr: Texture2D = load("res://assets/sky4k/kloofendal_48d_partly_cloudy_puresky_4k.hdr") if ResourceLoader.exists("res://assets/sky4k/kloofendal_48d_partly_cloudy_puresky_4k.hdr") else load("res://assets/sky/kloofendal_48d_partly_cloudy_puresky_2k.hdr")
	sm.set_shader_parameter("pano", hdr)
	sm.set_shader_parameter("pano_b", hdr)
	sm.set_shader_parameter("rot", 0.15)
	sm.set_shader_parameter("rot_b", 0.15)
	sm.set_shader_parameter("exposure", 1.0)
	sm.set_shader_parameter("tint", Vector3(1, 1, 1))
	sm.set_shader_parameter("haze", 0.12)
	sm.set_shader_parameter("haze_col", Vector3(0.82, 0.84, 0.86))
	sm.set_shader_parameter("haze_height", 0.18)
	sky.sky_material = sm
	sky.radiance_size = Sky.RADIANCE_SIZE_256
	env.background_mode = Environment.BG_SKY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.8
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.tonemap_white = 6.0
	env.tonemap_exposure = 1.0
	env.glow_enabled = true
	env.glow_intensity = 0.5
	env.glow_hdr_threshold = 1.3
	env.glow_blend_mode = Environment.GLOW_BLEND_MODE_SOFTLIGHT
	if RenderingServer.get_current_rendering_method() == "forward_plus":
		env.ssao_enabled = true
		env.ssao_radius = 1.4
		env.ssao_intensity = 1.6
		env.ssr_enabled = true
		env.sdfgi_enabled = int(Game.settings.get("quality", 3)) >= 3
		env.sdfgi_use_occlusion = true
		env.sdfgi_min_cell_size = 0.3
	env.fog_enabled = true
	env.fog_mode = Environment.FOG_MODE_EXPONENTIAL
	env.fog_density = 0.0005
	env.fog_light_color = Color(0.74, 0.78, 0.84)
	env.fog_sky_affect = 0.0
	env.adjustment_enabled = true
	env.adjustment_saturation = 1.1
	env.adjustment_contrast = 1.1
	var we := WorldEnvironment.new()
	we.environment = env
	add_child(we)
	sun = DirectionalLight3D.new()
	sun.light_energy = 2.6
	sun.light_color = Color(1.0, 0.95, 0.86)
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS
	sun.directional_shadow_max_distance = 220.0
	sun.light_angular_distance = 0.5
	sun.shadow_blur = 1.2
	add_child(sun)

# ------------------------------------------------------------------ grass and hills
func _ground() -> void:
	var m := StandardMaterial3D.new()
	m.albedo_texture = Mats.tex("res://assets/tex/grass_diff_1k.jpg")
	m.normal_enabled = true
	m.normal_texture = Mats.tex("res://assets/tex/grass_nor_1k.jpg")
	m.roughness_texture = Mats.tex("res://assets/tex/grass_rough_1k.jpg")
	m.albedo_color = Color(0.3, 0.56, 0.16)
	m.uv1_triplanar = true
	m.uv1_world_triplanar = true
	m.uv1_scale = Vector3(0.22, 0.22, 0.22)
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	# a grid that stays flat near the circuit and rises into rolling hills far away
	var c := _centre()
	var n := 120; var size := 1800.0
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var hs: Array[float] = []
	for z in n + 1:
		for x in n + 1:
			var px := c.x - size * 0.5 + size * x / n
			var pz := c.z - size * 0.5 + size * z / n
			hs.append(_hill(px, pz))
	for z in n:
		for x in n:
			var q := [Vector2i(x, z), Vector2i(x + 1, z), Vector2i(x + 1, z + 1), Vector2i(x, z + 1)]
			for t: int in [0, 1, 2, 0, 2, 3]:
				var g: Vector2i = q[t]
				st.add_vertex(Vector3(c.x - size * 0.5 + size * g.x / n, hs[g.y * (n + 1) + g.x], c.z - size * 0.5 + size * g.y / n))
	st.generate_normals()
	st.generate_tangents()
	var mi := MeshInstance3D.new(); mi.mesh = st.commit(); mi.material_override = m
	add_child(mi)

func _centre() -> Vector3:
	return pts[car_i] if car_i < pts.size() else pts[pts.size() / 2]

func _road_dist(px: float, pz: float) -> float:
	var d := 1e9
	for i in range(0, pts.size(), 4):
		d = minf(d, Vector2(px - pts[i].x, pz - pts[i].z).length())
	return d

func _hill(px: float, pz: float) -> float:
	var d := _road_dist(px, pz)
	var rise := clampf((d - 70.0) / 300.0, 0.0, 1.0)
	return -0.25 + rise * rise * (28.0 + 22.0 * sin(px * 0.006) * cos(pz * 0.005) + 10.0 * sin(px * 0.013 + pz * 0.009))

# ------------------------------------------------------------------ road, kerbs and verges
func _ribbon(a: int, b: int, prof: Array, mat: Material, side := 1.0, uv_x := 1.0) -> MeshInstance3D:
	## prof: [[lateral, height, u], ...] from inner to outer; extruded along samples a..b
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var cols := prof.size()
	var verts: Array[Vector3] = []
	var uvs: Array[Vector2] = []
	for s in range(a, b + 1):
		for c: Array in prof:
			verts.append(pts[s] + rgt[s] * side * float(c[0]) + Vector3.UP * float(c[1]))
			uvs.append(Vector2(float(c[2]) * uv_x, float(s)))
	for s in b - a:
		for k in cols - 1:
			var i0 := s * cols + k; var i1 := i0 + 1; var i2 := i0 + cols; var i3 := i2 + 1
			var order: Array = [i0, i2, i1, i1, i2, i3] if side > 0.0 else [i0, i1, i2, i1, i3, i2]
			for o: int in order:
				st.set_uv(uvs[o])
				st.add_vertex(verts[o])
	st.generate_normals()
	st.generate_tangents()
	var mi := MeshInstance3D.new(); mi.mesh = st.commit(); mi.material_override = mat
	add_child(mi)
	return mi

func _road() -> void:
	var rm := Mats.road("city")
	rm.set_shader_parameter("tint", Vector3(0.22, 0.22, 0.235))
	rm.set_shader_parameter("half_width", HW)
	rm.set_shader_parameter("lap_len", 1e6)
	var prof := []
	for k in 13:
		var x := -HW + 2.0 * HW * k / 12.0
		prof.append([x, 0.0, x])
	_ribbon(0, pts.size() - 1, prof, rm)
	# painted white edge lines
	var white := Mats.flat(Color(0.86, 0.86, 0.84), 0.55)
	for side: float in [-1.0, 1.0]:
		_ribbon(0, pts.size() - 1, [[HW - 0.55, 0.012, 0.0], [HW - 0.35, 0.012, 1.0]], white, side)
	# kerbs through the corners, wide and flat like the art's
	var km := Mats.kerb()
	km.set_shader_parameter("stripe", 2.5)
	for side: float in [-1.0, 1.0]:
		var a := -1
		for i in pts.size():
			var on := _near_corner(i)
			if on and a < 0:
				a = i
			if (not on or i == pts.size() - 1) and a >= 0:
				_ribbon(maxi(a - 6, 0), mini(i + 6, pts.size() - 1), [[HW - 0.3, 0.004, 0.0], [HW, 0.045, 0.3], [HW + 1.3, 0.045, 1.4], [HW + 1.55, -0.04, 1.6]], km, side)
				a = -1
	# a strip of dusty verge and the grass edge
	var verge := Mats.pbr("sandy_gravel_02", Vector3(0.25, 0.25, 0.25), Color(0.85, 0.83, 0.8), true)
	for side: float in [-1.0, 1.0]:
		_ribbon(0, pts.size() - 1, [[HW - 0.02, -0.01, 0.0], [HW + 1.6, -0.06, 1.0], [HW + 2.4, -0.2, 1.6]], verge, side)

func _near_corner(i: int) -> bool:
	for k in range(-10, 11, 2):
		var j := clampi(i + k, 0, pts.size() - 1)
		if absf(curv[j]) > 0.0:
			return true
	return false

# ------------------------------------------------------------------ barriers, walls, fences
func _edges() -> void:
	var steel := Mats.flat(Color(0.74, 0.75, 0.77), 0.3, 0.85)
	var post_m := Mats.flat(Color(0.5, 0.52, 0.55), 0.5, 0.7)
	var conc := Mats.pbr("concrete_wall_008", Vector3(0.5, 0.5, 0.5), Color(0.95, 0.95, 0.92), true)
	var fm := StandardMaterial3D.new()
	fm.albedo_texture = Mats.tex("res://assets/tex/fence.png")
	fm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
	fm.alpha_scissor_threshold = 0.4
	fm.cull_mode = BaseMaterial3D.CULL_DISABLED
	fm.metallic = 0.7
	fm.roughness = 0.45
	fm.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	var n := pts.size() - 1
	for side: float in [-1.0, 1.0]:
		# grass run-off, then a double steel rail on posts; on the outside of the bends a concrete wall with fencing
		var off := HW + 9.0 if side > 0.0 else HW + 7.0
		for rail in 2:
			var z0 := 0.42 + 0.34 * rail
			_ribbon(0, n, [[off, z0, 0.0], [off + 0.06, z0 + 0.07, 0.1], [off, z0 + 0.14, 0.2], [off + 0.06, z0 + 0.21, 0.3], [off, z0 + 0.3, 0.4]], steel, side)
		_ribbon(0, n, [[off + 0.1, 0.42, 0.0], [off + 0.1, 1.06, 1.0]], steel, side)
		var post := BoxMesh.new(); post.size = Vector3(0.12, 1.1, 0.08)
		var xf: Array = []
		for i in range(0, n, 3):
			xf.append(Transform3D(Basis.looking_at(fwd[i]), pts[i] + rgt[i] * side * (off + 0.18) + Vector3.UP * 0.5))
		_multi(post, post_m, xf)
		var woff := off + 7.0
		_ribbon(0, n, [[woff, -0.3, 0.0], [woff, 1.15, 1.45], [woff + 0.3, 1.15, 1.75], [woff + 0.3, -0.3, 3.2]], conc, side, 0.7)
		var fen := _ribbon(0, n, [[woff + 0.15, 1.15, 0.0], [woff + 0.15, 4.0, 2.85], [woff - 0.6, 4.6, 3.8]], fm, side, 0.5)
		fen.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
		var fp := CylinderMesh.new(); fp.top_radius = 0.05; fp.bottom_radius = 0.05; fp.height = 3.6
		var fx: Array = []
		for i in range(0, n, 4):
			fx.append(Transform3D(Basis(), pts[i] + rgt[i] * side * (woff + 0.15) + Vector3.UP * 2.9))
		_multi(fp, post_m, fx)

func _multi(mesh: Mesh, mat: Material, xf: Array) -> void:
	var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.mesh = mesh
	mm.instance_count = xf.size()
	for k in xf.size():
		mm.set_instance_transform(k, xf[k])
	var mi := MultiMeshInstance3D.new(); mi.multimesh = mm; mi.material_override = mat
	add_child(mi)

# ------------------------------------------------------------------ trees on the hills
func _trees() -> void:
	var rng := RandomNumberGenerator.new(); rng.seed = 7
	var c := _centre()
	for typ: String in ["tree_pine", "bush_dry"]:
		var path := "res://assets/scenery/%s.glb" % typ
		if not ResourceLoader.exists(path):
			continue
		var inst: Node = (load(path) as PackedScene).instantiate()
		var meshes: Array = []
		var lod := inst.find_child("LOD0", true, false)
		if lod and lod is MeshInstance3D:
			meshes.append((lod as MeshInstance3D).mesh)
		else:
			for mi in inst.find_children("*", "MeshInstance3D", true, false):
				meshes.append((mi as MeshInstance3D).mesh)
				break
		inst.free()
		if meshes.is_empty():
			continue
		var mesh: Mesh = meshes[0]
		for s in mesh.get_surface_count():
			var sm := mesh.surface_get_material(s) as StandardMaterial3D
			if sm and sm.transparency != BaseMaterial3D.TRANSPARENCY_DISABLED:
				sm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
				sm.alpha_scissor_threshold = 0.45
				sm.cull_mode = BaseMaterial3D.CULL_DISABLED
				sm.albedo_color = Color(0.82, 0.95, 0.8)
		var xf: Array = []
		var want: int = {"tree_pine": 420, "bush_dry": 500}[typ]
		var tries := 0
		while xf.size() < want and tries < 20000:
			tries += 1
			var a := rng.randf() * TAU
			var r := 40.0 + pow(rng.randf(), 0.7) * 600.0
			var px := c.x + cos(a) * r; var pz := c.z + sin(a) * r
			var d := _road_dist(px, pz)
			if d < (HW + 24.0 if typ != "bush_dry" else HW + 18.0):
				continue
			# clumps: keep trees where a slow noise is high, so there are copses and open fields
			if sin(px * 0.021) * cos(pz * 0.017) + 0.4 * sin(px * 0.05 + pz * 0.04) < 0.1:
				continue
			var sc := rng.randf_range(0.8, 1.35) * (1.0 if typ != "bush_dry" else 1.6)
			xf.append(Transform3D(Basis(Vector3.UP, rng.randf() * TAU).scaled(Vector3(sc, sc, sc)), Vector3(px, _hill(px, pz) - 0.2, pz)))
		var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.mesh = mesh
		mm.instance_count = xf.size()
		for k in xf.size():
			mm.set_instance_transform(k, xf[k])
		var mmi := MultiMeshInstance3D.new(); mmi.multimesh = mm
		add_child(mmi)

# ------------------------------------------------------------------ the car and the camera
func _car() -> void:
	var def: Dictionary = DB.car(str(Game.shot_args.get("car", "c01")))
	car_node = CarModels.build(def)
	add_child(car_node)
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
		# front wheels steered into the bend, as in the art
		if front:
			w.rotation.y = -signf(curv[car_i]) * 0.18
	var lat := float(Game.shot_args.get("lat", "1.2"))
	var p := pts[car_i] + rgt[car_i] * lat
	# yaw a little into the corner, as a car at the limit does
	var f := fwd[car_i].rotated(Vector3.UP, -signf(curv[car_i]) * 0.06)
	car_node.global_transform = Transform3D(Basis.looking_at(f, Vector3.UP), p)

func _camera() -> void:
	var def: Dictionary = DB.car(str(Game.shot_args.get("car", "c01")))
	var L: float = def["len"]
	var H: float = def.get("hgt", 1.2)
	var t := car_node.global_transform
	var f := -t.basis.z
	var r := t.basis.x
	# the open-wheel art is taken from the car's left, the rest from its right
	if Game.shot_args.has("flip") != (def["cls"] == "formula"):
		r = -r
	cam = Camera3D.new()
	add_child(cam)
	# a normal lens from close and about head height, as in the car art 
	var form: bool = def["cls"] == "formula"
	var dist := float(Game.shot_args.get("dist", "1.0" if form else "0.95"))
	cam.fov = float(Game.shot_args.get("fov", "30"))
	cam.global_position = t.origin + (f * (L * 1.25) + r * (L * 0.75)) * dist + Vector3.UP * float(Game.shot_args.get("camh", "1.4" if form else "1.3"))
	cam.look_at(t.origin + Vector3.UP * (H * 0.42) - f * (L * 0.08) - r * (L * 0.05), Vector3.UP)
	cam.current = true
	# sun high and to the side, behind the camera, as in the car art
	var az := atan2(-(f.x + r.x * 0.2), -(f.z + r.z * 0.2)) + float(Game.shot_args.get("sun_az", "0.9"))
	var el := deg_to_rad(float(Game.shot_args.get("sun_el", "30")))
	var d := Vector3(cos(el) * sin(az), sin(el), cos(el) * cos(az))
	sun.basis = Basis.looking_at(-d, Vector3.UP)

func _process(_dt: float) -> void:
	_frames += 1
	if not Game.shot_args.has("shot"):
		return
	var wait := int(Game.shot_args.get("wait", "40"))
	if _frames == wait + 2:
		await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_png(str(Game.shot_args["shot"]))
		print("SHOT saved ", Game.shot_args["shot"])
		get_tree().quit()
