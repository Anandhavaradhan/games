class_name Roadside
extends RefCounted
## Barriers beside the rebuilt circuits: chipped precast blocks and stone walls placed end to end, rolled steel beams on posts.

var t: Track
var td: TrackData
static var _props := {}

func _init(track: Track) -> void:
	t = track
	td = track.td

static func prop(nm: String) -> Mesh:
	if _props.is_empty():
		var root: Node = (load("res://data/world/props_all.scn") as PackedScene).instantiate()
		for c in root.get_children():
			_props[str(c.name)] = (c as MeshInstance3D).mesh
		root.free()
	return _props.get(nm)

## blocks of length len_m set end to end along the lap from sample a to b, offset metres from the centre line
func blocks(a: int, b: int, side: float, offset: float, names: Array, len_m: float, mat: Material, y := 0.0, paint: Callable = Callable()) -> void:
	var step := 0.0
	var rng := RandomNumberGenerator.new(); rng.seed = a * 31 + int(side)
	var at := func(s: float) -> Vector3:
		var i0 := int(floor(s)); var f := s - i0
		var p0 := td.pts[t._wrap(i0)] + td.right[t._wrap(i0)] * side * offset
		var p1 := td.pts[t._wrap(i0 + 1)] + td.right[t._wrap(i0 + 1)] * side * offset
		return p0.lerp(p1, f)
	var s := float(a)
	var groups := {} # [chunk, mesh] -> transforms
	var p: Vector3 = at.call(s)
	while s < b:
		# step along until the chord is one block long
		var e := s + 0.2
		var q: Vector3 = at.call(e)
		while q.distance_to(p) < len_m and e < b + 3:
			var need := len_m - q.distance_to(p)
			e += maxf(need / td.step * 0.9, 0.004)
			q = at.call(e)
			if need < 0.004:
				break
		var d := (q - p); var c := (p + q) * 0.5 + Vector3.UP * y
		var xax := d.normalized() * (1.0 if side < 0.0 else -1.0)
		var zax := xax.cross(Vector3.UP).normalized(); var yax := zax.cross(xax).normalized()
		var bs := Basis(xax, yax, zax)
		bs = bs * Basis.from_euler(Vector3(0.0, rng.randf_range(-0.004, 0.004), 0.0))
		var kn := rng.randi() % names.size()
		var key := Vector2i(int(s) / 24, kn)
		if not groups.has(key):
			groups[key] = []
		groups[key].append([Transform3D(bs, c), Color(rng.randf(), float(paint.call(t._wrap(int(s)))) if paint.is_valid() else 0.0, rng.randf(), 0.0)])
		p = q; s = e
	for key: Vector2i in groups:
		multi(prop(names[key.y]), groups[key], mat)

func multi(mesh: Mesh, items: Array, mat: Material, shadows := true, vis := 0.0) -> MultiMeshInstance3D:
	var c := Vector3.ZERO
	for it in items: c += (it[0] as Transform3D).origin
	c /= items.size()
	var mm := MultiMesh.new(); mm.transform_format = MultiMesh.TRANSFORM_3D; mm.use_custom_data = true; mm.mesh = mesh; mm.instance_count = items.size()
	for k in items.size():
		var x: Transform3D = items[k][0]; x.origin -= c
		mm.set_instance_transform(k, x); mm.set_instance_custom_data(k, items[k][1])
	var mi := MultiMeshInstance3D.new(); mi.multimesh = mm; mi.material_override = mat; mi.position = c
	mi.cast_shadow = GeometryInstance3D.SHADOW_CASTING_SETTING_ON if shadows else GeometryInstance3D.SHADOW_CASTING_SETTING_OFF
	if vis > 0.0: mi.visibility_range_end = vis
	t.add_child(mi)
	return mi

## a rolled profile (x out from the road, y up) swept along the lap with smooth normals; occl = shade per point
func sweep(a: int, b: int, side: float, offset: float, prof: PackedVector2Array, occl: PackedFloat32Array, mat: Material) -> void:
	var m := prof.size()
	var pn := PackedVector2Array(); var pl := PackedFloat32Array([0.0])
	for k in m:
		var d := (prof[mini(k + 1, m - 1)] - prof[maxi(k - 1, 0)]).normalized()
		pn.append(Vector2(-d.y, d.x)) # towards the road
		if k > 0: pl.append(pl[k - 1] + prof[k].distance_to(prof[k - 1]))
	var c0 := a
	while c0 < b:
		var c1 := mini(c0 + 48, b)
		var v := PackedVector3Array(); var nr := PackedVector3Array(); var uv := PackedVector2Array(); var co := PackedColorArray(); var idx := PackedInt32Array()
		var o := td.pts[t._wrap(c0)]
		for s in range(c0, c1 + 1):
			var i := t._wrap(s); var r := td.right[i] * side
			for k in m:
				v.append(td.pts[i] + r * (offset + prof[k].x) + Vector3.UP * prof[k].y - o)
				nr.append((r * pn[k].x + Vector3.UP * pn[k].y).normalized()); uv.append(Vector2(s * td.step, pl[k])); co.append(Color(1, 1, 1, occl[k]))
		for s in c1 - c0:
			for k in m - 1:
				var q := s * m + k
				if side > 0.0: idx.append_array([q, q + 1, q + m, q + 1, q + m + 1, q + m])
				else: idx.append_array([q, q + m, q + 1, q + 1, q + m, q + m + 1])
		var mi := t._mesh_instance(Track._arrays(v, nr, uv, idx, co), mat, true, "Beam")
		mi.position = o
		c0 = c1

