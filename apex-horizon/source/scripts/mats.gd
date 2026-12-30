class_name Mats
extends RefCounted
## Cached textures and materials. Poly Haven CC0 sets live in res://assets/ph/<slug>_{alb,nrm,rgh}.jpg.

static var _tex := {}
static var _mat := {}

static func tex(path: String) -> Texture2D:
	if _tex.has(path):
		return _tex[path]
	var t: Texture2D = load(path) if ResourceLoader.exists(path) else null
	_tex[path] = t
	return t

static func ph(slug: String, kind: String) -> Texture2D:
	return tex("res://assets/ph/%s_%s.jpg" % [slug, kind])

## Biome terrain layers: slug, uv scale (1/m), roughness, tint.
const TERRAIN := {
	"city": [["leafy_grass", 0.11, 0.95, Color(0.34, 0.54, 0.25)], ["rough_concrete", 0.08, 0.9, Color(0.3, 0.32, 0.37)], ["rough_concrete", 0.05, 0.92, Color(0.33, 0.35, 0.4)], ["gravel_floor_02", 0.14, 0.9, Color(0.42, 0.42, 0.44)]],
	"canyon": [["red_sand", 0.09, 0.95, Color(0.86, 0.55, 0.42)], ["cliff_side", 0.035, 0.88, Color(0.84, 0.58, 0.48)], ["cracked_red_ground", 0.1, 0.93, Color(0.88, 0.7, 0.6)], ["rock_06", 0.06, 0.9, Color(0.9, 0.66, 0.56)]],
	"alpine": [["aerial_rocks_02", 0.05, 0.92, Color(0.9, 0.95, 0.9)], ["rocks_ground_06", 0.04, 0.88, Color(0.88, 0.9, 0.95)], ["gravel_floor_02", 0.14, 0.9, Color(0.9, 0.9, 0.92)], ["snow_02", 0.08, 0.55, Color(1.02, 1.02, 1.06)]],
	"forest": [["forest_ground_04", 0.12, 0.95, Color(0.55, 0.52, 0.4)], ["mossy_rock", 0.045, 0.9, Color(0.62, 0.68, 0.58)], ["brown_mud_leaves_01", 0.13, 0.92, Color(0.7, 0.64, 0.56)], ["forrest_ground_01", 0.1, 0.95, Color(0.55, 0.6, 0.42)]],
	"coast": [["aerial_grass_rock", 0.06, 0.95, Color(0.66, 0.84, 0.7)], ["limestone", 0.06, 0.88, Color(0.8, 0.79, 0.76)], ["sand_01", 0.12, 0.9, Color(1.05, 1.02, 0.95)], ["sandy_gravel_02", 0.13, 0.92, Color(1, 1, 1)]],
}
const SURFACE := {"city": "grass", "canyon": "sand", "alpine": "snow", "forest": "dirt", "coast": "grass"}
const SHOULDER := {"city": "rough_concrete", "canyon": "sandy_gravel_02", "alpine": "gravel_floor_02", "forest": "sparse_grass", "coast": "gravel_floor_02"}

static func terrain(biome: String) -> ShaderMaterial:
	var key := "terrain_" + biome
	if _mat.has(key):
		return _mat[key]
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/terrain.gdshader")
	var L: Array = TERRAIN[biome]
	var sc := Vector4(); var rg := Vector4()
	for i in 4:
		var l: Array = L[i]
		m.set_shader_parameter("alb%d" % i, ph(l[0], "alb"))
		m.set_shader_parameter("nrm%d" % i, ph(l[0], "nrm"))
		m.set_shader_parameter("tint%d" % i, Vector3(l[3].r, l[3].g, l[3].b))
		sc[i] = l[1]; rg[i] = l[2]
	m.set_shader_parameter("scales", sc)
	m.set_shader_parameter("rough", rg)
	m.set_shader_parameter("macro", noise_tex())
	m.set_shader_parameter("strata", {"canyon": 1.0, "coast": 0.35}.get(biome, 0.0))
	m.set_shader_parameter("canopy", 0.95 if biome == "forest" else 0.0)
	if OS.has_environment("DBGCANOPY"):
		m.set_shader_parameter("canopy_col", Vector3(1, 0, 0))
	m.set_shader_parameter("dapple", 0.85 if biome == "forest" else 0.0)
	_mat[key] = m
	return m

