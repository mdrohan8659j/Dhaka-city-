class_name EntityFactory
extends RefCounted

# Builds articulated 3D protagonist rigs (Arafat & Rafi), NPC pedestrians, and 9 Bangladeshi vehicles.

static func _mat(col: Color, roughness: float = 0.65, metallic: float = 0.1) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = col
	m.roughness = roughness
	m.metallic = metallic
	return m

static func build_character(profile: Dictionary) -> Dictionary:
	var outfit: Dictionary = profile.get("outfitColors", {})
	var skin := _mat(WorldData.int_to_color(int(outfit.get("skin", 12157532))), 0.72)
	var hair := _mat(WorldData.int_to_color(int(outfit.get("hair", 1446416))), 0.85)
	var outer := _mat(WorldData.int_to_color(int(outfit.get("outerwear", 1977407))), 0.68)
	var inner := _mat(WorldData.int_to_color(int(outfit.get("innerwear", 15854817))), 0.75)
	var pants := _mat(WorldData.int_to_color(int(outfit.get("pants", 2106154))), 0.82)
	var shoes := _mat(WorldData.int_to_color(int(outfit.get("shoes", 2825492))), 0.55)

	var root := Node3D.new()

	var body := _box_part(root, Vector3(0.46, 0.58, 0.24), Vector3(0.0, 1.18, 0.0), outer)
	_box_part(body, Vector3(0.22, 0.42, 0.255), Vector3(0.0, 0.02, 0.0), inner)

	var head := _box_part(root, Vector3(0.26, 0.29, 0.26), Vector3(0.0, 1.66, 0.0), skin)
	_box_part(head, Vector3(0.28, 0.11, 0.28), Vector3(0.0, 0.12, -0.01), hair)

	var left_arm := Node3D.new()
	left_arm.position = Vector3(-0.31, 1.42, 0.0)
	_box_part(left_arm, Vector3(0.14, 0.54, 0.14), Vector3(0.0, -0.24, 0.0), outer)
	_box_part(left_arm, Vector3(0.12, 0.12, 0.12), Vector3(0.0, -0.54, 0.0), skin)
	root.add_child(left_arm)

	var right_arm := Node3D.new()
	right_arm.position = Vector3(0.31, 1.42, 0.0)
	_box_part(right_arm, Vector3(0.14, 0.54, 0.14), Vector3(0.0, -0.24, 0.0), outer)
	_box_part(right_arm, Vector3(0.12, 0.12, 0.12), Vector3(0.0, -0.54, 0.0), skin)
	root.add_child(right_arm)

	var left_leg := Node3D.new()
	left_leg.position = Vector3(-0.13, 0.88, 0.0)
	_box_part(left_leg, Vector3(0.17, 0.72, 0.18), Vector3(0.0, -0.36, 0.0), pants)
	_box_part(left_leg, Vector3(0.18, 0.14, 0.28), Vector3(0.0, -0.78, 0.05), shoes)
	root.add_child(left_leg)

	var right_leg := Node3D.new()
	right_leg.position = Vector3(0.13, 0.88, 0.0)
	_box_part(right_leg, Vector3(0.17, 0.72, 0.18), Vector3(0.0, -0.36, 0.0), pants)
	_box_part(right_leg, Vector3(0.18, 0.14, 0.28), Vector3(0.0, -0.78, 0.05), shoes)
	root.add_child(right_leg)

	return {
		"root": root,
		"left_arm": left_arm,
		"right_arm": right_arm,
		"left_leg": left_leg,
		"right_leg": right_leg,
	}

static func animate_character(rig: Dictionary, phase: float, speed: float) -> void:
	var amp: float = clampf(speed / 7.5, 0.0, 1.0) * 0.65
	(rig["left_leg"] as Node3D).rotation.x = sin(phase) * amp
	(rig["right_leg"] as Node3D).rotation.x = -sin(phase) * amp
	(rig["left_arm"] as Node3D).rotation.x = -sin(phase) * amp * 0.85
	(rig["right_arm"] as Node3D).rotation.x = sin(phase) * amp * 0.85

