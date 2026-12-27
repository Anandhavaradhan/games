extends Node3D
## Dense trackside detail built at load time from photo-scanned CC0 props (assets/scenery/props/*.glb):
## precast concrete barriers, boulders, rocks, stones and rubble on the verges and slopes, as in the concept art.

var track: Track
var td: TrackData
var rng := RandomNumberGenerator.new()
var xfs := {}            # prop name -> Array[Transform3D]
var grid := {}           # Vector2i -> PackedInt32Array of centre-line samples, for road clearance
const GCELL := 16.0
var clear_w := 10.0

# prop: [LOD0 end, LOD1 end, chunk size, casts shadow]
const VIS := {
	"barrier_jersey": [110.0, 700.0, 96.0, true], "barrier_jersey2": [110.0, 700.0, 96.0, true],
	"boulder_a": [150.0, 900.0, 128.0, true], "boulder_b": [150.0, 900.0, 128.0, true], "boulder_c": [150.0, 900.0, 128.0, true], "boulder_d": [110.0, 600.0, 96.0, true],
	"rock_s_a": [70.0, 320.0, 64.0, true], "rock_s_b": [70.0, 320.0, 64.0, true], "rock_s_c": [70.0, 320.0, 64.0, true], "rock_s_d": [70.0, 320.0, 64.0, true],
	"stones": [40.0, 110.0, 40.0, false], "rubble": [80.0, 360.0, 64.0, false],
	"rock_face": [220.0, 1400.0, 160.0, true], "cliff_block": [260.0, 1800.0, 192.0, true],
	"rock_moss": [110.0, 600.0, 96.0, true], "stump": [90.0, 400.0, 64.0, true], "roots": [70.0, 260.0, 64.0, true], "log": [110.0, 500.0, 96.0, true],
	"scrub_a": [90.0, 300.0, 64.0, true], "scrub_b": [90.0, 300.0, 64.0, true], "scrub_c": [90.0, 300.0, 64.0, true],
	"fern2_a": [70.0, 160.0, 40.0, false], "fern2_b": [70.0, 160.0, 40.0, false],
	"coast_rocks": [220.0, 1400.0, 160.0, true], "coast_cliff": [400.0, 2400.0, 256.0, true], "rock_face2": [220.0, 1400.0, 160.0, true],
}

func build(t: Track) -> void:
	track = t
	td = t.td
	rng.seed = hash(str(td.world.get("id", "t")))
	clear_w = t.hw + t.SHOULDER_W + 1.2
	if t.biome == "coast" and td.sections.has("hairpin"):
		var hr: Array = td.sections["hairpin"]
		for i in range(int(hr[0]) - 20, int(hr[1]) + 80, 6):
			keep_clear.append(td.pts[track._wrap(i)])
	if t.biome == "canyon" and td.sections.has("drop"):
		# the drop art looks straight over the barrier into the gorge: keep its rim bare
		var dr: Array = td.sections["drop"]
		var c := _centre()
		for i in range(int(dr[0]) - 60, int(dr[1]) + 60, 8):
			var w := track._wrap(i)
			var out := td.right[w] if (td.pts[w] - c).dot(td.right[w]) > 0.0 else -td.right[w]
			rim_side.append([td.pts[w], out])
	for i in range(0, td.n, 2):
		var k := _cell(td.pts[i])
		if not grid.has(k):
			grid[k] = PackedInt32Array()
		grid[k].append(i)
	match t.biome:
		"canyon":
			_scatter_canyon()
		"forest":
			_scatter_forest()
			_portal_greens()
		"coast":
			_scatter_coast()
	var dens := 1.0 if t.quality >= 2 else 0.5
	if t.biome in ["canyon", "coast", "alpine"]:
		_dress_cliffs()
	if t.biome == "canyon":
		_rock_fields()
	if OS.has_environment("PROPNEAR"):
		var at := td.pts[int(OS.get_environment("PROPNEAR"))]
		for nm2: String in xfs.keys():
			for x2: Transform3D in xfs[nm2]:
				if x2.origin.distance_to(at) < 45.0:
					print("NEAR ", nm2, " ", x2.origin, " d=", x2.origin.distance_to(at))
	var total := 0
	for nm: String in xfs.keys():
		total += (xfs[nm] as Array).size()
	print("TRACKSIDE ", t.biome, " props ", total, " ", JSON.stringify(xfs.keys().map(func(k): return [k, (xfs[k] as Array).size()])))
	for nm: String in xfs.keys():
		var arr: Array = xfs[nm]
		if dens < 1.0 and not nm.begins_with("barrier"):
			arr = arr.slice(0, int(arr.size() * dens))
		_place(nm, arr)

