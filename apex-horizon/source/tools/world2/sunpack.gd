extends SceneTree
## godot --headless --path . -s tools/world2/sunpack.gd : the shadow maps of sunbake.py as half-float pictures
func _init() -> void:
	var src := OS.get_environment("W2OUT") if OS.has_environment("W2OUT") else "/home/user/w2"
	var j: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://data/world/t01_sun.json"))
	for w: String in j:
		var im := Image.create_from_data(int(j[w]["size"][0]), int(j[w]["size"][1]), false, Image.FORMAT_RF, FileAccess.get_file_as_bytes("%s/t01_sun%s.raw" % [src, w])); im.convert(Image.FORMAT_RH)
		print(w, " ", im.get_size(), " ", ResourceSaver.save(ImageTexture.create_from_image(im), "res://data/world/t01_sun%s.res" % w, ResourceSaver.FLAG_COMPRESS))
	quit()
