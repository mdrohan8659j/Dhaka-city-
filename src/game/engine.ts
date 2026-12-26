import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  CameraMode,
  CharacterId,
  GamePhase,
  GameSettings,
  HudSnapshot,
  LobbyPanel,
  SaveState,
  VehicleType,
  WeatherType,
} from './types';
import {
  CHA_STALL_SPOTS,
  CHARACTER_PROFILES,
  SPAWN_POINT,
  VEHICLE_SPECS,
  WORLD_BOUNDS,
  checkCollisionCircle,
  getDistrictAt,
} from './worldData';
import { CINEMATIC_SCENES, CINEMATIC_TOTAL_DURATION, STORY_MISSIONS } from './missions';
import { createDhakaTextures, DhakaTextureAtlas } from './textures';
import { animateCharacterRig, buildCharacterRig, buildNpcMesh, CharacterRig } from './characterBuilder';
import { buildVehicleRig, VehicleRig } from './vehicleBuilder';
import { buildDhakaCity, DhakaCityAssets } from './cityBuilder';
import { buildCinematicProps, CinematicProps } from './cinematicBuilder';
import { DhakaAudioEngine } from './audio';

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onAutoSave: (state: SaveState) => void;
  onPhaseChange: (phase: GamePhase) => void;
}

interface TrafficAgent {
  rig: VehicleRig;
  type: VehicleType;
  axis: 'x' | 'z';
  laneCoord: number;
  dir: 1 | -1;
  pos: number;
  minBound: number;
  maxBound: number;
  speed: number;
  baseSpeed: number;
}

interface NpcAgent {
  mesh: THREE.Group;
  x: number;
  z: number;
  dirX: number;
  dirZ: number;
  speed: number;
  timer: number;
}

export interface MobileInputState {
  moveX: number;
  moveZ: number;
  sprint: boolean;
  throttle: number;
  steer: number;
  brake: boolean;
}

const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _lookTarget = new THREE.Vector3();
const _camPosTarget = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const probeCanvas = document.createElement('canvas');
    const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return false;
  }
}

