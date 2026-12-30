extends Node
## Accounts and online saves: log in with Google once, or play as a guest.
## The game always starts from the copy on this device and never waits for the internet. Firebase is only asked, quietly and
## later, whether anything changed since last time, and only the parts that changed are fetched or sent. With no internet the
## player stays logged in; what they do meanwhile is kept here and sent when the connection is back.

signal changed                              # the account, or the progress on this device, changed
signal login_done(ok: bool, message: String)

const PROJECT := "apex-horizon-c8679"
const PORTS := [17170, 17171, 17172]        # the three local return addresses registered for the game's Google login
const FILE := "user://account.dat"
const PARKED := "user://parked_%s.json"
const SAVE_V := 1
const SECTIONS := ["career", "cars", "tracks", "laps", "gauntlet", "tuning", "misc"]
const EMPTY_MISC := "{\"credits\":0,\"finale_done\":false}"
const RETRY := [4.0, 8.0, 15.0, 30.0]       # seconds until the next try while there is no connection
const CHECK_EVERY := 300.0                  # seconds between quiet checks while the game is open
const NO_NET := "No connection. Google login needs the internet once. After that the game opens logged in, offline too."

enum { NONE, GUEST, GOOGLE }

var mode := NONE                            # what the player chose on the first start
var uid := ""
var email := ""
var pname := ""
var needs_login := false                    # Google refused the saved login, for example after a password change
var busy_login := false
var online := false                         # the last try reached Firebase
var last_sync := 0.0                        # unix time of the last finished check
var stats := {"checks": 0, "read": [], "sent": []}   # for the tests: which parts travelled

var _refresh := ""
var _token_now := ""
var _token_until := 0
var _key := ""                              # the project's public web setup, read from its own address and kept here
var _sync := {}                             # {uid, dev, rev, secs, base, pend}: kept in the save file, beside the progress it describes
var _wait := 1.0
var _fails := 0
var _syncing := false
var _again := false
var _gen := 0                               # goes up at every login and logout, so late answers for another account are dropped
var _login_url := ""
var _doors: Array[TCPServer] = []
var _thread: Thread
var _stop := false
var _at := {
	"config": "https://%s.firebaseapp.com/__/firebase/init.json" % PROJECT,
	"auth": "https://identitytoolkit.googleapis.com/v1/accounts",
	"token": "https://securetoken.googleapis.com/v1/token",
	"db": "https://firestore.googleapis.com/v1/projects/%s/databases/(default)/documents" % PROJECT,
}
var open_url: Callable = func(u: String) -> void: OS.shell_open(u)

func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	var args := Game.parse_args()
	if OS.is_debug_build() and args.has("cloudtest"): # local stand-in servers, see tools/cloud
		for k: String in _at:
			_at[k] = "%s/%s" % [args["cloudtest"], k]
	_load()

func _exit_tree() -> void:
	_close_doors()

func _process(dt: float) -> void:
	if mode != GOOGLE or needs_login or _syncing:
		return
	_wait -= dt
	if _wait <= 0.0:
		sync()

func _notification(what: int) -> void:
	# back from the background or from another window: look again soon, the connection may be back
	if what == NOTIFICATION_APPLICATION_RESUMED or what == NOTIFICATION_APPLICATION_FOCUS_IN:
		if mode == GOOGLE and (not online or dirty()):
			_wait = minf(_wait, 0.5)

# ---------------------------------------------------------------- what the menus use
func title() -> String:
	if mode != GOOGLE:
		return "Guest"
	return pname if pname != "" else email

func status() -> String:
	if mode != GOOGLE:
		return "Progress stays on this device"
	if needs_login:
		return "Log in again to save online. Your progress is safe on this device."
	if dirty():
		return "Saving your progress" if online or last_sync == 0.0 and _fails == 0 else "No connection. Your progress is kept here and sent when it's back."
	return "Progress saved online" if online or _fails == 0 else "No connection. Your progress is saved."

func play_as_guest() -> void:
	mode = GUEST
	_store()
	changed.emit()

func touched() -> void:
	## Game.save_game() calls this after writing the device's copy: the online copy follows in the background.
	if mode == GOOGLE and dirty():
		_again = true
		if _fails == 0:
			_wait = minf(_wait, 1.0)

