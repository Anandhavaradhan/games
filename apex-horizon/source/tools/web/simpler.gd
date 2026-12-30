extends SceneTree
## Simpler shapes of the logs, twigs and trunks for further away, which a browser needs more than the tablet does.
## godot --headless --path STAGE -s simpler.gd -- FROM TO : reads FROM/*.res, writes TO/*.res

func _init() -> void:
	var a := OS.get_cmdline_user_args(); var n := 0
	for f in DirAccess.get_files_at(a[0]):
		if not f.ends_with(".res"): continue
		var m: ArrayMesh = load(a[0].path_join(f)); var out := ArrayMesh.new(); var info := []
		for s in m.get_surface_count():
			var arr := m.surface_get_arrays(s); var fmt := m.surface_get_format(s); var lods := {}
			var tri: int = m.surface_get_array_index_len(s) / 3
			if tri > 400 and not (s == 0 and m.get_surface_count() > 1): # the first of two surfaces is the leaves: flat cards stay as they are
				var im := ImporterMesh.new(); im.add_surface(Mesh.PRIMITIVE_TRIANGLES, arr); im.generate_lods(60.0, 25.0, [])
				for i in im.get_surface_lod_count(0):
					lods[im.get_surface_lod_size(0, i)] = im.get_surface_lod_indices(0, i)
			info.append([tri] + lods.keys().map(func(k): return [snappedf(k, 0.001), lods[k].size() / 3]))
			out.add_surface_from_arrays(Mesh.PRIMITIVE_TRIANGLES, arr, [], lods, fmt)
			out.surface_set_name(s, m.surface_get_name(s)); out.surface_set_material(s, m.surface_get_material(s))
		out.custom_aabb = m.custom_aabb
		ResourceSaver.save(out, a[1].path_join(f)); n += 1; print(f, " ", info)
	print("simpler ", n); quit()
