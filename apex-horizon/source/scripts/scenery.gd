extends Node3D
## Places the precomputed scenery (data/world/tXX.json "scenery") as chunked MultiMeshes.
## Meshes come from res://assets/scenery/<type>.glb (LOD0 / LOD1 / impostor) when present, otherwise procedural stand-ins.

const CHUNK := 320.0

var track: Track
var td: TrackData

const VIS := {  # type: [near LOD end, far end]
	"tree_pine": [260.0, 1400.0], "tree_redwood": [260.0, 1200.0], "tree_cypress": [240.0, 1200.0], "tree_pine_med": [240.0, 1200.0],
	"tree_palm": [300.0, 1500.0], "fern": [110.0, 170.0], "bush_dry": [180.0, 420.0], "scrub_a": [160.0, 520.0], "scrub_b": [160.0, 520.0], "scrub_c": [160.0, 520.0], "rock": [300.0, 900.0],
	"mesa": [5000.0, 5000.0], "building": [5000.0, 5000.0], "tower": [5000.0, 5000.0], "house": [1400.0, 1400.0], "crane": [3000.0, 3000.0], "yacht": [1500.0, 1500.0], "sailboat": [1500.0, 1500.0], "arch": [5000.0, 5000.0], "container": [1200.0, 1200.0],
}

func build(t: Track) -> void:
	track = t
	td = t.td
	var sc: Dictionary = td.world["scenery"]
	var q := t.quality
	for typ in sc.keys():
		if t.land2 and typ in ["bush_dry", "scrub_a", "scrub_b", "scrub_c", "tree_pine_med", "tree_palm", "rock", "building", "tower", "crane", "yacht", "sailboat"]:
			continue # scattered by flora.gd on the rebuilt land
		var items: Array = sc[typ]
		if typ == "fern" and ResourceLoader.exists("res://assets/scenery/props/fern2_b.glb"):
			continue # photo-scanned ferns are scattered by trackside.gd instead
		if q <= 1 and typ in ["fern", "bush_dry"]:
			items = items.slice(0, items.size() / 3)
		elif q <= 1 and typ.begins_with("tree_"):
			items = items.slice(0, int(items.size() * 0.6))
		_place(str(typ), items)

func _place(typ: String, items: Array) -> void:
	var lods := _meshes(typ)
	if OS.has_environment("DBGSCEN"):
		print("SCEN ", typ, " items=", items.size(), " lods=", lods.size(), " aabb=", (lods[0] as Mesh).get_aabb() if lods.size() > 0 else AABB())
	if lods.is_empty():
		return
	var chunks := {}
	# visibility ranges are measured to each chunk's centre, so small plants need small chunks or they vanish
	var csz := 48.0 if typ in ["fern", "bush_dry"] or typ.begins_with("scrub") else (160.0 if typ.begins_with("tree_") or typ == "rock" else CHUNK)
	for it in items:
		var key := Vector2i(int(floor(float(it[0]) / csz)), int(floor(float(it[2]) / csz)))
		if not chunks.has(key):
			chunks[key] = []
		chunks[key].append(it)
	var vis: Array = VIS.get(typ, [600.0, 600.0])
	for key in chunks.keys():
		var arr: Array = chunks[key]
		# visibility ranges are measured to the node's origin, so each chunk sits at its own centre
		var cy := 0.0
		for it in arr:
			cy += float(it[1])
		var centre := Vector3((key.x + 0.5) * csz, cy / arr.size(), (key.y + 0.5) * csz)
		for li in lods.size():
			var mm := MultiMesh.new()
			mm.transform_format = MultiMesh.TRANSFORM_3D
			mm.use_custom_data = typ in ["building", "house", "tower"]
			mm.use_colors = typ == "container"
			mm.mesh = lods[li]
			mm.instance_count = arr.size()
			for k in arr.size():
				var t := _xf(typ, arr[k])
				t.origin -= centre
				mm.set_instance_transform(k, t)
				if mm.use_colors:
					mm.set_instance_color(k, CONTAINER_COLS[int(arr[k][5]) % CONTAINER_COLS.size()] if arr[k].size() > 5 else Color.WHITE)
				if mm.use_custom_data:
					var style := float(arr[k][7]) / 3.0 if arr[k].size() > 7 else 0.0
					mm.set_instance_custom_data(k, Color(style + 0.05, 1.0 if arr[k].size() > 8 and int(arr[k][8]) == 1 else 0.0, 0, 0))
			var mi := MultiMeshInstance3D.new()
			mi.multimesh = mm
			mi.name = "%s_%d_%d_L%d" % [typ, key.x, key.y, li]
			mi.position = centre
			# visibility ranges measured from the chunk AABB; LOD0 near, LOD1 far
			if lods.size() > 1:
				if li == 0:
					mi.visibility_range_end = float(vis[0])
					mi.visibility_range_end_margin = 30.0
					mi.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF
				else:
					mi.visibility_range_begin = float(vis[0])
					mi.visibility_range_begin_margin = 30.0
					mi.visibility_range_end = float(vis[1])
					mi.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF
					mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			else:
				mi.visibility_range_end = float(vis[1])
			if typ in ["fern", "bush_dry"]:
				mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			add_child(mi)