static func build_npc(shirt_color: Color) -> Node3D:
	var root := Node3D.new()
	var skin := _mat(Color(0.68, 0.50, 0.37), 0.78)
	var shirt := _mat(shirt_color, 0.78)
	var pants := _mat(Color(0.14, 0.16, 0.20), 0.85)
	_box_part(root, Vector3(0.42, 0.56, 0.22), Vector3(0.0, 1.15, 0.0), shirt)
	_box_part(root, Vector3(0.24, 0.26, 0.24), Vector3(0.0, 1.60, 0.0), skin)
	_box_part(root, Vector3(0.32, 0.82, 0.18), Vector3(0.0, 0.44, 0.0), pants)
	return root

static func build_vehicle(spec: Dictionary) -> Dictionary:
	var v_id: String = str(spec.get("id", "sedan"))
	var length: float = float(spec.get("length", 4.5))
	var width: float = float(spec.get("width", 1.9))
	var height: float = float(spec.get("height", 1.5))
	var body_col := WorldData.int_to_color(int(spec.get("color", 14080478)))
	var acc_col := WorldData.int_to_color(int(spec.get("accentColor", 1910064)))

	var m_body := _mat(body_col, 0.34, 0.55)
	var m_acc := _mat(acc_col, 0.48, 0.25)
	var m_glass := _mat(Color(0.08, 0.16, 0.24), 0.12, 0.75)
	var m_tire := _mat(Color(0.08, 0.08, 0.09), 0.90, 0.05)
	var m_head := StandardMaterial3D.new()
	m_head.albedo_color = Color(1.0, 0.96, 0.78)
	m_head.emission_enabled = true
	m_head.emission = Color(1.0, 0.92, 0.65)
	m_head.emission_energy_multiplier = 2.0
	var m_plate := _mat(Color(0.02, 0.45, 0.22), 0.5, 0.0) # Authentic green Bangladeshi license plate

	var root := Node3D.new()
	var lower_h: float = height * (0.48 if v_id == "bus" or v_id == "truck" else 0.42)
	_box_part(root, Vector3(width, lower_h, length), Vector3(0.0, 0.35 + lower_h * 0.5, 0.0), m_body)

	# Upper cabin / greenhouse glass
	var cabin_len: float = length * (0.94 if v_id == "bus" else 0.56)
	var cabin_h: float = height * (0.48 if v_id == "bus" else 0.38)
	_box_part(root, Vector3(width * 0.9, cabin_h, cabin_len), Vector3(0.0, 0.35 + lower_h + cabin_h * 0.5, -length * 0.04), m_glass)
	_box_part(root, Vector3(width * 0.92, 0.12, cabin_len * 0.98), Vector3(0.0, 0.35 + lower_h + cabin_h + 0.05, -length * 0.04), m_acc)

	# Headlights & BD plate
	for sx in [-1.0, 1.0]:
		_box_part(root, Vector3(0.32, 0.18, 0.1), Vector3(sx * width * 0.34, 0.58, length * 0.5 + 0.03), m_head)
	_box_part(root, Vector3(0.55, 0.16, 0.06), Vector3(0.0, 0.42, length * 0.5 + 0.04), m_plate)

	# Wheels
	var wheels: Array[Node3D] = []
	var wheel_radius: float = 0.38 if v_id == "bus" or v_id == "truck" else 0.32
	var wx_off: float = width * 0.49
	var wz_off: float = length * 0.34
	var w_positions: Array[Vector3] = [
		Vector3(-wx_off, wheel_radius, wz_off),
		Vector3(wx_off, wheel_radius, wz_off),
		Vector3(-wx_off, wheel_radius, -wz_off),
		Vector3(wx_off, wheel_radius, -wz_off),
	]
	if v_id == "cng":
		w_positions = [
			Vector3(0.0, wheel_radius, wz_off),
			Vector3(-wx_off, wheel_radius, -wz_off),
			Vector3(wx_off, wheel_radius, -wz_off),
		]
	for wp in w_positions:
		var w := MeshInstance3D.new()
		var cyl := CylinderMesh.new()
		cyl.top_radius = wheel_radius
		cyl.bottom_radius = wheel_radius
		cyl.height = 0.24
		w.mesh = cyl
		w.material_override = m_tire
		w.position = wp
		w.rotation.z = PI * 0.5
		root.add_child(w)
		wheels.append(w)

	return {"root": root, "wheels": wheels}

static func _box_part(parent: Node3D, size: Vector3, pos: Vector3, mat: Material) -> MeshInstance3D:
	var m := MeshInstance3D.new()
	var b := BoxMesh.new()
	b.size = size
	m.mesh = b
	m.material_override = mat
	m.position = pos
	parent.add_child(m)
	return m
