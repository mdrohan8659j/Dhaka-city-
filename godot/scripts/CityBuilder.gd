class_name CityBuilder
extends RefCounted

# Builds the 3D Dhaka City world procedurally using authentic coordinates from dhaka_world.json.
# Optimized for 4GB RAM Android 15 devices using shared StandardMaterial3D instances & MultiMeshInstance3D.

var mat_grass: StandardMaterial3D
var mat_asphalt: StandardMaterial3D
var mat_lane: StandardMaterial3D
var mat_sidewalk: StandardMaterial3D
var mat_water: StandardMaterial3D
var mat_concrete: StandardMaterial3D
var mat_parliament: StandardMaterial3D
var mat_terracotta: StandardMaterial3D
var mat_gold: StandardMaterial3D
var mat_glass: StandardMaterial3D
var mat_bark: StandardMaterial3D
var mat_foliage: StandardMaterial3D
var building_mats: Array[StandardMaterial3D] = []

var beacon_node: Node3D
var beacon_ring: MeshInstance3D

func _init_materials() -> void:
	mat_grass = _make_mat(Color(0.24, 0.38, 0.21), 0.92, 0.0)
	mat_asphalt = _make_mat(Color(0.16, 0.17, 0.19), 0.85, 0.05)
	mat_lane = _make_mat(Color(0.92, 0.86, 0.56), 0.65, 0.0)
	mat_sidewalk = _make_mat(Color(0.62, 0.60, 0.56), 0.88, 0.0)
	mat_water = _make_mat(Color(0.08, 0.33, 0.42), 0.18, 0.35)
	mat_water.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	mat_water.albedo_color.a = 0.88
	mat_concrete = _make_mat(Color(0.72, 0.70, 0.66), 0.86, 0.02)
	mat_parliament = _make_mat(Color(0.76, 0.74, 0.70), 0.78, 0.04)
	mat_terracotta = _make_mat(Color(0.68, 0.31, 0.22), 0.82, 0.0)
	mat_gold = _make_mat(Color(0.94, 0.66, 0.14), 0.35, 0.75)
	mat_glass = _make_mat(Color(0.18, 0.34, 0.46), 0.15, 0.65)
	mat_bark = _make_mat(Color(0.32, 0.22, 0.15), 0.95, 0.0)
	mat_foliage = _make_mat(Color(0.16, 0.42, 0.19), 0.88, 0.0)

	var palettes: Array[Color] = [
		Color(0.82, 0.78, 0.71),
		Color(0.73, 0.69, 0.64),
		Color(0.62, 0.67, 0.71),
		Color(0.78, 0.56, 0.44),
		Color(0.56, 0.64, 0.60),
		Color(0.86, 0.82, 0.74),
	]
	for c in palettes:
		building_mats.append(_make_mat(c, 0.78, 0.05))

func _make_mat(col: Color, roughness: float, metallic: float) -> StandardMaterial3D:
	var m := StandardMaterial3D.new()
	m.albedo_color = col
	m.roughness = roughness
	m.metallic = metallic
	return m