func _cell(p: Vector3) -> Vector2i:
	return Vector2i(int(floor(p.x / GCELL)), int(floor(p.z / GCELL)))

## true when p is clear of every stretch of road (any lap section, not just the nearest)
func clear(p: Vector3, extra := 0.0) -> bool:
	var c := _cell(p)
	var w := clear_w + extra
	for dx in range(-1, 2):
		for dz in range(-1, 2):
			var k := Vector2i(c.x + dx, c.y + dz)
			if not grid.has(k):
				continue
			for i: int in grid[k]:
				var q := td.pts[i]
				if absf(q.y - p.y) < 9.0 and Vector2(q.x - p.x, q.z - p.z).length() < w:
					return false
	return true

var keep_clear: Array = []   # points whose surroundings stay open (the corniche hairpin's bay view)
var rim_side: Array = []     # [point, outward dir] along the canyon drop: nothing stands on the rim over the gorge

func _add(nm: String, x: Transform3D) -> void:
	if td.hole_at(x.origin.x, x.origin.z):
		return # over a tunnel bore the visible ground is cut away
	for rs: Array in rim_side:
		var d: Vector3 = x.origin - (rs[0] as Vector3)
		if absf(d.dot(rs[1] as Vector3)) < 140.0 and d.dot(rs[1] as Vector3) > 2.0 and Vector2(d.x, d.z).length() < 160.0 and not nm.begins_with("barrier"):
			return
	for kc: Vector3 in keep_clear:
		if Vector2(kc.x - x.origin.x, kc.z - x.origin.z).length() < 75.0:
			return
	if not xfs.has(nm):
		xfs[nm] = []
	xfs[nm].append(x)

func _frame(t: float) -> Array:
	var i0 := int(floor(t)); var f := t - i0
	var a := track._wrap(i0); var b := track._wrap(i0 + 1)
	return [td.pts[a].lerp(td.pts[b], f), td.fwd[a].lerp(td.fwd[b], f).normalized(), td.right[a].lerp(td.right[b], f).normalized(), a]

## Precast blocks laid end to end along both edges, where the road is open (the collision stays on the extruded wall).
func _barriers(names: Array, sx: float, sy: float, sz: float) -> void:
	var base := track.hw + track.SHOULDER_W + 0.25
	var length := 1.55 * sx * 0.985
	var open := func(i: int) -> bool: return td.covered[i] == 0 and td.tag[i] != "bridge"
	for side: float in [-1.0, 1.0]:
		for r in track._runs(open):
			var t := float(r[0])
			var last := Vector3.INF
			while t < float(r[1]):
				var fr := _frame(t)
				var p: Vector3 = fr[0]; var f: Vector3 = fr[1]; var rr: Vector3 = fr[2]
				var pos := p + rr * side * (base + 0.64 * sz * 0.5) + Vector3.DOWN * 0.04
				# on the outside of a bend the edge is longer than the centre line: walk on until one block length is used
				if last != Vector3.INF and pos.distance_to(last) < length:
					t += 0.05
					continue
				last = pos
				var yaw := rng.randf_range(-0.015, 0.015)
				var fx := f.rotated(Vector3.UP, yaw)
				if rng.randf() < 0.5:
					fx = -fx
				var bz := fx.cross(Vector3.UP).normalized()
				var b := Basis(fx, Vector3.UP, bz).scaled_local(Vector3(sx, sy * rng.randf_range(0.97, 1.03), sz))
				_add(names[rng.randi() % names.size()], Transform3D(b, pos))
				# the art's blocks follow the corner as a chain of straight segments
				t += length / td.step * 0.8

