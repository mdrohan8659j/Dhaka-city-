import { CharacterProfile, ColliderBox, LandmarkDef, RoadDef, VehicleSpec, WaterBodyDef } from './types';

/**
 * Single source of truth for the compressed geographically authentic Dhaka City map.
 * North (-Z) -> South (+Z), West (-X) -> East (+X).
 * World playable bounds: X in [-380, 380], Z in [-520, 480].
 * Outer terrain & horizon fog extend far past playable bounds to avoid void edges.
 */
export const WORLD_BOUNDS = {
  minX: -360,
  maxX: 360,
  minZ: -500,
  maxZ: 455,
  riverZ: 392,
} as const;

export const CHARACTER_PROFILES: Record<'arafat' | 'rafi', CharacterProfile> = {
  arafat: {
    id: 'arafat',
    nameEn: 'Arafat Rahman',
    nameBn: 'আরাফাত রহমান',
    roleEn: 'Elder Brother · Strategist',
    roleBn: 'বড় ভাই · কৌশলবিদ',
    bioEn: 'Returned to Dhaka to protect his family legacy from a land syndicate stretching from Motijheel to Old Dhaka.',
    bioBn: 'মতিঝিল থেকে পুরান ঢাকা পর্যন্ত ছড়িয়ে থাকা ভূমি সিন্ডিকেটের হাত থেকে পরিবারের ঐতিহ্য বাঁচাতে ঢাকায় ফিরেছেন।',
    stats: { stamina: 88, driving: 82, strength: 90 },
    outfitColors: {
      skin: 0xb9825c,
      hair: 0x161210,
      outerwear: 0x1e2c3f, // tailored deep navy jacket
      innerwear: 0xf1ece1, // crisp cream panjabi shirt
      pants: 0x20232a,     // dark charcoal trousers
      shoes: 0x2b1d14,     // polished dark leather shoes
    },
  },
  rafi: {
    id: 'rafi',
    nameEn: 'Rafi Hasan',
    nameBn: 'রাফি হাসান',
    roleEn: 'Younger Brother · Street Driver',
    roleBn: 'ছোট ভাই · স্ট্রিট ড্রাইভার',
    bioEn: 'Knows every alley from Banani to Chawkbazar. Fast behind the wheel of a CNG, bike, or sedan.',
    bioBn: 'বনানী থেকে চকবাজার পর্যন্ত ঢাকার প্রতিটি গলি তার নখদর্পণে। সিএনজি, বাইক কিংবা গাড়ি—সব কিছুতেই সেরা।',
    stats: { stamina: 94, driving: 96, strength: 78 },
    outfitColors: {
      skin: 0xc28b64,
      hair: 0x1a1513,
      outerwear: 0x6f2a2a, // deep terracotta/burgundy overshirt
      innerwear: 0x1c2026, // dark slate tee
      pants: 0x2a3b4e,     // worn indigo denim
      shoes: 0xe2dfd8,     // street sneakers
    },
  },
};