func dirty() -> bool:
	var now := pack(Game.save)
	for s: String in SECTIONS:
		if now[s] != _based(s):
			return true
	return false

func check_now() -> void:
	_wait = 0.0

## Leaves the account on this device. Anything not sent yet is kept aside for the next login with the same account.
func logout() -> void:
	if mode != GOOGLE:
		return
	if dirty() and not needs_login:
		var t0 := Time.get_ticks_msec()
		sync()
		while (_syncing or dirty()) and online and Time.get_ticks_msec() - t0 < 8000:
			await get_tree().process_frame
	_gen += 1
	if dirty() or not (_sync.get("pend", []) as Array).is_empty():
		_park()
	Game.save = Game.fresh_save()
	_sync = {"dev": _sync.get("dev", "")}
	Game.write_save()
	mode = NONE
	uid = ""; email = ""; pname = ""; _refresh = ""; _token_now = ""; needs_login = false; online = false; last_sync = 0.0; _fails = 0
	_store()
	changed.emit()

# ---------------------------------------------------------------- Google login
## Opens Google's own login page in the player's browser, and waits on this device for the answer.
func login() -> void:
	if busy_login:
		return
	busy_login = true
	_gen += 1
	var gen := _gen
	var err: String = await _login(gen)
	if gen != _gen:
		return
	_close_doors()
	busy_login = false
	login_done.emit(err == "", err)
	changed.emit()

func cancel_login() -> void:
	if busy_login:
		_gen += 1
		busy_login = false
	_close_doors()

func open_login_page() -> void:
	if _login_url != "":
		open_url.call(_login_url)

func _login(gen: int) -> String:
	if Game.web:
		return await _login_in_page(gen)
	if not await _config():
		return NO_NET
	if gen != _gen:
		return "Cancelled"
	_close_doors()
	var port := 0
	for p: int in PORTS:
		var d := TCPServer.new()
		if d.listen(p, "127.0.0.1") == OK:
			port = p
			_doors.append(d)
			var d6 := TCPServer.new() # some browsers try this one first
			if IP.get_local_addresses().has("0:0:0:0:0:0:0:1") and d6.listen(p, "::1") == OK:
				_doors.append(d6)
			break
	if port == 0:
		return "Another program is in the way of the login. Restart the device and try again."
	var here := "http://localhost:%d" % port
	var r: Dictionary = await _http(_at["auth"] + ":createAuthUri?key=" + _key, HTTPClient.METHOD_POST, {
		"providerId": "google.com", "continueUri": here + "/login", "authFlowType": "CODE_FLOW",
		"oauthScope": "openid email profile", "customParameter": {"prompt": "select_account"}})
	if gen != _gen:
		return "Cancelled"
	var session := str(r["json"].get("sessionId", ""))
	_login_url = str(r["json"].get("authUri", ""))
	if r["code"] == 0:
		return NO_NET
	if r["code"] != 200 or session == "" or not _login_url.begins_with("http"):
		_key = "" # the kept setup may be out of date: read it again next time
		return "Google login isn't answering right now. Try again in a minute."
	_stop = false
	_thread = Thread.new()
	_thread.start(_wait_at_door.bind(_doors.duplicate(), str(query(_login_url).get("state", ""))))
	open_url.call(_login_url)
	var t0 := Time.get_ticks_msec()
	while _thread.is_alive():
		await get_tree().process_frame
		if gen != _gen:
			return "Cancelled"
		if Time.get_ticks_msec() - t0 > 900000:
			_stop = true
	var got: Dictionary = _thread.wait_to_finish()
	_thread = null
	if not OS.has_feature("mobile") and DisplayServer.get_name() != "headless":
		DisplayServer.window_request_attention()
		DisplayServer.window_move_to_foreground()
	if got.has("error"):
		return got["error"]
	# Firebase checks the answer with Google and returns this player's login
	for i in 4:
		r = await _http(_at["auth"] + ":signInWithIdp?key=" + _key, HTTPClient.METHOD_POST, {
			"requestUri": here + str(got["path"]), "sessionId": session, "returnSecureToken": true})
		if gen != _gen:
			return "Cancelled"
		if r["code"] != 0:
			break
		await get_tree().create_timer(1.5 * (i + 1)).timeout
	if r["code"] == 0:
		return "The connection dropped during the login. Try again."
	var j: Dictionary = r["json"]
	if r["code"] != 200 or str(j.get("refreshToken", "")) == "" or str(j.get("localId", "")) == "":
		return "Google login didn't finish. Try again."
	_logged_in(j)
	return ""