# model height (m) and whether its origin is at the base (else centred), from build_props.py
const H := {"boulder_a": [0.88, false], "boulder_b": [1.47, false], "boulder_c": [1.9, false], "boulder_d": [0.54, false],
	"rock_s_a": [0.15, false], "rock_s_b": [0.08, false], "rock_s_c": [0.09, false], "rock_s_d": [0.12, false],
	"stones": [0.08, false], "rubble": [0.53, true], "rock_face": [3.56, true], "cliff_block": [4.96, true],
	"scrub_a": [0.84, true], "scrub_b": [0.47, true], "scrub_c": [0.47, true], "fern2_a": [0.61, true], "fern2_b": [0.89, true],
	"rock_moss": [1.77, false], "stump": [1.0, true], "roots": [1.0, true], "log": [1.0, true], "coast_rocks": [3.0, true], "coast_cliff": [10.0, true], "rock_face2": [3.0, true]}

## sink: share of the rock's height buried in the ground
func _rock(nm: String, p: Vector3, s: float, sink: float, tilt := 0.35, y := NAN) -> void:
	var b := Basis.from_euler(Vector3(rng.randf_range(-tilt, tilt), rng.randf() * TAU, rng.randf_range(-tilt, tilt)))
	var sy := s * rng.randf_range(0.7, 1.1)
	b = b * Basis.from_scale(Vector3(s * rng.randf_range(0.85, 1.15), sy, s * rng.randf_range(0.85, 1.15)))
	var g := td.height_at(p.x, p.z) if is_nan(y) else y
	var hh: Array = H.get(nm, [1.0, false])
	var h := float(hh[0]) * sy
	var oy := -sink * h if bool(hh[1]) else (0.5 - sink) * h
	_add(nm, Transform3D(b, Vector3(p.x, g + oy, p.z)))

func _scatter_canyon() -> void:
	var base := track.hw + track.SHOULDER_W + 0.25
	var smalls := ["rock_s_a", "rock_s_b", "rock_s_c", "rock_s_d"]
	var bigs := ["boulder_a", "boulder_b", "boulder_c", "boulder_d"]
	for i in td.n:
		if td.covered[i] != 0 or td.tag[i] == "bridge":
			continue
		var p := td.pts[i]; var r := td.right[i]; var f := td.fwd[i]
		for side: float in [-1.0, 1.0]:
			# gravel and fist-sized stones on the dirt shoulder
			if rng.randf() < 0.55:
				var q := p + r * side * rng.randf_range(track.hw + 0.9, base - 0.2) + f * rng.randf_range(-1.0, 1.0)
				_rock("stones", q, rng.randf_range(1.2, 2.6), 0.25, 0.1, p.y - 0.02)
			if rng.randf() < 0.12:
				var q2 := p + r * side * rng.randf_range(track.hw + 1.2, base - 0.3) + f * rng.randf_range(-1.0, 1.0)
				_rock(smalls[rng.randi() % 4], q2, rng.randf_range(1.5, 4.0), 0.35, 0.35, p.y - 0.03)
			# just behind the blocks: rocks piled against them and rubble, then boulders up the slope
			# the art piles broken rock behind the blocks in the bends; the straights stay cleaner
			var bend := clampf(absf(td.curv[i]) * 60.0, 0.25, 1.0)
			for k in 6:
				var off := base + 1.0 + pow(rng.randf(), 1.6) * 40.0
				if off < base + 10.0 and rng.randf() > bend:
					continue
				var q3 := p + r * side * off + f * rng.randf_range(-1.0, 1.0)
				if not clear(q3):
					continue
				var u := rng.randf()
				var near := off < base + 8.0
				if u < 0.5:
					_rock(smalls[rng.randi() % 4], q3, rng.randf_range(3.0, 8.0) if near else rng.randf_range(4.0, 14.0), 0.3)
				elif u < 0.72:
					_rock(bigs[rng.randi() % 4], q3, rng.randf_range(0.4, 0.9) if near else rng.randf_range(0.6, 2.2), 0.35)
				elif u < 0.88:
					_rock("stones", q3, rng.randf_range(2.0, 4.0), 0.2, 0.15)
				else:
					_rock("rubble", q3, rng.randf_range(0.6, 1.3), 0.1, 0.08)
			# grey-green desert scrub, thickest a few metres off the road
			for k in 2:
				if rng.randf() < 0.5:
					var q5 := p + r * side * (base + 1.5 + pow(rng.randf(), 1.4) * 45.0) + f * rng.randf_range(-1.0, 1.0)
					if clear(q5) and _slope(q5.x, q5.z) < 0.7:
						_rock(["scrub_a", "scrub_b", "scrub_c"][rng.randi() % 3], q5, rng.randf_range(2.2, 4.2), 0.06, 0.12)
			# fallen ledge blocks and rock faces breaking up the slopes
			if i % 7 == 0 and rng.randf() < 0.7:
				var q4 := p + r * side * (base + rng.randf_range(6.0, 46.0)) + f * rng.randf_range(-3.0, 3.0)
				if clear(q4, 4.0):
					var nm := "cliff_block" if rng.randf() < 0.5 else "rock_face"
					_rock(nm, q4, rng.randf_range(0.6, 1.8), 0.25, 0.15)

