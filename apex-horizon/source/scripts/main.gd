extends Node
## Entry point: reads command-line options (screenshot harness) or opens the menu.

func _ready() -> void:
	Game.root = self
	var args := Game.parse_args()
	if args.has("shot") or args.has("race") or args.has("live"):
		Game.start_from_args(args)
	else:
		Game.goto_menu()
		if args.has("menushot"): # pictures of the front end with some cars: --menushot=/dir --cars=c01,c04
			for id: String in str(args.get("cars", "c01")).split(","):
				var m := find_child("*Menu*", true, false)
				for n in get_children():
					if n.has_method("_show_car"): m = n
				if m != null:
					for i in DB.CARS.size():
						if DB.CARS[i]["id"] == id: m.set("sel_car", i)
					m.call("_show_car")
				for f in 40: await get_tree().process_frame
				await RenderingServer.frame_post_draw
				get_viewport().get_texture().get_image().save_png("%s/%s.png" % [args["menushot"], id]); print("MENU ", id)
			get_tree().quit()
