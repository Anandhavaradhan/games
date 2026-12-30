class_name CityKit
extends Node3D
## Neo-Harbor's skyline, port and marina: modelled pieces (tools/world2/citykit.py) placed on the map's old layout.

static var _parts := {}   # piece -> [[material, mesh], ...]
static var _dim := {}
static var _mat := {}
var track: Track
var bag := {}             # [piece, chunk] -> [[transform, custom], ...]
var rng := RandomNumberGenerator.new()
const CH := 420.0
static var _pool := {}   # tall | mid | low | far | tree -> buildings of towers.py

static func _load() -> void:
	if not _parts.is_empty():
		return
	var root: Node = (load("res://data/world/city_kit.scn") as PackedScene).instantiate()
	for c: MeshInstance3D in root.get_children():
		var a := str(c.name).split("__")
		if not _parts.has(a[0]): _parts[a[0]] = []
		_parts[a[0]].append([a[1], c.mesh, c.position])
	root.free()
	var js: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://data/world/city_kit.json"))
	for k: String in js: _dim[k] = Vector3(js[k]["dim"][0], js[k]["dim"][1], js[k]["dim"][2])
	# stands, fans, boats, parked cars and tents (tools/world2/photocity.py)
	root = (load("res://data/world/city_kit2.scn") as PackedScene).instantiate()
	for c: MeshInstance3D in root.get_children():
		var a := str(c.name).split("__")
		if not _parts.has(a[0]): _parts[a[0]] = []
		_parts[a[0]].append([a[1], c.mesh, c.position])
	root.free()
	var j2: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://data/world/city_kit2.json"))
	for k: String in j2["blocks"]:
		var b: Dictionary = j2["blocks"][k]; _dim[k] = Vector3(b["dim"][0], b["dim"][1], b["dim"][2])
	# the city's buildings (tools/world2/towers.py): one material, one sheet of fronts
	root = (load("res://data/world/city_kit3.scn") as PackedScene).instantiate()
	for c: MeshInstance3D in root.get_children():
		var a := str(c.name).split("__"); _parts[a[0]] = [[a[1], c.mesh, c.position]]
	root.free()
	_town = JSON.parse_string(FileAccess.get_file_as_string("res://data/world/city_kit3.json"))
	for k: String in _town["blocks"]:
		var b: Dictionary = _town["blocks"][k]; _dim[k] = Vector3(b["dim"][0], b["dim"][1], b["dim"][2]); var pn := str(b["pool"])
		if not _pool.has(pn): _pool[pn] = []
		_pool[pn].append(k)
static var _town := {}

func _city_mat() -> Material:
	var m := Mats.shader("res://shaders/city.gdshader"); var fa := PackedVector4Array(); var fb := PackedVector4Array(); fa.resize(32); fb.resize(32); var i := 0
	for l: Dictionary in _town["layers"]:
		fa[i] = Vector4(l["cells"][0], l["cells"][1], l["lit"], l["depth"]); fb[i] = Vector4(l["m"][0], l["m"][1], 0, 0); i += 1
	fa[30] = Vector4(1, 1, 0, 0); fb[30] = Vector4(1, 1, 0, 0)
	m.set_shader_parameter("fa", fa); m.set_shader_parameter("fb", fb); m.set_shader_parameter("fronts", load("res://assets/city/fronts.png")); m.set_shader_parameter("skyline", Mats.tex("res://assets/city/skyline.png")); m.set_shader_parameter("macro", Mats.noise_tex())
	track.lamp_mats.append(m); track.wet_mats.append(m); track.front_mats.append(m)
	return m

## stands, boats, parked cars and their people (tools/world2/photocity.py)
func _front_mat(nm: String) -> Material:
	if nm == "trim":
		var q := Mats.shader("res://shaders/trim.gdshader"); q.set_shader_parameter("macro", Mats.noise_tex()); track.wet_mats.append(q); return q
	if nm == "boat":
		var bt := Mats.shader("res://shaders/boat.gdshader"); bt.set_shader_parameter("macro", Mats.noise_tex()); track.lamp_mats.append(bt); return bt
	if nm == "parked" or nm == "white":
		var pk := Mats.shader("res://shaders/parked.gdshader"); pk.set_shader_parameter("macro", Mats.noise_tex()); pk.set_shader_parameter("white", 1.0 if nm == "white" else 0.0); track.wet_mats.append(pk); return pk
	if nm == "crowd":
		var c := Mats.shader("res://shaders/crowd.gdshader"); c.set_shader_parameter("alb", Mats.tex("res://assets/city/crowd.png")); track.lamp_mats.append(c); return c
	return null