func _xf(typ: String, it: Array) -> Transform3D:
	var p := Vector3(float(it[0]), float(it[1]), float(it[2]))
	var rot := float(it[3])
	if typ in ["building", "house", "tower"]:
		var s := Vector3(float(it[4]), float(it[5]), float(it[6]))
		var b := Basis(Vector3.UP, rot).scaled(s)
		return Transform3D(b, p + Vector3.UP * (s.y * 0.5 - 0.5))
	var sc := float(it[4])
	var b2 := Basis(Vector3.UP, rot).scaled(Vector3(sc, sc, sc))
	if typ == "rock":
		b2 = Basis.from_euler(Vector3(fmod(rot * 3.1, 0.6) - 0.3, rot, fmod(rot * 1.7, 0.5) - 0.25)).scaled(Vector3(sc, sc * 0.8, sc))
		p.y -= 0.4 * sc
	if typ == "tree_redwood":
		# old redwoods vary a lot in girth: stretch some trunks wide so the stand stops reading as a row of posts
		var g := 0.8 + fmod(rot * 7.31, 1.0) * 0.9
		b2 = Basis(Vector3.UP, rot).scaled(Vector3(sc * g, sc, sc * g))
	if typ == "fern":
		b2 = b2.scaled(Vector3(1.5, 1.7, 1.5))
	if typ in ["yacht", "sailboat"]:
		p.y = float(td.world.get("water", 0.0)) - 0.2
	if typ == "mesa":
		p.y -= 6.0
	return Transform3D(b2, p)

## The far impostor is two crossed cards: lit as flat cards they go black whenever the sun is behind them,
## so their normals point up the crown, and they shade like the near trees' rounded crowns.
func _sky_lit(src: Mesh) -> Mesh:
	var am := ArrayMesh.new()
	for s in src.get_surface_count():
		var arr := src.surface_get_arrays(s)
		var v: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
		var nr := PackedVector3Array(); nr.resize(v.size())
		for k in v.size():
			nr[k] = Vector3.UP
		arr[Mesh.ARRAY_NORMAL] = nr
		arr[Mesh.ARRAY_TANGENT] = null
		am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
		am.surface_set_material(s, src.surface_get_material(s))
	return am

# ---------------------------------------------------------------- mesh sources
func _meshes(typ: String) -> Array:
	var path := "res://assets/scenery/%s.glb" % typ
	if not ResourceLoader.exists(path) and ResourceLoader.exists("res://assets/scenery/props/%s.glb" % typ):
		path = "res://assets/scenery/props/%s.glb" % typ # photo-scanned props scattered as scenery
	if ResourceLoader.exists(path):
		var scn: PackedScene = load(path)
		var inst := scn.instantiate()
		var out := []
		for nm: String in ["LOD0", "LOD1"]:
			var n := inst.find_child(nm, true, false)
			if n and n is MeshInstance3D:
				out.append((n as MeshInstance3D).mesh)
		if out.is_empty():
			for n in inst.find_children("*", "MeshInstance3D", true, false):
				out.append((n as MeshInstance3D).mesh)
				break
		inst.free()
		if typ in ["tree_pine", "tree_redwood"] and out.size() > 1:
			out[1] = _sky_lit(out[1])
		_fix_materials(typ, out)
		return out
	return [_procedural(typ)]

