extends Node3D

const WorldDataScript := preload("res://scripts/WorldData.gd")
const CityBuilderScript := preload("res://scripts/CityBuilder.gd")
const EntityFactoryScript := preload("res://scripts/EntityFactory.gd")
const ProceduralAudioScript := preload("res://scripts/ProceduralAudio.gd")

enum Phase { TITLE, PLAYING }

var world_data: WorldData
var city_builder: CityBuilder
var audio_sys: ProceduralAudio

var phase: int = Phase.TITLE
var graphics_preset: String = "medium" # Optimized default for 4GB RAM Android 15
var weather_index: int = 0
var weather_names: Array[String] = ["SUNNY", "CLOUDY", "RAIN", "FOG"]

var sun: DirectionalLight3D
var world_env: WorldEnvironment
var sky_mat: ProceduralSkyMaterial
var rain_particles: GPUParticles3D
var camera: Camera3D

# Protagonists
var protagonists: Dictionary = {}
var active_char_id: String = "arafat"
var player_body: CharacterBody3D
var player_rot_y: float = 0.0
var walk_phase: float = 0.0

# Player Vehicle
var vehicle_types: Array[String] = ["sedan", "cng", "bus", "rickshaw", "motorbike", "police", "ambulance", "truck", "taxi"]
var player_vehicle_idx: int = 0
var player_vehicle: Dictionary = {}
var vehicle_root: Node3D
var vehicle_pos: Vector3 = Vector3(0.0, 0.0, 80.0)
var vehicle_rot_y: float = 0.0
var vehicle_speed: float = 0.0
var in_vehicle: bool = false

# Traffic & NPCs
var traffic: Array[Dictionary] = []
var npcs: Array[Dictionary] = []

# Mission & Progression
var active_mission_idx: int = 0
var cash: int = 1500
var game_time_hours: float = 16.4
var cam_yaw: float = 0.0
var cam_pitch: float = 0.28
var save_timer: float = 0.0

# Input State
var move_vec: Vector2 = Vector2.ZERO
var touch_cam_id: int = -1
var sprint_held: bool = false
var joy_touch_id: int = -1
var joy_center: Vector2 = Vector2(125.0, 560.0)
var joy_radius: float = 68.0
var joy_knob: ColorRect

# UI Elements
var ui_layer: CanvasLayer
var lobby_panel: Control
var hud_panel: Control
var lbl_district: Label
var lbl_cash: Label
var lbl_speed: Label
var lbl_mission: Label
var lbl_dialogue: Label
var btn_vehicle: Button
var btn_graphics: Button
var btn_weather: Button
var btn_char: Button

func _ready() -> void:
	# Force Landscape orientation programmatically as reinforcement
	DisplayServer.screen_set_orientation(DisplayServer.SCREEN_SENSOR_LANDSCAPE)

	world_data = WorldDataScript.new()
	world_data.load_all()

	var saved: Dictionary = world_data.load_save()
	if not saved.is_empty():
		active_char_id = str(saved.get("char", "arafat"))
		cash = int(saved.get("cash", 1500))
		active_mission_idx = int(saved.get("mission_idx", 0))
		game_time_hours = float(saved.get("time_hours", 16.4))

	audio_sys = ProceduralAudioScript.new()
	add_child(audio_sys)

	_setup_environment()
	_setup_city()
	_setup_actors()
	_spawn_traffic()
	_spawn_npcs()
	_setup_rain()
	_setup_camera()
	_build_ui()
	_apply_graphics_preset(graphics_preset)
	_update_mission_beacon()
	_update_atmosphere(0.016)

