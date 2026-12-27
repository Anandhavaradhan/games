extends Node
## LAN multiplayer over ENet (up to 16 players): host, join by address or by LAN discovery, lobby, race sync.

signal lobby_changed
signal hosts_changed
signal race_started

const PORT := 7170
const DISC_PORT := 7171
const MAX_PLAYERS := 16

var players := {}            # peer id -> {"name", "car", "ready"}
var hosts := {}              # ip -> {"name", "count", "t"}
var settings := {}           # host-chosen event
var _udp: PacketPeerUDP
var _bcast_t := 0.0
var _race: Node
var _ready_peers := {}
var _go := false
var _send_t := 0.0
var _targets := {}           # peer -> [pos, quat, vel, steer, rpm, throttle]
var active := false

func my_id() -> int:
	return multiplayer.get_unique_id() if active else 0

func is_host() -> bool:
	return active and multiplayer.is_server()

func host(pname: String, car: String) -> int:
	leave()
	var p := ENetMultiplayerPeer.new()
	var err := p.create_server(PORT, MAX_PLAYERS - 1)
	if err != OK:
		return err
	multiplayer.multiplayer_peer = p
	active = true
	players = {1: {"name": pname, "car": car, "ready": false}}
	_udp = PacketPeerUDP.new()
	_udp.set_broadcast_enabled(true)
	_udp.set_dest_address("255.255.255.255", DISC_PORT)
	multiplayer.peer_connected.connect(_on_connect)
	multiplayer.peer_disconnected.connect(_on_disconnect)
	lobby_changed.emit()
	return OK

func join(ip: String, pname: String, car: String) -> int:
	leave()
	var p := ENetMultiplayerPeer.new()
	var err := p.create_client(ip, PORT)
	if err != OK:
		return err
	multiplayer.multiplayer_peer = p
	active = true
	multiplayer.connected_to_server.connect(func(): _register.rpc_id(1, pname, car), CONNECT_ONE_SHOT)
	multiplayer.server_disconnected.connect(_on_server_gone, CONNECT_ONE_SHOT)
	return OK

func leave() -> void:
	if multiplayer.multiplayer_peer:
		multiplayer.multiplayer_peer.close()
	multiplayer.multiplayer_peer = null
	for c in multiplayer.peer_connected.get_connections():
		multiplayer.peer_connected.disconnect(c["callable"])
	for c in multiplayer.peer_disconnected.get_connections():
		multiplayer.peer_disconnected.disconnect(c["callable"])
	active = false
	players.clear()
	_udp = null
	_go = false
	_ready_peers.clear()

func start_discovery() -> void:
	if _udp and not is_host():
		return
	if is_host():
		return
	_udp = PacketPeerUDP.new()
	_udp.bind(DISC_PORT)
	hosts.clear()

func stop_discovery() -> void:
	if _udp and not is_host():
		_udp.close()
		_udp = null

func _process(dt: float) -> void:
	if is_host() and _udp:
		_bcast_t -= dt
		if _bcast_t <= 0.0:
			_bcast_t = 1.0
			var msg := JSON.stringify({"apex": 170, "name": players.get(1, {}).get("name", "Host"), "count": players.size()})
			_udp.put_packet(msg.to_utf8_buffer())
	elif _udp and not active:
		while _udp.get_available_packet_count() > 0:
			var pkt := _udp.get_packet().get_string_from_utf8()
			var ip := _udp.get_packet_ip()
			var d = JSON.parse_string(pkt)
			if typeof(d) == TYPE_DICTIONARY and int(d.get("apex", 0)) == 170:
				hosts[ip] = {"name": str(d.get("name", "")), "count": int(d.get("count", 1)), "t": Time.get_ticks_msec()}
				hosts_changed.emit()
	_interp(dt)

# ---------------------------------------------------------------- lobby
func _on_connect(_id: int) -> void:
	pass

func _on_disconnect(id: int) -> void:
	players.erase(id)
	_sync_lobby.rpc(players)
	lobby_changed.emit()

func _on_server_gone() -> void:
	leave()
	lobby_changed.emit()
	if _race:
		Game.goto_menu()