func mat(nm: String) -> Material:
	if _mat.has(nm): return _mat[nm]
	var m: Material
	if nm == "city":
		m = _city_mat(); _mat[nm] = m
		return m
	if nm.begins_with("ph_") or nm.begins_with("px_"):
		m = _front_mat(nm.trim_prefix("ph_")); _mat[nm] = m
		return m
	match nm:
		"glass", "glasslow", "window", "lobby":
			var g := Mats.shader("res://shaders/glass2.gdshader")
			var P: Dictionary = {"glass": {"pane": Vector2(1.55, 4.0), "coat": 0.66, "blinds": 0.22}, "glasslow": {"pane": Vector2(1.5, 3.2), "coat": 0.38, "blinds": 0.45, "mirror": Color(0.55, 0.62, 0.64), "frame_col": Color(0.75, 0.76, 0.76)},
				"window": {"pane": Vector2(1.45, 3.6), "frame": Vector2(0.05, 0.07), "coat": 0.42, "blinds": 0.5, "frame_col": Color(0.3, 0.31, 0.32)}, "lobby": {"pane": Vector2(2.6, 5.0), "coat": 0.3, "blinds": 0.05, "room": 9.0, "lit_share": 0.8, "frame_col": Color(0.2, 0.2, 0.21)}}[nm]
			for k: String in P: g.set_shader_parameter(k, P[k])
			track.lamp_mats.append(g); m = g
		"tint": m = Mats.flat(Color(0.015, 0.018, 0.022), 0.06); (m as StandardMaterial3D).metallic_specular = 0.9
		"rail": m = Mats.flat(Color(0.42, 0.5, 0.52), 0.12, 0.3)
		"dark": m = Mats.flat(Color(0.09, 0.092, 0.095), 0.55, 0.5)
		"seat": m = Mats.flat(Color(0.12, 0.2, 0.36), 0.55)
		"seat2": m = Mats.flat(Color(0.68, 0.62, 0.52), 0.8)
		"sailcover": m = Mats.flat(Color(0.05, 0.1, 0.24), 0.85)
		"hair", "skin", "jeans": # every spectator gets their own tones, drawn from the shirt colour
			var c2 := ShaderMaterial.new(); var sh2 := Shader.new(); var e: String = {"hair": "mix(vec3(0.02,0.013,0.01), vec3(0.17,0.10,0.05), k*k*k)", "skin": "mix(vec3(0.56,0.36,0.26), vec3(0.13,0.065,0.04), k)", "jeans": "mix(vec3(0.03,0.045,0.09), vec3(0.22,0.19,0.15), k*k)"}[nm]
			sh2.code = "shader_type spatial; varying flat float k; void vertex(){ k = fract(dot(INSTANCE_CUSTOM.rgb, vec3(%s))); } void fragment(){ ALBEDO = %s; ROUGHNESS = 0.8; SPECULAR = 0.3; }" % [{"hair": "31.7, 17.3, 53.1", "skin": "13.7, 41.3, 23.9", "jeans": "71.3, 11.9, 37.7"}[nm], e]; c2.shader = sh2; m = c2
		"deck": m = Mats.flat(Color(0.46, 0.33, 0.2), 0.7)
		"deck2": m = Mats.flat(Color(0.2, 0.13, 0.11), 0.8)
		"hullred": m = Mats.flat(Color(0.05, 0.075, 0.12), 0.5)
		"iron": m = Mats.flat(Color(0.03, 0.03, 0.032), 0.5, 0.6)
		"sail": m = Mats.flat(Color(0.93, 0.92, 0.88), 0.85); (m as StandardMaterial3D).backlight_enabled = true; (m as StandardMaterial3D).backlight = Color(0.45, 0.44, 0.4)
		"crowd":
			var c := ShaderMaterial.new(); var sh := Shader.new(); sh.code = "shader_type spatial; varying vec3 c; void vertex(){ c = INSTANCE_CUSTOM.rgb; } void fragment(){ ALBEDO = c; ROUGHNESS = 0.9; }"; c.shader = sh; m = c
		_:
			var s := Mats.shader("res://shaders/struct2.gdshader")
			var P: Dictionary = {
				"stone": {"t": "plaster", "scale": Vector2(6, 6), "tint": Color(0.92, 0.9, 0.85), "stains": 0.25, "bump": 0.5}, "tan": {"t": "plaster", "scale": Vector2(6, 6), "tint": Color(0.80, 0.71, 0.60), "stains": 0.3, "bump": 0.5},
				"white": {"t": "", "tint": Color(0.88, 0.88, 0.86), "rough": 0.55, "stains": 0.2}, "metal": {"t": "", "tint": Color(0.6, 0.62, 0.64), "rough": 0.42, "metal": 0.6, "stains": 0.15}, "panel": {"t": "", "tint": Color(0.6, 0.61, 0.62), "rough": 0.6, "stains": 0.45},
				"roof": {"t": "board", "scale": Vector2(8, 8), "tint": Color(0.62, 0.61, 0.6)}, "plaster": {"t": "plaster", "scale": Vector2(4, 4), "tint": Color(1.05, 0.82, 0.56), "stains": 0.5}, "plasterw": {"t": "plaster", "scale": Vector2(4, 4), "tint": Color(1.15, 1.1, 1.02), "stains": 0.45},
				"rooftile": {"t": "rooftile", "scale": Vector2(3.2, 3.2), "use_uv": true, "rough": 0.85, "stains": 0.2}, "corrug": {"t": "corrug", "scale": Vector2(3.0, 3.0), "tint": Color(0.92, 0.97, 1.0), "rough": 0.5, "stains": 0.65, "bump": 1.6}, "planks": {"t": "planks", "scale": Vector2(2, 2), "tint": Color(1.5, 1.45, 1.35)},
				"plaster0": {"t": "plaster", "scale": Vector2(3.4, 3.4), "tint": Color(1.12, 1.06, 0.95), "stains": 0.4}, "plaster1": {"t": "plaster", "scale": Vector2(3.4, 3.4), "tint": Color(1.05, 0.86, 0.6), "stains": 0.45},
				"plaster2": {"t": "plaster", "scale": Vector2(3.4, 3.4), "tint": Color(1.02, 0.76, 0.6), "stains": 0.45}, "plaster3": {"t": "plaster", "scale": Vector2(3.4, 3.4), "tint": Color(1.22, 1.2, 1.15), "stains": 0.35},
				"shutg": {"t": "", "tint": Color(0.09, 0.19, 0.13), "rough": 0.7, "stains": 0.3}, "shutb": {"t": "", "tint": Color(0.24, 0.33, 0.38), "rough": 0.7, "stains": 0.3}, "sill": {"t": "plaster", "scale": Vector2(2, 2), "tint": Color(0.92, 0.87, 0.78), "stains": 0.3},
				"tilefloor": {"t": "tiles", "scale": Vector2(1.6, 1.6), "tint": Color(0.9, 0.6, 0.42), "rough": 0.8}, "ridge": {"t": "", "tint": Color(0.5, 0.25, 0.15), "rough": 0.9}, "rubble": {"t": "ashlar", "scale": Vector2(2.6, 2.6), "tint": Color(1.62, 1.5, 1.32), "stains": 0.35, "bump": 1.5},
				"crane": {"t": "", "tint": Color(0.28, 0.42, 0.56), "rough": 0.55, "stains": 0.4, "rusty": 0.15}}.get(nm, {"t": "plaster"})
			for k: String in P:
				if k != "t": s.set_shader_parameter(k, P[k])
			s.set_shader_parameter("macro", Mats.noise_tex()); s.set_shader_parameter("rust", Mats.tex("res://assets/world/rust_a.jpg"))
			if P["t"] != "": s.set_shader_parameter("alb", Mats.tex("res://assets/world/%s_a.jpg" % P["t"])); s.set_shader_parameter("nrm", Mats.tex("res://assets/world/%s_n.jpg" % P["t"]))
			track.wet_mats.append(s); track.snow_mats.append(s); m = s
	_mat[nm] = m
	return m