func _setup_environment() -> void:
	world_env = WorldEnvironment.new()
	var env := Environment.new()
	sky_mat = ProceduralSkyMaterial.new()
	sky_mat.sky_top_color = Color(0.26, 0.50, 0.78)
	sky_mat.sky_horizon_color = Color(0.84, 0.80, 0.74)
	sky_mat.ground_horizon_color = Color(0.62, 0.60, 0.56)
	var sky := Sky.new()
	sky.sky_material = sky_mat
	env.sky = sky
	env.background_mode = Environment.BG_SKY
	env.ambient_light_source = Environment.AMBIENT_SOURCE_SKY
	env.ambient_light_energy = 0.65
	env.tonemap_mode = Environment.TONE_MAPPER_ACES
	env.fog_enabled = true
	env.fog_light_color = Color(0.76, 0.80, 0.84)
	env.fog_density = 0.0020
	world_env.environment = env
	add_child(world_env)

	sun = DirectionalLight3D.new()
	sun.light_color = Color(1.0, 0.92, 0.78)
	sun.light_energy = 1.6
	sun.rotation_degrees = Vector3(-42.0, 35.0, 0.0)
	sun.shadow_enabled = true
	sun.directional_shadow_max_distance = 135.0
	add_child(sun)

func _setup_city() -> void:
	city_builder = CityBuilderScript.new()
	add_child(city_builder.build_city(world_data))

func _setup_actors() -> void:
	var sp: Dictionary = world_data.spawn_point
	var spawn_v := Vector3(float(sp.get("x", -8.0)), 0.1, float(sp.get("z", 82.0)))
	player_rot_y = float(sp.get("rotY", 2.67))

	player_body = CharacterBody3D.new()
	player_body.position = spawn_v
	var col := CollisionShape3D.new()
	var cap := CapsuleShape3D.new()
	cap.radius = 0.38
	cap.height = 1.75
	col.shape = cap
	col.position = Vector3(0.0, 0.9, 0.0)
	player_body.add_child(col)
	add_child(player_body)

	for c_id in ["arafat", "rafi"]:
		var prof: Dictionary = world_data.characters.get(c_id, {})
		var rig: Dictionary = EntityFactoryScript.build_character(prof)
		(rig["root"] as Node3D).visible = (c_id == active_char_id)
		player_body.add_child(rig["root"])
		protagonists[c_id] = rig

	vehicle_pos = spawn_v + Vector3(8.0, 0.0, -3.0)
	_spawn_player_vehicle(vehicle_types[player_vehicle_idx])

func _spawn_player_vehicle(v_type: String) -> void:
	if vehicle_root != null:
		vehicle_root.queue_free()
	var spec: Dictionary = world_data.vehicles.get(v_type, {"id": "sedan", "length": 4.5, "width": 1.9, "height": 1.48})
	player_vehicle = EntityFactoryScript.build_vehicle(spec)
	vehicle_root = player_vehicle["root"]
	vehicle_root.position = vehicle_pos
	vehicle_root.rotation.y = vehicle_rot_y
	add_child(vehicle_root)

func _spawn_traffic() -> void:
	var corridors: Array[Dictionary] = [
		{"axis": "z", "coord": -15.0, "min": -320.0, "max": 320.0, "dir": 1.0},
		{"axis": "z", "coord": -25.0, "min": -320.0, "max": 320.0, "dir": -1.0},
		{"axis": "x", "coord": 55.0, "min": -260.0, "max": 260.0, "dir": 1.0},
		{"axis": "x", "coord": 155.0, "min": -240.0, "max": 240.0, "dir": -1.0},
	]
	var rng := RandomNumberGenerator.new()
	rng.seed = 2026
	for i in range(20):
		var c: Dictionary = corridors[i % corridors.size()]
		var v_type: String = vehicle_types[i % vehicle_types.size()]
		var spec: Dictionary = world_data.vehicles.get(v_type, {})
		var built: Dictionary = EntityFactoryScript.build_vehicle(spec)
		var n: Node3D = built["root"]
		var pos_v: float = rng.randf_range(float(c["min"]), float(c["max"]))
		var spd: float = rng.randf_range(7.0, 15.0)
		if str(c["axis"]) == "z":
			n.position = Vector3(float(c["coord"]), 0.0, pos_v)
			n.rotation.y = 0.0 if float(c["dir"]) > 0.0 else PI
		else:
			n.position = Vector3(pos_v, 0.0, float(c["coord"]))
			n.rotation.y = PI * 0.5 if float(c["dir"]) > 0.0 else -PI * 0.5
		add_child(n)
		traffic.append({
			"node": n,
			"wheels": built["wheels"],
			"axis": str(c["axis"]),
			"dir": float(c["dir"]),
			"min": float(c["min"]),
			"max": float(c["max"]),
			"speed": spd,
		})

