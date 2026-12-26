import {
  CharacterId,
  GameSettings,
  GraphicsPreset,
  LanguageCode,
  SaveState,
  VehicleType,
  WeatherType,
} from './types';
import { SPAWN_POINT, WORLD_BOUNDS } from './worldData';

export const SAVE_STORAGE_KEY = 'real_dhaka_city_save_v1';
export const MAX_SAVED_MISSIONS = 20;
export const MAX_SAVED_DISTRICTS = 32;
export const MAX_SAVE_STRING_LEN = 64;

const VALID_CHARACTERS: CharacterId[] = ['arafat', 'rafi'];
const VALID_VEHICLES: VehicleType[] = [
  'sedan',
  'cng',
  'bus',
  'rickshaw',
  'motorbike',
  'police',
  'ambulance',
  'truck',
  'taxi',
];
const VALID_WEATHER: WeatherType[] = [
  'sunny',
  'cloudy',
  'light_rain',
  'heavy_rain',
  'thunderstorm',
  'fog',
];
const VALID_GRAPHICS: GraphicsPreset[] = ['low', 'medium', 'high', 'ultra'];
const VALID_LANG: LanguageCode[] = ['bn', 'en'];

export function createDefaultSettings(recommendedGraphics: GraphicsPreset = 'high'): GameSettings {
  return {
    graphics: recommendedGraphics,
    language: 'bn',
    muted: false,
    touchEnabled: false,
    touchScale: 1,
    cameraSensitivity: 1,
    weather: 'sunny',
    autoWeather: true,
    timePaused: false,
  };
}

export function createDefaultSave(recommendedGraphics: GraphicsPreset = 'high'): SaveState {
  return {
    version: 1,
    selectedCharacter: 'arafat',
    selectedVehicle: 'sedan',
    position: { x: SPAWN_POINT.x, y: SPAWN_POINT.y, z: SPAWN_POINT.z },
    rotationY: SPAWN_POINT.rotY,
    health: 100,
    stamina: 100,
    money: 1500,
    inVehicleType: null,
    vehiclePos: { x: SPAWN_POINT.x + 8, z: SPAWN_POINT.z - 2, rotY: 0, health: 100 },
    completedMissions: [],
    activeMissionIndex: 0,
    missionProgress: 0,
    gameTimeHours: 16.4, // Golden late-afternoon sunlight in Dhaka!
    weather: 'sunny',
    cinematicCompleted: false,
    inventory: [
      { id: 'cha', nameEn: 'Masala Cha', nameBn: 'মসলা চা', count: 2 },
      { id: 'biryani', nameEn: 'Kacchi Biryani', nameBn: 'কাচ্চি বিরিয়ানি', count: 1 },
      { id: 'medkit', nameEn: 'First Aid Kit', nameBn: 'প্রাথমিক চিকিৎসা কিট', count: 1 },
    ],
    visitedDistricts: ['hatirjheel', 'farmgate'],
    settings: createDefaultSettings(recommendedGraphics),
    savedAtIso: new Date().toISOString(),
  };
}

function clamp(num: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(num)) return fallback;
  return Math.max(min, Math.min(max, num));
}

function sanitizeStringArray(arr: unknown, maxLen: number): string[] {
  if (!Array.isArray(arr)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of arr) {
    if (typeof item === 'string' && item.length > 0 && item.length <= MAX_SAVE_STRING_LEN) {
      const clean = item.replace(/[^a-zA-Z0-9_-]/g, '');
      if (clean && !seen.has(clean)) {
        seen.add(clean);
        out.push(clean);
        if (out.length >= maxLen) break;
      }
    }
  }
  return out;
}

/**
 * Validates and clamps any save payload from localStorage or Firestore so
 * corrupt or partial data never crashes gameplay or exceeds Firestore rules limits.
 */
