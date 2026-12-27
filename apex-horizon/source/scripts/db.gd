class_name DB
extends RefCounted
## Static game data: the 10-car roster, 5 circuits and 4 weather states from the design document.

const CLASS_NAMES := {"hyper": "Hypercar", "gt3": "GT3", "rally": "AWD Rally", "formula": "Open-Wheel Formula"}

# stats = [speed, acceleration, handling, wet/loose grip]
const CARS := [
	{"id": "c01", "name": "Valkyrie-X9", "cls": "hyper", "stats": [9.8, 9.6, 8.8, 7.8], "num": "09",
	 "paint": Color(0.055, 0.058, 0.064), "metal": 0.5, "rough": 0.36, "coat": 0.6, "carbon_body": true,
	 "second": Color(0.02, 0.02, 0.022), "accent": Color(0.0, 0.40, 0.72), "skin": {"carbon": 1.0}, "accent_glow": 4.0,
	 "wheel": Color(0.05, 0.05, 0.055), "head": Color(0.5, 0.95, 1.0), "tail": Color(0.0, 0.8, 1.0),
	 "drive": "awd", "power": 820.0, "mass": 1240.0, "cda": 0.70, "cla": 2.4, "len": 4.75, "wid": 2.06, "hgt": 1.08},
	{"id": "c02", "name": "Solstice GT-E", "cls": "hyper", "stats": [9.4, 9.9, 9.1, 8.2], "num": "02",
	 "paint": Color(0.86, 0.87, 0.88), "metal": 0.35, "rough": 0.16, "coat": 1.0, "pearl": true,
	 "second": Color(0.03, 0.03, 0.035), "accent": Color(0.78, 0.02, 0.05), "skin": {"acc_carbon": 0.6, "flake": 0.25}, "accent_glow": 0.0,
	 "wheel": Color(0.04, 0.04, 0.045), "head": Color(1.0, 0.97, 0.92), "tail": Color(1.0, 0.05, 0.05),
	 "drive": "awd", "power": 780.0, "mass": 1320.0, "cda": 0.66, "cla": 2.2, "len": 4.7, "wid": 2.04, "hgt": 1.1, "canopy": true},
	{"id": "c03", "name": "Aurelia Apex", "cls": "hyper", "stats": [9.5, 9.3, 9.0, 8.0], "num": "17",
	 "paint": Color(0.60, 0.50, 0.34), "metal": 0.85, "rough": 0.34, "coat": 0.4,
	 "second": Color(0.03, 0.03, 0.03), "accent": Color(1.0, 0.55, 0.1), "accent_glow": 3.0, "carbon_hood": true, "carbon_roof": true, "skin": {"acc_carbon": 1.0, "flake": 0.5},
	 "wheel": Color(0.28, 0.19, 0.11), "wheel_metal": 0.8, "head": Color(1.0, 0.62, 0.2), "tail": Color(1.0, 0.25, 0.02),
	 "drive": "rwd", "power": 760.0, "mass": 1300.0, "cda": 0.72, "cla": 2.1, "len": 4.8, "wid": 2.05, "hgt": 1.12},
	{"id": "c04", "name": "Corsa V8 GT3", "cls": "gt3", "stats": [8.6, 8.7, 9.3, 8.5], "num": "07",
	 "paint": Color(0.42, 0.015, 0.03), "metal": 0.65, "rough": 0.24, "coat": 1.0,
	 "second": Color(0.03, 0.03, 0.03), "accent": Color(0.82, 0.82, 0.85), "stripes": "twin_center", "skin": {"c_acc": Color(0.88, 0.88, 0.9), "flake": 0.6, "rough": 0.22}, "livery": [1, Color(0.42, 0.02, 0.04), Color(0.88, 0.88, 0.9), Color(0.03, 0.03, 0.03), 0.7, -1.0],
	 "wheel": Color(0.06, 0.06, 0.065), "head": Color(1.0, 0.97, 0.9), "tail": Color(1.0, 0.04, 0.03), "wing": "swan",
	 "drive": "rwd", "power": 420.0, "mass": 1300.0, "cda": 0.86, "cla": 1.75, "len": 4.6, "wid": 2.05, "hgt": 1.2},
	{"id": "c05", "name": "Bavaria M-Spec GT3", "cls": "gt3", "stats": [8.5, 8.5, 9.0, 8.9], "num": "98",
	 "paint": Color(0.02, 0.05, 0.26), "metal": 0.7, "rough": 0.22, "coat": 1.0,
	 "second": Color(0.03, 0.03, 0.035), "accent": Color(0.95, 0.95, 0.97), "stripes": "side_diagonal", "skin": {"c_acc": Color(0.93, 0.93, 0.95), "flake": 0.6}, "livery": [2, Color(0.03, 0.08, 0.36), Color(0.92, 0.92, 0.95), Color(0.03, 0.03, 0.035), 0.7, -1.0],
	 "wheel": Color(0.05, 0.05, 0.055), "head": Color(1.0, 0.85, 0.1), "tail": Color(1.0, 0.05, 0.05), "wing": "gt",
	 "drive": "rwd", "power": 415.0, "mass": 1330.0, "cda": 0.88, "cla": 1.7, "len": 4.85, "wid": 2.04, "hgt": 1.22},
	{"id": "c06", "name": "Vipera R-GT3", "cls": "gt3", "stats": [8.8, 8.9, 8.7, 8.1], "num": "63",
	 "paint": Color(0.56, 0.80, 0.02), "metal": 0.05, "rough": 0.28, "coat": 0.9,
	 "second": Color(0.11, 0.11, 0.12), "second_rough": 0.75, "accent": Color(0.05, 0.05, 0.05), "carbon_hood": true, "two_tone": true, "skin": {"c_acc": Color(0.05, 0.05, 0.052), "acc_carbon": 1.0}, "livery": [3, Color(0.52, 0.82, 0.04), Color(0.9, 0.9, 0.9), Color(0.03, 0.03, 0.03)],
	 "wheel": Color(0.04, 0.04, 0.045), "head": Color(1.0, 0.95, 0.85), "tail": Color(1.0, 0.04, 0.03), "wing": "gt",
	 "drive": "rwd", "power": 430.0, "mass": 1285.0, "cda": 0.87, "cla": 1.7, "len": 4.55, "wid": 2.05, "hgt": 1.18},
	{"id": "c07", "name": "Nordic RS-4", "cls": "rally", "stats": [7.9, 9.1, 9.2, 9.8], "num": "04",
	 "paint": Color(0.70, 0.03, 0.035), "metal": 0.1, "rough": 0.3, "coat": 0.8,
	 "second": Color(0.92, 0.92, 0.93), "accent": Color(0.95, 0.95, 0.95), "geo_livery": true, "skin": {"c_base": Color(0.9, 0.9, 0.91), "c_acc": Color(0.62, 0.015, 0.02), "dirt": 0.35}, "livery": [4, Color(0.9, 0.9, 0.91), Color(0.72, 0.03, 0.035), Color(0.05, 0.05, 0.05), 0.6, -1.0], "roof_scoop": true, "light_pod": 4,
	 "wheel": Color(0.9, 0.9, 0.9), "head": Color(1.0, 0.97, 0.9), "tail": Color(1.0, 0.05, 0.03), "wing": "rally_small", "mud_flaps": true,
	 "drive": "awd", "power": 280.0, "mass": 1230.0, "cda": 0.82, "cla": 0.9, "len": 4.15, "wid": 1.9, "hgt": 1.45},
	{"id": "c08", "name": "Terra-X Gr.B", "cls": "rally", "stats": [8.2, 9.3, 8.8, 9.7], "num": "55",
	 "paint": Color(0.72, 0.48, 0.07), "metal": 0.05, "rough": 0.55, "coat": 0.2,
	 "second": Color(0.18, 0.18, 0.19), "accent": Color(0.15, 0.15, 0.16), "two_tone": true, "led_bar": true, "skin": {"c_acc": Color(0.2, 0.2, 0.215), "dirt": 0.6}, "livery": [5, Color(0.78, 0.56, 0.1), Color(0.9, 0.9, 0.9), Color(0.04, 0.04, 0.045), 0.6, -1.0],
	 "wheel": Color(0.30, 0.20, 0.10), "wheel_metal": 0.7, "head": Color(1.0, 0.98, 0.95), "tail": Color(1.0, 0.05, 0.03), "wing": "rally_big", "mud_flaps": true,
	 "drive": "awd", "power": 310.0, "mass": 1260.0, "cda": 0.86, "cla": 1.0, "len": 4.5, "wid": 1.92, "hgt": 1.42},
	{"id": "c09", "name": "Monza F-Zero", "cls": "formula", "stats": [9.6, 9.7, 9.9, 7.0], "num": "16",
	 "skin": {"c_base": Color(0.004, 0.19, 0.095), "c_acc": Color(0.72, 0.48, 0.16), "acc_metal": 0.9, "metal": 0.35, "flake": 0.5}, "paint": Color(0.004, 0.19, 0.095), "metal": 0.55, "rough": 0.22, "coat": 1.0,
	 "second": Color(0.03, 0.03, 0.03), "accent": Color(0.72, 0.48, 0.16), "accent_metal": 0.9,
	 "wheel": Color(0.06, 0.06, 0.06), "head": Color(1, 1, 1), "tail": Color(1.0, 0.05, 0.05),
	 "drive": "rwd", "power": 740.0, "mass": 800.0, "cda": 1.05, "cla": 3.6, "len": 5.4, "wid": 2.0, "hgt": 0.95},
	{"id": "c10", "name": "Apexia F-10", "cls": "formula", "stats": [9.9, 9.6, 9.6, 7.1], "num": "10",
	 "skin": {"c_acc": Color(0.86, 0.3, 0.01), "acc_metal": 0.0, "metal": 0.0}, "paint": Color(0.86, 0.87, 0.88), "metal": 0.0, "rough": 0.2, "coat": 1.0,
	 "second": Color(0.03, 0.03, 0.03), "accent": Color(0.86, 0.3, 0.01), "accent_metal": 0.0,
	 "wheel": Color(0.06, 0.06, 0.06), "head": Color(1, 1, 1), "tail": Color(1.0, 0.05, 0.05),
	 "drive": "rwd", "power": 750.0, "mass": 798.0, "cda": 0.95, "cla": 3.2, "len": 5.4, "wid": 2.0, "hgt": 0.95},
]