func _spawn_npcs() -> void:
	var shirts: Array[Color] = [
		Color(0.82, 0.22, 0.24),
		Color(0.16, 0.54, 0.42),
		Color(0.24, 0.44, 0.78),
		Color(0.88, 0.62, 0.16),
		Color(0.90, 0.90, 0.92),
	]
	var rng := RandomNumberGenerator.new()
	rng.seed = 777
	for i in range(24):
		var n: Node3D = EntityFactoryScript.build_npc(shirts[i % shirts.size()])
		n.position = Vector3(rng.randf_range(-160.0, 160.0), 0.0, rng.randf_range(-140.0, 260.0))
		add_child(n)
		npcs.append({
			"node": n,
			"dir": Vector3(rng.randf_range(-1.0, 1.0), 0.0, rng.randf_range(-1.0, 1.0)).normalized(),
			"timer": rng.randf_range(2.0, 6.0),
			"speed": rng.randf_range(1.2, 2.3),
		})

func _setup_rain() -> void:
	rain_particles = GPUParticles3D.new()
	rain_particles.emitting = false
	rain_particles.amount = 380
	rain_particles.lifetime = 0.75
	rain_particles.visibility_aabb = AABB(Vector3(-40, -10, -40), Vector3(80, 50, 80))

	var pmat := ParticleProcessMaterial.new()
	pmat.emission_shape = ParticleProcessMaterial.EMISSION_SHAPE_BOX
	pmat.emission_box_extents = Vector3(26.0, 1.0, 26.0)
	pmat.direction = Vector3(0.12, -1.0, 0.05)
	pmat.initial_velocity_min = 24.0
	pmat.initial_velocity_max = 32.0
	rain_particles.process_material = pmat

	var drop_mesh := BoxMesh.new()
	drop_mesh.size = Vector3(0.03, 0.9, 0.03)
	var dmat := StandardMaterial3D.new()
	dmat.albedo_color = Color(0.82, 0.90, 1.0, 0.48)
	dmat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	drop_mesh.material = dmat
	rain_particles.draw_pass_1 = drop_mesh
	add_child(rain_particles)

func _setup_camera() -> void:
	camera = Camera3D.new()
	camera.fov = 58.0
	camera.near = 0.3
	camera.far = 780.0
	add_child(camera)
	camera.make_current()

