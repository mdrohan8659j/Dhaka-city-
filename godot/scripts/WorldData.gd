class_name WorldData
extends RefCounted

const SAVE_PATH := "user://real_dhaka_city_save_v1.json"

var spawn_point: Dictionary = {"x": -8.0, "y": 0.0, "z": 82.0, "rotY": 2.67}
var world_bounds: Dictionary = {"minX": -360.0, "maxX": 360.0, "minZ": -500.0, "maxZ": 455.0, "riverZ": 392.0}
var landmarks: Array = []
var roads: Array = []
var water_bodies: Array = []
var cha_stalls: Array = []
var characters: Dictionary = {}
var vehicles: Dictionary = {}
var missions: Array = []

func load_all() -> void:
	var world_dict: Variant = _load_json("res://data/dhaka_world.json")
	if typeof(world_dict) == TYPE_DICTIONARY:
		var wd: Dictionary = world_dict
		spawn_point = wd.get("spawnPoint", spawn_point)
		world_bounds = wd.get("worldBounds", world_bounds)
		landmarks = wd.get("landmarks", [])
		roads = wd.get("roads", [])
		water_bodies = wd.get("waterBodies", [])
		cha_stalls = wd.get("chaStalls", [])
		characters = wd.get("characters", {})
		vehicles = wd.get("vehicles", {})

	var mission_dict: Variant = _load_json("res://data/missions.json")
	if typeof(mission_dict) == TYPE_DICTIONARY:
		missions = (mission_dict as Dictionary).get("missions", [])

func _load_json(path: String) -> Variant:
	if not FileAccess.file_exists(path):
		push_warning("Missing data file: " + path)
		return null
	var f: FileAccess = FileAccess.open(path, FileAccess.READ)
	if f == null:
		return null
	var text: String = f.get_as_text()
	f.close()
	return JSON.parse_string(text)

static func int_to_color(hex_int: int) -> Color:
	var r: float = float((hex_int >> 16) & 255) / 255.0
	var g: float = float((hex_int >> 8) & 255) / 255.0
	var b: float = float(hex_int & 255) / 255.0
	return Color(r, g, b, 1.0)

func get_district_at(x: float, z: float) -> Dictionary:
	var best_dist: float = 999999.0
	var best: Dictionary = {"districtEn": "Dhaka Central", "districtBn": "ঢাকা সেন্ট্রাল", "id": "dhaka"}
	for lm_var in landmarks:
		if typeof(lm_var) != TYPE_DICTIONARY:
			continue
		var lm: Dictionary = lm_var
		var dx: float = x - float(lm.get("x", 0.0))
		var dz: float = z - float(lm.get("z", 0.0))
		var d: float = sqrt(dx * dx + dz * dz)
		if d < best_dist:
			best_dist = d
			best = lm
	return best

func load_save() -> Dictionary:
	if not FileAccess.file_exists(SAVE_PATH):
		return {}
	var f: FileAccess = FileAccess.open(SAVE_PATH, FileAccess.READ)
	if f == null:
		return {}
	var parsed: Variant = JSON.parse_string(f.get_as_text())
	f.close()
	if typeof(parsed) == TYPE_DICTIONARY:
		return parsed
	return {}

func persist_save(state: Dictionary) -> void:
	var f: FileAccess = FileAccess.open(SAVE_PATH, FileAccess.WRITE)
	if f == null:
		return
	f.store_string(JSON.stringify(state))
	f.close()