const TRACKS := [
	{"id": "t01", "name": "Neo-Harbor Circuit", "region": "Coastal metropolis", "biome": "city",
	 "blurb": "Futuristic dockland street circuit: glass-and-concrete tunnel, cable-stayed harbour bridge, waterfront skyline.",
	 "cars": ["c01", "c02", "c04", "c09", "c05", "c06"], "sun_az": 215.0, "laps": 3},
	{"id": "t02", "name": "Red Mesa Canyon", "region": "Desert highway", "biome": "canyon",
	 "blurb": "Sun-baked canyon highway: carved sandstone tunnel, steel bridge over the gorge, dusty gravel shoulders.",
	 "cars": ["c08", "c03", "c07", "c01", "c04", "c08"], "sun_az": 140.0, "laps": 3},
	{"id": "t03", "name": "Stelvio Glacier Pass", "region": "High alpine pass", "biome": "alpine",
	 "blurb": "Narrow cold tarmac between snowbanks: avalanche gallery, steel truss bridge, dramatic switchbacks.",
	 "cars": ["c07", "c05", "c02", "c08", "c06", "c10"], "sun_az": 205.0, "laps": 3},
	{"id": "t04", "name": "Blackwood Redwood Loop", "region": "Pacific redwood forest", "biome": "forest",
	 "blurb": "Moss-lined tarmac under giant redwoods: stone-portal tunnel, truss bridge over the gorge, plunging chutes.",
	 "cars": ["c07", "c06", "c05", "c08", "c09", "c03"], "sun_az": 250.0, "laps": 3},
	{"id": "t05", "name": "Azure Cliff Corniche", "region": "Mediterranean coast", "biome": "coast",
	 "blurb": "Cliffside coastal road: stone-walled hairpins, rock tunnel, sweeping stone-arch viaduct above the sea.",
	 "cars": ["c03", "c10", "c01", "c02", "c04", "c09"], "sun_az": 312.0, "laps": 3},
]