func _build_ui() -> void:
	ui_layer = CanvasLayer.new()
	add_child(ui_layer)

	# --- Title / Lobby Overlay ---
	lobby_panel = Control.new()
	lobby_panel.set_anchors_preset(Control.PRESET_FULL_RECT)
	ui_layer.add_child(lobby_panel)

	var shade := ColorRect.new()
	shade.set_anchors_preset(Control.PRESET_FULL_RECT)
	shade.color = Color(0.03, 0.05, 0.08, 0.42)
	lobby_panel.add_child(shade)

	var box := VBoxContainer.new()
	box.position = Vector2(56.0, 175.0)
	box.add_theme_constant_override("separation", 14)
	lobby_panel.add_child(box)

	var title := Label.new()
	title.text = "REAL DHAKA CITY"
	title.add_theme_font_size_override("font_size", 56)
	title.add_theme_color_override("font_color", Color(1.0, 0.84, 0.32))
	box.add_child(title)

	var subtitle := Label.new()
	subtitle.text = "3D Open-World Bangladesh Game  •  Godot 4.3 Native  •  Android 15"
	subtitle.add_theme_font_size_override("font_size", 20)
	subtitle.add_theme_color_override("font_color", Color(0.92, 0.94, 0.96))
	box.add_child(subtitle)

	var btn_play := Button.new()
	btn_play.text = "  PLAY DHAKA CITY  "
	btn_play.custom_minimum_size = Vector2(280.0, 62.0)
	btn_play.add_theme_font_size_override("font_size", 24)
	btn_play.pressed.connect(_start_game)
	box.add_child(btn_play)

	# --- Active Landscape Mobile HUD ---
	hud_panel = Control.new()
	hud_panel.set_anchors_preset(Control.PRESET_FULL_RECT)
	hud_panel.visible = false
	hud_panel.mouse_filter = Control.MOUSE_FILTER_IGNORE
	ui_layer.add_child(hud_panel)

	# Top-left status bar
	var tl := VBoxContainer.new()
	tl.position = Vector2(20.0, 16.0)
	tl.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud_panel.add_child(tl)

	lbl_district = Label.new()
	lbl_district.add_theme_font_size_override("font_size", 22)
	lbl_district.add_theme_color_override("font_color", Color(1.0, 0.85, 0.35))
	tl.add_child(lbl_district)

	lbl_cash = Label.new()
	lbl_cash.add_theme_font_size_override("font_size", 18)
	lbl_cash.add_theme_color_override("font_color", Color(0.55, 0.96, 0.65))
	tl.add_child(lbl_cash)

	# Top-center mission objective
	lbl_mission = Label.new()
	lbl_mission.position = Vector2(360.0, 16.0)
	lbl_mission.custom_minimum_size = Vector2(560.0, 42.0)
	lbl_mission.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl_mission.add_theme_font_size_override("font_size", 18)
	lbl_mission.add_theme_color_override("font_color", Color(1.0, 0.97, 0.88))
	hud_panel.add_child(lbl_mission)

	# Top-right compact utility buttons
	var tr := HBoxContainer.new()
	tr.position = Vector2(930.0, 16.0)
	tr.add_theme_constant_override("separation", 8)
	hud_panel.add_child(tr)

	btn_char = Button.new()
	btn_char.text = "ARAFAT"
	btn_char.pressed.connect(_switch_character)
	tr.add_child(btn_char)

	btn_weather = Button.new()
	btn_weather.text = "SUNNY"
	btn_weather.pressed.connect(_cycle_weather)
	tr.add_child(btn_weather)

	btn_graphics = Button.new()
	btn_graphics.text = "MED"
	btn_graphics.pressed.connect(_cycle_graphics)
	tr.add_child(btn_graphics)

	# Speedometer & Dialogue
	lbl_speed = Label.new()
	lbl_speed.position = Vector2(1060.0, 420.0)
	lbl_speed.add_theme_font_size_override("font_size", 28)
	lbl_speed.add_theme_color_override("font_color", Color(1.0, 0.82, 0.30))
	hud_panel.add_child(lbl_speed)

	lbl_dialogue = Label.new()
	lbl_dialogue.position = Vector2(260.0, 625.0)
	lbl_dialogue.custom_minimum_size = Vector2(760.0, 56.0)
	lbl_dialogue.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	lbl_dialogue.add_theme_font_size_override("font_size", 18)
	lbl_dialogue.add_theme_color_override("font_color", Color(0.98, 0.98, 0.98))
	hud_panel.add_child(lbl_dialogue)

	# Left virtual joystick ring
	var joy_base := ColorRect.new()
	joy_base.position = joy_center - Vector2(joy_radius, joy_radius)
	joy_base.size = Vector2(joy_radius * 2.0, joy_radius * 2.0)
	joy_base.color = Color(1.0, 1.0, 1.0, 0.14)
	joy_base.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud_panel.add_child(joy_base)

	joy_knob = ColorRect.new()
	joy_knob.size = Vector2(44.0, 44.0)
	joy_knob.position = joy_center - Vector2(22.0, 22.0)
	joy_knob.color = Color(0.98, 0.72, 0.14, 0.78)
	joy_knob.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud_panel.add_child(joy_knob)

	# Right action buttons (touch friendly)
	var actions := HBoxContainer.new()
	actions.position = Vector2(890.0, 565.0)
	actions.add_theme_constant_override("separation", 10)
	hud_panel.add_child(actions)

	btn_vehicle = Button.new()
	btn_vehicle.text = "DRIVE"
	btn_vehicle.custom_minimum_size = Vector2(105.0, 56.0)
	btn_vehicle.pressed.connect(_toggle_vehicle)
	actions.add_child(btn_vehicle)

	var btn_swap_car := Button.new()
	btn_swap_car.text = "CAR+"
	btn_swap_car.custom_minimum_size = Vector2(84.0, 56.0)
	btn_swap_car.pressed.connect(_next_vehicle_type)
	actions.add_child(btn_swap_car)

	var btn_horn := Button.new()
	btn_horn.text = "HORN"
	btn_horn.custom_minimum_size = Vector2(84.0, 56.0)
	btn_horn.pressed.connect(_honk)
	actions.add_child(btn_horn)

	var btn_jump := Button.new()
	btn_jump.text = "JUMP"
	btn_jump.custom_minimum_size = Vector2(84.0, 56.0)
	btn_jump.pressed.connect(_jump)
	actions.add_child(btn_jump)