const CONTAINER_COLS := [Color(0.62, 0.16, 0.12), Color(0.12, 0.28, 0.5), Color(0.75, 0.55, 0.15), Color(0.2, 0.42, 0.3), Color(0.6, 0.6, 0.6), Color(0.45, 0.22, 0.12), Color(0.18, 0.5, 0.62)]

# branch-card material: [crown top, reach, crown base, brightness]
const CONIFER := {"fol_pine": [24.0, 4.8, 2.4, 1.0], "fol_redwood": [60.0, 5.7, 27.0, 1.0]}
const CONIFER_IMP := {"tree_pine_imp": 0.6, "tree_redwood_imp": 0.6}

func _fix_materials(typ: String, meshes: Array) -> void:
	var biome := track.biome
	var tint := Color(1, 1, 1)
	match biome:
		"forest": tint = Color(0.56, 0.64, 0.47) # deep olive conifer greens, as in the art
		"canyon": tint = Color(0.72, 0.66, 0.48)
		"coast": tint = Color(1.0, 1.02, 0.92)
		"alpine": tint = Color(0.9, 0.97, 0.95)
	if biome == "city" and (typ == "bush_dry" or typ.begins_with("scrub")):
		tint = Color(0.42, 0.7, 0.36) # the harbour hillside in the art is green Mediterranean scrub, not dry brush
	for m in meshes:
		var mesh: Mesh = m
		for s in mesh.get_surface_count():
			var mat := mesh.surface_get_material(s)
			if not (mat is StandardMaterial3D):
				continue
			var sm := mat as StandardMaterial3D
			var nm := sm.resource_name
			if sm.transparency != BaseMaterial3D.TRANSPARENCY_DISABLED and CONIFER.has(nm) and not OS.has_environment("NOCONIFER"):
				# conifer branch cards: shaded as one crown volume, not as flat lit cards
				var cp: Array = CONIFER[nm]
				var cm := Mats.shader("res://shaders/conifer.gdshader")
				cm.set_shader_parameter("albedo_tex", sm.albedo_texture)
				cm.set_shader_parameter("tint", Vector3(tint.r, tint.g, tint.b) * float(cp[3]))
				cm.set_shader_parameter("tree_h", cp[0]); cm.set_shader_parameter("crown_r", cp[1]); cm.set_shader_parameter("crown0", cp[2])
				mesh.surface_set_material(s, cm)
				snow_mats_add(cm)
				continue
			if sm.transparency != BaseMaterial3D.TRANSPARENCY_DISABLED:
				# foliage card or impostor: alpha-tested, two-sided, snow tints it in winter
				var tt := tint
				if CONIFER_IMP.has(nm):
					# the far impostor was baked flat-lit: darken it to the shaded crown's overall tone
					tt = tint * float(CONIFER_IMP[nm])
					tt.a = 1.0
				sm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
				sm.alpha_scissor_threshold = 0.45
				sm.alpha_antialiasing_mode = BaseMaterial3D.ALPHA_ANTIALIASING_OFF
				sm.cull_mode = BaseMaterial3D.CULL_DISABLED
				sm.albedo_color = tt
				sm.roughness = 0.85
				sm.metallic_specular = 0.25
				sm.set_meta("base_col", tt)
				if CONIFER_IMP.has(nm):
					sm.metallic_specular = 0.0 # a far crown has no sheen
					sm.roughness = 1.0

				snow_mats_add(sm)
				continue
			if nm.begins_with("bark_redwood"):
				sm.albedo_color = Color(0.52, 0.42, 0.37) # scanned dawn-redwood bark, deep red-brown as in the forest art
				sm.uv1_scale = Vector3(1.8, 1.8, 1.0) # finer fibrous ridges, as on the art's giant trunks
				# the art's trunks are deeply furrowed: strong relief so the ridges catch the light
				sm.normal_scale = 2.2
			if typ == "rock":
				match biome:
					"canyon": sm.albedo_color = Color(1.0, 0.64, 0.48)
					"alpine": sm.albedo_color = Color(0.86, 0.88, 0.9)
					"coast": sm.albedo_color = Color(0.95, 0.9, 0.82)

