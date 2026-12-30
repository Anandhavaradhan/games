class_name Track
extends Node3D
## Builds a circuit from TrackData: terrain, road, kerbs, shoulders, barriers, tunnels, bridges, water, props, scenery.

## paved strip between the road edge and the barrier; mountain and coast roads run the barrier close, as in the art
var SHOULDER_W := 3.0
const SHOULDERS := {"city": 2.4, "canyon": 3.0, "alpine": 0.9, "forest": 1.4, "coast": 1.1}
const CHUNK_CELLS := 64
const ROAD_CHUNK := 100

var td: TrackData
var biome := ""
var quality := 2
var hw := 6.0
var wet_mats: Array = []     # materials with a "wetness" parameter
var snow_mats: Array = []    # materials with snow parameters
var night_lights: Array = [] # lights switched on at night / in tunnels
var night_nodes: Array = [] # glare shown only while the lamps are lit
var lamp_mats: Array = []
var front_mats: Array = []  # building fronts: they mirror the evening sky
var water_mats: Array = []
var tunnel_ranges: Array = []
var bridge_ranges: Array = []
var land2 := false           # rebuilt land from tools/world2 (data/world/<id>_{near,mid,outer,far}.scn)

func build(t: TrackData, q: int) -> void:
	td = t
	quality = q
	biome = str(td.world["biome"])
	SHOULDER_W = float(SHOULDERS.get(biome, 3.0))
	hw = td.width * 0.5
	tunnel_ranges = td.ranges("tunnel")
	bridge_ranges = td.ranges("bridge")
	land2 = ResourceLoader.exists("res://data/world/%s_near.scn" % td.id)
	if land2:
		_build_land()
	else:
		_build_terrain()
		_build_far()
	if biome in ["canyon", "alpine"] and not land2:
		_gorge_road()
	_build_road()
	if land2:
		Roadside.new(self).build()
	else:
		_build_barriers()
	if land2 and ResourceLoader.exists("res://data/world/%s_structs.scn" % td.id):
		_build_structs()
	else:
		for r in tunnel_ranges:
			_build_tunnel(int(r[0]), int(r[1]))
		for r in bridge_ranges:
			_build_bridge(int(r[0]), int(r[1]))
	if biome == "city": _old_skids()
	_build_water()
	_build_props()
	if land2:
		var fl := Flora.new()
		fl.name = "Flora"
		add_child(fl)
		fl.build(self)
	if not land2 or biome == "city":
		var sc := preload("res://scripts/scenery.gd").new()
		sc.name = "Scenery"
		add_child(sc)
		sc.build(self)
		if land2:
			var ck := CityKit.new(); ck.name = "City"; add_child(ck); ck.build(self)
	if land2 and FileAccess.file_exists("res://data/world/%s_village.json" % td.id):
		var cv := CityKit.new(); cv.name = "Village"; add_child(cv); cv.build_coast(self)
	if not land2:
		var ts := preload("res://scripts/trackside.gd").new()
		ts.name = "Trackside"
		add_child(ts)
		ts.build(self)

# ---------------------------------------------------------------- helpers
func _wrap(i: int) -> int:
	return (i % td.n + td.n) % td.n

func _in_ranges(i: int, rs: Array, pad := 0) -> bool:
	for r in rs:
		if i >= int(r[0]) - pad and i <= int(r[1]) + pad:
			return true
	return false

func _mesh_instance(arrays: Array, mat: Material, shadows := true, nm := "") -> MeshInstance3D:
	var mesh := ArrayMesh.new()
	mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arrays)
	mesh.surface_set_material(0, mat)
	var mi := MeshInstance3D.new()
	mi.mesh = mesh
	if nm != "":
		mi.name = nm
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadows else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)
	return mi

const L_GROUND := 1   # what a car's body rests on
const L_BARRIER := 4  # barriers: a car meets them as one smooth line (Vehicle._barrier), not as a mesh whose joints can catch it
const L_KERB := 8     # kerbs carry the wheels only

func _static_body(faces: PackedVector3Array, surface: String, layer := L_GROUND) -> StaticBody3D:
	var b := StaticBody3D.new()
	b.collision_layer = layer
	b.collision_mask = 0
	b.set_meta("surface", surface)
	var cs := CollisionShape3D.new()
	var sh := ConcavePolygonShape3D.new()
	sh.backface_collision = true
	sh.set_faces(faces)
	cs.shape = sh
	b.add_child(cs)
	add_child(b)
	return b

static func _faces_from(verts: PackedVector3Array, idx: PackedInt32Array) -> PackedVector3Array:
	var f := PackedVector3Array()
	f.resize(idx.size())
	for k in idx.size():
		f[k] = verts[idx[k]]
	return f

static func _arrays(v: PackedVector3Array, nrm: PackedVector3Array, uv: PackedVector2Array, idx: PackedInt32Array, col := PackedColorArray(), uv2 := PackedVector2Array()) -> Array:
	var a := []
	a.resize(Mesh.ARRAY_MAX)
	a[Mesh.ARRAY_VERTEX] = v
	a[Mesh.ARRAY_NORMAL] = nrm
	if uv.size() > 0:
		a[Mesh.ARRAY_TEX_UV] = uv
	if uv2.size() > 0:
		a[Mesh.ARRAY_TEX_UV2] = uv2
	if col.size() > 0:
		a[Mesh.ARRAY_COLOR] = col
	a[Mesh.ARRAY_INDEX] = idx
	return a

static func _tangents_for(a: Array) -> Array:
	# generate tangents so normal maps work on hand-built meshes
	if a[Mesh.ARRAY_TEX_UV] == null or (a[Mesh.ARRAY_TEX_UV] as PackedVector2Array).is_empty():
		return a
	var st := SurfaceTool.new()
	st.create_from_arrays(a)
	st.generate_tangents()
	return st.commit_to_arrays()

# ---------------------------------------------------------------- terrain
func _build_terrain() -> void:
	var nx := td.hnx
	var nz := td.hnz
	var stride := 1 if quality >= 2 else 2
	var mat := Mats.terrain(biome)
	wet_mats.append(mat)
	snow_mats.append(mat)
	var H := td.heights
	var W := td.weights
	var M := td.holes
	var c := td.cell
	var cz := 0
	while cz < nz - 1:
		var cx := 0
		while cx < nx - 1:
			var ex := mini(cx + CHUNK_CELLS, nx - 1)
			var ez := mini(cz + CHUNK_CELLS, nz - 1)
			var cols := (ex - cx) / stride + 1
			var rows := (ez - cz) / stride + 1
			var v := PackedVector3Array(); v.resize(cols * rows)
			var nr := PackedVector3Array(); nr.resize(cols * rows)
			var co := PackedColorArray(); co.resize(cols * rows)
			var hole := PackedByteArray(); hole.resize(cols * rows)
			var k := 0
			for rz in rows:
				var iz := mini(cz + rz * stride, nz - 1)
				for rx in cols:
					var ix := mini(cx + rx * stride, nx - 1)
					var o := iz * nx + ix
					v[k] = Vector3(td.hx0 + ix * c, H[o], td.hz0 + iz * c)
					var hl := H[iz * nx + maxi(ix - 1, 0)]
					var hr := H[iz * nx + mini(ix + 1, nx - 1)]
					var hd := H[maxi(iz - 1, 0) * nx + ix]
					var hu := H[mini(iz + 1, nz - 1) * nx + ix]
					nr[k] = Vector3(hl - hr, 2.0 * c, hd - hu).normalized()
					co[k] = Color(W[o * 4] / 255.0, W[o * 4 + 1] / 255.0, W[o * 4 + 2] / 255.0, W[o * 4 + 3] / 255.0)
					hole[k] = 1 if M[o] >= 2 else 0 # 1 = collision-only cut under the hill's cover, 2 = open at the portals
					k += 1
			var idx := PackedInt32Array()
			for rz in rows - 1:
				for rx in cols - 1:
					var a := rz * cols + rx
					var b := a + 1
					var d := a + cols
					var e := d + 1
					if hole[a] + hole[b] + hole[d] + hole[e] > 0:
						continue
					idx.append_array([a, b, d, b, e, d])
			if idx.size() > 0:
				var mi := _mesh_instance(_tangents_for(_arrays(v, nr, PackedVector2Array(), idx, co)), mat, true, "Terrain")
				if OS.has_environment("NOTERRAIN"):
					mi.visible = false
				mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON
			cx += CHUNK_CELLS
		cz += CHUNK_CELLS
	_land_body()

## Rebuilt land: meshes baked by tools/world2, detailed beside the road and coarser with distance.
func _build_land() -> void:
	var mat := Mats.land(biome)
	wet_mats.append(mat)
	snow_mats.append(mat)
	for layer: String in ["near", "mid", "outer", "far"]:
		var path := "res://data/world/%s_%s.scn" % [td.id, layer]
		if not ResourceLoader.exists(path):
			continue
		var root: Node3D = (load(path) as PackedScene).instantiate()
		for mi: MeshInstance3D in root.get_children():
			mi.material_override = mat
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if layer in ["near", "mid"] else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			if layer == "far":
				mi.extra_cull_margin = 100.0
		add_child(root)
	_land_body()

## Bridges, linings, portals and galleries modelled by tools/world2/structs.py; lamps and unseen walls are added here.
func _build_structs() -> void:
	var root: Node3D = (load("res://data/world/%s_structs.scn" % td.id) as PackedScene).instantiate()
	for mi: MeshInstance3D in root.get_children():
		var nm := str(mi.name).get_slice("__", 0)
		var m := Mats.struct_mat(biome, nm)
		mi.material_override = m
		if m is ShaderMaterial and not wet_mats.has(m):
			wet_mats.append(m); snow_mats.append(m)
		if nm == "glow":
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			lamp_mats.append(m)
	add_child(root)
	var rs := Roadside.new(self)
	for r in tunnel_ranges:
		for side: float in [-1.0, 1.0]:
			rs.hit(int(r[0]) - 2, int(r[1]) + 2, side, hw + SHOULDER_W + 0.25, 4.0, "concrete")
		if biome == "alpine":
			_portal_lights(int(r[0]), int(r[1]))
		else:
			_tunnel_lamps(int(r[0]), int(r[1]))

func _land_body() -> void:
	var nx := td.hnx
	var nz := td.hnz
	var H := td.heights
	var M := td.holes
	var c := td.cell
	# collision: one heightmap for the whole grid
	var body := StaticBody3D.new()
	body.name = "TerrainBody"
	body.collision_layer = 1
	body.collision_mask = 0
	body.set_meta("surface", Mats.SURFACE[biome])
	var cs := CollisionShape3D.new()
	var hs := HeightMapShape3D.new()
	hs.map_width = nx
	hs.map_depth = nz
	# tunnel bores: punch holes (NaN) where the hole mask is set, so cars can drive under the hill
	var HC := H.duplicate()
	for o in HC.size():
		if M[o] > 0:
			HC[o] = NAN
	hs.map_data = HC
	cs.shape = hs
	cs.scale = Vector3(c, 1.0, c)
	cs.position = Vector3(td.hx0 + (nx - 1) * c * 0.5, 0.0, td.hz0 + (nz - 1) * c * 0.5)
	body.add_child(cs)
	add_child(body)

## Distant backdrop: mountains, mesas or coastline out to about 9 km, no collision.
func _build_far() -> void:
	var fw: Dictionary = td.world.get("far", {})
	if fw.is_empty() or not FileAccess.file_exists("res://data/world/%s_far.bin" % td.id):
		return
	var H := FileAccess.get_file_as_bytes("res://data/world/%s_far.bin" % td.id).to_float32_array()
	var n := int(fw["n"]); var c := float(fw["cell"]); var x0 := float(fw["x0"]); var z0 := float(fw["z0"])
	var stride := 1 if quality >= 2 else 2
	var mat := Mats.terrain_far(biome)
	var m := n / stride
	# the alpine art's massifs show dark rock ribs and couloirs streaking down through the snow
	var rib := FastNoiseLite.new()
	rib.noise_type = FastNoiseLite.TYPE_SIMPLEX_SMOOTH
	rib.frequency = 0.0022
	rib.fractal_octaves = 3
	var v := PackedVector3Array(); v.resize(m * m)
	var nr := PackedVector3Array(); nr.resize(m * m)
	var co := PackedColorArray(); co.resize(m * m)
	for rz in m:
		var iz := mini(rz * stride, n - 1)
		for rx in m:
			var ix := mini(rx * stride, n - 1)
			var h := H[iz * n + ix]
			var hl := H[iz * n + maxi(ix - 1, 0)]; var hr := H[iz * n + mini(ix + 1, n - 1)]
			var hd := H[maxi(iz - 1, 0) * n + ix]; var hu := H[mini(iz + 1, n - 1) * n + ix]
			var nn := Vector3(hl - hr, 2.0 * c, hd - hu).normalized()
			var k := rz * m + rx
			v[k] = Vector3(x0 + ix * c, h, z0 + iz * c)
			nr[k] = nn
			var rock := clampf((0.9 - nn.y) * 4.0, 0.0, 1.0)
			match biome:
				"alpine":
					var px := x0 + ix * c; var pz := z0 + iz * c
					# ribs run down the fall line: stretch the noise across the slope, not along it
					var gx := Vector2(nn.x, nn.z)
					var q := Vector2(px, pz)
					var along := q.dot(gx.normalized()) if gx.length() > 0.02 else 0.0
					var across := q.dot(Vector2(-gx.y, gx.x).normalized()) if gx.length() > 0.02 else 0.0
					var r2 := absf(rib.get_noise_2d(across * 2.2, along * 0.35))
					var rk := clampf((0.78 - nn.y) * 4.0 + (0.18 - r2) * 2.6 * clampf((0.93 - nn.y) * 5.0, 0.0, 1.0), 0.0, 1.0)
					co[k] = Color(0.0, rk, 0.0, 1.0 - rk)
				"canyon":
					co[k] = Color(1.0 - rock, rock, 0.0, 0.0)
				"coast":
					co[k] = Color(1.0 - rock, rock, 0.0, 0.0) if h > -20.0 else Color(0, 0, 1, 0)
				_:
					co[k] = Color(1.0 - rock, rock, 0.0, 0.0)
	var idx := PackedInt32Array()
	for rz in m - 1:
		for rx in m - 1:
			var a := rz * m + rx
			idx.append_array([a, a + 1, a + m, a + 1, a + m + 1, a + m])
	var mi := _mesh_instance(_tangents_for(_arrays(v, nr, PackedVector2Array(), idx, co)), mat, false, "FarTerrain")
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	mi.extra_cull_margin = 200.0