func _start_game() -> void:
	phase = Phase.PLAYING
	lobby_panel.visible = false
	hud_panel.visible = true
	audio_sys.play_chime()
	_refresh_hud()

func _unhandled_input(event: InputEvent) -> void:
	if phase != Phase.PLAYING:
		return
	if event is InputEventScreenTouch:
		var st: InputEventScreenTouch = event
		if st.pressed:
			if st.position.x < 420.0 and st.position.y > 280.0 and joy_touch_id == -1:
				joy_touch_id = st.index
				_update_joystick(st.position)
			elif st.position.x >= 420.0 and touch_cam_id == -1:
				touch_cam_id = st.index
		else:
			if st.index == joy_touch_id:
				joy_touch_id = -1
				move_vec = Vector2.ZERO
				joy_knob.position = joy_center - Vector2(22.0, 22.0)
			elif st.index == touch_cam_id:
				touch_cam_id = -1
	elif event is InputEventScreenDrag:
		var sd: InputEventScreenDrag = event
		if sd.index == joy_touch_id:
			_update_joystick(sd.position)
		elif sd.index == touch_cam_id:
			cam_yaw -= sd.relative.x * 0.006
			cam_pitch = clampf(cam_pitch + sd.relative.y * 0.004, 0.08, 0.95)
	elif event is InputEventKey and event.pressed and not event.echo:
		var k: int = (event as InputEventKey).keycode
		if k == KEY_E:
			_toggle_vehicle()
		elif k == KEY_H:
			_honk()
		elif k == KEY_C:
			_switch_character()
		elif k == KEY_SPACE:
			_jump()
		elif k == KEY_V:
			_next_vehicle_type()

func _update_joystick(screen_pos: Vector2) -> void:
	var delta: Vector2 = screen_pos - joy_center
	var clamped: Vector2 = delta.limit_length(joy_radius)
	move_vec = clamped / joy_radius
	joy_knob.position = joy_center + clamped - Vector2(22.0, 22.0)

func _physics_process(delta: float) -> void:
	# Advance time slowly & animate beacon
	game_time_hours = fmod(game_time_hours + delta * 0.015, 24.0)
	if city_builder.beacon_ring != null:
		city_builder.beacon_ring.rotation.y += delta * 1.4

	_update_traffic(delta)
	_update_npcs(delta)
	_update_atmosphere(delta)

	if phase == Phase.TITLE:
		var t: float = Time.get_ticks_msec() * 0.00025
		var focus := Vector3(0.0, 4.0, 62.0)
		camera.position = focus + Vector3(sin(t) * 46.0, 18.0, cos(t) * 46.0)
		camera.look_at(focus, Vector3.UP)
		return

	# Read desktop keyboard fallback alongside touch joystick
	var inp: Vector2 = move_vec
	if inp.length_squared() < 0.01:
		var kx: float = float(Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT)) - float(Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT))
		var kz: float = float(Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN)) - float(Input.is_key_pressed(KEY_W) or Input.is_key_pressed(KEY_UP))
		inp = Vector2(kx, kz).normalized()
	sprint_held = Input.is_key_pressed(KEY_SHIFT)

	if in_vehicle:
		_step_driving(delta, inp)
	else:
		_step_on_foot(delta, inp)

	_check_mission_completion()
	_refresh_hud()

	save_timer += delta
	if save_timer >= 8.0:
		save_timer = 0.0
		world_data.persist_save({
			"char": active_char_id,
			"cash": cash,
			"mission_idx": active_mission_idx,
			"time_hours": game_time_hours,
		})