## In a browser the page around the game opens Google's own window (tools/web/page/page.js).
func _login_in_page(gen: int) -> String:
	var r: Dictionary = await WebHost.login(PROJECT)
	if gen != _gen:
		return "Cancelled"
	if str(r.get("refreshToken", "")) == "" or str(r.get("localId", "")) == "":
		var why := str(r.get("error", ""))
		if why.contains("popup-closed") or why.contains("cancelled"):
			return "The Google window was closed before the login finished."
		if why.contains("popup-blocked"):
			return "The browser kept Google's window from opening. Allow pop-ups for this page and try again."
		if why.contains("unauthorized-domain") or why.contains("operation-not-supported"):
			return "Google login isn't switched on for the browser version yet. You can play as a guest."
		return NO_NET if why.contains("network") or why == "" else "Google login didn't finish. Try again."
	_key = str(r["key"])
	_logged_in(r)
	return ""

func _logged_in(j: Dictionary) -> void:
	mode = GOOGLE
	uid = str(j["localId"])
	email = str(j.get("email", ""))
	pname = str(j.get("displayName", ""))
	_refresh = str(j["refreshToken"])
	_token_now = str(j.get("idToken", ""))
	_token_until = Time.get_ticks_msec() + int(float(str(j.get("expiresIn", "3600"))) * 1000.0) - 120000
	needs_login = false
	_fails = 0
	_wait = 0.0
	_store()
	_adopt()

## Runs beside the game, so the browser gets its page even while a tablet keeps the game itself paused in the background.
func _wait_at_door(doors: Array, state: String) -> Dictionary:
	while not _stop:
		for d: TCPServer in doors:
			if not d.is_connection_available():
				continue
			var c := d.take_connection()
			var text := ""
			var t0 := Time.get_ticks_msec()
			while not _stop and not text.contains("\r\n\r\n") and text.length() < 16000 and Time.get_ticks_msec() - t0 < 3000:
				c.poll()
				if c.get_status() != StreamPeerTCP.STATUS_CONNECTED:
					break
				var n := c.get_available_bytes()
				if n > 0:
					text += c.get_utf8_string(n)
				else:
					OS.delay_msec(5)
			var line := text.get_slice("\r\n", 0).split(" ")
			var path := line[1] if line.size() > 1 and line[0] == "GET" else ""
			var q := query(path)
			if not path.begins_with("/login?") or state == "" or q.get("state", "") != state:
				_answer(c, "404 Not Found", "Nothing here", "This page belongs to Apex Horizon's login.")
				continue
			if str(q.get("code", "")) == "":
				_answer(c, "200 OK", "Not logged in", "Go back to Apex Horizon to try again, or play as a guest.")
				return {"error": "The login was cancelled."}
			_answer(c, "200 OK", "Almost there", "Go back to Apex Horizon. It finishes the login by itself.")
			return {"path": path}
		OS.delay_msec(25)
	return {"error": "The login took too long. Try again."}

func _answer(c: StreamPeerTCP, code: String, head: String, body: String) -> void:
	var html := "<!doctype html><html lang=en><meta charset=utf-8><meta name=viewport content='width=device-width'><title>Apex Horizon</title>" \
		+ "<style>body{background:#07090d;color:#f0f4fa;font:20px system-ui,sans-serif;display:grid;place-content:center;min-height:90vh;text-align:center;padding:0 24px}h1{color:#00dbff;font-size:34px;margin:0 0 8px}</style>" \
		+ "<h1>%s</h1><p>%s</p><script>history.replaceState(0,'','/login')</script></html>" % [head, body]
	var b := html.to_utf8_buffer()
	c.put_data(("HTTP/1.1 %s\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: %d\r\nCache-Control: no-store\r\nReferrer-Policy: no-referrer\r\nConnection: close\r\n\r\n" % [code, b.size()]).to_utf8_buffer())
	c.put_data(b)
	OS.delay_msec(150)
	c.disconnect_from_host()