export const VEHICLE_SPECS: Record<string, VehicleSpec> = {
  sedan: {
    id: 'sedan',
    nameEn: 'Dhaka Executive Sedan',
    nameBn: 'এক্সিকিউটিভ সেডান',
    maxSpeed: 34,
    accel: 16,
    brakeForce: 28,
    turnRate: 2.35,
    length: 4.5,
    width: 1.9,
    height: 1.48,
    color: 0xd6d9de,
    accentColor: 0x1d2530,
    hornFreq: 420,
    hornType: 'car',
    descEn: 'Balanced comfort and highway speed for Hatirjheel and Banani.',
    descBn: 'হাতিরঝিল ও বনানীর রাস্তায় আরাম ও গতির দারুণ সমন্বয়।',
  },
  cng: {
    id: 'cng',
    nameEn: 'Green CNG Auto-Rickshaw',
    nameBn: 'সিএনজি অটোরিকশা',
    maxSpeed: 23,
    accel: 15,
    brakeForce: 24,
    turnRate: 3.1,
    length: 2.85,
    width: 1.45,
    height: 1.82,
    color: 0x1b7a46,
    accentColor: 0x17191c,
    hornFreq: 560,
    hornType: 'cng',
    descEn: 'Dhaka icon. Nimble turning through dense Farmgate and Old Dhaka traffic.',
    descBn: 'ঢাকার প্রাণ। ফার্মগেট ও পুরান ঢাকার জ্যামে সহজেই ঘোরানো যায়।',
  },
  bus: {
    id: 'bus',
    nameEn: 'Dhaka City Bus',
    nameBn: 'ঢাকা সিটি বাস',
    maxSpeed: 24,
    accel: 8.5,
    brakeForce: 19,
    turnRate: 1.45,
    length: 8.6,
    width: 2.5,
    height: 3.1,
    color: 0xb92c28,
    accentColor: 0xe6b422,
    hornFreq: 195,
    hornType: 'bus',
    descEn: 'Heavy city commuter bus with colorful Bangladeshi stripes and loud air horn.',
    descBn: 'রঙিন দেশীয় ডিজাইনের বড় সিটি বাস ও জোরালো এয়ার হর্ন।',
  },
  rickshaw: {
    id: 'rickshaw',
    nameEn: 'Artisan Cycle Rickshaw',
    nameBn: 'বাংলার রিকশা',
    maxSpeed: 12,
    accel: 8,
    brakeForce: 18,
    turnRate: 3.4,
    length: 2.55,
    width: 1.22,
    height: 1.9,
    color: 0xd9383a,
    accentColor: 0x159895,
    hornFreq: 1480,
    hornType: 'bell',
    descEn: 'Hand-painted hood canopy and bright brass bell for serene Old Dhaka streets.',
    descBn: 'নকশিকাঁথা হুড ও মিষ্টি টুংটাং বেলসহ পুরান ঢাকার ঐতিহ্যবাহী রিকশা।',
  },
  motorbike: {
    id: 'motorbike',
    nameEn: 'Street Commuter Bike',
    nameBn: 'মোটরসাইকেল',
    maxSpeed: 38,
    accel: 22,
    brakeForce: 30,
    turnRate: 3.25,
    length: 2.15,
    width: 0.85,
    height: 1.25,
    color: 0xb83324,
    accentColor: 0x1d2025,
    hornFreq: 680,
    hornType: 'bike',
    descEn: 'Fast acceleration to weave cleanly across Mohakhali flyover.',
    descBn: 'মহাখালী ফ্লাইওভার ও যানজট পেরোতে সবচেয়ে দ্রুতগতির বাইক।',
  },
  police: {
    id: 'police',
    nameEn: 'DMP Patrol SUV',
    nameBn: 'ডিএমপি পুলিশ প্যাট্রোল',
    maxSpeed: 33,
    accel: 17,
    brakeForce: 29,
    turnRate: 2.2,
    length: 4.85,
    width: 2.08,
    height: 1.95,
    color: 0x1c2b4a,
    accentColor: 0xeef2f7,
    hornFreq: 620,
    hornType: 'siren',
    descEn: 'Metropolitan patrol utility vehicle with roof beacon lights.',
    descBn: 'রুফ বিকন লাইটসহ ঢাকা মেট্রোপলিটন পুলিশের টহল গাড়ি।',
  },
  ambulance: {
    id: 'ambulance',
    nameEn: 'Dhaka Emergency Ambulance',
    nameBn: 'জরুরি অ্যাম্বুলেন্স',
    maxSpeed: 29,
    accel: 13,
    brakeForce: 24,
    turnRate: 2.0,
    length: 5.1,
    width: 2.1,
    height: 2.35,
    color: 0xedeff2,
    accentColor: 0xc82b2b,
    hornFreq: 720,
    hornType: 'siren',
    descEn: 'Priority medical van with flashing rooftop emergency beacons.',
    descBn: 'জরুরি সেবার ফ্ল্যাশিং বিকনযুক্ত অ্যাম্বুলেন্স।',
  },
  truck: {
    id: 'truck',
    nameEn: 'Bazar Cargo Truck',
    nameBn: 'পণ্যবাহী ট্রাক',
    maxSpeed: 22,
    accel: 7.5,
    brakeForce: 18,
    turnRate: 1.4,
    length: 7.2,
    width: 2.45,
    height: 3.15,
    color: 0xd9822b,
    accentColor: 0x1d5f49,
    hornFreq: 180,
    hornType: 'bus',
    descEn: 'Decorated highway delivery truck hauling market goods to Chawkbazar.',
    descBn: 'চকবাজার ও তেজগাঁওয়ের পণ্যবাহী রঙিন ট্রাক।',
  },
  taxi: {
    id: 'taxi',
    nameEn: 'Airport Yellow Cab',
    nameBn: 'এয়ারপোর্ট ইয়েলো ট্যাক্সি',
    maxSpeed: 31,
    accel: 15,
    brakeForce: 27,
    turnRate: 2.4,
    length: 4.45,
    width: 1.88,
    height: 1.5,
    color: 0xe2a829,
    accentColor: 0x16191d,
    hornFreq: 440,
    hornType: 'car',
    descEn: 'Classic yellow cab lined up outside Hazrat Shahjalal Airport.',
    descBn: 'হযরত শাহজালাল বিমানবন্দরের পরিচিত হলুদ ট্যাক্সি ক্যাব।',
  },
};