func _step_on_foot(delta: float, inp: Vector2) -> void:
	audio_sys.update_engine(false, 0.0)
	var cam_fwd := Vector3(-sin(cam_yaw), 0.0, -cos(cam_yaw))
	var cam_right := Vector3(cos(cam_yaw), 0.0, -sin(cam_yaw))
	var wish_dir: Vector3 = (cam_right * inp.x - cam_fwd * inp.y).normalized()
	var spd: float = 11.0 if sprint_held else 6.8

	player_body.velocity.x = wish_dir.x * spd
	player_body.velocity.z = wish_dir.z * spd
	if not player_body.is_on_floor():
		player_body.velocity.y -= 20.0 * delta
	elif player_body.velocity.y < 0.0:
		player_body.velocity.y = 0.0

	player_body.move_and_slide()
	var horiz_spd: float = Vector2(player_body.velocity.x, player_body.velocity.z).length()
	if horiz_spd > 0.25:
		player_rot_y = atan2(wish_dir.x, wish_dir.z)
		walk_phase += delta * horiz_spd * 1.45
	player_body.rotation.y = lerp_angle(player_body.rotation.y, player_rot_y, clampf(delta * 10.0, 0.0, 1.0))

	if protagonists.has(active_char_id):
		EntityFactoryScript.animate_character(protagonists[active_char_id], walk_phase, horiz_spd)

	# Smooth spring follow camera
	var target: Vector3 = player_body.position + Vector3(0.0, 1.7, 0.0)
	var cam_off := Vector3(sin(cam_yaw) * cos(cam_pitch), sin(cam_pitch), cos(cam_yaw) * cos(cam_pitch)) * 7.8
	camera.position = camera.position.lerp(target + cam_off, clampf(delta * 7.5, 0.0, 1.0))
	camera.look_at(target, Vector3.UP)
	rain_particles.position = player_body.position + Vector3(0.0, 16.0, 0.0)

func _step_driving(delta: float, inp: Vector2) -> void:
	var v_type: String = vehicle_types[player_vehicle_idx]
	var spec: Dictionary = world_data.vehicles.get(v_type, {})
	var max_spd: float = float(spec.get("maxSpeed", 30.0))
	var accel: float = float(spec.get("accel", 15.0))
	var turn_rate: float = float(spec.get("turnRate", 2.2))

	var throttle: float = -inp.y
	if absf(throttle) > 0.08:
		vehicle_speed = clampf(vehicle_speed + throttle * accel * delta, -12.0, max_spd)
	else:
		vehicle_speed = move_toward(vehicle_speed, 0.0, 11.0 * delta)

	if absf(vehicle_speed) > 0.5:
		var dir_sign: float = 1.0 if vehicle_speed >= 0.0 else -1.0
		vehicle_rot_y -= inp.x * turn_rate * dir_sign * delta * minf(1.0, absf(vehicle_speed) / 8.0)

	var fwd := Vector3(sin(vehicle_rot_y), 0.0, cos(vehicle_rot_y))
	vehicle_pos += fwd * vehicle_speed * delta
	vehicle_pos.x = clampf(vehicle_pos.x, -340.0, 340.0)
	vehicle_pos.z = clampf(vehicle_pos.z, -470.0, 375.0)

	vehicle_root.position = vehicle_pos
	vehicle_root.rotation.y = vehicle_rot_y
	player_body.position = vehicle_pos

	for w in player_vehicle.get("wheels", []):
		(w as Node3D).rotation.x += vehicle_speed * delta * 2.2

	audio_sys.update_engine(true, absf(vehicle_speed) / max_spd)

	var target: Vector3 = vehicle_pos + Vector3(0.0, 2.0, 0.0)
	var back := -fwd * 10.5 + Vector3(0.0, 4.6, 0.0)
	camera.position = camera.position.lerp(target + back, clampf(delta * 6.5, 0.0, 1.0))
	camera.look_at(target + fwd * 4.0, Vector3.UP)
	rain_particles.position = vehicle_pos + Vector3(0.0, 16.0, 0.0)

