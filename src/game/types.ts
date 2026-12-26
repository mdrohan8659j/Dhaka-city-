export type GamePhase =
  | 'title'
  | 'cinematic'
  | 'playing'
  | 'paused'
  | 'mission_complete'
  | 'victory';

export type LobbyPanel = 'main' | 'character' | 'garage' | 'settings';

export type CharacterId = 'arafat' | 'rafi';

export type VehicleType =
  | 'sedan'
  | 'cng'
  | 'bus'
  | 'rickshaw'
  | 'motorbike'
  | 'police'
  | 'ambulance'
  | 'truck'
  | 'taxi';

export type WeatherType = 'sunny' | 'cloudy' | 'light_rain' | 'heavy_rain' | 'thunderstorm' | 'fog';

export type GraphicsPreset = 'low' | 'medium' | 'high' | 'ultra';

export type LanguageCode = 'bn' | 'en';

export type CameraMode = 'third_person' | 'close' | 'first_person';

export interface CharacterProfile {
  id: CharacterId;
  nameEn: string;
  nameBn: string;
  roleEn: string;
  roleBn: string;
  bioEn: string;
  bioBn: string;
  stats: {
    stamina: number;
    driving: number;
    strength: number;
  };
  outfitColors: {
    skin: number;
    hair: number;
    outerwear: number;
    innerwear: number;
    pants: number;
    shoes: number;
  };
}

export interface VehicleSpec {
  id: VehicleType;
  nameEn: string;
  nameBn: string;
  maxSpeed: number;
  accel: number;
  brakeForce: number;
  turnRate: number;
  length: number;
  width: number;
  height: number;
  color: number;
  accentColor: number;
  hornFreq: number;
  hornType: 'car' | 'cng' | 'bus' | 'bell' | 'bike' | 'siren';
  descEn: string;
  descBn: string;
}

export interface LandmarkDef {
  id: string;
  nameEn: string;
  nameBn: string;
  x: number;
  z: number;
  radius: number;
  color: string;
  districtEn: string;
  districtBn: string;
  kind:
    | 'airport'
    | 'parliament'
    | 'hatirjheel'
    | 'shapla'
    | 'kamalapur'
    | 'university'
    | 'ramna'
    | 'sadarghat'
    | 'old_dhaka'
    | 'gulshan'
    | 'banani'
    | 'uttara'
    | 'bashundhara'
    | 'jamuna'
    | 'mohakhali'
    | 'tejgaon'
    | 'dhanmondi'
    | 'farmgate'
    | 'shahbag'
    | 'motijheel'
    | 'chawkbazar'
    | 'islampur';
}

export interface RoadDef {
  id: string;
  name: string;
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  width: number;
  lanes: number;
  elevated?: boolean;
  isBridge?: boolean;
}

export interface WaterBodyDef {
  id: string;
  name: string;
  x: number;
  z: number;
  width: number;
  depth: number;
  shape: 'rect' | 'crescent';
}

export interface ColliderBox {
  x: number;
  z: number;
  hw: number;
  hd: number;
  height: number;
}

export interface MissionDef {
  id: string;
  index: number;
  titleEn: string;
  titleBn: string;
  objectiveEn: string;
  objectiveBn: string;
  targetX: number;
  targetZ: number;
  targetRadius: number;
  landmarkId: string;
  rewardCash: number;
  characterHint: CharacterId;
  dialogueBn: string[];
  dialogueEn: string[];
  speakerBn: string[];
  speakerEn: string[];
  nextMissionId: string | null;
}

export interface InventoryItem {
  id: 'cha' | 'biryani' | 'medkit' | 'fuel_can' | 'deed_doc';
  nameEn: string;
  nameBn: string;
  count: number;
}

export interface GameSettings {
  graphics: GraphicsPreset;
  language: LanguageCode;
  muted: boolean;
  touchEnabled: boolean;
  touchScale: number;
  cameraSensitivity: number;
  weather: WeatherType;
  autoWeather: boolean;
  timePaused: boolean;
}

export interface SaveState {
  version: number;
  selectedCharacter: CharacterId;
  selectedVehicle: VehicleType;
  position: { x: number; y: number; z: number };
  rotationY: number;
  health: number;
  stamina: number;
  money: number;
  inVehicleType: VehicleType | null;
  vehiclePos: { x: number; z: number; rotY: number; health: number };
  completedMissions: string[];
  activeMissionIndex: number;
  missionProgress: number;
  gameTimeHours: number; // 0-24
  weather: WeatherType;
  cinematicCompleted: boolean;
  inventory: InventoryItem[];
  visitedDistricts: string[];
  settings: GameSettings;
  savedAtIso: string;
}

export interface HudSnapshot {
  phase: GamePhase;
  districtEn: string;
  districtBn: string;
  health: number;
  stamina: number;
  money: number;
  speedKmh: number;
  gearLabel: string;
  inVehicle: VehicleType | null;
  headlightsOn: boolean;
  cameraMode: CameraMode;
  character: CharacterId;
  timeHours: number;
  weather: WeatherType;
  interactionPrompt: { key: string; labelEn: string; labelBn: string; kind: 'vehicle' | 'chai' | 'npc' | 'mission' } | null;
  activeMission: MissionDef | null;
  missionDistanceM: number;
  subtitle: { speaker: string; textBn: string; textEn: string; sceneTitle?: string } | null;
  cinematicProgress: number;
  cinematicSceneIndex: number;
  cinematicHeroBanner: { title: string; subtitle: string } | null;
  saveStatus: 'saved' | 'saving' | 'offline' | 'synced';
  completedCount: number;
  totalMissions: number;
  lastRewardCash: number;
  lastCompletedMission: MissionDef | null;
  playerX: number;
  playerZ: number;
  playerRotY: number;
  nearbyVehicleDots: { x: number; z: number; kind: 'traffic' | 'parked' }[];
  chaStallLocations: { x: number; z: number }[];
  minimapHeadingDeg: number;
}