func build_city(world_data: WorldData) -> Node3D:
	_init_materials()
	var root := Node3D.new()
	root.name = "DhakaCity"

	# 1. Ground plane with StaticBody3D collider
	var ground := StaticBody3D.new()
	var g_mesh := MeshInstance3D.new()
	var g_box := BoxMesh.new()
	g_box.size = Vector3(1100.0, 2.0, 1250.0)
	g_mesh.mesh = g_box
	g_mesh.material_override = mat_grass
	g_mesh.position = Vector3(0.0, -1.0, -25.0)
	ground.add_child(g_mesh)

	var g_col := CollisionShape3D.new()
	var g_shape := BoxShape3D.new()
	g_shape.size = g_box.size
	g_col.shape = g_shape
	g_col.position = g_mesh.position
	ground.add_child(g_col)
	root.add_child(ground)

	# 2. Spawn promenade plaza (clean hero arrival zone)
	_add_flat_pad(root, Vector3(0.0, 0.02, 74.0), Vector3(38.0, 0.04, 34.0), mat_sidewalk)

	# 3. Water bodies (Hatirjheel Lake, Buriganga River, Dhanmondi Lake, Parliament Lake)
	for wb_var in world_data.water_bodies:
		var wb: Dictionary = wb_var
		var wx: float = float(wb.get("x", 0.0))
		var wz: float = float(wb.get("z", 0.0))
		var ww: float = float(wb.get("width", 60.0))
		var wd: float = float(wb.get("depth", 40.0))
		_add_flat_pad(root, Vector3(wx, 0.015, wz), Vector3(ww, 0.03, wd), mat_water)

	# 4. Connected Dhaka road network from dhaka_world.json
	for rd_var in world_data.roads:
		var rd: Dictionary = rd_var
		_build_road(root, rd)

	# 5. Iconic Dhaka Landmarks
	_build_airport(root, 0.0, -415.0)
	_build_parliament(root, -145.0, 50.0)
	_build_hatirjheel_bridge(root, 88.0, 38.0)
	_build_shapla_chattar(root, 120.0, 260.0)
	_build_kamalapur(root, 200.0, 205.0)
	_build_jamuna_future_park(root, 185.0, -185.0)
	_build_curzon_hall(root, -25.0, 228.0)
	_build_old_dhaka_mosque(root, -140.0, 330.0)
	_build_buriganga_launches(root, -12.0, 388.0)

	# 6. Authentic Cha Stalls (tea stalls)
	for stall_var in world_data.cha_stalls:
		var s: Dictionary = stall_var
		_build_cha_stall(root, float(s.get("x", 0.0)), float(s.get("z", 0.0)))

	# 7. Urban city districts (low draw-call procedural skyline blocks)
	_build_city_districts(root, world_data)

	# 8. Instanced trees across Ramna, Hatirjheel, Dhanmondi, Airport road (MultiMeshInstance3D)
	_build_instanced_trees(root, world_data)

	# 9. Mission glowing waypoint beacon
	beacon_node = Node3D.new()
	beacon_node.name = "MissionBeacon"
	var beam := MeshInstance3D.new()
	var beam_cyl := CylinderMesh.new()
	beam_cyl.top_radius = 0.65
	beam_cyl.bottom_radius = 0.65
	beam_cyl.height = 48.0
	beam.mesh = beam_cyl
	var beam_mat := StandardMaterial3D.new()
	beam_mat.albedo_color = Color(0.98, 0.72, 0.14, 0.36)
	beam_mat.emission_enabled = true
	beam_mat.emission = Color(1.0, 0.68, 0.12)
	beam_mat.emission_energy_multiplier = 2.0
	beam_mat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	beam.material_override = beam_mat
	beam.position = Vector3(0.0, 24.0, 0.0)
	beacon_node.add_child(beam)

	beacon_ring = MeshInstance3D.new()
	var torus := TorusMesh.new()
	torus.inner_radius = 3.2
	torus.outer_radius = 4.2
	beacon_ring.mesh = torus
	var ring_mat := StandardMaterial3D.new()
	ring_mat.albedo_color = Color(1.0, 0.75, 0.15)
	ring_mat.emission_enabled = true
	ring_mat.emission = Color(1.0, 0.68, 0.1)
	ring_mat.emission_energy_multiplier = 2.5
	beacon_ring.material_override = ring_mat
	beacon_ring.position = Vector3(0.0, 0.5, 0.0)
	beacon_node.add_child(beacon_ring)
	root.add_child(beacon_node)

	return root

func _add_flat_pad(parent: Node3D, pos: Vector3, size: Vector3, mat: Material) -> void:
	var m := MeshInstance3D.new()
	var b := BoxMesh.new()
	b.size = size
	m.mesh = b
	m.material_override = mat
	m.position = pos
	parent.add_child(m)