func _update_traffic(delta: float) -> void:
	for agent in traffic:
		var n: Node3D = agent["node"]
		var spd: float = float(agent["speed"])
		var d: float = float(agent["dir"])
		if str(agent["axis"]) == "z":
			n.position.z += d * spd * delta
			if n.position.z > float(agent["max"]):
				n.position.z = float(agent["min"])
			elif n.position.z < float(agent["min"]):
				n.position.z = float(agent["max"])
		else:
			n.position.x += d * spd * delta
			if n.position.x > float(agent["max"]):
				n.position.x = float(agent["min"])
			elif n.position.x < float(agent["min"]):
				n.position.x = float(agent["max"])
		for w in agent["wheels"]:
			(w as Node3D).rotation.x += spd * delta * 2.0

func _update_npcs(delta: float) -> void:
	for npc in npcs:
		var n: Node3D = npc["node"]
		npc["timer"] = float(npc["timer"]) - delta
		if float(npc["timer"]) <= 0.0:
			npc["timer"] = randf_range(2.5, 6.0)
			npc["dir"] = Vector3(randf_range(-1.0, 1.0), 0.0, randf_range(-1.0, 1.0)).normalized()
		var dir: Vector3 = npc["dir"]
		n.position += dir * float(npc["speed"]) * delta
		n.rotation.y = atan2(dir.x, dir.z)

func _update_atmosphere(_delta: float) -> void:
	var w_name: String = weather_names[weather_index]
	var day_factor: float = clampf(sin(((game_time_hours - 6.0) / 12.0) * PI), 0.0, 1.0)
	var sun_elev: float = lerpf(-12.0, -68.0, day_factor)
	sun.rotation_degrees.x = sun_elev
	sun.light_energy = lerpf(0.28, 1.65, day_factor)
	if w_name == "CLOUDY" or w_name == "RAIN":
		sun.light_energy *= 0.65
	rain_particles.emitting = (w_name == "RAIN")
	if world_env.environment != null:
		world_env.environment.fog_density = 0.0085 if w_name == "FOG" else (0.0042 if w_name == "RAIN" else 0.0019)

func _toggle_vehicle() -> void:
	if in_vehicle:
		in_vehicle = false
		vehicle_speed = 0.0
		player_body.visible = true
		player_body.position = vehicle_pos + Vector3(2.8, 0.2, 0.0)
		btn_vehicle.text = "DRIVE"
		audio_sys.update_engine(false, 0.0)
	else:
		if player_body.position.distance_to(vehicle_pos) < 8.5:
			in_vehicle = true
			player_body.visible = false
			btn_vehicle.text = "EXIT"
			audio_sys.play_chime()
		else:
			# Summon player vehicle nearby for effortless mobile testing
			vehicle_pos = player_body.position + Vector3(3.5, 0.0, 0.0)
			vehicle_root.position = vehicle_pos
			in_vehicle = true
			player_body.visible = false
			btn_vehicle.text = "EXIT"
			audio_sys.play_chime()

func _next_vehicle_type() -> void:
	player_vehicle_idx = (player_vehicle_idx + 1) % vehicle_types.size()
	_spawn_player_vehicle(vehicle_types[player_vehicle_idx])
	audio_sys.play_chime()