func _pick(h: float) -> Array:
	var nm := "tall" if h > 85.0 else ("mid" if h > 26.0 else "low")
	return _pool[nm]

func put(piece: String, x: Transform3D, cd := Color(-1, 0, 0, 0)) -> void:
	if not _parts.has(piece): return
	var key := [piece, int(floor(x.origin.x / CH)), int(floor(x.origin.z / CH))]
	if not bag.has(key): bag[key] = []
	bag[key].append([x, cd if cd.r >= 0.0 else Color(rng.randf(), rng.randf(), 0, 0)])

func flush(vis := {}) -> void:
	for key: Array in bag:
		var it: Array = bag[key]; var c := Vector3.ZERO
		for q in it: c += (q[0] as Transform3D).origin
		c /= it.size()
		for p in _parts[key[0]]:
			var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.use_custom_data = true; mm.mesh = p[1]; mm.instance_count = it.size()
			for k in it.size():
				var x: Transform3D = it[k][0]; x.origin -= c; mm.set_instance_transform(k, x * Transform3D(Basis(), p[2])); mm.set_instance_custom_data(k, it[k][1])
			var mi := MultiMeshInstance3D.new(); mi.multimesh = mm; mi.material_override = mat(p[0]); mi.position = c; mi.name = "%s_%s_%d_%d" % [key[0], p[0], key[1], key[2]]
			if vis.has(key[0]): mi.visibility_range_end = float(vis[key[0]])
			mi.lod_bias = 1.6
			add_child(mi)
	bag.clear()

