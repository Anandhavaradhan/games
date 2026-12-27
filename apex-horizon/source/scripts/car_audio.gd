class_name CarAudio
extends Node3D
## Engine (on/off-load loops pitched by rpm), tyre squeal, surface noise, wind, blow-off and backfire for one car.

const ENGINE := {"c01": "hyper_hybrid", "c02": "electric", "c03": "v10", "c04": "v8_cross", "c05": "i6_turbo",
	"c06": "v10", "c07": "i4_turbo", "c08": "flat4_turbo", "c09": "v6_formula", "c10": "v6_formula"}
const BASE_RPM := {"v6_formula": 6200.0, "v10": 4200.0, "electric": 5200.0}

var car: Vehicle
var eng_on: AudioStreamPlayer3D
var eng_off: AudioStreamPlayer3D
var squeal: AudioStreamPlayer3D
var surf: AudioStreamPlayer3D
var wind: AudioStreamPlayer3D
var oneshot: AudioStreamPlayer3D
var etype := "v8_cross"
var base_rpm := 3500.0
var _prev_gear := 1
var _prev_throttle := 0.0
var _surf_name := ""
static var _streams := {}

static func stream(n: String, loop := true) -> AudioStreamWAV:
	if _streams.has(n):
		return _streams[n]
	var s: AudioStreamWAV = load("res://assets/audio/%s.wav" % n)
	if loop and s:
		s = s.duplicate()
		s.loop_mode = AudioStreamWAV.LOOP_FORWARD
		s.loop_begin = 0
		s.loop_end = int(s.get_length() * s.mix_rate)
	_streams[n] = s
	return s

func _player(n: String, db: float, bus := "SFX", loop := true) -> AudioStreamPlayer3D:
	var p := AudioStreamPlayer3D.new()
	p.stream = stream(n, loop) if n != "" else null
	p.volume_db = db
	p.bus = bus
	p.unit_size = 14.0
	p.max_distance = 400.0
	p.attenuation_filter_cutoff_hz = 9000.0
	p.doppler_tracking = AudioStreamPlayer3D.DOPPLER_TRACKING_PHYSICS_STEP
	add_child(p)
	return p

func setup(v: Vehicle, is_player: bool) -> void:
	car = v
	etype = ENGINE.get(v.car["id"], "v8_cross")
	base_rpm = BASE_RPM.get(etype, 3500.0)
	var b := "Engine"
	eng_on = _player("eng_%s_on" % etype, -2.0 if is_player else -6.0, b)
	eng_off = _player("eng_%s_off" % etype, -8.0, b)
	squeal = _player("tyre_squeal", -80.0)
	surf = _player("road_rumble", -14.0)
	wind = _player("wind", -80.0)
	oneshot = _player("", 0.0, "SFX", false)
	if not is_player:
		wind.queue_free(); wind = null
	for p in [eng_on, eng_off, squeal, surf]:
		p.play(randf() * 0.5)
	if wind:
		wind.play()

func play_once(n: String, db := 0.0) -> void:
	oneshot.stream = stream(n, false)
	oneshot.volume_db = db
	oneshot.play()

func _process(dt: float) -> void:
	if car == null:
		return
	var p := clampf(car.rpm / base_rpm, 0.25, 4.0)
	eng_on.pitch_scale = p
	eng_off.pitch_scale = p
	var th := car.throttle
	eng_on.volume_db = lerpf(-22.0, -1.0, th) + 2.0 * clampf((p - 1.0) * 0.3, 0.0, 1.0)
	eng_off.volume_db = lerpf(-6.0, -26.0, th)
	var spd := absf(car.speed)
	squeal.volume_db = linear_to_db(maxf(car.slip_amount, 0.0001)) - 2.0
	squeal.pitch_scale = 0.85 + clampf(spd / 60.0, 0.0, 0.4)
	var s := "road_rumble"
	if car.wheels.size() > 2:
		var su: String = car.wheels[2]["surface"]
		match su:
			"gravel", "sand", "dirt": s = "gravel"
			"snow": s = "snow_crunch"
	if s != _surf_name:
		_surf_name = s
		surf.stream = stream(s)
		surf.play()
	surf.volume_db = lerpf(-40.0, -10.0 if s == "road_rumble" else -4.0, clampf(spd / 40.0, 0.0, 1.0)) if car.on_ground else -60.0
	if wind:
		wind.volume_db = lerpf(-45.0, -8.0, clampf(spd / 80.0, 0.0, 1.0))
		wind.pitch_scale = 0.8 + clampf(spd / 120.0, 0.0, 0.6)
	# turbo blow-off on lift / shift, pops on overrun
	if etype in ["i4_turbo", "flat4_turbo", "i6_turbo"]:
		if _prev_throttle > 0.7 and th < 0.2 and car.rpm > base_rpm * 1.2:
			play_once("blowoff", -6.0)
	if etype in ["v8_cross", "v10", "flat4_turbo"] and car.gear != _prev_gear and car.gear > _prev_gear and randf() < 0.4:
		play_once("backfire", -4.0)
	_prev_gear = car.gear
	_prev_throttle = th