func _place(nm: String, arr: Array) -> void:
	if OS.has_environment("NOTS"):
		return
	if OS.has_environment("NOSCRUB") and nm.begins_with("scrub"):
		return
	if arr.is_empty():
		return
	var path := "res://assets/scenery/props/%s.glb" % nm
	if not ResourceLoader.exists(path):
		return
	var inst: Node = (load(path) as PackedScene).instantiate()
	var lods := []
	for ln: String in ["LOD0", "LOD1"]:
		var n := inst.find_child(ln, true, false)
		if n and n is MeshInstance3D:
			lods.append((n as MeshInstance3D).mesh)
	inst.free()
	if lods.is_empty():
		return
	_tint(nm, lods)
	var v: Array = VIS.get(nm, [100.0, 500.0, 96.0, true])
	var csz := float(v[2])
	var chunks := {}
	for x: Transform3D in arr:
		var key := Vector2i(int(floor(x.origin.x / csz)), int(floor(x.origin.z / csz)))
		if not chunks.has(key):
			chunks[key] = []
		chunks[key].append(x)
	for key: Vector2i in chunks.keys():
		var list: Array = chunks[key]
		var cy := 0.0
		for x: Transform3D in list:
			cy += x.origin.y
		var centre := Vector3((key.x + 0.5) * csz, cy / list.size(), (key.y + 0.5) * csz)
		for li in lods.size():
			var mm := MultiMesh.new()
			mm.transform_format = MultiMesh.TRANSFORM_3D
			mm.mesh = lods[li]
			mm.instance_count = list.size()
			for k in list.size():
				var x: Transform3D = list[k]
				x.origin -= centre
				mm.set_instance_transform(k, x)
			var mi := MultiMeshInstance3D.new()
			mi.multimesh = mm
			mi.name = "%s_%d_%d_L%d" % [nm, key.x, key.y, li]
			mi.position = centre
			mi.visibility_range_fade_mode = GeometryInstance3D.VISIBILITY_RANGE_FADE_SELF
			if li == 0:
				mi.visibility_range_end = float(v[0])
				mi.visibility_range_end_margin = 20.0
				if not bool(v[3]):
					mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			else:
				mi.visibility_range_begin = float(v[0])
				mi.visibility_range_begin_margin = 20.0
				mi.visibility_range_end = float(v[1])
				mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
			add_child(mi)

