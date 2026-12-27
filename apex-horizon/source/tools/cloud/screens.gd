extends Node
## Pictures of the account screens: godot res://tools/cloud/screens.tscn -- --out=/dir

func _ready() -> void:
	Game.root = self
	var out: String = Game.parse_args().get("out", "/tmp")
	Cloud.open_url = func(_u: String) -> void: pass
	Cloud.set_process(false)
	Game.goto_menu()
	await get_tree().process_frame
	var m: Node = Game.current
	var only: String = Game.parse_args().get("only", "123456789")
	var shot := func(n: String) -> void:
		if not only.contains(n[0]):
			return
		for i in 6: await get_tree().process_frame
		await RenderingServer.frame_post_draw
		get_viewport().get_texture().get_image().save_png("%s/%s.png" % [out, n])
		print("SHOT ", n)
	await shot.call("1_welcome")
	Cloud.mode = Cloud.GUEST
	m.show_main(); await shot.call("2_main_guest")
	m.show_account(); await shot.call("3_account_guest")
	Cloud.busy_login = true
	m._start_login(); await shot.call("4_waiting")
	Cloud.busy_login = false
	Cloud.mode = Cloud.GOOGLE; Cloud.uid = "x"; Cloud.pname = "Test Driver"; Cloud.email = "driver@example.com"; Cloud._new_sync("x"); Cloud.online = true; Cloud.last_sync = 1.0
	Game.save["credits"] = 0
	m.show_main(); await shot.call("5_main_google")
	Cloud.online = false; Cloud._fails = 1; Game.save["credits"] = 2600
	m.show_main(); await shot.call("6_main_offline")
	m.show_account(); await shot.call("7_account_google")
	Cloud.needs_login = true
	m.show_account(); await shot.call("8_account_again")
	m.show_logout(); await shot.call("9_logout")
	get_tree().quit()