@rpc("any_peer", "reliable")
func _register(pname: String, car: String) -> void:
	if not is_host():
		return
	var id := multiplayer.get_remote_sender_id()
	if players.size() >= MAX_PLAYERS:
		return
	players[id] = {"name": pname.left(20), "car": car, "ready": false}
	_sync_lobby.rpc(players)
	lobby_changed.emit()

@rpc("authority", "call_local", "reliable")
func _sync_lobby(p: Dictionary) -> void:
	players = p
	lobby_changed.emit()

func set_car(car: String) -> void:
	_set_car.rpc_id(1, car)

@rpc("any_peer", "call_local", "reliable")
func _set_car(car: String) -> void:
	if not is_host():
		return
	var id := multiplayer.get_remote_sender_id()
	if id == 0:
		id = 1
	if players.has(id):
		players[id]["car"] = car
		_sync_lobby.rpc(players)

func start(ev: Dictionary) -> void:
	if not is_host():
		return
	var ids := players.keys()
	ids.sort()
	ev["net"] = true
	ev["grid"] = []
	for id in ids:
		ev["grid"].append({"peer": id, "car": players[id]["car"], "name": players[id]["name"]})
	ev["seed"] = randi()
	_start.rpc(ev)

@rpc("authority", "call_local", "reliable")
func _start(ev: Dictionary) -> void:
	settings = ev
	_go = false
	_ready_peers.clear()
	_targets.clear()
	race_started.emit()
	Game.start_race(ev)

func grid_order() -> Array:
	return settings.get("grid", [])

func race_ready(r: Node) -> void:
	_race = r
	_i_am_ready.rpc_id(1)

@rpc("any_peer", "call_local", "reliable")
func _i_am_ready() -> void:
	if not is_host():
		return
	var id := multiplayer.get_remote_sender_id()
	_ready_peers[id if id != 0 else 1] = true
	if _ready_peers.size() >= players.size():
		_all_go.rpc()

@rpc("authority", "call_local", "reliable")
func _all_go() -> void:
	_go = true

func all_ready() -> bool:
	return _go

# ---------------------------------------------------------------- race sync
func send_state(v: Vehicle) -> void:
	_send_t += get_physics_process_delta_time()
	if _send_t < 1.0 / 30.0 or v == null:
		return
	_send_t = 0.0
	var xf := v.global_transform
	_state.rpc(xf.origin, xf.basis.get_rotation_quaternion(), v.linear_velocity, v.steer_angle, v.rpm, v.throttle)

@rpc("any_peer", "unreliable_ordered")
func _state(p: Vector3, q: Quaternion, vel: Vector3, steer: float, rpm: float, thr: float) -> void:
	var id := multiplayer.get_remote_sender_id()
	_targets[id] = [p, q, vel, steer, rpm, thr, Time.get_ticks_msec()]

func _interp(dt: float) -> void:
	if _race == null or not is_instance_valid(_race):
		return
	for id in _targets:
		if not _race.remote.has(id):
			continue
		var v: Vehicle = _race.remote[id]
		var t: Array = _targets[id]
		var age := (Time.get_ticks_msec() - int(t[6])) / 1000.0
		var pred: Vector3 = t[0] + (t[2] as Vector3) * clampf(age, 0.0, 0.25)
		var xf := v.global_transform
		var np := xf.origin.lerp(pred, clampf(dt * 12.0, 0.0, 1.0))
		if xf.origin.distance_to(pred) > 12.0:
			np = pred
		var nq := xf.basis.get_rotation_quaternion().slerp(t[1], clampf(dt * 12.0, 0.0, 1.0))
		v.global_transform = Transform3D(Basis(nq), np)
		v.linear_velocity = t[2]
		v.speed = (t[2] as Vector3).dot(-v.global_transform.basis.z)
		v.steer_angle = t[3]
		v.rpm = t[4]
		v.throttle = t[5]
		v.track_index = v.track.nearest(np, v.track_index, 30)
		for w in v.wheels:
			w["omega"] = v.speed / float(w["r"])

func report_finish(total: float, best: float) -> void:
	_finished.rpc(total, best)

@rpc("any_peer", "call_local", "reliable")
func _finished(total: float, best: float) -> void:
	pass