func _close_doors() -> void:
	_stop = true
	if _thread != null:
		_thread.wait_to_finish()
		_thread = null
	for d in _doors:
		d.stop()
	_doors.clear()
	_login_url = ""

static func query(url: String) -> Dictionary:
	var out := {}
	if url.contains("?"):
		for p in url.get_slice("?", 1).get_slice("#", 0).split("&", false):
			out[p.get_slice("=", 0).uri_decode()] = p.substr(p.find("=") + 1).replace("+", " ").uri_decode() if p.contains("=") else ""
	return out

# ---------------------------------------------------------------- quiet check and saving
func sync() -> void:
	if _syncing or mode != GOOGLE or needs_login:
		return
	_syncing = true
	_again = false
	var gen := _gen
	var ok: bool = await _sync_run(gen)
	_syncing = false
	if gen != _gen:
		_wait = 0.0
		return
	online = ok
	if ok:
		_fails = 0
		last_sync = Time.get_unix_time_from_system()
		_wait = 1.0 if _again and dirty() else CHECK_EVERY
	else:
		_wait = RETRY[mini(_fails, RETRY.size() - 1)]
		_fails += 1
	changed.emit()

func _sync_run(gen: int) -> bool:
	var doc: String = _at["db"] + "/players/" + uid
	for attempt in 6:
		var tok: String = await _token(gen)
		if tok == "" or gen != _gen:
			return false
		var auth := ["Authorization: Bearer " + tok]
		# 1. only the save's number and which parts changed when: a few bytes
		var r: Dictionary = await _http(doc + "?mask.fieldPaths=v&mask.fieldPaths=rev&mask.fieldPaths=secs", HTTPClient.METHOD_GET, null, auth)
		if gen != _gen or r["code"] == 0:
			return false
		stats["checks"] += 1
		if r["code"] == 401:
			_token_until = 0
			continue
		if r["code"] != 200 and r["code"] != 404:
			return false
		var there: bool = r["code"] == 200
		var head := _plain(r["json"].get("fields", {}))
		if there:
			_landed(head)
			if int(head.get("rev", 0)) != int(_sync["rev"]):
				# 2. something changed elsewhere: fetch just those parts and fold them into this device's progress
				var secs: Dictionary = head.get("secs", {})
				var want := []
				for s: String in SECTIONS:
					if secs.get(s, 0) != (_sync["secs"] as Dictionary).get(s, 0):
						want.append(s)
				var u := doc + "?mask.fieldPaths=v&mask.fieldPaths=rev&mask.fieldPaths=secs"
				for s: String in want:
					u += "&mask.fieldPaths=" + s
				r = await _http(u, HTTPClient.METHOD_GET, null, auth)
				if gen != _gen or r["code"] != 200:
					return false
				var got := _plain(r["json"].get("fields", {}))
				if int(got.get("rev", 0)) != int(head["rev"]):
					continue # changed again meanwhile
				for s: String in want:
					var remote := str(got.get(s, _blank(s)))
					_put(s, merge(s, _read(_based(s)), _read(remote), _read(pack(Game.save)[s])))
					_sync["base"][s] = remote
				_sync["rev"] = int(head["rev"])
				_sync["secs"] = secs
				stats["read"].append_array(want)
				Game.write_save()
				changed.emit()
		elif int(_sync["rev"]) != 0:
			_sync["rev"] = 0; _sync["secs"] = {}; _sync["base"] = {}; _sync["pend"] = [] # the online copy was removed: this device's is the whole of it
		# 3. send only the parts that changed here
		var now := pack(Game.save)
		var send := {}
		for s: String in SECTIONS:
			if now[s] != _based(s) or (not there and now[s] != _blank(s)):
				send[s] = now[s]
		if send.is_empty():
			return true
		var rev := int(_sync["rev"]) + 1
		var tag := "%d:%08x" % [rev, randi()]
		var nsecs: Dictionary = (_sync["secs"] as Dictionary).duplicate(true)
		for s: String in send:
			nsecs[s] = rev
		var who: Dictionary = nsecs.get("w", {})
		who[_sync["dev"]] = tag
		while who.size() > 10: # the last writes of up to ten devices
			var old: String = who.keys()[0]
			for d: String in who:
				if int(str(who[d]).get_slice(":", 0)) < int(str(who[old]).get_slice(":", 0)):
					old = d
			who.erase(old)
		nsecs["w"] = who
		# written down before it leaves: if the answer gets lost, the next check sees whether it arrived and never counts it twice
		(_sync["pend"] as Array).append({"tag": tag, "rev": rev, "secs": nsecs, "send": send})
		Game.write_save()
		var url := doc + "?updateMask.fieldPaths=v&updateMask.fieldPaths=rev&updateMask.fieldPaths=secs"
		var fields := {"v": maxi(SAVE_V, int(head.get("v", 1))), "rev": rev, "secs": nsecs}
		for s: String in send:
			url += "&updateMask.fieldPaths=" + s
			fields[s] = send[s]
		# the database itself only takes the next number after the one it holds, so two devices can never overwrite each other
		url += "&currentDocument.exists=" + ("true" if there else "false")
		r = await _http(url + "&mask.fieldPaths=rev", HTTPClient.METHOD_PATCH, {"fields": _wrap(fields)["mapValue"]["fields"]}, auth)
		if gen != _gen or r["code"] == 0:
			return false
		if r["code"] == 200:
			stats["sent"].append_array(send.keys())
			_arrived(_sync["pend"][-1])
			_sync["pend"] = []
			Game.write_save()
			if not dirty():
				return true
		elif r["code"] == 401:
			_token_until = 0
		elif r["code"] >= 500 or r["code"] == 429:
			return false
		# otherwise another device was quicker: look again and fold its changes in
	return false