## Same layers, scaled up for the distant backdrop so tiling is not visible across a mountainside.
static func terrain_far(biome: String) -> ShaderMaterial:
	var key := "terrain_far_" + biome
	if _mat.has(key):
		return _mat[key]
	var m: ShaderMaterial = terrain(biome).duplicate()
	var sc: Vector4 = m.get_shader_parameter("scales")
	m.set_shader_parameter("scales", sc * 0.07)
	m.set_shader_parameter("dapple", 0.0)
	if biome == "alpine":
		# the art's far massifs show dark rock bands and ribs through the snow
		m.set_shader_parameter("tint1", Vector3(0.36, 0.36, 0.38))
	_mat[key] = m
	return m

## Rebuilt land (tools/world2): graded scans per biome. rock_m = metres per rock tile; see shaders/terrain2.gdshader.
const LAND := {
	"canyon": {"v3": true, "rock_m": 13.0, "rock2_m": 5.6, "big_m": 45.0, "g_m": Vector3(2.6, 5.0, 3.4), "rock_bump": 1.0, "strata": 0.9, "beds": 1.0, "varnish": 0.75, "mean": [Color8(168, 112, 84), Color8(164, 104, 76)], "far_tint": Color(0.33, 0.32, 0.22), "far_cover": 0.55},
	"coast": {"v3": true, "rock_m": 9.0, "rock2_m": 11.0, "big_m": 38.0, "g_m": Vector3(3.0, 2.4, 4.2), "rock_bump": 1.0, "strata": 0.35, "varnish": 0.35, "moss": 0.35, "moss_col": Color(0.075, 0.095, 0.035), "mean": [Color8(190, 176, 152), Color8(194, 180, 156)], "far_tint": Color(0.10, 0.135, 0.06), "far_cover": 1.0, "far_fill": 0.62, "far_vary": 1.0},
	"alpine": {"v3": true, "rock_m": 17.0, "rock2_m": 7.0, "big_m": 52.0, "g_m": Vector3(5.0, 2.6, 3.4), "rock_bump": 1.15, "strata": 0.0, "varnish": 0.45, "ledge_snow": 1.0, "mean": [Color8(104, 99, 94), Color8(98, 91, 84)], "far_tint": Color(0.24, 0.25, 0.2), "far_cover": 0.0, "snowy": 1.0},
	"forest": {"v3": true, "rock_m": 6.0, "rock2_m": 5.0, "big_m": 24.0, "g_m": Vector3(2.2, 2.2, 3.0), "rock_bump": 1.0, "strata": 0.0, "varnish": 0.3, "moss": 0.95, "moss_col": Color(0.07, 0.10, 0.02), "mean": [Color8(100, 98, 84), Color8(88, 92, 68)], "far_tint": Color(0.085, 0.12, 0.055), "far_cover": 0.95, "far_fill": 0.8, "far_vary": 0.35},
	"city": {"v3": true, "rock_m": 12.0, "rock2_m": 5.6, "big_m": 38.0, "g_m": Vector3(4.0, 2.4, 3.6), "rock_bump": 1.0, "strata": 0.7, "beds": 1.0, "varnish": 0.25, "moss": 0.3, "moss_col": Color(0.09, 0.10, 0.04), "mean": [Color8(152, 130, 102), Color8(150, 124, 94)], "far_tint": Color(0.13, 0.165, 0.085), "far_cover": 0.9, "far_fill": 0.45, "far_vary": 0.7},
}
static func land(biome: String) -> ShaderMaterial:
	var key := "land_" + biome
	if _mat.has(key):
		return _mat[key]
	var L: Dictionary = LAND[biome]; var v3 := L.has("v3")
	var m := shader("res://shaders/terrain3.gdshader" if v3 else "res://shaders/terrain2.gdshader")
	for l: String in (["rock", "rock2", "g0", "g1", "g2"] if v3 else ["rock", "g0", "g1", "g2"]):
		m.set_shader_parameter(l + "_a", tex("res://assets/world/%s_%s_a.jpg" % [biome, l]))
		m.set_shader_parameter(l + "_n", tex("res://assets/world/%s_%s_n.jpg" % [biome, l]))
	if biome == "city" and ResourceLoader.exists("res://assets/city/aerial_b.jpg"): m.set_shader_parameter("aerial_a", tex("res://assets/city/aerial_a.jpg")); m.set_shader_parameter("aerial_b", tex("res://assets/city/aerial_b.jpg")); m.set_shader_parameter("aerial", 1.0)
	if Game.web: m.set_shader_parameter("extra", load("res://assets/web/land_%s.ctexarray" % biome)) # beds and aerial pictures in one (tools/web/textures.py)
	if v3: m.set_shader_parameter("big", tex("res://assets/world/%s_big.png" % biome))
	m.set_shader_parameter("strata_tex", tex("res://assets/world/strata_%s.png" % biome if v3 else "res://assets/world/strata.png"))
	m.set_shader_parameter("macro", noise_tex())
	for k: String in L:
		if k == "mean":
			for i in 2:
				var c: Color = L[k][i].srgb_to_linear(); m.set_shader_parameter(["rock_mean", "rock2_mean"][i], Vector3(c.r, c.g, c.b))
			continue
		var v: Variant = L[k]
		m.set_shader_parameter(k, Vector3(v.r, v.g, v.b) if v is Color else v)
	_mat[key] = m
	return m