## Photo-scanned rocks are grey granite; the canyon's are red sandstone, the coast's pale limestone.
func _tint(nm: String, meshes: Array) -> void:
	var col := Color(1, 1, 1)
	var biome := track.biome
	var leafy := nm.begins_with("scrub") or nm.begins_with("fern")
	if nm.begins_with("barrier"):
		col = Color(1.0, 0.94, 0.86) if biome == "canyon" else Color(1, 1, 1)
	elif leafy:
		col = {"canyon": Color(0.95, 1.0, 0.8), "forest": Color(0.62, 0.74, 0.52)}.get(biome, Color(0.8, 0.9, 0.7))
	else:
		match biome:
			"canyon": col = Color(0.92, 0.66, 0.54)
			"coast": col = Color(1.05, 1.0, 0.9)
			"alpine": col = Color(1.15, 1.17, 1.2)
	for m in meshes:
		var mesh: Mesh = m
		for s in mesh.get_surface_count():
			var mat := mesh.surface_get_material(s)
			if mat is StandardMaterial3D and leafy:
				# leaves: a plain alpha-tested card material (the imported blended one stalls the renderer)
				var src := mat as StandardMaterial3D
				var lm := StandardMaterial3D.new()
				lm.albedo_texture = src.albedo_texture
				lm.albedo_color = col
				lm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA_SCISSOR
				lm.alpha_scissor_threshold = 0.4
				lm.cull_mode = BaseMaterial3D.CULL_DISABLED
				lm.roughness = 0.85
				lm.metallic_specular = 0.25
				lm.set_meta("base_col", col)
				mesh.surface_set_material(s, lm)
				track.snow_mats.append(lm)
			elif mat is StandardMaterial3D:
				var sm := (mat as StandardMaterial3D).duplicate() as StandardMaterial3D
				sm.albedo_color = col
				sm.texture_filter = BaseMaterial3D.TEXTURE_FILTER_LINEAR_WITH_MIPMAPS_ANISOTROPIC
				mesh.surface_set_material(s, sm)
				track.wet_mats.append(sm)
				track.snow_mats.append(sm)

func _slope(x: float, z: float) -> float:
	var dx := td.height_at(x + 3.0, z) - td.height_at(x - 3.0, z)
	var dz := td.height_at(x, z + 3.0) - td.height_at(x, z - 3.0)
	return Vector2(dx, dz).length() / 6.0

## Breaks up the smooth cliff faces seen from the road with big photo-scanned ledges and rock faces,
## and piles fallen boulders where the cliffs meet the ground, as in the art.
func _dress_cliffs() -> void:
	var faces: Array = {"canyon": ["cliff_block", "rock_face"], "coast": ["rock_face", "cliff_block"], "alpine": ["rock_face", "cliff_block"]}[track.biome]
	var bigs := ["boulder_a", "boulder_b", "boulder_c"]
	var tries := 0
	var hp: Array = td.sections.get("hairpin", [-999, -999])
	for i in range(0, td.n, 3):
		if td.covered[i] != 0:
			continue
		if track.biome == "coast" and i > int(hp[0]) - 60 and i < int(hp[1]) + 130:
			continue # the corniche hairpin art keeps its open view over the bay
		var p := td.pts[i]; var r := td.right[i]
		for side: float in [-1.0, 1.0]:
			if track.biome == "coast" and (_centre() - p).dot(r * side) < 0.0:
				continue # the corniche's sea side stays open water, as in the art
			for k in 2:
				# on the snow banks only near the road: higher up a face shows against the sky over a crest and seems to float
				var reach := 60.0 if track.biome == "alpine" else 140.0
				var q := p + r * side * rng.randf_range(16.0, reach) + td.fwd[i] * rng.randf_range(-6.0, 6.0)
				var sl := _slope(q.x, q.z)
				if sl < 0.55 or not clear(q, 6.0):
					continue
				tries += 1
				var s := rng.randf_range(1.6, 4.0)
				var fnm: String = faces[rng.randi() % faces.size()]
				if track.biome in ["alpine", "canyon"]:
					# on the snow slopes a big face must sit on the low side of its footprint, or it hangs off the bank
					var rad := float(H.get(fnm, [1.0])[0]) * s * 0.45
					var gmin := td.height_at(q.x, q.z)
					for a in 8:
						var t := TAU * a / 8.0
						gmin = minf(gmin, td.height_at(q.x + cos(t) * rad, q.z + sin(t) * rad))
					if td.height_at(q.x, q.z) - gmin > float(H.get(fnm, [1.0])[0]) * s * 0.3:
						continue # on a crest or a bank's edge the face would hang in the air
					_rock(fnm, q, s, 0.3, 0.25, gmin)
				else:
					_rock(fnm, q, s, 0.3, 0.25)
				# talus at the foot of the slope
				if rng.randf() < 0.6:
					var g := q - Vector3(td.height_at(q.x + 3, q.z) - td.height_at(q.x - 3, q.z), 0, td.height_at(q.x, q.z + 3) - td.height_at(q.x, q.z - 3)).normalized() * rng.randf_range(6.0, 16.0)
					if clear(g):
						_rock(bigs[rng.randi() % 3], g, rng.randf_range(0.8, 2.4), 0.3)