func _landed(head: Dictionary) -> void:
	var tag := str((head.get("secs", {}) as Dictionary).get("w", {}).get(_sync["dev"], ""))
	var keep := []
	for p: Dictionary in _sync["pend"]:
		if p["tag"] == tag:
			_arrived(p)
		elif int(p["rev"]) > int(head.get("rev", 0)):
			keep.append(p) # may still arrive
	_sync["pend"] = keep

func _arrived(p: Dictionary) -> void:
	for s: String in p["send"]:
		_sync["base"][s] = p["send"][s]
	_sync["rev"] = int(p["rev"])
	_sync["secs"] = p["secs"]

# ---------------------------------------------------------------- progress as parts
static func _blank(s: String) -> String:
	return EMPTY_MISC if s == "misc" else "{}"

func _based(s: String) -> String:
	return str((_sync.get("base", {}) as Dictionary).get(s, _blank(s)))

static func _read(t: String) -> Dictionary:
	var d = JSON.parse_string(t)
	return d if d is Dictionary else {}

const PLACE := {"career": "career", "cars": "mastery_car", "tracks": "mastery_track", "laps": "best_laps", "gauntlet": "gauntlet", "tuning": "tuning"}

static func pack(save: Dictionary) -> Dictionary:
	var out := {}
	for s: String in PLACE:
		out[s] = canon(save.get(PLACE[s], {}))
	out["misc"] = canon({"credits": int(save.get("credits", 0)), "finale_done": bool(save.get("finale_done", false))})
	return out

static func _put_in(save: Dictionary, s: String, d: Dictionary) -> void:
	if s == "misc":
		save["credits"] = int(d.get("credits", 0))
		save["finale_done"] = bool(d.get("finale_done", false))
	else:
		save[PLACE[s]] = d

func _put(s: String, d: Dictionary) -> void:
	_put_in(Game.save, s, d)

## One text for one content, whatever order it was made in, so parts can be compared.
static func canon(v: Variant) -> String:
	if v is Dictionary:
		var ks: Array = v.keys()
		ks.sort()
		var parts := PackedStringArray()
		for k in ks:
			parts.append(JSON.stringify(str(k)) + ":" + canon(v[k]))
		return "{" + ",".join(parts) + "}"
	if v is Array:
		var parts2 := PackedStringArray()
		for e in v:
			parts2.append(canon(e))
		return "[" + ",".join(parts2) + "]"
	if v is float:
		if v == floorf(v) and absf(v) < 1e15:
			return str(int(v))
		return ("%.4f" % v).rstrip("0").rstrip(".")
	return JSON.stringify(v)