const BEAM_H := 0.31
func armco(a: int, b: int, side: float, offset: float, rails: int, low := 0.38, wood := false) -> void:
	var g := Mats.galv()
	for r in rails:
		var z0 := low + (BEAM_H + 0.02) * r
		var prof := PackedVector2Array(); var oc := PackedFloat32Array(); var n := 25
		for k in n:
			var u := float(k) / (n - 1)
			# W-beam: two crests towards the road, a valley between, lips turned back
			var h := 0.5 - 0.5 * cos(u * TAU * 2.0)
			h = smoothstep(0.12, 0.88, h)
			prof.append(Vector2(0.083 - 0.083 * h, z0 + BEAM_H * u)); oc.append(0.45 + 0.55 * h)
		sweep(a, b, side, offset, prof, oc, g)
	var top := low + (BEAM_H + 0.02) * rails
	# posts with spacer blocks, every 2 m
	var st := SurfaceTool.new(); st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var ph := top + 0.9
	if wood:
		_box(st, Vector3(0, (top + 0.06) * 0.5 - 0.3, 0.14), Vector3(0.18, top + 0.66, 0.16))
	else:
		_box(st, Vector3(-0.05, top - ph * 0.5 + 0.02, 0.2), Vector3(0.012, ph, 0.12)); _box(st, Vector3(0, top - ph * 0.5 + 0.02, 0.144), Vector3(0.1, ph, 0.012)); _box(st, Vector3(0.05, top - ph * 0.5 + 0.02, 0.2), Vector3(0.012, ph, 0.12))
		for r in rails: _box(st, Vector3(0, low + (BEAM_H + 0.02) * r + 0.155, 0.06), Vector3(0.11, 0.2, 0.16))
	st.generate_normals()
	var pm := st.commit()
	var items := []
	for s in range(a, b):
		var i := t._wrap(s); var r := td.right[i] * side
		items.append([Transform3D(Basis(r.cross(Vector3.UP).normalized() * -1.0, Vector3.UP, r).orthonormalized(), td.pts[i] + r * offset), Color(0.5, 0, 0, 0)])
		if items.size() == 24 or s == b - 1:
			multi(pm, items, Mats.wood_post() if wood else Mats.flat(Color(0.42, 0.43, 0.43), 0.6, 0.55)); items = []

static func _box(st: SurfaceTool, c: Vector3, s: Vector3) -> void:
	var h := s * 0.5
	for f in [[Vector3(1, 0, 0), Vector3(0, 1, 0), Vector3(0, 0, 1)], [Vector3(-1, 0, 0), Vector3(0, 0, 1), Vector3(0, 1, 0)], [Vector3(0, 1, 0), Vector3(0, 0, 1), Vector3(1, 0, 0)], [Vector3(0, -1, 0), Vector3(1, 0, 0), Vector3(0, 0, 1)], [Vector3(0, 0, 1), Vector3(1, 0, 0), Vector3(0, 1, 0)], [Vector3(0, 0, -1), Vector3(0, 1, 0), Vector3(1, 0, 0)]]:
		var n: Vector3 = f[0]; var u: Vector3 = f[1]; var w: Vector3 = f[2]
		var q := [c + (n - u - w) * h, c + (n + u - w) * h, c + (n + u + w) * h, c + (n - u + w) * h]
		for k: int in [0, 2, 1, 0, 3, 2]:
			st.set_uv(Vector2(q[k].dot(u), q[k].dot(w))); st.add_vertex(q[k])

## unseen wall where the barrier stands
func hit(a: int, b: int, side: float, offset: float, h: float, surf: String) -> void:
	var v := PackedVector3Array(); var idx := PackedInt32Array()
	for s in range(a, b + 1):
		var i := t._wrap(s); var p := td.pts[i] + td.right[i] * side * offset
		v.append(p + Vector3.DOWN * 0.6); v.append(p + Vector3.UP * h)
	for s in b - a:
		var q := s * 2; idx.append_array([q, q + 2, q + 1, q + 1, q + 2, q + 3])
	t._static_body(Track._faces_from(v, idx), surf, Track.L_BARRIER)