## The canyon drop art looks down on a second road snaking along the gorge floor far below: a scenery ribbon, no collision.
func _gorge_road() -> void:
	if not td.sections.has("drop"):
		return
	var dr: Array = td.sections["drop"]
	var c := Vector3.ZERO
	for k in range(0, td.n, 8):
		c += td.pts[k]
	c /= float((td.n + 7) / 8)
	var v := PackedVector3Array(); var nr := PackedVector3Array(); var uv := PackedVector2Array(); var idx := PackedInt32Array()
	var a0 := int(dr[0]) - 30; var a1 := int(dr[1]) + 60
	var cnt := 0
	var prev := Vector3.INF
	var along := 0.0
	for s in range(a0, a1):
		var i := _wrap(s)
		var out := td.right[i] if (td.pts[i] - c).dot(td.right[i]) > 0.0 else -td.right[i]
		var t := float(s - a0) / float(a1 - a0)
		# swing across the floor in long S-bends, as the art's lower road does
		var off := 150.0 + 45.0 * sin(t * TAU * 2.3) + 20.0 * sin(t * TAU * 5.1 + 1.0)
		var p := td.pts[i] + out * off
		var side := out.cross(Vector3.UP).normalized()
		var hgt := td.height_at(p.x, p.z) + 0.6
		var q := Vector3(p.x, hgt, p.z)
		if prev != Vector3.INF:
			along += q.distance_to(prev)
		prev = q
		for e: float in [-4.0, 4.0]:
			var w := q + out * e
			w.y = maxf(td.height_at(w.x, w.z), hgt - 0.6) + 0.6
			v.append(w); nr.append(Vector3.UP); uv.append(Vector2(e, along))
		cnt += 1
	for k in cnt - 1:
		var q0 := k * 2
		idx.append_array([q0, q0 + 2, q0 + 1, q0 + 1, q0 + 2, q0 + 3])
	var mi := _mesh_instance(_arrays(v, nr, uv, idx), Mats.road(biome), false, "GorgeRoad")
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF

# ---------------------------------------------------------------- road, shoulders, kerbs
## Sections whose art shows red and white kerbs the whole way along, not only through the bends.
const KERB_SECTIONS := {"city": ["drop"], "forest": ["straight", "chicane", "drop"], "alpine": ["straight"]}

func _corner_kerb(i: int) -> bool:
	if td.covered[i] == 1:
		return false
	if td.tag[i] in KERB_SECTIONS.get(biome, []):
		return true
	if land2 and (td.tag[i] == "bridge" or (td.tag[i] == "straight" and biome in ["city", "coast"])):
		return true
	var m := 0.0
	for k in range(-6, 7, 3):
		m = maxf(m, absf(td.curv[_wrap(i + k)]))
	return m > 0.0045

func _build_road() -> void:
	var n := td.n
	var lat_count := int(ceil(td.width)) + 1
	var rmat := Mats.road2(biome) if land2 else Mats.road(biome)
	rmat.set_shader_parameter("half_width", hw)
	rmat.set_shader_parameter("start_s", td.start * td.step)
	rmat.set_shader_parameter("lap_len", td.n * td.step)
	if biome == "alpine" and td.sections.has("hairpin"):
		# the Stelvio art shows packed snow and ruts on the hairpin; the other views have dry, ploughed tarmac
		var hr: Array = td.sections["hairpin"]
		rmat.set_shader_parameter("snow_zone", Vector2(float(hr[0]) * td.step - 60.0, float(hr[1]) * td.step + 60.0))
		rmat.set_shader_parameter("snow_outside", 0.0)
	wet_mats.append(rmat)
	snow_mats.append(rmat)
	var smat := Mats.pbr(Mats.SHOULDER[biome], Vector3(0.25, 0.25, 0.25), Color(0.6, 0.6, 0.62) if biome == "city" else Color(0.85, 0.85, 0.85), true)
	wet_mats.append(smat)
	var kmat := Mats.kerb2(biome) if land2 else Mats.kerb()
	if land2:
		snow_mats.append(kmat)
	else:
		kmat.set_shader_parameter("dust", 0.85 if biome == "canyon" else 0.0)
	wet_mats.append(kmat)
	var c0 := 0
	while c0 < n:
		var c1 := mini(c0 + ROAD_CHUNK, n)   # samples c0..c1 inclusive (c1 may equal n -> wraps to 0)
		# road
		var v := PackedVector3Array(); var nr := PackedVector3Array(); var uv := PackedVector2Array(); var co := PackedColorArray()
		var idx := PackedInt32Array()
		for s in range(c0, c1 + 1):
			var i := _wrap(s)
			var p := td.pts[i]; var r := td.right[i]; var u := td.up[i]
			var lo := td.line_off[i]
			for l in lat_count:
				var x := -hw + td.width * float(l) / float(lat_count - 1)
				v.append(p + r * x)
				nr.append(u)
				uv.append(Vector2(x, s * td.step))
				var rub := exp(-pow((x - lo) / 1.5, 2.0)) * 0.75 + exp(-pow((x - lo - 2.2) / 0.7, 2.0)) * 0.2 + exp(-pow((x - lo + 2.2) / 0.7, 2.0)) * 0.2
				co.append(Color(clampf(rub, 0.0, 1.0), 0, 0, _daylight(i) if land2 else 1.0))
		for s in range(c1 - c0):
			for l in lat_count - 1:
				var a := s * lat_count + l
				var b := a + 1
				var d := a + lat_count
				var e := d + 1
				idx.append_array([a, d, b, b, d, e])
		_mesh_instance(_tangents_for(_arrays(v, nr, uv, idx, co)), rmat, false, "Road")
		_static_body(_faces_from(v, idx), "asphalt")
		# shoulders + skirts and kerbs (both sides)
		for side: float in [-1.0, 1.0]:
			var sv := PackedVector3Array(); var sn := PackedVector3Array(); var su := PackedVector2Array(); var si := PackedInt32Array()
			var kv := PackedVector3Array(); var kn := PackedVector3Array(); var ku := PackedVector2Array(); var ki := PackedInt32Array()
			for s in range(c0, c1 + 1):
				var i := _wrap(s)
				var p := td.pts[i]; var r := td.right[i] * side; var u := td.up[i]
				var sz := s * td.step
				var on_bridge := td.tag[i] == "bridge"
				var drop := 0.0 if on_bridge else 0.55
				sv.append(p + r * hw + u * -0.01); sn.append(u); su.append(Vector2(0, sz))
				sv.append(p + r * (hw + SHOULDER_W) + u * -0.04); sn.append(u); su.append(Vector2(SHOULDER_W, sz))
				sv.append(p + r * (hw + SHOULDER_W + 0.6) - u * drop); sn.append((u + r).normalized()); su.append(Vector2(SHOULDER_W + 0.8, sz))
				# kerb profile (raised rumble strip)
				var kk := _corner_kerb(i)
				var ky := 0.0 if kk else -0.035
				if land2:
					# precast blocks: a low bevel from the tarmac, a gently crowned top, a square outer edge
					kv.append(p + r * (hw - 0.1) + u * (0.004 + ky)); kn.append((u - r * 0.35).normalized()); ku.append(Vector2(0, sz))
					kv.append(p + r * (hw + 0.1) + u * (0.05 + ky)); kn.append((u - r * 0.12).normalized()); ku.append(Vector2(0.2, sz))
					kv.append(p + r * (hw + 0.92) + u * (0.085 + ky)); kn.append(u); ku.append(Vector2(1.0, sz))
					kv.append(p + r * (hw + 0.98) + u * (-0.06 + ky)); kn.append((u * 0.4 + r).normalized()); ku.append(Vector2(1.15, sz))
				else:
					kv.append(p + r * (hw - 0.3) + u * (0.005 + ky)); kn.append(u); ku.append(Vector2(0, sz))
					kv.append(p + r * (hw + 0.05) + u * (0.06 + ky)); kn.append((u - r * 0.25).normalized()); ku.append(Vector2(0.5, sz))
					kv.append(p + r * (hw + 0.6) + u * (0.035 + ky)); kn.append((u + r * 0.1).normalized()); ku.append(Vector2(1.0, sz))
					kv.append(p + r * (hw + 0.75) + u * (-0.03 + ky)); kn.append((u + r).normalized()); ku.append(Vector2(1.2, sz))
			for s in range(c1 - c0):
				for l in 2:
					var a := s * 3 + l
					if side > 0.0:
						si.append_array([a, a + 3, a + 1, a + 1, a + 3, a + 4])
					else:
						si.append_array([a, a + 1, a + 3, a + 1, a + 4, a + 3])
				var i := _wrap(c0 + s)
				# kerbs only through corners, as in the art; straights keep a plain painted edge
				if td.covered[i] != 1 and td.covered[_wrap(i + 1)] != 1 and (land2 or td.tag[i] != "bridge") and (_corner_kerb(i) or _corner_kerb(_wrap(i + 1))):
					for l in 3:
						var a := s * 4 + l
						if side > 0.0:
							ki.append_array([a, a + 4, a + 1, a + 1, a + 4, a + 5])
						else:
							ki.append_array([a, a + 1, a + 4, a + 1, a + 5, a + 4])
			if land2:
				_verge(c0, c1, side)
			else:
				_mesh_instance(_tangents_for(_arrays(sv, sn, su, si)), smat, false, "Shoulder")
			_static_body(_faces_from(sv, si), "kerb" if biome == "city" else ("snow" if biome == "alpine" else "gravel"))
			if ki.size() > 0:
				_mesh_instance(_tangents_for(_arrays(kv, kn, ku, ki)), kmat, false, "Kerb")
				_static_body(_faces_from(kv, ki), "kerb", L_KERB)
		c0 = c1

## how much sky light reaches sample i: 1 outside, falling away inside a tunnel
func _daylight(i: int) -> float:
	var best := 1.0
	for r in tunnel_ranges:
		var a := int(r[0]); var b := int(r[1])
		if i >= a and i <= b and biome != "alpine":
			best = minf(best, 0.07 + 0.93 * exp(-float(mini(i - a, b - i)) * td.step / 9.0))
	return best

## The strip between tarmac and barrier: the same soil as the land beyond, a little uneven, so no seam shows.
func _verge(c0: int, c1: int, side: float) -> void:
	# a deck is paved from joint to joint: split the strip where a bridge starts or ends
	for q in range(c0 + 1, c1):
		if (td.tag[_wrap(q)] == "bridge") != (td.tag[_wrap(q + 1)] == "bridge"):
			_verge(c0, q, side); _verge(q, c1, side)
			return
	var v := PackedVector3Array(); var nr := PackedVector3Array(); var co := PackedColorArray(); var idx := PackedInt32Array(); var uv := PackedVector2Array()
	var xs := PackedFloat32Array([hw - 0.12, hw + 0.25, hw + SHOULDER_W * 0.4, hw + SHOULDER_W * 0.75, hw + SHOULDER_W + 0.25, hw + SHOULDER_W + 1.3])
	var ys := PackedFloat32Array([-0.03, -0.012, 0.0, 0.0, -0.02, -0.4])
	var deck := td.tag[_wrap(c0 + 1)] == "bridge" and td.tag[_wrap(c1)] == "bridge"
	if deck:
		ys[5] = -0.02
	var m := xs.size()
	var paved := biome == "city" or deck
	for s in range(c0, c1 + 1):
		var i := _wrap(s)
		var p := td.pts[i]; var r := td.right[i] * side; var u := td.up[i]
		for k in m:
			var q := p + r * xs[k]
			var h := 0.0 if k < 2 or k > 4 else 0.05 * sin(q.x * 0.9 + 1.3 * sin(q.z * 0.31)) * sin(q.z * 0.7 + sin(q.x * 0.43)) 
			v.append(q + u * (ys[k] + (h if not paved else 0.0))); nr.append(u); uv.append(Vector2(xs[k], s * td.step))
			var g := 0.5 + 0.5 * sin(q.x * 0.21 + 2.0 * sin(q.z * 0.11)) * sin(q.z * 0.17)
			if paved:
				co.append(Color(0.0, 0.0, 0.0, [1.0, 1.0, 1.0, 1.0, 0.7, 0.5][k] * _daylight(i)))
				continue
			co.append(Color(0.0, g * [0.0, 0.2, 0.7, 0.9, 1.0, 1.0][k], [0.9, 0.7, 0.35, 0.2, 0.3, 0.3][k], [0.9, 1.0, 1.0, 1.0, 0.75, 0.6][k] * _daylight(i)))
	for s in c1 - c0:
		for k in m - 1:
			var a := s * m + k
			if side > 0.0:
				idx.append_array([a, a + m, a + 1, a + 1, a + m, a + m + 1])
			else:
				idx.append_array([a, a + 1, a + m, a + 1, a + m + 1, a + m])
	if paved and not wet_mats.has(Mats.apron(biome)):
		wet_mats.append(Mats.apron(biome))
	_mesh_instance(_tangents_for(_arrays(v, nr, uv, idx, co)), Mats.land(biome) if not paved else Mats.apron(biome), false, "Verge")