export const LANDMARKS: LandmarkDef[] = [
  { id: 'airport', nameEn: 'Hazrat Shahjalal Intl Airport', nameBn: 'হযরত শাহজালাল আন্তর্জাতিক বিমানবন্দর', x: 0, z: -415, radius: 75, color: '#60a5fa', districtEn: 'Airport', districtBn: 'বিমানবন্দর', kind: 'airport' },
  { id: 'uttara', nameEn: 'Uttara Sector 7', nameBn: 'উত্তরা সেক্টর ৭', x: -135, z: -310, radius: 60, color: '#94a3b8', districtEn: 'Uttara', districtBn: 'উত্তরা', kind: 'uttara' },
  { id: 'bashundhara', nameEn: 'Bashundhara R/A', nameBn: 'বসুন্ধরা আবাসিক এলাকা', x: 185, z: -260, radius: 65, color: '#38bdf8', districtEn: 'Bashundhara', districtBn: 'বসুন্ধরা', kind: 'bashundhara' },
  { id: 'jamuna', nameEn: 'Jamuna Future Park', nameBn: 'যমুনা ফিউচার পার্ক', x: 185, z: -185, radius: 50, color: '#f59e0b', districtEn: 'Kuril / Jamuna', districtBn: 'কুড়িল / যমুনা', kind: 'jamuna' },
  { id: 'gulshan2', nameEn: 'Gulshan 2 Circle', nameBn: 'গুলশান ২ চত্বর', x: 120, z: -120, radius: 48, color: '#22d3ee', districtEn: 'Gulshan 2', districtBn: 'গুলশান ২', kind: 'gulshan' },
  { id: 'banani', nameEn: 'Banani Road 11', nameBn: 'বনানী রোড ১১', x: -20, z: -120, radius: 48, color: '#34d399', districtEn: 'Banani', districtBn: 'বনানী', kind: 'banani' },
  { id: 'gulshan1', nameEn: 'Gulshan 1', nameBn: 'গুলশান ১', x: 120, z: -45, radius: 45, color: '#22d3ee', districtEn: 'Gulshan 1', districtBn: 'গুলশান ১', kind: 'gulshan' },
  { id: 'mohakhali', nameEn: 'Mohakhali Flyover', nameBn: 'মহাখালী ফ্লাইওভার', x: -15, z: -45, radius: 42, color: '#cbd5e1', districtEn: 'Mohakhali', districtBn: 'মহাখালী', kind: 'mohakhali' },
  { id: 'tejgaon', nameEn: 'Tejgaon Industrial', nameBn: 'তেজগাঁও শিল্পাঞ্চল', x: 15, z: 32, radius: 45, color: '#a3a3a3', districtEn: 'Tejgaon', districtBn: 'তেজগাঁও', kind: 'tejgaon' },
  { id: 'hatirjheel', nameEn: 'Hatirjheel Lake & Bridge', nameBn: 'হাতিরঝিল লেক ও ব্রিজ', x: 110, z: 35, radius: 68, color: '#0ea5e9', districtEn: 'Hatirjheel', districtBn: 'হাতিরঝিল', kind: 'hatirjheel' },
  { id: 'parliament', nameEn: 'National Parliament Building', nameBn: 'জাতীয় সংসদ ভবন', x: -145, z: 40, radius: 68, color: '#e2e8f0', districtEn: 'Sher-e-Bangla Nagar', districtBn: 'শেরেবাংলা নগর', kind: 'parliament' },
  { id: 'farmgate', nameEn: 'Farmgate Overbridge', nameBn: 'ফার্মগেট', x: -45, z: 95, radius: 42, color: '#fb923c', districtEn: 'Farmgate', districtBn: 'ফার্মগেট', kind: 'farmgate' },
  { id: 'dhanmondi', nameEn: 'Dhanmondi Lake', nameBn: 'ধানমন্ডি লেক', x: -195, z: 145, radius: 65, color: '#4ade80', districtEn: 'Dhanmondi', districtBn: 'ধানমন্ডি', kind: 'dhanmondi' },
  { id: 'shahbag', nameEn: 'Shahbag Intersection', nameBn: 'শাহবাগ মোড়', x: -30, z: 175, radius: 40, color: '#facc15', districtEn: 'Shahbag', districtBn: 'শাহবাগ', kind: 'shahbag' },
  { id: 'ramna', nameEn: 'Ramna Park', nameBn: 'রমনা পার্ক', x: 48, z: 175, radius: 55, color: '#22c55e', districtEn: 'Ramna Park', districtBn: 'রমনা পার্ক', kind: 'ramna' },
  { id: 'university', nameEn: 'Dhaka University', nameBn: 'ঢাকা বিশ্ববিদ্যালয়', x: -30, z: 238, radius: 52, color: '#c2410c', districtEn: 'Dhaka University', districtBn: 'ঢাকা বিশ্ববিদ্যালয়', kind: 'university' },
  { id: 'motijheel', nameEn: 'Motijheel C/A', nameBn: 'মতিঝিল বাণিজ্যিক এলাকা', x: 165, z: 205, radius: 55, color: '#94a3b8', districtEn: 'Motijheel', districtBn: 'মতিঝিল', kind: 'motijheel' },
  { id: 'shapla', nameEn: 'Shapla Chattar', nameBn: 'শাপলা চত্বর', x: 140, z: 215, radius: 34, color: '#f8fafc', districtEn: 'Motijheel · Shapla', districtBn: 'শাপলা চত্বর', kind: 'shapla' },
  { id: 'kamalapur', nameEn: 'Kamalapur Railway Station', nameBn: 'কমলাপুর রেলস্টেশন', x: 245, z: 195, radius: 58, color: '#d97706', districtEn: 'Kamalapur', districtBn: 'কমলাপুর', kind: 'kamalapur' },
  { id: 'chawkbazar', nameEn: 'Chawkbazar', nameBn: 'চকবাজার', x: -115, z: 315, radius: 48, color: '#f97316', districtEn: 'Old Dhaka · Chawkbazar', districtBn: 'চকবাজার', kind: 'chawkbazar' },
  { id: 'old_dhaka', nameEn: 'Old Dhaka Heritage Lane', nameBn: 'পুরান ঢাকা', x: -10, z: 320, radius: 50, color: '#ea580c', districtEn: 'Old Dhaka', districtBn: 'পুরান ঢাকা', kind: 'old_dhaka' },
  { id: 'islampur', nameEn: 'Islampur Market', nameBn: 'ইসলামপুর বাজার', x: 75, z: 332, radius: 42, color: '#eab308', districtEn: 'Old Dhaka · Islampur', districtBn: 'ইসলামপুর', kind: 'islampur' },
  { id: 'sadarghat', nameEn: 'Sadarghat Launch Terminal', nameBn: 'সদরঘাট লঞ্চ টার্মিনাল', x: 15, z: 365, radius: 45, color: '#38bdf8', districtEn: 'Sadarghat · Buriganga', districtBn: 'সদরঘাট · বুড়িগঙ্গা', kind: 'sadarghat' },
];