func snow_mats_add(m: Material) -> void:
	track.snow_mats.append(m)

func _procedural(typ: String) -> Mesh:
	match typ:
		"building":
			var bm := BoxMesh.new()
			var m := Mats.shader("res://shaders/building.gdshader")
			m.set_shader_parameter("facade", _atlas("alb"))
			m.set_shader_parameter("facade_e", _atlas("emi"))
			m.set_shader_parameter("facade_r", _atlas("rgh"))
			track.wet_mats.append(m)
			track.lamp_mats.append(m)
			bm.material = m
			return bm
		"house":
			return _house_mesh()
		"tower":
			# the art's towers step in as they rise and end in a crown, not as plain boxes
			var tm := _procedural("building") as BoxMesh
			var st := SurfaceTool.new()
			st.begin(Mesh.PRIMITIVE_TRIANGLES)
			var tiers := [[-0.5, 0.12, 1.0], [0.12, 0.36, 0.84], [0.36, 0.47, 0.68], [0.47, 0.5, 0.42]]
			var src := BoxMesh.new().get_mesh_arrays()
			for t in tiers:
				var y0: float = t[0]; var y1: float = t[1]; var w: float = t[2]
				var vv: PackedVector3Array = src[Mesh.ARRAY_VERTEX]
				var nn: PackedVector3Array = src[Mesh.ARRAY_NORMAL]
				var ii: PackedInt32Array = src[Mesh.ARRAY_INDEX]
				for k in ii:
					var q: Vector3 = vv[k]
					st.set_normal(nn[k])
					st.add_vertex(Vector3(q.x * w, lerpf(y0, y1, q.y + 0.5), q.z * w))
			var am := st.commit()
			am.surface_set_material(0, tm.material)
			return am
		"container":
			# shipping containers in the port yard: a box tinted per instance in the faded liveries of a real yard
			var cb := BoxMesh.new()
			cb.size = Vector3(12.2, 2.6, 2.44)
			var cmat := Mats.shader("res://shaders/container.gdshader")
			cmat.set_shader_parameter("macro", Mats.noise_tex()); cmat.set_shader_parameter("half_size", cb.size * 0.5); track.wet_mats.append(cmat)
			cb.material = cmat
			return cb
		"arch":
			return _arch_mesh()
		"rock", "mesa":
			var rm := _rock_mesh(2 if typ == "rock" else 3)
			var mat := Mats.pbr(Mats.TERRAIN[track.biome][1][0], Vector3(0.08, 0.08, 0.08) if typ == "mesa" else Vector3(0.3, 0.3, 0.3), (Mats.TERRAIN[track.biome][1][3] as Color), true)
			rm.surface_set_material(0, mat)
			if typ == "mesa":
				var st := SurfaceTool.new()
				st.create_from(rm, 0)
				var arr := st.commit_to_arrays()
				var v: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
				for k in v.size():
					v[k] = Vector3(v[k].x * 70.0, maxf(v[k].y, -0.3) * 60.0 + 30.0, v[k].z * 55.0)
				arr[Mesh.ARRAY_VERTEX] = v
				var am := ArrayMesh.new()
				am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
				am.surface_set_material(0, mat)
				return am
			return rm
		"crane":
			var cm := BoxMesh.new(); cm.size = Vector3(2.5, 60, 2.5)
			cm.material = Mats.flat(Color(0.9, 0.65, 0.1), 0.6, 0.3)
			return cm
		"yacht", "sailboat":
			# moored boats as in the marina art: a lofted white hull with a raked bow and square transom;
			# motor yachts carry two decks with dark window bands, sailboats a low cabin and a tall mast
			var sail := typ == "sailboat"
			var L := 12.0 if sail else 17.0
			var W := 1.9 if sail else 2.6
			var st := SurfaceTool.new(); st.begin(Mesh.PRIMITIVE_TRIANGLES)
			_hull(st, L, W, 1.3 if sail else 1.9)
			if sail:
				_box(st, Vector3(2.2, 0.8, 4.2), Vector3(0, 1.7, -0.6))
				_box(st, Vector3(0.14, 17.0, 0.14), Vector3(0, 9.6, 0.6))
				_box(st, Vector3(0.1, 0.1, 4.6), Vector3(0, 3.0, -1.6))
			else:
				_box(st, Vector3(4.2, 1.5, 9.0), Vector3(0, 2.6, -1.4))
				_box(st, Vector3(3.6, 1.0, 5.0), Vector3(0, 3.85, -2.2))
				_box(st, Vector3(0.12, 2.2, 0.12), Vector3(0, 5.4, -1.2))
			st.generate_normals()
			var ym := st.commit()
			var hm: StandardMaterial3D = Mats.flat(Color(0.93, 0.93, 0.94), 0.3).duplicate()
			hm.cull_mode = BaseMaterial3D.CULL_DISABLED
			ym.surface_set_material(0, hm)
			if not sail:
				var st2 := SurfaceTool.new(); st2.begin(Mesh.PRIMITIVE_TRIANGLES)
				_box(st2, Vector3(4.26, 0.6, 8.4), Vector3(0, 2.75, -1.2))
				_box(st2, Vector3(3.66, 0.45, 4.4), Vector3(0, 3.9, -2.0))
				st2.generate_normals()
				st2.commit(ym)
				ym.surface_set_material(1, Mats.flat(Color(0.05, 0.07, 0.09), 0.1, 0.6))
			return ym
		_:
			# trees and plants: tapered cones
			var cone := CylinderMesh.new()
			var h := 26.0
			var r := 3.0
			var col := Color(0.12, 0.25, 0.12)
			match typ:
				"tree_redwood":
					h = 55.0; r = 5.0; col = Color(0.1, 0.2, 0.1)
				"tree_cypress":
					h = 16.0; r = 1.4; col = Color(0.12, 0.22, 0.1)
				"tree_pine_med":
					h = 12.0; r = 5.0; col = Color(0.18, 0.28, 0.12)
				"tree_palm":
					h = 14.0; r = 3.0; col = Color(0.2, 0.35, 0.15)
				"fern":
					h = 0.8; r = 0.9; col = Color(0.18, 0.35, 0.12)
				"bush_dry":
					h = 1.2; r = 1.0; col = Color(0.45, 0.4, 0.25)
			cone.top_radius = 0.0; cone.bottom_radius = r; cone.height = h; cone.radial_segments = 8
			cone.material = Mats.flat(col, 0.9)
			return cone

