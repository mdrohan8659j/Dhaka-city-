# Native 3D Engine Migration Plan — REAL DHAKA CITY (Non-WebView APK)

## Why This Plan Exists
The current codebase in this repository is a playable **Three.js + WebGL2 + React + Vite** 3D open-world game. Wrapping it with **Capacitor 7** (already configured in `android/` and `.github/workflows/build-android-apk.yml`) produces a real, installable, offline-capable Android 15 APK (`com.realdhakacity.game`) with hardware-accelerated GPU rendering — **but** it still executes inside Android's Chromium WebView rather than a standalone native C++/Vulkan binary.

If your strict goal is a **true native, non-WebView 3D Android game APK** optimized for **4GB RAM Android 15 Redmi phones**, **Godot 4.3+ (Mobile Vulkan / OpenGL ES 3)** is the best target engine (lighter, free/open-source, smaller APK size, faster CI builds than Unreal Engine 5 or Unity).

| Criteria | Current Three.js + Capacitor APK | Godot 4.3+ Native APK (Recommended) | Unreal Engine 5 Mobile |
| :--- | :--- | :--- | :--- |
| Native non-WebView binary | No (Chromium WebGL2) | Yes (C++ / Vulkan / GLES3) | Yes (C++ / Vulkan) |
| 4GB RAM Redmi performance | Good at Medium/Low | Best (low runtime overhead) | Heavy / thermal throttling |
| Typical APK size (no external ZIP) | ~6–15 MB | ~45–180 MB (400–500 MB max with assets) | 300 MB–1 GB+ |
| Automated GitHub Actions APK build | Ready now | Supported (`godot-export-templates`) | Very difficult / huge runner |
| Reuse existing code & data | 100% immediate | Data tables & story 100% reusable | Full manual rebuild |

---

## Architecture Mapping (Existing Project → Godot 4.3+)

| Existing Web Module | Godot 4.3+ Equivalent | Migration Effort |
| :--- | :--- | :--- |
| `src/game/worldData.ts` (22 Dhaka landmarks, roads, water, vehicles) | `res://data/dhaka_world.json` loaded by `WorldLoader.gd` | Low (direct JSON export) |
| `src/game/missions.ts` (5 story missions + 7-act cinematic script) | `res://data/missions_bn.json` + `CutscenePlayer` (`AnimationPlayer`) | Low |
| `src/game/cityBuilder.ts` (Dhaka map, Parliament, flyover, Hatirjheel, Airport) | Modular `Node3D` scenes + `MultiMeshInstance3D` for trees/buildings + LOD | Medium |
| `src/game/characterBuilder.ts` (Arafat & Rafi articulated rigs) | Rigged GLB characters (`Skeleton3D` + `AnimationTree`) | Medium |
| `src/game/vehicleBuilder.ts` (9 BD vehicles: CNG, bus, rickshaw, sedan, etc.) | `VehicleBody3D` physics scenes with wheel colliders & LOD meshes | Medium |
| `src/game/textures.ts` (procedural PBR CanvasTexture) | Pre-baked ETC2/ASTC compressed `Texture2D` atlases (512–1024px) | Medium |
| `src/game/audio.ts` (Web Audio procedural score & horns) | `AudioStreamPlayer3D` + OGG Vorbis loops | Low |
| `src/components/TouchControls.tsx` + `GameHud.tsx` | Native `CanvasLayer` UI with `TouchScreenButton` & Hind Siliguri TTF font | Low–Medium |
| `src/game/saveSystem.ts` | `user://save_v1.json` (`FileAccess`) + optional Firebase REST sync | Low |

---

## Phase-by-Phase Migration Roadmap

### Phase 1 — Export Data & Configure Godot 4 Android Project
- Export `worldData.ts` and `missions.ts` directly to JSON resources.
- Create `project.godot` configured for:
  - Renderer: **Mobile** (Vulkan with automatic OpenGL ES 3 fallback for older/entry Redmi GPUs)
  - Window Orientation: **Sensor Landscape** (`window/handheld/orientation=6`)
  - Package Name: **`com.realdhakacity.game`**
  - Target SDK: **35 (Android 15)**, Min SDK: **24**, Architecture: **`arm64-v8a`** (keep APK lean)

### Phase 2 — World Streaming & 4GB RAM Memory Budget
- Partition Dhaka City into **150m × 150m spatial chunks** (load nearest 3×3 chunks, unload distant chunks).
- Cap VRAM/RAM usage under **1.6 GB** total so Android 15 never kills the app on a 4GB RAM Redmi device:
  - `MultiMeshInstance3D` for buildings, trees, streetlights, and distant props.
  - ETC2/ASTC texture compression (no uncompressed 4K textures).
  - Single directional shadow map at `1024×1024` (toggleable Low/Medium/High).
  - Maximum 24 active traffic AI vehicles & 30 NPCs within player bubble.

### Phase 3 — Core Gameplay, Characters & Vehicles
- Implement `CharacterBody3D` third-person controller with smooth spring-arm camera and optional first-person view.
- Implement `VehicleBody3D` arcade-realistic physics for all 9 Bangladeshi vehicles (CNG, bus, rickshaw, sedan, motorbike, taxi, truck, ambulance, police).
- Wire the 2 playable protagonists (Arafat Rahman & Rafi Hasan) switching, cha stalls, missions, day/night cycle, and monsoon rain shaders.

### Phase 4 — Cloud Build APK via GitHub Actions (No PC Required)
- Add a GitHub Actions workflow using `barichello/godot-ci` (Godot 4.3 + Android export templates + OpenJDK 17/21 + Android SDK 35).
- Run `godot --headless --export-debug "Android" APK_DOWNLOAD/REAL-DHAKA-CITY-debug.apk`.
- Validate size (> 1 MB), package name (`com.realdhakacity.game`), and upload as a GitHub Release download.
