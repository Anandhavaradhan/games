class_name Weather
extends Node3D
## Sky, sun, fog, post-processing and precipitation for the four weather states, with smooth blending.

# Sun position measured in each Poly Haven sky (azimuth = atan2(x, -z), elevation), from tools/hdr_sun.py
const HDRI := {
	"kloofendal_48d_partly_cloudy_puresky": [34.2, 47.9],
	"syferfontein_18d_clear_puresky": [35.9, 18.4],
	"qwantani_puresky": [35.9, 28.0],
	"evening_road_01_puresky": [36.8, 16.3],
	"qwantani_sunset_puresky": [36.0, 6.1],
	"citrus_orchard_puresky": [73.8, 7.5],
	"industrial_sunset_puresky": [36.5, 4.1],
	"kloppenheim_06_puresky": [38.6, 8.0],
	"belfast_sunset_puresky": [37.7, 2.4],
	"kloofendal_28d_misty_puresky": [-10.8, 28.6],
	"kloofendal_overcast_puresky": [29.6, 23.1],
	"overcast_soil_puresky": [-10.6, 34.5],
	"snow_field_puresky": [43.0, 17.0],
}

# Per track: the sky used for each weather. Night storms use the overcast sky, darkened.
const SKIES := {
	"t01": ["kloofendal_48d_partly_cloudy_puresky", "citrus_orchard_puresky", "kloofendal_28d_misty_puresky", "kloofendal_overcast_puresky"],
	"t02": ["syferfontein_18d_clear_puresky", "citrus_orchard_puresky", "kloofendal_overcast_puresky", "kloofendal_overcast_puresky"],
	"t03": ["qwantani_puresky", "citrus_orchard_puresky", "kloofendal_28d_misty_puresky", "snow_field_puresky"],
	"t04": ["kloofendal_48d_partly_cloudy_puresky", "kloppenheim_06_puresky", "overcast_soil_puresky", "kloofendal_overcast_puresky"],
	"t05": ["qwantani_puresky", "citrus_orchard_puresky", "kloofendal_overcast_puresky", "kloofendal_overcast_puresky"],
}

# mean sky light each photo casts on level ground (sun disc left out), so every sky can be set to a real sun-to-shade ratio
const SKY_AMB := {
	"kloofendal_48d_partly_cloudy_puresky": 0.43, "syferfontein_18d_clear_puresky": 0.17, "qwantani_puresky": 0.15,
	"evening_road_01_puresky": 1.03, "qwantani_sunset_puresky": 0.74, "industrial_sunset_puresky": 0.86, "kloppenheim_06_puresky": 0.8,
	"belfast_sunset_puresky": 1.08, "citrus_orchard_puresky": 1.2, "kloofendal_28d_misty_puresky": 1.08, "kloofendal_overcast_puresky": 1.27, "overcast_soil_puresky": 1.48,
	"snow_field_puresky": 0.81,
}
# average colour of the ground around the road: sunlight bounced off it is what fills the shadows on a real clear day
const GROUND := {"city": Color(0.2, 0.2, 0.2), "canyon": Color(0.36, 0.2, 0.13), "alpine": Color(0.72, 0.74, 0.8), "forest": Color(0.1, 0.1, 0.055), "coast": Color(0.26, 0.24, 0.18)}

var track: Track
var tid := ""
var biome := ""
var quality := 2
var env: Environment
var world_env: WorldEnvironment
var sun: DirectionalLight3D
var flash_light: DirectionalLight3D
var sky_mat: ShaderMaterial
var rain: GPUParticles3D
var snow: GPUParticles3D
var dust: GPUParticles3D
var cur := {}
var _flash := 0.0
var _flash_t := 6.0
var _rng := RandomNumberGenerator.new()
var lightning := 0.0
var night := false
var camera: Camera3D
var sky_cache := {}
var _cur_sky := ""

