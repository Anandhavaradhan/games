extends SceneTree
## godot --headless --path . -s tools/world2/pack.gd -- t02 near,mid,outer,far
## Turns the raw layers written by build.py into scenes of compressed meshes with automatic levels of detail.
func _init() -> void:
	var a := OS.get_cmdline_user_args()
	var src := OS.get_environment("W2OUT") if OS.has_environment("W2OUT") else "/home/user/w2"
	for layer: String in a[1].split(","):
		_pack(src, a[0], layer)
	quit()

func _pack(src: String, id: String, layer: String) -> void:
	var t0 := Time.get_ticks_msec()
	var idx: Array = JSON.parse_string(FileAccess.get_file_as_string("%s/%s_%s.json" % [src, id, layer]))
	var f := FileAccess.open("%s/%s_%s.bin" % [src, id, layer], FileAccess.READ)
	var root := Node3D.new()
	root.name = layer
	var tris := 0
	for e: Dictionary in idx:
		var nv := int(e["nv"]); var nt := int(e["nt"])
		f.seek(int(e["off"]))
		var arr := []
		arr.resize(Mesh.ARRAY_MAX)
		arr[Mesh.ARRAY_VERTEX] = f.get_buffer(nv * 12).to_vector3_array()
		arr[Mesh.ARRAY_NORMAL] = f.get_buffer(nv * 12).to_vector3_array()
		var cb := f.get_buffer(nv * 4)
		var co := PackedColorArray(); co.resize(nv)
		for k in nv:
			co[k] = Color8(cb[k * 4], cb[k * 4 + 1], cb[k * 4 + 2], cb[k * 4 + 3])
		arr[Mesh.ARRAY_COLOR] = co
		if e.has("uv"):
			var ub := f.get_buffer(nv * 8).to_float32_array(); var uv := PackedVector2Array(); uv.resize(nv)
			for k in nv:
				uv[k] = Vector2(ub[k * 2], ub[k * 2 + 1])
			arr[Mesh.ARRAY_TEX_UV] = uv
		arr[Mesh.ARRAY_INDEX] = f.get_buffer(nt * 12).to_int32_array()
		if e.has("bed"): # place in the pile of rock beds
			var bb := f.get_buffer(nv * 8).to_float32_array(); var bv := PackedVector2Array(); bv.resize(nv)
			for k in nv:
				bv[k] = Vector2(bb[k * 2], bb[k * 2 + 1])
			arr[Mesh.ARRAY_TEX_UV] = bv
		tris += nt
		var im := ImporterMesh.new()
		im.add_surface(Mesh.PRIMITIVE_TRIANGLES, arr, [], {}, null, "", Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES)
		if not e.get("nolod", false): im.generate_lods(60.0, 25.0, [])
		var target := int(e.get("target", 0))
		if layer == "near" and target == 0 and nt > 2500:
			target = int(nt * 0.62) # flat ground needs few triangles; the first simplified level keeps every ledge
		if target > 0 and nt > target:
			# start from a simplified level: flat faces need few triangles, and the normals keep the shape
			var pick := PackedInt32Array()
			for l in im.get_surface_lod_count(0):
				pick = im.get_surface_lod_indices(0, l)
				if pick.size() / 3 <= target:
					break
			arr[Mesh.ARRAY_INDEX] = pick
			im = ImporterMesh.new()
			im.add_surface(Mesh.PRIMITIVE_TRIANGLES, _compact(arr), [], {}, null, "", Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES)
			im.generate_lods(60.0, 25.0, [])
			if layer != "near": print("  ", e["name"], " ", nt, " -> ", pick.size() / 3, " lods ", im.get_surface_lod_count(0))
		var mi := MeshInstance3D.new()
		mi.mesh = im.get_mesh()
		mi.name = str(e["name"])
		mi.position = Vector3(e["o"][0], e["o"][1], e["o"][2])
		root.add_child(mi)
		mi.owner = root
	var ps := PackedScene.new()
	ps.pack(root)
	var out := "res://data/world/%s_%s.scn" % [id, layer]
	var err := ResourceSaver.save(ps, out, ResourceSaver.FLAG_COMPRESS)
	print(layer, " chunks ", idx.size(), " tris ", tris, " err ", err, " size ", FileAccess.open(out, FileAccess.READ).get_length() / 1000000.0, " MB ", (Time.get_ticks_msec() - t0) / 1000.0, "s")
	root.free()

## drops the vertices no triangle uses any more
func _compact(a: Array) -> Array:
	var idx: PackedInt32Array = a[Mesh.ARRAY_INDEX]
	var v: PackedVector3Array = a[Mesh.ARRAY_VERTEX]; var n: PackedVector3Array = a[Mesh.ARRAY_NORMAL]; var c: PackedColorArray = a[Mesh.ARRAY_COLOR]
	var re := {}
	var uv: Variant = a[Mesh.ARRAY_TEX_UV]; var u2 := PackedVector2Array()
	var v2 := PackedVector3Array(); var n2 := PackedVector3Array(); var c2 := PackedColorArray(); var i2 := PackedInt32Array()
	for i in idx:
		if not re.has(i):
			re[i] = v2.size()
			v2.append(v[i]); n2.append(n[i]); c2.append(c[i])
			if uv != null: u2.append(uv[i])
		i2.append(re[i])
	var o := []; o.resize(Mesh.ARRAY_MAX)
	o[Mesh.ARRAY_VERTEX] = v2; o[Mesh.ARRAY_NORMAL] = n2; o[Mesh.ARRAY_COLOR] = c2; o[Mesh.ARRAY_INDEX] = i2
	if uv != null: o[Mesh.ARRAY_TEX_UV] = u2
	return o
