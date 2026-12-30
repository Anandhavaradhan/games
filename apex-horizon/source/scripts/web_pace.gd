extends Node
## Keeps a race smooth in a browser: when pictures take too long it draws fewer dots, and more again when there is time.
## If fewer dots bring nothing (the processor is what is slow, not the graphics card), it gives them back.

const LOW := 0.55
var _t := 0.0
var _n := 0
var _good := 0
var _wait := 4.0 # the first seconds are uneven while the browser still prepares
var _was := 0.0  # pictures a second before the last step down, 0 once that step is settled
var _from := 1.0
var _rest := 0.0

func _process(dt: float) -> void:
	_rest = maxf(0.0, _rest - dt)
	if _wait > 0.0:
		_wait -= minf(dt, 0.25); _t = 0.0; _n = 0
		return
	_t += dt; _n += 1
	if _t < 0.75:
		return
	var fps := _n / _t; _t = 0.0; _n = 0
	if _was > 0.0 and fps < _was * 1.04 and fps < 48.0:
		_was = 0.0; _rest = 45.0; _set(_from)
		return
	_was = 0.0
	if fps < 48.0:
		_good = 0
		if _rest <= 0.0 and WebHost.scale > LOW + 0.01:
			_was = fps; _from = WebHost.scale
			_set(maxf(LOW, WebHost.scale * clampf(sqrt(fps / 56.0), 0.75, 0.94)))
	elif fps > 57.0:
		_good += 1
		if _good >= 8:
			_good = 0
			_set(minf(1.0, WebHost.scale * 1.08))
	else:
		_good = 0

func _set(s: float) -> void:
	if absf(s - WebHost.scale) < 0.01:
		return
	WebHost.scale = s; WebHost.apply_video(get_viewport(), int(Game.settings["quality"])); _wait = 0.4