func _switch_character() -> void:
	active_char_id = "rafi" if active_char_id == "arafat" else "arafat"
	for c_id in protagonists.keys():
		((protagonists[c_id] as Dictionary)["root"] as Node3D).visible = (c_id == active_char_id)
	btn_char.text = active_char_id.to_upper()
	audio_sys.play_chime()

func _cycle_weather() -> void:
	weather_index = (weather_index + 1) % weather_names.size()
	btn_weather.text = weather_names[weather_index]

func _cycle_graphics() -> void:
	if graphics_preset == "low":
		graphics_preset = "medium"
	elif graphics_preset == "medium":
		graphics_preset = "high"
	else:
		graphics_preset = "low"
	_apply_graphics_preset(graphics_preset)

func _apply_graphics_preset(preset: String) -> void:
	if preset == "low":
		sun.shadow_enabled = false
		camera.far = 480.0
		btn_graphics.text = "LOW"
	elif preset == "medium":
		sun.shadow_enabled = true
		sun.directional_shadow_max_distance = 115.0
		camera.far = 700.0
		btn_graphics.text = "MED"
	else:
		sun.shadow_enabled = true
		sun.directional_shadow_max_distance = 170.0
		camera.far = 920.0
		btn_graphics.text = "HIGH"

func _jump() -> void:
	if not in_vehicle and player_body.is_on_floor():
		player_body.velocity.y = 8.4

func _honk() -> void:
	var v_type: String = vehicle_types[player_vehicle_idx]
	var spec: Dictionary = world_data.vehicles.get(v_type, {})
	audio_sys.play_horn(float(spec.get("hornFreq", 420.0)))

func _update_mission_beacon() -> void:
	if active_mission_idx >= world_data.missions.size():
		city_builder.beacon_node.visible = false
		return
	var m: Dictionary = world_data.missions[active_mission_idx]
	city_builder.beacon_node.visible = true
	city_builder.beacon_node.position = Vector3(float(m.get("targetX", 0.0)), 0.0, float(m.get("targetZ", 0.0)))

func _check_mission_completion() -> void:
	if active_mission_idx >= world_data.missions.size():
		return
	var m: Dictionary = world_data.missions[active_mission_idx]
	var tx: float = float(m.get("targetX", 0.0))
	var tz: float = float(m.get("targetZ", 0.0))
	var p: Vector3 = vehicle_pos if in_vehicle else player_body.position
	if Vector2(p.x, p.z).distance_to(Vector2(tx, tz)) < float(m.get("targetRadius", 12.0)):
		cash += int(m.get("rewardCash", 2500))
		audio_sys.play_chime()
		var dlg: Array = m.get("dialogueEn", [])
		lbl_dialogue.text = str(dlg[0]) if dlg.size() > 0 else "Mission Completed!"
		active_mission_idx += 1
		_update_mission_beacon()
		world_data.persist_save({
			"char": active_char_id,
			"cash": cash,
			"mission_idx": active_mission_idx,
			"time_hours": game_time_hours,
		})

func _refresh_hud() -> void:
	var p: Vector3 = vehicle_pos if in_vehicle else player_body.position
	var dist_info: Dictionary = world_data.get_district_at(p.x, p.z)
	lbl_district.text = str(dist_info.get("districtEn", "Dhaka"))
	lbl_cash.text = "৳ %d  •  %02d:%02d" % [cash, int(game_time_hours), int(fmod(game_time_hours * 60.0, 60.0))]
	lbl_speed.text = ("%d km/h" % int(absf(vehicle_speed) * 3.6)) if in_vehicle else ""
	if active_mission_idx < world_data.missions.size():
		var m: Dictionary = world_data.missions[active_mission_idx]
		var d: int = int(Vector2(p.x, p.z).distance_to(Vector2(float(m.get("targetX", 0.0)), float(m.get("targetZ", 0.0)))))
		lbl_mission.text = "%s  (%dm)" % [str(m.get("objectiveEn", "")), d]
	else:
		lbl_mission.text = "ALL STORY MISSIONS COMPLETED — FREE ROAM DHAKA"