func setup(t: Track, track_id: String, q: int) -> void:
	track = t
	tid = track_id
	biome = t.biome
	quality = q
	_rng.seed = 1234
	env = Environment.new()
	env.background_mode = Environment.BG_SKY
	var sky := Sky.new()
	sky_mat = ShaderMaterial.new()
	sky_mat.shader = load("res://shaders/sky_hdri.gdshader")
	sky_mat.set_shader_parameter("noise_tex", Mats.noise_tex())
	sky.sky_material = sky_mat
	sky.radiance_size = Sky.RADIANCE_SIZE_256
	sky.process_mode = Sky.PROCESS_MODE_INCREMENTAL if q >= 2 else Sky.PROCESS_MODE_QUALITY
	env.sky = sky
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.reflected_light_source = Environment.REFLECTION_SOURCE_SKY
	# AgX, as in the reference game: bright colours roll off to white the way film does instead of clipping
	env.tonemap_mode = Environment.TONE_MAPPER_AGX
	env.glow_enabled = not Game.web # the browser's glow is another kind and washes the picture out
	env.glow_intensity = 1.0
	env.glow_mix = 0.035
	env.glow_bloom = 1.0
	env.glow_hdr_threshold = 0.0
	env.glow_blend_mode = Environment.GLOW_BLEND_MODE_MIX
	var mobile := RenderingServer.get_current_rendering_method() != "forward_plus"
	if not mobile:
		env.ssao_enabled = q >= 1
		env.ssao_radius = 1.4
		env.ssao_intensity = 1.6
		env.ssr_enabled = q >= 2
		env.ssr_max_steps = 56 if q >= 3 else 40
		env.ssr_fade_in = 0.1
		env.ssr_fade_out = 2.5
		env.ssil_enabled = q >= 3
		env.volumetric_fog_enabled = q >= 2
		env.volumetric_fog_length = 280.0
		env.volumetric_fog_detail_spread = 1.6
		env.volumetric_fog_temporal_reprojection_enabled = true
		# the sky (with the ground's bounce in it) lights the shade; traced probes added noise and near-black corners outdoors
		env.sdfgi_enabled = false
		env.sdfgi_use_occlusion = true
		env.sdfgi_cascades = 4
		env.sdfgi_min_cell_size = 0.4
		env.sdfgi_energy = 0.9
		var dbg := OS.get_environment("DBGFX")
		if dbg != "":
			env.ssr_enabled = env.ssr_enabled and not dbg.contains("ssr")
			env.ssil_enabled = env.ssil_enabled and not dbg.contains("ssil")
			env.sdfgi_enabled = env.sdfgi_enabled and not dbg.contains("sdfgi")
			env.ssao_enabled = env.ssao_enabled and not dbg.contains("ssao")
	env.fog_enabled = true
	env.fog_mode = Environment.FOG_MODE_EXPONENTIAL
	env.fog_sky_affect = 0.15
	env.adjustment_enabled = true
	world_env = WorldEnvironment.new()
	world_env.environment = env
	add_child(world_env)
	sun = DirectionalLight3D.new()
	sun.shadow_enabled = true
	sun.directional_shadow_mode = DirectionalLight3D.SHADOW_PARALLEL_4_SPLITS if q >= 2 else DirectionalLight3D.SHADOW_PARALLEL_2_SPLITS
	sun.directional_shadow_max_distance = (300.0 if Game.is_mobile else 450.0) if q >= 2 else 220.0
	sun.directional_shadow_split_1 = 0.05
	sun.directional_shadow_split_2 = 0.18
	sun.directional_shadow_split_3 = 0.45
	sun.shadow_blur = 1.2
	sun.directional_shadow_pancake_size = 900.0 # cliffs and towers outside the near splits still have to shade the road
	sun.light_angular_distance = 0.5
	sun.shadow_bias = 0.04
	sun.shadow_normal_bias = 1.2
	if Game.web: # the browser's renderer shows stripes on smooth paint with the full game's numbers
		sun.shadow_bias = 0.07; sun.shadow_normal_bias = 2.6
	if OS.get_environment("DBGSHD") != "":
		sun.directional_shadow_max_distance = float(OS.get_environment("DBGSHD"))
	add_child(sun)
	flash_light = DirectionalLight3D.new()
	flash_light.light_color = Color(0.75, 0.82, 1.0)
	flash_light.light_energy = 0.0
	flash_light.shadow_enabled = false; flash_light.light_specular = 0.3
	flash_light.rotation_degrees = Vector3(-62, 40, 0)
	add_child(flash_light)
	_make_particles()

## A still shot can set the sun's compass bearing outright, so a sunset sits in the frame as in the art.
var sun_az_override := NAN