export const ROADS: RoadDef[] = [
  // Primary North-South Spine: Airport Road -> Banani -> Mohakhali -> Farmgate -> Shahbag -> DU -> Sadarghat
  { id: 'airport_rd', name: 'Airport–Bijoy Sarani Spine', x1: -20, z1: -365, x2: -20, z2: 360, width: 22, lanes: 4 },
  // Eastern Spine: Bashundhara -> Gulshan -> Hatirjheel -> Motijheel -> Old Dhaka East
  { id: 'pragati_rd', name: 'Pragati Sarani – Gulshan Ave', x1: 120, z1: -305, x2: 120, z2: 335, width: 20, lanes: 4 },
  // Far East Corridor: Jamuna -> Kamalapur
  { id: 'outer_east', name: 'Kuril – Kamalapur Ring', x1: 230, z1: -275, x2: 230, z2: 265, width: 16, lanes: 2 },
  // Western Corridor: Uttara -> Mirpur Rd -> Parliament -> Dhanmondi -> Chawkbazar
  { id: 'mirpur_rd', name: 'Mirpur Road', x1: -195, z1: -310, x2: -195, z2: 325, width: 18, lanes: 4 },
  // Parliament Avenue (connector)
  { id: 'manik_mia', name: 'Manik Mia Avenue', x1: -260, z1: 95, x2: 120, z2: 95, width: 18, lanes: 4 },
  // East-West Crossings (North to South)
  { id: 'airport_ew', name: 'Airport Approach Hwy', x1: -200, z1: -310, x2: 230, z2: -310, width: 18, lanes: 2 },
  { id: 'banani_gulshan', name: 'Banani–Gulshan 2 Bridge Rd', x1: -200, z1: -120, x2: 230, z2: -120, width: 18, lanes: 4 },
  { id: 'mohakhali_ew', name: 'Mohakhali–Gulshan 1 Link', x1: -195, z1: -45, x2: 165, z2: -45, width: 16, lanes: 2 },
  { id: 'hatirjheel_loop', name: 'Hatirjheel Waterfront Drive', x1: -20, z1: 20, x2: 230, z2: 20, width: 16, lanes: 2, isBridge: true },
  { id: 'shahbag_motijheel', name: 'Shahbag–Motijheel Link', x1: -200, z1: 175, x2: 245, z2: 175, width: 18, lanes: 4 },
  { id: 'du_kamalapur', name: 'Curzon–Shapla Chattar Rd', x1: -195, z1: 245, x2: 245, z2: 245, width: 16, lanes: 2 },
  { id: 'old_dhaka_ew', name: 'Chawkbazar–Islampur Rd', x1: -195, z1: 325, x2: 145, z2: 325, width: 14, lanes: 2 },
  // Secondary charming narrow Old Dhaka alleys
  { id: 'alley_1', name: 'Chawkbazar Bazar Lane', x1: -115, z1: 245, x2: -115, z2: 350, width: 10, lanes: 1 },
  { id: 'alley_2', name: 'Islampur Heritage Lane', x1: 48, z1: 245, x2: 48, z2: 355, width: 10, lanes: 1 },
  // Elevated Mohakhali Flyover ramp visual + drive line (offset above ground visually)
  { id: 'mohakhali_flyover', name: 'Mohakhali Flyover', x1: -20, z1: -102, x2: -20, z2: 8, width: 10, lanes: 2, elevated: true },
];

