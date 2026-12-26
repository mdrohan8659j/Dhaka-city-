import * as THREE from 'three';

export interface DhakaTextureAtlas {
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  grassMap: THREE.CanvasTexture;
  concreteMap: THREE.CanvasTexture;
  buildingFacades: THREE.CanvasTexture[];
  terracottaMap: THREE.CanvasTexture;
  parliamentMap: THREE.CanvasTexture;
  shopSigns: THREE.CanvasTexture[];
  busLivery: THREE.CanvasTexture;
  rickshawHood: THREE.CanvasTexture;
  runwayMap: THREE.CanvasTexture;
  contactShadowMap: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTex(
  canvas: HTMLCanvasElement,
  isColor: boolean,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createDhakaTextures(maxAnisotropy: number): DhakaTextureAtlas {
  const aniso = Math.min(Math.max(maxAnisotropy, 1), 8);
  const allTex: THREE.CanvasTexture[] = [];
  const reg = (t: THREE.CanvasTexture) => {
    allTex.push(t);
    return t;
  };

  // 1. Asphalt road texture with fine aggregate noise and subtle dashed lane stripe
  const [ac, actx] = makeCanvas(256, 256);
  actx.fillStyle = '#33363b';
  actx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const g = 38 + Math.floor(Math.random() * 34);
    actx.fillStyle = `rgb(${g},${g + 1},${g + 3})`;
    actx.fillRect(x, y, 2, 2);
  }
  // Subtle wheel wear bands
  actx.fillStyle = 'rgba(20,22,25,0.22)';
  actx.fillRect(36, 0, 42, 256);
  actx.fillRect(178, 0, 42, 256);
  const asphaltMap = reg(finalizeTex(ac, true, aniso, 1, 1));

  // Asphalt bump
  const [abc, abctx] = makeCanvas(256, 256);
  abctx.fillStyle = '#808080';
  abctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 8000; i++) {
    const v = 90 + Math.floor(Math.random() * 80);
    abctx.fillStyle = `rgb(${v},${v},${v})`;
    abctx.fillRect(Math.random() * 256, Math.random() * 256, 2, 2);
  }
  const asphaltBump = reg(finalizeTex(abc, false, aniso, 2, 2));