func state(w: int) -> Dictionary:
	var skies: Array = SKIES.get(tid, SKIES["t01"])
	var sky_name: String = skies[w]
	var az_t := float(DB.track(tid).get("sun_az", 200.0))
	var P := {
		"sky": sky_name, "exposure": 1.0, "tint": Color(1, 1, 1), "desat": 0.0,
		"haze": 0.0, "haze_col": Color(0.75, 0.78, 0.82), "haze_h": 0.22, "stars": 0.0,
		"sun_energy": 2.6, "sun_col": Color(1.0, 0.96, 0.9), "sun_az": az_t, "sun_el": float(HDRI[sky_name][1]),
		"amb": 0.75, "fog": 0.00035, "fog_col": Color(0.7, 0.76, 0.84), "vfog": 0.0, "vfog_col": Color(0.85, 0.86, 0.88),
		"wet": 0.0, "rain": 0.0, "snow": 0.0, "snow_cover": 0.0, "dust": 0.0, "night": false, "lightning": 0.0, "sky_show": 1.0, "dusk": 0.0, "rose": 0.0, "mir_lo": Color(0.62, 0.80, 0.98), "mir_hi": Color(0.16, 0.34, 0.66), "mir_sun": Color(0.6, 0.56, 0.48), "mir_town": Color(0.24, 0.27, 0.31), "bounce": Color(0.16, 0.155, 0.145), "deep": 0.0, "sea_blue": 0.0,
		"cam_exposure": 1.0, "sat": 1.08, "contrast": 1.12, "sky_exposure": 1.0, "vfog_emit": 0.3, "cloud_con": 0.0,
	}
	match w:
		0:
			# a real clear day: the sun gives about five times the light of the open sky
			P["sun_energy"] = 3.0; P["sky_amb"] = 0.85; P["sky_show"] = 0.7; P["amb"] = 1.0; P["cam_exposure"] = 0.6; P["sat"] = 1.18; P["contrast"] = 1.17
			P["fog"] = 0.00012; P["fog_col"] = Color(0.62, 0.72, 0.86)
			match biome:
				"canyon":
					P["sun_col"] = Color(1.0, 0.93, 0.83); P["sat"] = 1.08; P["fog"] = 0.0001; P["fog_col"] = Color(0.74, 0.72, 0.74)
					P["deep"] = 1.0
					P["sun_az"] = az_t + 171.0 # the clear-day art is lit from high behind the camera, so the rock faces glow
					P["sun_el"] = 38.0
				"alpine":
					# bright snow under a deep blue sky: exposed for the snow, so it keeps its shading and the sky stays blue
					P["sun_energy"] = 3.2; P["sky_amb"] = 0.95; P["sky_show"] = 0.40; P["sat"] = 1.12; P["cam_exposure"] = 0.5; P["fog"] = 0.00007; P["fog_col"] = Color(0.6, 0.72, 0.92)
					P["snow_cover"] = 0.8; P["road_snow"] = 0.42; P["sun_el"] = 34.0
				"forest":
					P["sun_col"] = Color(1.0, 0.92, 0.80); P["fog"] = 0.00008; P["fog_col"] = Color(0.6, 0.7, 0.72); P["contrast"] = 1.26; P["sat"] = 1.22
					P["vfog"] = 0.0018; P["vfog_col"] = Color(0.86, 0.9, 0.86); P["vfog_emit"] = 0.04; P["sun_el"] = 36.0; P["sun_az"] = 165.0; # from the side on the long straight: shafts between the trunks, dark crowns
					P["cam_exposure"] = 0.94; P["sky_amb"] = 1.1
				"coast":
					P["fog"] = 0.00008; P["fog_col"] = Color(0.6, 0.72, 0.9); P["sun_el"] = 40.0; P["contrast"] = 1.25; P["sat"] = 1.22; P["sky_show"] = 0.6; P["deep"] = 0.85; P["sea_blue"] = 1.0
				"city":
					P["fog"] = 0.00020; P["fog_col"] = Color(0.68, 0.77, 0.88); P["sun_el"] = 44.0; P["contrast"] = 1.28; P["sat"] = 1.12; P["cam_exposure"] = 0.68; P["sky_show"] = 0.62; P["deep"] = 0.2; P["sea_blue"] = 0.7
					if not Game.is_mobile: P["contrast"] = 1.36; P["sat"] = 1.14; P["cam_exposure"] = 0.72
		1:
			P["sun_energy"] = 2.4; P["sun_col"] = Color(1.0, 0.60, 0.30); P["sky_amb"] = 0.70; P["sky_show"] = 0.44; P["vfog_emit"] = 0.10; P["cam_exposure"] = 1.12; P["contrast"] = 1.18; P["dusk"] = 0.55 if biome == "forest" else 0.95; P["sun_el"] = 8.5; P["fog"] = 0.0008; P["fog_col"] = Color(0.95, 0.66, 0.42)
			P["haze"] = 0.15; P["haze_col"] = Color(1.0, 0.7, 0.45); P["vfog"] = 0.004; P["vfog_col"] = Color(1.0, 0.82, 0.62); P["sat"] = 1.10
			P["shade"] = Color(0.80, 0.98, 1.36); P["sun_energy"] = 3.1; P["sun_col"] = Color(1.0, 0.76, 0.52); P["fog_col"] = Color(0.95, 0.74, 0.55)
			# each sunset sits where your art has it: behind the harbour skyline, at the canyon's end, over the peaks, between the trunks
			P["sun_az"] = float({"city": 297.0, "canyon": 54.0, "alpine": 118.0, "forest": 130.0}.get(biome, P["sun_az"]))
			if biome == "forest":
				P["dusk"] = 0.10; P["shade"] = Color(1.0, 1.0, 1.04); P["sky_amb"] = 0.80; P["cam_exposure"] = 1.08; P["contrast"] = 1.26; P["sat"] = 1.18; P["vfog"] = 0.0016; P["vfog_col"] = Color(1.0, 0.94, 0.80); P["haze"] = 0.0; P["fog"] = 0.0001; P["fog_col"] = Color(0.62, 0.66, 0.6); P["sun_el"] = 16.0; P["sun_col"] = Color(1.0, 0.80, 0.54)
			if biome == "canyon":
				P["dust"] = 1.0; P["haze"] = 0.3; P["haze_col"] = Color(0.92, 0.58, 0.32); P["fog"] = 0.0045; P["fog_col"] = Color(0.85, 0.52, 0.3)
				P["vfog"] = 0.0016; P["vfog_col"] = Color(1.0, 0.80, 0.52); P["fog"] = 0.0004; P["sun_el"] = 12.0; P["sun_col"] = Color(1.0, 0.76, 0.46)
			if biome == "coast":
				# the corniche sunset is clear: the sun sits on the sea under an orange sky, the bay and cliffs stay sharp
				P["fog"] = 0.0001; P["vfog"] = 0.0003; P["haze"] = 0.02; P["sat"] = 1.16; P["cam_exposure"] = 1.06; P["contrast"] = 1.26
			if biome == "city":
				# the harbour sunset is clear: crisp tower silhouettes against a warm sky, deep shadows on the road
				P["rose"] = 1.0; P["mir_lo"] = Color(0.48, 0.25, 0.30); P["mir_hi"] = Color(0.13, 0.13, 0.32); P["mir_sun"] = Color(1.7, 0.70, 0.20); P["mir_town"] = Color(0.13, 0.095, 0.115); P["bounce"] = Color(0.075, 0.055, 0.068); P["fog"] = 0.00016; P["fog_col"] = Color(0.60, 0.38, 0.44); P["vfog"] = 0.0003; P["haze"] = 0.02; P["cam_exposure"] = 1.04; P["sat"] = 1.14; P["contrast"] = 1.26
			if biome == "alpine":
				# thin mountain air: the peaks stay crisp against the sunset sky, as in the concept
				P["fog"] = 0.00005; P["vfog"] = 0.0004; P["haze"] = 0.03; P["road_snow"] = 0.42; P["contrast"] = 1.25
		2:
			# the art's rain is a light mist: the scenery stays clear, only the distance softens
			P["sun_energy"] = 0.8; P["sun_col"] = Color(0.9, 0.93, 0.97); P["sky_amb"] = 0.85; P["amb"] = 1.0
			P["fog"] = 0.0016; P["fog_col"] = Color(0.88, 0.91, 0.94); P["haze"] = 0.35; P["haze_col"] = Color(0.8, 0.82, 0.85); P["haze_h"] = 0.35
			P["vfog"] = 0.0012; P["vfog_col"] = Color(0.8, 0.83, 0.86); P["vfog_emit"] = 0.22
			P["wet"] = 0.75; P["desat"] = 0.25; P["sat"] = 1.12; P["contrast"] = 1.32; P["cam_exposure"] = 1.14; P["sky_show"] = 1.35
			match biome:
				"canyon":
					# overcast and damp, but the red rock stays vivid right into the distance
					P["fog"] = 0.0006; P["vfog"] = 0.0006; P["haze"] = 0.25; P["sat"] = 1.2; P["fog_col"] = Color(0.66, 0.67, 0.7)
				"forest":
					P["fog"] = 0.0022; P["fog_col"] = Color(0.74, 0.79, 0.79); P["vfog_col"] = Color(0.82, 0.87, 0.85); P["cam_exposure"] = 1.24
				"alpine":
					P["cam_exposure"] = 0.86; P["road_snow"] = 0.35; P["fog"] = 0.0013; P["fog_col"] = Color(0.8, 0.84, 0.9); P["haze_col"] = Color(0.8, 0.84, 0.9)
				"city":
					P["rain"] = 0.12; P["fog"] = 0.0011; P["mir_lo"] = Color(0.42, 0.45, 0.48); P["mir_hi"] = Color(0.34, 0.37, 0.41); P["mir_sun"] = Color(0, 0, 0); P["mir_town"] = Color(0.21, 0.22, 0.235); P["bounce"] = Color(0.05, 0.052, 0.055)
				"coast":
					P["fog"] = 0.0009
		3:
			# the art's storm is a dark dusk under heavy cloud: the scenery stays readable in grey-blue light,
			# lightning in the sky, headlights and lamps on, a soaked road
			P["night"] = true; P["sun_energy"] = 0.6; P["sun_col"] = Color(0.78, 0.84, 0.95); P["sun_el"] = 48.0
			P["sky_exposure"] = 0.085; P["cloud_con"] = 1.15; P["tint"] = Color(0.74, 0.84, 1.08); P["desat"] = 0.35; P["amb"] = 0.34
			P["fog"] = 0.0007; P["fog_col"] = Color(0.045, 0.055, 0.075); P["vfog"] = 0.001; P["vfog_col"] = Color(0.2, 0.23, 0.3)
			P["wet"] = 1.0; P["rain"] = 1.0; P["lightning"] = 1.0; P["cam_exposure"] = 1.15; P["sat"] = 1.05; P["contrast"] = 1.2
			P["rift"] = 0.62; P["rift_az"] = float({"city": 297.0, "canyon": 54.0, "alpine": 118.0, "forest": 152.0, "coast": 312.0}.get(biome, 300.0)) # the clouds break where your art's lightning strikes, and the wet road shines under it
			match biome:
				"canyon":
					# lightning-lit storm: the rock stays readable, deep red against a slate sky
					P["amb"] = 0.62; P["sun_energy"] = 0.95; P["fog"] = 0.0003; P["cam_exposure"] = 1.42
				"coast":
					P["amb"] = 0.5; P["sun_energy"] = 0.75; P["fog"] = 0.0003
				"city":
					# lit towers across the water, thin fog so the skyline reads through the rain
					P["amb"] = 0.5; P["fog"] = 0.0004; P["sky_exposure"] = 0.13; P["cam_exposure"] = 1.25
				"forest":
					P["amb"] = 0.95; P["cam_exposure"] = 1.45; P["sun_energy"] = 1.0
				"alpine":
					# moonlit glacier: peaks lit blue-white against a black sky, snowfall, a road with packed snow
					P["rain"] = 0.0; P["snow"] = 1.0; P["snow_cover"] = 0.4; P["road_snow"] = 0.95; P["wet"] = 0.45; P["lightning"] = 0.15; P["rift"] = 0.0
					P["sun_energy"] = 0.8; P["sun_col"] = Color(0.78, 0.85, 1.0); P["sun_el"] = 34.0; P["amb"] = 0.85
					P["fog"] = 0.0002; P["fog_col"] = Color(0.05, 0.06, 0.085); P["vfog"] = 0.0008; P["sky_exposure"] = 0.035; P["cloud_con"] = 0.8; P["cam_exposure"] = 1.12
	if not is_nan(sun_az_override):
		P["sun_az"] = sun_az_override
	if biome == "alpine":
		# every Stelvio picture has packed snow on the road with wheel ruts, whatever the weather
		P["snow_cover"] = maxf(float(P["snow_cover"]), 0.8)
	return P