export const WATER_BODIES: WaterBodyDef[] = [
  { id: 'hatirjheel_lake', name: 'Hatirjheel Lake', x: 112, z: 38, width: 112, depth: 56, shape: 'crescent' },
  { id: 'parliament_lake', name: 'Sangshad Crescent Lake', x: -145, z: -2, width: 88, depth: 20, shape: 'rect' },
  { id: 'dhanmondi_lake', name: 'Dhanmondi Lake', x: -245, z: 155, width: 22, depth: 92, shape: 'rect' },
  { id: 'buriganga', name: 'Buriganga River', x: 0, z: 445, width: 960, depth: 145, shape: 'rect' },
];

export const CHA_STALL_SPOTS = [
  { x: -38, z: 82, labelBn: 'ফার্মগেট চা স্টল', labelEn: 'Farmgate Cha Stall' },
  { x: 56, z: 54, labelBn: 'হাতিরঝিল টি স্টল', labelEn: 'Hatirjheel Tea Corner' },
  { x: -46, z: 162, labelBn: 'টিএসসি চা দোকান', labelEn: 'TSC Cha Shop' },
  { x: -100, z: 312, labelBn: 'চকবাজার কাবাব ও চা', labelEn: 'Chawkbazar Snacks & Cha' },
  { x: 132, z: 194, labelBn: 'মতিঝিল টি স্টল', labelEn: 'Motijheel Tea Stall' },
  { x: 0, z: -134, labelBn: 'বনানী রোড ১১ ক্যাফে', labelEn: 'Banani Road 11 Cafe' },
];

