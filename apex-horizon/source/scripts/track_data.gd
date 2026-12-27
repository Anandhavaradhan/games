class_name TrackData
extends RefCounted
## Centre-line samples of a circuit plus helpers (nearest sample, sections, racing line).

var id := ""
var def: Dictionary
var world: Dictionary
var step := 2.0
var n := 0
var pts := PackedVector3Array()
var fwd := PackedVector3Array()
var right := PackedVector3Array()
var curv := PackedFloat32Array()      # signed curvature (1/m), + = left
var tag := PackedStringArray()
var seg := PackedInt32Array()
var width := 12.0
var start := 0
var sections := {}                     # tag -> [first_index, last_index]
var line_off := PackedFloat32Array()   # racing line lateral offset (m, + right)
var covered := PackedByteArray()       # 1 where a tunnel roof covers the road
# terrain
var hx0 := 0.0
var hz0 := 0.0
var cell := 4.0
var hnx := 0
var hnz := 0
var heights := PackedFloat32Array()
var weights := PackedByteArray()
var holes := PackedByteArray()
var up := PackedVector3Array()

func load_track(tid: String) -> void:
	id = tid
	def = DB.track(tid)
	var d: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://data/tracks/%s.json" % tid))
	world = JSON.parse_string(FileAccess.get_file_as_string("res://data/world/%s.json" % tid))
	step = float(d["step"])
	var xs: Array = d["x"]
	var zs: Array = d["z"]
	var ys: Array = d["y"]
	var sg: Array = d["seg"]
	var tags: Array = d["tags"]
	n = xs.size()
	pts.resize(n); fwd.resize(n); right.resize(n); curv.resize(n); tag.resize(n); seg.resize(n); covered.resize(n)
	for i in n:
		pts[i] = Vector3(float(xs[i]), float(ys[i]), -float(zs[i]))
		seg[i] = int(sg[i])
		tag[i] = str(tags[seg[i]])
		covered[i] = 1 if tag[i] == "tunnel" else 0
	for i in n:
		var f := (pts[(i + 1) % n] - pts[(i - 1 + n) % n]).normalized()
		fwd[i] = f
		right[i] = f.cross(Vector3.UP).normalized()
	for i in n:
		var a := Vector2(fwd[(i - 2 + n) % n].x, fwd[(i - 2 + n) % n].z)
		var b := Vector2(fwd[(i + 2) % n].x, fwd[(i + 2) % n].z)
		# angle from a to b; Godot top view: left turn rotates forward towards -right
		var ang := a.angle_to(b)
		curv[i] = -ang / (4.0 * step)
	for i in n:
		var t := tag[i]
		if t == "" or t == "switch":
			continue
		if not sections.has(t):
			sections[t] = [i, i]
		else:
			sections[t][1] = i
	if sections.has("straight") and not sections.has("hairpin"):
		pass
	width = float(world["width"])
	start = int(world["start"])
	hx0 = float(world["x0"]); hz0 = float(world["z0"]); cell = float(world["cell"])
	hnx = int(world["nx"]); hnz = int(world["nz"])
	heights = FileAccess.get_file_as_bytes("res://data/world/%s_h.bin" % tid).to_float32_array()
	weights = FileAccess.get_file_as_bytes("res://data/world/%s_w.bin" % tid)
	holes = FileAccess.get_file_as_bytes("res://data/world/%s_m.bin" % tid)
	up.resize(n)
	for i in n:
		up[i] = right[i].cross(fwd[i]).normalized()
	_compute_racing_line()

func section_index(name: String) -> int:
	if not sections.has(name):
		return start
	var r: Array = sections[name]
	match name:
		"hairpin":
			# the art catches the car on the exit, with the bend sweeping round behind it
			return (int(r[0]) + int((int(r[1]) - int(r[0])) * 0.62) + n) % n
		"chicane":
			return (int(r[0]) - 12 + n) % n
		"drop":
			return (int(r[0]) + 6) % n
		"bridge":
			if str(world.get("biome", "")) == "coast":
				# the corniche art catches the car just off the bridge, its arches curving away behind
				return (int(r[1]) - 10) % n
			if str(world.get("biome", "")) == "city":
				# the harbour bridge art stands on the deck with the pylon ahead, framed behind the car
				return ((int(r[0]) + int(r[1])) / 2 + 38) % n
			return (int(r[0]) + int(r[1])) / 2
		"tunnel":
			# the art catches the car just out of the portal, with the tunnel mouth behind it
			if str(world.get("biome", "")) == "alpine":
				return (int(r[1]) - 14) % n # the Stelvio art is inside the avalanche gallery, arches open to the valley
			if str(world.get("biome", "")) == "forest":
				return (int(r[1]) + 10) % n # the forest art has the stone portal a little way behind the car
			if str(world.get("biome", "")) == "canyon":
				return (int(r[1]) + 11) % n
			if str(world.get("biome", "")) == "city":
				return (int(r[1]) + 24) % n # the harbour art has the car out on the waterfront, the portal well behind it # the canyon art sees the whole rock portal behind the car
			return (int(r[1]) + 7) % n
		_:
			return (int(r[0]) + int(r[1])) / 2