func _lerp_state(a: Dictionary, b: Dictionary, t: float) -> Dictionary:
	var o := {}
	for k in a.keys():
		var va = a[k]; var vb = b[k]
		if va is float:
			o[k] = lerpf(va, vb, t)
		elif va is Color:
			o[k] = (va as Color).lerp(vb, t)
		else:
			o[k] = vb if t > 0.5 else va
	o["sky_b"] = b["sky"]
	o["blend"] = t if a["sky"] != b["sky"] else 0.0
	return o

## Show weather w (0..3), or blend from w to w2 by t.
func apply(w: int, w2 := -1, t := 0.0) -> void:
	var P := state(w)
	if w2 >= 0 and t > 0.0:
		P = _lerp_state(P, state(w2), t)
	if P.has("sky_amb"):
		# physically placed light: the sky's brightness follows from how much shade light the scene should have
		P["sky_exposure"] = float(P["sky_amb"]) / float(SKY_AMB[P["sky"]])
	cur = P
	_set_sky(P)
	var az := deg_to_rad(float(P["sun_az"]))
	var el := deg_to_rad(float(P["sun_el"]))
	var d := Vector3(cos(el) * sin(az), sin(el), -cos(el) * cos(az))
	sun.basis = Basis.looking_at(-d, Vector3.UP if absf(d.y) < 0.99 else Vector3.FORWARD)
	sun.light_energy = float(P["sun_energy"])
	sun.light_color = P["sun_col"]
	sun.shadow_enabled = float(P["sun_energy"]) > 0.2
	var low := float(P["sun_el"]) < 16.0 # a low sun is cut off by peaks a kilometre away: a wide soft edge from that far breaks up into sparkling dots
	sun.light_angular_distance = 0.0 if low else 0.5; sun.shadow_blur = 2.2 if low else 1.2
	sun.light_specular = 0.3 if P["night"] else 1.0 # storm light comes from the whole cloud, it leaves no glare on the wet road
	if P["night"]:
		# the night sky holds almost no light, so a flat moonlit blue fill keeps cars and rock readable
		env.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
		env.ambient_light_color = Color(0.36, 0.4, 0.5) if biome == "alpine" else (Color(0.40, 0.44, 0.54) if biome == "city" else Color(0.43, 0.46, 0.53))
		env.ambient_light_energy = float(P["amb"]) * (2.4 if not P.has("cloud_con") else 2.0)
	else:
		env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
		env.ambient_light_energy = float(P["amb"])
	env.fog_density = float(P["fog"])
	env.fog_light_color = P["fog_col"]
	if RenderingServer.get_current_rendering_method() != "forward_plus" and float(P["vfog"]) > 0.0:
		# Android has no volumetric fog, so fold it into the distance fog
		# (the forest's sun-shaft fog is light-shaft density, not haze: cap it so the Android forest stays clear)
		var vf := minf(float(P["vfog"]), 0.0012) if biome == "forest" else float(P["vfog"])
		env.fog_density = float(P["fog"]) + vf * 0.3
		env.fog_light_color = (P["fog_col"] as Color).lerp(P["vfog_col"], 0.5)
	env.fog_aerial_perspective = 0.0 if P["night"] else 0.35
	# the forest's sun shafts live under the canopy: keep its light-shaft fog short so the distance stays clear
	env.volumetric_fog_length = 100.0 if biome == "forest" else 280.0
	env.volumetric_fog_density = float(P["vfog"])
	env.volumetric_fog_albedo = P["vfog_col"]
	# daytime mist glows with skylight so distance fades to light, not to grey-black
	env.volumetric_fog_emission = (P["vfog_col"] as Color) * (float(P.get("vfog_emit", 0.3)) if not P["night"] else 0.004)
	env.volumetric_fog_emission_energy = 1.0
	env.volumetric_fog_anisotropy = 0.6
	env.tonemap_exposure = float(P["cam_exposure"])
	env.adjustment_saturation = float(P["sat"])
	env.adjustment_contrast = float(P["contrast"])
	night = P["night"]
	lightning = float(P["lightning"])
	# the clear-day Stelvio art has dry black tarmac between the snow banks; snowfall covers it
	track.set_wetness(float(P["wet"]), float(P["rain"]), float(P["snow_cover"]), float(P.get("road_snow", P["snow_cover"])))
	track.set_night(night)
	for m in track.front_mats:
		m.set_shader_parameter("dusk", float(P["dusk"])); m.set_shader_parameter("sun_dir", d)
		if P["night"]: m.set_shader_parameter("sky_lo", Vector3(0.05, 0.06, 0.08)); m.set_shader_parameter("sky_hi", Vector3(0.022, 0.028, 0.042)); m.set_shader_parameter("sky_sun", Vector3.ZERO); m.set_shader_parameter("town", Vector3(0.022, 0.022, 0.026)); m.set_shader_parameter("bounce", Vector3.ZERO)
		else:
			for q: Array in [["sky_lo", "mir_lo"], ["sky_hi", "mir_hi"], ["sky_sun", "mir_sun"], ["town", "mir_town"], ["bounce", "bounce"]]: var c: Color = P[q[1]]; m.set_shader_parameter(q[0], Vector3(c.r, c.g, c.b))
		_town_shadow(m, w if t <= 0.0 else -1)
	for m in track.water_mats:
		m.set_shader_parameter("storm", float(P["rain"]) + float(P["snow"]) * 0.5); m.set_shader_parameter("blue", float(P["sea_blue"]))
		var sa := deg_to_rad(float(P["sun_az"])); m.set_shader_parameter("sunset", float(P["dusk"])); m.set_shader_parameter("rose", float(P["rose"])); m.set_shader_parameter("sun_dir", Vector3(sin(sa), 0.15, -cos(sa)))
	rain.emitting = float(P["rain"]) > 0.05
	rain.amount_ratio = clampf(float(P["rain"]), 0.0, 1.0)
	snow.emitting = float(P["snow"]) > 0.05
	snow.amount_ratio = clampf(float(P["snow"]), 0.0, 1.0)
	dust.emitting = float(P["dust"]) > 0.05