## Costa Serpente: the village above the chicane, villas along the capes, sails and motor yachts on the water
func build_coast(t: Track) -> void:
	track = t; rng.seed = 91; _mat.clear(); _load()
	for v: Array in JSON.parse_string(FileAccess.get_file_as_string("res://data/world/%s_village.json" % t.td.id)):
		put(str(v[0]), Transform3D(Basis(Vector3.UP, float(v[4])) * Basis.from_scale(Vector3.ONE * float(v[5])), Vector3(float(v[1]), float(v[2]), float(v[3]))))
	var water := float(t.td.world.get("water", 0.0)); var wm := _wake_mat(); var n := 0; var pts: Array = []
	for tries in 900:
		if n >= 58: break
		var i := rng.randi() % t.td.n; var side := 1.0 if rng.randf() < 0.5 else -1.0; var far := rng.randf_range(90.0, 900.0); var p: Vector3 = t.td.pts[i] + t.td.right[i] * side * far
		var ok := true
		for a in 6: ok = ok and t.td.height_at(p.x + cos(a * 1.05) * 26.0, p.z + sin(a * 1.05) * 26.0) < water - 2.0
		for q: Vector3 in pts: ok = ok and q.distance_to(p) > 45.0
		if not ok: continue
		pts.append(p); n += 1; var u := rng.randf(); var yaw := rng.randf() * TAU; var moving := false; var nm := "sail1" if u < 0.42 else ("yacht0" if u < 0.6 else ("cruiser" if u < 0.82 else "sail0")); var s := rng.randf_range(0.9, 1.5 if nm == "yacht0" else 1.15)
		var b := Basis(Vector3.UP, yaw) * Basis(Vector3.RIGHT, 0.16 if nm == "sail1" else 0.0); put(nm, Transform3D(b * Basis.from_scale(Vector3.ONE * s), Vector3(p.x, water - 0.05, p.z)))
		moving = nm == "sail1" or (nm == "cruiser" and rng.randf() < 0.75) or (nm == "yacht0" and rng.randf() < 0.4)
		if moving:
			var L := 150.0 if nm == "cruiser" else (210.0 if nm == "yacht0" else 46.0); var w := 26.0 if nm != "sail1" else 9.0; var q := PlaneMesh.new(); q.size = Vector2(L, w); q.subdivide_width = 8
			var mi := MeshInstance3D.new(); mi.mesh = q; mi.material_override = wm; mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; mi.transform = Transform3D(Basis(Vector3.UP, yaw), Vector3(p.x, water + 0.14, p.z) - Basis(Vector3.UP, yaw).x * (L * 0.5 - 4.0)); add_child(mi)
	flush({"cruiser": 1500.0, "villa0": 2600.0, "villa1": 2600.0, "villa2": 2600.0, "villa3": 2600.0, "villa4": 2600.0})

func _wake_mat() -> ShaderMaterial:
	var sh := Shader.new(); sh.code = """shader_type spatial; render_mode blend_mix, cull_disabled, depth_draw_never;
uniform sampler2D wave : filter_linear_mipmap, repeat_enable;
void fragment() { float t = 1.0 - UV.x; float y = abs(UV.y - 0.5) * 2.0; float arm = t * 0.92 + 0.05; float n = texture(wave, vec2(UV.x * 6.0 + TIME * 0.02, UV.y * 1.5)).r; float n2 = texture(wave, vec2(UV.x * 17.0, UV.y * 4.0 - TIME * 0.05)).r;
	float a = smoothstep(0.10 + 0.05 * t, 0.0, abs(y - arm)) * (1.0 - t) * 0.8 + smoothstep(0.22 + t * 0.12, 0.0, y) * pow(1.0 - t, 1.6);
	ALBEDO = vec3(0.86, 0.9, 0.92); ROUGHNESS = 0.8; ALPHA = clamp(a * smoothstep(0.32, 0.62, n * 0.6 + n2 * 0.5 + 0.25 * (1.0 - t)), 0.0, 0.92) * smoothstep(0.0, 0.03, t); }"""
	var m := ShaderMaterial.new(); m.shader = sh; m.set_shader_parameter("wave", Mats.noise_tex()); m.render_priority = 112
	return m

func build(t: Track) -> void:
	track = t; rng.seed = 77; _mat.clear(); _load()
	var sc: Dictionary = t.td.world["scenery"]; var water := float(t.td.world.get("water", 0.0))
	for typ: String in ["building", "tower"]:
		for it: Array in sc.get(typ, []):
			var s := Vector3(float(it[4]), float(it[5]), float(it[6]))
			var p := Vector3(float(it[0]), float(it[1]), float(it[2]))
			var g := t.td.height_at(p.x, p.z)
			if (p.z < -280.0 and p.x > -90.0 and p.x < 1140.0) or Rect2(1190, -400, 460, 800).has_point(Vector2(p.x, p.z)) or Rect2(530, 60, 360, 350).has_point(Vector2(p.x, p.z)) or Rect2(-20, 80, 235, 185).has_point(Vector2(p.x, p.z)): continue
			if absf(p.x) < 1700.0 and absf(p.z) < 1700.0 and g > water: p.y = g - 0.3
			else: p.y = maxf(p.y, water + 1.5)
			if it.size() > 8 and int(it[8]) == 1:
				_fit("ware", p, float(it[3]), s); continue
			_plot(_pick(s.y), p, float(it[3]), s)
	_district(); _port(water); _marina(water); _stands(); _fans(); _paddock(); _lay_streets(); _sprawl()
	if OS.has_environment("CITY_DUMP"): _dump()
	flush({"pontoon": 1500.0, "cruiser": 900.0, "sportboat": 1100.0, "hatch": 420.0, "suv": 420.0, "saloon": 420.0, "van": 420.0, "tent": 900.0, "lorry": 1200.0})