## Rock-strewn desert floor out to the canyon walls: clusters of a boulder, broken rocks and stones.
func _rock_fields() -> void:
	var smalls := ["rock_s_a", "rock_s_b", "rock_s_c", "rock_s_d"]
	var bigs := ["boulder_a", "boulder_b", "boulder_c", "boulder_d"]
	for i in range(0, td.n, 3):
		if td.covered[i] != 0:
			continue
		var p := td.pts[i]; var r := td.right[i]
		for side: float in [-1.0, 1.0]:
			for k in 2:
				var c := p + r * side * rng.randf_range(30.0, 230.0) + td.fwd[i] * rng.randf_range(-6.0, 6.0)
				if _slope(c.x, c.z) > 0.6 or not clear(c, 3.0):
					continue
				if rng.randf() < 0.55:
					_rock(bigs[rng.randi() % 4], c, rng.randf_range(0.7, 2.6), 0.3)
				for m in rng.randi_range(2, 6):
					var q := c + Vector3(rng.randf_range(-6, 6), 0, rng.randf_range(-6, 6))
					if clear(q) and _slope(q.x, q.z) < 0.7:  # never stuck on a cliff face
						_rock(smalls[rng.randi() % 4], q, rng.randf_range(3.0, 11.0), 0.3)
				for m in rng.randi_range(0, 3):
					var q6 := c + Vector3(rng.randf_range(-9, 9), 0, rng.randf_range(-9, 9))
					if clear(q6):
						_rock(["scrub_a", "scrub_b", "scrub_c"][rng.randi() % 3], q6, rng.randf_range(1.8, 3.6), 0.08, 0.12)
				if rng.randf() < 0.5:
					_rock("rubble", c + Vector3(rng.randf_range(-5, 5), 0, rng.randf_range(-5, 5)), rng.randf_range(0.8, 1.6), 0.1, 0.08)

## Redwood forest floor, as in the art: thick ferns along the verges and under the trees,
## mossy boulders, stumps, fallen trunks and root plates.
func _scatter_forest() -> void:
	var base := track.hw + track.SHOULDER_W + 0.25
	var ferns := ["fern2_a", "fern2_a", "fern2_b"]
	for i in td.n:
		if td.covered[i] != 0 or td.tag[i] == "bridge":
			continue
		var p := td.pts[i]; var r := td.right[i]; var f := td.fwd[i]
		for side: float in [-1.0, 1.0]:
			# a band of ferns just behind the guardrail, then patches further in
			# the art's slopes are carpeted: dense right behind the rail, thinning into the trees
			for k in 16:
				var off := base + 0.5 + pow(rng.randf(), 1.7) * 32.0
				var q := p + r * side * off + f * rng.randf_range(-1.0, 1.0)
				if clear(q, -0.5):
					_rock(ferns[rng.randi() % 3], q, rng.randf_range(1.6, 3.0), 0.05, 0.2)
			if rng.randf() < 0.18:
				var q2 := p + r * side * (base + rng.randf_range(2.0, 40.0)) + f * rng.randf_range(-2.0, 2.0)
				if clear(q2, 1.0):
					var u := rng.randf()
					if u < 0.35:
						_rock("rock_moss", q2, rng.randf_range(0.25, 0.6), 0.35)
					elif u < 0.55:
						_rock("stump", q2, rng.randf_range(0.8, 1.6), 0.08, 0.05)
					elif u < 0.75:
						_rock("log", q2, rng.randf_range(1.5, 4.0), 0.25, 0.04)
					else:
						_rock("roots", q2, rng.randf_range(0.6, 1.2), 0.15, 0.08)