const DUST := {"canyon": Color(0.64, 0.43, 0.32), "coast": Color(0.6, 0.53, 0.42), "alpine": Color(0.5, 0.48, 0.45), "forest": Color(0.33, 0.27, 0.2), "city": Color(0.48, 0.46, 0.43)}
static func road2(biome: String) -> ShaderMaterial:
	var key := "road2_" + biome
	if _mat.has(key):
		return _mat[key]
	var m := shader("res://shaders/road2.gdshader")
	m.set_shader_parameter("alb", tex("res://assets/world/asphalt_a.jpg")); m.set_shader_parameter("nrm", tex("res://assets/world/asphalt_n.jpg"))
	m.set_shader_parameter("marks", tex("res://assets/world/road_marks.png")); m.set_shader_parameter("macro", noise_tex()); m.set_shader_parameter("ripple", ripple_tex())
	# linear albedo of the dry surface: worn grey tarmac, a little brown in the desert, darker where it is new or damp
	var c: Vector3 = {"city": Vector3(0.064, 0.0642, 0.0655), "canyon": Vector3(0.105, 0.095, 0.086), "alpine": Vector3(0.070, 0.069, 0.067), "forest": Vector3(0.062, 0.060, 0.056), "coast": Vector3(0.082, 0.079, 0.075)}[biome]
	m.set_shader_parameter("tint", c); m.set_shader_parameter("dust_col", DUST[biome])
	m.set_shader_parameter("dust", {"canyon": 0.85, "coast": 0.35, "alpine": 0.25, "forest": 0.35, "city": 0.12}[biome])
	_mat[key] = m
	return m

## paved strip between a street circuit and its walls
static func apron(biome := "city") -> ShaderMaterial:
	if not _mat.has("apron_" + biome):
		var m: ShaderMaterial = road2(biome).duplicate()
		if biome == "city": m.set_shader_parameter("tint", Vector3(0.11, 0.108, 0.104))
		m.set_shader_parameter("snow_edge", 0.0); m.set_shader_parameter("half_width", 60.0); m.set_shader_parameter("rubber", 0.35); m.set_shader_parameter("start_s", -1e6)
		_mat["apron_" + biome] = m
	return _mat["apron_" + biome]