## the town across the bay and up the hills (tools/world2/sprawl.py): thousands of small houses and tree crowns, one mesh of each kind per quarter of the horizon
func _sprawl() -> void:
	var f := "res://data/world/%s_sprawl.json" % track.td.id
	if not FileAccess.file_exists(f): return
	var j: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(f))
	for nm: String in j:
		if not _parts.has(nm): continue
		var a: Array = j[nm]; var by := {}
		for i in range(0, a.size(), 5):
			var q := int(floor(atan2(float(a[i + 2]), float(a[i]) - 350.0) / (PI / 3.0))); if not by.has(q): by[q] = []
			by[q].append(Transform3D(Basis(Vector3.UP, float(a[i + 3])) * Basis.from_scale(Vector3.ONE * float(a[i + 4])), Vector3(float(a[i]), float(a[i + 1]), float(a[i + 2]))))
		for q: int in by:
			var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.use_custom_data = true; mm.mesh = _parts[nm][0][1]; mm.instance_count = by[q].size(); var o := Transform3D(Basis(), _parts[nm][0][2])
			for k in mm.instance_count: mm.set_instance_transform(k, (by[q][k] as Transform3D) * o); mm.set_instance_custom_data(k, Color(rng.randf(), rng.randf(), 0, 0))
			var mi := MultiMeshInstance3D.new(); mi.multimesh = mm; mi.material_override = mat("city"); mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; mi.name = "sprawl_%s_%d" % [nm, q]; add_child(mi)

## where every building stands, for tools/world2/sunbake.py
func _dump() -> void:
	var L := []
	for key: Array in bag:
		if not _town["blocks"].has(key[0]): continue
		for q: Array in bag[key]: var x: Transform3D = q[0]; L.append([key[0], x.origin.x, x.origin.y, x.origin.z, x.basis.x.x, x.basis.x.z, x.basis.z.x, x.basis.z.z, x.basis.y.y])
	var f := FileAccess.open(OS.get_environment("CITY_DUMP"), FileAccess.WRITE); f.store_string(JSON.stringify(L)); f.close()

## a building that suits this plot, scaled to it
## the towers that close the main straight and stand behind the marina are chosen by hand: plot (x, z in metres) -> building
const SEEN := {"1319,-60": "sail", "1350,-8": "taper", "1320,-8": "w_glass1", "1319,62": "w_white1", "1350,62": "granite", "1313,-130": "w_teal1", "1352,184": "teal",
	"264,-439": "drum", "299,-469": "precast", "316,-439": "gonflats", "369,-469": "sail", "414,-439": "granite", "444,-439": "w_teal1", "446,-517": "black1", "483,-439": "notch", "517,-439": "taper", "569,-439": "w_white1", "678,-439": "deco", "724,-439": "w_glass1"}
func _plot(pool: Array, p: Vector3, yaw: float, s: Vector3) -> void:
	var best := ""; var bs := 1e9
	var by_hand := str(SEEN.get("%d,%d" % [roundi(p.x), roundi(p.z)], ""))
	for k in 9:
		var nm: String = pool[rng.randi() % pool.size()]; var d: Vector3 = _dim[nm]
		var e := maxf(absf(log(s.y / d.y)) - 0.15, 0.0) + 0.4 * absf(log((s.x * s.z) / (d.x * d.z))) + rng.randf() * 0.3 + 0.22 * float(_used.get(nm, 0))
		if e < bs: bs = e; best = nm
	if _parts.has(by_hand): best = by_hand
	for k: String in _used: _used[k] = float(_used[k]) * 0.8 # what stands next door is not built again so soon
	_used[best] = float(_used.get(best, 0)) + 1.0; _fit(best, p, yaw, s)
var _used := {}
var _line := PackedVector2Array()
## metres to the middle of the track, to within a few
func _away(x: float, z: float) -> float:
	if _line.is_empty():
		for i in range(0, track.td.n, 8): _line.append(Vector2(track.td.pts[i].x, track.td.pts[i].z))
	var b := 1e12; var q := Vector2(x, z)
	for p in _line: b = minf(b, p.distance_squared_to(q))
	return sqrt(b)
var _streets: Array = [] # [from, to, half width, is a street]