export function sanitizeSaveState(raw: unknown): SaveState {
  const def = createDefaultSave();
  if (!raw || typeof raw !== 'object') return def;
  const r = raw as Record<string, unknown>;

  const selectedCharacter: CharacterId = VALID_CHARACTERS.includes(r.selectedCharacter as CharacterId)
    ? (r.selectedCharacter as CharacterId)
    : def.selectedCharacter;

  const selectedVehicle: VehicleType = VALID_VEHICLES.includes(r.selectedVehicle as VehicleType)
    ? (r.selectedVehicle as VehicleType)
    : def.selectedVehicle;

  const inVehicleType: VehicleType | null =
    r.inVehicleType === null
      ? null
      : VALID_VEHICLES.includes(r.inVehicleType as VehicleType)
      ? (r.inVehicleType as VehicleType)
      : null;

  const weather: WeatherType = VALID_WEATHER.includes(r.weather as WeatherType)
    ? (r.weather as WeatherType)
    : def.weather;

  const posObj = (r.position && typeof r.position === 'object' ? r.position : {}) as Record<string, unknown>;
  const vPosObj = (r.vehiclePos && typeof r.vehiclePos === 'object' ? r.vehiclePos : {}) as Record<string, unknown>;
  const settingsObj = (r.settings && typeof r.settings === 'object' ? r.settings : {}) as Record<string, unknown>;

  const settings: GameSettings = {
    graphics: VALID_GRAPHICS.includes(settingsObj.graphics as GraphicsPreset)
      ? (settingsObj.graphics as GraphicsPreset)
      : def.settings.graphics,
    language: VALID_LANG.includes(settingsObj.language as LanguageCode)
      ? (settingsObj.language as LanguageCode)
      : def.settings.language,
    muted: Boolean(settingsObj.muted),
    touchEnabled: Boolean(settingsObj.touchEnabled),
    touchScale: clamp(Number(settingsObj.touchScale), 0.75, 1.35, 1),
    cameraSensitivity: clamp(Number(settingsObj.cameraSensitivity), 0.4, 2.0, 1),
    weather: VALID_WEATHER.includes(settingsObj.weather as WeatherType)
      ? (settingsObj.weather as WeatherType)
      : weather,
    autoWeather: settingsObj.autoWeather === undefined ? true : Boolean(settingsObj.autoWeather),
    timePaused: Boolean(settingsObj.timePaused),
  };

  return {
    version: 1,
    selectedCharacter,
    selectedVehicle,
    position: {
      x: clamp(Number(posObj.x), WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX, def.position.x),
      y: clamp(Number(posObj.y), 0, 20, 0),
      z: clamp(Number(posObj.z), WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ, def.position.z),
    },
    rotationY: clamp(Number(r.rotationY), -Math.PI * 10, Math.PI * 10, def.rotationY),
    health: Math.round(clamp(Number(r.health), 1, 100, 100)),
    stamina: Math.round(clamp(Number(r.stamina), 0, 100, 100)),
    money: Math.round(clamp(Number(r.money), 0, 99999999, def.money)),
    inVehicleType,
    vehiclePos: {
      x: clamp(Number(vPosObj.x), WORLD_BOUNDS.minX, WORLD_BOUNDS.maxX, def.vehiclePos.x),
      z: clamp(Number(vPosObj.z), WORLD_BOUNDS.minZ, WORLD_BOUNDS.maxZ, def.vehiclePos.z),
      rotY: clamp(Number(vPosObj.rotY), -Math.PI * 10, Math.PI * 10, 0),
      health: Math.round(clamp(Number(vPosObj.health), 10, 100, 100)),
    },
    completedMissions: sanitizeStringArray(r.completedMissions, MAX_SAVED_MISSIONS),
    activeMissionIndex: Math.round(clamp(Number(r.activeMissionIndex), 0, 10, 0)),
    missionProgress: Math.round(clamp(Number(r.missionProgress), 0, 100, 0)),
    gameTimeHours: clamp(Number(r.gameTimeHours), 0, 24, def.gameTimeHours),
    weather,
    cinematicCompleted: Boolean(r.cinematicCompleted),
    inventory: Array.isArray(r.inventory)
      ? def.inventory.map((d) => {
          const match = (r.inventory as Array<Record<string, unknown>>).find((it) => it && it.id === d.id);
          return match ? { ...d, count: Math.round(clamp(Number(match.count), 0, 99, d.count)) } : d;
        })
      : def.inventory,
    visitedDistricts: sanitizeStringArray(r.visitedDistricts, MAX_SAVED_DISTRICTS),
    settings,
    savedAtIso:
      typeof r.savedAtIso === 'string' && r.savedAtIso.length <= 40
        ? r.savedAtIso
        : new Date().toISOString(),
  };
}

export function loadLocalSave(): SaveState | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return sanitizeSaveState(parsed);
  } catch {
    return null;
  }
}

export function persistLocalSave(state: SaveState): SaveState {
  const clean = sanitizeSaveState({ ...state, savedAtIso: new Date().toISOString() });
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(clean));
    }
  } catch {
    // Storage full or unavailable
  }
  return clean;
}

export function clearLocalSave(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(SAVE_STORAGE_KEY);
    }
  } catch {
    // Ignore
  }
}

export function recommendGraphicsPreset(): GraphicsPreset {
  if (typeof navigator === 'undefined') return 'high';
  const nav = navigator as Navigator & { deviceMemory?: number };
  const isAndroid = /Android/i.test(nav.userAgent || '');
  const mem = nav.deviceMemory ?? (isAndroid ? 4 : 8);
  const cores = nav.hardwareConcurrency ?? 8;
  if (mem <= 3) return 'low';
  if (mem <= 4 || cores <= 4 || isAndroid) return 'medium';
  if (mem >= 8 && cores >= 8) return 'high';
  return 'medium';
}