func _add_solid_box(parent: Node3D, pos: Vector3, size: Vector3, mat: Material, rot_y: float = 0.0) -> void:
	var body := StaticBody3D.new()
	body.position = pos
	body.rotation.y = rot_y

	var mesh := MeshInstance3D.new()
	var box := BoxMesh.new()
	box.size = size
	mesh.mesh = box
	mesh.material_override = mat
	body.add_child(mesh)

	var col := CollisionShape3D.new()
	var shape := BoxShape3D.new()
	shape.size = size
	col.shape = shape
	body.add_child(col)
	parent.add_child(body)

func _build_road(parent: Node3D, rd: Dictionary) -> void:
	var x1: float = float(rd.get("x1", 0.0))
	var z1: float = float(rd.get("z1", 0.0))
	var x2: float = float(rd.get("x2", 0.0))
	var z2: float = float(rd.get("z2", 0.0))
	var width: float = float(rd.get("width", 14.0))
	var is_elevated: bool = bool(rd.get("elevated", false))

	var dx: float = x2 - x1
	var dz: float = z2 - z1
	var length: float = sqrt(dx * dx + dz * dz)
	if length < 1.0:
		return

	var cx: float = (x1 + x2) * 0.5
	var cz: float = (z1 + z2) * 0.5
	var angle: float = atan2(dx, dz)
	var y_base: float = 7.5 if is_elevated else 0.04

	var holder := Node3D.new()
	holder.position = Vector3(cx, y_base, cz)
	holder.rotation.y = angle

	var asphalt := MeshInstance3D.new()
	var abox := BoxMesh.new()
	abox.size = Vector3(width, 0.2 if is_elevated else 0.08, length)
	asphalt.mesh = abox
	asphalt.material_override = mat_asphalt
	holder.add_child(asphalt)

	# Dashed center divider
	var dash_count: int = int(length / 12.0)
	for i in range(dash_count):
		var dash := MeshInstance3D.new()
		var dbox := BoxMesh.new()
		dbox.size = Vector3(0.32, 0.02, 5.0)
		dash.mesh = dbox
		dash.material_override = mat_lane
		dash.position = Vector3(0.0, 0.055 if not is_elevated else 0.11, -length * 0.5 + 6.0 + float(i) * 12.0)
		holder.add_child(dash)

	if is_elevated:
		# Concrete flyover piers anchored cleanly to ground
		var pier_count: int = maxi(2, int(length / 26.0))
		for i in range(pier_count + 1):
			var z_off: float = -length * 0.45 + (length * 0.9) * (float(i) / float(pier_count))
			var pier := MeshInstance3D.new()
			var pcyl := CylinderMesh.new()
			pcyl.top_radius = 0.85
			pcyl.bottom_radius = 1.05
			pcyl.height = y_base
			pier.mesh = pcyl
			pier.material_override = mat_concrete
			pier.position = Vector3(0.0, -y_base * 0.5, z_off)
			holder.add_child(pier)
	else:
		# Sidewalk strips slightly recessed below asphalt edge so intersections look clean
		for side in [-1.0, 1.0]:
			var sw := MeshInstance3D.new()
			var sbox := BoxMesh.new()
			sbox.size = Vector3(2.2, 0.06, length)
			sw.mesh = sbox
			sw.material_override = mat_sidewalk
			sw.position = Vector3(side * (width * 0.5 + 1.1), -0.015, 0.0)
			holder.add_child(sw)

	parent.add_child(holder)

func _build_airport(parent: Node3D, x: float, z: float) -> void:
	# Runway + Terminal + ATC Tower
	_add_flat_pad(parent, Vector3(x, 0.05, z - 40.0), Vector3(165.0, 0.1, 24.0), mat_asphalt)
	_add_solid_box(parent, Vector3(x, 7.5, z + 6.0), Vector3(72.0, 15.0, 26.0), mat_concrete)
	_add_flat_pad(parent, Vector3(x, 15.3, z + 6.0), Vector3(76.0, 0.7, 29.0), mat_glass)
	# ATC Control Tower
	_add_solid_box(parent, Vector3(x + 48.0, 15.0, z + 10.0), Vector3(5.5, 30.0, 5.5), mat_concrete)
	_add_solid_box(parent, Vector3(x + 48.0, 31.5, z + 10.0), Vector3(10.0, 4.0, 10.0), mat_glass)