## city blocks: rows of buildings shoulder to shoulder with streets between them. area in metres, size of one block, street width, height(x, z)
func _quarter(area: Rect2, block: Vector2, street: float, height: Callable, clear := 34.0, lo := 0.3, hi := 14.0) -> void:
	var z := area.position.y
	while z + block.y <= area.end.y + 1.0:
		var x := area.position.x
		while x + block.x <= area.end.x + 1.0:
			var rows := 2 if block.y > 46.0 else 1; var dz := block.y / rows
			for r in rows:
				var q := x
				while q < x + block.x - 14.0:
					var c := Vector3(q + 14.0, 0, z + dz * (r + 0.5)); var h: float = height.call(c.x, c.z)
					var w := minf(rng.randf_range(26.0, 46.0) if h > 30.0 else rng.randf_range(20.0, 40.0), x + block.x - q); c.x = q + w * 0.5; q += w + (0.6 if rng.randf() < 0.55 else rng.randf_range(4.0, 11.0))
					var ok := true
					for e: Vector2 in [Vector2(-1, -1), Vector2(1, -1), Vector2(-1, 1), Vector2(1, 1), Vector2.ZERO]:
						var px := c.x + e.x * w * 0.5; var pz := c.z + e.y * dz * 0.5; var g := track.td.height_at(px, pz)
						if g < lo or g > hi or _away(px, pz) < clear: ok = false
					if not ok or rng.randf() < 0.05: continue
					_plot(_pick(h), Vector3(c.x, track.td.height_at(c.x, c.z) - 0.2, c.z), (PI if r == 0 else 0.0), Vector3(w, h, dz - rng.randf_range(0.0, 3.0)))
			_streets.append([Vector3(x + block.x + street * 0.5, 0, z - street * 0.5), Vector3(x + block.x + street * 0.5, 0, z + block.y + street * 0.5), street * 0.5 - 2.6, true])
			x += block.x + street
		_streets.append([Vector3(area.position.x, 0, z - street * 0.5), Vector3(area.end.x, 0, z - street * 0.5), street * 0.5 - 2.6, true])
		z += block.y + street

## tarmac laid a hand above the paving, following the ground, with parking bays along the kerbs
func _lay_streets() -> void:
	if _streets.is_empty(): return
	var V := PackedVector3Array(); var N := PackedVector3Array(); var U := PackedVector2Array(); var C := PackedColorArray(); var I := PackedInt32Array(); var lift := 0.07
	for s: Array in _streets:
		var a: Vector3 = s[0]; var b: Vector3 = s[1]; var d := (b - a).normalized(); var r := Vector3(-d.z, 0, d.x); var L := a.distance_to(b); var n := maxi(1, int(L / 9.0)); var hw: float = s[2]; var last := -1; lift += 0.0007
		for k in n + 1:
			var p := a.lerp(b, float(k) / n); var g := track.td.height_at(p.x, p.z)
			if g < 0.3 or g > 14.0 or _away(p.x, p.z) < 13.0 + hw: last = -1; continue
			var i := V.size()
			for e: float in [-1.0, 1.0]:
				var q := p + r * e * hw; V.append(Vector3(q.x, maxf(track.td.height_at(q.x, q.z), g) + lift, q.z)); N.append(Vector3.UP); U.append(Vector2(e * hw, L * k / n)); C.append(Color(hw / 20.0, 1.0 if s[3] else 0.0, 0))
			if last >= 0: I.append_array(PackedInt32Array([last, i, last + 1, last + 1, i, i + 1]))
			last = i
	if I.is_empty(): return
	var arr := []; arr.resize(Mesh.ARRAY_MAX); arr[Mesh.ARRAY_VERTEX] = V; arr[Mesh.ARRAY_NORMAL] = N; arr[Mesh.ARRAY_TEX_UV] = U; arr[Mesh.ARRAY_COLOR] = C; arr[Mesh.ARRAY_INDEX] = I
	var st := SurfaceTool.new(); st.create_from_arrays(arr); st.generate_tangents()
	var m := Mats.shader("res://shaders/street.gdshader"); m.set_shader_parameter("alb", Mats.tex("res://assets/world/asphalt_a.jpg")); m.set_shader_parameter("nrm", Mats.tex("res://assets/world/asphalt_n.jpg")); m.set_shader_parameter("macro", Mats.noise_tex()); track.wet_mats.append(m)
	var mi := MeshInstance3D.new(); mi.mesh = st.commit(); mi.material_override = m; mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; mi.name = "streets"; add_child(mi)