## Folds two sets of progress that both grew from the same base: points add up, records keep the better one, nothing is lost.
static func merge(s: String, base: Dictionary, remote: Dictionary, local: Dictionary) -> Dictionary:
	var out := remote.duplicate(true)
	match s:
		"career":
			for t: String in local:
				var l: Dictionary = local[t]
				var b: Dictionary = base.get(t, {})
				var r: Dictionary = remote.get(t, {})
				out[t] = {"best_pos": mini(int(l.get("best_pos", 99)), int(r.get("best_pos", 99))),
					"points": int(r.get("points", 0)) + maxi(0, int(l.get("points", 0)) - int(b.get("points", 0))),
					"done": bool(l.get("done", false)) or bool(r.get("done", false))}
		"cars", "tracks":
			for k: String in local:
				out[k] = int(remote.get(k, 0)) + maxi(0, int(local[k]) - int(base.get(k, 0)))
		"laps", "gauntlet":
			for k: String in local:
				out[k] = minf(float(local[k]), float(remote.get(k, local[k])))
		"tuning":
			for k: String in local:
				if not remote.has(k) or local[k] != base.get(k):
					out[k] = local[k]
		"misc":
			out["credits"] = maxi(0, int(remote.get("credits", 0)) + int(local.get("credits", 0)) - int(base.get("credits", 0)))
			out["finale_done"] = bool(local.get("finale_done", false)) or bool(remote.get("finale_done", false))
	return out

# ---------------------------------------------------------------- which progress belongs to whom
func sync_state() -> Dictionary:
	return _sync

func _new_sync(id: String) -> void:
	var dev := str(_sync.get("dev", ""))
	if dev == "":
		dev = "%08x" % randi()
	_sync = {"uid": id, "dev": dev, "name": title(), "rev": 0, "secs": {}, "base": {}, "pend": []}

## After a login: guest progress joins the account. Another account's progress never does, it is kept aside for that account.
func _adopt() -> void:
	if str(_sync.get("uid", "")) == uid:
		Game.remove_file(PARKED % uid) # already folded in
		return
	if str(_sync.get("uid", "")) != "":
		_park()
		Game.save = Game.fresh_save()
	var mine := pack(Game.save)
	_new_sync(uid)
	var p: Dictionary = Game.read_json(PARKED % uid)
	if p.get("sync", {}) is Dictionary and str(p.get("sync", {}).get("uid", "")) == uid:
		_sync = p["sync"]
		var back: Dictionary = Game.fresh_save()
		back.merge(p["save"], true)
		var had := pack(back)
		for s: String in SECTIONS:
			_put_in(back, s, merge(s, _read(_blank(s)), _read(had[s]), _read(mine[s])))
		Game.save = back
	Game.write_save()
	Game.remove_file(PARKED % uid)

func _park() -> void:
	Game.write_json(PARKED % str(_sync["uid"]), {"save": Game.save, "sync": _sync})

# ---------------------------------------------------------------- the login kept on this device
func _pass() -> String:
	return ("apex horizon account v1 " + ("web" if Game.web else OS.get_unique_id())).sha256_text()

func _store() -> void:
	var f := FileAccess.open_encrypted_with_pass(FILE + ".tmp", FileAccess.WRITE, _pass())
	if f == null:
		return
	f.store_string(JSON.stringify({"mode": mode, "uid": uid, "email": email, "name": pname, "refresh": _refresh, "key": _key, "again": needs_login}))
	f.close()
	Game.swap_in(FILE)

