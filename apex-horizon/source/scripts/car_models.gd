class_name CarModels
extends RefCounted
## Loads a car model (assets/cars/<id>.glb) and applies its paint; falls back to a simple stand-in.

## windows are real openings with tinted glass (High and Ultra on PC); set by whoever builds the cars
static var open_glass := true

static func build(def: Dictionary) -> Node3D:
	var path := "res://assets/cars/%s.glb" % def["id"]
	var made := "res://assets/cars/%s.scn" % def["id"]
	var root: Node3D
	if ResourceLoader.exists(made):
		root = (load(made) as PackedScene).instantiate()
		var cab := root.get_node_or_null("cabin") as MeshInstance3D
		if cab and not open_glass: root.remove_child(cab); cab.free()
		elif cab: cab.visibility_range_end = 90.0; cab.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		_apply_paint(root, def)
	elif ResourceLoader.exists(path):
		root = (load(path) as PackedScene).instantiate()
		# a body from the 3D tools can carry a collision node; the car's own box is its collision, and a stray
		# collider inside the model is hit by the suspension rays and throws the car off the road at the start
		for c in root.find_children("*", "CollisionObject3D", true, false):
			c.get_parent().remove_child(c)
			c.free()
		_apply_paint(root, def)
	else:
		root = _standin(def)
	root.name = "Model"
	return root

static func _apply_paint(root: Node, def: Dictionary) -> void:
	var cache := {}
	for mi in root.find_children("*", "MeshInstance3D", true, false):
		var m: MeshInstance3D = mi
		for s in m.mesh.get_surface_count():
			var mat := m.mesh.surface_get_material(s)
			if mat == null:
				continue
			var nm := mat.resource_name.to_lower()
			var key := nm.get_slice(".", 0)
			if OS.has_environment("DBGCAR"):
				print("CARMAT ", def["id"], " ", m.name, " key=", key, " cls=", mat.get_class(), " liv=", def.has("livery"))
			if key == "skin":
				if not cache.has(key): cache[key] = _skin(def)
				m.set_surface_override_material(s, cache[key])
				continue
			if key in ["trellis_body", "body"] and def.has("livery") and mat is BaseMaterial3D and (mat as BaseMaterial3D).albedo_texture != null:
				m.set_surface_override_material(s, _livery(m.mesh.get_aabb(), mat as BaseMaterial3D, def))
				continue
			if not cache.has(key):
				cache[key] = _material_for(key, mat, def)
			var o = cache[key]
			if o != null:
				m.set_surface_override_material(s, o)
	# the headlamp lenses: the vehicle turns them up with the lights, so they glow as in the art
	if cache.get("head") != null:
		root.set_meta("head_mat", cache["head"])
	if cache.get("lens") != null: # round driving lamps fill with light
		root.set_meta("lens_mat", cache["lens"])
	# headlamp markers -> spot lights (the vehicle switches them with the lights)
	var k := 0
	for n in root.find_children("headlamp_*", "", true, false):
		var sl := SpotLight3D.new()
		sl.name = "headlight_spot%d" % k
		sl.light_color = def.get("head", Color(1, 0.97, 0.9))
		sl.light_energy = 34.0; sl.light_specular = 0.35
		sl.spot_range = 70.0
		sl.light_volumetric_fog_energy = 0.12
		sl.spot_angle = 30.0
		sl.spot_angle_attenuation = 1.1
		sl.shadow_enabled = false
		# the beam starts a little above the lens, so it falls on the road at an angle that lights it
		sl.position = Vector3(0, 1.3, -0.3)
		sl.rotation_degrees = Vector3(-9, 0, 0)
		sl.visible = false
		(n as Node3D).add_child(sl)
		# a soft halo on the lens, as the lit lamps have in the art
		var fl := MeshInstance3D.new()
		fl.name = "headlight_flare%d" % k
		var q := QuadMesh.new()
		q.size = Vector2(0.42, 0.42)
		fl.mesh = q
		fl.material_override = _flare_mat(def.get("head", Color(1, 0.97, 0.9)))
		fl.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		fl.position = Vector3(0, 0, -0.04)
		fl.visible = false
		(n as Node3D).add_child(fl)
		k += 1