## the city round the harbour: towers behind the promenade to the north, more at the end of the long straight, lower blocks behind the paddock
func _district() -> void:
	_quarter(Rect2(-64, -352, 1200, 62), Vector2(136, 26), 18.0, func(_x: float, _z: float) -> float: return rng.randf_range(17.0, 30.0))
	_quarter(Rect2(-64, -640, 1200, 270), Vector2(136, 60), 18.0, func(x: float, z: float) -> float:
		var c := exp(-pow((x - 520.0) / 330.0, 2.0)); return rng.randf_range(26.0, 60.0) + c * pow(rng.randf(), 0.7) * (120.0 if z > -430.0 else 205.0))
	_quarter(Rect2(1222, -330, 400, 720), Vector2(60, 104), 18.0, func(x: float, z: float) -> float:
		var c := exp(-pow((z - 10.0) / 230.0, 2.0)); return (rng.randf_range(20.0, 44.0) if x < 1290.0 else rng.randf_range(30.0, 70.0) + c * pow(rng.randf(), 0.7) * 170.0))
	_quarter(Rect2(548, 124, 320, 270), Vector2(92, 52), 16.0, func(_x: float, z: float) -> float: return rng.randf_range(14.0, 26.0) + smoothstep(120.0, 330.0, z) * rng.randf_range(0.0, 70.0))
	_quarter(Rect2(-10, 92, 220, 170), Vector2(96, 50), 16.0, func(_x: float, _z: float) -> float: return rng.randf_range(16.0, 46.0))
	put("terminal", Transform3D(Basis(), Vector3(700, 0.7, -306))); put("terminal", Transform3D(Basis(), Vector3(210, 0.7, -306)))

func _port(water: float) -> void:
	var a := Vector3(-560, 0.9, 330); var b := Vector3(-395, 0.9, 640); var along := (b - a).normalized(); var out := Vector3(-along.z, 0, along.x)
	if track.td.height_at((a.x + b.x) * 0.5 + out.x * 60.0, (a.z + b.z) * 0.5 + out.z * 60.0) > 0.0: out = -out
	var bs := Basis(out, Vector3.UP, out.cross(Vector3.UP))
	for k in 5: put("crane", Transform3D(bs, a + along * (30.0 + 68.0 * k) - out * 14.0))
	var bc := Basis(along, Vector3.UP, along.cross(Vector3.UP)); var o := a + along * 170.0 + out * 26.0; o.y = water - 1.0
	put("ship", Transform3D(bc, o), Color(0.4, 0, 0, 0))
	var bm := BoxMesh.new(); bm.size = Vector3(12.0, 2.55, 2.4); var cm := Mats.shader("res://shaders/container.gdshader"); cm.set_shader_parameter("macro", Mats.noise_tex()); cm.set_shader_parameter("half_size", bm.size * 0.5); track.wet_mats.append(cm); bm.material = cm
	var xs := []
	for i in 9:
		for j in 11:
			var n := rng.randi_range(2, 5)
			for q in n: xs.append(Transform3D(bc, o + along * (-53.2 + 14.5 * i) + bc.z * (j - 5) * 2.46 + Vector3.UP * (15.4 + 2.6 * q)))
	var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.use_colors = true; mm.mesh = bm; mm.instance_count = xs.size()
	var cols := [Color(0.42, 0.09, 0.07), Color(0.07, 0.16, 0.33), Color(0.5, 0.32, 0.07), Color(0.1, 0.24, 0.17), Color(0.42, 0.42, 0.41), Color(0.3, 0.13, 0.07), Color(0.08, 0.28, 0.36)]
	for k in xs.size(): mm.set_instance_transform(k, xs[k]); mm.set_instance_color(k, cols[rng.randi() % cols.size()])
	var mi := MultiMeshInstance3D.new(); mi.multimesh = mm; add_child(mi)

func _marina(water: float) -> void:
	var big := "motoryacht"; var small := "sportboat"
	var boat := func(p: Vector3, yaw: float) -> void:
		var u := rng.randf(); var nm := small if u < 0.34 else ("sail0" if u < 0.66 else ("midyacht" if u < 0.92 else big)); var s := rng.randf_range(0.85, 1.12)
		put(nm, Transform3D(Basis(Vector3.UP, yaw + rng.randf_range(-0.03, 0.03)) * Basis.from_scale(Vector3(s, s, s)), Vector3(p.x, water + rng.randf_range(-0.06, 0.04), p.z)))
	for row in 4:
		var z: float = [-46.0, -84.0, -124.0, -166.0][row]
		for k in 14:
			var x := 20.0 + 61.0 * k
			if (k + row) % 7 == 6 or rng.randf() < 0.05: continue
			put("pontoon", Transform3D(Basis(), Vector3(x, water, z)))
			for j in 5:
				for side: float in [-1.0, 1.0]:
					if row < 2 and rng.randf() < 0.42: # a big yacht takes the whole berth, its decks and radar mast standing above the harbour wall
						var s := rng.randf_range(0.8, 1.12); put(big if rng.randf() < 0.68 else "sail0", Transform3D(Basis(Vector3.UP, side * -PI * 0.5 + rng.randf_range(-0.03, 0.03)) * Basis.from_scale(Vector3(s, s, s) * (1.0 if row else 1.25)), Vector3(x - 18.0 + 12.0 * j, water, z + side * 14.0))); continue
					for q: float in [-3.2, 3.2]:
						if rng.randf() < 0.84: boat.call(Vector3(x - 18.0 + 12.0 * j + q, 0, z + side * 8.2), side * -PI * 0.5 + (PI if rng.randf() < 0.3 else 0.0))
	for k in 46: # out in the bay and under the bridge
		var p := Vector3(rng.randf_range(0, 950), 0, rng.randf_range(-262, -180)) if k < 20 else Vector3(rng.randf_range(-20, 620), 0, rng.randf_range(560, 1100))
		if track.td.height_at(p.x, p.z) < water - 1.0: boat.call(p, rng.randf() * TAU)