# ---------------------------------------------------------------- extrusion helper
## Extrude a 2D profile (x = lateral outward from base offset, y = height) along samples a..b on one side.
## Profile points are pairs of segment endpoints [p0, p1, p2...] drawn as a polyline. Returns the node.
func _extrude(a: int, b: int, side: float, base: float, prof: PackedVector2Array, mat: Material, uv_scale := 1.0, collide := "", shadows := true, closed_ends := false, normal_up := 0.0) -> MeshInstance3D:
	var v := PackedVector3Array(); var nr := PackedVector3Array(); var uv := PackedVector2Array(); var idx := PackedInt32Array()
	var segs := prof.size() - 1
	var cnt := b - a + 1
	# accumulate profile length for v coordinate
	var plen := PackedFloat32Array([0.0])
	for k in segs:
		plen.append(plen[k] + prof[k].distance_to(prof[k + 1]))
	for s in range(a, b + 1):
		var i := _wrap(s)
		var p := td.pts[i]; var r := td.right[i] * side; var u := Vector3.UP
		var along := s * td.step
		for k in segs:
			var p0 := prof[k]; var p1 := prof[k + 1]
			var d := (p1 - p0).normalized()
			var n2 := Vector2(d.y, -d.x)   # outward-ish normal for a polyline drawn bottom->top on the road side
			var nn := (r * n2.x + u * n2.y).normalized() * -1.0
			if normal_up > 0.0:
				# lean the normal towards the sky so a face turned from the sun still reads as pale concrete in shade
				nn = (nn + u * normal_up).normalized()
			v.append(p + r * (base + p0.x) + u * p0.y); nr.append(nn); uv.append(Vector2(along * uv_scale, plen[k] * uv_scale))
			v.append(p + r * (base + p1.x) + u * p1.y); nr.append(nn); uv.append(Vector2(along * uv_scale, plen[k + 1] * uv_scale))
	var stride := segs * 2
	for s in cnt - 1:
		for k in segs:
			var q := s * stride + k * 2
			var q2 := q + stride
			if side > 0.0:
				idx.append_array([q, q + 1, q2, q + 1, q2 + 1, q2])
			else:
				idx.append_array([q, q2, q + 1, q + 1, q2, q2 + 1])
	var mi := _mesh_instance(_tangents_for(_arrays(v, nr, uv, idx)), mat, shadows, "Extrude")
	if collide != "":
		_static_body(_faces_from(v, idx), collide, L_BARRIER)
	return mi

## Splits [0, n) into runs where pred(i) is true. Returns [[a, b], ...] (b inclusive, may run past n for wrap).
func _runs(pred: Callable) -> Array:
	var out := []
	var n := td.n
	var start := -1
	for i in n:
		if not pred.call(i):
			start = i
			break
	if start < 0:
		return [[0, n]]
	var s := start + 1
	var cur := -1
	while s <= start + n:
		var i := _wrap(s)
		var ok: bool = s < start + n and pred.call(i)
		if ok and cur < 0:
			cur = s
		elif not ok and cur >= 0:
			out.append([cur, s])   # include one extra sample to close the gap
			cur = -1
		s += 1
	return out

# ---------------------------------------------------------------- barriers
func _build_barriers() -> void:
	var open := func(i: int) -> bool: return td.covered[i] == 0
	var runs := _runs(open)
	var base := hw + SHOULDER_W + 0.25
	for side: float in [-1.0, 1.0]:
		for r in runs:
			var a := int(r[0]); var b := int(r[1])
			match biome:
				"city":
					# street circuit in the art: steel guardrail with a tall catch fence behind it; the hill climb in the
					# drop and straightaway art run between precast concrete walls instead, the catch fence only on the hillside
					var cen := _centre_xz()
					var in_drop := func(k: int) -> bool:
						for o in [0, 12, -12]:
							if td.tag[_wrap(k + o)] in ["drop", "straight"]:
								return true
						return false
					var j0 := a
					while j0 <= b:
						var dr: bool = in_drop.call(j0)
						var j1 := j0
						while j1 + 1 <= b and in_drop.call(j1 + 1) == dr:
							j1 += 1
						if dr:
							_jersey(j0, j1, side, base, 0.84, true)
						else:
							_armco(j0, j1, side, base, 3)
						j0 = j1 + 1
					# the catch fence stops at the harbour bridge, where the art has an open railing over the water
					var no_fence := func(k: int) -> bool:
						var w := _wrap(k)
						if td.tag[w] == "bridge":
							return true
						return td.tag[w] == "drop" and (Vector2(td.pts[w].x, td.pts[w].z) - cen).dot(Vector2(td.right[w].x, td.right[w].z) * side) > 0.0
					var k0 := a
					while k0 <= b:
						var nf: bool = no_fence.call(k0)
						var k1 := k0
						while k1 + 1 <= b and no_fence.call(k1 + 1) == nf:
							k1 += 1
						if not nf:
							_fence(k0, k1, side, base + 0.35, 4.2)
						k0 = k1 + 1
				"coast":
					# the art has a limestone balustrade where the road hangs over the sea, a rubble wall elsewhere
					var sea := func(i: int) -> bool:
						var q := td.pts[_wrap(i)] + td.right[_wrap(i)] * side * (base + 7.0)
						return td.height_at(q.x, q.z) < td.pts[_wrap(i)].y - 3.0
					var s0 := a
					while s0 <= b:
						var is_sea: bool = sea.call(s0)
						var s1 := s0
						while s1 + 1 <= b and sea.call(s1 + 1) == is_sea:
							s1 += 1
						# short flickers join the run before them
						if s1 - s0 < 6 and s0 > a:
							is_sea = sea.call(s0 - 1)
						var hp: Array = td.sections.get("hairpin", [-999, -999])
						if is_sea:
							# balustrade round the hairpin, as in its art; elsewhere (the chicane and drop art)
							# a chunky dressed-limestone parapet over the drop to the sea
							var near := func(k: int) -> bool:
								var w := _wrap(k)
								return w > int(hp[0]) - 60 and w < int(hp[1]) + 130
							var k0 := s0
							while k0 <= s1:
								var nh: bool = near.call(k0)
								var k1 := k0
								while k1 + 1 <= s1 and near.call(k1 + 1) == nh:
									k1 += 1
								if nh:
									_balustrade(maxi(k0 - 1, a), mini(k1 + 1, b), side, base)
								else:
									_parapet(maxi(k0 - 1, a), mini(k1 + 1, b), side, base)
								k0 = k1 + 1
						else:
							_stone_wall(maxi(s0 - 1, a), mini(s1 + 1, b), side, base)
						s0 = s1 + 1
				"canyon":
					# plain weathered concrete blocks, as in the art (the scanned blocks carried painted stripes)
					_jersey(a, b, side, base, 0.72, true)
				"forest":
					_armco(a, b, side, base, 2)
				_:
					_armco(a, b, side, base)
		if biome == "alpine":
			_snow_poles(side, base + 1.2)
			if not (land2 and ResourceLoader.exists("res://data/world/%s_structs.scn" % td.id)): _snow_banks(side, base)

## +1 when the right-hand side of the road faces out of the loop
var _cside := 0.0
func _centre_side() -> float:
	if _cside == 0.0:
		var a := 0.0
		for i in td.n:
			var p := td.pts[i]; var q := td.pts[_wrap(i + 1)]
			a += p.x * q.z - q.x * p.z
		var p0 := td.pts[0]; var r0 := td.right[0]; var f0 := td.fwd[0]
		_cside = -signf(a) * signf(f0.x * r0.z - f0.z * r0.x)
	return _cside

func _centre_xz() -> Vector2:
	var c := Vector2.ZERO
	for k in range(0, td.n, 8):
		c += Vector2(td.pts[k].x, td.pts[k].z)
	return c / float((td.n + 7) / 8)

func _jersey(a: int, b: int, side: float, base: float, bright := 0.92, own_mesh := false) -> void:
	var prof := PackedVector2Array([Vector2(0.0, -0.4), Vector2(0.0, 0.08), Vector2(0.18, 0.3), Vector2(0.27, 0.95), Vector2(0.45, 0.95), Vector2(0.45, -0.4)])
	var m := Mats.pbr("concrete_wall_008", Vector3(0.5, 0.5, 0.5), Color(bright, bright * 0.95, bright * 0.86), true)
	wet_mats.append(m)
	var wall := _extrude(a, b, side, base, prof, m, 1.0, "concrete", true, false, 1.8 if own_mesh else 0.0)
	if not own_mesh and ResourceLoader.exists("res://assets/scenery/props/barrier_jersey.glb"):
		# the photo-scanned precast blocks (trackside.gd) are drawn instead; this wall only keeps the collision
		wall.visible = false
		return
	# separate precast blocks, as in the art: a dark joint every two points (about 4 m)
	var joint := BoxMesh.new(); joint.size = Vector3(0.3, 0.9, 0.03)
	var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.mesh = joint
	var xf: Array = []
	for s in range(a, b, 2):
		var i := _wrap(s)
		var p := td.pts[i] + td.right[i] * side * (base + 0.3) + Vector3.UP * 0.47
		xf.append(Transform3D(Basis.looking_at(td.fwd[i]), p))
	mm.instance_count = xf.size()
	for k in xf.size():
		mm.set_instance_transform(k, xf[k])
	var mi := MultiMeshInstance3D.new(); mi.multimesh = mm; mi.material_override = Mats.flat(Color(0.34, 0.32, 0.29), 0.9, 0.0)
	add_child(mi)

func _fence(a: int, b: int, side: float, base: float, h: float) -> void:
	var fm := StandardMaterial3D.new()
	fm.albedo_texture = Mats.tex("res://assets/tex/fence.png")
	# blended, not cut out: past a few metres the wires are thinner than a pixel, and a cut-out mesh turned the
	# skyline behind it into speckle; blended it fades to the light veil the art shows
	fm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_DEPTH_PRE_PASS
	fm.cull_mode = BaseMaterial3D.CULL_DISABLED
	fm.metallic = 0.45
	fm.roughness = 0.5
	fm.albedo_color = Color(0.78, 0.8, 0.82)
	fm.uv1_scale = Vector3(0.5, 0.5, 1)
	# plain mipmaps, so the thin wires thin out with distance and the far side of a bend reads as a light mesh,
	# not a solid wall (anisotropic filtering kept every wire sharp at grazing angles)
	fm.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS
	var prof := PackedVector2Array([Vector2(0.0, 0.95), Vector2(0.0, h), Vector2(-0.9, h + 0.7)])
	_extrude(a, b, side, base, prof, fm, 1.0, "", true)
	# posts every 4 m
	var post := BoxMesh.new(); post.size = Vector3(0.1, h + 0.6, 0.1)
	var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.mesh = post
	var xf: Array = []
	for s in range(a, b, 2):
		var i := _wrap(s)
		var p := td.pts[i] + td.right[i] * side * base + Vector3.UP * ((h + 0.6) * 0.5 + 0.35)
		xf.append(Transform3D(Basis.looking_at(td.fwd[i]), p))
	mm.instance_count = xf.size()
	for k in xf.size():
		mm.set_instance_transform(k, xf[k])
	var mi := MultiMeshInstance3D.new(); mi.multimesh = mm; mi.material_override = Mats.flat(Color(0.55, 0.57, 0.6), 0.4, 0.8)
	add_child(mi)

func _armco(a: int, b: int, side: float, base: float, rails := 1) -> void:
	var m := Mats.flat(Color(0.5, 0.52, 0.54), 0.55, 0.8)
	# W-beam (two rounded ribs), stacked for the double and triple rails in the art
	var top := 0.78
	for k in rails:
		var z0 := 0.42 + 0.33 * k
		var prof := PackedVector2Array()
		for j in 13:
			var u := float(j) / 12.0
			prof.append(Vector2(0.09 * (0.5 - 0.5 * cos(u * TAU * 2.0)), z0 + 0.31 * u))
		_extrude(a, b, side, base, prof, m, 1.0, "metal" if k == 0 else "")
		top = z0 + 0.3
	# back face so it reads from behind
	var prof2 := PackedVector2Array([Vector2(0.09, top), Vector2(0.09, 0.48)])
	_extrude(a, b, side, base, prof2, m, 1.0, "", false)
	# collision wall to stop cars going under
	var prof3 := PackedVector2Array([Vector2(0.03, -0.5), Vector2(0.03, 1.1)])
	var wall := _extrude(a, b, side, base, prof3, m, 1.0, "metal", false)
	wall.visible = false
	var post := BoxMesh.new(); post.size = Vector3(0.15, top + 0.07, 0.1)
	var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.mesh = post
	var xf: Array = []
	for s in range(a, b, 1):
		var i := _wrap(s)
		var p := td.pts[i] + td.right[i] * side * (base + 0.12) + Vector3.UP * ((top + 0.07) * 0.5 - 0.12)
		xf.append(Transform3D(Basis.looking_at(td.fwd[i]), p))
	mm.instance_count = xf.size()
	for k in xf.size():
		mm.set_instance_transform(k, xf[k])
	var mi := MultiMeshInstance3D.new(); mi.multimesh = mm; mi.material_override = Mats.flat(Color(0.32, 0.33, 0.34), 0.6, 0.6)
	add_child(mi)

