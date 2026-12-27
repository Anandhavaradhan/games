extends SceneTree
## godot --headless --path . -s tools/world2/pack_plants.gd -- [name...] : raw plants (plants.py) -> assets/flora/<name>.res + index.json
func _init() -> void:
	var src := OS.get_environment("W2OUT") if OS.has_environment("W2OUT") else "/home/user/w2"
	var index := {}
	if FileAccess.file_exists("res://assets/flora/index.json"):
		index = JSON.parse_string(FileAccess.get_file_as_string("res://assets/flora/index.json"))
	for fn in DirAccess.get_files_at(src):
		if not (fn.begins_with("plant_") and fn.ends_with(".json")): continue
		if not OS.get_cmdline_user_args().is_empty() and not OS.get_cmdline_user_args().has(fn.trim_prefix("plant_").trim_suffix(".json")): continue
		var d: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(src + "/" + fn))
		var f := FileAccess.open(src + "/" + fn.replace(".json", ".bin"), FileAccess.READ)
		var im := ImporterMesh.new(); var mats := []; var tris := 0
		for s: Dictionary in d["surf"]:
			var nv := int(s["nv"]); var nt := int(s["nt"]); f.seek(int(s["off"]))
			var arr := []; arr.resize(Mesh.ARRAY_MAX)
			arr[Mesh.ARRAY_VERTEX] = f.get_buffer(nv * 12).to_vector3_array(); arr[Mesh.ARRAY_NORMAL] = f.get_buffer(nv * 12).to_vector3_array(); arr[Mesh.ARRAY_TEX_UV] = f.get_buffer(nv * 8).to_vector2_array()
			var cb := f.get_buffer(nv * 4); var co := PackedColorArray(); co.resize(nv)
			for k in nv: co[k] = Color8(cb[k * 4], cb[k * 4 + 1], cb[k * 4 + 2], cb[k * 4 + 3])
			arr[Mesh.ARRAY_COLOR] = co; arr[Mesh.ARRAY_INDEX] = f.get_buffer(nt * 12).to_int32_array()
			var target := int(s["target"])
			if target > 0:
				var t := ImporterMesh.new(); t.add_surface(Mesh.PRIMITIVE_TRIANGLES, arr); t.generate_lods(60.0, 60.0, [])
				for l in t.get_surface_lod_count(0):
					var pick := t.get_surface_lod_indices(0, l); arr[Mesh.ARRAY_INDEX] = pick
					if pick.size() / 3 <= target: break
				var st := SurfaceTool.new(); st.create_from_arrays(arr); st.generate_tangents(); arr = st.commit_to_arrays()
				arr = _compact(arr)
			if target < 0: # thinned already (woodlod.py)
				var sk := SurfaceTool.new(); sk.create_from_arrays(arr); sk.generate_tangents(); arr = sk.commit_to_arrays()
			tris += (arr[Mesh.ARRAY_INDEX] as PackedInt32Array).size() / 3
			im.add_surface(Mesh.PRIMITIVE_TRIANGLES, arr, [], {}, null, str(s["mat"]), Mesh.ARRAY_FLAG_COMPRESS_ATTRIBUTES); mats.append(s["mat"])
		var nm := str(d["name"]); ResourceSaver.save(im.get_mesh(), "res://assets/flora/%s.res" % nm, ResourceSaver.FLAG_COMPRESS)
		index[nm] = {"hgt": d["hgt"], "rad": d["rad"], "views": d["views"], "mats": mats}
		print(nm, " tris ", tris)
	var o := FileAccess.open("res://assets/flora/index.json", FileAccess.WRITE); o.store_string(JSON.stringify(index)); o.close()
	quit()

func _compact(a: Array) -> Array:
	var idx: PackedInt32Array = a[Mesh.ARRAY_INDEX]; var re := {}; var i2 := PackedInt32Array(); var keep := PackedInt32Array()
	for i in idx:
		if not re.has(i): re[i] = keep.size(); keep.append(i)
		i2.append(re[i])
	var o := []; o.resize(Mesh.ARRAY_MAX)
	var v := PackedVector3Array(); var n := PackedVector3Array(); var u := PackedVector2Array(); var c := PackedColorArray(); var t := PackedFloat32Array()
	for i in keep:
		v.append(a[Mesh.ARRAY_VERTEX][i]); n.append(a[Mesh.ARRAY_NORMAL][i]); u.append(a[Mesh.ARRAY_TEX_UV][i]); c.append(a[Mesh.ARRAY_COLOR][i])
		for k in 4: t.append(a[Mesh.ARRAY_TANGENT][i * 4 + k])
	o[Mesh.ARRAY_VERTEX] = v; o[Mesh.ARRAY_NORMAL] = n; o[Mesh.ARRAY_TEX_UV] = u; o[Mesh.ARRAY_COLOR] = c; o[Mesh.ARRAY_TANGENT] = t; o[Mesh.ARRAY_INDEX] = i2
	return o
