import * as THREE from 'three';

export interface CinematicProps {
  airplaneExterior: THREE.Group;
  cabinStage: THREE.Group;
  clouds: THREE.Group;
  cabinWindowClouds: THREE.Group;
}

/**
 * Real-time 3D assets for the Tamil Action-Family Movie Style entry cinematic:
 * - Composite commercial airliner (fuselage, swept wings, engines, Bangladeshi livery tailfin)
 * - Isolated high-altitude airplane cabin interior (seats, overhead bins, sunlit oval windows)
 * - Cloud clusters for aerial shots above Bangladesh & Dhaka
 */
export function buildCinematicProps(): CinematicProps {
  // 1. Exterior Commercial Airliner
  const airplaneExterior = new THREE.Group();
  airplaneExterior.name = 'dhaka_airliner';

  const whiteBodyMat = new THREE.MeshPhysicalMaterial({
    color: 0xf4f6f8,
    roughness: 0.22,
    metalness: 0.28,
    clearcoat: 0.85,
  });
  const greenTailMat = new THREE.MeshStandardMaterial({ color: 0x0f6b41, roughness: 0.35, metalness: 0.25 });
  const redStripeMat = new THREE.MeshStandardMaterial({ color: 0xd12a2f, roughness: 0.35, metalness: 0.25 });
  const engineMetal = new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.28, metalness: 0.85 });

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.9, 24, 18), whiteBodyMat);
  fuselage.rotation.x = Math.PI / 2;
  airplaneExterior.add(fuselage);

  const nose = new THREE.Mesh(new THREE.SphereGeometry(2.1, 18, 14), whiteBodyMat);
  nose.scale.set(1, 0.92, 1.85);
  nose.position.z = 12;
  airplaneExterior.add(nose);

  const tailCone = new THREE.Mesh(new THREE.ConeGeometry(1.9, 7.5, 16), whiteBodyMat);
  tailCone.rotation.x = -Math.PI / 2;
  tailCone.position.z = -15.6;
  airplaneExterior.add(tailCone);

  const stripe = new THREE.Mesh(new THREE.CylinderGeometry(2.13, 1.93, 16, 18), redStripeMat);
  stripe.rotation.x = Math.PI / 2;
  stripe.scale.set(1, 0.16, 1);
  stripe.position.set(0, 0.3, -1);
  airplaneExterior.add(stripe);

  // Swept Wings
  const wingGeo = new THREE.BoxGeometry(15.5, 0.35, 3.6);
  const leftWing = new THREE.Mesh(wingGeo, whiteBodyMat);
  leftWing.position.set(-7.6, -0.4, -0.8);
  leftWing.rotation.y = 0.28;
  const rightWing = new THREE.Mesh(wingGeo, whiteBodyMat);
  rightWing.position.set(7.6, -0.4, -0.8);
  rightWing.rotation.y = -0.28;
  airplaneExterior.add(leftWing, rightWing);

  // Twin Turbofan Engines
  [-5.2, 5.2].forEach((ex) => {
    const pod = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.85, 3.6, 14), engineMetal);
    pod.rotation.x = Math.PI / 2;
    pod.position.set(ex, -1.25, 1.1);
    airplaneExterior.add(pod);
  });

  // Tailfin (Bangladesh green + crimson sun disc)
  const vFin = new THREE.Mesh(new THREE.BoxGeometry(0.38, 6.2, 4.4), greenTailMat);
  vFin.position.set(0, 3.6, -13.2);
  vFin.rotation.x = -0.35;
  const finDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.44, 16), redStripeMat);
  finDisc.rotation.z = Math.PI / 2;
  finDisc.position.set(0, 3.9, -13.1);
  airplaneExterior.add(vFin, finDisc);

  const hTail = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.26, 2.2), whiteBodyMat);
  hTail.position.set(0, 1.1, -14.2);
  airplaneExterior.add(hTail);

  // Navigation beacon lights
  const redNav = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  redNav.position.set(-14.6, -0.4, -2.8);
  const grnNav = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  grnNav.position.set(14.6, -0.4, -2.8);
  airplaneExterior.add(redNav, grnNav);

  // 2. Airplane Cabin Interior Stage (elevated at y = 260 so completely isolated from streets)
  const cabinStage = new THREE.Group();
  cabinStage.position.set(0, 260, 0);
  cabinStage.visible = false;

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x3b4858, roughness: 0.78, side: THREE.BackSide });
  const bulkheadMat = new THREE.MeshStandardMaterial({ color: 0x26313f, roughness: 0.72 });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x16212d, roughness: 0.94 });
  const aisleMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.96 });
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x1d3557, roughness: 0.88 });
  const seatAccent = new THREE.MeshStandardMaterial({ color: 0xd9d4c7, roughness: 0.9 });
  const binMat = new THREE.MeshStandardMaterial({ color: 0x627082, roughness: 0.65 });
  const skyWinMat = new THREE.MeshBasicMaterial({ color: 0x9bd2f5 });

  const shell = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.4, 18, 24), wallMat);
  shell.rotation.x = Math.PI / 2;
  cabinStage.add(shell);

  // Rear/Front cabin bulkhead closing off bright sky leak + cockpit door silhouette
  const bulkhead = new THREE.Mesh(new THREE.CircleGeometry(3.42, 24), bulkheadMat);
  bulkhead.position.set(0, 0, -8.8);
  cabinStage.add(bulkhead);
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.15, 2.35, 0.12),
    new THREE.MeshStandardMaterial({ color: 0x17202b, roughness: 0.6 })
  );
  door.position.set(0, -0.35, -8.72);
  cabinStage.add(door);

  const floor = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.2, 18), floorMat);
  floor.position.y = -1.65;
  cabinStage.add(floor);
  const aisle = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.22, 18), aisleMat);
  aisle.position.y = -1.64;
  cabinStage.add(aisle);

  // Warm cabin ceiling LED strip + balanced point light (prevents blowout!)
  const ledStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.08, 16),
    new THREE.MeshBasicMaterial({ color: 0xffdfad })
  );
  ledStrip.position.set(0, 3.1, 0);
  cabinStage.add(ledStrip);
  const cabinLight = new THREE.PointLight(0xffdfb0, 6.5, 16, 1.4);
  cabinLight.position.set(0, 2.2, 1.2);
  cabinStage.add(cabinLight);

  // Overhead luggage bins along left & right walls
  [-1.95, 1.95].forEach((bx) => {
    const bin = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.72, 16.5), binMat);
    bin.position.set(bx, 1.9, 0);
    bin.rotation.z = bx < 0 ? 0.35 : -0.35;
    cabinStage.add(bin);
  });

  // Rows of seats & glowing cabin windows
  for (let row = -3; row <= 3; row++) {
    const rz = row * 1.95;
    [-1.55, 1.55].forEach((sx) => {
      const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.25, 0.22), seatMat);
      seatBack.position.set(sx, -0.35, rz - 0.38);
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.2, 0.82), seatMat);
      cushion.position.set(sx, -0.95, rz);
      const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.26, 0.08), seatAccent);
      headrest.position.set(sx, 0.14, rz - 0.24);
      cabinStage.add(seatBack, cushion, headrest);
    });
    // Left & right sunlit airplane windows
    [-3.18, 3.18].forEach((wx) => {
      const winFrame = new THREE.Mesh(
        new THREE.CircleGeometry(0.45, 16),
        new THREE.MeshBasicMaterial({ color: 0x1e293b })
      );
      winFrame.scale.set(0.85, 1.25, 1);
      winFrame.rotation.y = wx < 0 ? Math.PI / 2 : -Math.PI / 2;
      winFrame.position.set(wx, 0.35, rz);
      cabinStage.add(winFrame);
      const win = new THREE.Mesh(new THREE.CircleGeometry(0.36, 16), skyWinMat);
      win.scale.set(0.85, 1.25, 1);
      win.rotation.y = wx < 0 ? Math.PI / 2 : -Math.PI / 2;
      win.position.set(wx < 0 ? wx + 0.02 : wx - 0.02, 0.35, rz);
      cabinStage.add(win);
    });
  }

  // Passing clouds outside the cabin window backdrop
  const cabinWindowClouds = new THREE.Group();
  const puffMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.98 });
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(1.1, 10, 10), puffMat);
    p.position.set(i % 2 === 0 ? -5.8 : 5.8, (Math.random() - 0.5) * 1.5, -6 + i * 2);
    cabinWindowClouds.add(p);
  }
  cabinStage.add(cabinWindowClouds);

  // 3. High-altitude Volumetric Cloud Clusters above Dhaka
  const clouds = new THREE.Group();
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.98,
    metalness: 0.0,
    transparent: true,
    opacity: 0.88,
  });
  for (let c = 0; c < 18; c++) {
    const cg = new THREE.Group();
    const puffs = 3 + (c % 3);
    for (let p = 0; p < puffs; p++) {
      const r = 10 + Math.random() * 14;
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), cloudMat);
      m.scale.set(1.4, 0.48, 1.0);
      m.position.set((p - 1.2) * 14, Math.random() * 3, (Math.random() - 0.5) * 10);
      cg.add(m);
    }
    cg.position.set((Math.random() - 0.5) * 480, 92 + Math.random() * 55, -450 + Math.random() * 760);
    clouds.add(cg);
  }

  return { airplaneExterior, cabinStage, clouds, cabinWindowClouds };
}