func _stone_wall(a: int, b: int, side: float, base: float) -> void:
	var prof := PackedVector2Array([Vector2(0.0, -0.6), Vector2(0.0, 0.78), Vector2(0.55, 0.82), Vector2(0.6, -0.6)])
	var m := Mats.pbr("stone_wall", Vector3(0.6, 0.6, 0.6), Color(1.0, 0.96, 0.9), true)
	wet_mats.append(m)
	_extrude(a, b, side, base, prof, m, 1.0, "stone")

func _parapet(a: int, b: int, side: float, base: float) -> void:
	var blocks := Mats.pbr("sandstone_blocks_08", Vector3(0.45, 0.45, 0.45), Color(0.98, 0.93, 0.84), true)
	var cap := Mats.pbr("sandstone_blocks_08", Vector3(0.9, 0.9, 0.9), Color(1.05, 1.0, 0.9), true)
	wet_mats.append(blocks); wet_mats.append(cap)
	_extrude(a, b, side, base, PackedVector2Array([Vector2(0.0, -0.8), Vector2(0.0, 0.86), Vector2(0.62, 0.86), Vector2(0.62, -0.8)]), blocks, 1.0, "stone")
	_extrude(a, b, side, base, PackedVector2Array([Vector2(-0.05, 0.84), Vector2(-0.05, 1.0), Vector2(0.67, 1.0), Vector2(0.67, 0.84), Vector2(-0.05, 0.84)]), cap, 1.0, "")

func _balustrade(a: int, b: int, side: float, base: float) -> void:
	var stone := Mats.pbr("concrete_wall_008", Vector3(0.35, 0.35, 0.35), Color(1.12, 1.06, 0.92), true)
	var lime := Mats.pbr("concrete_wall_008", Vector3(0.5, 0.5, 0.5), Color(1.3, 1.24, 1.08), true)
	wet_mats.append(stone); wet_mats.append(lime)
	_extrude(a, b, side, base, PackedVector2Array([Vector2(0.0, -0.6), Vector2(0.0, 0.26), Vector2(0.04, 0.3), Vector2(0.44, 0.3), Vector2(0.44, -0.6)]), stone, 1.0, "")
	_extrude(a, b, side, base, PackedVector2Array([Vector2(-0.03, 0.84), Vector2(-0.03, 0.96), Vector2(0.03, 1.0), Vector2(0.41, 1.0), Vector2(0.47, 0.96), Vector2(0.47, 0.84), Vector2(-0.03, 0.84)]), lime, 1.0, "")
	# the barrier the cars hit: the full height, invisible
	var hit := _extrude(a, b, side, base, PackedVector2Array([Vector2(0.0, -0.6), Vector2(0.0, 1.0), Vector2(0.44, 1.0), Vector2(0.44, -0.6)]), lime, 1.0, "stone", false)
	hit.visible = false
	# turned balusters between the plinth and the rail
	var st := SurfaceTool.new()
	st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var prof := [[0.075, 0.0], [0.075, 0.05], [0.045, 0.1], [0.05, 0.16], [0.088, 0.3], [0.07, 0.42], [0.038, 0.47], [0.05, 0.5], [0.075, 0.54], [0.075, 0.56]]
	var segn := 10
	for k in prof.size() - 1:
		for j in segn:
			var a0 := TAU * j / segn; var a1 := TAU * (j + 1) / segn
			var r0: float = prof[k][0]; var y0: float = prof[k][1]; var r1: float = prof[k + 1][0]; var y1: float = prof[k + 1][1]
			var q := [Vector3(cos(a0) * r0, y0, sin(a0) * r0), Vector3(cos(a1) * r0, y0, sin(a1) * r0), Vector3(cos(a1) * r1, y1, sin(a1) * r1), Vector3(cos(a0) * r1, y1, sin(a0) * r1)]
			for t: int in [0, 2, 1, 0, 3, 2]:
				st.set_normal(Vector3(q[t].x, 0.0, q[t].z).normalized())
				st.set_uv(Vector2(float(j) / segn, q[t].y))
				st.add_vertex(q[t])
	var bm := st.commit()
	var xf: Array = []
	var gap := 0.34
	for s in range(a, b):
		var i0 := _wrap(s); var i1 := _wrap(s + 1)
		var p0 := td.pts[i0] + td.right[i0] * side * (base + 0.22)
		var p1 := td.pts[i1] + td.right[i1] * side * (base + 0.22)
		var cnt := maxi(1, int(round(p0.distance_to(p1) / gap)))
		for k in cnt:
			var p := p0.lerp(p1, float(k) / cnt)
			xf.append(Transform3D(Basis(), p + Vector3.UP * 0.29))
	var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.mesh = bm
	mm.instance_count = xf.size()
	for k in xf.size():
		mm.set_instance_transform(k, xf[k])
	var mi := MultiMeshInstance3D.new(); mi.multimesh = mm; mi.material_override = lime
	mi.visibility_range_end = 260.0
	add_child(mi)

## Ploughed snow piled along the edges, against and behind the barrier, as in the Stelvio art.
func _snow_banks(side: float, base: float) -> void:
	var m := Mats.pbr("snow_02", Vector3(0.22, 0.22, 0.22), Color(1.02, 1.03, 1.06), true)
	snow_mats.append(m)
	var prof := PackedVector2Array([Vector2(-0.8, -0.05), Vector2(-0.5, 0.18), Vector2(-0.2, 0.33), Vector2(0.3, 0.4), Vector2(1.0, 0.62), Vector2(2.0, 0.72), Vector2(3.0, 0.4), Vector2(4.0, -0.5)])
	var open := func(i: int) -> bool: return td.covered[i] == 0 and td.tag[i] != "bridge"
	for r in _runs(open):
		_extrude(int(r[0]), int(r[1]), side, base, prof, m, 0.6, "", true)

func _snow_poles(side: float, off: float) -> void:
	var pole := CylinderMesh.new(); pole.top_radius = 0.055; pole.bottom_radius = 0.06; pole.height = 2.6; pole.radial_segments = 8
	var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.mesh = pole
	var xf: Array = []
	for i in range(0, td.n, 10):
		if td.covered[i] == 1:
			continue
		var p := td.pts[i] + td.right[i] * side * off + Vector3.UP * 1.3
		xf.append(Transform3D(Basis(), p))
	mm.instance_count = xf.size()
	for k in xf.size():
		mm.set_instance_transform(k, xf[k])
	var m := Mats.shader("res://shaders/pole.gdshader")
	var mi := MultiMeshInstance3D.new(); mi.multimesh = mm; mi.material_override = m
	add_child(mi)

# ---------------------------------------------------------------- tunnels
func _tunnel_profile() -> PackedVector2Array:
	# inner surface, from the left floor up over the roof to the right floor (x lateral, y height)
	var w := hw + SHOULDER_W + 0.4
	var p := PackedVector2Array()
	p.append(Vector2(-w, -0.3))
	p.append(Vector2(-w, 4.6))
	for k in range(1, 12):
		var t := float(k) / 12.0
		var ang := PI - t * PI
		p.append(Vector2(cos(ang) * w, 4.6 + sin(ang) * 2.8))
	p.append(Vector2(w, 4.6))
	p.append(Vector2(w, -0.3))
	return p

func _build_tunnel(a: int, b: int) -> void:
	if biome == "alpine":
		_build_gallery(a, b)
		return
	var prof := _tunnel_profile()
	var wall_m := Mats.pbr("concrete_wall_008", Vector3(0.35, 0.35, 0.35), Color(0.82, 0.82, 0.8), true).duplicate() as StandardMaterial3D
	# the lining is seen from inside only; draw both faces so no winding slip can leave it see-through
	wall_m.cull_mode = BaseMaterial3D.CULL_DISABLED
	if biome == "city":
		# the harbour art's tunnel is cool grey concrete under white strip lights
		wall_m = Mats.pbr("concrete_wall_008", Vector3(0.35, 0.35, 0.35), Color(0.66, 0.69, 0.72), true).duplicate() as StandardMaterial3D
		wall_m.cull_mode = BaseMaterial3D.CULL_DISABLED
	if biome == "forest":
		# the forest art's bore is dark, weathered concrete lit warm by the ceiling strips
		wall_m = Mats.pbr("concrete_wall_008", Vector3(0.35, 0.35, 0.35), Color(0.66, 0.48, 0.32), true).duplicate() as StandardMaterial3D
		wall_m.cull_mode = BaseMaterial3D.CULL_DISABLED
	if biome == "canyon" or biome == "coast":
		# rough rock bore with a shotcrete finish, as in the canyon and corniche art
		var rk2: Array = Mats.TERRAIN[biome][1]
		wall_m = Mats.pbr(str(rk2[0]), Vector3(0.15, 0.15, 0.15), (rk2[3] as Color) * 0.75, true).duplicate() as StandardMaterial3D
		wall_m.cull_mode = BaseMaterial3D.CULL_DISABLED
	# inner lining (normals facing in): build directly
	var v := PackedVector3Array(); var nr := PackedVector3Array(); var uv := PackedVector2Array(); var idx := PackedInt32Array()
	var segs := prof.size() - 1
	var a0 := a - 1; var b0 := b + 1
	for s in range(a0, b0 + 1):
		var i := _wrap(s)
		var p := td.pts[i]; var r := td.right[i]; var u := td.up[i]
		var acc := 0.0
		for k in segs:
			var p0 := prof[k]; var p1 := prof[k + 1]
			var d := (p1 - p0).normalized()
			var n2 := Vector2(d.y, -d.x)  # points inwards for this winding
			var nn := (r * n2.x + u * n2.y).normalized()
			v.append(p + r * p0.x + u * p0.y); nr.append(nn); uv.append(Vector2(s * td.step * 0.5, acc * 0.5))
			acc += p0.distance_to(p1)
			v.append(p + r * p1.x + u * p1.y); nr.append(nn); uv.append(Vector2(s * td.step * 0.5, acc * 0.5))
	var stride := segs * 2
	for s in b0 - a0:
		for k in segs:
			var q := s * stride + k * 2
			var q2 := q + stride
			idx.append_array([q, q2, q + 1, q + 1, q2, q2 + 1])
	_static_body(_faces_from(v, idx), "concrete")
	if land2 and biome in ["canyon", "coast"]:
		_tunnel_lamps(a, b) # the bore itself is part of the land
		return
	_mesh_instance(_tangents_for(_arrays(v, nr, uv, idx)), wall_m, true, "TunnelLining")
	# outer shell: from the lining edges up to the terrain, plus a terrain-textured top strip over the hole
	var tm := Mats.terrain(biome)
	var tv := PackedVector3Array(); var tn := PackedVector3Array(); var tc := PackedColorArray(); var ti := PackedInt32Array()
	var lat := []
	var wmax := hw + 12.0
	for k in 13:
		lat.append(-wmax + 2.0 * wmax * k / 12.0)
	for s in range(a0, b0 + 1):
		var i := _wrap(s)
		var p := td.pts[i]; var r := td.right[i]
		for x in lat:
			var q := p + r * float(x)
			var h := td.height_at(q.x, q.z)
			h = maxf(h, p.y + 8.0)
			tv.append(Vector3(q.x, h + 0.05, q.z)); tn.append(Vector3.UP); tc.append(td.weight_at(q.x, q.z))
	var lc := lat.size()
	for s in b0 - a0:
		for k in lc - 1:
			var q := s * lc + k
			ti.append_array([q, q + lc, q + 1, q + 1, q + lc, q + lc + 1])
	var cov := _mesh_instance(_tangents_for(_arrays(tv, tn, PackedVector2Array(), ti, tc)), tm, true, "TunnelCover")
	if OS.has_environment("NOCOVER"):
		cov.visible = false
	# side shells between lining top and cover (only visible from far, keep simple)
	for side: float in [-1.0, 1.0]:
		var sv := PackedVector3Array(); var sn := PackedVector3Array(); var si := PackedInt32Array()
		for s in range(a0, b0 + 1):
			var i := _wrap(s)
			var p := td.pts[i]; var r := td.right[i] * side
			sv.append(p + r * (hw + SHOULDER_W + 0.4) + Vector3.UP * 4.6); sn.append(r)
			sv.append(p + r * (hw + SHOULDER_W + 0.4) + Vector3.UP * 9.0); sn.append(r)
		for s in b0 - a0:
			var q := s * 2
			if side > 0.0:
				si.append_array([q, q + 2, q + 1, q + 1, q + 2, q + 3])
			else:
				si.append_array([q, q + 1, q + 2, q + 1, q + 3, q + 2])
		_mesh_instance(_arrays(sv, sn, PackedVector2Array(), si), Mats.flat(Color(0.3, 0.29, 0.27), 0.95), true, "TunnelShell")
	# portals
	_portal(_wrap(a0), 1.0)
	_portal(_wrap(b0), -1.0)
	_tunnel_lamps(a, b)