static var _flare_cache := {}

## the modelled bodies: paint, carbon, glass and joints from the car's flat plans
static func _skin(def: Dictionary) -> ShaderMaterial:
	# from High on, the windows are real openings with tinted glass, so the cabin shows
	var see: bool = open_glass and str(def.get("cls", "")) != "formula"
	var m := ShaderMaterial.new(); m.shader = load("res://shaders/carskin_see.gdshader" if see else "res://shaders/carskin.gdshader")
	if see:
		var g := ShaderMaterial.new(); g.shader = load("res://shaders/carglass.gdshader"); g.set_shader_parameter("plan", load("res://assets/cars/%s_plan.png" % def["id"])); g.render_priority = 105 # after the motion blur, which would wipe it
		m.next_pass = g
	m.set_shader_parameter("plan", load("res://assets/cars/%s_plan.png" % def["id"])); m.set_shader_parameter("weave", load("res://assets/tex/carbon_alb.jpg"))
	var L: Dictionary = def.get("skin", {}); m.set_shader_parameter("c_base", def["paint"]); m.set_shader_parameter("c_acc", def.get("second", Color(0.03, 0.03, 0.03)))
	m.set_shader_parameter("metal", def.get("metal", 0.4)); m.set_shader_parameter("rough", def.get("rough", 0.3)); m.set_shader_parameter("coat", def.get("coat", 1.0))
	for k: String in L: m.set_shader_parameter(k, L[k])
	return m

## The concept livery redrawn over the image-to-3D body (shaders/livery.gdshader).
static func _livery(bb: AABB, src: BaseMaterial3D, def: Dictionary) -> ShaderMaterial:
	var lm := ShaderMaterial.new()
	lm.shader = load("res://shaders/livery.gdshader")
	lm.set_shader_parameter("tex", src.albedo_texture)
	lm.set_shader_parameter("bmin", bb.position)
	lm.set_shader_parameter("bsize", bb.size)
	var L: Array = def["livery"]
	lm.set_shader_parameter("livery", int(L[0]))
	lm.set_shader_parameter("c_base", L[1])
	lm.set_shader_parameter("c_acc", L[2])
	lm.set_shader_parameter("c_acc2", L[3])
	if L.size() > 4:
		lm.set_shader_parameter("glass_v", float(L[4]))
	if L.size() > 5:
		lm.set_shader_parameter("dark_cut", float(L[5]))
	return lm

static func _flare_mat(c: Color) -> StandardMaterial3D:
	var key := c.to_html()
	if _flare_cache.has(key):
		return _flare_cache[key]
	var g := Gradient.new()
	g.set_color(0, Color(c.r, c.g, c.b, 1.0))
	g.set_color(1, Color(c.r, c.g, c.b, 0.0))
	g.add_point(0.12, Color(c.r, c.g, c.b, 0.45))
	g.add_point(0.45, Color(c.r, c.g, c.b, 0.06))
	var t := GradientTexture2D.new()
	t.gradient = g
	t.fill = GradientTexture2D.FILL_RADIAL
	t.fill_from = Vector2(0.5, 0.5)
	t.fill_to = Vector2(0.5, 0.0)
	t.width = 64
	t.height = 64
	var m := StandardMaterial3D.new()
	m.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	m.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	m.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	m.billboard_mode = BaseMaterial3D.BILLBOARD_ENABLED
	m.albedo_texture = t
	m.albedo_color = Color(0.9, 0.86, 0.8)
	m.no_depth_test = false
	_flare_cache[key] = m
	return m