  // 2. Tropical Dhaka grass / soil
  const [gc, gctx] = makeCanvas(256, 256);
  gctx.fillStyle = '#476138';
  gctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 6000; i++) {
    const r = 56 + Math.floor(Math.random() * 36);
    const g = 82 + Math.floor(Math.random() * 42);
    const b = 42 + Math.floor(Math.random() * 24);
    gctx.fillStyle = `rgb(${r},${g},${b})`;
    gctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 3);
  }
  const grassMap = reg(finalizeTex(gc, true, aniso, 54, 54));

  // 3. Weathered Dhaka Concrete
  const [cc, cctx] = makeCanvas(256, 256);
  cctx.fillStyle = '#b4b0a6';
  cctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 5000; i++) {
    const v = 148 + Math.floor(Math.random() * 44);
    cctx.fillStyle = `rgba(${v},${v - 3},${v - 9},0.4)`;
    cctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 2);
  }
  // Subtle horizontal slab seams
  cctx.strokeStyle = 'rgba(70,66,60,0.35)';
  cctx.lineWidth = 2;
  for (let y = 0; y < 256; y += 64) {
    cctx.beginPath();
    cctx.moveTo(0, y);
    cctx.lineTo(256, y);
    cctx.stroke();
  }
  const concreteMap = reg(finalizeTex(cc, true, aniso, 1, 1));

  // 4. Varied Dhaka Building Facades (residential cream, modern glass, warm ochre, old Dhaka brick)
  const facadeSpecs = [
    { wall: '#dfd5c3', trim: '#c7b89f', glass: '#24323f', lit: '#f5d28c', cols: 4, rows: 6 },
    { wall: '#cbd3dc', trim: '#8fa0b2', glass: '#1a354b', lit: '#c5e8ff', cols: 5, rows: 8 },
    { wall: '#c9a68a', trim: '#a0785a', glass: '#26292e', lit: '#f2ca7e', cols: 4, rows: 5 },
    { wall: '#b8c3b8', trim: '#8f9e8f', glass: '#203138', lit: '#f0df9e', cols: 4, rows: 6 },
  ];
  const buildingFacades = facadeSpecs.map((spec) => {
    const [fc, fctx] = makeCanvas(256, 384);
    fctx.fillStyle = spec.wall;
    fctx.fillRect(0, 0, 256, 384);
    // Horizontal concrete slab shadows
    const rh = 384 / spec.rows;
    const cw = 256 / spec.cols;
    for (let r = 0; r < spec.rows; r++) {
      fctx.fillStyle = spec.trim;
      fctx.fillRect(0, r * rh, 256, 5);
      for (let c = 0; c < spec.cols; c++) {
        const wx = c * cw + 10;
        const wy = r * rh + 12;
        const ww = cw - 20;
        const wh = rh - 22;
        // Balcony ledge
        fctx.fillStyle = spec.trim;
        fctx.fillRect(wx - 3, wy + wh, ww + 6, 4);
        // Window glass
        fctx.fillStyle = Math.random() < 0.24 ? spec.lit : spec.glass;
        fctx.fillRect(wx, wy, ww, wh);
        // Mullion cross
        fctx.fillStyle = 'rgba(20,24,30,0.45)';
        fctx.fillRect(wx + ww / 2 - 1, wy, 2, wh);
        fctx.fillRect(wx, wy + wh / 2 - 1, ww, 2);
      }
    }
    return reg(finalizeTex(fc, true, aniso, 1, 1));
  });

  // 5. Terracotta Brick (Dhaka University / Curzon Hall)
  const [tc, tctx] = makeCanvas(256, 256);
  tctx.fillStyle = '#8b3a2b';
  tctx.fillRect(0, 0, 256, 256);
  for (let row = 0; row < 16; row++) {
    const offset = row % 2 === 0 ? 0 : 16;
    for (let col = -1; col < 9; col++) {
      const shade = Math.floor((Math.random() - 0.5) * 28);
      tctx.fillStyle = `rgb(${139 + shade},${58 + Math.floor(shade * 0.5)},${42 + Math.floor(shade * 0.4)})`;
      tctx.fillRect(col * 32 + offset + 1, row * 16 + 1, 30, 14);
    }
  }
  const terracottaMap = reg(finalizeTex(tc, true, aniso, 3, 2));

  // 6. Parliament concrete with signature white marble bands (Louis Kahn inspired)
  const [pc, pctx] = makeCanvas(256, 256);
  pctx.fillStyle = '#a6a49d';
  pctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 3000; i++) {
    const v = 148 + Math.floor(Math.random() * 28);
    pctx.fillStyle = `rgba(${v},${v - 1},${v - 4},0.35)`;
    pctx.fillRect(Math.random() * 256, Math.random() * 256, 4, 2);
  }
  pctx.fillStyle = '#e8e6df';
  for (let y = 24; y < 256; y += 44) {
    pctx.fillRect(0, y, 256, 6);
  }
  const parliamentMap = reg(finalizeTex(pc, true, aniso, 1, 1));

  // 7. Authentic Bengali / English Shop Signs
  const signTexts = [
    { bg: '#0f5132', border: '#f59e0b', bn: 'মামা চা স্টল', en: 'MAMA CHA STALL' },
    { bg: '#7f1d1d', border: '#fde68a', bn: 'হাজি বিরিয়ানি', en: 'HAJI BIRYANI' },
    { bg: '#1e3a5f', border: '#93c5fd', bn: 'ঢাকা ফার্মেসি', en: 'DHAKA PHARMACY' },
    { bg: '#92400e', border: '#fef3c7', bn: 'ইসলামপুর বস্ত্রালয়', en: 'ISLAMPUR TEXTILE' },
  ];
  const shopSigns = signTexts.map((s) => {
    const [sc, sctx] = makeCanvas(256, 96);
    sctx.fillStyle = s.bg;
    sctx.fillRect(0, 0, 256, 96);
    sctx.strokeStyle = s.border;
    sctx.lineWidth = 6;
    sctx.strokeRect(5, 5, 246, 86);
    sctx.fillStyle = '#ffffff';
    sctx.font = 'bold 30px "Hind Siliguri", sans-serif';
    sctx.textAlign = 'center';
    sctx.fillText(s.bn, 128, 46);
    sctx.fillStyle = s.border;
    sctx.font = 'bold 16px "Barlow Condensed", sans-serif';
    sctx.fillText(s.en, 128, 74);
    const t = new THREE.CanvasTexture(sc);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    return reg(t);
  });

  // 8. Dhaka City Bus Livery
  const [bc, bctx] = makeCanvas(512, 160);
  bctx.fillStyle = '#b92c28';
  bctx.fillRect(0, 0, 512, 160);
  bctx.fillStyle = '#e6b422';
  bctx.fillRect(0, 92, 512, 22);
  bctx.fillStyle = '#155e43';
  bctx.fillRect(0, 114, 512, 12);
  bctx.fillStyle = '#1f2937';
  for (let i = 0; i < 6; i++) {
    bctx.fillRect(36 + i * 74, 24, 58, 52);
  }
  bctx.fillStyle = '#fff9eb';
  bctx.font = 'bold 20px "Hind Siliguri", sans-serif';
  bctx.textAlign = 'center';
  bctx.fillText('উত্তরা • বনানী • ফার্মগেট • মতিঝিল • সদরঘাট', 256, 149);
  const busLivery = reg(finalizeTex(bc, true, aniso, 1, 1));
  busLivery.wrapS = THREE.ClampToEdgeWrapping;
  busLivery.wrapT = THREE.ClampToEdgeWrapping;

  // 9. Artisan Cycle Rickshaw Floral Hood
  const [rc, rctx] = makeCanvas(256, 128);
  rctx.fillStyle = '#147d78';
  rctx.fillRect(0, 0, 256, 128);
  rctx.fillStyle = '#d9383a';
  rctx.fillRect(0, 0, 256, 28);
  rctx.fillRect(0, 100, 256, 28);
  rctx.fillStyle = '#fbbf24';
  for (let x = 24; x < 256; x += 48) {
    rctx.beginPath();
    rctx.arc(x, 64, 16, 0, Math.PI * 2);
    rctx.fill();
    rctx.fillStyle = '#dc2626';
    rctx.beginPath();
    rctx.arc(x, 64, 8, 0, Math.PI * 2);
    rctx.fill();
    rctx.fillStyle = '#fbbf24';
  }
  const rickshawHood = reg(finalizeTex(rc, true, aniso, 1, 1));

  // 10. Airport Runway Markings
  const [rwc, rwctx] = makeCanvas(256, 512);
  rwctx.fillStyle = '#2d3138';
  rwctx.fillRect(0, 0, 256, 512);
  rwctx.fillStyle = '#e5e7eb';
  rwctx.fillRect(10, 0, 8, 512);
  rwctx.fillRect(238, 0, 8, 512);
  for (let y = 16; y < 512; y += 64) {
    rwctx.fillRect(122, y, 12, 34);
  }
  // Piano keys near threshold
  for (let x = 32; x < 224; x += 26) {
    if (Math.abs(x - 122) > 18) {
      rwctx.fillRect(x, 420, 14, 72);
    }
  }
  const runwayMap = reg(finalizeTex(rwc, true, aniso, 1, 3));

  // 11. Soft radial contact shadow disc
  const [shc, shctx] = makeCanvas(128, 128);
  const grad = shctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.62)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.28)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  shctx.fillStyle = grad;
  shctx.fillRect(0, 0, 128, 128);
  const contactShadowMap = new THREE.CanvasTexture(shc);
  contactShadowMap.colorSpace = THREE.SRGBColorSpace;
  allTex.push(contactShadowMap);

  return {
    asphaltMap,
    asphaltBump,
    grassMap,
    concreteMap,
    buildingFacades,
    terracottaMap,
    parliamentMap,
    shopSigns,
    busLivery,
    rickshawHood,
    runwayMap,
    contactShadowMap,
    dispose: () => {
      allTex.forEach((t) => t.dispose());
    },
  };
}