## The forest art's portal: ferns spilling over the top of the stone facade and along the wing walls.
func _portal_greens() -> void:
	var ferns := ["fern2_a", "fern2_b", "fern2_a"]
	for run in track._runs(func(i: int) -> bool: return td.covered[i] != 0):
		for end in [[int(run[0]) - 1, 1.0], [int(run[1]) + 1, -1.0]]:
			var i := track._wrap(int(end[0]))
			var dir: float = end[1]
			var p := td.pts[i]; var r := td.right[i]; var f := td.fwd[i] * -dir
			var inner := p - f * 10.0
			var top := maxf(maxf(td.height_at(p.x, p.z), td.height_at(inner.x, inner.z)) - p.y, 9.0) + 1.0
			var ftop := minf(top, 11.0)
			for k in 46:
				var x := rng.randf_range(-(track.hw + 14.0), track.hw + 14.0)
				# on the coping ledge, then up the bank that leans back over it
				var u := 0.0 if k < 18 else rng.randf() * 0.45
				var y := ftop + 0.35 + u * (top + 1.5 - ftop)
				var q := p + r * x + f * (0.6 - u * 4.0 + rng.randf_range(-0.4, 0.2)) + Vector3.UP * y
				var s := rng.randf_range(1.6, 2.8)
				var b := Basis(Vector3.UP, rng.randf() * TAU).rotated(r, rng.randf_range(-0.15, 0.15)) * Basis.from_scale(Vector3(s, s, s))
				if not xfs.has(ferns[k % 3]):
					xfs[ferns[k % 3]] = []
				xfs[ferns[k % 3]].append(Transform3D(b, q))

## The corniche art: sheer pale limestone above the road on the inner side, broken rock at the waterline below.
func _scatter_coast() -> void:
	var c := Vector3.ZERO
	for k in range(0, td.n, 8):
		c += td.pts[k]
	c /= float((td.n + 7) / 8)
	var hp: Array = td.sections.get("hairpin", [-999, -999])
	for i in range(0, td.n, 3):
		if td.covered[i] != 0 or td.tag[i] == "bridge":
			continue
		if i > int(hp[0]) - 60 and i < int(hp[1]) + 130:
			continue # the hairpin art keeps its open view over the bay
		var p := td.pts[i]; var r := td.right[i]
		var inl := 1.0 if (c - p).dot(r) > 0.0 else -1.0
		# scanned sea cliff faces set into the slope on the inland side, turned to face the road
		if true:
			var q := p + r * inl * rng.randf_range(track.hw + 13.0, track.hw + 34.0)
			if clear(q, 3.0) and _slope(q.x, q.z) > 0.3:
				var yaw := atan2(-r.x * inl, -r.z * inl) + rng.randf_range(-0.3, 0.3)
				var s := rng.randf_range(0.3, 0.6)
				var b := Basis(Vector3.UP, yaw) * Basis.from_scale(Vector3(s, s * rng.randf_range(2.0, 3.5), s))
				var y := td.height_at(q.x, q.z) - 4.0
				_add("coast_cliff", Transform3D(b, Vector3(q.x, y, q.z)))
		# rocks where the cliff meets the sea on the outer side
		if rng.randf() < 0.35:
			var q2 := p - r * inl * rng.randf_range(track.hw + 30.0, track.hw + 90.0)
			var g := td.height_at(q2.x, q2.z)
			var wl := float(td.world.get("water", 0.0))
			if g < wl + 2.0 and clear(q2, 10.0):
				var s2 := rng.randf_range(0.15, 0.35)
				var b2 := Basis(Vector3.UP, rng.randf() * TAU) * Basis.from_scale(Vector3(s2, s2 * rng.randf_range(1.0, 2.0), s2))
				_add("coast_rocks", Transform3D(b2, Vector3(q2.x, wl - 1.0, q2.z)))

var _c_cache := Vector3.INF
func _centre() -> Vector3:
	if _c_cache == Vector3.INF:
		var c := Vector3.ZERO
		for k in range(0, td.n, 8):
			c += td.pts[k]
		_c_cache = c / float((td.n + 7) / 8)
	return _c_cache