static func _material_for(key: String, src: Material, def: Dictionary) -> Material:
	match key:
		"paint":
			var pp := paint(def)
			pp.albedo_color = _src_col(src, def["paint"])
			return pp
		"stripe":
			var p := paint(def)
			p.albedo_color = _src_col(src, def.get("accent", Color(0.9, 0.9, 0.9)))
			p.metallic = 0.15
			return p
		"second":
			var s2 := StandardMaterial3D.new()
			s2.albedo_color = _src_col(src, def.get("second", Color(0.03, 0.03, 0.033)))
			s2.roughness = float(def.get("second_rough", 0.45))
			s2.metallic = 0.1
			return s2
		"head", "tail", "glow":
			var e := StandardMaterial3D.new()
			var c: Color = def.get(key if key != "glow" else "accent", Color.WHITE)
			e.albedo_color = c
			e.emission_enabled = true
			e.emission = c
			e.emission_energy_multiplier = 9.0 if key == "head" else (2.2 if key == "tail" else float(def.get("accent_glow", 2.5)) * 2.4)
			e.roughness = 0.25
			if key == "tail" and c.r > 0.8: # AgX washes bright reds out to salmon: keep the lens deep red
				e.albedo_color = Color(0.3, 0.0, 0.0); e.emission = Color(1.0, 0.012, 0.004) if c.g < 0.2 else Color(1.0, 0.07, 0.0); e.emission_energy_multiplier = 0.8
			return e
		"glass":
			var g := StandardMaterial3D.new()
			g.albedo_color = Color(0.012, 0.014, 0.018)
			g.metallic = 0.25
			g.roughness = 0.02
			g.clearcoat_enabled = true
			g.clearcoat = 1.0
			g.clearcoat_roughness = 0.0
			return g
		"accent":
			var ap := paint(def); ap.albedo_color = def.get("accent", Color(0.9, 0.9, 0.9)); ap.metallic = def.get("accent_metal", 0.1); ap.roughness = 0.35; return ap
		"black": return Mats.flat(Color(0.013, 0.013, 0.014), 0.7)
		"soot": return Mats.flat(Color(0.006, 0.0055, 0.005), 0.95)
		"dark": return Mats.flat(Color(0.05, 0.05, 0.052), 0.45, 0.6)
		"nut": return Mats.flat(Color(0.45, 0.42, 0.4), 0.35, 1.0)
		"metal": return Mats.flat(Color(0.5, 0.46, 0.42), 0.3, 1.0)
		"mirror": return Mats.flat(Color(0.75, 0.78, 0.8), 0.04, 1.0)
		"lip": return Mats.flat(def.get("lip", Color(0.42, 0.42, 0.43)), 0.28, 1.0)
		"caliper":
			var cp := Mats.flat(def.get("caliper", Color(0.42, 0.015, 0.01)), 0.32, 0.1); return cp
		"disc": return Mats.flat(Color(0.2, 0.19, 0.185), 0.38, 0.9)
		"tyre":
			var cls: String = def.get("cls", "hyper"); var ts := ShaderMaterial.new(); ts.shader = load("res://shaders/tyre.gdshader"); ts.set_shader_parameter("word", load("res://assets/cars/tyre_word.png")); var sk: Dictionary = def.get("skin", {})
			ts.set_shader_parameter("R", {"hyper": 0.355, "gt3": 0.345, "rally": 0.345, "formula": 0.352}[cls]); ts.set_shader_parameter("rim", {"hyper": 0.252, "gt3": 0.245, "rally": 0.235, "formula": 0.232}[cls]); ts.set_shader_parameter("tread", {"hyper": 0, "gt3": 1, "rally": 2, "formula": 1}[cls])
			ts.set_shader_parameter("letter", Color(0.085, 0.085, 0.085)); ts.set_shader_parameter("letter_on", 0.6); ts.set_shader_parameter("dust", float(sk.get("dirt", 0.0)) * 0.55); return ts
		"skin2": return paint(def)
		"visor": return Mats.flat(Color(0.012, 0.013, 0.016), 0.05, 0.6)
		"suit": return Mats.flat(Color(0.05, 0.055, 0.07), 0.85)
		"seat": return Mats.flat(Color(0.022, 0.022, 0.024), 0.85)
		"belt": return Mats.flat(Color(0.5, 0.02, 0.02), 0.7)
		"helmet": return Mats.flat(Color(0.72, 0.73, 0.74), 0.2)
		"cage": return Mats.flat(Color(0.13, 0.135, 0.14), 0.4)
		"screen": return Mats.flat(Color(0.02, 0.05, 0.08), 0.2, 0.0, Color(0.25, 0.6, 1.0), 1.2)
		"rubber": return Mats.flat(Color(0.02, 0.02, 0.021), 0.85)
		"lens": return Mats.flat(Color(0.82, 0.84, 0.86), 0.06, 0.9)
		"mesh":
			var ms := ShaderMaterial.new(); ms.shader = load("res://shaders/mesh.gdshader"); return ms
		"grid": return Mats.flat(Color(0.03, 0.03, 0.031), 0.6, 0.3)
		"rim":
			var r := StandardMaterial3D.new()
			r.albedo_color = _src_col(src, def.get("wheel", Color(0.06, 0.06, 0.065))) if src.resource_name != "rim" or (src as BaseMaterial3D).albedo_color != Color.WHITE else def.get("wheel", Color(0.06, 0.06, 0.065))
			r.metallic = float(def.get("wheel_metal", 0.6))
			r.roughness = 0.4
			return r
		"carbon", "carbon_dark":
			return carbon(key == "carbon_dark")
	return null

