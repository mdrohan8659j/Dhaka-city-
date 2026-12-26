import * as THREE from 'three';
import { CharacterProfile } from './types';

export interface CharacterRig {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftEyelid: THREE.Mesh;
  rightEyelid: THREE.Mesh;
  mouth: THREE.Mesh;
  shadowDisc: THREE.Mesh;
  stridePhase: number;
  blinkTimer: number;
}

/**
 * Builds a composite realistic multi-part human character pivoted at bottom-center (y = 0).
 * Varies roughness/metalness across skin, fabric, hair, denim, and leather footwear.
 */
export function buildCharacterRig(
  profile: CharacterProfile,
  contactShadowMap: THREE.CanvasTexture
): CharacterRig {
  const c = profile.outfitColors;
  const root = new THREE.Group();
  root.name = `character_${profile.id}`;

  const skinMat = new THREE.MeshStandardMaterial({
    color: c.skin,
    roughness: 0.62,
    metalness: 0.04,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: c.hair,
    roughness: 0.78,
    metalness: 0.06,
  });
  const outerMat = new THREE.MeshStandardMaterial({
    color: c.outerwear,
    roughness: 0.85,
    metalness: 0.04,
  });
  const innerMat = new THREE.MeshStandardMaterial({
    color: c.innerwear,
    roughness: 0.9,
    metalness: 0.0,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: c.pants,
    roughness: 0.88,
    metalness: 0.02,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: c.shoes,
    roughness: 0.42,
    metalness: 0.14,
  });
  const beltMat = new THREE.MeshStandardMaterial({
    color: 0x241911,
    roughness: 0.38,
    metalness: 0.25,
  });
  const buckleMat = new THREE.MeshStandardMaterial({
    color: 0xc2b280,
    roughness: 0.22,
    metalness: 0.88,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.15 });
  const pupilMat = new THREE.MeshStandardMaterial({ color: 0x1a1310, roughness: 0.1 });
  const mouthMat = new THREE.MeshStandardMaterial({ color: 0x7c4338, roughness: 0.6 });

  // Soft radial contact shadow flush with ground
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 20),
    new THREE.MeshBasicMaterial({
      map: contactShadowMap,
      transparent: true,
      depthWrite: false,
      opacity: 0.62,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.02;
  root.add(shadowDisc);

  // Pelvis / Waist anchor (height 0.92m)
  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.16, 0.2), pantsMat);
  pelvis.position.y = 0.9;
  pelvis.castShadow = true;
  root.add(pelvis);

  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.335, 0.042, 0.215), beltMat);
  belt.position.y = 0.97;
  root.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.048, 0.03), buckleMat);
  buckle.position.set(0, 0.97, 0.105);
  root.add(buckle);

  // Legs (pivoted at hip)
  const makeLeg = (side: -1 | 1): THREE.Group => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.1, 0.86, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.074, 0.42, 10), pantsMat);
    thigh.position.y = -0.21;
    thigh.castShadow = true;
    leg.add(thigh);

    const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.056, 0.4, 10), pantsMat);
    calf.position.y = -0.58;
    calf.castShadow = true;
    leg.add(calf);

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.095, 0.24), shoeMat);
    shoe.position.set(0, -0.81, 0.055);
    shoe.castShadow = true;
    leg.add(shoe);

    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);
  root.add(leftLeg, rightLeg);

  // Torso group (pivoted at waist)
  const torso = new THREE.Group();
  torso.position.y = 0.97;
  root.add(torso);

  // Inner shirt/panjabi front
  const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.165, 0.54, 12), innerMat);
  chest.scale.set(1.06, 1, 0.72);
  chest.position.y = 0.27;
  chest.castShadow = true;
  torso.add(chest);

  // Layered open jacket / overshirt left & right panels
  const leftPanel = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.54, 0.255), outerMat);
  leftPanel.position.set(-0.125, 0.27, -0.005);
  leftPanel.castShadow = true;
  const rightPanel = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.54, 0.255), outerMat);
  rightPanel.position.set(0.125, 0.27, -0.005);
  rightPanel.castShadow = true;
  const backPanel = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.54, 0.1), outerMat);
  backPanel.position.set(0, 0.27, -0.095);
  backPanel.castShadow = true;
  torso.add(leftPanel, rightPanel, backPanel);

  // Collar trim
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.025, 8, 16, Math.PI * 1.45), outerMat);
  collar.rotation.x = Math.PI / 2;
  collar.rotation.z = Math.PI * 0.78;
  collar.position.set(0, 0.54, -0.005);
  torso.add(collar);

  // Arms (pivoted at shoulder)
  const makeArm = (side: -1 | 1): THREE.Group => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.255, 0.48, 0);

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.3, 10), outerMat);
    upper.position.y = -0.14;
    upper.castShadow = true;
    arm.add(upper);

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.044, 0.28, 10), outerMat);
    forearm.position.y = -0.39;
    forearm.castShadow = true;
    arm.add(forearm);

    // Wristwatch accent on left arm
    if (side === -1) {
      const watch = new THREE.Mesh(
        new THREE.CylinderGeometry(0.048, 0.048, 0.026, 10),
        buckleMat
      );
      watch.position.y = -0.5;
      arm.add(watch);
    }

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.046, 8, 8), skinMat);
    hand.scale.set(0.85, 1.15, 0.7);
    hand.position.y = -0.55;
    arm.add(hand);

    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);
  torso.add(leftArm, rightArm);

  // Neck & Head group
  const head = new THREE.Group();
  head.position.set(0, 0.56, 0);
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.066, 0.1, 10), skinMat);
  neck.position.y = 0.04;
  head.add(neck);

  // Sculpted face (oval cranium + jaw taper)
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.125, 16, 14), skinMat);
  skull.scale.set(0.88, 1.06, 0.94);
  skull.position.y = 0.19;
  skull.castShadow = true;
  head.add(skull);

  // Hair cap & styled front tuft
  const hairBack = new THREE.Mesh(
    new THREE.SphereGeometry(0.132, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
    hairMat
  );
  hairBack.scale.set(0.9, 1.05, 0.96);
  hairBack.position.set(0, 0.21, -0.014);
  head.add(hairBack);

  const hairTuft = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.1), hairMat);
  hairTuft.position.set(0, 0.305, 0.06);
  hairTuft.rotation.x = profile.id === 'arafat' ? -0.18 : -0.35;
  head.add(hairTuft);

  // Ears
  const earGeo = new THREE.SphereGeometry(0.025, 8, 8);
  const lEar = new THREE.Mesh(earGeo, skinMat);
  lEar.position.set(-0.11, 0.19, -0.01);
  const rEar = new THREE.Mesh(earGeo, skinMat);
  rEar.position.set(0.11, 0.19, -0.01);
  head.add(lEar, rEar);

  // Nose bridge
  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.052, 0.042), skinMat);
  nose.position.set(0, 0.175, 0.115);
  nose.rotation.x = 0.15;
  head.add(nose);

  // Eyes + blinking eyelids + brows
  const eyeGeo = new THREE.SphereGeometry(0.018, 8, 8);
  const lEye = new THREE.Mesh(eyeGeo, eyeWhiteMat);
  lEye.position.set(-0.042, 0.205, 0.102);
  const rEye = new THREE.Mesh(eyeGeo, eyeWhiteMat);
  rEye.position.set(0.042, 0.205, 0.102);

  const pupilGeo = new THREE.SphereGeometry(0.009, 6, 6);
  const lPupil = new THREE.Mesh(pupilGeo, pupilMat);
  lPupil.position.set(0, 0, 0.013);
  lEye.add(lPupil);
  const rPupil = new THREE.Mesh(pupilGeo, pupilMat);
  rPupil.position.set(0, 0, 0.013);
  rEye.add(rPupil);

  const lidGeo = new THREE.BoxGeometry(0.042, 0.03, 0.025);
  const leftEyelid = new THREE.Mesh(lidGeo, skinMat);
  leftEyelid.position.set(-0.042, 0.214, 0.108);
  leftEyelid.scale.y = 0.08;
  const rightEyelid = new THREE.Mesh(lidGeo, skinMat);
  rightEyelid.position.set(0.042, 0.214, 0.108);
  rightEyelid.scale.y = 0.08;

  const browGeo = new THREE.BoxGeometry(0.044, 0.011, 0.015);
  const lBrow = new THREE.Mesh(browGeo, hairMat);
  lBrow.position.set(-0.042, 0.236, 0.108);
  lBrow.rotation.z = profile.id === 'arafat' ? -0.08 : 0.06;
  const rBrow = new THREE.Mesh(browGeo, hairMat);
  rBrow.position.set(0.042, 0.236, 0.108);
  rBrow.rotation.z = profile.id === 'arafat' ? 0.08 : -0.06;

  head.add(lEye, rEye, leftEyelid, rightEyelid, lBrow, rBrow);

  // Subtle stubble / jawline contour for realism
  const beard = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.045, 0.095), hairMat);
  beard.position.set(0, 0.1, 0.062);
  beard.scale.set(1, profile.id === 'arafat' ? 1 : 0.35, 1);
  if (profile.id === 'arafat') {
    head.add(beard);
  }

  // Animated mouth for Bengali lip-sync during dialogue
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.013, 0.014), mouthMat);
  mouth.position.set(0, 0.132, 0.108);
  head.add(mouth);

  return {
    root,
    torso,
    head,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    leftEyelid,
    rightEyelid,
    mouth,
    shadowDisc,
    stridePhase: 0,
    blinkTimer: 2 + Math.random() * 2.5,
  };
}

