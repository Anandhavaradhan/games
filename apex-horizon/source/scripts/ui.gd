class_name UI
extends RefCounted
## Shared look for menus and HUD: fonts, colours, theme and small widget helpers.

const ACCENT := Color(0.0, 0.86, 1.0)
const ACCENT2 := Color(1.0, 0.42, 0.08)
const BG := Color(0.03, 0.035, 0.05, 0.82)
const PANEL := Color(0.06, 0.07, 0.09, 0.78)
const TEXT := Color(0.94, 0.96, 0.98)
const DIM := Color(0.62, 0.68, 0.74)
static var _theme: Theme
static var _fonts := {}

static func font(kind := "ui") -> Font:
	if _fonts.has(kind):
		return _fonts[kind]
	var f: Font
	match kind:
		"ui": f = load("res://assets/fonts/Rajdhani-SemiBold.ttf")
		"bold": f = load("res://assets/fonts/Rajdhani-Bold.ttf")
		"display":
			var fv := FontVariation.new()
			fv.base_font = load("res://assets/fonts/Orbitron.ttf")
			fv.variation_opentype = {"wght": 800}
			f = fv
		"display_m":
			var fv2 := FontVariation.new()
			fv2.base_font = load("res://assets/fonts/Orbitron.ttf")
			fv2.variation_opentype = {"wght": 600}
			f = fv2
	if Game.web: # a browser lends the game no letters of its own: arrows come with it
		var b: Font = f.base_font if f is FontVariation else f
		if b.fallbacks.is_empty(): b.fallbacks = [WebHost.symbols()]
	_fonts[kind] = f
	return f

static func theme() -> Theme:
	if _theme:
		return _theme
	var t := Theme.new()
	t.default_font = font("ui")
	t.default_font_size = 26
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.08, 0.09, 0.11, 0.85)
	sb.border_color = Color(1, 1, 1, 0.08)
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(4)
	sb.content_margin_left = 18; sb.content_margin_right = 18
	sb.content_margin_top = 8; sb.content_margin_bottom = 8
	var hov := sb.duplicate()
	hov.bg_color = Color(0.0, 0.5, 0.62, 0.9)
	hov.border_color = ACCENT
	var prs := hov.duplicate()
	prs.bg_color = Color(0.0, 0.7, 0.85, 1.0)
	var dis := sb.duplicate(); dis.bg_color = Color(0.05, 0.05, 0.06, 0.6)
	for c in ["Button", "OptionButton"]:
		t.set_stylebox("normal", c, sb)
		t.set_stylebox("hover", c, hov)
		t.set_stylebox("pressed", c, prs)
		t.set_stylebox("focus", c, hov)
		t.set_stylebox("disabled", c, dis)
		t.set_color("font_color", c, TEXT)
		t.set_color("font_hover_color", c, Color.WHITE)
		t.set_color("font_focus_color", c, Color.WHITE)
		t.set_color("font_disabled_color", c, Color(1, 1, 1, 0.3))
	var pn := StyleBoxFlat.new()
	pn.bg_color = PANEL
	pn.set_corner_radius_all(6)
	pn.content_margin_left = 24; pn.content_margin_right = 24; pn.content_margin_top = 18; pn.content_margin_bottom = 18
	t.set_stylebox("panel", "PanelContainer", pn)
	t.set_color("font_color", "Label", TEXT)
	var grab := StyleBoxFlat.new(); grab.bg_color = ACCENT; grab.set_corner_radius_all(3)
	var track := StyleBoxFlat.new(); track.bg_color = Color(1, 1, 1, 0.12); track.content_margin_top = 4; track.content_margin_bottom = 4
	t.set_stylebox("slider", "HSlider", track)
	t.set_stylebox("grabber_area", "HSlider", grab)
	t.set_stylebox("grabber_area_highlight", "HSlider", grab)
	_theme = t
	return t

static func label(text: String, size := 26, kind := "ui", col := TEXT) -> Label:
	var l := Label.new()
	l.text = text
	l.add_theme_font_override("font", font(kind))
	l.add_theme_font_size_override("font_size", size)
	l.add_theme_color_override("font_color", col)
	return l

static func button(text: String, cb: Callable, size := 28) -> Button:
	var b := Button.new()
	b.text = text
	b.add_theme_font_size_override("font_size", size)
	b.custom_minimum_size = Vector2(0, size * 2.1)
	b.pressed.connect(cb)
	b.focus_mode = Control.FOCUS_ALL
	return b

static func fmt_time(t: float) -> String:
	if t <= 0.0:
		return "--:--.---"
	var m := int(t / 60.0)
	var s := t - m * 60.0
	return "%d:%06.3f" % [m, s]