func _load() -> void:
	var d := {}
	for p: String in [FILE, FILE + ".tmp", FILE + ".bak"]:
		if d.is_empty() and FileAccess.file_exists(p):
			var f := FileAccess.open_encrypted_with_pass(p, FileAccess.READ, _pass())
			if f != null:
				d = _read(f.get_as_text())
	_sync = Game.loaded_sync
	mode = int(d.get("mode", NONE))
	uid = str(d.get("uid", ""))
	email = str(d.get("email", ""))
	pname = str(d.get("name", ""))
	_refresh = str(d.get("refresh", ""))
	_key = str(d.get("key", ""))
	needs_login = bool(d.get("again", false))
	if mode != GOOGLE and str(_sync.get("uid", "")) != "":
		if d.is_empty(): # the login file is gone but the progress is an account's: stay in that account and ask for the login
			mode = GOOGLE
			uid = str(_sync["uid"])
			pname = str(_sync.get("name", ""))
			needs_login = true
		else: # closed in the middle of a logout: finish it
			_park()
			Game.save = Game.fresh_save()
			_sync = {"dev": _sync.get("dev", "")}
			Game.write_save()
	elif mode == GOOGLE:
		_adopt()

func _config() -> bool:
	if _key == "":
		var r: Dictionary = await _http(_at["config"], HTTPClient.METHOD_GET)
		_key = str(r["json"].get("apiKey", ""))
		if _key != "":
			_store()
	return _key != ""

func _token(gen: int) -> String:
	if _token_now != "" and Time.get_ticks_msec() < _token_until:
		return _token_now
	if not await _config() or gen != _gen:
		return ""
	var r: Dictionary = await _http(_at["token"] + "?key=" + _key, HTTPClient.METHOD_POST,
		"grant_type=refresh_token&refresh_token=" + _refresh.uri_encode())
	if gen != _gen:
		return ""
	if r["code"] == 200 and str(r["json"].get("id_token", "")) != "":
		_token_now = str(r["json"]["id_token"])
		_token_until = Time.get_ticks_msec() + int(float(str(r["json"].get("expires_in", "3600"))) * 1000.0) - 120000
		var next := str(r["json"].get("refresh_token", _refresh))
		if next != _refresh:
			_refresh = next
			_store()
		return _token_now
	if r["code"] == 400 or r["code"] == 403:
		var why := str(r["json"].get("error", {}).get("message", "") if r["json"].get("error") is Dictionary else r["json"].get("error", ""))
		for bad: String in ["TOKEN_EXPIRED", "USER_DISABLED", "USER_NOT_FOUND", "INVALID_REFRESH_TOKEN", "INVALID_GRANT", "MISSING_REFRESH_TOKEN"]:
			if why.to_upper().contains(bad):
				needs_login = true
				_store()
				return ""
		_key = "" # the kept setup may be out of date: read it again
	return ""

func _http(url: String, method: int, body: Variant = null, headers: Array = []) -> Dictionary:
	var h := HTTPRequest.new()
	h.use_threads = not Game.web
	h.timeout = 15.0
	h.max_redirects = 2
	add_child(h)
	var hs := PackedStringArray(headers)
	var text := ""
	if body is Dictionary:
		hs.append("Content-Type: application/json")
		text = JSON.stringify(body)
	elif body is String:
		hs.append("Content-Type: application/x-www-form-urlencoded")
		text = body
	var out := {"code": 0, "json": {}}
	if h.request(url, hs, method, text) == OK:
		var a: Array = await h.request_completed
		if a[0] == HTTPRequest.RESULT_SUCCESS:
			out["code"] = a[1]
			out["json"] = _read((a[3] as PackedByteArray).get_string_from_utf8())
	h.queue_free()
	return out

# ---------------------------------------------------------------- Firestore's way of writing values
static func _wrap(v: Variant) -> Dictionary:
	if v is Dictionary:
		var f := {}
		for k in v:
			f[str(k)] = _wrap(v[k])
		return {"mapValue": {"fields": f}}
	if v is int or v is float:
		return {"integerValue": str(int(v))}
	return {"stringValue": str(v)}

static func _plain(fields: Dictionary) -> Dictionary:
	var out := {}
	for k: String in fields:
		var v: Dictionary = fields[k]
		if v.has("integerValue"):
			out[k] = int(str(v["integerValue"]))
		elif v.has("mapValue"):
			out[k] = _plain((v["mapValue"] as Dictionary).get("fields", {}))
		else:
			out[k] = str(v.get("stringValue", ""))
	return out