func hole_at(x: float, z: float) -> bool:
	var ix := clampi(int(round((x - hx0) / cell)), 0, hnx - 1)
	var iz := clampi(int(round((z - hz0) / cell)), 0, hnz - 1)
	return holes[iz * hnx + ix] >= 2

func height_at(x: float, z: float) -> float:
	var fx := (x - hx0) / cell
	var fz := (z - hz0) / cell
	var ix := clampi(int(floor(fx)), 0, hnx - 2)
	var iz := clampi(int(floor(fz)), 0, hnz - 2)
	var tx := clampf(fx - ix, 0.0, 1.0)
	var tz := clampf(fz - iz, 0.0, 1.0)
	var h00 := heights[iz * hnx + ix]
	var h10 := heights[iz * hnx + ix + 1]
	var h01 := heights[(iz + 1) * hnx + ix]
	var h11 := heights[(iz + 1) * hnx + ix + 1]
	return lerpf(lerpf(h00, h10, tx), lerpf(h01, h11, tx), tz)

## Nearest centre-line sample, searching around a previous index (fast) or globally (hint < 0).
func nearest(p: Vector3, hint: int = -1, window: int = 40) -> int:
	var best := -1
	var bd := INF
	if hint < 0:
		for i in range(0, n, 4):
			var d := Vector2(pts[i].x - p.x, pts[i].z - p.z).length_squared() + absf(pts[i].y - p.y) * 4.0
			if d < bd:
				bd = d; best = i
		hint = best
		window = 6
	for k in range(-window, window + 1):
		var i := (hint + k + n) % n
		var d := Vector2(pts[i].x - p.x, pts[i].z - p.z).length_squared() + absf(pts[i].y - p.y) * 4.0
		if d < bd:
			bd = d; best = i
	return best

func lateral(p: Vector3, i: int) -> float:
	return (p - pts[i]).dot(right[i])

func line_point(i: int) -> Vector3:
	i = (i % n + n) % n
	return pts[i] + right[i] * line_off[i]

func _compute_racing_line() -> void:
	# iterative relaxation: minimise curvature inside the road (classic elastic-band smoothing)
	line_off.resize(n)
	var lim := width * 0.5 - 1.6
	var pos := PackedVector2Array(); pos.resize(n)
	for i in n:
		pos[i] = Vector2(pts[i].x, pts[i].z)
	for it in 160:
		var np := pos.duplicate()
		for i in n:
			var a := pos[(i - 3 + n) % n]
			var b := pos[(i + 3) % n]
			var target := (a + b) * 0.5
			var c := Vector2(pts[i].x, pts[i].z)
			var r := Vector2(right[i].x, right[i].z)
			var cand := pos[i].lerp(target, 0.5)
			var off := clampf((cand - c).dot(r), -lim, lim)
			np[i] = c + r * off
		pos = np
	for i in n:
		line_off[i] = (pos[i] - Vector2(pts[i].x, pts[i].z)).dot(Vector2(right[i].x, right[i].z))

func weight_at(x: float, z: float) -> Color:
	var ix := clampi(int(round((x - hx0) / cell)), 0, hnx - 1)
	var iz := clampi(int(round((z - hz0) / cell)), 0, hnz - 1)
	var o := (iz * hnx + ix) * 4
	return Color(weights[o] / 255.0, weights[o + 1] / 255.0, weights[o + 2] / 255.0, weights[o + 3] / 255.0)

## Contiguous index ranges [first, last] whose tag equals t (wrapping handled by splitting).
func ranges(t: String) -> Array:
	var out := []
	var i := 0
	while i < n:
		if tag[i] == t:
			var a := i
			while i < n and tag[i] == t:
				i += 1
			out.append([a, i - 1])
		else:
			i += 1
	return out