export function getDistrictAt(x: number, z: number): LandmarkDef {
  let best = LANDMARKS[9]; // default Hatirjheel
  let bestScore = Infinity;
  for (const lm of LANDMARKS) {
    const dx = x - lm.x;
    const dz = z - lm.z;
    const dist = Math.hypot(dx, dz) / Math.max(lm.radius, 1);
    if (dist < bestScore) {
      bestScore = dist;
      best = lm;
    }
  }
  return best;
}

export function isPointOnRoad(x: number, z: number, margin = 0): boolean {
  for (const r of ROADS) {
    if (r.elevated) continue;
    const minX = Math.min(r.x1, r.x2) - r.width / 2 - margin;
    const maxX = Math.max(r.x1, r.x2) + r.width / 2 + margin;
    const minZ = Math.min(r.z1, r.z2) - r.width / 2 - margin;
    const maxZ = Math.max(r.z1, r.z2) + r.width / 2 + margin;
    if (x >= minX && x <= maxX && z >= minZ && z <= maxZ) {
      return true;
    }
  }
  return false;
}

export function isPointInWater(x: number, z: number): boolean {
  // Check bridges first so you can drive across water on roads
  for (const r of ROADS) {
    if (r.isBridge || r.id === 'airport_rd' || r.id === 'pragati_rd') {
      const minX = Math.min(r.x1, r.x2) - r.width / 2;
      const maxX = Math.max(r.x1, r.x2) + r.width / 2;
      const minZ = Math.min(r.z1, r.z2) - r.width / 2;
      const maxZ = Math.max(r.z1, r.z2) + r.width / 2;
      if (x >= minX && x <= maxX && z >= minZ && z <= maxZ) return false;
    }
  }
  for (const w of WATER_BODIES) {
    if (
      Math.abs(x - w.x) <= w.width / 2 - 2 &&
      Math.abs(z - w.z) <= w.depth / 2 - 2
    ) {
      return true;
    }
  }
  return false;
}

export function checkCollisionCircle(
  x: number,
  z: number,
  radius: number,
  colliders: ColliderBox[]
): { hit: boolean; pushX: number; pushZ: number } {
  let pushX = 0;
  let pushZ = 0;
  let hit = false;
  for (let i = 0; i < colliders.length; i++) {
    const c = colliders[i];
    const dx = x - c.x;
    const dz = z - c.z;
    const clampedX = Math.max(-c.hw, Math.min(c.hw, dx));
    const clampedZ = Math.max(-c.hd, Math.min(c.hd, dz));
    const distX = dx - clampedX;
    const distZ = dz - clampedZ;
    const distSq = distX * distX + distZ * distZ;
    if (distSq < radius * radius) {
      hit = true;
      const dist = Math.sqrt(distSq);
      if (dist > 0.0001) {
        const overlap = radius - dist;
        pushX += (distX / dist) * overlap;
        pushZ += (distZ / dist) * overlap;
      } else {
        // Inside center fallback
        const penX = c.hw + radius - Math.abs(dx);
        const penZ = c.hd + radius - Math.abs(dz);
        if (penX < penZ) {
          pushX += dx >= 0 ? penX : -penX;
        } else {
          pushZ += dz >= 0 ? penZ : -penZ;
        }
      }
    }
  }
  return { hit, pushX, pushZ };
}

export const SPAWN_POINT = {
  x: -8,
  y: 0,
  z: 82, // Central promenade between Farmgate, Parliament & Hatirjheel facing Parliament/Hatirjheel vista
  rotY: Math.PI * 0.85,
};