## the shadows the city throws on itself, worked out beforehand for the sun of this weather (tools/world2/sunbake.py)
func _town_shadow(m: ShaderMaterial, w: int) -> void:
	var f := "res://data/world/%s_sun%d.res" % [tid, w]
	if w < 0 or not ResourceLoader.exists(f): m.set_shader_parameter("sun_on", 0.0); return
	var j: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://data/world/%s_sun.json" % tid))[str(w)]; var r: Array = j["rect"]; var a: Array = j["axis"]
	m.set_shader_parameter("sunmap", load(f)); m.set_shader_parameter("sunrect", Vector4(r[0], r[1], r[2], r[3])); m.set_shader_parameter("sunax", Vector3(a[0], a[1], a[2])); m.set_shader_parameter("sun_on", 1.0)

func _sky_tex(n: String) -> Texture2D:
	if sky_cache.has(n):
		return sky_cache[n]
	var hi := "res://assets/sky4k/%s_4k.hdr" % n
	var lo := "res://assets/sky/%s_2k.hdr" % n
	var path := hi if (quality >= 2 and ResourceLoader.exists(hi) and not Game.is_mobile) else lo
	var t: Texture2D = load(path)
	sky_cache[n] = t
	return t

func _set_sky(P: Dictionary) -> void:
	var n: String = P["sky"]
	var az_t := float(P["sun_az"])
	sky_mat.set_shader_parameter("pano", _sky_tex(n))
	sky_mat.set_shader_parameter("rot", (float(HDRI[n][0]) - az_t) / 360.0)
	var nb: String = P.get("sky_b", n)
	sky_mat.set_shader_parameter("pano_b", _sky_tex(nb))
	sky_mat.set_shader_parameter("rot_b", (float(HDRI[nb][0]) - az_t) / 360.0)
	sky_mat.set_shader_parameter("blend_b", float(P.get("blend", 0.0)))
	sky_mat.set_shader_parameter("exposure", float(P["sky_exposure"]))
	# at night the sky is dimmed for the eye, but reflections and the sky light need it at a usable level
	sky_mat.set_shader_parameter("radiance_boost", clampf(0.8 / maxf(float(P["sky_exposure"]), 0.01), 1.0, 5.0 if biome == "city" else 28.0) if P["night"] else 1.0)
	sky_mat.set_shader_parameter("deep", float(P["deep"])); sky_mat.set_shader_parameter("show", float(P["sky_show"])); sky_mat.set_shader_parameter("dusk", float(P["dusk"])); sky_mat.set_shader_parameter("rose", float(P["rose"]))
	var sa_ := deg_to_rad(float(P["sun_az"])); var se_ := deg_to_rad(float(P["sun_el"])); sky_mat.set_shader_parameter("sun_dir", Vector3(cos(se_) * sin(sa_), sin(se_), -cos(se_) * cos(sa_)))
	var sh: Color = P.get("shade", Color.WHITE); sky_mat.set_shader_parameter("shade", Vector3(sh.r, sh.g, sh.b))
	sky_mat.set_shader_parameter("rift", Vector4(deg_to_rad(float(P.get("rift_az", 0.0))), 0.13, float(P.get("rift", 0.0)), 0.17))
	var tc: Color = P["tint"]
	sky_mat.set_shader_parameter("tint", Vector3(tc.r, tc.g, tc.b))
	sky_mat.set_shader_parameter("desat", float(P["desat"]))
	sky_mat.set_shader_parameter("cloud_con", float(P.get("cloud_con", 0.0)))
	sky_mat.set_shader_parameter("haze", float(P["haze"]))
	var hc: Color = P["haze_col"]
	if P["night"]:
		hc = (P["fog_col"] as Color) * 1.3
	sky_mat.set_shader_parameter("haze_col", Vector3(hc.r, hc.g, hc.b))
	sky_mat.set_shader_parameter("haze_height", float(P["haze_h"]))
	var g: Color = GROUND.get(biome, Color(0.2, 0.2, 0.2))
	if float(P["snow_cover"]) > 0.5:
		g = GROUND["alpine"]
	var sc: Color = P["sun_col"]
	var se := float(P["sun_energy"]) * sin(deg_to_rad(float(P["sun_el"]))) * 0.75 # a quarter of the ground lies in shade
	var sa := float(P.get("sky_amb", 0.4))
	sky_mat.set_shader_parameter("bounce", Vector3(g.r * (sc.r * se + sa), g.g * (sc.g * se + sa), g.b * (sc.b * se + sa * 1.2)))
	sky_mat.set_shader_parameter("bounce_on", 0.0 if P["night"] else 1.0)
	sky_mat.set_shader_parameter("cube_cap", maxf(float(P.get("sky_amb", 0.6)) * 7.0, 1.0))