## grandstands full of people beside both straights and across the water
func _stands() -> void:
	for k in 9: put("gstand%d" % (k % 2), Transform3D(Basis(), Vector3(100.0 + 30.2 * k, 0.85, 14.6)))
	for k in 5: put("gstand%d" % (k % 2), Transform3D(Basis(), Vector3(862.0 - 30.2 * k, 0.85, 66.0)))
	for k in 12: put("gstand%d" % (2 if k % 5 == 4 else k % 2), Transform3D(Basis(Vector3.UP, PI), Vector3(300.0 + 30.4 * k, 0.6, -300.0)))
	for k in 5: put("gstand2", Transform3D(Basis(Vector3.UP, PI * 0.5), Vector3(1196.0, 0.8, -70.0 + 30.4 * k)))

## people along the fences wherever there is level ground behind the wall
func _fans() -> void:
	for r: Array in [[205, 420, 1.0], [470, 545, 1.0], [600, 700, -1.0], [20, 60, 1.0], [1380, 1450, 1.0]]:
		var i := int(r[0])
		while i < int(r[1]):
			var side: float = r[2]; var p: Vector3 = track.td.pts[i] + track.td.right[i] * side * (track.td.width * 0.5 + 6.6); var g := track.td.height_at(p.x, p.z)
			if rng.randf() < 0.72 and absf(g - track.td.pts[i].y) < 1.2: put("fans%d" % (rng.randi() % 3), Transform3D(Basis(Vector3.UP.cross(track.td.right[i]) * side, Vector3.UP, track.td.right[i] * side), Vector3(p.x, g + 0.02, p.z)))
			i += 11

## race weekend: lorries and tents behind the back straight, cars parked along the streets
func _paddock() -> void:
	if _parts.has("lorry"):
		for k in 11: put("lorry", Transform3D(Basis(Vector3.UP, PI * 0.5 + rng.randf_range(-0.02, 0.02)), Vector3(566.0 + 5.6 * k, track.td.height_at(566.0 + 5.6 * k, 96.0), 95.0)))
	if _parts.has("tent"):
		for k in 24: var x := 640.0 + 6.4 * (k % 12); var z := 92.0 + 6.4 * (k / 12); put("tent", Transform3D(Basis(), Vector3(x, track.td.height_at(x, z), z)))
	var cars: Array = ["hatch", "suv", "saloon", "hatch", "suv", "saloon", "van"].filter(func(q: String) -> bool: return _parts.has(q))
	if cars.is_empty(): return
	for s: Array in _streets:
		var a: Vector3 = s[0]; var b: Vector3 = s[1]; var d := (b - a).normalized(); var r := Vector3(-d.z, 0, d.x); var L := a.distance_to(b); var hw: float = s[2]; var yaw := atan2(-d.z, d.x); var u := 4.0
		while u < L - 4.0:
			for e: float in [-1.0, 1.0]:
				if rng.randf() > 0.62: continue
				var p := a + d * (u + rng.randf_range(-0.3, 0.3)) + r * e * (hw - 1.25); var g := track.td.height_at(p.x, p.z)
				if g < 0.3 or g > 14.0 or _away(p.x, p.z) > 330.0 or _away(p.x, p.z) < 16.0: continue
				put(cars[rng.randi() % cars.size()], Transform3D(Basis(Vector3.UP, yaw + (PI if rng.randf() < 0.5 else 0.0)), Vector3(p.x, g + 0.06, p.z)))
			u += 5.6

## scale a piece towards the plot's size, keeping its storeys believable
func _fit(nm: String, p: Vector3, yaw: float, s: Vector3) -> void:
	var d: Vector3 = _dim[nm]
	if (s.x > s.z) != (d.x > d.z): yaw += PI * 0.5; s = Vector3(s.z, s.y, s.x)
	var k := Vector3(clampf(s.x / d.x, 0.75, 1.35), clampf(s.y / d.y, 0.55, 1.6), clampf(s.z / d.z, 0.75, 1.35))
	put(nm, Transform3D(Basis(Vector3.UP, yaw) * Basis.from_scale(k), p))