static func kerb2(biome: String) -> ShaderMaterial:
	var key := "kerb2_" + biome
	if _mat.has(key):
		return _mat[key]
	var m := shader("res://shaders/kerb2.gdshader")
	m.set_shader_parameter("wear", tex("res://assets/world/kerb_wear.jpg")); m.set_shader_parameter("nrm", tex("res://assets/world/kerb_n.jpg"))
	m.set_shader_parameter("marks", tex("res://assets/world/road_marks.png")); m.set_shader_parameter("macro", noise_tex())
	m.set_shader_parameter("dust_col", DUST[biome]); m.set_shader_parameter("dust", {"canyon": 0.8, "coast": 0.3, "forest": 0.35, "alpine": 0.25, "city": 0.1}[biome])
	m.set_shader_parameter("worn", {"canyon": 0.6, "coast": 0.5, "forest": 0.55, "alpine": 0.55, "city": 0.42}[biome])
	_mat[key] = m
	return m

static func concrete(biome: String, slug := "concrete", tint := Color(0.94, 0.93, 0.9), scale := 1.5) -> ShaderMaterial:
	var key := "conc_%s_%s_%s" % [biome, slug, tint]
	if _mat.has(key):
		return _mat[key]
	var m := shader("res://shaders/concrete2.gdshader")
	if slug in ["concrete", "ashlar"]:
		m.set_shader_parameter("alb", tex("res://assets/world/%s_a.jpg" % slug)); m.set_shader_parameter("nrm", tex("res://assets/world/%s_n.jpg" % slug))
	else:
		m.set_shader_parameter("alb", tex("res://assets/world/%s_rock_a.jpg" % slug)); m.set_shader_parameter("nrm", tex("res://assets/world/%s_rock_n.jpg" % slug))
	m.set_shader_parameter("wear", tex("res://assets/world/kerb_wear.jpg")); m.set_shader_parameter("marks", tex("res://assets/world/road_marks.png")); m.set_shader_parameter("macro", noise_tex())
	m.set_shader_parameter("tint", tint); m.set_shader_parameter("dirt_col", DUST[biome]); m.set_shader_parameter("scale", scale)
	m.set_shader_parameter("moss", {"forest": 0.7, "coast": 0.1}.get(biome, 0.0))
	_mat[key] = m
	return m

static func galv() -> ShaderMaterial:
	if _mat.has("galv"):
		return _mat["galv"]
	var m := shader("res://shaders/galv.gdshader")
	m.set_shader_parameter("macro", noise_tex()); m.set_shader_parameter("marks", tex("res://assets/world/road_marks.png"))
	_mat["galv"] = m
	return m