# ---------------------------------------------------------------- particles
func _make_particles() -> void:
	# rain: stretched streaks around the camera
	rain = GPUParticles3D.new()
	rain.amount = 16000 if quality >= 2 else 6000
	rain.lifetime = 0.9
	rain.preprocess = 1.5
	rain.visibility_aabb = AABB(Vector3(-40, -30, -40), Vector3(80, 60, 80))
	rain.local_coords = false
	var pm := ParticleProcessMaterial.new()
	pm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pm.emission_box_extents = Vector3(30, 2, 30)
	pm.direction = Vector3(0.2, -1, 0.08)
	pm.spread = 3.0
	pm.initial_velocity_min = 26.0
	pm.initial_velocity_max = 32.0
	pm.gravity = Vector3(0, -9.8, 0)
	pm.particle_flag_align_y = true
	pm.collision_mode = ParticleProcessMaterial.COLLISION_DISABLED
	rain.process_material = pm
	var q := QuadMesh.new(); q.size = Vector2(0.009, 0.55)
	var rm := StandardMaterial3D.new()
	rm.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	rm.render_priority = 110  # after motion blur, which would erase it
	rm.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	rm.albedo_color = Color(0.7, 0.76, 0.9, 0.13)
	# streaks right in front of the lens would cover the screen, so they fade in from 2 to 7 m
	rm.distance_fade_mode = BaseMaterial3D.DISTANCE_FADE_PIXEL_ALPHA
	rm.distance_fade_min_distance = 2.0
	rm.distance_fade_max_distance = 7.0
	rm.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	rm.billboard_keep_scale = true
	rm.cull_mode = BaseMaterial3D.CULL_DISABLED
	q.material = rm
	rain.draw_pass_1 = q
	rain.emitting = false
	add_child(rain)
	# snow: soft flakes drifting with wind
	snow = GPUParticles3D.new()
	snow.amount = 9000 if quality >= 2 else 3000
	snow.lifetime = 4.0
	snow.preprocess = 4.0
	snow.visibility_aabb = AABB(Vector3(-40, -30, -40), Vector3(80, 60, 80))
	var sm := ParticleProcessMaterial.new()
	sm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	sm.emission_box_extents = Vector3(18, 6, 18)
	sm.direction = Vector3(0.6, -1, 0.2)
	sm.spread = 25.0
	sm.initial_velocity_min = 4.0
	sm.initial_velocity_max = 8.0
	sm.gravity = Vector3(2.0, -2.0, 0.6)
	sm.turbulence_enabled = true
	sm.turbulence_noise_strength = 2.0
	sm.turbulence_noise_scale = 4.0
	sm.scale_min = 0.6
	sm.scale_max = 1.4
	snow.process_material = sm
	var sq := QuadMesh.new(); sq.size = Vector2(0.045, 0.045)
	var smat := StandardMaterial3D.new()
	smat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	smat.render_priority = 110  # after motion blur, which would erase it
	smat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	smat.albedo_color = Color(0.92, 0.94, 1.0, 0.85)
	smat.albedo_texture = _soft_dot()
	smat.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	sq.material = smat
	snow.draw_pass_1 = sq
	snow.emitting = false
	add_child(snow)
	# dust: big soft sand sprites for the canyon sandstorm
	dust = GPUParticles3D.new()
	dust.amount = 400 if quality >= 2 else 150
	dust.lifetime = 6.0
	dust.visibility_aabb = AABB(Vector3(-80, -30, -80), Vector3(160, 60, 160))
	var dm := ParticleProcessMaterial.new()
	dm.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	dm.emission_box_extents = Vector3(60, 6, 60)
	dm.direction = Vector3(1, 0.05, 0.3)
	dm.spread = 10.0
	dm.initial_velocity_min = 8.0
	dm.initial_velocity_max = 14.0
	dm.gravity = Vector3.ZERO
	dm.scale_min = 0.7
	dm.scale_max = 1.6
	dm.color = Color(0.85, 0.55, 0.32, 0.18)
	dust.process_material = dm
	var dq := QuadMesh.new(); dq.size = Vector2(9, 5)
	var dmat := StandardMaterial3D.new()
	dmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	dmat.render_priority = 110  # after motion blur, which would erase it
	dmat.albedo_texture = _soft_dot()
	dmat.vertex_color_use_as_albedo = true
	dmat.billboard_mode = BaseMaterial3D.BILLBOARD_PARTICLES
	dmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	# no hard edge where a puff meets the road or a car, and none right in front of the lens
	dmat.proximity_fade_enabled = true; dmat.proximity_fade_distance = 3.5
	dmat.distance_fade_mode = BaseMaterial3D.DISTANCE_FADE_PIXEL_ALPHA; dmat.distance_fade_min_distance = 5.0; dmat.distance_fade_max_distance = 22.0
	dq.material = dmat
	dust.draw_pass_1 = dq
	dust.emitting = false
	add_child(dust)

