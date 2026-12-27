extends Node

var m: Node

func _say(what: String, yes: bool) -> void:
	print("MENU ", "ok " if yes else "NO ", what)

func _button(t: String) -> Button:
	for b in m.ui.find_children("*", "Button", true, false):
		if b.text == t and not b.is_queued_for_deletion() and b.is_visible_in_tree():
			return b
	return null

func _press(t: String) -> void:
	var b := _button(t)
	_say("there is a button \"%s\"" % t, b != null)
	if b: b.pressed.emit()
	for i in 4: await get_tree().process_frame

func _until(t: String) -> bool:
	var t0 := Time.get_ticks_msec()
	while _button(t) == null and Time.get_ticks_msec() - t0 < 12000:
		await get_tree().process_frame
	return _button(t) != null

func _ready() -> void:
	Game.root = self
	var pick := {"who": "cancel"}
	Cloud.open_url = func(u: String) -> void: OS.create_process("curl", ["-sL", "-o", "/dev/null", u + "&pick=" + pick["who"]])
	Game.goto_menu()
	await get_tree().process_frame
	m = Game.current
	await get_tree().process_frame
	await _press("Continue with Google")
	_say("a cancelled login goes back to the choice", await _until("Play as a guest"))
	await _press("Play as a guest")
	_say("a guest reaches the menu", _button("Quick Race") != null)
	await _press("Log in with Google")
	pick["who"] = "nobody-home" # then leave with the back button and try again
	Cloud.open_url = func(_u: String) -> void: pass
	await _press("Continue with Google")
	m.show_main()
	await _press("Log in with Google")
	pick["who"] = "mia"
	Cloud.open_url = func(u: String) -> void: OS.create_process("curl", ["-sL", "-o", "/dev/null", u + "&pick=" + pick["who"]])
	await _press("Continue with Google")
	_say("after the login the menu shows the account", await _until("Account") and m.acc_name.text == "Mia")
	await get_tree().create_timer(1.0).timeout
	var had := int(Game.save["credits"]) # from earlier runs, if the test servers kept running
	Game.event = {"mode": "career", "car": "c01", "track": "t01"}
	Game.show_results({"position": 1, "best_lap": 80.0})
	await get_tree().create_timer(2.5).timeout
	_say("a race is saved online by itself", not Cloud.dirty() and Cloud.online and m.acc_status.text == "Progress saved online" and m.acc_credits.text == "Credits: %d" % (had + 2600))
	await _press("Account")
	await _press("Log out")
	_say("logging out asks first", Cloud.mode == Cloud.GOOGLE and _button("Stay logged in") != null)
	await _press("Log out")
	_say("then the choice comes back", await _until("Play as a guest") and Cloud.mode == Cloud.NONE and int(Game.save["credits"]) == 0)
	_say("the end", true)
	get_tree().quit()