## ceiling light strips (emissive) and a few real lights
func _tunnel_lamps(a: int, b: int) -> void:
	if land2 and biome in ["canyon", "coast"]:
		_sconces(a, b)
		return
	var strip := BoxMesh.new(); strip.size = Vector3(0.35, 0.08, 1.4)
	if land2:
		_strip_lights(a, b)
		return
	var lm := Mats.flat(Color(1, 0.95, 0.85), 0.3, 0.0, Color(1.0, 0.86, 0.62), 6.0)
	if biome == "city":
		# the harbour tunnel art is lit by cool white strip lights
		lm = Mats.flat(Color(0.95, 0.97, 1.0), 0.3, 0.0, Color(0.9, 0.95, 1.0), 5.0)
	if biome == "forest":
		# the forest art's bore glows amber from its sodium strips
		lm = Mats.flat(Color(1, 0.8, 0.55), 0.3, 0.0, Color(1.0, 0.6, 0.26), 2.6)
	lm.set_meta("tunnel", true)
	lamp_mats.append(lm)
	var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.mesh = strip
	var xf: Array = []
	for s in range(a, b + 1, 2):
		var i := _wrap(s)
		for side: float in [-1.0, 1.0]:
			var p := td.pts[i] + td.right[i] * side * 2.6 + td.up[i] * 7.15
			xf.append(Transform3D(Basis.looking_at(td.fwd[i], td.up[i]), p))
	mm.instance_count = xf.size()
	for k in xf.size():
		mm.set_instance_transform(k, xf[k])
	var mi := MultiMeshInstance3D.new(); mi.multimesh = mm; mi.material_override = lm
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	add_child(mi)
	var every := 14 if quality >= 2 else 28
	for s in range(a + 4, b - 2, every):
		var i := _wrap(s)
		var ol := OmniLight3D.new()
		ol.position = td.pts[i] + td.up[i] * 6.4
		ol.light_color = {"forest": Color(1.0, 0.64, 0.32), "city": Color(0.92, 0.96, 1.0)}.get(biome, Color(1.0, 0.82, 0.6))
		ol.light_energy = 2.2 if biome != "forest" else 3.0
		ol.omni_range = 22.0
		ol.omni_attenuation = 1.2
		ol.shadow_enabled = false
		ol.light_specular = 0.6
		add_child(ol)

func _strip_lights(a: int, b: int) -> void:
	for s in range(a + 2, b - 1, 7 if quality >= 2 else 12):
		var i := _wrap(s); var ol := OmniLight3D.new()
		ol.position = td.pts[i] + td.up[i] * (5.6 if biome == "city" else 5.2)
		ol.light_color = Color(1.0, 0.72, 0.42) if biome == "forest" else Color(0.95, 0.97, 1.0)
		ol.light_energy = 15.0 if biome == "city" else (6.5 if biome == "forest" else 11.0); ol.omni_range = 24.0; ol.omni_attenuation = 0.8; ol.shadow_enabled = false; ol.light_specular = 0.5
		ol.distance_fade_enabled = true; ol.distance_fade_begin = 130.0; ol.distance_fade_length = 50.0
		add_child(ol)

## Old bulkhead lamps on both walls of a rock bore, warm, with pools of light between dark stretches.
func _sconces(a: int, b: int) -> void:
	var glass := SphereMesh.new(); glass.radius = 0.16; glass.height = 0.3; glass.radial_segments = 12; glass.rings = 6
	var arm := BoxMesh.new(); arm.size = Vector3(0.12, 0.12, 0.9)
	var lm := Mats.flat(Color(1, 0.85, 0.6), 0.3, 0.0, Color(1.0, 0.62, 0.26), 9.0)
	lm.set_meta("tunnel", true)
	lamp_mats.append(lm)
	var gx: Array = []; var ax: Array = []
	var w := hw + SHOULDER_W + 0.1
	var n := 0
	for s in range(a + 3, b - 2, 7):
		var i := _wrap(s)
		for side: float in [-1.0, 1.0]:
			var r := td.right[i] * side
			var p := td.pts[i] + r * (w - 0.45) + td.up[i] * 4.5
			gx.append(Transform3D(Basis(), p + td.up[i] * -0.12)); ax.append(Transform3D(Basis.looking_at(r, td.up[i]), p + r * 0.4))
			if quality < 2 and n % 2 == 1:
				n += 1
				continue
			n += 1
			var ol := OmniLight3D.new()
			ol.position = p - r * 0.5 - td.up[i] * 0.2
			ol.light_color = Color(1.0, 0.66, 0.34); ol.light_energy = 9.0; ol.omni_range = 15.0; ol.omni_attenuation = 1.3; ol.shadow_enabled = false; ol.light_specular = 0.4
			ol.distance_fade_enabled = true; ol.distance_fade_begin = 110.0; ol.distance_fade_length = 40.0
			add_child(ol)
	for q in [[glass, gx, lm], [arm, ax, Mats.flat(Color(0.13, 0.12, 0.11), 0.6, 0.6)]]:
		var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.mesh = q[0]; mm.instance_count = q[1].size()
		for k in q[1].size(): mm.set_instance_transform(k, q[1][k])
		var mi := MultiMeshInstance3D.new(); mi.multimesh = mm; mi.material_override = q[2]; mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(mi)

## Stelvio's tunnel in the art is an avalanche gallery: a concrete roof on a rock-cut wall on the uphill side,
## and a row of stone-faced arches open to the valley on the other.
func _build_gallery(a: int, b: int) -> void:
	var mid := _wrap((a + b) / 2)
	var pm := td.pts[mid]; var rm := td.right[mid]
	var up_s := 1.0 if td.height_at(pm.x + rm.x * 40.0, pm.z + rm.z * 40.0) > td.height_at(pm.x - rm.x * 40.0, pm.z - rm.z * 40.0) else -1.0
	var w := hw + SHOULDER_W + 0.4
	var conc := Mats.pbr("concrete_wall_008", Vector3(0.3, 0.3, 0.3), Color(0.8, 0.8, 0.78), true).duplicate() as StandardMaterial3D
	conc.cull_mode = BaseMaterial3D.CULL_DISABLED
	var stone := Mats.pbr("stone_wall", Vector3(0.4, 0.4, 0.4), Color(0.85, 0.84, 0.82), true)
	var rock: Array = Mats.TERRAIN["alpine"][1]
	var rockm := Mats.pbr(str(rock[0]), Vector3(0.15, 0.15, 0.15), (rock[3] as Color) * 0.8, true).duplicate() as StandardMaterial3D
	rockm.cull_mode = BaseMaterial3D.CULL_DISABLED
	var a0 := a - 1; var b0 := b + 1
	# uphill wall (cut rock) and the flat roof slab with its thick edge beam
	_extrude(a0, b0, up_s, w, PackedVector2Array([Vector2(0.0, -0.3), Vector2(0.0, 6.2)]), rockm, 0.4, "concrete", true)
	var roof := PackedVector2Array([Vector2(w + 0.6, 6.2), Vector2(-w - 1.6, 6.2), Vector2(-w - 1.6, 7.4), Vector2(w + 0.6, 7.4)])
	_extrude(a0, b0, up_s, 0.0, roof, conc, 0.5, "", true)
	# valley side: piers with round arches between them, every 10 m
	var collide_side := PackedVector2Array([Vector2(0.0, -0.3), Vector2(0.0, 1.0)])
	_extrude(a0, b0, -up_s, w, collide_side, stone, 0.5, "concrete", true)
	var step_s := 5
	var s := a0
	while s + step_s <= b0:
		var i0 := _wrap(s); var i1 := _wrap(s + step_s)
		var p0 := td.pts[i0] + td.right[i0] * -up_s * (w + 0.5)
		var p1 := td.pts[i1] + td.right[i1] * -up_s * (w + 0.5)
		# pier
		_beam(p0 + Vector3.UP * -0.3, p0 + Vector3.UP * 6.2, 1.4, 1.4, stone)
		# arch: a curved band from pier to pier
		var prev := p0 + Vector3.UP * 4.2
		for k in range(1, 9):
			var t := float(k) / 8.0
			var q := p0.lerp(p1, t) + Vector3.UP * (4.2 + sin(t * PI) * 1.6)
			_beam(prev, q, 0.9, 0.7, stone)
			prev = q
		# spandrel up to the roof edge
		_beam(p0.lerp(p1, 0.5) + Vector3.UP * 5.8, p0.lerp(p1, 0.5) + Vector3.UP * 6.25, (p1 - p0).length(), 0.9, stone)
		s += step_s
	_portal_lights(a, b)

func _portal_lights(a: int, b: int) -> void:
	var every := 14 if quality >= 2 else 28
	for s in range(a + 4, b - 2, every):
		var i := _wrap(s)
		var ol := OmniLight3D.new()
		ol.position = td.pts[i] + td.up[i] * 5.4
		ol.light_color = Color(1.0, 0.86, 0.66)
		ol.light_energy = 1.2
		ol.omni_range = 16.0
		ol.shadow_enabled = false
		night_lights.append(ol)
		ol.visible = false
		add_child(ol)

func _portal(i: int, dir: float) -> void:
	if OS.has_environment("NOPORTAL"):
		return
	# a concrete facade with the tunnel opening, facing outwards (dir = +1 at the entry, -1 at the exit)
	var prof := _tunnel_profile()
	var p := td.pts[i]; var r := td.right[i]; var f := td.fwd[i] * -dir
	var W := hw + (6.0 if biome == "city" else 16.0) # the harbour portal is a slim concrete arch, the water opens beside it
	# reach up to the rock face a little way into the bore, so the cut over the mouth is closed
	var inner := p - f * 10.0
	var top := maxf(maxf(td.height_at(p.x, p.z), td.height_at(inner.x, inner.z)) - p.y, 9.0) + 1.0
	var full_top := top
	if biome == "forest" and top > 11.0:
		top = 11.0 # the forest art's facade stops a few metres over the arch; a ferny bank climbs above it
	var v := PackedVector3Array(); var nr := PackedVector3Array(); var uv := PackedVector2Array(); var idx := PackedInt32Array()
	# ring between the opening outline and the outer rectangle (projected by angle from the opening centre)
	var c := Vector2(0, 3.2)
	for k in prof.size():
		var q := prof[k]
		var d := (q - c).normalized()
		# intersect ray c + d*t with rectangle [-W, W] x [-1, top]
		var tx: float = (W if d.x > 0.0 else -W - 0.0) / d.x if absf(d.x) > 1e-4 else INF
		if d.x < 0.0:
			tx = (-W - c.x) / d.x
		var ty: float = INF
		if d.y > 1e-4:
			ty = (top - c.y) / d.y
		elif d.y < -1e-4:
			ty = (-1.0 - c.y) / d.y
		var o := c + d * minf(tx, ty)
		for e in [q, o]:
			v.append(p + r * e.x + Vector3.UP * e.y + f * 0.6); nr.append(f); uv.append(Vector2(e.x * 0.3, e.y * 0.3))
	for k in prof.size() - 1:
		var q := k * 2
		if dir > 0.0:
			idx.append_array([q, q + 1, q + 2, q + 1, q + 3, q + 2])
		else:
			idx.append_array([q, q + 2, q + 1, q + 1, q + 2, q + 3])
	# where two neighbouring rays land on different edges of the rectangle, fill the corner they skip
	for k in prof.size() - 1:
		var oa := v[k * 2 + 1]; var ob := v[k * 2 + 3]
		var la := (oa - p).dot(r); var lb := (ob - p).dot(r)
		var ha := oa.y - p.y; var hb := ob.y - p.y
		var a_side := absf(absf(la) - W) < 0.05
		var b_side := absf(absf(lb) - W) < 0.05
		if a_side != b_side:
			var cx := la if a_side else lb
			var cy := hb if a_side else ha
			var cn := v.size()
			v.append(p + r * cx + Vector3.UP * cy + f * 0.6); nr.append(f); uv.append(Vector2(cx * 0.3, cy * 0.3))
			if dir > 0.0:
				idx.append_array([k * 2 + 1, cn, k * 2 + 3])
			else:
				idx.append_array([k * 2 + 1, k * 2 + 3, cn])
	var m := Mats.pbr("concrete_wall_008", Vector3(0.3, 0.3, 0.3), Color(0.88, 0.87, 0.84), false)
	if biome == "forest":
		# the forest art's portal sits in a mossy stone retaining wall
		m = Mats.pbr("stone_wall", Vector3(0.3, 0.3, 0.3), Color(0.74, 0.74, 0.69), true)
	if biome == "canyon" or biome == "coast":
		# the canyon and corniche art bore the tunnel straight into the rock: the face round the mouth is bare rock
		var rk: Array = Mats.TERRAIN[biome][1]
		m = Mats.pbr(str(rk[0]), Vector3(0.12, 0.12, 0.12), (rk[3] as Color) * 0.9, true)
	_mesh_instance(_tangents_for(_arrays(v, nr, uv, idx)), m, true, "Portal")
	if biome == "canyon" or biome == "coast":
		return
	if biome == "forest":
		_forest_portal_trim(i, dir, prof, top)
		if full_top > top:
			# the bank over the facade: mossy rock leaning back into the hill
			var rk3: Array = Mats.TERRAIN[biome][1]
			var bmat := Mats.pbr(str(rk3[0]), Vector3(0.12, 0.12, 0.12), (rk3[3] as Color) * 0.8, true)
			var bv := PackedVector3Array(); var bn := PackedVector3Array(); var bi := PackedInt32Array()
			var lean := 4.0
			for e: Vector3 in [Vector3(-W, top - 0.2, 0.6), Vector3(W, top - 0.2, 0.6), Vector3(-W - 4.0, full_top + 1.5, 0.6 - lean), Vector3(W + 4.0, full_top + 1.5, 0.6 - lean)]:
				bv.append(p + r * e.x + Vector3.UP * e.y + f * e.z); bn.append((f + Vector3.UP * 0.5).normalized())
			if dir > 0.0:
				bi.append_array([0, 2, 1, 1, 2, 3])
			else:
				bi.append_array([0, 1, 2, 1, 3, 2])
			var bmi := _mesh_instance(_arrays(bv, bn, PackedVector2Array(), bi), bmat, true, "PortalBank")
			bmi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_DOUBLE_SIDED
		return
	# a thick header band over the opening
	var band := BoxMesh.new(); band.size = Vector3(2.0 * (hw + SHOULDER_W + 2.0), 1.2, 1.4)
	var bm := MeshInstance3D.new(); bm.mesh = band; bm.material_override = Mats.flat(Color(0.75, 0.74, 0.72), 0.8)
	bm.transform = Transform3D(Basis.looking_at(td.fwd[i]), p + Vector3.UP * 8.3 + f * 0.9)
	add_child(bm)