func build() -> void:
	var runs := t._runs(func(i: int) -> bool: return td.covered[i] == 0)
	var base := t.hw + t.SHOULDER_W + 0.25
	var conc := Mats.concrete(t.biome)
	t.wet_mats.append(conc); t.snow_mats.append(conc)
	t.wet_mats.append(Mats.galv()); t.snow_mats.append(Mats.galv())
	for side: float in [-1.0, 1.0]:
		for r in runs:
			var a := int(r[0]); var b := int(r[1])
			match t.biome:
				"canyon":
					var tun: Array = t.tunnel_ranges[0]
					# warning paint on the blocks that lead into the tunnel and round the hairpin's outside
					var paint := func(i: int) -> float:
						if i > int(tun[0]) - 14 and i < int(tun[0]): return 1.0
						if i > int(tun[0]) - 34 and i < int(tun[0]) - 14: return 2.0 if side > 0.0 else 3.0
						return 0.0
					var br: Array = t.bridge_ranges[0]
					if a < int(br[0]) and b > int(br[1]):
						blocks(a, int(br[0]) - 2, side, base + 0.3, ["jersey0", "jersey1", "jersey2"], 3.02, conc, -0.03, paint); blocks(int(br[1]) + 2, b, side, base + 0.3, ["jersey0", "jersey1", "jersey2"], 3.02, conc, -0.03, paint)
					else:
						blocks(a, b, side, base + 0.3, ["jersey0", "jersey1", "jersey2"], 3.02, conc, -0.03, paint)
					hit(a, b, side, base, 1.0, "concrete")
				"coast":
					_coast(a, b, side, base, conc)
				"city":
					_city(a, b, side, base, conc)
				_:
					armco(a, b, side, base, 2)
					if t.biome == "alpine": _poles(a, b, side, base + 0.7)
					hit(a, b, side, base, 1.1, "metal")

## Street circuit: precast walls under catch fencing, triple rail in the corners, nothing over the bridge's own parapet.
func _city(a: int, b: int, side: float, base: float, conc: ShaderMaterial) -> void:
	conc.set_shader_parameter("dirt", 0.35); conc.set_shader_parameter("scuffs", 1.0); conc.set_shader_parameter("dirt_col", Color(0.35, 0.34, 0.32))
	var out := 1.0 if t._centre_side() * side > 0.0 else -1.0 # +1 on the outside of the loop
	var kind := func(i: int) -> int:
		var g := str(td.tag[t._wrap(i)])
		match g:
			"bridge": return 0
			"straight", "drop": return 1
			"chicane": return 1 if out > 0.0 else 3
			"hairpin": return 3 if out < 0.0 else 1
			"tunnel": return 2
		return 3 if (t._wrap(i) / 110) % 2 == 0 else 1
	var s := a
	while s < b:
		var k: int = kind.call(s); var e := s
		while e < b and (kind.call(e) == k or (e - s < 12 and kind.call(e) != 0 and k != 0)): e += 1
		if k == 1: blocks(s, e, side, base + 0.22, ["kwall0", "kwall1", "kwall2"], 4.0, conc, -0.03)
		if k >= 2: armco(s, e, side, base, 3)
		if k == 1 or k == 3: fence(s, e, side, base + (0.62 if k == 1 else 0.55), 0.9)
		hit(s, e, side, base, 1.3, "concrete" if k < 2 else "metal")
		s = e

