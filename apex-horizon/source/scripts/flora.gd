class_name Flora
extends Node3D
## Plants and boulders of the rebuilt circuits. Placement comes from tools/world2/scatter.py (data/world/<id>_flora.*),
## meshes from tools/world2/plants.py: twig cards near by, one turned picture per plant far away.

static var _index := {}
static var _mesh := {}
static var _mat := {}
static var _quad: Mesh

# kind: [distance of the change to the far picture, end of view, casts shadows]
const VIEW := {"tuft": [0.0, 75.0, false], "fern": [70.0, 170.0, false], "shrub": [45.0, 260.0, true], "tree": [85.0, 6000.0, true], "bush": [60.0, 1400.0, true], "rock": [0.0, 700.0, true], "log": [0.0, 260.0, true], "pebble": [0.0, 60.0, false]}
static func kind(a: String) -> String:
	if a.begins_with("tuft"): return "tuft"
	if a.begins_with("fern"): return "fern"
	if a.begins_with("boulder") or a.begins_with("slab") or a.begins_with("snow"): return "rock"
	if a.begins_with("stone") and not a.begins_with("stonepine"): return "pebble"
	if a.split("_")[0] in ["log", "stump", "roots", "sticks"]: return "log"
	if a.split("_")[0] in ["burch", "juniper"]: return "bush"
	if a.split("_")[0] in ["lucida", "shrub2", "rooibos", "didelta"]: return "shrub"
	return "tree"

static func index() -> Dictionary:
	if _index.is_empty():
		_index = JSON.parse_string(FileAccess.get_file_as_string("res://assets/flora/index.json"))
	return _index

static func mesh(a: String) -> Mesh:
	if kind(a) in ["rock", "pebble"]:
		return Roadside.prop(a)
	if not _mesh.has(a):
		_mesh[a] = load("res://assets/flora/%s.res" % a)
	return _mesh[a]

var t: Track
func leaf_mat(a: String, tint: Color) -> ShaderMaterial:
	var key := "leaf_%s_%s" % [t.biome, a]
	if a.begins_with("tuft_dry"): tint = Color(0.74, 0.68, 0.56)
	if a.begins_with("palm"): tint = Color(0.74, 0.79, 0.66)
	if t.biome == "forest": tint = _forest_tint(a)
	if t.biome == "canyon": tint = _desert_tint(a)
	if t.biome != "forest" and a.begins_with("tuft_green"): tint = tint * 0.69 # the grass pictures hold no baked shade
	if not _mat.has(key):
		var m := Mats.shader("res://shaders/leaf2.gdshader")
		if _needles(a): m.set_shader_parameter("translucent", 0.13); m.set_shader_parameter("warm", 0.2); m.set_shader_parameter("crisp", 1.0)
		if a.begins_with("palm"): m.set_shader_parameter("translucent", 0.2); m.set_shader_parameter("warm", 0.35)
		m.set_shader_parameter("alb", Mats.tex("res://assets/flora/%s_a.webp" % a)); m.set_shader_parameter("nrm", Mats.tex("res://assets/flora/%s_n.webp" % a))
		m.set_shader_parameter("tint", Vector3(tint.r, tint.g, tint.b))
		m.set_shader_parameter("sway", 0.05 if a.begins_with("tuft") else (0.16 if kind(a) == "tree" else 0.06))
		_mat[key] = m
	return _mat[key]

static func _needles(a: String) -> bool:
	return a.begins_with("fir") or a.begins_with("pine") or a.begins_with("redwood") or a.begins_with("cypress") or a.begins_with("stonepine") or a.begins_with("juniper")

## desert: olive juniper, grey sage, straw grass; nothing is lush
static func _desert_tint(a: String) -> Color:
	if a.begins_with("tuft"): return Color(0.80, 0.70, 0.54)
	if a.begins_with("burch") or a.begins_with("juniper"): return Color(0.92, 0.78, 0.62)
	return Color(1.28, 1.02, 0.98)

## redwood country is dark and cool: blue-green needles, softer green only near the ground
static func _forest_tint(a: String) -> Color:
	if a.begins_with("redwood"): return Color(0.34, 0.44, 0.40)
	if _needles(a): return Color(0.34, 0.46, 0.42)
	if a.begins_with("tuft"): return Color(0.5, 0.52, 0.4)
	return Color(0.52, 0.62, 0.45)

func far_mat(a: String, tint: Color, joined := false) -> ShaderMaterial:
	var key := "far_%s_%s%s" % [t.biome, a, "_j" if joined else ""]
	if t.biome == "forest": tint = _forest_tint(a)
	if t.biome == "canyon": tint = _desert_tint(a)
	if a.begins_with("palm"): tint = Color(0.60, 0.63, 0.55)
	if not _mat.has(key):
		var m := Mats.shader("res://shaders/imp2.gdshader"); var e: Dictionary = index()[a]
		m.set_shader_parameter("alb", Mats.tex("res://assets/flora/%s_imp_a.webp" % a)); m.set_shader_parameter("nrm", Mats.tex("res://assets/flora/%s_imp_n.webp" % a))
		m.set_shader_parameter("size", Vector2(float(e["rad"]), float(e["hgt"]))); m.set_shader_parameter("tint", Vector3(tint.r, tint.g, tint.b)); m.set_shader_parameter("warm", 0.2 if _needles(a) else 1.0); m.set_shader_parameter("crisp", 1.0 if _needles(a) else 0.0)
		_mat[key] = m
	return _mat[key]