func _box(st: SurfaceTool, size: Vector3, at: Vector3) -> void:
	var bm := BoxMesh.new(); bm.size = size
	st.append_from(bm, 0, Transform3D(Basis(), at))

## A boat hull lofted through stations from the square transom to the raked bow, V-bottomed below the waterline.
func _hull(st: SurfaceTool, L: float, W: float, D: float) -> void:
	var stations := 9
	var secs := []
	for k in stations + 1:
		var t := float(k) / stations
		var z := -L * 0.5 + t * L
		var w := W * (1.0 if t < 0.55 else sqrt(maxf(0.0, 1.0 - pow((t - 0.55) / 0.45, 2.0))))
		var deck := D + 0.35 * pow(t, 2.0)
		var keel := -0.7 * (1.0 - pow(t, 3.0)) + 0.4 * pow(t, 3.0)
		var bowz := z + 0.6 * t * (deck - keel) * 0.3
		secs.append([Vector3(-w, deck, bowz), Vector3(-w * 0.96, 0.2, z), Vector3(-w * 0.45, keel * 0.6, z), Vector3(0, keel, z), Vector3(w * 0.45, keel * 0.6, z), Vector3(w * 0.96, 0.2, z), Vector3(w, deck, bowz)])
	for k in stations:
		var s0: Array = secs[k]; var s1: Array = secs[k + 1]
		for q in 6:
			st.add_vertex(s0[q]); st.add_vertex(s1[q]); st.add_vertex(s1[q + 1])
			st.add_vertex(s0[q]); st.add_vertex(s1[q + 1]); st.add_vertex(s0[q + 1])
		# deck
		st.add_vertex(s0[0]); st.add_vertex(s0[6]); st.add_vertex(s1[6])
		st.add_vertex(s0[0]); st.add_vertex(s1[6]); st.add_vertex(s1[0])
	# transom
	var t0: Array = secs[0]
	for q in range(1, 6):
		st.add_vertex(t0[0]); st.add_vertex(t0[q + 1]); st.add_vertex(t0[q])