func _build_parliament(parent: Node3D, x: float, z: float) -> void:
	# Iconic National Parliament (Jatiya Sangsad Bhaban)
	_add_flat_pad(parent, Vector3(x, 0.08, z), Vector3(88.0, 0.16, 76.0), mat_sidewalk)
	_add_solid_box(parent, Vector3(x, 12.0, z), Vector3(56.0, 24.0, 44.0), mat_parliament)
	_add_solid_box(parent, Vector3(x, 18.0, z), Vector3(26.0, 36.0, 28.0), mat_parliament)
	# Iconic geometric front portal cutout accent
	_add_flat_pad(parent, Vector3(x, 14.0, z + 22.3), Vector3(18.0, 18.0, 0.6), mat_glass)
	for side in [-1.0, 1.0]:
		var tower := MeshInstance3D.new()
		var cyl := CylinderMesh.new()
		cyl.top_radius = 6.5
		cyl.bottom_radius = 6.5
		cyl.height = 28.0
		tower.mesh = cyl
		tower.material_override = mat_parliament
		tower.position = Vector3(x + side * 28.0, 14.0, z)
		parent.add_child(tower)

func _build_hatirjheel_bridge(parent: Node3D, x: float, z: float) -> void:
	# Golden arch suspension bridge over Hatirjheel Lake
	_add_flat_pad(parent, Vector3(x, 3.2, z), Vector3(12.0, 0.5, 58.0), mat_asphalt)
	for side in [-1.0, 1.0]:
		for i in range(9):
			var t: float = float(i) / 8.0
			var z_off: float = lerpf(-26.0, 26.0, t)
			var y_arch: float = 3.6 + sin(t * PI) * 11.5
			var seg := MeshInstance3D.new()
			var sbox := BoxMesh.new()
			sbox.size = Vector3(0.75, 0.9, 6.8)
			seg.mesh = sbox
			seg.material_override = mat_gold
			seg.position = Vector3(x + side * 5.6, y_arch, z + z_off)
			parent.add_child(seg)

func _build_shapla_chattar(parent: Node3D, x: float, z: float) -> void:
	var base := MeshInstance3D.new()
	var cyl := CylinderMesh.new()
	cyl.top_radius = 12.0
	cyl.bottom_radius = 12.5
	cyl.height = 0.8
	base.mesh = cyl
	base.material_override = mat_water
	base.position = Vector3(x, 0.4, z)
	parent.add_child(base)

	var core := MeshInstance3D.new()
	var sph := SphereMesh.new()
	sph.radius = 2.6
	core.mesh = sph
	core.material_override = mat_concrete
	core.position = Vector3(x, 3.2, z)
	parent.add_child(core)

	for i in range(8):
		var a: float = (float(i) / 8.0) * TAU
		var petal := MeshInstance3D.new()
		var pbox := BoxMesh.new()
		pbox.size = Vector3(1.8, 6.5, 0.6)
		petal.mesh = pbox
		petal.material_override = mat_concrete
		petal.position = Vector3(x + cos(a) * 4.2, 2.8, z + sin(a) * 4.2)
		petal.rotation.y = -a + PI * 0.5
		petal.rotation.x = 0.45
		parent.add_child(petal)

func _build_kamalapur(parent: Node3D, x: float, z: float) -> void:
	_add_solid_box(parent, Vector3(x, 6.0, z), Vector3(58.0, 12.0, 24.0), mat_concrete)
	for i in range(5):
		var canopy := MeshInstance3D.new()
		var prism := PrismMesh.new()
		prism.size = Vector3(12.0, 5.5, 28.0)
		canopy.mesh = prism
		canopy.material_override = mat_parliament
		canopy.position = Vector3(x - 23.0 + float(i) * 11.5, 14.5, z)
		parent.add_child(canopy)

