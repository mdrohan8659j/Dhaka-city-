import * as THREE from 'three';
import { DhakaTextureAtlas } from './textures';
import { VEHICLE_SPECS } from './worldData';
import { VehicleType } from './types';

export interface VehicleRig {
  root: THREE.Group;
  body: THREE.Group;
  wheels: THREE.Mesh[];
  headlights: THREE.Mesh[];
  brakeLights: THREE.Mesh[];
  beaconLeft?: THREE.Mesh;
  beaconRight?: THREE.Mesh;
  type: VehicleType;
}

/**
 * Builds composite 5-12 part realistic Bangladeshi vehicles pivoted at bottom-center (y = 0).
 * Forward direction is +Z inside local coordinates.
 */
export function buildVehicleRig(type: VehicleType, tex: DhakaTextureAtlas): VehicleRig {
  const spec = VEHICLE_SPECS[type] ?? VEHICLE_SPECS.sedan;
  const root = new THREE.Group();
  root.name = `vehicle_${type}`;

  const body = new THREE.Group();
  root.add(body);

  const wheels: THREE.Mesh[] = [];
  const headlights: THREE.Mesh[] = [];
  const brakeLights: THREE.Mesh[] = [];
  let beaconLeft: THREE.Mesh | undefined;
  let beaconRight: THREE.Mesh | undefined;

  // Soft contact shadow disc
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(spec.width * 1.45, spec.length * 1.2),
    new THREE.MeshBasicMaterial({
      map: tex.contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.58,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.03;
  root.add(shadow);

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: spec.color,
    roughness: type === 'bus' || type === 'truck' ? 0.52 : 0.24,
    metalness: type === 'rickshaw' ? 0.15 : 0.58,
    clearcoat: type === 'sedan' || type === 'taxi' || type === 'police' ? 0.9 : 0.25,
    clearcoatRoughness: 0.15,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: spec.accentColor,
    roughness: 0.55,
    metalness: 0.35,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x162433,
    roughness: 0.08,
    metalness: 0.85,
  });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x1a1c20, roughness: 0.92, metalness: 0.05 });
  const rimMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.28, metalness: 0.88 });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xfff8dc,
    emissive: 0xffefc0,
    emissiveIntensity: 0.4,
    roughness: 0.15,
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    emissive: 0xef4444,
    emissiveIntensity: 0.25,
    roughness: 0.2,
  });

  const addWheel = (x: number, y: number, z: number, radius = 0.34, width = 0.22) => {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, width, 12), tireMat);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(x, y, z);
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.02, 8), rimMat);
    wheel.add(rim);
    root.add(wheel);
    wheels.push(wheel);
  };

  const addHeadPair = (halfW: number, y: number, z: number, size = 0.22) => {
    const l = new THREE.Mesh(new THREE.BoxGeometry(size, size * 0.55, 0.08), headMat.clone());
    l.position.set(-halfW, y, z);
    const r = new THREE.Mesh(new THREE.BoxGeometry(size, size * 0.55, 0.08), headMat.clone());
    r.position.set(halfW, y, z);
    body.add(l, r);
    headlights.push(l, r);
  };

  const addBrakePair = (halfW: number, y: number, z: number, size = 0.26) => {
    const l = new THREE.Mesh(new THREE.BoxGeometry(size, size * 0.48, 0.08), brakeMat.clone());
    l.position.set(-halfW, y, z);
    const r = new THREE.Mesh(new THREE.BoxGeometry(size, size * 0.48, 0.08), brakeMat.clone());
    r.position.set(halfW, y, z);
    body.add(l, r);
    brakeLights.push(l, r);
  };

  if (type === 'cng') {
    // Authentic green Dhaka CNG Auto-Rickshaw
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.48, 2.5), paintMat);
    base.position.set(0, 0.56, -0.05);
    base.castShadow = true;
    body.add(base);

    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.55, 0.65), paintMat);
    nose.position.set(0, 0.62, 1.12);
    nose.rotation.x = 0.2;
    body.add(nose);

    // Black curved canopy roof + cage pillars
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.16, 2.15), accentMat);
    roof.position.set(0, 1.66, -0.15);
    body.add(roof);

    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.56, 0.06), glassMat);
    windshield.position.set(0, 1.24, 0.88);
    windshield.rotation.x = -0.18;
    body.add(windshield);

    [
      [-0.64, -1.0],
      [0.64, -1.0],
      [-0.64, 0.72],
      [0.64, 0.72],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.9, 6), rimMat);
      post.position.set(px, 1.22, pz);
      body.add(post);
    });

    // Front single wheel + twin rear wheels
    addWheel(0, 0.28, 1.22, 0.26, 0.16);
    addWheel(-0.68, 0.28, -0.82, 0.28, 0.18);
    addWheel(0.68, 0.28, -0.82, 0.28, 0.18);

    // Iconic central front headlight
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 10), headMat.clone());
    hl.rotation.x = Math.PI / 2;
    hl.position.set(0, 0.68, 1.44);
    body.add(hl);
    headlights.push(hl);
    addBrakePair(0.5, 0.66, -1.32, 0.18);
  } else if (type === 'rickshaw') {
    // Artisan Bangladeshi Cycle Rickshaw
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.14, 1.45), accentMat);
    frame.position.set(0, 0.52, -0.35);
    body.add(frame);

    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.42, 0.58), paintMat);
    seat.position.set(0, 0.78, -0.58);
    body.add(seat);

    // Painted floral hood canopy
    const hoodMat = new THREE.MeshStandardMaterial({
      map: tex.rickshawHood,
      roughness: 0.7,
      metalness: 0.05,
    });
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 1.06, 12, 1, false, 0, Math.PI), hoodMat);
    hood.rotation.z = Math.PI / 2;
    hood.rotation.y = Math.PI / 2;
    hood.position.set(0, 1.15, -0.58);
    body.add(hood);

    // Front stem & handlebars
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.05, 6), rimMat);
    stem.position.set(0, 0.85, 0.85);
    stem.rotation.x = -0.15;
    body.add(stem);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.64, 6), rimMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.28, 0.78);
    body.add(bar);

    addWheel(0, 0.36, 0.96, 0.36, 0.07);
    addWheel(-0.56, 0.36, -0.56, 0.36, 0.07);
    addWheel(0.56, 0.36, -0.56, 0.36, 0.07);
  } else if (type === 'bus') {
    // Dhaka City Bus with custom livery texture
    const busMat = new THREE.MeshStandardMaterial({
      map: tex.busLivery,
      roughness: 0.48,
      metalness: 0.25,
    });
    const hull = new THREE.Mesh(
      new THREE.BoxGeometry(2.48, 2.42, 8.4),
      [busMat, busMat, paintMat, accentMat, paintMat, paintMat]
    );
    hull.position.set(0, 1.72, 0);
    hull.castShadow = true;
    body.add(hull);

    // Front windshield & destination box
    const frontGlass = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.92, 0.08), glassMat);
    frontGlass.position.set(0, 2.1, 4.21);
    body.add(frontGlass);
    const roofRack = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 5.8), accentMat);
    roofRack.position.set(0, 2.98, -0.3);
    body.add(roofRack);

    addWheel(-1.18, 0.46, 2.6, 0.46, 0.3);
    addWheel(1.18, 0.46, 2.6, 0.46, 0.3);
    addWheel(-1.18, 0.46, -2.5, 0.46, 0.3);
    addWheel(1.18, 0.46, -2.5, 0.46, 0.3);

    addHeadPair(0.86, 0.85, 4.22, 0.34);
    addBrakePair(0.88, 1.0, -4.22, 0.32);
  } else if (type === 'motorbike') {
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.5, 1.45), accentMat);
    chassis.position.set(0, 0.62, 0);
    body.add(chassis);
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.28, 0.68), paintMat);
    tank.position.set(0, 0.88, 0.22);
    body.add(tank);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.72), tireMat);
    seat.position.set(0, 0.82, -0.42);
    body.add(seat);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.74, 6), rimMat);
    bar.rotation.z = Math.PI / 2;
    bar.position.set(0, 1.06, 0.58);
    body.add(bar);
    const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.88, 8), rimMat);
    exhaust.rotation.x = Math.PI / 2;
    exhaust.position.set(0.24, 0.44, -0.52);
    body.add(exhaust);

    addWheel(0, 0.32, 0.74, 0.32, 0.14);
    addWheel(0, 0.32, -0.7, 0.32, 0.16);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), headMat.clone());
    hl.position.set(0, 0.92, 0.76);
    body.add(hl);
    headlights.push(hl);
    addBrakePair(0, 0.78, -0.94, 0.16);
  } else if (type === 'truck') {
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.38, 2.1, 2.35), paintMat);
    cab.position.set(0, 1.55, 2.3);
    cab.castShadow = true;
    body.add(cab);
    const wind = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.78, 0.08), glassMat);
    wind.position.set(0, 1.9, 3.49);
    body.add(wind);
    const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.44, 2.25, 4.7), accentMat);
    cargo.position.set(0, 1.72, -1.25);
    cargo.castShadow = true;
    body.add(cargo);

    addWheel(-1.14, 0.48, 2.35, 0.48, 0.3);
    addWheel(1.14, 0.48, 2.35, 0.48, 0.3);
    addWheel(-1.14, 0.48, -2.1, 0.48, 0.32);
    addWheel(1.14, 0.48, -2.1, 0.48, 0.32);
    addHeadPair(0.84, 0.86, 3.5, 0.32);
    addBrakePair(0.84, 0.84, -3.62, 0.3);
  } else {
    // Sedan, Taxi, Police SUV, Ambulance
    const isSuv = type === 'police' || type === 'ambulance';
    const len = spec.length;
    const w = spec.width;

    const lower = new THREE.Mesh(new THREE.BoxGeometry(w, isSuv ? 0.88 : 0.62, len), paintMat);
    lower.position.set(0, isSuv ? 0.78 : 0.64, 0);
    lower.castShadow = true;
    body.add(lower);

    const cabinLen = type === 'ambulance' ? len * 0.74 : isSuv ? len * 0.62 : len * 0.48;
    const cabinZ = type === 'ambulance' ? -0.32 : isSuv ? -0.2 : -0.14;
    const cabinY = isSuv ? 1.54 : 1.18;
    const cabinH = isSuv ? 0.74 : 0.56;

    // Lower pillar shell & solid roof cap
    const roofCap = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.84, 0.1, cabinLen * 0.92),
      type === 'police' ? accentMat : paintMat
    );
    roofCap.position.set(0, cabinY + cabinH / 2 - 0.02, cabinZ);
    body.add(roofCap);

    // Full wrap-around tinted greenhouse glass visible from front, rear, and sides!
    const winBand = new THREE.Mesh(
      new THREE.BoxGeometry(w * 0.86, cabinH * 0.86, cabinLen * 0.96),
      glassMat
    );
    winBand.position.set(0, cabinY - 0.02, cabinZ);
    body.add(winBand);

    // Sleek A/B/C roof pillars framing the glass
    const pillarMat = type === 'police' ? accentMat : paintMat;
    [-w * 0.415, w * 0.415].forEach((px) => {
      const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, cabinH, 0.09), pillarMat);
      aPillar.position.set(px, cabinY, cabinZ + cabinLen * 0.44);
      const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.08, cabinH, 0.11), pillarMat);
      bPillar.position.set(px, cabinY, cabinZ);
      const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.09, cabinH, 0.12), pillarMat);
      cPillar.position.set(px, cabinY, cabinZ - cabinLen * 0.44);
      body.add(aPillar, bPillar, cPillar);
    });

    // Side mirrors
    const mirrorGeo = new THREE.BoxGeometry(0.18, 0.1, 0.12);
    const lMirror = new THREE.Mesh(mirrorGeo, accentMat);
    lMirror.position.set(-w * 0.52, isSuv ? 1.24 : 0.96, cabinZ + cabinLen * 0.4);
    const rMirror = new THREE.Mesh(mirrorGeo, accentMat);
    rMirror.position.set(w * 0.52, isSuv ? 1.24 : 0.96, cabinZ + cabinLen * 0.4);
    body.add(lMirror, rMirror);

    // Hood / Trunk accent grooves & front radiator grille
    const grille = new THREE.Mesh(new THREE.BoxGeometry(w * 0.56, 0.24, 0.08), accentMat);
    grille.position.set(0, 0.62, len / 2 + 0.01);
    body.add(grille);

    const licensePlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.54, 0.14, 0.06),
      new THREE.MeshStandardMaterial({ color: 0x0f5132, roughness: 0.4 })
    );
    licensePlate.position.set(0, 0.48, -len / 2 - 0.02);
    body.add(licensePlate);

    // Grille & bumpers
    const bumper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.2, 0.16), accentMat);
    bumper.position.set(0, 0.38, len / 2);
    body.add(bumper);
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(w + 0.04, 0.2, 0.16), accentMat);
    rearBumper.position.set(0, 0.38, -len / 2);
    body.add(rearBumper);

    // Taxi roof topper
    if (type === 'taxi') {
      const sign = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.16, 0.22),
        new THREE.MeshStandardMaterial({ color: 0x16191d, emissive: 0xfacc15, emissiveIntensity: 0.45 })
      );
      sign.position.set(0, 1.58, 0.0);
      body.add(sign);
    }

    // Police / Ambulance rooftop lightbar
    if (type === 'police' || type === 'ambulance') {
      const barBase = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.26), accentMat);
      barBase.position.set(0, isSuv ? 2.02 : 1.56, 0.3);
      body.add(barBase);
      beaconLeft = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.14, 0.24),
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 1.8 })
      );
      beaconLeft.position.set(-0.34, isSuv ? 2.1 : 1.62, 0.3);
      beaconRight = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.14, 0.24),
        new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x3b82f6, emissiveIntensity: 1.8 })
      );
      beaconRight.position.set(0.34, isSuv ? 2.1 : 1.62, 0.3);
      body.add(beaconLeft, beaconRight);
    }

    const wx = w / 2 - 0.06;
    const wzF = len * 0.32;
    const wzB = -len * 0.31;
    addWheel(-wx, 0.34, wzF, 0.34, 0.22);
    addWheel(wx, 0.34, wzF, 0.34, 0.22);
    addWheel(-wx, 0.34, wzB, 0.34, 0.22);
    addWheel(wx, 0.34, wzB, 0.34, 0.22);

    addHeadPair(w * 0.36, 0.68, len / 2 + 0.02, 0.32);
    addBrakePair(w * 0.36, 0.72, -len / 2 - 0.02, 0.34);
  }

  return {
    root,
    body,
    wheels,
    headlights,
    brakeLights,
    beaconLeft,
    beaconRight,
    type,
  };
}