## what each named part of a structure (tools/world2/structs.py) is made of
static func struct_mat(biome: String, nm: String) -> Material:
	var key := "st_%s_%s" % [biome, nm]
	if _mat.has(key):
		return _mat[key]
	match nm:
		"glow":
			var warm := biome == "forest"
			var g := flat(Color(1, 0.8, 0.55) if warm else Color(0.95, 0.97, 1.0), 0.3, 0.0, Color(1.0, 0.6, 0.26) if warm else Color(0.93, 0.96, 1.0), 7.0 if warm else 9.0)
			g.set_meta("tunnel", true); _mat[key] = g; return g
		"dark": _mat[key] = flat(Color(0.09, 0.092, 0.095), 0.55, 0.5); return _mat[key]
		"lane": _mat[key] = flat(Color(0.2, 0.205, 0.215) if biome == "alpine" else (Color(0.25, 0.25, 0.245) if biome == "forest" else Color(0.42, 0.40, 0.375)), 0.92); return _mat[key]
		"line": _mat[key] = flat(Color(0.75, 0.52, 0.12), 0.8); return _mat[key]
		"red": _mat[key] = flat(Color(0.55, 0.05, 0.035), 0.6); return _mat[key]
		"snow": return land("alpine")
		"bank": # chunky snow from the plough
			var bk := shader("res://shaders/bank.gdshader"); bk.set_shader_parameter("alb", tex("res://assets/tex/snowlump_alb.jpg")); bk.set_shader_parameter("nrm", tex("res://assets/tex/snowlump_nrm.png")); bk.set_shader_parameter("macro", noise_tex())
			_mat[key] = bk; return bk
		"ice":
			var ic := StandardMaterial3D.new(); ic.albedo_color = Color(0.8, 0.9, 0.97, 0.6); ic.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA; ic.roughness = 0.08; ic.metallic_specular = 0.7
			_mat[key] = ic; return ic
	var m := shader("res://shaders/struct2.gdshader")
	var P: Dictionary = {
		"concrete": {"t": "board", "scale": Vector2(3.2, 3.2), "tint": Color(1.0, 0.99, 0.95), "stains": 0.55},
		"lime": {"t": "board", "scale": Vector2(3.6, 3.6), "tint": Color(1.2, 1.12, 0.98), "stains": 0.5, "bump": 0.8},
		"mossy": {"t": "board", "scale": Vector2(3.0, 3.0), "tint": Color(1.02, 1.0, 0.92), "stains": 0.75, "moss": 0.62, "moss_col": Color(0.24, 0.28, 0.13)},
		"lining": {"t": "board", "scale": Vector2(4.2, 4.2), "use_uv": true, "joint": 3.0, "stains": 0.0, "tint": Color(0.8, 0.72, 0.62) if biome == "forest" else Color(0.95, 0.95, 0.93)},
		"tiles": {"t": "tiles", "scale": Vector2(4.8, 4.8), "use_uv": true, "joint": 6.0, "stains": 0.0, "rough": 0.4, "tint": Color(0.9, 0.92, 0.92)},
		"stone": {"t": "ashlar", "scale": Vector2(2.1, 2.1), "stains": 0.3, "bump": 1.6, "tint": Color(1.05, 1.04, 1.02)},
		"steel": {"t": "", "tint": Color(0.54, 0.54, 0.55), "rough": 0.62, "rusty": 0.42, "metal": 0.15, "rust_tint": Color(0.75, 0.68, 0.62), "stains": 0.4},
		"rust": {"t": "", "tint": Color(0.27, 0.19, 0.15), "rough": 0.7, "rusty": 0.7, "metal": 0.1, "rust_tint": Color(0.62, 0.52, 0.46), "stains": 0.4},
		"galv": {"t": "", "tint": Color(0.62, 0.64, 0.65), "rough": 0.42, "metal": 0.75, "stains": 0.25},
		"white": {"t": "", "tint": Color(0.86, 0.87, 0.86), "rough": 0.5, "stains": 0.35},
		"paint": {"t": "", "tint": Color(0.83, 0.84, 0.84), "rough": 0.38, "stains": 0.15},
		"wood": {"t": "planks", "scale": Vector2(1.8, 1.8), "rough": 0.9, "stains": 0.3, "tint": Color(1.25, 1.15, 1.05)},
	}.get(nm, {"t": "board"})
	for k: String in P:
		if k != "t": m.set_shader_parameter(k, P[k])
	m.set_shader_parameter("macro", noise_tex()); m.set_shader_parameter("rust", tex("res://assets/world/rust_a.jpg"))
	if P["t"] != "":
		m.set_shader_parameter("alb", tex("res://assets/world/%s_a.jpg" % P["t"])); m.set_shader_parameter("nrm", tex("res://assets/world/%s_n.jpg" % P["t"]))
	_mat[key] = m
	return m

static func wood_post() -> StandardMaterial3D:
	return flat(Color(0.3, 0.24, 0.18), 0.9)