## Catch fence: galvanised posts cranked over the track, wire mesh and steel cables between them.
static var _wire: ShaderMaterial
func fence(a: int, b: int, side: float, offset: float, y0: float) -> void:
	if _wire == null: _wire = Mats.shader("res://shaders/wire.gdshader")
	var top := 3.05
	sweep(a, b, side, offset, PackedVector2Array([Vector2(0.05, y0), Vector2(0.05, 1.9), Vector2(0.05, top), Vector2(-0.12, top + 0.22), Vector2(-0.62, top + 0.62)]), PackedFloat32Array([1, 1, 1, 1, 1]), _wire)
	var st := SurfaceTool.new(); st.begin(Mesh.PRIMITIVE_TRIANGLES)
	var pts := [Vector3(0, -0.2, 0.1), Vector3(0, top - 0.05, 0.1), Vector3(0, top + 0.12, 0.05), Vector3(0, top + 0.27, -0.08), Vector3(0, top + 0.69, -0.62)]
	var R := 0.044 if t.biome != "city" else 0.036; var n := 8
	for k in pts.size():
		var d: Vector3 = (pts[mini(k + 1, pts.size() - 1)] - pts[maxi(k - 1, 0)]).normalized(); var u := Vector3.RIGHT; var w := d.cross(u)
		for j in n:
			var q := TAU * j / n; var nn := u * cos(q) + w * sin(q); st.set_normal(nn); st.add_vertex(pts[k] + nn * R)
	for k in pts.size() - 1:
		for j in n:
			var q := k * n + j; var q2 := k * n + (j + 1) % n
			for v: int in [q, q + n, q2, q2, q + n, q2 + n]: st.add_index(v)
	var pm := st.commit(); var items := []
	for s in range(a, b, 2):
		var i := t._wrap(s); var r := td.right[i] * side
		items.append([Transform3D(Basis(r.cross(Vector3.UP).normalized() * -1.0, Vector3.UP, r).orthonormalized(), td.pts[i] + r * offset), Color(0.5, 0, 0, 0)])
		if items.size() == 24 or s >= b - 2:
			multi(pm, items, Mats.flat(Color(0.33, 0.34, 0.35), 0.5, 0.6) if t.biome != "city" else Mats.flat(Color(0.40, 0.41, 0.42), 0.55, 0.3)); items = []

## Snow poles: orange with a black band, so the plough finds the road.
func _poles(a: int, b: int, side: float, offset: float) -> void:
	var parts := [[Vector3(0, 0.75, 0), Vector3(0.055, 1.9, 0.055), Color(0.8, 0.2, 0.03)], [Vector3(0, 1.95, 0), Vector3(0.057, 0.5, 0.057), Color(0.02, 0.02, 0.022)], [Vector3(0, 2.42, 0), Vector3(0.055, 0.45, 0.055), Color(0.8, 0.2, 0.03)]]
	var items := []
	for s in range(a + 5, b, 13):
		var i := t._wrap(s)
		if td.tag[i] == "bridge": continue
		var r := td.right[i] * side; items.append([Transform3D(Basis(Vector3.FORWARD, sin(s * 7.3) * 0.05), td.pts[i] + r * offset), Color(0.5, 0, 0, 0)])
	if items.is_empty(): return
	for q in parts:
		var cy := CylinderMesh.new(); cy.top_radius = q[1].x * 0.5; cy.bottom_radius = q[1].x * 0.5; cy.height = q[1].y; cy.radial_segments = 10; cy.rings = 0
		var its := []
		for it in items: its.append([(it[0] as Transform3D) * Transform3D(Basis(), q[0]), it[1]])
		multi(cy, its, Mats.flat(q[2], 0.45))

## Corniche: masonry parapets over the sea, steel rail or a low dry-stone wall under the cliff.
func _coast(a: int, b: int, side: float, base: float, conc: Material) -> void:
	var stone := Mats.concrete("coast", "coast", Color(1.0, 0.97, 0.92), 3.2); var lime := Mats.concrete("coast", "concrete", Color(1.0, 0.95, 0.85), 1.6)
	for m: ShaderMaterial in [stone, lime]:
		m.set_shader_parameter("scuffs", 0.35); m.set_shader_parameter("dirt", 0.3); m.set_shader_parameter("moss", 0.12); m.set_shader_parameter("stains", 0.5)
		t.wet_mats.append(m)
	var kind := func(i: int) -> int:
		var w := t._wrap(i)
		if td.tag[w] == "bridge": return 3
		var q := td.pts[w] + td.right[w] * side * (base + 9.0)
		if td.height_at(q.x, q.z) < td.pts[w].y - 2.6:
			return 1 if td.tag[w] == "hairpin" else 0 # rubble masonry nearly everywhere, as in the art
		return 2 if td.tag[w] in ["straight", "tunnel"] or (w / 90) % 2 == 0 else 4
	var s := a
	while s < b:
		var k: int = kind.call(s); var e := s
		while e < b and (kind.call(e) == k or e - s < 10): e += 1
		match k:
			0: blocks(s, e, side, base + 0.3, ["rubble0", "rubble1", "rubble2"], 4.0, stone, 0.0)
			3:
				blocks(s, e, side, base + 0.62, ["balus0", "balus1"], 3.0, lime, 0.0); armco(s, e, side, base, 2)
			1: blocks(s, e, side, base + 0.32, ["parapet0", "parapet1"], 4.0, lime, 0.0)
			2: armco(s, e, side, base, 2)
			4: blocks(s, e, side, base + 0.36, ["drystone0", "drystone1"], 4.0, stone, 0.0)
		hit(s, e, side, base, 1.05, "metal" if k == 2 else "stone")
		s = e
