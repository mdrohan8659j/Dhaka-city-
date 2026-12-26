import * as THREE from 'three';
import { DhakaTextureAtlas } from './textures';
import { CHA_STALL_SPOTS, ROADS, WATER_BODIES, isPointInWater, isPointOnRoad } from './worldData';
import { ColliderBox } from './types';

export interface DhakaCityAssets {
  root: THREE.Group;
  colliders: ColliderBox[];
  roadMaterials: THREE.MeshStandardMaterial[];
  lampBulbMat: THREE.MeshStandardMaterial;
  buildingWindowMats: THREE.MeshStandardMaterial[];
  waterMeshes: THREE.Mesh[];
  boats: { mesh: THREE.Group; baseX: number; z: number; speed: number; dir: 1 | -1 }[];
  missionBeacon: THREE.Group;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export function buildDhakaCity(tex: DhakaTextureAtlas): DhakaCityAssets {
  const root = new THREE.Group();
  root.name = 'real_dhaka_city';
  const colliders: ColliderBox[] = [];
  const roadMaterials: THREE.MeshStandardMaterial[] = [];
  const buildingWindowMats: THREE.MeshStandardMaterial[] = [];
  const waterMeshes: THREE.Mesh[] = [];
  const boats: { mesh: THREE.Group; baseX: number; z: number; speed: number; dir: 1 | -1 }[] = [];

  const rand = seededRand(19712026);

  // 1. Expansive terrain plane extending past horizon fog (never a floating slab!)
  const terrainMat = new THREE.MeshStandardMaterial({
    map: tex.grassMap,
    color: 0xffffff,
    roughness: 0.94,
    metalness: 0.0,
  });
  const terrain = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), terrainMat);
  terrain.rotation.x = -Math.PI / 2;
  terrain.position.y = 0;
  terrain.receiveShadow = true;
  root.add(terrain);

  // Urban concrete ground slabs for dense central areas so grass shows mostly in Ramna/Dhanmondi/outer suburbs
  const urbanBaseMat = new THREE.MeshStandardMaterial({
    map: tex.concreteMap,
    color: 0xc2beb5,
    roughness: 0.92,
    metalness: 0.02,
  });
  const addGroundPad = (x: number, z: number, w: number, d: number, y = 0.015) => {
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(w, d), urbanBaseMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(x, y, z);
    pad.receiveShadow = true;
    root.add(pad);
  };
  addGroundPad(0, 325, 390, 95, 0.015); // Old Dhaka dense pad
  addGroundPad(175, 205, 190, 115, 0.015); // Motijheel + Kamalapur pad
  addGroundPad(120, -82, 115, 130, 0.015); // Gulshan pad
  addGroundPad(4, 72, 34, 34, 0.02); // Central spawn promenade plaza

  // 2. Water bodies (Hatirjheel Lake, Parliament Crescent Lake, Dhanmondi Lake, Buriganga River)
  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x1a5368,
    roughness: 0.14,
    metalness: 0.42,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
  });
  for (const w of WATER_BODIES) {
    const wm = new THREE.Mesh(new THREE.PlaneGeometry(w.width, w.depth), waterMat);
    wm.rotation.x = -Math.PI / 2;
    wm.position.set(w.x, w.id === 'buriganga' ? 0.025 : 0.03, w.z);
    wm.receiveShadow = true;
    root.add(wm);
    waterMeshes.push(wm);

    // Concrete embankments along lakes / river
    if (w.id === 'buriganga') {
      const quay = new THREE.Mesh(
        new THREE.BoxGeometry(820, 0.65, 6),
        new THREE.MeshStandardMaterial({ color: 0x8d8981, roughness: 0.9 })
      );
      quay.position.set(0, 0.25, 372);
      root.add(quay);
    }
  }

  // 3. Complete Dhaka Road Network + Dashed Center Stripes + Mohakhali Flyover
  const stripeMat = new THREE.MeshBasicMaterial({
    color: 0xe6e0c8,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const sidewalkMat = new THREE.MeshStandardMaterial({ color: 0x9c988f, roughness: 0.9, metalness: 0.02 });
  const sharedRoadMat = new THREE.MeshStandardMaterial({
    map: tex.asphaltMap,
    bumpMap: tex.asphaltBump,
    bumpScale: 0.06,
    color: 0xffffff,
    roughness: 0.86,
    metalness: 0.04,
  });
  roadMaterials.push(sharedRoadMat);

  for (const r of ROADS) {
    const dx = r.x2 - r.x1;
    const dz = r.z2 - r.z1;
    const len = Math.hypot(dx, dz);
    const cx = (r.x1 + r.x2) / 2;
    const cz = (r.z1 + r.z2) / 2;
    const angle = Math.atan2(dx, dz);

    if (r.elevated) {
      // Mohakhali Flyover elevated deck + concrete piers + side barriers
      const deckY = 7.2;
      const deck = new THREE.Mesh(new THREE.BoxGeometry(r.width, 0.85, len), sharedRoadMat);
      deck.position.set(cx, deckY, cz);
      deck.rotation.y = angle;
      deck.castShadow = true;
      deck.receiveShadow = true;
      root.add(deck);

      const barrierGeo = new THREE.BoxGeometry(0.45, 0.9, len);
      const bLeft = new THREE.Mesh(barrierGeo, sidewalkMat);
      bLeft.position.set(cx - r.width / 2 + 0.2, deckY + 0.75, cz);
      const bRight = new THREE.Mesh(barrierGeo, sidewalkMat);
      bRight.position.set(cx + r.width / 2 - 0.2, deckY + 0.75, cz);
      root.add(bLeft, bRight);

      // Solid concrete sloped approach ramps anchored cleanly to y=0 at both ends
      const rampLen = 28;
      const rampTilt = Math.atan2(deckY, rampLen);
      const makeRamp = (startZ: number, dirSign: 1 | -1) => {
        const midZ = startZ + dirSign * (rampLen * 0.5);
        const ramp = new THREE.Mesh(new THREE.BoxGeometry(r.width, 0.8, Math.hypot(rampLen, deckY)), sharedRoadMat);
        ramp.position.set(cx, deckY * 0.5 - 0.1, midZ);
        // Positive tilt lowers +Z end; negative tilt lowers -Z end
        ramp.rotation.x = dirSign === 1 ? rampTilt : -rampTilt;
        ramp.castShadow = true;
        ramp.receiveShadow = true;
        root.add(ramp);

        // Grounded concrete abutment support under the ramp
        const wallH = deckY * 0.52;
        const wall = new THREE.Mesh(new THREE.BoxGeometry(r.width - 0.6, wallH, rampLen * 0.55), sidewalkMat);
        wall.position.set(cx, wallH * 0.5, startZ + dirSign * (rampLen * 0.25));
        root.add(wall);
      };
      makeRamp(r.z1, -1);
      makeRamp(r.z2, 1);

      // Piers
      for (let z = r.z1 + 10; z <= r.z2 - 10; z += 22) {
        const pier = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, deckY, 10), sidewalkMat);
        pier.position.set(cx, deckY / 2, z);
        root.add(pier);
      }
      continue;
    }

    const roadMesh = new THREE.Mesh(new THREE.BoxGeometry(r.width, 0.14, len + r.width), sharedRoadMat);
    roadMesh.position.set(cx, r.isBridge ? 0.24 : 0.07, cz);
    roadMesh.rotation.y = angle;
    roadMesh.receiveShadow = true;
    root.add(roadMesh);

    // Sidewalks recessed slightly below asphalt top so they NEVER draw white stripes across intersections!
    if (!r.isBridge && r.width >= 16) {
      const curbOff = r.width / 2 + 1.15;
      if (Math.abs(dz) > Math.abs(dx)) {
        const swL = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.11, len), sidewalkMat);
        swL.position.set(cx - curbOff, 0.055, cz);
        const swR = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.11, len), sidewalkMat);
        swR.position.set(cx + curbOff, 0.055, cz);
        swL.receiveShadow = true;
        swR.receiveShadow = true;
        root.add(swL, swR);
      } else {
        const swN = new THREE.Mesh(new THREE.BoxGeometry(len, 0.11, 2.3), sidewalkMat);
        swN.position.set(cx, 0.055, cz - curbOff);
        const swS = new THREE.Mesh(new THREE.BoxGeometry(len, 0.11, 2.3), sidewalkMat);
        swS.position.set(cx, 0.055, cz + curbOff);
        swN.receiveShadow = true;
        swS.receiveShadow = true;
        root.add(swN, swS);
      }
    }

    // Center dashed lane markings
    const dashCount = Math.floor(len / 9);
    const dashGeo = new THREE.PlaneGeometry(0.32, 3.6);
    for (let i = 1; i < dashCount; i++) {
      const t = i / dashCount;
      const d = new THREE.Mesh(dashGeo, stripeMat);
      d.rotation.x = -Math.PI / 2;
      d.rotation.z = -angle;
      d.position.set(r.x1 + dx * t, r.isBridge ? 0.32 : 0.15, r.z1 + dz * t);
      root.add(d);
    }
  }

  // 4. Shared Emissive Streetlamp Bulb Material (toggles warm glow at dusk/night)
  const lampBulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff5d6,
    emissive: 0xffc864,
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b4047, roughness: 0.45, metalness: 0.72 });
  const poleGeo = new THREE.CylinderGeometry(0.1, 0.15, 6.2, 6);
  const armGeo = new THREE.BoxGeometry(1.4, 0.12, 0.14);
  const bulbGeo = new THREE.BoxGeometry(0.55, 0.14, 0.28);

  const placeLamp = (x: number, z: number, faceDir: number) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = faceDir;
    const pole = new THREE.Mesh(poleGeo, poleMat);
    pole.position.y = 3.1;
    const arm = new THREE.Mesh(armGeo, poleMat);
    arm.position.set(0.65, 6.1, 0);
    const bulb = new THREE.Mesh(bulbGeo, lampBulbMat);
    bulb.position.set(1.2, 6.0, 0);
    g.add(pole, arm, bulb);
    root.add(g);
  };
  for (let z = -340; z <= 340; z += 42) {
    placeLamp(-32.5, z, 0);
    placeLamp(-7.5, z, Math.PI);
    if (z >= -280 && z <= 310) {
      placeLamp(108.5, z, 0);
      placeLamp(131.5, z, Math.PI);
    }
  }

  // 5. Iconic Landmarks of REAL DHAKA CITY!

  // (A) Hazrat Shahjalal International Airport (Far North)
  const airportGroup = new THREE.Group();
  airportGroup.position.set(0, 0, -420);
  const runway = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 155),
    new THREE.MeshStandardMaterial({ map: tex.runwayMap, roughness: 0.85, metalness: 0.04 })
  );
  runway.rotation.x = -Math.PI / 2;
  runway.rotation.z = Math.PI / 2; // East-West runway
  runway.position.set(0, 0.08, -28);
  airportGroup.add(runway);

  // Terminal building with curved modern canopy
  const termMat = new THREE.MeshStandardMaterial({ map: tex.concreteMap, color: 0xe6e8ec, roughness: 0.55, metalness: 0.25 });
  const termGlass = new THREE.MeshStandardMaterial({ color: 0x1c3a54, roughness: 0.12, metalness: 0.85 });
  const termBody = new THREE.Mesh(new THREE.BoxGeometry(72, 12, 22), termGlass);
  termBody.position.set(0, 6, 22);
  const termRoof = new THREE.Mesh(new THREE.BoxGeometry(82, 2.2, 29), termMat);
  termRoof.position.set(0, 12.8, 22);
  airportGroup.add(termBody, termRoof);
  colliders.push({ x: 0, z: -398, hw: 38, hd: 12, height: 14 });

  // ATC Control Tower
  const towerStem = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.8, 28, 12), termMat);
  towerStem.position.set(52, 14, 18);
  const towerCab = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 3.2, 5.5, 12), termGlass);
  towerCab.position.set(52, 29.5, 18);
  const towerTop = new THREE.Mesh(new THREE.CylinderGeometry(5.6, 5.6, 1.2, 12), termMat);
  towerTop.position.set(52, 32.8, 18);
  airportGroup.add(towerStem, towerCab, towerTop);
  colliders.push({ x: 52, z: -402, hw: 5, hd: 5, height: 34 });

  // Airport Signboard
  const airSign = new THREE.Mesh(
    new THREE.BoxGeometry(24, 3.5, 0.8),
    new THREE.MeshStandardMaterial({ color: 0x0f5132, emissive: 0x0b3a24, emissiveIntensity: 0.35 })
  );
  airSign.position.set(0, 15.6, 33);
  airportGroup.add(airSign);
  root.add(airportGroup);

  // (B) National Parliament Building (Jatiya Sangsad Bhaban — Louis Kahn brutalist icon!)
  const parGroup = new THREE.Group();
  parGroup.position.set(-145, 0, 40);
  const parMat = new THREE.MeshStandardMaterial({
    map: tex.parliamentMap,
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.08,
  });
  const parShadowMat = new THREE.MeshStandardMaterial({ color: 0x1e2228, roughness: 0.9 });
  const parBase = new THREE.Mesh(new THREE.CylinderGeometry(36, 40, 3.2, 8), parMat);
  parBase.position.y = 1.6;
  parGroup.add(parBase);

  const mainOct = new THREE.Mesh(new THREE.CylinderGeometry(22, 22, 28, 8), parMat);
  mainOct.position.y = 16;
  mainOct.castShadow = true;
  parGroup.add(mainOct);

  // Central towering octagonal roof crown
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(11.5, 13.5, 10, 8), parMat);
  crown.position.y = 33.5;
  crown.castShadow = true;
  parGroup.add(crown);

  // 4 Flanking brutalist blocks with signature circular/triangular recessed cutouts
  for (let i = 0; i < 4; i++) {
    const ang = (i * Math.PI) / 2 + Math.PI / 4;
    const block = new THREE.Mesh(new THREE.BoxGeometry(16, 22, 16), parMat);
    block.position.set(Math.cos(ang) * 20, 13, Math.sin(ang) * 20);
    block.rotation.y = -ang;
    block.castShadow = true;
    parGroup.add(block);
  }
  // Signature circular & triangular dark geometric cutouts on front & back facades
  [1, -1].forEach((side) => {
    const circleCut = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 6.8, 1.2, 24), parShadowMat);
    circleCut.rotation.x = Math.PI / 2;
    circleCut.position.set(0, 18, side * 20.6);
    parGroup.add(circleCut);
    const triCut = new THREE.Mesh(new THREE.ConeGeometry(5.6, 8.2, 3), parShadowMat);
    triCut.position.set(0, 9.5, side * 20.9);
    parGroup.add(triCut);
  });
  root.add(parGroup);
  colliders.push({ x: -145, z: 40, hw: 30, hd: 30, height: 38 });

  // (C) Hatirjheel Illuminated Arch Bridge
  const hjGroup = new THREE.Group();
  hjGroup.position.set(120, 0, 20);
  const archMat = new THREE.MeshStandardMaterial({
    color: 0xf4f6f8,
    emissive: 0x38bdf8,
    emissiveIntensity: 0.45,
    roughness: 0.25,
    metalness: 0.65,
  });
  const archCurve = new THREE.TorusGeometry(24, 0.72, 10, 32, Math.PI);
  const archL = new THREE.Mesh(archCurve, archMat);
  archL.position.set(0, 0.2, -9.5);
  const archR = new THREE.Mesh(archCurve, archMat);
  archR.position.set(0, 0.2, 9.5);
  hjGroup.add(archL, archR);
  // Suspension cables
  const cableMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.8, roughness: 0.2 });
  for (let cx = -18; cx <= 18; cx += 6) {
    const h = Math.sqrt(Math.max(1, 24 * 24 - cx * cx));
    const cL = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, h, 5), cableMat);
    cL.position.set(cx, h / 2, -9.5);
    const cR = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, h, 5), cableMat);
    cR.position.set(cx, h / 2, 9.5);
    hjGroup.add(cL, cR);
  }
  root.add(hjGroup);

  // (D) Shapla Chattar Monument (Motijheel Roundabout — Iconic blooming white water lily!)
  const shaplaGroup = new THREE.Group();
  shaplaGroup.position.set(140, 0, 215);
  const basin = new THREE.Mesh(
    new THREE.CylinderGeometry(9.5, 10.5, 1.1, 24),
    new THREE.MeshStandardMaterial({ color: 0xb6b2a9, roughness: 0.8 })
  );
  basin.position.y = 0.55;
  const basinWater = new THREE.Mesh(
    new THREE.CylinderGeometry(8.5, 8.5, 0.25, 24),
    new THREE.MeshStandardMaterial({ color: 0x0e7490, roughness: 0.12, metalness: 0.45 })
  );
  basinWater.position.y = 1.05;
  const lilyMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.1, emissive: 0xe2e8f0, emissiveIntensity: 0.15 });
  const centerBud = new THREE.Mesh(new THREE.ConeGeometry(1.1, 4.4, 10), lilyMat);
  centerBud.position.y = 3.2;
  shaplaGroup.add(basin, basinWater, centerBud);
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI * 2) / 8;
    const petal = new THREE.Mesh(new THREE.ConeGeometry(1.15, 4.2, 6), lilyMat);
    petal.position.set(Math.cos(a) * 2.2, 2.35, Math.sin(a) * 2.2);
    petal.rotation.z = -Math.cos(a) * 0.65;
    petal.rotation.x = Math.sin(a) * 0.65;
    shaplaGroup.add(petal);
  }
  root.add(shaplaGroup);
  colliders.push({ x: 140, z: 215, hw: 7, hd: 7, height: 6 });

  // (E) Kamalapur Railway Station (Iconic jagged parabolic roof shells!)
  const kamGroup = new THREE.Group();
  kamGroup.position.set(262, 0, 195);
  const kamConcrete = new THREE.MeshStandardMaterial({ color: 0xd9c9a8, roughness: 0.78 });
  const kamBase = new THREE.Mesh(new THREE.BoxGeometry(20, 8, 56), new THREE.MeshStandardMaterial({ color: 0x3b3530, roughness: 0.85 }));
  kamBase.position.y = 4;
  kamGroup.add(kamBase);
  for (let z = -22; z <= 22; z += 11) {
    const shell = new THREE.Mesh(new THREE.ConeGeometry(7.2, 8.5, 4), kamConcrete);
    shell.rotation.y = Math.PI / 4;
    shell.position.set(0, 11.2, z);
    kamGroup.add(shell);
  }
  // Railway tracks behind station
  const railMat = new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.85, roughness: 0.35 });
  for (const rx of [16, 20]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.18, 120), railMat);
    rail.position.set(rx, 0.1, 0);
    kamGroup.add(rail);
  }
  root.add(kamGroup);
  colliders.push({ x: 262, z: 195, hw: 11, hd: 29, height: 15 });

  // (F) Dhaka University — Curzon Hall Terracotta Heritage Building
  const duGroup = new THREE.Group();
  duGroup.position.set(-64, 0, 224);
  const brickMat = new THREE.MeshStandardMaterial({ map: tex.terracottaMap, color: 0xffffff, roughness: 0.82 });
  const domeMat = new THREE.MeshStandardMaterial({ color: 0xf4eee1, roughness: 0.48 });
  const duMain = new THREE.Mesh(new THREE.BoxGeometry(36, 11.5, 16), brickMat);
  duMain.position.y = 5.75;
  duMain.castShadow = true;
  duGroup.add(duMain);
  for (const dx of [-14, 0, 14]) {
    const dome = new THREE.Mesh(new THREE.SphereGeometry(dx === 0 ? 4.2 : 2.6, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), domeMat);
    dome.position.set(dx, 11.5, 0);
    duGroup.add(dome);
  }
  // Arched white trim colonnade
  for (let ax = -15; ax <= 15; ax += 5) {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 7.5, 8), domeMat);
    col.position.set(ax, 3.75, 8.2);
    duGroup.add(col);
  }
  root.add(duGroup);
  colliders.push({ x: -64, z: 224, hw: 19, hd: 9, height: 15 });

  // (G) Jamuna Future Park Mega Mall
  const jamGroup = new THREE.Group();
  jamGroup.position.set(178, 0, -185);
  const jamGlass = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.14, metalness: 0.82 });
  const jamBody = new THREE.Mesh(new THREE.BoxGeometry(46, 20, 32), jamGlass);
  jamBody.position.y = 10;
  const jamGoldBand = new THREE.Mesh(
    new THREE.BoxGeometry(47.2, 2.2, 33.2),
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.3, metalness: 0.72 })
  );
  jamGoldBand.position.y = 18.5;
  jamGroup.add(jamBody, jamGoldBand);
  root.add(jamGroup);
  colliders.push({ x: 178, z: -185, hw: 24, hd: 17, height: 21 });

  // (H) Old Dhaka Mosque with Crescent Dome & Twin Minarets
  const mosqueGroup = new THREE.Group();
  mosqueGroup.position.set(-72, 0, 302);
  const mWall = new THREE.Mesh(new THREE.BoxGeometry(18, 9, 14), new THREE.MeshStandardMaterial({ color: 0xede6d6, roughness: 0.75 }));
  mWall.position.y = 4.5;
  const mDome = new THREE.Mesh(
    new THREE.SphereGeometry(5.2, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.35, metalness: 0.2 })
  );
  mDome.position.y = 9;
  const minGeo = new THREE.CylinderGeometry(0.65, 0.9, 20, 10);
  const min1 = new THREE.Mesh(minGeo, domeMat);
  min1.position.set(-8.5, 10, 6.2);
  const min2 = new THREE.Mesh(minGeo, domeMat);
  min2.position.set(8.5, 10, 6.2);
  mosqueGroup.add(mWall, mDome, min1, min2);
  root.add(mosqueGroup);
  colliders.push({ x: -72, z: 302, hw: 9.5, hd: 7.5, height: 20 });

  // (I) Sadarghat Launch Terminal Piers & Animated Buriganga Boats!
  const pierMat = new THREE.MeshStandardMaterial({ color: 0x6b5848, roughness: 0.9 });
  for (const px of [-24, 15, 56]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(9, 1.1, 28), pierMat);
    pier.position.set(px, 0.45, 382);
    root.add(pier);
  }
  // Launch boats cruising on Buriganga
  const makeLaunch = (color: number, scale: number): THREE.Group => {
    const b = new THREE.Group();
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(5.2 * scale, 1.8 * scale, 18 * scale),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.6 })
    );
    hull.position.y = 0.9 * scale;
    const deck1 = new THREE.Mesh(
      new THREE.BoxGeometry(4.6 * scale, 2.1 * scale, 14 * scale),
      new THREE.MeshStandardMaterial({ color, roughness: 0.45 })
    );
    deck1.position.y = 2.6 * scale;
    const deck2 = new THREE.Mesh(
      new THREE.BoxGeometry(3.8 * scale, 1.6 * scale, 9.5 * scale),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    deck2.position.y = 4.3 * scale;
    b.rotation.y = Math.PI / 2;
    b.add(hull, deck1, deck2);
    return b;
  };
  [
    { x: -120, z: 418, speed: 5.5, dir: 1 as const, col: 0x1d4ed8, s: 1.0 },
    { x: 60, z: 446, speed: 4.2, dir: -1 as const, col: 0x0f766e, s: 1.15 },
    { x: 185, z: 425, speed: 6.0, dir: -1 as const, col: 0xb45309, s: 0.85 },
    { x: -240, z: 465, speed: 3.8, dir: 1 as const, col: 0xbe123c, s: 1.05 },
  ].forEach((bDef) => {
    const mesh = makeLaunch(bDef.col, bDef.s);
    mesh.position.set(bDef.x, 0.05, bDef.z);
    root.add(mesh);
    boats.push({ mesh, baseX: bDef.x, z: bDef.z, speed: bDef.speed, dir: bDef.dir });
  });

  // 6. Cha Stalls & Street Vendors (Bengali signboards + warm glowing lanterns!)
  const stallAwningMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.85 });
  const counterMat = new THREE.MeshStandardMaterial({ color: 0x6b4f3a, roughness: 0.8 });
  CHA_STALL_SPOTS.forEach((spot, i) => {
    const sg = new THREE.Group();
    sg.position.set(spot.x, 0, spot.z);
    const counter = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.05, 1.6), counterMat);
    counter.position.y = 0.52;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.22, 2.5), stallAwningMat);
    roof.position.y = 2.65;
    roof.rotation.x = 0.08;
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 1.1),
      new THREE.MeshStandardMaterial({
        map: tex.shopSigns[i % tex.shopSigns.length],
        roughness: 0.45,
        emissive: 0x222222,
        emissiveIntensity: 0.25,
      })
    );
    sign.position.set(0, 3.18, 1.15);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 8, 8), lampBulbMat);
    lamp.position.set(0, 2.35, 0.4);
    sg.add(counter, roof, sign, lamp);
    root.add(sg);
  });

  // 7. Procedural City Buildings Across Every Neighborhood (avoiding roads, water & landmarks)
  const facadeMats = tex.buildingFacades.map((map) => {
    const m = new THREE.MeshStandardMaterial({
      map,
      color: 0xffffff,
      roughness: 0.68,
      metalness: 0.14,
      emissive: 0x000000,
      emissiveIntensity: 0.0,
    });
    buildingWindowMats.push(m);
    return m;
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x6b6f75, roughness: 0.88, metalness: 0.05 });

  const landmarkClearZones = [
    { x: 0, z: -420, r: 90 },
    { x: -145, z: 40, r: 58 },
    { x: 140, z: 215, r: 28 },
    { x: 262, z: 195, r: 46 },
    { x: -64, z: 224, r: 36 },
    { x: 178, z: -185, r: 42 },
    { x: -72, z: 302, r: 24 },
    { x: 48, z: 175, r: 42 }, // Ramna Park stays green!
    { x: -8, z: 82, r: 22 }, // Clear player spawn promenade
  ];

  let placedBuildings = 0;
  for (let gx = -310; gx <= 310; gx += 29) {
    for (let gz = -335; gz <= 345; gz += 29) {
      const bx = gx + (rand() - 0.5) * 8;
      const bz = gz + (rand() - 0.5) * 8;
      if (isPointOnRoad(bx, bz, 11.5)) continue;
      if (isPointInWater(bx, bz)) continue;
      if (landmarkClearZones.some((lz) => Math.hypot(bx - lz.x, bz - lz.z) < lz.r)) continue;
      if (CHA_STALL_SPOTS.some((s) => Math.hypot(bx - s.x, bz - s.z) < 12)) continue;

      const isGulshanMotijheel = (bx > 80 && bz < -20 && bz > -200) || (bx > 100 && bz > 150 && bz < 260);
      const isOldDhaka = bz > 275;
      const isUttara = bz < -220;

      const w = 13 + rand() * (isOldDhaka ? 5 : 8);
      const d = 13 + rand() * (isOldDhaka ? 5 : 8);
      const h = isGulshanMotijheel
        ? 22 + rand() * 34
        : isUttara
        ? 14 + rand() * 14
        : isOldDhaka
        ? 8 + rand() * 11
        : 11 + rand() * 18;

      const fMat = isGulshanMotijheel
        ? facadeMats[1]
        : isOldDhaka
        ? facadeMats[2]
        : facadeMats[Math.floor(rand() * facadeMats.length)];

      const bMesh = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        [fMat, fMat, roofMat, roofMat, fMat, fMat]
      );
      bMesh.position.set(bx, h / 2, bz);
      bMesh.castShadow = placedBuildings % 3 === 0;
      bMesh.receiveShadow = true;
      root.add(bMesh);

      // Rooftop water tank / penthouse detail on select buildings for authentic Dhaka skyline!
      if (placedBuildings % 4 === 0) {
        const tank = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 3.2), roofMat);
        tank.position.set(bx + w * 0.18, h + 1.1, bz - d * 0.15);
        root.add(tank);
      }

      colliders.push({ x: bx, z: bz, hw: w / 2, hd: d / 2, height: h });
      placedBuildings++;
    }
  }

  // 8. Lush InstancedMesh Tropical Trees (Ramna Park, Dhanmondi, Banani, Airport Road & Horizon Grove!)
  const treePositions: { x: number; z: number; s: number }[] = [];
  for (let i = 0; i < 240; i++) {
    let tx = (rand() - 0.5) * 760;
    let tz = -420 + rand() * 790;
    // Extra density in Ramna Park & Dhanmondi Lake banks
    if (i < 42) {
      tx = 20 + rand() * 68;
      tz = 135 + rand() * 72;
    } else if (i < 74) {
      tx = -265 + rand() * 48;
      tz = 100 + rand() * 110;
    }
    if (isPointOnRoad(tx, tz, 8)) continue;
    if (isPointInWater(tx, tz)) continue;
    if (colliders.some((c) => Math.abs(tx - c.x) < c.hw + 3.5 && Math.abs(tz - c.z) < c.hd + 3.5)) continue;
    treePositions.push({ x: tx, z: tz, s: 0.78 + rand() * 0.65 });
  }
  const trunkGeo = new THREE.CylinderGeometry(0.32, 0.48, 4.2, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4f3a29, roughness: 0.92 });
  const crownGeo = new THREE.DodecahedronGeometry(2.8, 0);
  const crownMat = new THREE.MeshStandardMaterial({ color: 0x3b6e2f, roughness: 0.88, metalness: 0.0 });

  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treePositions.length);
  const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treePositions.length);
  const dummy = new THREE.Object3D();
  const tint = new THREE.Color();
  treePositions.forEach((tp, idx) => {
    dummy.position.set(tp.x, 2.1 * tp.s, tp.z);
    dummy.scale.set(tp.s, tp.s, tp.s);
    dummy.rotation.y = rand() * Math.PI * 2;
    dummy.updateMatrix();
    trunks.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(tp.x, 5.1 * tp.s, tp.z);
    dummy.scale.set(tp.s * 1.08, tp.s * 0.88, tp.s * 1.08);
    dummy.updateMatrix();
    crowns.setMatrixAt(idx, dummy.matrix);
    tint.setHSL(0.27 + (rand() - 0.5) * 0.06, 0.36 + rand() * 0.14, 0.28 + rand() * 0.1);
    crowns.setColorAt(idx, tint);
  });
  trunks.instanceMatrix.needsUpdate = true;
  crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
  trunks.computeBoundingSphere();
  crowns.computeBoundingSphere();
  root.add(trunks, crowns);

  // 9. Mission Waypoint Beacon (golden glowing cylinder ring in the world)
  const missionBeacon = new THREE.Group();
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(4.2, 0.22, 8, 28),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.9 })
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.45;
  const pillar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.45, 1.8, 38, 12, 1, true),
    new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })
  );
  pillar.position.y = 19;
  missionBeacon.add(ring, pillar);
  root.add(missionBeacon);

  return {
    root,
    colliders,
    roadMaterials,
    lampBulbMat,
    buildingWindowMats,
    waterMeshes,
    boats,
    missionBeacon,
  };
}
