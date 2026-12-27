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
const TALL := ["glass0", "glass1", "glass2", "glass3", "condo0", "condo1", "office0", "office0", "office1", "office1", "glass3"]
const MID := ["condo2", "office0", "office1", "office2", "ribbon0", "ribbon1", "ribbon1", "office2", "condo1"]
const LOW := ["low0", "low1", "low2", "ribbon0", "office2", "low1"]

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

func mat(nm: String) -> Material:
	if _mat.has(nm): return _mat[nm]
	var m: Material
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

func put(piece: String, x: Transform3D, cd := Color(-1, 0, 0, 0)) -> void:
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
			if p.z < -280.0 and p.x > -90.0 and p.x < 1140.0: continue
			if absf(p.x) < 1700.0 and absf(p.z) < 1700.0 and g > water: p.y = g - 0.3
			else: p.y = maxf(p.y, water + 1.5)
			if it.size() > 8 and int(it[8]) == 1:
				_fit("shed", p, float(it[3]), s); continue
			var pool: Array = TALL if s.y > 85.0 else (MID if s.y > 26.0 else LOW)
			var best := ""; var bs := 1e9
			for k in 4:
				var nm: String = pool[rng.randi() % pool.size()]; var d: Vector3 = _dim[nm]
				var e := absf(log(s.y / d.y)) + 0.6 * absf(log((s.x * s.z) / (d.x * d.z))) + rng.randf() * 0.25
				if e < bs: bs = e; best = nm
			_fit(best, p, float(it[3]), s)
	_district(); _port(water); _marina(water); _stands()
	flush({"person0": 220.0, "person1": 220.0, "person2": 220.0, "pontoon": 1500.0, "cruiser": 900.0})

## the skyline straight across the bay: streets of towers behind a promenade, tallest in the middle
func _district() -> void:
	for row in 5:
		var z := -338.0 - row * 72.0; var x := -70.0
		while x < 1120.0:
			var c := exp(-pow((x - 470.0) / 330.0, 2.0)); var h := lerpf(28.0, 178.0, c * rng.randf_range(0.25, 1.0)) * (0.55 if row == 0 else 1.0) + rng.randf_range(0.0, 26.0)
			var w := rng.randf_range(28.0, 46.0); var d := rng.randf_range(26.0, 42.0); var pool: Array = TALL if h > 85.0 else (MID if h > 27.0 else LOW)
			var p := Vector3(x + w * 0.5, 0.0, z + rng.randf_range(-5.0, 5.0)); var g := track.td.height_at(p.x, clampf(p.z, -520.0, 0.0))
			if g > -1.0 and rng.randf() < 0.9: _fit(pool[rng.randi() % pool.size()], Vector3(p.x, maxf(g, 0.8) - 0.3, p.z), 0.0 if rng.randf() < 0.5 else PI, Vector3(w, h, d))
			x += w + rng.randf_range(9.0, 26.0)
	put("terminal", Transform3D(Basis(), Vector3(700, 0.7, -306))); put("terminal", Transform3D(Basis(), Vector3(210, 0.7, -306)))

func _port(water: float) -> void:
	var a := Vector3(-560, 0.9, 330); var b := Vector3(-395, 0.9, 640); var along := (b - a).normalized(); var out := Vector3(-along.z, 0, along.x)
	if track.td.height_at((a.x + b.x) * 0.5 + out.x * 60.0, (a.z + b.z) * 0.5 + out.z * 60.0) > 0.0: out = -out
	var bs := Basis(out, Vector3.UP, out.cross(Vector3.UP))
	for k in 5: put("crane", Transform3D(bs, a + along * (30.0 + 68.0 * k) - out * 14.0))
	var bc := Basis(along, Vector3.UP, along.cross(Vector3.UP)); var o := a + along * 170.0 + out * 26.0; o.y = water - 1.0
	put("ship", Transform3D(bc, o), Color(0.4, 0, 0, 0))
	var bm := BoxMesh.new(); bm.size = Vector3(12.0, 2.55, 2.4); var cm := StandardMaterial3D.new(); cm.vertex_color_use_as_albedo = true; cm.roughness = 0.65; bm.material = cm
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
	var boat := func(p: Vector3, yaw: float) -> void:
		var u := rng.randf(); var nm := "cruiser" if u < 0.34 else ("sail0" if u < 0.68 else ("yacht1" if u < 0.9 else "yacht0")); var s := rng.randf_range(0.85, 1.12)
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
						var s := rng.randf_range(0.8, 1.12); put("yacht0" if rng.randf() < 0.6 else "sail0", Transform3D(Basis(Vector3.UP, side * -PI * 0.5 + rng.randf_range(-0.03, 0.03)) * Basis.from_scale(Vector3(s, s, s) * (1.05 if row else 1.55)), Vector3(x - 18.0 + 12.0 * j, water, z + side * 14.0))); continue
					for q: float in [-3.2, 3.2]:
						if rng.randf() < 0.84: boat.call(Vector3(x - 18.0 + 12.0 * j + q, 0, z + side * 8.2), side * -PI * 0.5 + (PI if rng.randf() < 0.3 else 0.0))
	for k in 46: # out in the bay and under the bridge
		var p := Vector3(rng.randf_range(0, 950), 0, rng.randf_range(-262, -180)) if k < 20 else Vector3(rng.randf_range(-20, 620), 0, rng.randf_range(560, 1100))
		if track.td.height_at(p.x, p.z) < water - 1.0: boat.call(p, rng.randf() * TAU)

func _stands() -> void:
	var ppl := []
	var lay := func(o: Vector3, yaw: float) -> void:
		var b := Basis(Vector3.UP, yaw); put("stand", Transform3D(b, o))
		for r in 16:
			var x := -13.6
			while x < 13.6:
				if rng.randf() < (0.82 if track.quality >= 2 else 0.4) and not Game.is_mobile: put("person%d" % [0, 0, 0, 1, 1, 2][rng.randi() % 6], Transform3D(b * Basis(Vector3.UP, PI + rng.randf_range(-0.4, 0.4)) * Basis.from_scale(Vector3.ONE * rng.randf_range(0.9, 1.1)), o + b * Vector3(x, 2.35 + r * 0.42, 1.0 + r * 0.85 + 0.5)), Color.from_hsv(rng.randf(), rng.randf() * rng.randf() * 0.75, rng.randf_range(0.15, 0.85)).srgb_to_linear())
				x += 0.56
	for k in 9: lay.call(Vector3(100.0 + 31.0 * k, 0.6, 14.2), 0.0)
	for k in 4: lay.call(Vector3(742.0 - 31.0 * k, 0.6, 88.0), 0.0)
	for k in 9: put("stand", Transform3D(Basis(Vector3.UP, PI), Vector3(330.0 + 31.0 * k, 0.4, -300.0))) # across the water, below the skyline

## scale a piece towards the plot's size, keeping its storeys believable
func _fit(nm: String, p: Vector3, yaw: float, s: Vector3) -> void:
	var d: Vector3 = _dim[nm]
	if (s.x > s.z) != (d.x > d.z): yaw += PI * 0.5; s = Vector3(s.z, s.y, s.x)
	var k := Vector3(clampf(s.x / d.x, 0.75, 1.35), clampf(s.y / d.y, 0.55, 1.6), clampf(s.z / d.z, 0.75, 1.35))
	put(nm, Transform3D(Basis(Vector3.UP, yaw) * Basis.from_scale(k), p))