func _soft_dot() -> Texture2D:
	var g := Gradient.new()
	g.set_color(0, Color(1, 1, 1, 1))
	g.set_color(1, Color(1, 1, 1, 0))
	var gt := GradientTexture2D.new()
	gt.gradient = g
	gt.fill = GradientTexture2D.FILL_RADIAL
	gt.fill_from = Vector2(0.5, 0.5)
	gt.fill_to = Vector2(1.0, 0.5)
	gt.width = 64; gt.height = 64
	return gt

func _process(delta: float) -> void:
	if camera:
		var cp := camera.global_position
		var fw := -camera.global_basis.z
		rain.global_position = cp + fw * 12.0 + Vector3.UP * 14.0
		snow.global_position = cp + fw * 14.0 + Vector3.UP * 7.0
		dust.global_position = cp + fw * 30.0
	# lightning
	if lightning > 0.0:
		# screenshots only flash when asked (--flash), so a still never catches a random strike
		if not Game.shot_args.has("shot"):
			_flash_t -= delta
		if _flash_t <= 0.0:
			_flash = 1.0
			_flash_t = _rng.randf_range(4.0, 11.0) / lightning
			_strike(rad_to_deg(atan2(-camera.global_basis.z.x, camera.global_basis.z.z)) + _rng.randf_range(-70, 70) if camera else _rng.randf_range(0, 360))
		if not Game.shot_args.has("shot"):
			_flash = maxf(_flash - delta * 3.2, 0.0)
		var f := _flash * (0.6 + 0.4 * sin(_flash * 40.0))
		sky_mat.set_shader_parameter("flash", f * 0.05)
		_bolt.z = f; sky_mat.set_shader_parameter("bolt", _bolt)
		flash_light.light_energy = f * 0.45
	elif _flash > 0.0:
		_flash = 0.0
		sky_mat.set_shader_parameter("flash", 0.0); sky_mat.set_shader_parameter("bolt", Vector4())
		flash_light.light_energy = 0.0