## The forest art's portal: a ring of dressed stone round the arch, and stone wing walls stepping down beside the road.
func _forest_portal_trim(i: int, dir: float, prof: PackedVector2Array, top: float) -> void:
	var p := td.pts[i]; var r := td.right[i]; var f := td.fwd[i] * -dir
	var ring_m := Mats.pbr("stone_wall", Vector3(0.45, 0.45, 0.45), Color(0.62, 0.61, 0.57), true)
	var c := Vector2(0, 4.6)
	# voussoirs: one block per segment of the arch, standing a little proud of the facade
	for k in range(1, prof.size() - 3):
		var q0 := prof[k]; var q1 := prof[k + 1]
		var mid := (q0 + q1) * 0.5
		var out := (mid - c).normalized() if mid.y > 4.65 else Vector2(signf(mid.x), 0.0)
		var a0 := q0 + out * 0.55; var a1 := q1 + out * 0.55
		var w0 := p + r * a0.x + Vector3.UP * a0.y + f * 0.95
		var w1 := p + r * a1.x + Vector3.UP * a1.y + f * 0.95
		_beam(w0, w1, 0.95, 0.95, ring_m)
	# keystone
	var ks := p + Vector3.UP * (4.6 + 2.8 + 0.7) + f * 1.05
	_beam(ks - Vector3.UP * 0.7, ks + Vector3.UP * 0.7, 1.2, 1.0, ring_m)
	# a coping course along the top of the facade
	var W := hw + 16.0
	var cy := minf(top - 0.4, 11.5)
	_beam(p - r * (hw + 8.0) + Vector3.UP * cy + f * 0.85, p + r * (hw + 8.0) + Vector3.UP * cy + f * 0.85, 0.9, 0.7, ring_m)
	# wing walls: from the facade outwards along both verges, their tops sloping down to the road
	var wall_m := Mats.pbr("stone_wall", Vector3(0.3, 0.3, 0.3), Color(0.72, 0.72, 0.67), true)
	var steps := 9
	for side: float in [-1.0, 1.0]:
		var v := PackedVector3Array(); var nr := PackedVector3Array(); var idx := PackedInt32Array()
		for k in steps + 1:
			var j := _wrap(i - int(dir) * k)
			var pk := td.pts[j]; var rk := td.right[j]
			var t := float(k) / float(steps)
			var h := lerpf(minf(top, 9.5), 1.3, pow(t, 0.8))
			var xin := hw + SHOULDER_W + 1.6
			var xout := xin + 0.9
			var base := minf(pk.y - 0.5, td.height_at(pk.x + rk.x * side * xin, pk.z + rk.z * side * xin) - 0.3)
			for e: Vector2 in [Vector2(xin, base - pk.y), Vector2(xin, h), Vector2(xout, h), Vector2(xout, base - pk.y + 0.0)]:
				v.append(pk + rk * side * e.x + Vector3.UP * e.y)
				nr.append(-rk * side)
		for k in steps:
			for e in 3:
				var q := k * 4 + e
				if side > 0.0:
					idx.append_array([q, q + 4, q + 1, q + 1, q + 4, q + 5])
				else:
					idx.append_array([q, q + 1, q + 4, q + 1, q + 5, q + 4])
		# end cap at the low end
		var qe := steps * 4
		if side > 0.0:
			idx.append_array([qe, qe + 1, qe + 2, qe, qe + 2, qe + 3])
		else:
			idx.append_array([qe, qe + 2, qe + 1, qe, qe + 3, qe + 2])
		var mesh := ArrayMesh.new()
		var arr := _arrays(v, nr, PackedVector2Array(), idx)
		mesh.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr)
		var st := SurfaceTool.new(); st.create_from(mesh, 0); st.generate_normals()
		var mi := MeshInstance3D.new(); mi.mesh = st.commit(); mi.material_override = wall_m
		mi.name = "WingWall"
		add_child(mi)

# ---------------------------------------------------------------- bridges
func _build_bridge(a: int, b: int) -> void:
	var deck_w := hw + SHOULDER_W + 0.6
	var concrete := Mats.pbr("rough_concrete", Vector3(0.3, 0.3, 0.3), Color(0.85, 0.85, 0.85), true)
	# deck underside and edge beams
	for side: float in [-1.0, 1.0]:
		var prof := PackedVector2Array([Vector2(0.0, -0.6), Vector2(0.0, -1.9), Vector2(-deck_w, -1.9)])
		_extrude(a - 2, b + 2, side, deck_w, prof, concrete, 1.0, "", true)
	# railings (instead of barriers on bridges the barrier code already ran; add a top rail)
	var rail := Mats.flat(Color(0.85, 0.86, 0.88), 0.35, 0.8)
	for side: float in [-1.0, 1.0]:
		if biome == "canyon":
			break
		if biome == "coast":
			# the viaduct art carries the corniche's stone balustrade right across
			_balustrade(a - 2, b + 2, side, hw + SHOULDER_W + 0.25)
			continue
		_extrude(a - 2, b + 2, side, hw + SHOULDER_W + 0.3, PackedVector2Array([Vector2(0.0, 1.15), Vector2(0.05, 1.2), Vector2(0.0, 1.25)]), rail, 1.0, "")
	# piers
	var mid := (a + b) / 2
	var pier_every := 18
	match biome:
		"city":
			_cable_stayed(a, b, mid, deck_w)
		"canyon":
			_concrete_arch(a, b, deck_w, concrete)
			_bridge_rail(a, b, concrete)
		"coast":
			_stone_arches(a, b, deck_w)
		_:
			_truss(a, b, deck_w)
	if biome != "coast" and biome != "canyon":
		for s in range(a + pier_every / 2, b, pier_every):
			if biome == "city" and absi(s - mid) < 6:
				continue
			var i := _wrap(s)
			var p := td.pts[i]
			var ground := minf(td.height_at(p.x - td.right[i].x * 4.0, p.z - td.right[i].z * 4.0), td.height_at(p.x + td.right[i].x * 4.0, p.z + td.right[i].z * 4.0))
			if biome == "city":
				ground = minf(ground, float(td.world.get("water", 0.0)) - 4.0)
			var hgt := p.y - 1.9 - ground + 2.0
			if hgt < 1.0:
				continue
			for side: float in [-1.0, 1.0]:
				var col := CylinderMesh.new(); col.top_radius = 0.9; col.bottom_radius = 1.1; col.height = hgt; col.radial_segments = 16
				var mi := MeshInstance3D.new(); mi.mesh = col; mi.material_override = concrete
				mi.position = p + td.right[i] * side * (deck_w * 0.55) + Vector3.UP * (p.y - 1.9 - hgt * 0.5 - p.y)
				add_child(mi)

func _cable_stayed(a: int, b: int, mid: int, deck_w: float) -> void:
	var i := _wrap(mid)
	var p := td.pts[i]; var r := td.right[i]; var f := td.fwd[i]
	var white := Mats.flat(Color(0.93, 0.93, 0.92), 0.45, 0.0)
	var H := 78.0
	var foot := float(td.world.get("water", 0.0)) - 6.0
	# A-shaped pylon: two legs meeting above the deck
	for side: float in [-1.0, 1.0]:
		var base := p + r * side * (deck_w + 2.5)
		base.y = foot
		var apex := p + Vector3.UP * H
		var leg := _beam(base, apex, 1.6, 2.4, white)
		leg.name = "Pylon"
	var cross := _beam(p + r * -(deck_w + 1.5) + Vector3.UP * -2.5, p + r * (deck_w + 1.5) + Vector3.UP * -2.5, 1.2, 2.2, white)
	cross.name = "PylonBeam"
	# cables fanning both ways to the deck edges
	var cable := Mats.flat(Color(0.9, 0.9, 0.9), 0.3, 0.6)
	for k in range(1, 13):
		for dirn: int in [-1, 1]:
			var s := mid + dirn * (k * 5 + 4)
			if s < a - 2 or s > b + 2:
				continue
			var j := _wrap(s)
			for side: float in [-1.0, 1.0]:
				var top := p + Vector3.UP * (H - 6.0 - k * 2.2) + r * side * 0.8
				var bot := td.pts[j] + td.right[j] * side * (deck_w - 0.3) + Vector3.UP * 0.4
				_beam(bot, top, 0.09, 0.09, cable)

func _steel_arch(a: int, b: int, deck_w: float) -> void:
	var red := Mats.flat(Color(0.55, 0.16, 0.1), 0.5, 0.6)
	var L := b - a
	for side: float in [-1.0, 1.0]:
		var prev := Vector3.ZERO
		for k in 25:
			var t := float(k) / 24.0
			var s := a + int(t * L)
			var i := _wrap(s)
			var h := sin(t * PI) * 32.0
			var q := td.pts[i] + td.right[i] * side * (deck_w + 0.6) + Vector3.UP * (h + 0.6)
			if k > 0:
				_beam(prev, q, 0.7, 1.1, red)
			prev = q
			if k > 0 and k < 24 and k % 2 == 0:
				_beam(td.pts[i] + td.right[i] * side * (deck_w + 0.6), q, 0.12, 0.12, red)
		# bracing
	for k in range(3, 22, 3):
		var t := float(k) / 24.0
		var i := _wrap(a + int(t * L))
		var h := sin(t * PI) * 32.0
		if h > 9.0:
			_beam(td.pts[i] + td.right[i] * -(deck_w + 0.6) + Vector3.UP * (h + 0.6), td.pts[i] + td.right[i] * (deck_w + 0.6) + Vector3.UP * (h + 0.6), 0.35, 0.35, red)

## Low concrete kerb wall with a galvanised two-tube railing on posts, as on the canyon bridge in the art.
func _bridge_rail(a: int, b: int, concrete: Material) -> void:
	var base := hw + SHOULDER_W + 0.25
	var steel := Mats.flat(Color(0.62, 0.64, 0.66), 0.4, 0.85)
	for side: float in [-1.0, 1.0]:
		_extrude(a - 2, b + 2, side, base, PackedVector2Array([Vector2(0.0, -0.1), Vector2(0.0, 0.45), Vector2(0.4, 0.5), Vector2(0.4, -0.1)]), concrete, 1.0, "")
		for hy: float in [0.82, 1.12]:
			var tube := PackedVector2Array()
			for j in 9:
				var ang := TAU * float(j) / 8.0
				tube.append(Vector2(0.2 + cos(ang) * 0.045, hy + sin(ang) * 0.045))
			_extrude(a - 2, b + 2, side, base, tube, steel, 1.0, "")
		var post := BoxMesh.new(); post.size = Vector3(0.08, 0.7, 0.08)
		var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.mesh = post
		var xf: Array = []
		for s in range(a - 2, b + 2):
			var i := _wrap(s)
			xf.append(Transform3D(Basis.looking_at(td.fwd[i]), td.pts[i] + td.right[i] * side * (base + 0.2) + Vector3.UP * 0.82))
		mm.instance_count = xf.size()
		for k in xf.size():
			mm.set_instance_transform(k, xf[k])
		var mi := MultiMeshInstance3D.new(); mi.multimesh = mm; mi.material_override = steel
		add_child(mi)

## The canyon art's bridge: a concrete deck carried by one great concrete arch springing from the gorge walls,
## with slender columns between arch and deck.
func _concrete_arch(a: int, b: int, deck_w: float, mat: Material) -> void:
	var L := b - a
	var y0 := td.pts[_wrap(a)].y
	# springing points: the lowest ground under the first and last quarter of the span
	var low := INF
	for s in range(a, b + 1):
		var i := _wrap(s)
		low = minf(low, td.height_at(td.pts[i].x, td.pts[i].z))
	var rise := clampf(y0 - 2.4 - low, 8.0, 60.0)
	for side: float in [-1.0, 1.0]:
		var prev := Vector3.ZERO
		for k in 41:
			var t := float(k) / 40.0
			var i := _wrap(a + int(t * L))
			var dip := (1.0 - pow(2.0 * t - 1.0, 2.0)) # 0 at the ends, 1 mid-span
			var q := td.pts[i] + td.right[i] * side * (deck_w * 0.62) + Vector3.UP * (-2.4 - rise * (1.0 - dip))
			if k > 0:
				_beam(prev, q, 1.4, 1.8, mat)
			prev = q
			# spandrel columns from the arch up to the deck
			if k % 4 == 2 and rise * (1.0 - dip) > 1.5:
				_beam(q, td.pts[i] + td.right[i] * side * (deck_w * 0.62) + Vector3.UP * -1.9, 0.9, 0.9, mat)
	# cross beams tie the two ribs together
	for k in range(2, 40, 4):
		var t := float(k) / 40.0
		var i := _wrap(a + int(t * L))
		var dip := (1.0 - pow(2.0 * t - 1.0, 2.0))
		var y := -2.4 - rise * (1.0 - dip)
		_beam(td.pts[i] + td.right[i] * -(deck_w * 0.62) + Vector3.UP * y, td.pts[i] + td.right[i] * (deck_w * 0.62) + Vector3.UP * y, 0.8, 0.8, mat)