export function animateCharacterRig(
  rig: CharacterRig,
  dt: number,
  speed: number,
  isTalking: boolean,
  isSeated: boolean,
  elapsedTime: number
): void {
  // Natural blinking
  rig.blinkTimer -= dt;
  if (rig.blinkTimer <= 0) {
    rig.blinkTimer = 2.6 + Math.random() * 3.0;
  }
  const blinking = rig.blinkTimer < 0.14;
  rig.leftEyelid.scale.y = blinking ? 1.15 : 0.08;
  rig.rightEyelid.scale.y = blinking ? 1.15 : 0.08;

  // Bengali lip-sync jaw articulation
  if (isTalking) {
    const lip = 0.65 + Math.abs(Math.sin(elapsedTime * 15)) * 1.45;
    rig.mouth.scale.y = lip;
    rig.head.rotation.x = Math.sin(elapsedTime * 4) * 0.05;
  } else {
    rig.mouth.scale.y = 0.7;
    rig.head.rotation.x = Math.sin(elapsedTime * 1.5) * 0.025;
  }

  if (isSeated) {
    rig.torso.position.y = 0.62;
    rig.leftLeg.position.y = 0.56;
    rig.rightLeg.position.y = 0.56;
    rig.leftLeg.rotation.x = -Math.PI / 2.1;
    rig.rightLeg.rotation.x = -Math.PI / 2.1;
    rig.leftArm.rotation.x = -0.35;
    rig.rightArm.rotation.x = -0.35;
    rig.shadowDisc.visible = false;
    return;
  }

  rig.shadowDisc.visible = true;
  rig.torso.position.y = 0.97;
  rig.leftLeg.position.y = 0.86;
  rig.rightLeg.position.y = 0.86;

  if (speed > 0.35) {
    // Distance-synced stride cycle (prevents foot skating!)
    rig.stridePhase += dt * (2.6 + speed * 1.2);
    const swing = Math.min(0.85, speed * 0.12);
    rig.leftLeg.rotation.x = Math.sin(rig.stridePhase) * swing;
    rig.rightLeg.rotation.x = -Math.sin(rig.stridePhase) * swing;
    rig.leftArm.rotation.x = -Math.sin(rig.stridePhase) * swing * 0.78;
    rig.rightArm.rotation.x = Math.sin(rig.stridePhase) * swing * 0.78;
    rig.torso.position.y = 0.97 + Math.abs(Math.sin(rig.stridePhase)) * 0.045;
    rig.torso.rotation.x = Math.min(0.16, speed * 0.018);
    rig.torso.rotation.y = Math.sin(rig.stridePhase) * 0.06;
  } else {
    // Natural relaxed breathing idle
    const breathe = Math.sin(elapsedTime * 2.1);
    rig.leftLeg.rotation.x *= 0.82;
    rig.rightLeg.rotation.x *= 0.82;
    rig.leftArm.rotation.x = breathe * 0.03;
    rig.rightArm.rotation.x = -breathe * 0.03;
    rig.torso.position.y = 0.97 + breathe * 0.01;
    rig.torso.rotation.x *= 0.85;
    rig.torso.rotation.y = breathe * 0.025;
  }
}