static var _carbon: Array = [null, null]

## The livery colours were matched to each concept in the Blender model, so take them from the model itself.
static func _src_col(src: Material, fallback: Color) -> Color:
	if src is BaseMaterial3D:
		return (src as BaseMaterial3D).albedo_color
	return fallback

static func carbon(dark: bool) -> StandardMaterial3D:
	var i := 1 if dark else 0
	if _carbon[i] == null:
		var c := StandardMaterial3D.new()
		c.albedo_color = Color(0.05, 0.05, 0.055) if not dark else Color(0.03, 0.03, 0.033)
		var tex_path := "res://assets/tex/carbon_alb.jpg"
		if ResourceLoader.exists(tex_path):
			c.albedo_texture = load(tex_path)
			c.normal_enabled = true
			c.normal_texture = load("res://assets/tex/carbon_nrm.png")
			c.normal_scale = 0.4
			c.uv1_triplanar = true
			c.uv1_scale = Vector3(14, 14, 14)
			c.albedo_color = Color(1.05, 1.05, 1.08) if not dark else Color(0.8, 0.8, 0.83) # the weave picture is very dark
		c.metallic = 0.0
		c.metallic_specular = 0.16 # lacquered weave stays near black, also at a flat angle
		c.roughness = 0.42
		c.clearcoat_enabled = not dark
		c.clearcoat = 0.35
		c.clearcoat_roughness = 0.05
		_carbon[i] = c
	return _carbon[i]

static func paint(def: Dictionary) -> StandardMaterial3D:
	var p := StandardMaterial3D.new()
	p.albedo_color = def["paint"]
	p.metallic = float(def.get("metal", 0.4))
	p.roughness = float(def.get("rough", 0.3))
	p.clearcoat_enabled = true
	p.clearcoat = float(def.get("coat", 1.0))
	p.clearcoat_roughness = 0.05
	return p

static func _standin(def: Dictionary) -> Node3D:
	var root := Node3D.new()
	var L: float = def["len"]; var W: float = def["wid"]; var H: float = def["hgt"]
	var body := MeshInstance3D.new()
	var bm := BoxMesh.new(); bm.size = Vector3(W * 0.95, H * 0.55, L)
	body.mesh = bm; body.position.y = 0.25 + H * 0.28
	body.material_override = paint(def)
	root.add_child(body)
	var cab := MeshInstance3D.new()
	var cm := BoxMesh.new(); cm.size = Vector3(W * 0.7, H * 0.4, L * 0.4)
	cab.mesh = cm; cab.position = Vector3(0, 0.25 + H * 0.75, 0.1)
	var g := StandardMaterial3D.new(); g.albedo_color = Color(0.02, 0.02, 0.025); g.roughness = 0.05; g.metallic = 0.3
	cab.material_override = g
	root.add_child(cab)
	for n: String in ["wheel_FL", "wheel_FR", "wheel_RL", "wheel_RR"]:
		var w := Node3D.new(); w.name = n
		var t := MeshInstance3D.new()
		var cy := CylinderMesh.new(); cy.top_radius = 0.34; cy.bottom_radius = 0.34; cy.height = 0.3
		t.mesh = cy; t.rotation_degrees.z = 90
		var tm := StandardMaterial3D.new(); tm.albedo_color = Color(0.03, 0.03, 0.03); tm.roughness = 0.85
		t.material_override = tm
		w.add_child(t)
		root.add_child(w)
	return root