static var _noise: Texture2D
static func noise_tex() -> Texture2D:
	if _noise:
		return _noise
	var n := FastNoiseLite.new()
	n.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	n.frequency = 0.012
	n.fractal_octaves = 5
	var t := NoiseTexture2D.new()
	t.width = 512; t.height = 512; t.seamless = true; t.noise = n; t.generate_mipmaps = true
	_noise = t
	return t

static var _ripple: Texture2D
static func ripple_tex() -> Texture2D:
	if _ripple:
		return _ripple
	var n := FastNoiseLite.new()
	n.noise_type = FastNoiseLite.TYPE_CELLULAR
	n.frequency = 0.06
	var t := NoiseTexture2D.new()
	t.width = 256; t.height = 256; t.seamless = true; t.noise = n; t.as_normal_map = true; t.bump_strength = 6.0
	_ripple = t
	return t

static func road(biome: String) -> ShaderMaterial:
	var key := "road_" + biome
	if _mat.has(key):
		return _mat[key]
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/road.gdshader")
	m.set_shader_parameter("alb", tex("res://assets/tex/asphalt_diff_2k.jpg"))
	m.set_shader_parameter("nrm", tex("res://assets/tex/asphalt_nor_1k.jpg"))
	m.set_shader_parameter("rgh", tex("res://assets/tex/asphalt_rough_1k.jpg"))
	m.set_shader_parameter("macro", noise_tex())
	m.set_shader_parameter("ripple", ripple_tex())
	var tint := {"city": Color(0.29, 0.29, 0.305), "canyon": Color(0.32, 0.29, 0.27), "alpine": Color(0.44, 0.45, 0.48), "forest": Color(0.24, 0.255, 0.235), "coast": Color(0.34, 0.335, 0.33)}
	var c: Color = tint[biome]
	m.set_shader_parameter("tint", Vector3(c.r, c.g, c.b))
	if biome == "canyon":
		m.set_shader_parameter("dust", 0.7)
		m.set_shader_parameter("dust_col", Vector3(0.42, 0.25, 0.16))
	_mat[key] = m
	return m

static func pbr(slug: String, uv := Vector3(1, 1, 1), tint := Color.WHITE, triplanar := false, rough_mul := 1.0) -> StandardMaterial3D:
	var key := "pbr_%s_%s_%s_%s" % [slug, uv, tint, triplanar]
	if _mat.has(key):
		return _mat[key]
	var m := StandardMaterial3D.new()
	m.albedo_texture = ph(slug, "alb")
	m.albedo_color = tint
	m.normal_enabled = true
	m.normal_texture = ph(slug, "nrm")
	m.roughness_texture = ph(slug, "rgh")
	m.roughness = rough_mul
	m.uv1_scale = uv
	m.uv1_triplanar = triplanar
	m.uv1_world_triplanar = triplanar
	m.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
	_mat[key] = m
	return m

static func flat(c: Color, rough := 0.6, metal := 0.0, emit := Color.BLACK, emit_e := 0.0) -> StandardMaterial3D:
	var key := "flat_%s_%s_%s_%s_%s" % [c, rough, metal, emit, emit_e]
	if _mat.has(key):
		return _mat[key]
	var m := StandardMaterial3D.new()
	m.albedo_color = c
	m.roughness = rough
	m.metallic = metal
	if emit_e > 0.0:
		m.emission_enabled = true
		m.emission = emit
		m.emission_energy_multiplier = emit_e
	_mat[key] = m
	return m

static func kerb() -> ShaderMaterial:
	if _mat.has("kerb"):
		return _mat["kerb"]
	var m := ShaderMaterial.new()
	m.shader = load("res://shaders/kerb.gdshader")
	m.set_shader_parameter("nrm", tex("res://assets/tex/concrete_nor_1k.jpg"))
	_mat["kerb"] = m
	return m

static func shader(path: String) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = load(path)
	return m