/**
 * Lightweight composite Bangladeshi NPC mesh for dense city population (zero wasted triangles).
 */
export function buildNpcMesh(seed: number, contactShadowMap: THREE.CanvasTexture): THREE.Group {
  const g = new THREE.Group();
  const shirtPalette = [0xf1f5f9, 0x16a34a, 0xdc2626, 0x2563eb, 0xd97706, 0x7c3aed, 0x0d9488, 0xe11d48];
  const pantPalette = [0x1e293b, 0x334155, 0x3f2e21, 0x172554, 0x1f2937];
  const skinPalette = [0xb67d56, 0xc68e67, 0x9c6744];

  const isWomanSaree = seed % 5 === 2 || seed % 5 === 4;
  const skinMat = new THREE.MeshStandardMaterial({ color: skinPalette[seed % skinPalette.length], roughness: 0.72 });
  const topMat = new THREE.MeshStandardMaterial({ color: shirtPalette[seed % shirtPalette.length], roughness: 0.85 });
  const botMat = new THREE.MeshStandardMaterial({ color: isWomanSaree ? shirtPalette[(seed + 3) % shirtPalette.length] : pantPalette[seed % pantPalette.length], roughness: 0.88 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x161210, roughness: 0.82 });

  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.42, 12),
    new THREE.MeshBasicMaterial({ map: contactShadowMap, transparent: true, depthWrite: false, opacity: 0.45 })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  g.add(shadow);

  const lower = new THREE.Mesh(
    isWomanSaree ? new THREE.CylinderGeometry(0.15, 0.23, 0.9, 8) : new THREE.BoxGeometry(0.28, 0.84, 0.18),
    botMat
  );
  lower.position.y = 0.45;
  g.add(lower);

  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.52, 0.2), topMat);
  torso.position.y = 1.12;
  g.add(torso);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 10, 10), skinMat);
  head.position.y = 1.54;
  g.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.122, 8, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat);
  hair.position.set(0, 1.56, -0.01);
  g.add(hair);

  return g;
}