func _atlas(kind: String) -> Texture2D:
	# stitch the three generated facade styles side by side
	var imgs := []
	for k in 3:
		var t := Mats.tex("res://assets/tex/facade%d_%s.jpg" % [k, kind])
		imgs.append(t.get_image() if t else null)
	if imgs[0] == null:
		return null
	var w: int = imgs[0].get_width(); var h: int = imgs[0].get_height()
	var out := Image.create(w * 3, h, false, Image.FORMAT_RGB8)
	for k in 3:
		var im: Image = imgs[k]
		if im.is_compressed():
			im.decompress()
		im.convert(Image.FORMAT_RGB8)
		out.blit_rect(im, Rect2i(0, 0, w, h), Vector2i(k * w, 0))
	out.generate_mipmaps()
	return ImageTexture.create_from_image(out)

func _rock_mesh(sub: int) -> ArrayMesh:
	var sp := SphereMesh.new(); sp.radius = 1.0; sp.height = 2.0; sp.radial_segments = 12 * sub; sp.rings = 6 * sub
	var arr := sp.get_mesh_arrays()
	var v: PackedVector3Array = arr[Mesh.ARRAY_VERTEX]
	var n := FastNoiseLite.new(); n.frequency = 0.9; n.fractal_octaves = 3
	for k in v.size():
		var d := v[k].normalized()
		var f := 1.0 + n.get_noise_3dv(d * 1.7) * 0.45
		v[k] = d * f * Vector3(1.0, 0.75, 1.0)
	arr[Mesh.ARRAY_VERTEX] = v
	var st := SurfaceTool.new()
	st.create_from_arrays(arr)
	st.generate_normals()
	st.generate_tangents()
	var am := st.commit()
	return am


## A natural sandstone arch, like the one in the Red Mesa art: a rough rock band swept over a 60 m span,
## with its legs running down into the ground. Unit scale; the scenery item scales it.
func _arch_mesh() -> ArrayMesh:
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var ring_n := 14
	var steps := 64
	var span := 30.0  # half span
	var rise := 34.0
	var rows: Array = []
	for i in steps + 1:
		var t := float(i) / steps
		# the path: down into the ground at both ends, over a flattened arc in the middle
		var a := lerpf(-0.12, PI + 0.12, t)
		var c := Vector3(cos(a) * span, sin(a) * rise, 0.0)
		if t < 0.08 or t > 0.92:
			c.y -= (0.08 - minf(t, 1.0 - t)) * 260.0
		var tan := Vector3(-sin(a) * span, cos(a) * rise, 0.0).normalized()
		var nrm := Vector3(0, 0, 1).cross(tan).normalized()
		# the band is thick at the feet and thinner over the top, and lumpy all along
		var thick := lerpf(16.0, 7.5, sin(t * PI))
		var depth := lerpf(20.0, 11.0, sin(t * PI))
		var ring: Array = []
		for k in ring_n:
			var b := TAU * float(k) / ring_n
			var lump := 1.0 + 0.16 * sin(b * 3.0 + t * 23.0) + 0.1 * sin(b * 5.0 - t * 41.0) + 0.08 * sin(t * 77.0 + b)
			var off := nrm * cos(b) * thick * 0.5 * lump + Vector3(0, 0, sin(b) * depth * 0.5 * lump)
			ring.append(c + off)
		rows.append(ring)
	for i in steps:
		for k in ring_n:
			var k2 := (k + 1) % ring_n
			var p00: Vector3 = rows[i][k]
			var p01: Vector3 = rows[i][k2]
			var p10: Vector3 = rows[i + 1][k]
			var p11: Vector3 = rows[i + 1][k2]
			st.add_vertex(p00); st.add_vertex(p10); st.add_vertex(p11)
			st.add_vertex(p00); st.add_vertex(p11); st.add_vertex(p01)
	st.generate_normals()
	var am := st.commit()
	var mat := Mats.pbr(Mats.TERRAIN[track.biome][1][0], Vector3(0.05, 0.05, 0.05), (Mats.TERRAIN[track.biome][1][3] as Color), true)
	am.surface_set_material(0, mat)
	return am

