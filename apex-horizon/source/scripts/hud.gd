class_name HUD
extends Control
## Minimal race HUD: speed/gear/rpm, lap and position, timing, minimap, weather, countdown and messages.

var race: Node
var player: Vehicle
var td: TrackData
var map_pts := PackedVector2Array()
var map_rect := Rect2()
var msg := ""
var msg_t := 0.0
var sub_msg := ""
var countdown := -1
var show_all := true
var kmh := true
var _map_min := Vector2.ZERO
var _map_scale := 1.0

func _ready() -> void:
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT) # with the offsets: the anchors alone keep it at no size, and nothing shows
	mouse_filter = Control.MOUSE_FILTER_IGNORE

func setup(r: Node, p: Vehicle, t: TrackData) -> void:
	race = r
	player = p
	td = t
	kmh = bool(Game.settings["units_kmh"])
	var mn := Vector2(INF, INF); var mx := Vector2(-INF, -INF)
	for i in range(0, td.n, 3):
		var q := Vector2(td.pts[i].x, td.pts[i].z)
		mn = mn.min(q); mx = mx.max(q)
		map_pts.append(q)
	map_pts.append(map_pts[0])
	_map_min = mn
	var sz := mx - mn
	_map_scale = 230.0 / maxf(sz.x, sz.y)

var cover_t := 0.0 # a short dark fade while the car is put back on the track
var _sec_k := -1
var _sec_t := 0.0
var _sec_d := 0.0
var _sec_life := 0.0

## Sector split just completed: shows the split and its gap to your best for that sector.
func sector_flash(k: int, t: float, d: float) -> void:
	_sec_k = k
	_sec_t = t
	_sec_d = d
	_sec_life = 3.0

func flash(text: String, dur := 2.0, sub := "") -> void:
	msg = text
	sub_msg = sub
	msg_t = dur

func _process(dt: float) -> void:
	_sec_life = maxf(0.0, _sec_life - dt)
	msg_t = maxf(0.0, msg_t - dt)
	cover_t = maxf(0.0, cover_t - dt)
	queue_redraw()

func _s() -> float:
	return size.y / 1080.0

func _text(pos: Vector2, t: String, sz: float, kind := "ui", col := UI.TEXT, align := HORIZONTAL_ALIGNMENT_LEFT, w := -1.0) -> void:
	var f := UI.font(kind)
	var fs := maxi(int(sz * _s()), 6)
	# soft shadow for readability over bright skies
	draw_string(f, pos + Vector2(2, 2) * _s(), t, align, w, fs, Color(0, 0, 0, 0.55 * col.a))
	draw_string(f, pos, t, align, w, fs, col)