export class DhakaGameEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private textures!: DhakaTextureAtlas;
  private city!: DhakaCityAssets;
  private cineProps!: CinematicProps;
  private audio = new DhakaAudioEngine();

  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rainLines!: THREE.LineSegments;
  private rainPositions!: Float32Array;
  private fog = new THREE.FogExp2(0xc4d4e0, 0.0022);

  // Actors
  private protagonists!: Record<CharacterId, CharacterRig>;
  private activeCharId: CharacterId = 'arafat';
  private playerVehicleRig!: VehicleRig;
  private playerVehicleType: VehicleType = 'sedan';
  private garagePreviewRig: VehicleRig | null = null;
  private garagePreviewType: VehicleType | null = null;
  private traffic: TrafficAgent[] = [];
  private npcs: NpcAgent[] = [];

  // Runtime state
  private saveState: SaveState;
  private phase: GamePhase = 'title';
  private lobbyPanel: LobbyPanel = 'main';
  private lobbyOrbitAngle = 0.4;
  private garageSpin = 0;

  // Physics & player kinematics
  private playerPos = new THREE.Vector3(SPAWN_POINT.x, 0, SPAWN_POINT.z);
  private playerVelY = 0;
  private playerRotY = SPAWN_POINT.rotY;
  private playerSpeed = 0;
  private onGround = true;

  private vehiclePos = new THREE.Vector3(SPAWN_POINT.x + 8, 0, SPAWN_POINT.z - 2);
  private vehicleRotY = 0;
  private vehicleSpeed = 0;
  private inVehicle = false;
  private headlightsOn = false;
  private cameraMode: CameraMode = 'third_person';
  private camYaw = Math.PI;
  private camPitch = 0.24;
  private camShakeTrauma = 0;
  private hitstopTimer = 0;
  private footstepTimer = 0;

  // Cinematic state
  private cineTime = 0;
  private cineSceneIdx = 0;
  private lightningTimer = 7;
  private lightningFlash = 0;

  // Loop & timing
  private frameId = 0;
  private disposed = false;
  private lastFrameMs = 0;
  private elapsedTime = 0;
  private hudTimer = 0;
  private autoSaveTimer = 0;
  private lastSaveStatus: HudSnapshot['saveStatus'] = 'saved';
  private lastRewardCash = 0;
  private lastCompletedMissionIdx = -1;
  private missionDialogueTimer = 0;
  private activeDialogue: { speaker: string; textBn: string; textEn: string } | null = null;
  private gameTimeHours = 16.4;
  private weather: WeatherType = 'sunny';

  // Input state
  private heldKeys = new Set<string>();
  private draggingCam = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private mobileInput: MobileInputState = {
    moveX: 0,
    moveZ: 0,
    sprint: false,
    throttle: 0,
    steer: 0,
    brake: false,
  };
  private resizeObserver: ResizeObserver | null = null;

  constructor(container: HTMLElement, initialSave: SaveState, callbacks: EngineCallbacks) {
    this.container = container;
    this.saveState = structuredClone(initialSave);
    this.callbacks = callbacks;
    this.isSoftwareGl = detectSoftwareGl();

    this.activeCharId = initialSave.selectedCharacter;
    this.playerVehicleType = initialSave.selectedVehicle;
    this.playerPos.set(initialSave.position.x, initialSave.position.y, initialSave.position.z);
    this.playerRotY = initialSave.rotationY;
    this.vehiclePos.set(initialSave.vehiclePos.x, 0, initialSave.vehiclePos.z);
    this.vehicleRotY = initialSave.vehiclePos.rotY;
    this.gameTimeHours = initialSave.gameTimeHours;
    this.weather = initialSave.settings.weather;
    this.audio.setMuted(initialSave.settings.muted);

    this.initScene();
    this.bindEvents();
    this.applyGraphicsPreset(initialSave.settings.graphics);
    this.updateMissionBeacon();
    this.updateAtmosphereAndWeather(0.016);
    this.updateLobbyCamera(0.016);
    this.renderer.render(this.scene, this.camera);
    this.emitHudSnapshot();

    this.lastFrameMs = performance.now();
    this.scheduleNextFrame();
  }

  private initScene(): void {
    const width = Math.max(this.container.clientWidth, 320);
    const height = Math.max(this.container.clientHeight, 240);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.setAttribute('data-testid', 'dhaka-webgl-canvas');
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x9ec0d9);
    this.scene.fog = this.fog;

    // Mandatory studio environment map for PBR reflections on metal/glass/vehicles
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.3, 1100);
    this.camera.position.set(SPAWN_POINT.x + 12, 6.5, SPAWN_POINT.z + 18);

    // Warm key sun + cool hemisphere sky/ground contrast
    this.hemiLight = new THREE.HemisphereLight(0xaad0ef, 0x5c5346, 0.85);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffe7c2, 2.15);
    this.sunLight.position.set(95, 130, 80);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 380;
    const d = 115;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    // Build procedural PBR texture atlas & full Dhaka City (cap anisotropy on mobile to save GPU bandwidth)
    const isAndroidMobile = /Android/i.test(navigator.userAgent || '');
    const maxAniso = isAndroidMobile
      ? Math.min(this.renderer.capabilities.getMaxAnisotropy(), 4)
      : this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createDhakaTextures(maxAniso);
    this.city = buildDhakaCity(this.textures);
    this.scene.add(this.city.root);

    // Build real-time 3D cinematic sets (Airliner + Cabin + Clouds)
    this.cineProps = buildCinematicProps();
    this.cineProps.airplaneExterior.visible = false;
    this.cineProps.clouds.visible = true;
    this.scene.add(this.cineProps.airplaneExterior, this.cineProps.cabinStage, this.cineProps.clouds);

    // Build two playable protagonists
    this.protagonists = {
      arafat: buildCharacterRig(CHARACTER_PROFILES.arafat, this.textures.contactShadowMap),
      rafi: buildCharacterRig(CHARACTER_PROFILES.rafi, this.textures.contactShadowMap),
    };
    this.protagonists.arafat.root.position.copy(this.playerPos);
    this.protagonists.rafi.root.position.set(this.playerPos.x - 2.2, 0, this.playerPos.z + 1.2);
    this.scene.add(this.protagonists.arafat.root, this.protagonists.rafi.root);

    // Build player's primary vehicle
    this.playerVehicleRig = buildVehicleRig(this.playerVehicleType, this.textures);
    this.playerVehicleRig.root.position.copy(this.vehiclePos);
    this.playerVehicleRig.root.rotation.y = this.vehicleRotY;
    this.scene.add(this.playerVehicleRig.root);

    // Populate authentic Dhaka traffic AI
    this.spawnTraffic();
    this.spawnNpcs();
    this.initRainSystem();

    // Context loss recovery safety
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
    });

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  private spawnTraffic(): void {
    const types: VehicleType[] = ['bus', 'cng', 'cng', 'rickshaw', 'rickshaw', 'sedan', 'taxi', 'motorbike', 'police', 'ambulance', 'truck'];
    const corridors: { axis: 'x' | 'z'; laneCoord: number; min: number; max: number; dir: 1 | -1 }[] = [
      { axis: 'z', laneCoord: -15.5, min: -340, max: 340, dir: 1 },
      { axis: 'z', laneCoord: -24.5, min: -340, max: 340, dir: -1 },
      { axis: 'z', laneCoord: 124.5, min: -290, max: 320, dir: 1 },
      { axis: 'z', laneCoord: 115.5, min: -290, max: 320, dir: -1 },
      { axis: 'z', laneCoord: -190.5, min: -290, max: 310, dir: 1 },
      { axis: 'z', laneCoord: -199.5, min: -290, max: 310, dir: -1 },
      { axis: 'x', laneCoord: 99.5, min: -240, max: 110, dir: 1 },
      { axis: 'x', laneCoord: 90.5, min: -240, max: 110, dir: -1 },
      { axis: 'x', laneCoord: 179.5, min: -190, max: 230, dir: 1 },
      { axis: 'x', laneCoord: 170.5, min: -190, max: 230, dir: -1 },
      { axis: 'x', laneCoord: -115.5, min: -190, max: 210, dir: 1 },
      { axis: 'x', laneCoord: -124.5, min: -190, max: 210, dir: -1 },
      { axis: 'x', laneCoord: 24.2, min: -15, max: 220, dir: 1 },
    ];

    for (let i = 0; i < 26; i++) {
      const cor = corridors[i % corridors.length];
      const vType = types[i % types.length];
      const spec = VEHICLE_SPECS[vType];
      const rig = buildVehicleRig(vType, this.textures);
      const t = (i * 0.37) % 1;
      const pos = cor.min + t * (cor.max - cor.min);
      const baseSpeed = Math.min(spec.maxSpeed * 0.42, 6 + (i % 5) * 2.1);

      if (cor.axis === 'z') {
        rig.root.position.set(cor.laneCoord, 0, pos);
        rig.root.rotation.y = cor.dir === 1 ? 0 : Math.PI;
      } else {
        rig.root.position.set(pos, 0, cor.laneCoord);
        rig.root.rotation.y = cor.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      }
      this.scene.add(rig.root);
      this.traffic.push({
        rig,
        type: vType,
        axis: cor.axis,
        laneCoord: cor.laneCoord,
        dir: cor.dir,
        pos,
        minBound: cor.min,
        maxBound: cor.max,
        speed: baseSpeed,
        baseSpeed,
      });
    }
  }

  private spawnNpcs(): void {
    const sidewalkSpawns = [
      { x: -32, z: 65, dx: 0, dz: 1 },
      { x: -8, z: 50, dx: 0, dz: -1 },
      { x: -32, z: 120, dx: 0, dz: 1 },
      { x: 108, z: 40, dx: 0, dz: 1 },
      { x: 132, z: 190, dx: 0, dz: -1 },
      { x: -120, z: 315, dx: 1, dz: 0 },
      { x: -15, z: 220, dx: 1, dz: 0 },
      { x: 25, z: 165, dx: 0.7, dz: 0.7 },
    ];
    for (let i = 0; i < 34; i++) {
      const sp = sidewalkSpawns[i % sidewalkSpawns.length];
      const mesh = buildNpcMesh(i, this.textures.contactShadowMap);
      const jitterX = (Math.sin(i * 17.3) * 14);
      const jitterZ = (Math.cos(i * 11.7) * 26);
      const x = sp.x + jitterX;
      const z = sp.z + jitterZ;
      mesh.position.set(x, 0, z);
      this.scene.add(mesh);
      this.npcs.push({
        mesh,
        x,
        z,
        dirX: sp.dx,
        dirZ: sp.dz,
        speed: 1.4 + (i % 4) * 0.35,
        timer: 3 + (i % 7),
      });
    }
  }

  private initRainSystem(): void {
    const count = 420;
    this.rainPositions = new Float32Array(count * 6);
    for (let i = 0; i < count; i++) {
      const rx = (Math.random() - 0.5) * 90;
      const ry = Math.random() * 44;
      const rz = (Math.random() - 0.5) * 90;
      this.rainPositions[i * 6 + 0] = rx;
      this.rainPositions[i * 6 + 1] = ry;
      this.rainPositions[i * 6 + 2] = rz;
      this.rainPositions[i * 6 + 3] = rx + 0.15;
      this.rainPositions[i * 6 + 4] = ry - 2.6;
      this.rainPositions[i * 6 + 5] = rz;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xcbe4fa,
      transparent: true,
      opacity: 0.48,
    });
    this.rainLines = new THREE.LineSegments(geo, mat);
    this.rainLines.frustumCulled = false;
    this.rainLines.visible = false;
    this.scene.add(this.rainLines);
  }

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    document.addEventListener('visibilitychange', this.onBlur);

    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);
  }

  private handleResize(): void {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 240);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private onBlur = (): void => {
    this.heldKeys.clear();
    this.draggingCam = false;
    this.mobileInput.moveX = 0;
    this.mobileInput.moveZ = 0;
    this.mobileInput.throttle = 0;
    this.mobileInput.steer = 0;
    this.mobileInput.brake = false;
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.audio.unlock();
    if (this.phase === 'playing' || (this.phase === 'title' && (this.lobbyPanel === 'character' || this.lobbyPanel === 'garage'))) {
      this.draggingCam = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    }
  };

  private onPointerMove = (e: PointerEvent): void => {
    if (!this.draggingCam) return;
    const dx = e.clientX - this.lastPointerX;
    const dy = e.clientY - this.lastPointerY;
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
    const sens = this.saveState.settings.cameraSensitivity;
    if (this.phase === 'title') {
      this.lobbyOrbitAngle -= dx * 0.008 * sens;
    } else if (this.phase === 'playing') {
      this.camYaw -= dx * 0.0055 * sens;
      this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.004 * sens, -0.1, 0.72);
    }
  };

  private onPointerUp = (): void => {
    this.draggingCam = false;
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    this.audio.unlock();
    const code = e.code;

    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      if (this.phase === 'playing') e.preventDefault();
    }

    if (this.phase === 'title' && (code === 'Enter' || code === 'Space') && this.lobbyPanel === 'main') {
      e.preventDefault();
      this.handleStartPress(false);
      return;
    }

    if (this.phase === 'cinematic' && (code === 'Escape' || code === 'Space')) {
      e.preventDefault();
      this.skipCinematic();
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing') {
        this.setPhase('paused');
        this.triggerSave();
      } else if (this.phase === 'paused') {
        this.setPhase('playing');
      }
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    if (this.phase !== 'playing') return;

    this.heldKeys.add(code);

    if (!e.repeat) {
      if (code === 'KeyF') this.tryToggleVehicle();
      else if (code === 'KeyC') this.switchCharacter();
      else if (code === 'KeyE') this.tryInteract();
      else if (code === 'KeyV') this.cycleCameraMode();
      else if (code === 'KeyL') this.toggleHeadlights();
      else if (code === 'KeyH') this.honkHorn();
      else if (code === 'Space' && !this.inVehicle && this.onGround) {
        this.playerVelY = 7.4;
        this.onGround = false;
        this.audio.playImpact(0.08, 160, 80);
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.heldKeys.delete(e.code);
  };

  // --- PUBLIC API FOR REACT SHELL & TOUCH CONTROLS ---

  public setLobbyPanel(panel: LobbyPanel): void {
    this.audio.unlock();
    this.audio.playChime('ui');
    this.lobbyPanel = panel;
    if (panel === 'garage') {
      this.ensureGaragePreview(this.playerVehicleType);
    } else if (this.garagePreviewRig) {
      this.scene.remove(this.garagePreviewRig.root);
      this.garagePreviewRig = null;
      this.garagePreviewType = null;
    }
  }

  public setMobileInput(partial: Partial<MobileInputState>): void {
    this.audio.unlock();
    Object.assign(this.mobileInput, partial);
  }

  public adjustCameraByTouch(dx: number, dy: number): void {
    const sens = this.saveState.settings.cameraSensitivity;
    this.camYaw -= dx * 0.008 * sens;
    this.camPitch = THREE.MathUtils.clamp(this.camPitch + dy * 0.006 * sens, -0.1, 0.72);
  }

  public handleStartPress(forceAutostart = false): void {
    if (!forceAutostart) {
      this.audio.unlock();
      this.audio.playChime('ui');
    }
    if (this.garagePreviewRig) {
      this.scene.remove(this.garagePreviewRig.root);
      this.garagePreviewRig = null;
    }
    this.lobbyPanel = 'main';
    this.heldKeys.clear();
    if (forceAutostart || this.saveState.cinematicCompleted) {
      this.enterGameplay();
      this.updateGameplayCamera(1.0);
      this.renderer.render(this.scene, this.camera);
    } else {
      this.startCinematic();
    }
  }

  public startNewGame(freshSave: SaveState): void {
    this.audio.unlock();
    this.loadSaveIntoRuntime(freshSave);
    this.startCinematic();
  }

  public replayCinematic(): void {
    this.audio.unlock();
    this.startCinematic();
  }

  public startCinematic(): void {
    this.cineTime = 0;
    this.cineSceneIdx = 0;
    this.audio.setCinematicMode(true);
    this.cineProps.cabinStage.visible = true;
    this.cineProps.airplaneExterior.visible = false;
    this.city.root.visible = false;
    this.setPhase('cinematic');
  }

  public skipCinematic(): void {
    this.audio.setCinematicMode(false);
    this.cineProps.cabinStage.visible = false;
    this.cineProps.airplaneExterior.visible = false;
    this.city.root.visible = true;
    this.saveState.cinematicCompleted = true;
    this.enterGameplay();
    this.triggerSave();
  }

  private enterGameplay(): void {
    this.audio.setCinematicMode(false);
    this.cineProps.cabinStage.visible = false;
    this.cineProps.airplaneExterior.visible = false;
    this.city.root.visible = true;
    this.protagonists[this.activeCharId].root.visible = !this.inVehicle;
    const other: CharacterId = this.activeCharId === 'arafat' ? 'rafi' : 'arafat';
    this.protagonists[other].root.visible = true;
    this.heldKeys.clear();
    this.camYaw = this.playerRotY + Math.PI;
    this.setPhase('playing');
  }

  public setPhase(next: GamePhase): void {
    this.phase = next;
    document.body.dataset.state = next === 'cinematic' ? 'playing' : next === 'mission_complete' ? 'playing' : next;
    this.callbacks.onPhaseChange(next);
    this.emitHudSnapshot();
  }

  public resumeGame(): void {
    this.audio.playChime('ui');
    this.setPhase('playing');
  }

  public returnToTitle(): void {
    this.audio.setCinematicMode(false);
    this.audio.playChime('ui');
    this.cineProps.cabinStage.visible = false;
    this.cineProps.airplaneExterior.visible = false;
    this.city.root.visible = true;
    this.inVehicle = false;
    this.triggerSave();
    this.setPhase('title');
  }

  public selectCharacter(id: CharacterId): void {
    this.activeCharId = id;
    this.saveState.selectedCharacter = id;
    this.audio.playChime('ui');
    this.triggerSave();
    this.emitHudSnapshot();
  }

  public switchCharacter(): void {
    const next: CharacterId = this.activeCharId === 'arafat' ? 'rafi' : 'arafat';
    this.activeCharId = next;
    this.saveState.selectedCharacter = next;
    this.audio.playChime('ui');
    this.activeDialogue = {
      speaker: CHARACTER_PROFILES[next].nameEn,
      textBn: next === 'arafat' ? 'আমি আছি, ভাই। চলো এগিয়ে যাই।' : 'এবার আমার পালা! গাড়িটা দাও।',
      textEn: next === 'arafat' ? 'I’ve got this, brother. Moving ahead.' : 'My turn now! Hand me the keys.',
    };
    this.missionDialogueTimer = 3.2;
    this.triggerSave();
    this.emitHudSnapshot();
  }

  public selectGarageVehicle(type: VehicleType): void {
    this.playerVehicleType = type;
    this.saveState.selectedVehicle = type;
    this.scene.remove(this.playerVehicleRig.root);
    this.playerVehicleRig = buildVehicleRig(type, this.textures);
    this.playerVehicleRig.root.position.copy(this.vehiclePos);
    this.playerVehicleRig.root.rotation.y = this.vehicleRotY;
    this.scene.add(this.playerVehicleRig.root);
    if (this.lobbyPanel === 'garage') {
      this.ensureGaragePreview(type);
    }
    this.audio.playChime('ui');
    this.triggerSave();
    this.emitHudSnapshot();
  }

  private ensureGaragePreview(type: VehicleType): void {
    if (this.garagePreviewType === type && this.garagePreviewRig) return;
    if (this.garagePreviewRig) this.scene.remove(this.garagePreviewRig.root);
    this.garagePreviewRig = buildVehicleRig(type, this.textures);
    this.garagePreviewType = type;
    this.garagePreviewRig.root.position.set(SPAWN_POINT.x, 0, SPAWN_POINT.z - 6);
    this.scene.add(this.garagePreviewRig.root);
  }

  public applySettings(settings: GameSettings): void {
    this.saveState.settings = { ...settings };
    this.weather = settings.weather;
    this.audio.setMuted(settings.muted);
    this.applyGraphicsPreset(settings.graphics);
    this.triggerSave();
    this.emitHudSnapshot();
  }

  public applyGraphicsPreset(preset: GameSettings['graphics']): void {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.camera.far = 650;
      this.camera.updateProjectionMatrix();
      return;
    }
    const dpr = window.devicePixelRatio || 1;
    if (preset === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.camera.far = 650;
    } else if (preset === 'medium') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.15));
      this.renderer.shadowMap.enabled = true;
      this.camera.far = 850;
    } else if (preset === 'high') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.65));
      this.renderer.shadowMap.enabled = true;
      this.camera.far = 1100;
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 2));
      this.renderer.shadowMap.enabled = true;
      this.camera.far = 1250;
    }
    this.camera.updateProjectionMatrix();
  }

  public setTimeOfDay(hours: number): void {
    this.gameTimeHours = ((hours % 24) + 24) % 24;
    this.saveState.gameTimeHours = this.gameTimeHours;
    this.emitHudSnapshot();
  }

  public cycleWeather(): void {
    const order: WeatherType[] = ['sunny', 'cloudy', 'light_rain', 'heavy_rain', 'thunderstorm', 'fog'];
    const idx = (order.indexOf(this.weather) + 1) % order.length;
    this.weather = order[idx];
    this.saveState.weather = this.weather;
    this.saveState.settings.weather = this.weather;
    this.audio.playChime('ui');
    this.emitHudSnapshot();
  }

  public toggleMute(): void {
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    this.saveState.settings.muted = next;
    this.emitHudSnapshot();
  }

  public toggleHeadlights(): void {
    this.headlightsOn = !this.headlightsOn;
    this.audio.playChime('ui');
  }

  public cycleCameraMode(): void {
    const order: CameraMode[] = ['third_person', 'close', 'first_person'];
    this.cameraMode = order[(order.indexOf(this.cameraMode) + 1) % order.length];
    this.audio.playChime('ui');
    this.emitHudSnapshot();
  }

  public honkHorn(): void {
    const spec = VEHICLE_SPECS[this.playerVehicleType];
    this.audio.playHorn(spec.hornType, spec.hornFreq, 0.22);
    this.camShakeTrauma = Math.min(0.18, this.camShakeTrauma + 0.08);
  }

  public tryToggleVehicle(): void {
    if (this.inVehicle) {
      this.inVehicle = false;
      this.vehicleSpeed = 0;
      const sideX = Math.cos(this.vehicleRotY) * -2.6;
      const sideZ = -Math.sin(this.vehicleRotY) * -2.6;
      this.playerPos.set(this.vehiclePos.x + sideX, 0, this.vehiclePos.z + sideZ);
      this.protagonists[this.activeCharId].root.visible = true;
      this.audio.playImpact(0.1, 140, 60);
      this.triggerSave();
      this.emitHudSnapshot();
      return;
    }
    const dist = this.playerPos.distanceTo(this.vehiclePos);
    if (dist <= 6.2) {
      this.inVehicle = true;
      this.protagonists[this.activeCharId].root.visible = false;
      this.camYaw = this.vehicleRotY;
      this.audio.playImpact(0.12, 110, 50);
      this.triggerSave();
      this.emitHudSnapshot();
    } else {
      // Summon player's garage vehicle nearby if far away so driving is always accessible!
      this.vehiclePos.set(this.playerPos.x + 4.5, 0, this.playerPos.z + 2.5);
      this.vehicleRotY = this.playerRotY;
      this.playerVehicleRig.root.position.copy(this.vehiclePos);
      this.playerVehicleRig.root.rotation.y = this.vehicleRotY;
      this.inVehicle = true;
      this.protagonists[this.activeCharId].root.visible = false;
      this.audio.playChime('ui');
      this.emitHudSnapshot();
    }
  }

  public tryInteract(): void {
    // Check Cha Stall interaction
    for (const s of CHA_STALL_SPOTS) {
      if (Math.hypot(this.playerPos.x - s.x, this.playerPos.z - s.z) < 7.5) {
        if (this.saveState.money >= 30) {
          this.saveState.money -= 30;
          this.saveState.health = Math.min(100, this.saveState.health + 25);
          this.saveState.stamina = 100;
          this.audio.playChime('cash');
          this.activeDialogue = {
            speaker: s.labelEn,
            textBn: 'গরম মসলা চা প্রস্তুত! স্বাস্থ্য ও শক্তি বেড়েছে (+২৫)।',
            textEn: 'Fresh hot masala cha! Health & Stamina restored (+25).',
          };
          this.missionDialogueTimer = 3.5;
          this.triggerSave();
          this.emitHudSnapshot();
        }
        return;
      }
    }
    this.checkMissionCompletion(true);
  }

  public triggerJump(): void {
    if (!this.inVehicle && this.onGround) {
      this.playerVelY = 7.4;
      this.onGround = false;
      this.audio.playImpact(0.08, 160, 80);
    }
  }

  public fastTravelToLandmark(x: number, z: number): void {
    this.playerPos.set(x, 0, z + 6);
    this.vehiclePos.set(x + 5, 0, z + 6);
    this.playerVehicleRig.root.position.copy(this.vehiclePos);
    this.protagonists[this.activeCharId].root.position.copy(this.playerPos);
    this.vehicleSpeed = 0;
    this.audio.playChime('ui');
    this.triggerSave();
    this.emitHudSnapshot();
  }

  public loadSaveIntoRuntime(s: SaveState): void {
    this.saveState = structuredClone(s);
    this.activeCharId = s.selectedCharacter;
    this.playerPos.set(s.position.x, s.position.y, s.position.z);
    this.playerRotY = s.rotationY;
    this.vehiclePos.set(s.vehiclePos.x, 0, s.vehiclePos.z);
    this.vehicleRotY = s.vehiclePos.rotY;
    this.gameTimeHours = s.gameTimeHours;
    this.weather = s.weather;
    this.audio.setMuted(s.settings.muted);
    this.selectGarageVehicle(s.selectedVehicle);
    this.updateMissionBeacon();
    this.emitHudSnapshot();
  }

  public setSaveStatus(status: HudSnapshot['saveStatus']): void {
    this.lastSaveStatus = status;
    this.emitHudSnapshot();
  }

  public getCurrentSaveState(): SaveState {
    return {
      ...structuredClone(this.saveState),
      selectedCharacter: this.activeCharId,
      selectedVehicle: this.playerVehicleType,
      position: { x: this.playerPos.x, y: 0, z: this.playerPos.z },
      rotationY: this.playerRotY,
      inVehicleType: this.inVehicle ? this.playerVehicleType : null,
      vehiclePos: { x: this.vehiclePos.x, z: this.vehiclePos.z, rotY: this.vehicleRotY, health: 100 },
      gameTimeHours: this.gameTimeHours,
      weather: this.weather,
      savedAtIso: new Date().toISOString(),
    };
  }

  public triggerSave(): void {
    const snap = this.getCurrentSaveState();
    this.saveState = snap;
    this.lastSaveStatus = 'saved';
    this.callbacks.onAutoSave(snap);
  }

  // --- SIMULATION LOOP ---

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (state === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 85);
    }
  }

  private tick(): void {
    if (this.disposed) return;
    const nowMs = performance.now();
    const rawDt = (nowMs - this.lastFrameMs) / 1000;
    this.lastFrameMs = nowMs;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
    this.elapsedTime += dt;

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
    } else {
      this.updateSimulation(dt);
    }

    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private updateSimulation(dt: number): void {
    // Advance 24h Dhaka day/night cycle gently
    if (this.phase === 'playing' && !this.saveState.settings.timePaused) {
      this.gameTimeHours = (this.gameTimeHours + dt * 0.028) % 24;
    }

    this.updateAtmosphereAndWeather(dt);
    this.updateCityAmbientMotion(dt);

    if (this.phase === 'title') {
      this.updateLobbyCamera(dt);
    } else if (this.phase === 'cinematic') {
      this.updateCinematic(dt);
    } else if (this.phase === 'playing') {
      this.updateGameplay(dt);
      this.autoSaveTimer += dt;
      if (this.autoSaveTimer >= 12) {
        this.autoSaveTimer = 0;
        this.triggerSave();
      }
    }

    // Audio continuous update
    const speedRatio = this.inVehicle
      ? Math.min(1, Math.abs(this.vehicleSpeed) / VEHICLE_SPECS[this.playerVehicleType].maxSpeed)
      : 0;
    this.audio.update(dt, this.inVehicle && this.phase === 'playing', speedRatio, this.weather, this.cineSceneIdx);

    // Throttled HUD updates (~9 Hz max, zero React spam)
    this.hudTimer += dt;
    if (this.hudTimer >= 0.11) {
      this.hudTimer = 0;
      this.emitHudSnapshot();
    }
  }

  private updateAtmosphereAndWeather(dt: number): void {
    const h = this.gameTimeHours;
    // Solar elevation curve: sunrise 6:00, noon 12:30, sunset 18:15
    const sunAngle = ((h - 6) / 12) * Math.PI;
    const elev = Math.sin(sunAngle);
    const isNight = elev < -0.05;
    const isDusk = elev >= -0.05 && elev < 0.25;

    // Sky & fog colors calibrated for realistic Dhaka warmth/haze
    const skyDay = new THREE.Color(0x9bc0dc);
    const skyGolden = new THREE.Color(0xe59f67);
    const skyNight = new THREE.Color(0x0d1522);
    const skyStorm = new THREE.Color(0x2d3748);

    const targetSky = isNight
      ? skyNight
      : isDusk
      ? skyGolden.clone().lerp(skyDay, THREE.MathUtils.clamp((elev + 0.05) / 0.3, 0, 1))
      : skyDay;

    if (this.weather === 'cloudy' || this.weather === 'light_rain') targetSky.lerp(new THREE.Color(0x718096), 0.45);
    if (this.weather === 'heavy_rain' || this.weather === 'thunderstorm') targetSky.lerp(skyStorm, 0.72);
    if (this.weather === 'fog') targetSky.lerp(new THREE.Color(0xb8c2c8), 0.65);

    // Lightning flash during thunderstorms
    if (this.weather === 'thunderstorm' && this.phase === 'playing') {
      this.lightningTimer -= dt;
      if (this.lightningTimer <= 0) {
        this.lightningTimer = 6 + Math.random() * 8;
        this.lightningFlash = 1.0;
        this.audio.playThunder();
      }
    }
    this.lightningFlash = Math.max(0, this.lightningFlash - dt * 3.8);
    if (this.lightningFlash > 0.01) targetSky.lerp(new THREE.Color(0xe2e8f0), this.lightningFlash * 0.7);

    (this.scene.background as THREE.Color).lerp(targetSky, 0.08);
    this.fog.color.copy(this.scene.background as THREE.Color);
    const targetFog =
      this.weather === 'fog' ? 0.0085 : this.weather === 'heavy_rain' || this.weather === 'thunderstorm' ? 0.0046 : 0.0022;
    this.fog.density = THREE.MathUtils.lerp(this.fog.density, targetFog, 0.05);

    // Sun position follows player tightly for sharp shadow map
    const sunAnchor = this.inVehicle ? this.vehiclePos : this.playerPos;
    this.sunLight.position.set(
      sunAnchor.x + Math.cos(sunAngle) * 140,
      Math.max(22, Math.sin(sunAngle) * 155),
      sunAnchor.z + 75
    );
    this.sunLight.target.position.copy(sunAnchor);

    const sunColor = isNight ? 0x6082b6 : isDusk ? 0xffb36c : 0xffe8c2;
    this.sunLight.color.setHex(sunColor);
    this.sunLight.intensity = isNight
      ? 0.55 + this.lightningFlash * 2.5
      : (this.weather === 'heavy_rain' ? 0.95 : 2.15) + this.lightningFlash * 1.4;
    this.hemiLight.intensity = isNight ? 0.42 : 0.82;

    // Night streetlamps & glowing building windows
    const lampGlow = isNight ? 2.4 : isDusk ? 1.35 : 0.15;
    this.city.lampBulbMat.emissiveIntensity = lampGlow;
    const winGlow = isNight ? 0.65 : isDusk ? 0.35 : 0.0;
    for (const wm of this.city.buildingWindowMats) {
      wm.emissive.setHex(0xffd280);
      wm.emissiveIntensity = winGlow;
    }

    // Wet asphalt reflection during rain!
    const wet = this.weather === 'light_rain' || this.weather === 'heavy_rain' || this.weather === 'thunderstorm';
    for (const rm of this.city.roadMaterials) {
      rm.roughness = THREE.MathUtils.lerp(rm.roughness, wet ? 0.24 : 0.86, 0.04);
      rm.metalness = THREE.MathUtils.lerp(rm.metalness, wet ? 0.36 : 0.04, 0.04);
    }

    // Rain particle streaks
    this.rainLines.visible = wet && this.phase !== 'cinematic';
    if (this.rainLines.visible) {
      const fallSpeed = this.weather === 'light_rain' ? 28 : 48;
      const anchor = this.inVehicle ? this.vehiclePos : this.playerPos;
      for (let i = 0; i < this.rainPositions.length; i += 6) {
        let y = this.rainPositions[i + 1] - fallSpeed * dt;
        if (y < 0) y = 42 + Math.random() * 6;
        this.rainPositions[i + 1] = y;
        this.rainPositions[i + 4] = y - 2.6;
      }
      this.rainLines.position.set(anchor.x, 0, anchor.z);
      (this.rainLines.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // Vehicle headlights & police/ambulance flashing beacons
    const lightsActive = isNight || isDusk || this.headlightsOn || wet;
    this.playerVehicleRig.headlights.forEach((h) => {
      (h.material as THREE.MeshStandardMaterial).emissiveIntensity = lightsActive ? 2.8 : 0.35;
    });
    if (this.playerVehicleRig.beaconLeft && this.playerVehicleRig.beaconRight) {
      const flash = Math.sin(this.elapsedTime * 12) > 0;
      (this.playerVehicleRig.beaconLeft.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 3.2 : 0.2;
      (this.playerVehicleRig.beaconRight.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 0.2 : 3.2;
    }
  }

  private updateCityAmbientMotion(dt: number): void {
    // Traffic AI movement with lane wrapping & simple spacing yield
    for (let i = 0; i < this.traffic.length; i++) {
      const t = this.traffic[i];
      let blocked = false;
      // Avoid hitting player vehicle/character
      const tx = t.rig.root.position.x;
      const tz = t.rig.root.position.z;
      const px = this.inVehicle ? this.vehiclePos.x : this.playerPos.x;
      const pz = this.inVehicle ? this.vehiclePos.z : this.playerPos.z;
      const dxp = px - tx;
      const dzp = pz - tz;
      const distP = Math.hypot(dxp, dzp);
      if (distP < 12) {
        const ahead = t.axis === 'z' ? dzp * t.dir > 0 && Math.abs(dxp) < 3.6 : dxp * t.dir > 0 && Math.abs(dzp) < 3.6;
        if (ahead) blocked = true;
      }

      const targetSpeed = blocked ? 0 : t.baseSpeed;
      t.speed = THREE.MathUtils.damp(t.speed, targetSpeed, 5, dt);
      t.pos += t.speed * t.dir * dt;
      if (t.dir === 1 && t.pos > t.maxBound) t.pos = t.minBound;
      if (t.dir === -1 && t.pos < t.minBound) t.pos = t.maxBound;

      if (t.axis === 'z') {
        t.rig.root.position.set(t.laneCoord, 0, t.pos);
      } else {
        t.rig.root.position.set(t.pos, 0, t.laneCoord);
      }
      t.rig.wheels.forEach((w) => {
        w.rotation.x += t.speed * dt * 1.9;
      });
      if (t.rig.beaconLeft && t.rig.beaconRight) {
        const flash = Math.sin(this.elapsedTime * 10 + i) > 0;
        (t.rig.beaconLeft.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 2.5 : 0.2;
        (t.rig.beaconRight.material as THREE.MeshStandardMaterial).emissiveIntensity = flash ? 0.2 : 2.5;
      }
    }

    // Buriganga river launch boats
    for (const b of this.city.boats) {
      b.mesh.position.x += b.speed * b.dir * dt;
      if (b.dir === 1 && b.mesh.position.x > 360) b.mesh.position.x = -360;
      if (b.dir === -1 && b.mesh.position.x < -360) b.mesh.position.x = 360;
      b.mesh.position.y = 0.05 + Math.sin(this.elapsedTime * 1.6 + b.z) * 0.14;
    }

    // Ambient Bangladeshi pedestrians
    for (const n of this.npcs) {
      n.timer -= dt;
      if (n.timer <= 0) {
        n.timer = 4 + Math.random() * 5;
        n.dirX = -n.dirX;
        n.dirZ = -n.dirZ;
      }
      n.x += n.dirX * n.speed * dt;
      n.z += n.dirZ * n.speed * dt;
      n.mesh.position.set(n.x, 0, n.z);
      n.mesh.rotation.y = Math.atan2(n.dirX, n.dirZ);
    }

    // Mission beacon pulse rotation
    this.city.missionBeacon.rotation.y += dt * 1.3;
    this.city.missionBeacon.position.y = Math.sin(this.elapsedTime * 3) * 0.25;
  }

  private updateLobbyCamera(dt: number): void {
    const active = this.protagonists[this.activeCharId];
    const otherId: CharacterId = this.activeCharId === 'arafat' ? 'rafi' : 'arafat';
    const other = this.protagonists[otherId];

    // Stage both brothers heroically in front of the Dhaka skyline
    active.root.visible = true;
    other.root.visible = true;
    active.root.position.set(SPAWN_POINT.x, 0, SPAWN_POINT.z);
    active.root.rotation.y = 0.25;
    other.root.position.set(SPAWN_POINT.x - 1.65, 0, SPAWN_POINT.z - 0.65);
    other.root.rotation.y = 0.12;
    animateCharacterRig(active, dt, 0, false, false, this.elapsedTime);
    animateCharacterRig(other, dt, 0, false, false, this.elapsedTime + 1.4);

    if (this.lobbyPanel === 'character') {
      if (!this.draggingCam) this.lobbyOrbitAngle += dt * 0.2;
      _camPosTarget.set(
        SPAWN_POINT.x + Math.sin(this.lobbyOrbitAngle) * 4.2,
        1.75,
        SPAWN_POINT.z + Math.cos(this.lobbyOrbitAngle) * 4.2
      );
      _lookTarget.set(SPAWN_POINT.x, 1.25, SPAWN_POINT.z);
    } else if (this.lobbyPanel === 'garage' && this.garagePreviewRig) {
      this.garageSpin += dt * 0.45;
      this.garagePreviewRig.root.rotation.y = this.garageSpin;
      _camPosTarget.set(SPAWN_POINT.x + 7.2, 3.2, SPAWN_POINT.z + 2.2);
      _lookTarget.set(SPAWN_POINT.x, 1.0, SPAWN_POINT.z - 6);
    } else {
      // Main title cinematic slow pan showing brothers + Dhaka horizon + parked vehicle
      this.lobbyOrbitAngle += dt * 0.12;
      const ox = Math.sin(this.lobbyOrbitAngle) * 3.8;
      _camPosTarget.set(SPAWN_POINT.x + ox + 4.8, 3.1, SPAWN_POINT.z + 8.6);
      _lookTarget.set(SPAWN_POINT.x - 1.2, 1.45, SPAWN_POINT.z - 1.5);
    }
    this.camera.position.lerp(_camPosTarget, 1 - Math.exp(-3.5 * dt));
    this.camera.lookAt(_lookTarget);
  }

  private updateCinematic(dt: number): void {
    this.cineTime += dt;
    if (this.cineTime >= CINEMATIC_TOTAL_DURATION) {
      this.skipCinematic();
      return;
    }

    const sceneDef =
      CINEMATIC_SCENES.find((s) => this.cineTime >= s.startT && this.cineTime < s.endT) ||
      CINEMATIC_SCENES[CINEMATIC_SCENES.length - 1];
    this.cineSceneIdx = sceneDef.id;
    const localT = (this.cineTime - sceneDef.startT) / (sceneDef.endT - sceneDef.startT);

    // Cloud drift
    this.cineProps.clouds.children.forEach((cg, idx) => {
      cg.position.x += (idx % 2 === 0 ? 1 : -1) * dt * 2.4;
    });

    if (sceneDef.id === 0) {
      // SCENE 1: Inside Airplane Cabin — Arafat & Rafi speaking in Bengali
      this.cineProps.cabinStage.visible = true;
      this.cineProps.airplaneExterior.visible = false;
      this.city.root.visible = false;
      this.protagonists.arafat.root.visible = true;
      this.protagonists.rafi.root.visible = true;
      this.protagonists.arafat.root.position.set(1.55, 259.0, -0.05);
      this.protagonists.rafi.root.position.set(-1.55, 259.0, -0.05);
      this.protagonists.arafat.root.rotation.y = -0.25;
      this.protagonists.rafi.root.rotation.y = 0.25;
      animateCharacterRig(this.protagonists.arafat, dt, 0, true, true, this.elapsedTime);
      animateCharacterRig(this.protagonists.rafi, dt, 0, true, true, this.elapsedTime + 0.5);

      this.cineProps.cabinWindowClouds.position.z = (this.cineTime * 8) % 6 - 3;
      this.camera.position.set(Math.sin(localT * Math.PI) * 0.7, 260.45, 3.3 - localT * 1.1);
      this.camera.lookAt(0, 260.12, -0.4);
    } else if (sceneDef.id === 1) {
      // SCENE 2: Exterior Airplane soaring above Dhaka clouds!
      this.cineProps.cabinStage.visible = false;
      this.cineProps.airplaneExterior.visible = true;
      this.city.root.visible = true;
      this.protagonists.arafat.root.visible = false;
      this.protagonists.rafi.root.visible = false;
      const pz = -260 - (1 - localT) * 160;
      const py = 112 - localT * 24;
      this.cineProps.airplaneExterior.position.set(Math.sin(localT * 2) * 14, py, pz);
      this.cineProps.airplaneExterior.rotation.z = Math.sin(localT * 3) * 0.08;
      this.cineProps.airplaneExterior.rotation.x = 0.08;
      this.camera.position.set(
        this.cineProps.airplaneExterior.position.x + 28,
        py + 8,
        pz + 34
      );
      this.camera.lookAt(this.cineProps.airplaneExterior.position);
    } else if (sceneDef.id === 2) {
      // SCENE 3: Full Dhaka City Cinematic Aerial Tour (Parliament -> Hatirjheel -> Shapla -> Old Dhaka!)
      this.cineProps.cabinStage.visible = false;
      this.cineProps.airplaneExterior.visible = false;
      this.city.root.visible = true;
      const waypoints = [
        { p: [-105, 52, 118], l: [-145, 16, 40] }, // National Parliament
        { p: [185, 42, 85], l: [120, 8, 20] },     // Hatirjheel Bridge
        { p: [190, 44, 265], l: [140, 8, 215] },   // Shapla Chattar
        { p: [45, 48, 435], l: [10, 6, 330] },     // Sadarghat & Old Dhaka
      ];
      const seg = Math.min(waypoints.length - 1, Math.floor(localT * waypoints.length));
      const subT = (localT * waypoints.length) % 1;
      const nextSeg = Math.min(waypoints.length - 1, seg + 1);
      this.camera.position.set(
        THREE.MathUtils.lerp(waypoints[seg].p[0], waypoints[nextSeg].p[0], subT),
        THREE.MathUtils.lerp(waypoints[seg].p[1], waypoints[nextSeg].p[1], subT),
        THREE.MathUtils.lerp(waypoints[seg].p[2], waypoints[nextSeg].p[2], subT)
      );
      this.camera.lookAt(
        THREE.MathUtils.lerp(waypoints[seg].l[0], waypoints[nextSeg].l[0], subT),
        THREE.MathUtils.lerp(waypoints[seg].l[1], waypoints[nextSeg].l[1], subT),
        THREE.MathUtils.lerp(waypoints[seg].l[2], waypoints[nextSeg].l[2], subT)
      );
    } else if (sceneDef.id === 3) {
      // SCENE 4: Dramatic Tamil action-family slow-motion Hero Introduction!
      this.protagonists.arafat.root.visible = true;
      this.protagonists.rafi.root.visible = true;
      const walkZ = SPAWN_POINT.z - 12 + localT * 10;
      this.protagonists.arafat.root.position.set(SPAWN_POINT.x - 0.9, 0, walkZ);
      this.protagonists.rafi.root.position.set(SPAWN_POINT.x + 0.95, 0, walkZ - 0.5);
      this.protagonists.arafat.root.rotation.y = 0;
      this.protagonists.rafi.root.rotation.y = 0;
      animateCharacterRig(this.protagonists.arafat, dt, 1.35, localT < 0.5, false, this.elapsedTime);
      animateCharacterRig(this.protagonists.rafi, dt, 1.35, localT >= 0.5, false, this.elapsedTime);

      const angle = (localT - 0.5) * 1.1;
      this.camera.position.set(
        SPAWN_POINT.x + Math.sin(angle) * 6.5,
        1.45 + (1 - localT) * 0.4,
        walkZ + Math.cos(angle) * 6.5
      );
      this.camera.lookAt(SPAWN_POINT.x, 1.35, walkZ);
    } else if (sceneDef.id === 4) {
      // SCENE 5: Airport Runway Landing
      this.cineProps.airplaneExterior.visible = true;
      const landX = -65 + localT * 88;
      const landY = Math.max(3.1, (1 - localT) * 32);
      this.cineProps.airplaneExterior.position.set(landX, landY, -448);
      this.cineProps.airplaneExterior.rotation.set(0, Math.PI / 2, 0);
      this.camera.position.set(landX - 18, landY + 6, -408);
      this.camera.lookAt(landX, landY, -448);
    } else if (sceneDef.id === 5) {
      // SCENE 6: Journey Through Dhaka Traffic
      this.cineProps.airplaneExterior.visible = false;
      const carZ = -210 + localT * 270;
      this.playerVehicleRig.root.position.set(-15.5, 0, carZ);
      this.playerVehicleRig.root.rotation.y = 0;
      this.playerVehicleRig.wheels.forEach((w) => (w.rotation.x += dt * 14));
      this.camera.position.set(-8.5, 3.2, carZ - 10.5);
      this.camera.lookAt(-15.5, 1.4, carZ + 8);
    } else {
      // SCENE 7: Final Hero Moment — smooth transition to gameplay shoulder cam!
      this.playerVehicleRig.root.position.copy(this.vehiclePos);
      this.playerVehicleRig.root.rotation.y = this.vehicleRotY;
      this.protagonists[this.activeCharId].root.visible = true;
      this.protagonists[this.activeCharId].root.position.copy(this.playerPos);
      this.protagonists[this.activeCharId].root.rotation.y = this.playerRotY;
      animateCharacterRig(this.protagonists[this.activeCharId], dt, 0, false, false, this.elapsedTime);

      const backDist = 5.5 + localT * 2.2;
      this.camera.position.set(
        this.playerPos.x - Math.sin(this.playerRotY) * backDist + (1 - localT) * 3,
        2.8 + (1 - localT) * 1.4,
        this.playerPos.z - Math.cos(this.playerRotY) * backDist
      );
      this.camera.lookAt(this.playerPos.x, 1.5, this.playerPos.z);
    }
  }

  private updateGameplay(dt: number): void {
    if (this.missionDialogueTimer > 0) {
      this.missionDialogueTimer -= dt;
      if (this.missionDialogueTimer <= 0) this.activeDialogue = null;
    }

    const forwardInput =
      (this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp') ? 1 : 0) -
      (this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown') ? 1 : 0) -
      this.mobileInput.moveZ;
    const rightInput =
      (this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight') ? 1 : 0) -
      (this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft') ? 1 : 0) +
      this.mobileInput.moveX;

    if (this.inVehicle) {
      this.updateVehicleControl(dt, forwardInput, rightInput);
    } else {
      this.updateOnFootControl(dt, forwardInput, rightInput);
    }

    // Track visited district
    const dist = getDistrictAt(
      this.inVehicle ? this.vehiclePos.x : this.playerPos.x,
      this.inVehicle ? this.vehiclePos.z : this.playerPos.z
    );
    if (!this.saveState.visitedDistricts.includes(dist.id) && this.saveState.visitedDistricts.length < 32) {
      this.saveState.visitedDistricts.push(dist.id);
    }

    // Auto-check story mission zone entry
    this.checkMissionCompletion(false);

    // Update camera rig with exponential damping + trauma shake
    this.updateGameplayCamera(dt);
  }

  private updateOnFootControl(dt: number, fwdIn: number, rightIn: number): void {
    const sprint = this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight') || this.mobileInput.sprint;
    const mag = Math.hypot(fwdIn, rightIn);

    if (mag > 0.08) {
      const nF = fwdIn / Math.max(1, mag);
      const nR = rightIn / Math.max(1, mag);
      // Movement relative to camera yaw
      const sinY = Math.sin(this.camYaw);
      const cosY = Math.cos(this.camYaw);
      const worldDirX = -sinY * nF + cosY * nR;
      const worldDirZ = -cosY * nF - sinY * nR;

      const useSprint = sprint && this.saveState.stamina > 6;
      const targetSpeed = useSprint ? 11.2 : 5.6;
      this.playerSpeed = THREE.MathUtils.damp(this.playerSpeed, targetSpeed, 10, dt);

      if (useSprint) this.saveState.stamina = Math.max(0, this.saveState.stamina - dt * 16);
      else this.saveState.stamina = Math.min(100, this.saveState.stamina + dt * 12);

      const nextX = THREE.MathUtils.clamp(this.playerPos.x + worldDirX * this.playerSpeed * dt, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX);
      const nextZ = THREE.MathUtils.clamp(this.playerPos.z + worldDirZ * this.playerSpeed * dt, WORLD_BOUNDS.minZ, WORLD_BOUNDS.riverZ - 4);
      const col = checkCollisionCircle(nextX, nextZ, 0.72, this.city.colliders);
      this.playerPos.x = nextX + col.pushX;
      this.playerPos.z = nextZ + col.pushZ;

      const targetYaw = Math.atan2(worldDirX, worldDirZ);
      let diff = targetYaw - this.playerRotY;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.playerRotY += diff * (1 - Math.exp(-12 * dt));

      this.footstepTimer -= dt;
      if (this.footstepTimer <= 0 && this.onGround) {
        this.footstepTimer = useSprint ? 0.28 : 0.44;
        this.audio.playFootstep();
      }
    } else {
      this.playerSpeed = THREE.MathUtils.damp(this.playerSpeed, 0, 12, dt);
      this.saveState.stamina = Math.min(100, this.saveState.stamina + dt * 18);
    }

    // Gravity & Jump
    if (!this.onGround || this.playerVelY > 0) {
      this.playerPos.y += this.playerVelY * dt;
      this.playerVelY -= 20 * dt;
      if (this.playerPos.y <= 0) {
        this.playerPos.y = 0;
        this.playerVelY = 0;
        this.onGround = true;
      }
    }

    const activeRig = this.protagonists[this.activeCharId];
    activeRig.root.visible = true;
    activeRig.root.position.copy(this.playerPos);
    activeRig.root.rotation.y = this.playerRotY;
    animateCharacterRig(activeRig, dt, this.playerSpeed, Boolean(this.activeDialogue), false, this.elapsedTime);

    // Keep companion brother nearby at a friendly distance
    const otherId: CharacterId = this.activeCharId === 'arafat' ? 'rafi' : 'arafat';
    const otherRig = this.protagonists[otherId];
    const targetCompX = this.playerPos.x - Math.cos(this.playerRotY) * 2.2;
    const targetCompZ = this.playerPos.z + Math.sin(this.playerRotY) * 2.2;
    const dComp = Math.hypot(targetCompX - otherRig.root.position.x, targetCompZ - otherRig.root.position.z);
    if (dComp > 3.2) {
      otherRig.root.position.x = THREE.MathUtils.lerp(otherRig.root.position.x, targetCompX, dt * 1.4);
      otherRig.root.position.z = THREE.MathUtils.lerp(otherRig.root.position.z, targetCompZ, dt * 1.4);
      otherRig.root.rotation.y = Math.atan2(targetCompX - otherRig.root.position.x, targetCompZ - otherRig.root.position.z);
      animateCharacterRig(otherRig, dt, 4.2, false, false, this.elapsedTime + 1);
    } else {
      animateCharacterRig(otherRig, dt, 0, false, false, this.elapsedTime + 1);
    }
  }

  private updateVehicleControl(dt: number, fwdIn: number, rightIn: number): void {
    const spec = VEHICLE_SPECS[this.playerVehicleType];
    const throttle = fwdIn !== 0 ? fwdIn : this.mobileInput.throttle;
    const steer = rightIn !== 0 ? rightIn : this.mobileInput.steer;
    const handbrake = this.heldKeys.has('Space') || this.mobileInput.brake;

    if (throttle > 0.05) {
      this.vehicleSpeed += spec.accel * throttle * dt;
    } else if (throttle < -0.05) {
      this.vehicleSpeed += (this.vehicleSpeed > 1 ? spec.brakeForce : spec.accel * 0.65) * throttle * dt;
    } else {
      this.vehicleSpeed = THREE.MathUtils.damp(this.vehicleSpeed, 0, 2.2, dt);
    }

    if (handbrake) {
      this.vehicleSpeed = THREE.MathUtils.damp(this.vehicleSpeed, 0, 6.5, dt);
    }

    this.vehicleSpeed = THREE.MathUtils.clamp(this.vehicleSpeed, -spec.maxSpeed * 0.4, spec.maxSpeed);

    // Steering responds cleanly when moving
    const speedFactor = Math.min(1, Math.abs(this.vehicleSpeed) / 6);
    const reverseSign = this.vehicleSpeed >= -0.2 ? 1 : -1;
    this.vehicleRotY -= steer * spec.turnRate * speedFactor * reverseSign * dt;

    const dirX = Math.sin(this.vehicleRotY);
    const dirZ = Math.cos(this.vehicleRotY);
    const nextX = THREE.MathUtils.clamp(this.vehiclePos.x + dirX * this.vehicleSpeed * dt, WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX);
    const nextZ = THREE.MathUtils.clamp(this.vehiclePos.z + dirZ * this.vehicleSpeed * dt, WORLD_BOUNDS.minZ, WORLD_BOUNDS.riverZ - 6);

    const col = checkCollisionCircle(nextX, nextZ, spec.width * 0.8, this.city.colliders);
    if (col.hit && Math.abs(this.vehicleSpeed) > 6) {
      this.vehicleSpeed *= -0.35;
      this.camShakeTrauma = Math.min(0.65, this.camShakeTrauma + 0.35);
      this.hitstopTimer = 0.035;
      this.audio.playImpact(0.28, 120, 32);
    }
    this.vehiclePos.x = nextX + col.pushX;
    this.vehiclePos.z = nextZ + col.pushZ;
    this.playerPos.copy(this.vehiclePos);

    // Suspension pitch & body roll feel
    this.playerVehicleRig.root.position.copy(this.vehiclePos);
    this.playerVehicleRig.root.rotation.y = this.vehicleRotY;
    this.playerVehicleRig.body.rotation.z = THREE.MathUtils.damp(
      this.playerVehicleRig.body.rotation.z,
      steer * speedFactor * 0.06,
      8,
      dt
    );
    this.playerVehicleRig.body.rotation.x = THREE.MathUtils.damp(
      this.playerVehicleRig.body.rotation.x,
      -throttle * 0.035,
      8,
      dt
    );

    // Spin wheels & brake lights
    this.playerVehicleRig.wheels.forEach((w) => {
      w.rotation.x += this.vehicleSpeed * dt * 2.1;
    });
    const braking = throttle < -0.05 || handbrake;
    this.playerVehicleRig.brakeLights.forEach((bl) => {
      (bl.material as THREE.MeshStandardMaterial).emissiveIntensity = braking ? 3.2 : 0.35;
    });

    // Smooth chase camera alignment behind vehicle
    if (!this.draggingCam && Math.abs(this.vehicleSpeed) > 2.2) {
      const desiredYaw = this.vehicleRotY + Math.PI;
      let dYaw = desiredYaw - this.camYaw;
      while (dYaw > Math.PI) dYaw -= Math.PI * 2;
      while (dYaw < -Math.PI) dYaw += Math.PI * 2;
      this.camYaw += dYaw * (1 - Math.exp(-3.5 * dt));
    }
  }

  private updateGameplayCamera(dt: number): void {
    const target = this.inVehicle ? this.vehiclePos : this.playerPos;
    const isFP = this.cameraMode === 'first_person';

    if (isFP) {
      const eyeY = this.inVehicle ? 1.55 : 1.62;
      const forwardX = this.inVehicle ? Math.sin(this.vehicleRotY) : -Math.sin(this.camYaw);
      const forwardZ = this.inVehicle ? Math.cos(this.vehicleRotY) : -Math.cos(this.camYaw);
      this.camera.position.set(target.x + forwardX * (this.inVehicle ? 0.5 : 0.2), target.y + eyeY, target.z + forwardZ * (this.inVehicle ? 0.5 : 0.2));
      this.camera.lookAt(target.x + forwardX * 18, target.y + eyeY - 0.15, target.z + forwardZ * 18);
    } else {
      const dist = this.inVehicle ? (this.cameraMode === 'close' ? 6.8 : 9.4) : this.cameraMode === 'close' ? 4.2 : 6.2;
      const heightOff = this.inVehicle ? 3.2 : 2.3;
      _vecA.set(
        target.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * dist,
        target.y + heightOff + Math.sin(this.camPitch) * dist,
        target.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * dist
      );
      _vecB.set(target.x, target.y + (this.inVehicle ? 1.45 : 1.5), target.z);
      this.camera.position.lerp(_vecA, 1 - Math.exp(-10 * dt));
      this.camera.lookAt(_vecB);
    }

    // Dynamic FOV kick when driving fast
    const targetFov = this.inVehicle ? 58 + Math.min(10, Math.abs(this.vehicleSpeed) * 0.28) : 58;
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-5 * dt));
      this.camera.updateProjectionMatrix();
    }

    // Decaying trauma camera shake
    if (this.camShakeTrauma > 0.005) {
      const shake = this.camShakeTrauma * this.camShakeTrauma;
      this.camera.position.x += (Math.random() - 0.5) * shake * 0.8;
      this.camera.position.y += (Math.random() - 0.5) * shake * 0.6;
      this.camShakeTrauma = Math.max(0, this.camShakeTrauma - dt * 1.4);
    }
  }

  private updateMissionBeacon(): void {
    const active = STORY_MISSIONS[this.saveState.activeMissionIndex];
    if (!active) {
      this.city.missionBeacon.visible = false;
      return;
    }
    this.city.missionBeacon.visible = true;
    this.city.missionBeacon.position.set(active.targetX, 0, active.targetZ);
  }

  private checkMissionCompletion(manual: boolean): void {
    const mission = STORY_MISSIONS[this.saveState.activeMissionIndex];
    if (!mission) return;
    const p = this.inVehicle ? this.vehiclePos : this.playerPos;
    const dist = Math.hypot(p.x - mission.targetX, p.z - mission.targetZ);
    const triggerRange = manual ? mission.targetRadius + 4 : mission.targetRadius;
    if (dist <= triggerRange) {
      if (!this.saveState.completedMissions.includes(mission.id)) {
        this.saveState.completedMissions.push(mission.id);
      }
      this.saveState.money += mission.rewardCash;
      this.lastRewardCash = mission.rewardCash;
      this.lastCompletedMissionIdx = mission.index;
      this.saveState.activeMissionIndex += 1;
      this.audio.playChime('mission');
      this.updateMissionBeacon();
      this.triggerSave();

      if (this.saveState.activeMissionIndex >= STORY_MISSIONS.length) {
        this.setPhase('victory');
      } else {
        this.setPhase('mission_complete');
      }
    }
  }

  private emitHudSnapshot(): void {
    const p = this.inVehicle ? this.vehiclePos : this.playerPos;
    const distInfo = getDistrictAt(p.x, p.z);
    const activeMission = STORY_MISSIONS[this.saveState.activeMissionIndex] ?? null;
    const missionDist = activeMission ? Math.hypot(p.x - activeMission.targetX, p.z - activeMission.targetZ) : 0;

    let interactionPrompt: HudSnapshot['interactionPrompt'] = null;
    if (this.phase === 'playing') {
      if (!this.inVehicle && this.playerPos.distanceTo(this.vehiclePos) < 6.2) {
        const vs = VEHICLE_SPECS[this.playerVehicleType];
        interactionPrompt = { key: 'F', labelEn: `Drive ${vs.nameEn}`, labelBn: `চালান: ${vs.nameBn}`, kind: 'vehicle' };
      } else {
        for (const s of CHA_STALL_SPOTS) {
          if (Math.hypot(p.x - s.x, p.z - s.z) < 7.5) {
            interactionPrompt = { key: 'E', labelEn: 'Buy Masala Cha (৳30)', labelBn: 'মসলা চা খান (৳৩০)', kind: 'chai' };
            break;
          }
        }
      }
    }

    let subtitle: HudSnapshot['subtitle'] = null;
    let heroBanner: HudSnapshot['cinematicHeroBanner'] = null;
    if (this.phase === 'cinematic') {
      const sc = CINEMATIC_SCENES[this.cineSceneIdx];
      if (sc) {
        const line = sc.lines.find((l) => this.cineTime >= l.at && this.cineTime <= l.at + l.dur);
        if (line) {
          subtitle = {
            speaker: this.saveState.settings.language === 'bn' ? line.speakerBn : line.speakerEn,
            textBn: line.bn,
            textEn: line.en,
            sceneTitle: this.saveState.settings.language === 'bn' ? sc.titleBn : sc.titleEn,
          };
        } else {
          subtitle = {
            speaker: '',
            textBn: '',
            textEn: '',
            sceneTitle: this.saveState.settings.language === 'bn' ? sc.titleBn : sc.titleEn,
          };
        }
      }
      if (this.cineSceneIdx === 3) {
        heroBanner = {
          title: this.cineTime < 74 ? 'ARAFAT RAHMAN' : 'RAFI HASAN',
          subtitle: this.cineTime < 74 ? 'আরাফাত রহমান · বড় ভাই' : 'রাফি হাসান · ছোট ভাই',
        };
      } else if (this.cineSceneIdx === 6 && this.cineTime >= 127) {
        heroBanner = {
          title: 'WELCOME TO DHAKA',
          subtitle: 'YOUR CITY. YOUR LIFE. YOUR STORY.',
        };
      }
    } else if (this.activeDialogue) {
      subtitle = this.activeDialogue;
    }

    const kmh = Math.round(Math.abs(this.vehicleSpeed) * 3.1);
    const gear = this.vehicleSpeed < -0.5 ? 'R' : kmh < 2 ? 'N' : kmh < 24 ? '1' : kmh < 48 ? '2' : kmh < 72 ? '3' : '4';

    this.callbacks.onHudUpdate({
      phase: this.phase,
      districtEn: distInfo.districtEn,
      districtBn: distInfo.districtBn,
      health: Math.round(this.saveState.health),
      stamina: Math.round(this.saveState.stamina),
      money: Math.round(this.saveState.money),
      speedKmh: kmh,
      gearLabel: gear,
      inVehicle: this.inVehicle ? this.playerVehicleType : null,
      headlightsOn: this.headlightsOn,
      cameraMode: this.cameraMode,
      character: this.activeCharId,
      timeHours: this.gameTimeHours,
      weather: this.weather,
      interactionPrompt,
      activeMission,
      missionDistanceM: Math.round(missionDist),
      subtitle,
      cinematicProgress: Math.min(1, this.cineTime / CINEMATIC_TOTAL_DURATION),
      cinematicSceneIndex: this.cineSceneIdx,
      cinematicHeroBanner: heroBanner,
      saveStatus: this.lastSaveStatus,
      completedCount: this.saveState.completedMissions.length,
      totalMissions: STORY_MISSIONS.length,
      lastRewardCash: this.lastRewardCash,
      lastCompletedMission:
        this.lastCompletedMissionIdx >= 0 ? STORY_MISSIONS[this.lastCompletedMissionIdx] ?? null : null,
      playerX: p.x,
      playerZ: p.z,
      playerRotY: this.inVehicle ? this.vehicleRotY : this.playerRotY,
      nearbyVehicleDots: this.traffic.slice(0, 20).map((t) => ({
        x: t.rig.root.position.x,
        z: t.rig.root.position.z,
        kind: 'traffic' as const,
      })),
      chaStallLocations: CHA_STALL_SPOTS.map((s) => ({ x: s.x, z: s.z })),
      minimapHeadingDeg: Math.round(((this.inVehicle ? this.vehicleRotY : this.playerRotY) * 180) / Math.PI),
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    document.removeEventListener('visibilitychange', this.onBlur);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    this.resizeObserver?.disconnect();
    this.audio.dispose();
    this.textures.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