static func wood_mat(nm: String) -> StandardMaterial3D:
	if not _mat.has(nm):
		var m := StandardMaterial3D.new(); m.albedo_texture = Mats.tex("res://assets/flora/%s_a.jpg" % nm); m.normal_enabled = true; m.normal_texture = Mats.tex("res://assets/flora/%s_n.jpg" % nm); m.roughness = 0.95; m.metallic_specular = 0.2; m.vertex_color_use_as_albedo = nm.get_slice("_", 0) in ["log", "stump", "roots", "sticks"]
		_mat[nm] = m
	return _mat[nm]

const TINT := {"canyon": Color(1.35, 1.3, 1.12), "coast": Color(1.0, 1.17, 0.88), "alpine": Color(0.5, 0.62, 0.54), "forest": Color(0.6, 0.74, 0.57), "city": Color(0.9, 1.08, 0.75)}

func build(track: Track) -> void:
	t = track
	var base := "res://data/world/%s_flora" % t.td.id
	if not FileAccess.file_exists(base + ".json"):
		return
	if _quad == null:
		var qm := QuadMesh.new(); qm.size = Vector2(2, 1); qm.center_offset = Vector3(0, 0.5, 0); _quad = qm
	var idx: Array = JSON.parse_string(FileAccess.get_file_as_string(base + ".json"))
	var f := FileAccess.open(base + ".bin", FileAccess.READ)
	var tint: Color = TINT[t.biome]
	var land := Mats.land(t.biome)
	var mats_done := {}
	var q := t.quality
	var vs: float = [0.4, 0.65, 0.85, 1.1][clampi(q, 0, 3)] * (0.6 if Game.is_mobile else 1.0)
	for e: Array in idx:
		var a := str(e[1]); var k := kind(a); var n := int(e[2])
		var v: Array = VIEW[k]
		f.seek(int(e[3]))
		var raw := f.get_buffer(int(e[4]))
		var buf := (raw if raw.size() == n * 64 else raw.decompress(n * 64, FileAccess.COMPRESSION_DEFLATE)).to_float32_array()
		var c := Vector3(e[5], e[6], e[7])
		var mark := int(e[8]) if e.size() > 8 else -1 # the browser's list has pictures and shapes in rows of their own (tools/web/squeeze.py)
		var far_only := mark == 1 if mark >= 0 else c.distance_to(t.td.pts[_near(c)]) > 420.0
		if k == "rock" and n > 0:
			var big := absf(buf[15]) # scale of the first block: pebbles share one chunk size
			if big < 0.3: k = "pebble"; v = VIEW[k]
		if (q <= 0 or Game.is_mobile) and k in ["tuft", "pebble"]:
			continue
		var far_view: float = v[1] if k == "tree" else v[1] * vs # trees never vanish, they only turn into pictures sooner
		var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.use_custom_data = true
		if mark < 2 and (not far_only or k == "rock"):
			mm.mesh = mesh(a); mm.instance_count = n; mm.buffer = buf
			var mi := MultiMeshInstance3D.new(); mi.multimesh = mm; mi.position = c
			if k in ["rock", "pebble"]:
				mi.material_override = land
			elif not mats_done.has(a):
				mats_done[a] = true
				var ms: Array = index()[a]["mats"]
				for s in ms.size():
					var m: Material = leaf_mat(a, tint) if str(ms[s]) == "leaf" else wood_mat(str(ms[s]))
					mm.mesh.surface_set_material(s, m)
					if m is ShaderMaterial:
						t.wet_mats.append(m); t.snow_mats.append(m)
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if v[2] and not (Game.web and a.begins_with("sticks")) else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			var e0: float = v[0] if v[0] > 0.0 else v[1]
			mi.visibility_range_end = e0 * vs; mi.visibility_range_end_margin = e0 * 0.12
			mi.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF if k != "rock" else GeometryInstance3D.VISIBILITY_RANGE_FADE_DISABLED
			add_child(mi)
		if v[0] > 0.0 and mark != 0:
			var m2 := MultiMesh.new(); m2.transform_format = MultiMesh.TRANSFORM_3D; m2.use_custom_data = true; m2.mesh = _quad; m2.instance_count = n; m2.buffer = buf
			var fi := MultiMeshInstance3D.new(); fi.multimesh = m2; fi.position = c
			var fm := far_mat(a, tint, mark == 2)
			if not mats_done.has(fm):
				mats_done[fm] = true; t.wet_mats.append(fm); t.snow_mats.append(fm)
			fi.material_override = fm
			fi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			var h := float(index()[a]["hgt"]) * 1.6
			fi.extra_cull_margin = h
			if mark == 2:
				fm.set_shader_parameter("show_from", v[0] * vs * 0.9 - 3.0); fm.set_shader_parameter("show_to", far_view)
			elif not far_only:
				fi.visibility_range_begin = v[0] * vs; fi.visibility_range_begin_margin = v[0] * 0.12
			fi.visibility_range_end = far_view + (190.0 if mark == 2 else 0.0)
			fi.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_DISABLED
			add_child(fi)

func _near(c: Vector3) -> int:
	var b := 0; var bd := INF
	for i in range(0, t.td.n, 24):
		var d := c.distance_squared_to(t.td.pts[i])
		if d < bd: bd = d; b = i
	return b