func _build_jamuna_future_park(parent: Node3D, x: float, z: float) -> void:
	_add_solid_box(parent, Vector3(x, 11.0, z), Vector3(56.0, 22.0, 38.0), mat_glass)
	_add_flat_pad(parent, Vector3(x, 22.4, z), Vector3(58.0, 1.0, 40.0), mat_gold)

func _build_curzon_hall(parent: Node3D, x: float, z: float) -> void:
	_add_solid_box(parent, Vector3(x, 6.5, z), Vector3(44.0, 13.0, 16.0), mat_terracotta)
	for dx in [-14.0, 0.0, 14.0]:
		var dome := MeshInstance3D.new()
		var sph := SphereMesh.new()
		sph.radius = 3.6 if dx == 0.0 else 2.4
		dome.mesh = sph
		dome.material_override = mat_parliament
		dome.position = Vector3(x + dx, 14.2, z)
		parent.add_child(dome)

func _build_old_dhaka_mosque(parent: Node3D, x: float, z: float) -> void:
	_add_solid_box(parent, Vector3(x, 5.5, z), Vector3(26.0, 11.0, 20.0), mat_parliament)
	var dome := MeshInstance3D.new()
	var sph := SphereMesh.new()
	sph.radius = 5.0
	dome.mesh = sph
	dome.material_override = mat_gold
	dome.position = Vector3(x, 12.2, z)
	parent.add_child(dome)
	for side in [-1.0, 1.0]:
		var minaret := MeshInstance3D.new()
		var cyl := CylinderMesh.new()
		cyl.top_radius = 0.7
		cyl.bottom_radius = 1.0
		cyl.height = 24.0
		minaret.mesh = cyl
		minaret.material_override = mat_parliament
		minaret.position = Vector3(x + side * 14.0, 12.0, z + 9.0)
		parent.add_child(minaret)

func _build_buriganga_launches(parent: Node3D, x: float, z: float) -> void:
	for i in range(4):
		var lx: float = x - 60.0 + float(i) * 42.0
		var hull := MeshInstance3D.new()
		var hbox := BoxMesh.new()
		hbox.size = Vector3(24.0, 3.0, 7.5)
		hull.mesh = hbox
		hull.material_override = mat_parliament
		hull.position = Vector3(lx, 1.6, z + 8.0)
		parent.add_child(hull)

		var deck := MeshInstance3D.new()
		var dbox := BoxMesh.new()
		dbox.size = Vector3(18.0, 2.4, 6.2)
		deck.mesh = dbox
		deck.material_override = building_mats[i % building_mats.size()]
		deck.position = Vector3(lx, 4.1, z + 8.0)
		parent.add_child(deck)

func _build_cha_stall(parent: Node3D, x: float, z: float) -> void:
	_add_solid_box(parent, Vector3(x, 1.1, z), Vector3(3.4, 2.2, 2.4), mat_terracotta)
	var awning := MeshInstance3D.new()
	var abox := BoxMesh.new()
	abox.size = Vector3(4.2, 0.18, 3.2)
	awning.mesh = abox
	awning.material_override = mat_gold
	awning.position = Vector3(x, 2.35, z + 0.3)
	awning.rotation.x = 0.18
	parent.add_child(awning)

func _build_city_districts(parent: Node3D, world_data: WorldData) -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 19712026
	var count: int = 0
	for gx in range(-280, 290, 38):
		for gz in range(-290, 320, 42):
			if count >= 115:
				break
			var px: float = float(gx) + rng.randf_range(-6.0, 6.0)
			var pz: float = float(gz) + rng.randf_range(-6.0, 6.0)
			# Keep spawn promenade, roads, and water bodies unobstructed
			if absf(px - 0.0) < 34.0 and absf(pz - 74.0) < 32.0:
				continue
			if _near_road_or_water(px, pz, world_data):
				continue
			if absf(px + 145.0) < 52.0 and absf(pz - 50.0) < 48.0:
				continue

			var w: float = rng.randf_range(12.0, 24.0)
			var d: float = rng.randf_range(12.0, 22.0)
			var h: float = rng.randf_range(11.0, 44.0)
			if px > 80.0 and pz < -60.0:
				h *= 1.35 # Gulshan / Banani / Bashundhara taller skyline
			var mat: StandardMaterial3D = building_mats[rng.randi_range(0, building_mats.size() - 1)]
			_add_solid_box(parent, Vector3(px, h * 0.5, pz), Vector3(w, h, d), mat)
			count += 1

