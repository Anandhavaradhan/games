extends SceneTree
## xvfb-run godot --path . -s tools/cars2/view.gd -- c01 out.png : the car from four sides in plain daylight, laid out as in the concept sheet
var shots := []
func _init() -> void: _go.call_deferred()
func _go() -> void:
	var a := OS.get_cmdline_user_args(); var W := int(OS.get_environment("VW")) if OS.has_environment("VW") else 1000; var H := int(W * 0.6)
	var vp := SubViewport.new(); vp.size = Vector2i(W, H); vp.msaa_3d = Viewport.MSAA_4X; vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS; root.add_child(vp)
	var e := Environment.new(); e.background_mode = Environment.BG_SKY; var pm := PanoramaSkyMaterial.new(); pm.panorama = load("res://assets/sky/kloofendal_48d_partly_cloudy_puresky_2k.hdr"); pm.energy_multiplier = 0.7; var sky := Sky.new(); sky.sky_material = pm; e.sky = sky; e.ambient_light_source = Environment.AMBIENT_SOURCE_SKY; e.tonemap_mode = Environment.TONE_MAPPER_AGX; e.tonemap_exposure = 1.1
	var we := WorldEnvironment.new(); we.environment = e; vp.add_child(we)
	var sun := DirectionalLight3D.new(); sun.rotation_degrees = Vector3(-48, 215, 0); sun.light_energy = 2.4; sun.shadow_enabled = true; sun.directional_shadow_max_distance = 30.0; vp.add_child(sun)
	var g := MeshInstance3D.new(); var pl := PlaneMesh.new(); pl.size = Vector2(200, 200); g.mesh = pl; var gm := StandardMaterial3D.new(); gm.albedo_color = Color(0.13, 0.13, 0.135); gm.roughness = 0.9; g.material_override = gm; vp.add_child(g)
	var car := CarModels.build(DB.car(a[0])); vp.add_child(car); var cam := Camera3D.new(); vp.add_child(cam); cam.current = true
	var V := {"front": [Vector3(3.7, 1.75, -5.0), Vector3(0.05, 0.42, -0.35), 32.0], "rear": [Vector3(0, 2.5, 6.6), Vector3(0, 0.5, 0), 30.0], "side": [Vector3(6.8, 1.45, -2.6), Vector3(0, 0.45, -0.1), 34.0], "top": [Vector3(4.2, 5.6, -4.4), Vector3(0, 0.3, 0), 33.0], "back34": [Vector3(3.6, 1.5, 4.8), Vector3(0, 0.45, 0.3), 33.0], "wheel": [Vector3(3.0, 0.9, -2.6), Vector3(0.85, 0.36, -1.32), 20.0], "low": [Vector3(0.0, 0.9, -6.0), Vector3(0, 0.45, 0), 28.0], "wing": [Vector3(2.4, 2.0, -0.6), Vector3(0, 1.28, 2.2), 30.0], "tail": [Vector3(1.9, 1.15, 4.7), Vector3(0, 0.62, 2.1), 30.0], "nose": [Vector3(1.6, 0.8, -4.4), Vector3(0.1, 0.42, -2.0), 30.0]}
	var names: Array = (OS.get_environment("VIEWS") if OS.has_environment("VIEWS") else "front,rear,side,top").split(","); var out := Image.create(W * 2, H * ((names.size() + 1) / 2), false, Image.FORMAT_RGB8)
	for k in names.size():
		var v: Array = V[names[k]]; cam.look_at_from_position(v[0], v[1]); cam.fov = v[2]
		for i in 3: await process_frame
		await RenderingServer.frame_post_draw
		var im := vp.get_texture().get_image(); im.convert(Image.FORMAT_RGB8); out.blit_rect(im, Rect2i(0, 0, W, H), Vector2i((k % 2) * W, (k / 2) * H))
	out.save_jpg(a[1], 0.92); print("VIEW ", a[1]); quit()