func _truss(a: int, b: int, deck_w: float) -> void:
	# the forest art's bridge is an old riveted through-truss, weathered dark brown, with heavy members
	var steel := Mats.flat({"forest": Color(0.2, 0.15, 0.12), "alpine": Color(0.36, 0.37, 0.38)}.get(biome, Color(0.45, 0.12, 0.1)), 0.7, 0.5) # Stelvio art: weathered grey steel
	var hgt := 7.5
	var big := 1.8 if biome in ["forest", "alpine"] else 1.0
	for side: float in [-1.0, 1.0]:
		var off := deck_w + 0.4
		var pts := []
		for s in range(a - 1, b + 2, 3):
			var i := _wrap(s)
			pts.append([td.pts[i] + td.right[i] * side * off + Vector3.UP * 0.3, td.pts[i] + td.right[i] * side * off + Vector3.UP * hgt])
		for k in pts.size():
			_beam(pts[k][0], pts[k][1], 0.25 * big, 0.25 * big, steel)
			if k > 0:
				_beam(pts[k - 1][1], pts[k][1], 0.35 * big, 0.45 * big, steel)
				_beam(pts[k - 1][0], pts[k][0], 0.35 * big, 0.45 * big, steel)
				_beam(pts[k - 1][0] if k % 2 == 0 else pts[k - 1][1], pts[k][1] if k % 2 == 0 else pts[k][0], 0.2 * big, 0.2 * big, steel)
	for s in range(a - 1, b + 2, 6):
		var i := _wrap(s)
		_beam(td.pts[i] + td.right[i] * -(deck_w + 0.4) + Vector3.UP * hgt, td.pts[i] + td.right[i] * (deck_w + 0.4) + Vector3.UP * hgt, 0.25 * big, 0.3 * big, steel)
		if biome == "forest":
			# X bracing across the top, as in the art
			var j := _wrap(s + 3)
			_beam(td.pts[i] + td.right[i] * -(deck_w + 0.4) + Vector3.UP * hgt, td.pts[j] + td.right[j] * (deck_w + 0.4) + Vector3.UP * hgt, 0.18, 0.18, steel)
			_beam(td.pts[i] + td.right[i] * (deck_w + 0.4) + Vector3.UP * hgt, td.pts[j] + td.right[j] * -(deck_w + 0.4) + Vector3.UP * hgt, 0.18, 0.18, steel)

func _stone_arches(a: int, b: int, deck_w: float) -> void:
	var stone := Mats.pbr("sandstone_blocks_08", Vector3(0.25, 0.25, 0.25), Color(0.82, 0.76, 0.66), true)
	var span := 12   # samples per arch (24 m)
	for s in range(a - 2, b + 2, span):
		var i0 := _wrap(s)
		var i1 := _wrap(s + span)
		var p0 := td.pts[i0]
		var g := minf(td.height_at(p0.x, p0.z), float(td.world.get("water", -24.0)) - 2.0)
		var hgt := p0.y - 1.9 - g
		if hgt < 2.0:
			continue
		# pier
		var box := BoxMesh.new(); box.size = Vector3(2.0 * deck_w, hgt, 3.4)
		var mi := MeshInstance3D.new(); mi.mesh = box; mi.material_override = stone
		mi.transform = Transform3D(Basis.looking_at(td.fwd[i0]), p0 + Vector3.UP * (-1.9 - hgt * 0.5))
		add_child(mi)
		# arch spandrel: wall between piers with a semicircular opening (both faces)
		for side: float in [-1.0, 1.0]:
			var v := PackedVector3Array(); var nr := PackedVector3Array(); var uv := PackedVector2Array(); var idx := PackedInt32Array()
			var segs := 16
			for k in segs + 1:
				var t := float(k) / segs
				var si := _wrap(s + int(round(t * span)))
				var pp := td.pts[si] + td.right[si] * side * deck_w
				var rise := minf(hgt * 0.8, span * td.step * 0.5)
				var ay := p0.y - 1.9 - hgt + hgt - rise + sin(t * PI) * rise
				ay = minf(ay, p0.y - 2.4)
				v.append(Vector3(pp.x, pp.y - 0.2, pp.z)); nr.append(td.right[si] * side); uv.append(Vector2(t * span * td.step * 0.25, 0.0))
				v.append(Vector3(pp.x, ay, pp.z)); nr.append(td.right[si] * side); uv.append(Vector2(t * span * td.step * 0.25, (pp.y - ay) * 0.25))
			for k in segs:
				var q := k * 2
				if side > 0.0:
					idx.append_array([q, q + 2, q + 1, q + 1, q + 2, q + 3])
				else:
					idx.append_array([q, q + 1, q + 2, q + 1, q + 3, q + 2])
			_mesh_instance(_tangents_for(_arrays(v, nr, uv, idx)), stone, true, "Spandrel")
		# arch intrados
		var iv := PackedVector3Array(); var inn := PackedVector3Array(); var iuv := PackedVector2Array(); var ii := PackedInt32Array()
		var segs2 := 16
		for k in segs2 + 1:
			var t := float(k) / segs2
			var si := _wrap(s + int(round(t * span)))
			var pp := td.pts[si]
			var rise := minf(hgt * 0.8, span * td.step * 0.5)
			var ay := minf(p0.y - 1.9 - rise + sin(t * PI) * rise, p0.y - 2.4)
			for side: float in [-1.0, 1.0]:
				iv.append(Vector3(pp.x, ay, pp.z) + td.right[si] * side * deck_w); inn.append(Vector3.DOWN); iuv.append(Vector2(t * 6.0, side))
		for k in segs2:
			var q := k * 2
			ii.append_array([q, q + 1, q + 2, q + 1, q + 3, q + 2])
		_mesh_instance(_tangents_for(_arrays(iv, inn, iuv, ii)), stone, false, "Intrados")
		var _u := i1

func _beam(a: Vector3, b: Vector3, w: float, h: float, mat: Material) -> MeshInstance3D:
	var len := a.distance_to(b)
	var box := BoxMesh.new(); box.size = Vector3(w, h, len)
	var mi := MeshInstance3D.new(); mi.mesh = box; mi.material_override = mat
	var dir := (b - a).normalized()
	var upv := Vector3.UP if absf(dir.y) < 0.95 else Vector3.RIGHT
	mi.transform = Transform3D(Basis.looking_at(dir, upv), (a + b) * 0.5)
	add_child(mi)
	return mi

# ---------------------------------------------------------------- water
func _build_water() -> void:
	var wl = td.world.get("water", null)
	var m := Mats.shader("res://shaders/water.gdshader")
	m.set_shader_parameter("wave", Mats.tex("res://assets/tex/water_nrm.png"))
	# see-through water is drawn after the motion blur pass, which can only blur what was drawn before it
	# and would otherwise paint the sea over with the sky behind it whenever the car is moving
	m.render_priority = 110
	if biome == "city":
		# the harbour in the art is sheltered: long soft ripples that mirror the skyline, not open-sea chop
		m.set_shader_parameter("nrm", 0.28)
		m.set_shader_parameter("scale", 0.45)
		m.set_shader_parameter("roughness", 0.07); m.set_shader_parameter("gloss", 0.5)
		m.set_shader_parameter("deep", Vector3(0.018, 0.058, 0.082)); m.set_shader_parameter("shallow", Vector3(0.03, 0.12, 0.13))
		m.set_shader_parameter("mir_lo", Vector3(0.24, 0.38, 0.50)); m.set_shader_parameter("mir_hi", Vector3(0.06, 0.17, 0.32))
	elif biome == "forest": # a mountain river: brown-green pools between white water
		m.set_shader_parameter("shallow", Vector3(0.075, 0.095, 0.055)); m.set_shader_parameter("deep", Vector3(0.012, 0.024, 0.018)); m.set_shader_parameter("rapids", 0.85); m.set_shader_parameter("clear", 0.55); m.set_shader_parameter("scale", 2.2)
	m.set_shader_parameter("noise", Mats.noise_tex())
	water_mats.append(m)
	if wl != null:
		var pm := PlaneMesh.new()
		pm.size = Vector2(26000.0, 26000.0)
		pm.subdivide_width = 0; pm.subdivide_depth = 0
		var mi := MeshInstance3D.new(); mi.mesh = pm; mi.material_override = m; mi.name = "Sea"
		mi.position = Vector3(td.hx0 + td.hnx * td.cell * 0.5, float(wl), td.hz0 + td.hnz * td.cell * 0.5)
		mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
		add_child(mi)
	elif biome == "forest" and FileAccess.file_exists("res://data/world/%s_river.json" % td.id):
		var line: Array = JSON.parse_string(FileAccess.get_file_as_string("res://data/world/%s_river.json" % td.id))
		var v := PackedVector3Array(); var nr := PackedVector3Array(); var uv := PackedVector2Array(); var idx := PackedInt32Array()
		for k in line.size():
			var a := Vector3(line[maxi(k - 1, 0)][0], 0, line[maxi(k - 1, 0)][2]); var b := Vector3(line[mini(k + 1, line.size() - 1)][0], 0, line[mini(k + 1, line.size() - 1)][2])
			var f := (b - a).normalized(); var side := Vector3(-f.z, 0, f.x)
			for j in 5:
				v.append(Vector3(line[k][0], line[k][1], line[k][2]) + side * float(line[k][3]) * (j - 2) * 0.5); nr.append(Vector3.UP); uv.append(Vector2(j, k))
			if k > 0:
				for j in 4:
					var q := (k - 1) * 5 + j
					idx.append_array([q, q + 5, q + 1, q + 1, q + 5, q + 6])
		_mesh_instance(_tangents_for(_arrays(v, nr, uv, idx, PackedColorArray())), m, false, "River")
	elif biome == "forest":
		for r in bridge_ranges:
			var mid := _wrap((int(r[0]) + int(r[1])) / 2)
			var p := td.pts[mid]
			var low := INF
			for dx in range(-30, 31, 6):
				for dz in range(-30, 31, 6):
					low = minf(low, td.height_at(p.x + dx, p.z + dz))
			var pm := PlaneMesh.new(); pm.size = Vector2(900, 900)
			var mi := MeshInstance3D.new(); mi.mesh = pm; mi.material_override = m; mi.name = "River"
			mi.position = Vector3(p.x, low + 1.6, p.z)
			mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			add_child(mi)

# ---------------------------------------------------------------- props
func _build_props() -> void:
	_start_gantry()
	_braking_boards()
	if biome in ["city", "coast"]:
		_street_lamps()

func _start_gantry() -> void:
	var i := td.start
	var p := td.pts[i]; var r := td.right[i]
	var dark := Mats.flat(Color(0.12, 0.12, 0.13), 0.4, 0.6)
	var span := hw + SHOULDER_W + 1.2
	var new_g := land2 and ResourceLoader.exists("res://data/world/%s_structs.scn" % td.id)
	if new_g:
		for dr: float in [-1.0, 1.0]:
			# drawn as flat lettering: solid letters lose the A of this font
			var ti := Label3D.new(); ti.text = "APEX HORIZON"; ti.font = load("res://assets/fonts/Orbitron.ttf") if ResourceLoader.exists("res://assets/fonts/Orbitron.ttf") else null
			ti.font_size = 128; ti.pixel_size = 0.0066; ti.outline_size = 0; ti.shaded = true; ti.double_sided = false; ti.modulate = Color(0.9, 0.92, 0.94); ti.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC; ti.alpha_cut = Label3D.ALPHA_CUT_DISABLED
			ti.transform = Transform3D(Basis(r * -dr, Vector3.UP, (r * -dr).cross(Vector3.UP)), p + Vector3.UP * 7.8 + td.fwd[i] * dr * 0.76)
			add_child(ti)
	else:
		for side: float in [-1.0, 1.0]:
			_beam(p + r * side * span + Vector3.UP * -0.5, p + r * side * span + Vector3.UP * 8.0, 0.6, 0.6, dark)
		_beam(p + r * -span + Vector3.UP * 7.4, p + r * span + Vector3.UP * 7.4, 1.4, 1.6, dark)
	# start lights row
	var lm := Mats.flat(Color(0.2, 0.02, 0.02), 0.3, 0.0, Color(1, 0.1, 0.05), 3.0)
	for k in 5:
		var sp := SphereMesh.new(); sp.radius = 0.22; sp.height = 0.44
		var mi := MeshInstance3D.new(); mi.mesh = sp; mi.material_override = lm
		mi.position = p + r * (k - 2) * 0.9 + (Vector3.UP * 6.6 - td.fwd[i] * 0.85 if not new_g else Vector3.UP * 6.78 - td.fwd[i] * 0.86)
		mi.name = "StartLight%d" % k
		add_child(mi)

func _braking_boards() -> void:
	var board := BoxMesh.new(); board.size = Vector3(0.9, 1.3, 0.08)
	for name: String in ["hairpin", "chicane"]:
		if not td.sections.has(name):
			continue
		var first := int(td.sections[name][0])
		var turn_right := td.curv[_wrap(first + 6)] < 0.0
		var side := -1.0 if turn_right else 1.0
		for d: int in [3, 2, 1]:
			var i := _wrap(first - d * 50)
			var mi := MeshInstance3D.new(); mi.mesh = board
			var m := StandardMaterial3D.new()
			m.albedo_texture = _board_tex(d * 100)
			m.roughness = 0.5
			mi.material_override = m
			mi.transform = Transform3D(Basis.looking_at(td.fwd[i]).rotated(Vector3.UP, PI), td.pts[i] + td.right[i] * side * (hw + SHOULDER_W + 1.4) + Vector3.UP * 1.3)
			add_child(mi)