func _build_instanced_trees(parent: Node3D, world_data: WorldData) -> void:
	var rng := RandomNumberGenerator.new()
	rng.seed = 42026
	var positions: Array[Vector3] = []
	for _i in range(220):
		var px: float = rng.randf_range(-300.0, 300.0)
		var pz: float = rng.randf_range(-340.0, 340.0)
		if _near_road_or_water(px, pz, world_data, 10.0):
			continue
		positions.append(Vector3(px, 0.0, pz))

	var trunk_mm := MultiMesh.new()
	trunk_mm.transform_format = MultiMesh.TRANSFORM_3D
	trunk_mm.instance_count = positions.size()
	var t_mesh := CylinderMesh.new()
	t_mesh.top_radius = 0.25
	t_mesh.bottom_radius = 0.35
	t_mesh.height = 4.2
	trunk_mm.mesh = t_mesh

	var crown_mm := MultiMesh.new()
	crown_mm.transform_format = MultiMesh.TRANSFORM_3D
	crown_mm.instance_count = positions.size()
	var c_mesh := SphereMesh.new()
	c_mesh.radius = 2.6
	crown_mm.mesh = c_mesh

	for i in range(positions.size()):
		var p: Vector3 = positions[i]
		var s: float = rng.randf_range(0.85, 1.35)
		trunk_mm.set_instance_transform(i, Transform3D(Basis.IDENTITY.scaled(Vector3(s, s, s)), p + Vector3(0.0, 2.1 * s, 0.0)))
		crown_mm.set_instance_transform(i, Transform3D(Basis.IDENTITY.scaled(Vector3(s, s * 0.85, s)), p + Vector3(0.0, 5.2 * s, 0.0)))

	var trunk_inst := MultiMeshInstance3D.new()
	trunk_inst.multimesh = trunk_mm
	trunk_inst.material_override = mat_bark
	parent.add_child(trunk_inst)

	var crown_inst := MultiMeshInstance3D.new()
	crown_inst.multimesh = crown_mm
	crown_inst.material_override = mat_foliage
	parent.add_child(crown_inst)

func _near_road_or_water(x: float, z: float, world_data: WorldData, pad: float = 16.0) -> bool:
	for rd_var in world_data.roads:
		var rd: Dictionary = rd_var
		if bool(rd.get("elevated", false)):
			continue
		var x1: float = float(rd.get("x1", 0.0))
		var z1: float = float(rd.get("z1", 0.0))
		var x2: float = float(rd.get("x2", 0.0))
		var z2: float = float(rd.get("z2", 0.0))
		var hw: float = float(rd.get("width", 14.0)) * 0.5 + pad
		var ab := Vector2(x2 - x1, z2 - z1)
		var len_sq: float = ab.length_squared()
		if len_sq < 0.001:
			continue
		var t: float = clampf(Vector2(x - x1, z - z1).dot(ab) / len_sq, 0.0, 1.0)
		var closest := Vector2(x1, z1) + ab * t
		if Vector2(x, z).distance_to(closest) < hw:
			return true
	for wb_var in world_data.water_bodies:
		var wb: Dictionary = wb_var
		var wx: float = float(wb.get("x", 0.0))
		var wz: float = float(wb.get("z", 0.0))
		var ww: float = float(wb.get("width", 60.0)) * 0.5 + pad
		var wd: float = float(wb.get("depth", 40.0)) * 0.5 + pad
		if absf(x - wx) < ww and absf(z - wz) < wd:
			return true
	return false
