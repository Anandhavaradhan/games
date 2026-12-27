extends SceneTree
## godot --headless --path . -s tools/cars2/pack.gd -- c01 c02 : raw car meshes -> assets/cars/<id>.scn with levels of detail
func _init() -> void:
	var src := OS.get_environment("CAROUT") if OS.has_environment("CAROUT") else "/home/user/cars"
	for id: String in OS.get_cmdline_user_args():
		var meta: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("%s/%s_meta.json" % [src, id])); var root := Node3D.new(); root.name = id
		var tris := _add(root, root, "%s/%s" % [src, id], int(meta["target"]), "")
		var W: Dictionary = meta["wheels"]
		for n: String in ["FL", "FR", "RL", "RR"]:
			var w: Array = W["f" if n[0] == "F" else "r"]; var s := 1.0 if n[1] == "R" else -1.0
			var h := Node3D.new(); h.name = "wheel_" + n; h.position = Vector3(w[0] * s, w[1], w[2]); root.add_child(h); h.owner = root
			var spin := Node3D.new(); spin.name = "side_" + n; spin.basis = Basis(Vector3.UP, 0.0 if s > 0 else PI); h.add_child(spin); spin.owner = root
			tris += _add(root, spin, "%s/%s_w%s" % [src, id, "f" if n[0] == "F" else "r"], 0, n)
			var cb := "%s/%s_c%s" % [src, id, "f" if n[0] == "F" else "r"]
			if FileAccess.file_exists(cb + ".json"):
				var c := Node3D.new(); c.name = "caliper_" + n; c.scale = Vector3(s, 1, 1); h.add_child(c); c.owner = root; tris += _add(root, c, cb, 0, "c" + n)
		var k := 0
		for hl: Array in meta.get("lamps", []):
			var m := Node3D.new(); m.name = "headlamp_%d" % k; m.position = Vector3(hl[0], hl[1], hl[2]); root.add_child(m); m.owner = root; k += 1
		var ps := PackedScene.new(); ps.pack(root); var out := "res://assets/cars/%s.scn" % id; var err := ResourceSaver.save(ps, out, ResourceSaver.FLAG_COMPRESS)
		print("CAR ", id, " tris ", tris, " err ", err, " MB ", FileAccess.open(out, FileAccess.READ).get_length() / 1000000.0); root.free()
	quit()

func _add(root: Node, to: Node, base: String, target: int, tag: String) -> int:
	var idx: Array = JSON.parse_string(FileAccess.get_file_as_string(base + ".json")); var f := FileAccess.open(base + ".bin", FileAccess.READ); var out := ImporterMesh.new(); var tris := 0; var first := Vector3(idx[0]["o"][0], idx[0]["o"][1], idx[0]["o"][2]); var all := ImporterMesh.new(); var cab := ImporterMesh.new(); var inner := idx.any(func(q: Dictionary) -> bool: return str(q["name"]).begins_with("helmet"))
	for e: Dictionary in idx:
		var nv := int(e["nv"]); var nt := int(e["nt"]); var o := Vector3(e["o"][0], e["o"][1], e["o"][2]); f.seek(int(e["off"])); var arr := []; arr.resize(Mesh.ARRAY_MAX)
		var v := f.get_buffer(nv * 12).to_vector3_array()
		for i in nv: v[i] += o
		arr[Mesh.ARRAY_VERTEX] = v; arr[Mesh.ARRAY_NORMAL] = f.get_buffer(nv * 12).to_vector3_array(); var cb := f.get_buffer(nv * 4); var co := PackedColorArray(); co.resize(nv)
		for i in nv: co[i] = Color8(cb[i * 4], cb[i * 4 + 1], cb[i * 4 + 2], cb[i * 4 + 3])
		arr[Mesh.ARRAY_COLOR] = co; f.get_buffer(nv * 8); arr[Mesh.ARRAY_INDEX] = f.get_buffer(nt * 12).to_int32_array(); var key: String = str(e["name"]).get_slice("__", 0)
		var mat := StandardMaterial3D.new(); mat.resource_name = key
		if key == "skin" and target > 0 and nt > target:
			var im := ImporterMesh.new(); im.add_surface(Mesh.PRIMITIVE_TRIANGLES, arr, [], {}, null, ""); im.generate_lods(60.0, 25.0, []); var pick: PackedInt32Array = arr[Mesh.ARRAY_INDEX]
			for l in im.get_surface_lod_count(0):
				pick = im.get_surface_lod_indices(0, l)
				if pick.size() / 3 <= target: break
			arr[Mesh.ARRAY_INDEX] = pick; arr = _compact(arr); print("  skin ", nt, " -> ", pick.size() / 3); nt = pick.size() / 3
		tris += nt; (cab if inner and key in ["helmet", "visor", "suit", "seat", "belt", "cage", "screen"] else all).add_surface(Mesh.PRIMITIVE_TRIANGLES, arr, [], {}, mat, key)
	all.generate_lods(60.0, 25.0, [])
	var mi := MeshInstance3D.new(); mi.mesh = all.get_mesh(); mi.name = "mesh" + tag; to.add_child(mi); mi.owner = root
	if cab.get_surface_count() > 0: # what shows through the glass, left out where the windows are painted dark
		cab.generate_lods(60.0, 25.0, []); var ci := MeshInstance3D.new(); ci.mesh = cab.get_mesh(); ci.name = "cabin"; to.add_child(ci); ci.owner = root
	return tris

func _compact(a: Array) -> Array:
	var idx: PackedInt32Array = a[Mesh.ARRAY_INDEX]; var v: PackedVector3Array = a[Mesh.ARRAY_VERTEX]; var n: PackedVector3Array = a[Mesh.ARRAY_NORMAL]; var c: PackedColorArray = a[Mesh.ARRAY_COLOR]
	var re := {}; var v2 := PackedVector3Array(); var n2 := PackedVector3Array(); var c2 := PackedColorArray(); var out := PackedInt32Array(); out.resize(idx.size())
	for i in idx.size():
		var q := idx[i]
		if not re.has(q): re[q] = v2.size(); v2.append(v[q]); n2.append(n[q]); c2.append(c[q])
		out[i] = re[q]
	a[Mesh.ARRAY_VERTEX] = v2; a[Mesh.ARRAY_NORMAL] = n2; a[Mesh.ARRAY_COLOR] = c2; a[Mesh.ARRAY_INDEX] = out; return a
