class_name WebHost
extends RefCounted
## What is different when the game plays in a browser (tools/web): picture settings, a circuit's files that are fetched just
## before its race, and the talk with the page around the game (tools/web/page/page.js, there called apexPage).

## how many pixels are drawn against the window's: WebPace raises and lowers it while you drive so the picture stays smooth
static var scale := 1.0

static var _here := ""        # the circuit whose files are in
static var _cb: JavaScriptObject
static var _files: PackedStringArray = []

static func apply_video(vp: Viewport, q: int) -> void:
	vp.scaling_3d_mode = Viewport.SCALING_3D_MODE_BILINEAR
	var px := DisplayServer.window_get_size()
	var fit := sqrt((1.5e6 if Game.touch else 2.4e6) / maxf(float(px.x) * px.y, 1.0)) # a sharp screen has more dots than the eye needs at speed
	vp.scaling_3d_scale = clampf(minf(fit, 1.0) * float(Game.settings["render_scale"]) * scale, 0.3, 1.0)
	vp.msaa_3d = Viewport.MSAA_4X if q >= 3 else (Viewport.MSAA_2X if q >= 1 else Viewport.MSAA_DISABLED)
	RenderingServer.directional_shadow_atlas_set_size(4096 if q >= 2 else 2048, false)
	RenderingServer.directional_soft_shadow_filter_set_quality([RenderingServer.SHADOW_QUALITY_HARD, RenderingServer.SHADOW_QUALITY_SOFT_LOW, RenderingServer.SHADOW_QUALITY_SOFT_HIGH, RenderingServer.SHADOW_QUALITY_SOFT_HIGH][clampi(q, 0, 3)])
	Engine.max_fps = 60 if Game.touch else 0
	if "--flat" in OS.get_cmdline_user_args(): vp.disable_3d = true # to try the menus and controls where nothing can draw quickly

static func page() -> JavaScriptObject:
	return JavaScriptBridge.get_interface("apexPage")

## Fetches a circuit's files if they are not in yet, behind the page's loading screen. False: the player went back.
static func bring(id: String) -> bool:
	var pg := page()
	if pg == null: # a test build with everything in one pack
		return true
	var tree: SceneTree = Engine.get_main_loop()
	var label := str(DB.track(id)["name"])
	if id != _here:
		forget()
		var got := []
		_cb = JavaScriptBridge.create_callback(func(a: Array) -> void: got.append(str(a[0])))
		pg.track(id, label, _cb)
		while got.is_empty():
			await tree.process_frame
		_here = ""
		if got[0] == "":
			return false
		var old := _files
		_files = str(got[0]).split(",")
		for f in old:
			if not _files.has(f): DirAccess.remove_absolute(f)
		for f in _files:
			if not ProjectSettings.load_resource_pack(f, true):
				push_error("pack " + f)
		_here = id
	else:
		pg.building(label)
	for i in 3: # let the page draw its words before the long step
		await tree.process_frame
	return true

static var _symbols: FontFile
static func symbols() -> Font:
	if _symbols == null:
		_symbols = FontFile.new(); _symbols.data = FileAccess.get_file_as_bytes("res://assets/web/symbols.ttf")
	return _symbols

## the page fetches what Google's window needs, so the window opens at once later
static func login_soon(project: String) -> void:
	var pg := page()
	if pg != null:
		pg.login_soon(project)

## Google's window, opened by the page -> {localId, email, displayName, refreshToken, idToken, expiresIn, key} or {error}
static func login(project: String) -> Dictionary:
	var pg := page()
	if pg == null:
		return {"error": "operation-not-supported"}
	var got := []
	_cb = JavaScriptBridge.create_callback(func(a: Array) -> void: got.append(str(a[0])))
	pg.login(project, _cb)
	while got.is_empty():
		await (Engine.get_main_loop() as SceneTree).process_frame
	var d: Variant = JSON.parse_string(got[0])
	return d if d is Dictionary else {"error": "answer"}

## how far the tablet leans to the right, as the pull on its sideways direction (m/s2)
static func tilt() -> float:
	var pg := page()
	return float(pg.lean) if pg != null else 0.0

## the race is on the screen: the page takes its loading screen away
static func shown() -> void:
	var pg := page()
	if pg != null:
		pg.shown()

## lets go of the last circuit's pictures and shapes, so a tablet's memory only ever holds one circuit
static func forget() -> void:
	for d: Dictionary in [Mats._tex, Mats._mat, Flora._mesh, Flora._mat, CityKit._parts, CityKit._dim, CityKit._mat, CityKit._pool, CityKit._town, Roadside._props]:
		d.clear()
	Roadside._wire = null

## hands a test picture to the page, which saves it
static func picture(name: String, img: Image) -> void:
	JavaScriptBridge.eval("window.apexPicture && apexPicture('%s', '%s')" % [name, Marshalls.raw_to_base64(img.save_png_to_buffer())], true)