const SECTIONS := ["hairpin", "straight", "tunnel", "bridge", "chicane", "drop"]
const SECTION_NAMES := {"hairpin": "Hairpin", "straight": "Long Straightaway", "tunnel": "Tunnel", "bridge": "Bridge", "chicane": "Technical Chicane", "drop": "Elevation Drop"}

const WEATHERS := [
	{"id": "w1", "name": "Clear Daylight", "grip": 1.0, "vis": 1.0},
	{"id": "w2", "name": "Golden Sunset", "grip": 0.92, "vis": 0.75},
	{"id": "w3", "name": "Dense Fog", "grip": 0.85, "vis": 0.35},
	{"id": "w4", "name": "Heavy Night Storm", "grip": 0.68, "vis": 0.25},
]

static func car(id: String) -> Dictionary:
	for c in CARS:
		if c["id"] == id:
			return c
	return CARS[0]

static func track(id: String) -> Dictionary:
	for t in TRACKS:
		if t["id"] == id:
			return t
	return TRACKS[0]

static func weather_name(i: int, track_id: String) -> String:
	if i == 1 and track_id == "t02":
		return "Desert Sunset Sandstorm"
	if i == 3 and track_id == "t03":
		return "Night Alpine Blizzard"
	var n: String = WEATHERS[i]["name"]
	return n

static func weather_grip(i: int, track_id: String) -> float:
	if i == 1 and track_id == "t02":
		return 0.84
	if i == 3 and track_id == "t03":
		return 0.55
	var g: float = WEATHERS[i]["grip"]
	return g

## Grip multiplier for a car in a given base weather grip, using its wet/loose stat.
static func car_weather_grip(car_def: Dictionary, base_grip: float) -> float:
	var wet: float = car_def["stats"][3]
	var w := clampf((wet - 7.0) / 3.0, 0.0, 1.0)
	var loss := 1.0 - base_grip
	return clampf(1.0 - loss * (1.0 - 0.5 * w), 0.3, 1.0)