func _board_tex(num: int) -> Texture2D:
	var img := Image.create(64, 96, false, Image.FORMAT_RGBA8)
	img.fill(Color(0.95, 0.95, 0.95))
	for x in 64:
		for y: int in [0, 1, 2, 93, 94, 95]:
			img.set_pixel(x, y, Color(0.8, 0.05, 0.05))
	# draw the digits as bars (100 = 1 bar, 200 = 2, 300 = 3)
	for k in num / 100:
		for x in range(14, 50):
			for y in range(20 + k * 22, 32 + k * 22):
				img.set_pixel(x, y, Color(0.05, 0.05, 0.06))
	img.generate_mipmaps()
	return ImageTexture.create_from_image(img)

## what earlier races left on the tarmac: pairs of black tyre marks into and through the bends, wheelspin off the grid
func _old_skids() -> void:
	var rng := RandomNumberGenerator.new(); rng.seed = 4021; var V := PackedVector3Array(); var U := PackedVector2Array(); var C := PackedColorArray(); var I := PackedInt32Array(); var lim := hw - 0.9
	var strip := func(i0: int, length: float, o0: float, drift: float, k: float, w: float) -> void:
		var m := maxi(3, int(length / 1.5)); var base := V.size()
		for j in m + 1:
			var t := float(j) / m; var f: float = i0 + t * length / 2.0; var i: int = _wrap(int(floorf(f))); var g: float = f - floorf(f); var i2: int = _wrap(i + 1)
			var o := clampf(o0 + drift * t * t, -lim, lim); var a := td.pts[i] + td.right[i] * o; var b := td.pts[i2] + td.right[i2] * o; var p := a.lerp(b, g); var r := td.right[i].lerp(td.right[i2], g).normalized(); var up := td.up[i]
			for e: float in [-0.5, 0.5]: V.append(p + r * e * w + up * 0.03); U.append(Vector2(e + 0.5, t * length)); C.append(Color(k * smoothstep(0.0, 0.4, t) * smoothstep(1.0, 0.5, t), 0, 0))
			if j > 0: var q := base + j * 2; I.append_array(PackedInt32Array([q - 2, q, q - 1, q - 1, q, q + 1]))
	var pair := func(i0: int, length: float, o: float, drift: float, k: float) -> void:
		strip.call(i0, length, o - 0.82, drift, k, rng.randf_range(0.2, 0.29)); strip.call(i0, length * rng.randf_range(0.8, 1.0), o + 0.82, drift, k * rng.randf_range(0.5, 1.0), rng.randf_range(0.2, 0.29))
	for i in range(0, td.n, 3):
		if td.tag[i] == "tunnel" and rng.randf() < 0.6: continue
		var c := 0.0; var c2 := 0.0
		for q in 8: c = maxf(c, absf(td.curv[_wrap(i + q * 3)])); c2 += td.curv[_wrap(i + q * 3)]
		if rng.randf() > smoothstep(0.003, 0.018, c) * 0.62 + 0.035: continue
		var out := signf(c2) * rng.randf_range(-0.4, 1.0) # wide of the bend, most of the time
		pair.call(i, rng.randf_range(12.0, 46.0), td.line_off[i] + rng.randfn(0.0, 1.1), out * rng.randf_range(0.6, 3.4), rng.randf_range(0.35, 0.95))
	for k in 8: pair.call(td.start - 4 - k * 4, rng.randf_range(9.0, 17.0), (-1.0 if k % 2 == 0 else 1.0) * hw * 0.42, rng.randf_range(-0.3, 0.3), rng.randf_range(0.5, 0.95))
	var arr := []; arr.resize(Mesh.ARRAY_MAX); arr[Mesh.ARRAY_VERTEX] = V; arr[Mesh.ARRAY_TEX_UV] = U; arr[Mesh.ARRAY_COLOR] = C; arr[Mesh.ARRAY_INDEX] = I
	var me := ArrayMesh.new(); me.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr); var sh := Shader.new(); sh.code = """shader_type spatial;
render_mode blend_mix, depth_draw_never, cull_disabled, unshaded, shadows_disabled, fog_disabled; // black laid over the road: true multiplying halves the picture in the tablet renderer
uniform sampler2D noise : filter_linear_mipmap, repeat_enable;
uniform float wetness = 0.0;
void vertex() { vec4 p = MODELVIEW_MATRIX * vec4(VERTEX, 1.0); POSITION = PROJECTION_MATRIX * vec4(p.xyz * 0.9962, 1.0); }
void fragment() { float e = smoothstep(0.0, 0.3, UV.x) * smoothstep(1.0, 0.7, UV.x) * (0.72 + 0.28 * smoothstep(0.2, 0.7, abs(fract(UV.x * 3.0) - 0.5) * 2.0)); float n = texture(noise, vec2(UV.x * 0.9, UV.y * 0.045)).r; float n2 = texture(noise, UV * vec2(3.1, 0.9)).r;
	float a = COLOR.r * e * smoothstep(0.26, 0.66, n * 0.6 + n2 * 0.4 + 0.06) * (1.0 - 0.7 * wetness) * (1.0 - smoothstep(140.0, 420.0, length(VERTEX))); ALBEDO = vec3(0.0); ALPHA = a * 0.7; }"""
	var m := ShaderMaterial.new(); m.shader = sh; m.set_shader_parameter("noise", Mats.noise_tex()); m.render_priority = 103; wet_mats.append(m)
	var mi := MeshInstance3D.new(); mi.mesh = me; mi.material_override = m; mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; mi.name = "old_skids"; add_child(mi)

## a tapered steel mast that bends over into its own arm; local -z points away from the road
func _lamp_mast(H: float, A: float) -> Mesh:
	var st := SurfaceTool.new(); st.begin(Mesh.PRIMITIVE_TRIANGLES); var P := []; var n := 10
	P.append([Vector3(0, -0.3, 0), 0.17]); P.append([Vector3(0, 0.42, 0), 0.17]); P.append([Vector3(0, 0.46, 0), 0.105])
	for k in 5: P.append([Vector3(0, lerpf(0.5, H - 1.5, k / 4.0), 0), lerpf(0.10, 0.062, k / 4.0)])
	for k in range(1, 7): var a := k / 6.0 * PI * 0.47; P.append([Vector3(0, H - 1.5 + sin(a) * 1.32, (1.0 - cos(a)) * 1.32), lerpf(0.062, 0.045, k / 6.0)])
	P.append([Vector3(0, H - 0.17, A - 0.3), 0.04])
	for k in P.size():
		var d: Vector3 = ((P[mini(k + 1, P.size() - 1)][0] as Vector3) - (P[maxi(k - 1, 0)][0] as Vector3)).normalized(); var u := Vector3.RIGHT; var w := d.cross(u)
		for j in n:
			var q := TAU * j / n; var nn := u * cos(q) + w * sin(q); st.set_normal(nn); st.add_vertex((P[k][0] as Vector3) + nn * float(P[k][1]))
	for k in P.size() - 1:
		for j in n:
			var q := k * n + j; var q2 := k * n + (j + 1) % n
			for v: int in [q, q + n, q2, q2, q + n, q2 + n]: st.add_index(v)
	return st.commit()

func _street_lamps() -> void:
	var pole_m := Mats.flat(Color(0.35, 0.36, 0.38), 0.35, 0.8) if biome == "coast" else Mats.flat(Color(0.47, 0.485, 0.50), 0.5, 0.35)
	var head_m := Mats.flat(Color(0.95, 0.95, 0.9), 0.3, 0.0, Color(1.0, 0.85, 0.6), 0.0)
	lamp_mats.append(head_m)
	# the corniche has lower posts, under the cliff only, so the sea side stays open
	var sea := biome == "coast"; var H := 7.6 if sea else 10.0; var A := 1.7 if sea else 2.4
	var pole := CylinderMesh.new(); pole.top_radius = 0.09 if not sea else 0.055; pole.bottom_radius = 0.14 if not sea else 0.09; pole.height = H; pole.radial_segments = 8
	var arm := BoxMesh.new(); arm.size = Vector3(0.12, 0.12, A + 0.2) if not sea else Vector3(0.07, 0.07, A + 0.2)
	var head := BoxMesh.new(); head.size = Vector3(0.45, 0.14, 0.9) if sea else Vector3(0.30, 0.07, 0.72)
	var off := hw + SHOULDER_W + (1.6 if not sea else 1.3)
	var glow := QuadMesh.new(); glow.size = Vector2(4.6, 4.6)
	var mms := [MultiMesh.new(), MultiMesh.new(), MultiMesh.new(), MultiMesh.new()]
	var meshes := [pole, arm, head, glow]
	if not sea: meshes[0] = _lamp_mast(H, A); meshes[1] = null
	var xfs := [[], [], [], []]
	var k := 0
	for s in range(0, td.n, 17):
		if td.covered[s] == 1 or (sea and td.tag[s] == "bridge"):
			continue
		var side := 1.0 if k % 2 == 0 else -1.0
		if sea:
			var a := td.pts[s] + td.right[s] * (off + 9.0); var b := td.pts[s] - td.right[s] * (off + 9.0)
			side = 1.0 if td.height_at(a.x, a.z) > td.height_at(b.x, b.z) else -1.0
		k += 1
		var p := td.pts[s]; var r := td.right[s] * side
		var basis := Basis.looking_at(r, Vector3.UP)
		xfs[0].append(Transform3D(Basis() if sea else basis, p + r * off + Vector3.UP * (H * 0.5 if sea else 0.0)))
		xfs[1].append(Transform3D(basis, p + r * (off - A * 0.5) + Vector3.UP * (H - 0.1)))
		xfs[2].append(Transform3D(basis, p + r * (off - A) + Vector3.UP * (H - 0.2)))
		xfs[3].append(Transform3D(Basis(), p + r * (off - A) + Vector3.UP * (H - 0.35)))
		if quality >= 2 or k % 3 == 0:
			var ol := OmniLight3D.new()
			ol.position = p + r * (off - A) + Vector3.UP * (H - 1.0)
			ol.light_color = Color(1.0, 0.8, 0.55)
			ol.light_energy = 0.0
			ol.omni_range = 34.0; ol.omni_attenuation = 0.9; ol.light_specular = 0.7; ol.set_meta("e", 7.0)
			ol.distance_fade_enabled = true; ol.distance_fade_begin = 220.0; ol.distance_fade_length = 80.0
			ol.visible = false
			add_child(ol)
			night_lights.append(ol)
	for j in 4:
		if meshes[j] == null: continue
		var mm: MultiMesh = mms[j]
		mm.transform_format = MultiMesh.TRANSFORM_3D
		mm.mesh = meshes[j]
		mm.instance_count = xfs[j].size()
		for q in xfs[j].size():
			mm.set_instance_transform(q, xfs[j][q])
		var mi := MultiMeshInstance3D.new(); mi.multimesh = mm
		mi.material_override = head_m if j == 2 else pole_m
		if j == 3: # the glare round a lit lamp in the rain
			mi.material_override = CarModels._flare_mat(Color(1.0, 0.86, 0.66)); mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF; mi.visible = false; night_nodes.append(mi)
		add_child(mi)

# ---------------------------------------------------------------- runtime weather hooks
func set_wetness(w: float, rain: float, snow: float, road_snow := -1.0) -> void:
	for m in wet_mats:
		if m is ShaderMaterial:
			m.set_shader_parameter("wetness", w)
			m.set_shader_parameter("rain", rain)
		elif m is StandardMaterial3D:
			# soaked gravel and concrete: darker, with a soft sheen (a glassy finish sparkled like ice)
			var sm := m as StandardMaterial3D
			if not sm.has_meta("dry_col"):
				sm.set_meta("dry_col", sm.albedo_color)
			sm.albedo_color = (sm.get_meta("dry_col") as Color) * lerpf(1.0, 0.62, w)
			sm.roughness = lerpf(1.0, 0.6, w)
			sm.normal_scale = lerpf(1.0, 0.6, w)
	for m in snow_mats:
		if m is ShaderMaterial:
			var sn := snow
			if road_snow >= 0.0 and (m as ShaderMaterial).shader and (m as ShaderMaterial).shader.resource_path.get_file().begins_with("road"):
				sn = road_snow
			m.set_shader_parameter("snow_cover", sn)
			if road_snow >= 0.0 and biome == "alpine": m.set_shader_parameter("snow_outside", smoothstep(0.5, 0.9, road_snow)) # a snow storm covers the whole road, not only the hairpin
			m.set_shader_parameter("snow_edge", sn)
		elif m is StandardMaterial3D and (m as StandardMaterial3D).has_meta("base_col"):
			var bc: Color = m.get_meta("base_col")
			(m as StandardMaterial3D).albedo_color = bc.lerp(Color(1.25, 1.3, 1.36), snow * 0.55)

func set_night(on: bool, energy := 1.0) -> void:
	# Street lamps and their lights only at night; tunnel strips stay lit (their lights glow brighter at night).
	for g in night_nodes: g.visible = on
	for l in night_lights:
		l.visible = on
		l.light_energy = float(l.get_meta("e", 1.6)) * energy if on else 0.0
	for m in lamp_mats:
		if m is ShaderMaterial:
			# city towers: lit windows after dark
			m.set_shader_parameter("night", 1.0 if on else 0.0)
		elif m is StandardMaterial3D:
			m.emission_enabled = true
			if m.has_meta("tunnel"):
				m.emission_energy_multiplier = 6.0 if on else 3.5
			else:
				m.emission_energy_multiplier = 12.0 * energy if on else 0.0
