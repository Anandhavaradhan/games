extends Node
## One pretend device for the account tests: takes orders on stdin, answers on stdout. Started by run.mjs.

var _in: Thread
var _orders: Array = []
var _lock := Mutex.new()
var _busy := false
var _pick := ""
var _worst := 0.0

func _ready() -> void:
	Cloud.open_url = func(u: String) -> void:
		OS.create_process("curl", ["-sL", "-o", "/dev/null", u + "&pick=" + _pick])
	_say({"ready": true, "state": _state(), "ms": Time.get_ticks_msec()})
	_in = Thread.new()
	_in.start(func() -> void:
		while true:
			var t := OS.read_string_from_stdin(65536)
			if t == "":
				OS.delay_msec(20)
				continue
			for l in t.split("\n", false):
				_lock.lock(); _orders.append(l); _lock.unlock()
				if l.contains("\"quit\""):
					return)

func _process(dt: float) -> void:
	_worst = maxf(_worst, dt)
	if _busy or _orders.is_empty():
		return
	_lock.lock()
	var o: Dictionary = JSON.parse_string(_orders.pop_front())
	_lock.unlock()
	_busy = true
	await _do(o)
	_busy = false

func _say(d: Dictionary) -> void:
	print("RES " + JSON.stringify(d))

func _state() -> Dictionary:
	return {"mode": Cloud.mode, "uid": Cloud.uid, "title": Cloud.title(), "status": Cloud.status(), "dirty": Cloud.dirty(), "online": Cloud.online,
		"needs_login": Cloud.needs_login, "save": Game.save, "stats": Cloud.stats, "worst": _worst}

func _do(o: Dictionary) -> void:
	match o["op"]:
		"guest":
			Cloud.play_as_guest()
		"login":
			_pick = o["pick"]
			var got := []
			Cloud.login_done.connect(func(ok: bool, m: String) -> void: got.append([ok, m]), CONNECT_ONE_SHOT)
			Cloud.login()
			while got.is_empty():
				await get_tree().process_frame
			_say({"ok": got[0][0], "message": got[0][1], "state": _state()})
			return
		"race":
			Game.event = {"mode": o.get("mode", "career"), "car": o["car"], "track": o["track"], "week": "W1"}
			Game._award({"position": int(o["pos"]), "best_lap": float(o["lap"]), "total_time": float(o["lap"]) * 3.0})
			Game.save_game()
		"tune":
			Game.save["tuning"][o["car"]] = o["preset"]
			Game.save_game()
		"settle":
			# like the player pressing nothing at all: only waits (o.now = look at once)
			if o.get("now", true):
				Cloud.check_now()
				await get_tree().process_frame
				await get_tree().process_frame
			var t0 := Time.get_ticks_msec()
			while (Cloud._syncing or Cloud.dirty() or not Cloud.online) and not Cloud.needs_login and Time.get_ticks_msec() - t0 < float(o.get("max", 20000)):
				await get_tree().process_frame
			_say({"ok": not Cloud.dirty() and Cloud.online, "took": Time.get_ticks_msec() - t0, "state": _state()})
			return
		"wait":
			_worst = 0.0
			await get_tree().create_timer(float(o["s"])).timeout
		"clear":
			Cloud.stats = {"checks": 0, "read": [], "sent": []}
		"logout":
			await Cloud.logout()
		"quit":
			_say({"ok": true})
			get_tree().quit()
			return
	_say({"ok": true, "state": _state()})