func _draw() -> void:
	if cover_t > 0.0:
		draw_rect(Rect2(Vector2.ZERO, size), Color(0, 0, 0, clampf(cover_t / 0.35, 0.0, 1.0)))
	if player == null or not show_all:
		_draw_center()
		return
	var s := _s()
	var W := size.x; var H := size.y
	# ---- bottom right: speed / gear / rpm arc
	var c := Vector2(W - 190 * s, H - 170 * s)
	if race.touch and not race.touch.tilt: c = Vector2(W * 0.15, H * 0.80 - 235 * s) # over the steering buttons, clear of gas and brake
	elif race.touch: c.x = 190 * s
	var R := 120.0 * s
	var red: float = player.spec["redline"]
	var fr := clampf(player.rpm / red, 0.0, 1.0)
	var a0 := deg_to_rad(140.0); var a1 := deg_to_rad(400.0)
	draw_arc(c, R, a0, a1, 64, Color(1, 1, 1, 0.12), 10 * s, true)
	var col := UI.ACCENT if fr < 0.88 else UI.ACCENT2
	draw_arc(c, R, a0, lerpf(a0, a1, fr), 64, col, 10 * s, true)
	draw_arc(c, R, lerpf(a0, a1, 0.9), a1, 16, Color(1, 0.2, 0.1, 0.5), 4 * s, true)
	var spd := absf(player.speed) * (3.6 if kmh else 2.23694)
	_text(c + Vector2(-R, 18 * s), "%d" % int(spd), 80, "display", UI.TEXT, HORIZONTAL_ALIGNMENT_CENTER, R * 2)
	_text(c + Vector2(-R, 52 * s), "KM/H" if kmh else "MPH", 22, "bold", UI.DIM, HORIZONTAL_ALIGNMENT_CENTER, R * 2)
	var g := "1" if race.state in ["intro", "countdown"] else "R" if player.gear < 0 else ("N" if player.gear == 0 else str(player.gear))
	if player.electric:
		g = "R" if player.gear < 0 and race.state not in ["intro", "countdown"] else "D"
	_text(c + Vector2(-R, -56 * s), g, 42, "display", UI.ACCENT, HORIZONTAL_ALIGNMENT_CENTER, R * 2)
	# ---- top left: position, lap, times
	var info: Dictionary = race.hud_info()
	var x := 48 * s; var y := 92 * s
	if info.has("pos"):
		_text(Vector2(x, y), "%d" % info["pos"], 84, "display")
		_text(Vector2(x + 70 * s * (2 if int(info["pos"]) >= 10 else 1), y), "/%d" % info["count"], 36, "display_m", UI.DIM)
	_text(Vector2(x, y + 46 * s), "LAP  %d / %d" % [info["lap"], info["laps"]], 30, "bold")
	_text(Vector2(x, y + 82 * s), UI.fmt_time(info["lap_time"]), 30, "display_m")
	_text(Vector2(x, y + 114 * s), "BEST  " + UI.fmt_time(info["best"]), 22, "bold", UI.DIM)
	# sector bar: S1 S2 S3, current sector lit, finished ones green when a personal best, amber when slower
	var sy := y + 142 * s
	for k in 3:
		var bx := x + k * 92 * s
		var bcol := Color(1, 1, 1, 0.18)
		var lbl := "S%d" % (k + 1)
		if k < int(info["sec"]) or (_sec_life > 0.0 and k == _sec_k):
			var dd: float = float(info["sec_delta"][k])
			bcol = Color(0.25, 0.85, 0.45, 0.85) if dd <= 0.0 else Color(1.0, 0.72, 0.2, 0.85)
		elif k == int(info["sec"]):
			bcol = Color(1, 1, 1, 0.45)
		draw_rect(Rect2(bx, sy, 84 * s, 6 * s), bcol)
		_text(Vector2(bx, sy + 26 * s), lbl, 18, "bold", UI.DIM)
	if _sec_life > 0.0 and _sec_k >= 0:
		var sg := "-" if _sec_d < 0.0 else "+"
		var txt := "S%d  %s" % [_sec_k + 1, UI.fmt_time(_sec_t)]
		if absf(_sec_d) > 0.0005:
			txt += "   %s%.3f" % [sg, absf(_sec_d)]
		_text(Vector2(x, sy + 54 * s), txt, 22, "bold", Color(0.35, 0.95, 0.5) if _sec_d <= 0.0 else Color(1.0, 0.75, 0.25))
	if info.has("gap") and info["gap"] != "":
		_text(Vector2(x, sy + 82 * s), info["gap"], 22, "bold", UI.ACCENT)
	# ---- top right: weather + minimap
	_text(Vector2(W - 520 * s, 56 * s), info["weather"], 26, "bold", UI.TEXT, HORIZONTAL_ALIGNMENT_RIGHT, 470 * s)
	_text(Vector2(W - 520 * s, 84 * s), "GRIP %d%%   VIS %d%%" % [int(info["grip"] * 100.0), int(info["vis"] * 100.0)], 20, "bold", UI.DIM, HORIZONTAL_ALIGNMENT_RIGHT, 470 * s)
	_draw_map(Vector2(W - 290 * s, 110 * s), s, info)
	if info.get("section", "") != "":
		_text(Vector2(0, H - 70 * s), info["section"], 24, "bold", Color(1, 1, 1, 0.75), HORIZONTAL_ALIGNMENT_CENTER, W)
	if info.get("wrong_way", false):
		_text(Vector2(0, H * 0.3), "WRONG WAY", 54, "display", UI.ACCENT2, HORIZONTAL_ALIGNMENT_CENTER, W)
	_draw_center()

func _draw_map(o: Vector2, s: float, info: Dictionary) -> void:
	var pts := PackedVector2Array()
	for q in map_pts:
		pts.append(o + (q - _map_min) * _map_scale * s)
	draw_polyline(pts, Color(0, 0, 0, 0.45), 9 * s, true)
	draw_polyline(pts, Color(1, 1, 1, 0.75), 4 * s, true)
	var sp := Vector2(td.pts[td.start].x, td.pts[td.start].z)
	draw_circle(o + (sp - _map_min) * _map_scale * s, 5 * s, Color(1, 1, 1))
	for d in info.get("dots", []):
		var q := Vector2(d[0].x, d[0].z)
		draw_circle(o + (q - _map_min) * _map_scale * s, (8 if d[1] else 6) * s, UI.ACCENT if d[1] else Color(1, 0.35, 0.2))

func _draw_center() -> void:
	var s := _s()
	var W := size.x; var H := size.y
	if countdown > 0:
		_text(Vector2(0, H * 0.42), str(countdown), 150, "display", Color(1, 0.25, 0.15), HORIZONTAL_ALIGNMENT_CENTER, W)
	elif countdown == 0:
		_text(Vector2(0, H * 0.42), "GO", 150, "display", Color(0.3, 1, 0.45), HORIZONTAL_ALIGNMENT_CENTER, W)
	if msg_t > 0.0:
		var a := clampf(msg_t * 2.0, 0.0, 1.0)
		_text(Vector2(0, H * 0.24), msg, 58, "display", Color(1, 1, 1, a), HORIZONTAL_ALIGNMENT_CENTER, W)
		if sub_msg != "":
			_text(Vector2(0, H * 0.24 + 50 * s), sub_msg, 30, "bold", Color(UI.ACCENT, a), HORIZONTAL_ALIGNMENT_CENTER, W)
