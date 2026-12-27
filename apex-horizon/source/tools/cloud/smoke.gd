extends Node
## Does the game reach its real Firebase project? Runs where the game is built, logs nobody in and prints only yes or no.

func _ready() -> void:
	var ok := true
	var say := func(what: String, yes: bool) -> void:
		print(("SMOKE ok   " if yes else "SMOKE FAIL ") + what)
		if not yes: ok = false
	say.call("the project's setup can be read", await Cloud._config())
	var page := {"url": ""}
	Cloud.open_url = func(u: String) -> void: page["url"] = u
	Cloud.login()
	var t0 := Time.get_ticks_msec()
	while page["url"] == "" and Cloud.busy_login and Time.get_ticks_msec() - t0 < 30000:
		await get_tree().process_frame
	say.call("Google hands out a login page", str(page["url"]).begins_with("https://accounts.google.com/"))
	if page["url"] != "":
		var h := HTTPRequest.new()
		add_child(h)
		h.request(page["url"])
		var a: Array = await h.request_completed
		var t := (a[3] as PackedByteArray).get_string_from_utf8()
		say.call("that page accepts the game's return address", a[1] == 200 and not t.contains("redirect_uri_mismatch") and not t.contains("invalid_request"))
	Cloud.cancel_login()
	var r: Dictionary = await Cloud._http(Cloud._at["auth"] + ":signInWithIdp?key=" + Cloud._key, HTTPClient.METHOD_POST, {
		"requestUri": "http://localhost:17170/login?state=x&code=x", "sessionId": "x", "returnSecureToken": true})
	var why := str((r["json"].get("error", {}) as Dictionary).get("message", ""))
	say.call("a made-up login is refused, for the right reason (%s)" % why.get_slice(" ", 0), r["code"] == 400 and why.begins_with("INVALID_IDP_RESPONSE"))
	r = await Cloud._http(Cloud._at["token"] + "?key=" + Cloud._key, HTTPClient.METHOD_POST, "grant_type=refresh_token&refresh_token=made-up")
	why = str((r["json"].get("error", {}) as Dictionary).get("message", ""))
	say.call("a made-up saved login is refused (%s)" % why.get_slice(" ", 0), r["code"] == 400 and why.begins_with("INVALID_REFRESH_TOKEN"))
	r = await Cloud._http(Cloud._at["db"] + "/players/nobody", HTTPClient.METHOD_GET)
	say.call("nobody can read a player's progress without a login", r["code"] == 403)
	get_tree().quit(0 if ok else 1)