## A Riviera village house in a unit box (-0.5..0.5): rendered walls in a pastel per instance, a row of shuttered
## windows on each face, and a shallow terracotta hip roof on top (roof rises above the box by 0.28).
func _house_mesh() -> ArrayMesh:
	var am := ArrayMesh.new()
	var wall := ShaderMaterial.new()
	wall.shader = Shader.new()
	wall.shader.code = """
shader_type spatial;
varying float style;
varying vec3 lp;
void vertex() { style = INSTANCE_CUSTOM.r; lp = VERTEX; }
void fragment() {
	vec3 pal[4] = vec3[4](vec3(0.95, 0.86, 0.68), vec3(0.96, 0.78, 0.62), vec3(0.93, 0.9, 0.82), vec3(0.98, 0.84, 0.7));
	vec3 c = pal[int(clamp(style * 3.0, 0.0, 3.0))];
	// windows with green shutters, two storeys
	vec2 f = vec2(abs(lp.x) > 0.49 ? lp.z : lp.x, lp.y);
	vec2 cell = fract(vec2(f.x * 3.0 + 0.5, f.y * 2.0 + 0.5));
	float win = step(0.3, cell.x) * step(cell.x, 0.7) * step(0.25, cell.y) * step(cell.y, 0.75) * step(lp.y, 0.42);
	float shut = (step(0.16, cell.x) * step(cell.x, 0.3) + step(0.7, cell.x) * step(cell.x, 0.84)) * step(0.25, cell.y) * step(cell.y, 0.75) * step(lp.y, 0.42);
	c = mix(c, vec3(0.08, 0.08, 0.09), win);
	c = mix(c, vec3(0.22, 0.38, 0.28), shut);
	ALBEDO = c;
	ROUGHNESS = mix(0.9, 0.3, win);
}
"""
	var roof := Mats.flat(Color(0.72, 0.36, 0.24), 0.8)
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var bm := BoxMesh.new()
	st.append_from(bm, 0, Transform3D.IDENTITY)
	am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, st.commit_to_arrays())
	am.surface_set_material(0, wall)
	var rs := SurfaceTool.new()
	rs.begin(Mesh.PRIMITIVE_TRIANGLES)
	var e := 0.56
	var corners := [Vector3(-e, 0.5, -e), Vector3(e, 0.5, -e), Vector3(e, 0.5, e), Vector3(-e, 0.5, e)]
	var ridge := [Vector3(-0.18, 0.78, 0), Vector3(0.18, 0.78, 0)]
	var faces := [[corners[0], corners[1], ridge[1], ridge[0]], [corners[2], corners[3], ridge[0], ridge[1]], [corners[1], corners[2], ridge[1]], [corners[3], corners[0], ridge[0]]]
	for fc: Array in faces:
		var a0: Vector3 = fc[0]; var a1: Vector3 = fc[1]; var a2: Vector3 = fc[2]
		var n: Vector3 = (a1 - a0).cross(a2 - a0).normalized()
		if n.y < 0.0:
			n = -n
		var tris := [[fc[0], fc[2], fc[1]]]
		if fc.size() == 4:
			tris = [[fc[0], fc[2], fc[1]], [fc[0], fc[3], fc[2]]]
		for tr: Array in tris:
			# both windings, so the roof shows from every side without a two-sided material
			for vtx: Vector3 in tr:
				rs.set_normal(n)
				rs.add_vertex(vtx)
			for q in [2, 1, 0]:
				rs.set_normal(n)
				rs.add_vertex(tr[q])
	var ra := rs.commit_to_arrays()
	am.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, ra)
	am.surface_set_material(1, roof)
	return am