var _bolt := Vector4()
## a new fork on this compass bearing (degrees), its light falling from the same side
func _strike(bearing: float) -> void:
	_bolt = Vector4(deg_to_rad(bearing), _rng.randf() * 9.0, 1.0, _rng.randf_range(0.26, 0.4))
	flash_light.rotation_degrees = Vector3(_rng.randf_range(-55, -30), -bearing + 180.0, 0)

## Moves the rain and snow emitters to the camera and refills them, so a storm is already falling around it.
func snap_particles() -> void:
	_process(0.0)
	if OS.is_debug_build() and Game.shot_args.has("dbg"):
		print("SNOWDBG snow=", snow.emitting, " rain=", rain.emitting, " pos=", snow.global_position, " cam=", camera)
	for p: GPUParticles3D in [rain, snow]:
		if p.emitting:
			p.restart()

## For screenshots: fire a lightning flash now.
func force_flash(level := 0.8) -> void:
	_flash = level
	if camera:
		_rng.seed = 5
		var off := float(str(Game.shot_args["flash"])) if str(Game.shot_args.get("flash", "")).is_valid_float() else 14.0
		_strike(rad_to_deg(atan2(-camera.global_basis.z.x, camera.global_basis.z.z)) + off)
	_bolt.z = level; sky_mat.set_shader_parameter("bolt", _bolt)
	sky_mat.set_shader_parameter("flash", level * 0.03)
	flash_light.light_energy = level * 0.28
