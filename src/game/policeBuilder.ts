import * as THREE from 'three';
import { AABBCollider, CircleCollider } from './types';

export type PoliceOfficerState =
  | 'idle'
  | 'walking_to_car'
  | 'demanding_docs'
  | 'awaiting_response'
  | 'player_responding'
  | 'checking_docs'
  | 'approving'
  | 'returning';

export interface PoliceSystem {
  root: THREE.Group;
  stationCenter: { x: number; z: number };
  aabbColliders: AABBCollider[];
  circleColliders: CircleCollider[];
  getOfficerPosition: () => { x: number; z: number };
  getState: () => PoliceOfficerState;
  setState: (next: PoliceOfficerState) => void;
  setWalkTarget: (x: number, z: number) => void;
  hasArrivedAtTarget: () => boolean;
  reset: () => void;
  update: (dt: number, elapsed: number, carX: number, carZ: number) => void;
  dispose: () => void;
}

const STATION_X = 60.0;
const STATION_Z = -26.0;
const OFFICER1_HOME_X = 61.5;
const OFFICER1_HOME_Z = -13.2;
const OFFICER1_HOME_ROT = 0.0; // Faces +Z (South toward East Boulevard)
const OFFICER2_HOME_X = 53.5;
const OFFICER2_HOME_Z = -14.2;

function createPoliceSignTexture(mainText: string, subText?: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Deep Azerbaijani Police navy background
  ctx.fillStyle = '#091b38';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Top & bottom Azerbaijani Police cyan/silver trim bars
  ctx.fillStyle = '#0ea5e9';
  ctx.fillRect(0, 0, canvas.width, 14);
  ctx.fillRect(0, canvas.height - 14, canvas.width, 14);

  // Subtle gold inner border
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 5;
  ctx.strokeRect(18, 22, canvas.width - 36, canvas.height - 44);

  // Shield emblem on left
  ctx.save();
  ctx.translate(120, 128);
  ctx.beginPath();
  ctx.moveTo(0, -56);
  ctx.lineTo(48, -38);
  ctx.lineTo(40, 22);
  ctx.lineTo(0, 58);
  ctx.lineTo(-40, 22);
  ctx.lineTo(-48, -38);
  ctx.closePath();
  ctx.fillStyle = '#1e3a8a';
  ctx.fill();
  ctx.lineWidth = 6;
  ctx.strokeStyle = '#f59e0b';
  ctx.stroke();

  // 8-pointed star inside shield
  ctx.fillStyle = '#fde68a';
  ctx.beginPath();
  for (let i = 0; i < 16; i++) {
    const r = i % 2 === 0 ? 24 : 11;
    const a = (i * Math.PI) / 8;
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r - 2;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Main "POLİS" lettering
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 124px "Chakra Petch", Arial, sans-serif';
  ctx.fillText(mainText, subText ? 560 : 545, subText ? 104 : 130);

  if (subText) {
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 34px "Chakra Petch", Arial, sans-serif';
    ctx.fillText(subText, 560, 192);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createPatrolDoorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#0f294a';
  ctx.fillRect(0, 0, 512, 256);

  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(0, 18, 512, 18);
  ctx.fillRect(0, 220, 512, 18);

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 92px "Chakra Petch", Arial, sans-serif';
  ctx.fillText('POLİS', 256, 108);

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 42px "Chakra Petch", Arial, sans-serif';
  ctx.fillText('102 · PPX', 256, 180);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createDocumentTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 170;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(0, 0, 256, 170);
  ctx.strokeStyle = '#0ea5e9';
  ctx.lineWidth = 8;
  ctx.strokeRect(4, 4, 248, 162);

  // Header strip
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(10, 10, 236, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px Arial, sans-serif';
  ctx.fillText('SÜRÜCÜLÜK VƏSİQƏSİ', 22, 29);

  // Mini photo silhouette box
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(18, 52, 64, 82);
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(50, 78, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(32, 96, 36, 34);

  // Name lines
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 15px Arial, sans-serif';
  ctx.fillText('BƏHRUZ SƏFƏRLİ', 94, 72);
  ctx.font = '12px Arial, sans-serif';
  ctx.fillStyle = '#334155';
  ctx.fillText('KATEQORİYA: B · C', 94, 96);
  ctx.fillText('VƏZİYYƏT: ƏLA', 94, 118);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function buildPoliceStationAndNpcs(
  contactShadowTex: THREE.Texture,
  maxAnisotropy: number,
): PoliceSystem {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const aabbColliders: AABBCollider[] = [];
  const circleColliders: CircleCollider[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  // --- Shared Materials ---
  const courtyardMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.84, metalness: 0.06 }),
  );
  const limestoneMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe6dcc8, roughness: 0.68, metalness: 0.05 }),
  );
  const navyTrimMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f294a, roughness: 0.42, metalness: 0.28 }),
  );
  const cyanAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0ea5e9,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      roughness: 0.25,
    }),
  );
  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b1a2e,
      roughness: 0.08,
      metalness: 0.25,
      clearcoat: 1.0,
    }),
  );
  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.72, metalness: 0.15 }),
  );
  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.16 }),
  );
  const whiteCarMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf8fafc,
      metalness: 0.22,
      roughness: 0.22,
      clearcoat: 0.9,
    }),
  );
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.24 }),
  );
  const redBeaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: 2.2,
      roughness: 0.15,
    }),
  );
  const blueBeaconMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x2563eb,
      emissiveIntensity: 2.2,
      roughness: 0.15,
    }),
  );

  // --- 1. Police Station Courtyard & Sidewalk Apron ---
  const apron = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(38, 0.16, 26)),
    courtyardMat,
  );
  apron.position.set(STATION_X, 0.08, STATION_Z + 2);
  apron.receiveShadow = true;
  root.add(apron);

  // Blue curb parking stripe along boulevard edge
  const curbStripe = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(38, 0.18, 0.45)),
    navyTrimMat,
  );
  curbStripe.position.set(STATION_X, 0.09, -10.8);
  root.add(curbStripe);

  // --- 2. Azerbaijani-Style Police Station Building ("POLİS") ---
  const stationGroup = new THREE.Group();
  stationGroup.position.set(STATION_X, 0, -29.5);
  root.add(stationGroup);

  // Main Limestone Building Body (22m wide x 8.4m tall x 11m deep)
  const mainBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(22, 8.4, 11)),
    limestoneMat,
  );
  mainBody.position.set(0, 4.2, 0);
  mainBody.castShadow = true;
  mainBody.receiveShadow = true;
  stationGroup.add(mainBody);

  // Navy Horizontal Band & Cornice
  const midBand = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(22.3, 0.75, 11.3)),
    navyTrimMat,
  );
  midBand.position.set(0, 4.35, 0);
  stationGroup.add(midBand);

  const roofCornice = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(22.6, 0.65, 11.6)),
    navyTrimMat,
  );
  roofCornice.position.set(0, 8.45, 0);
  roofCornice.castShadow = true;
  stationGroup.add(roofCornice);

  // Rooftop mechanical block
  const roofCap = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(10, 1.3, 5.5)),
    roofMat,
  );
  roofCap.position.set(0, 9.4, -0.5);
  stationGroup.add(roofCap);

  // Front Limestone Pilasters & Tinted Glass Windows (2 floors)
  const winGeo = trackGeo(new THREE.BoxGeometry(2.4, 2.0, 0.2));
  [-7.5, -4.2, 4.2, 7.5].forEach((wx) => {
    [2.3, 6.4].forEach((wy) => {
      const win = new THREE.Mesh(winGeo, glassMat);
      win.position.set(wx, wy, 5.52);
      stationGroup.add(win);
    });
  });

  // Grand Front Glass Entrance & Portico Canopy
  const entranceFrame = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(5.6, 3.8, 0.5)),
    navyTrimMat,
  );
  entranceFrame.position.set(0, 1.9, 5.48);
  stationGroup.add(entranceFrame);

  const entranceGlass = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(4.4, 3.2, 0.58)),
    glassMat,
  );
  entranceGlass.position.set(0, 1.75, 5.52);
  stationGroup.add(entranceGlass);

  // Portico Canopy Roof & Twin Columns
  const canopy = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(9.6, 1.4, 3.4)),
    navyTrimMat,
  );
  canopy.position.set(0, 4.35, 6.9);
  canopy.castShadow = true;
  stationGroup.add(canopy);

  const colGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.34, 3.7, 12));
  [-3.8, 3.8].forEach((cx) => {
    const col = new THREE.Mesh(colGeo, limestoneMat);
    col.position.set(cx, 1.85, 8.0);
    col.castShadow = true;
    stationGroup.add(col);
  });

  // Prominent "POLİS" Sign on Canopy Fascia + Rooftop Illuminated Sign
  const mainSignTex = trackTex(createPoliceSignTexture('POLİS', 'AZƏRBAYCAN POLİSİ · ŞÖBƏ 102'));
  mainSignTex.anisotropy = Math.min(8, maxAnisotropy);
  const mainSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: mainSignTex,
      roughness: 0.3,
      metalness: 0.15,
      emissive: 0x0c2448,
      emissiveIntensity: 0.35,
    }),
  );

  const canopySign = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(8.8, 1.3)),
    mainSignMat,
  );
  canopySign.position.set(0, 4.38, 8.63);
  stationGroup.add(canopySign);

  // Large Rooftop "POLİS" Monument Sign visible down the avenue
  const roofSignTex = trackTex(createPoliceSignTexture('POLİS'));
  const roofSignMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: roofSignTex,
      roughness: 0.25,
      emissive: 0x0ea5e9,
      emissiveMap: roofSignTex,
      emissiveIntensity: 0.55,
    }),
  );
  const roofSignBacking = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(9.6, 2.3, 0.45)),
    navyTrimMat,
  );
  roofSignBacking.position.set(0, 9.9, 4.9);
  roofSignBacking.castShadow = true;
  stationGroup.add(roofSignBacking);

  const roofSignFace = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(9.2, 2.0)),
    roofSignMat,
  );
  roofSignFace.position.set(0, 9.9, 5.14);
  stationGroup.add(roofSignFace);

  // Cyan/Blue Entrance Beacon Strips
  [-4.4, 4.4].forEach((bx) => {
    const strip = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.22, 3.6, 0.22)),
      cyanAccentMat,
    );
    strip.position.set(bx, 1.8, 5.65);
    stationGroup.add(strip);
  });

  // Azerbaijani Flagpole beside the station entrance
  const flagPole = new THREE.Mesh(
    trackGeo(new THREE.CylinderGeometry(0.08, 0.12, 10.5, 10)),
    chromeMat,
  );
  flagPole.position.set(13.5, 5.25, 6.2);
  flagPole.castShadow = true;
  stationGroup.add(flagPole);

  const flagBands: [number, number][] = [
    [0x00b5e2, 9.85], // Blue
    [0xef3340, 9.25], // Red
    [0x509e2f, 8.65], // Green
  ];
  const flagBandGeo = trackGeo(new THREE.BoxGeometry(2.6, 0.6, 0.06));
  flagBands.forEach(([col, fy]) => {
    const band = new THREE.Mesh(
      flagBandGeo,
      trackMat(new THREE.MeshStandardMaterial({ color: col, roughness: 0.7 })),
    );
    band.position.set(14.85, fy, 6.2);
    stationGroup.add(band);
  });

  // Station Building Collider
  aabbColliders.push({
    minX: STATION_X - 11.4,
    maxX: STATION_X + 11.4,
    minZ: -35.2,
    maxZ: -20.6,
  });

  // --- 3. Parked Azerbaijani Police Patrol Car ("POLİS 102") ---
  const patrolCar = new THREE.Group();
  patrolCar.position.set(47.2, 0.16, -15.4);
  patrolCar.rotation.y = -0.34;
  root.add(patrolCar);

  const carShadow = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.7, 5.1)),
    trackMat(
      new THREE.MeshBasicMaterial({
        map: contactShadowTex,
        transparent: true,
        opacity: 0.6,
        depthWrite: false,
      }),
    ),
  );
  carShadow.rotation.x = -Math.PI / 2;
  carShadow.position.y = 0.02;
  patrolCar.add(carShadow);

  // Sedan Lower Body (White) + Navy Doors + Cabin
  const lowerHull = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.92, 0.56, 4.45)),
    whiteCarMat,
  );
  lowerHull.position.set(0, 0.56, 0);
  lowerHull.castShadow = true;
  lowerHull.receiveShadow = true;
  patrolCar.add(lowerHull);

  // Signature Navy Police Door Panels & Hood Stripe
  const doorTex = trackTex(createPatrolDoorTexture());
  const doorMat = trackMat(
    new THREE.MeshStandardMaterial({ map: doorTex, roughness: 0.35, metalness: 0.2 }),
  );
  const doorPanelGeo = trackGeo(new THREE.PlaneGeometry(1.95, 0.48));
  [-0.965, 0.965].forEach((dx) => {
    const door = new THREE.Mesh(doorPanelGeo, doorMat);
    door.position.set(dx, 0.58, 0.05);
    door.rotation.y = dx < 0 ? -Math.PI / 2 : Math.PI / 2;
    patrolCar.add(door);
  });

  const hoodStripe = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.2, 0.03, 1.3)),
    navyTrimMat,
  );
  hoodStripe.position.set(0, 0.85, -1.42);
  patrolCar.add(hoodStripe);

  // Cabin & Glass
  const cabinRoof = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.56, 0.48, 2.05)),
    whiteCarMat,
  );
  cabinRoof.position.set(0, 1.07, 0.16);
  cabinRoof.castShadow = true;
  patrolCar.add(cabinRoof);

  const cabinGlass = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.6, 0.4, 1.88)),
    glassMat,
  );
  cabinGlass.position.set(0, 1.04, 0.16);
  patrolCar.add(cabinGlass);

  // Headlights & Taillights
  const pHeadGeo = trackGeo(new THREE.BoxGeometry(0.36, 0.14, 0.08));
  const pHeadMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe0f2fe, emissiveIntensity: 1.5 }),
  );
  const pTailMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0xef4444, emissiveIntensity: 1.2 }),
  );
  [-0.65, 0.65].forEach((lx) => {
    const hl = new THREE.Mesh(pHeadGeo, pHeadMat);
    hl.position.set(lx, 0.58, 2.22); // +Z is front of patrol car
    patrolCar.add(hl);
    const tl = new THREE.Mesh(pHeadGeo, pTailMat);
    tl.position.set(lx, 0.62, -2.22);
    patrolCar.add(tl);
  });

  // Patrol Car Roof Lightbar (Red & Blue LEDs)
  const barBase = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.28, 0.08, 0.28)),
    chromeMat,
  );
  barBase.position.set(0, 1.35, 0.08);
  patrolCar.add(barBase);

  const redPod = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.56, 0.12, 0.26)),
    redBeaconMat,
  );
  redPod.position.set(-0.32, 1.4, 0.08);
  patrolCar.add(redPod);

  const bluePod = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.56, 0.12, 0.26)),
    blueBeaconMat,
  );
  bluePod.position.set(0.32, 1.4, 0.08);
  patrolCar.add(bluePod);

  // Patrol Car Wheels
  const pTireGeo = trackGeo(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 18));
  pTireGeo.rotateZ(Math.PI / 2);
  const pRimGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.2, 0.26, 12));
  pRimGeo.rotateZ(Math.PI / 2);
  const darkTireMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88 }),
  );
  [
    [-0.92, 0.34, -1.35],
    [0.92, 0.34, -1.35],
    [-0.92, 0.34, 1.35],
    [0.92, 0.34, 1.35],
  ].forEach(([wx, wy, wz]) => {
    const tire = new THREE.Mesh(pTireGeo, darkTireMat);
    tire.position.set(wx, wy, wz);
    tire.castShadow = true;
    patrolCar.add(tire);
    const rim = new THREE.Mesh(pRimGeo, chromeMat);
    rim.position.set(wx, wy, wz);
    patrolCar.add(rim);
  });

  // Patrol Car Collider
  circleColliders.push({ x: 47.2, z: -15.4, radius: 2.35 });

  // --- 4. Uniformed Azerbaijani Police Officers ---
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe6b894, roughness: 0.58 }),
  );
  const uniformNavyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x132a4a, roughness: 0.55, metalness: 0.1 }),
  );
  const pantsNavyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f213a, roughness: 0.62, metalness: 0.08 }),
  );
  const beltBlackMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0b0f17, roughness: 0.35, metalness: 0.25 }),
  );
  const hairBlackMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1b120d, roughness: 0.7 }),
  );
  const eyeWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 }),
  );
  const irisMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1c120d, roughness: 0.15 }),
  );
  const mouthMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x9f3f38, roughness: 0.45 }),
  );

  const shadowGeo = trackGeo(new THREE.PlaneGeometry(0.95, 0.95));
  shadowGeo.rotateX(-Math.PI / 2);
  const officerShadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    }),
  );

  const thighGeo = trackGeo(new THREE.CylinderGeometry(0.082, 0.072, 0.44, 10));
  thighGeo.translate(0, -0.22, 0);
  const shinGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.056, 0.4, 10));
  shinGeo.translate(0, -0.2, 0);
  const bootGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.08, 0.22));
  const torsoGeo = trackGeo(new THREE.CylinderGeometry(0.215, 0.175, 0.54, 12));
  const upperArmGeo = trackGeo(new THREE.CylinderGeometry(0.058, 0.048, 0.29, 8));
  upperArmGeo.translate(0, -0.145, 0);
  const foreArmGeo = trackGeo(new THREE.CylinderGeometry(0.046, 0.036, 0.26, 8));
  foreArmGeo.translate(0, -0.13, 0);
  const handGeo = trackGeo(new THREE.SphereGeometry(0.044, 8, 8));
  const headGeo = trackGeo(new THREE.SphereGeometry(0.142, 16, 14));
  const scleraGeo = trackGeo(new THREE.SphereGeometry(0.024, 10, 8));
  const irisGeo = trackGeo(new THREE.SphereGeometry(0.015, 8, 8));
  const browGeo = trackGeo(new THREE.BoxGeometry(0.052, 0.014, 0.016));
  const mouthGeo = trackGeo(new THREE.SphereGeometry(0.026, 10, 8));

  const buildOfficerRig = (startX: number, startZ: number, rotY: number) => {
    const oRoot = new THREE.Group();
    oRoot.position.set(startX, 0.16, startZ);
    oRoot.rotation.y = rotY;
    root.add(oRoot);

    const shadow = new THREE.Mesh(shadowGeo, officerShadowMat);
    shadow.position.y = 0.015;
    oRoot.add(shadow);

    const pelvis = new THREE.Group();
    pelvis.position.set(0, 0.92, 0);
    oRoot.add(pelvis);

    // Duty belt & buckle
    const belt = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.184, 0.184, 0.065, 14)),
      beltBlackMat,
    );
    belt.position.y = 0.05;
    pelvis.add(belt);

    const buckle = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.07, 0.055, 0.03)),
      goldMat,
    );
    buckle.position.set(0, 0.05, 0.18);
    pelvis.add(buckle);

    const buildLeg = (side: -1 | 1) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.105, -0.02, 0);
      const thigh = new THREE.Mesh(thighGeo, pantsNavyMat);
      thigh.castShadow = true;
      hip.add(thigh);

      // Cyan side stripe on uniform trousers
      const stripe = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.018, 0.42, 0.025)),
        cyanAccentMat,
      );
      stripe.position.set(side * 0.075, -0.22, 0);
      hip.add(stripe);

      const knee = new THREE.Group();
      knee.position.set(0, -0.43, 0);
      hip.add(knee);

      const shin = new THREE.Mesh(shinGeo, pantsNavyMat);
      shin.castShadow = true;
      knee.add(shin);

      const boot = new THREE.Mesh(bootGeo, beltBlackMat);
      boot.position.set(0, -0.41, 0.045);
      boot.castShadow = true;
      knee.add(boot);

      pelvis.add(hip);
      return { hip, knee };
    };

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    const torso = new THREE.Group();
    torso.position.set(0, 0.08, 0);
    pelvis.add(torso);

    const chest = new THREE.Mesh(torsoGeo, uniformNavyMat);
    chest.position.y = 0.27;
    chest.scale.set(1.16, 1, 0.76);
    chest.castShadow = true;
    torso.add(chest);

    // White shirt V-collar + Navy Tie
    const collar = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.13, 0.16, 0.07)),
      whiteCarMat,
    );
    collar.position.set(0, 0.47, 0.125);
    torso.add(collar);

    const tie = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.04, 0.28, 0.02)),
      beltBlackMat,
    );
    tie.position.set(0, 0.34, 0.158);
    torso.add(tie);

    // Gold Epaulets & Silver Police Chest Badge
    [-0.18, 0.18].forEach((ex) => {
      const ep = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.12, 0.025, 0.075)),
        goldMat,
      );
      ep.position.set(ex, 0.54, 0);
      torso.add(ep);
    });

    const badge = new THREE.Mesh(
      trackGeo(new THREE.OctahedronGeometry(0.038, 0)),
      chromeMat,
    );
    badge.position.set(0.1, 0.39, 0.155);
    badge.scale.set(0.9, 1.1, 0.35);
    torso.add(badge);

    const buildArm = (side: -1 | 1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.25, 0.49, 0);
      const upper = new THREE.Mesh(upperArmGeo, uniformNavyMat);
      upper.castShadow = true;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.28, 0);
      shoulder.add(elbow);

      const fore = new THREE.Mesh(foreArmGeo, uniformNavyMat);
      fore.castShadow = true;
      elbow.add(fore);

      const hand = new THREE.Mesh(handGeo, skinMat);
      hand.position.set(0, -0.27, 0);
      elbow.add(hand);

      torso.add(shoulder);
      return { shoulder, elbow, hand };
    };

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    const head = new THREE.Group();
    head.position.set(0, 0.72, 0.01);
    torso.add(head);

    const headMesh = new THREE.Mesh(headGeo, skinMat);
    headMesh.scale.set(0.94, 1.08, 0.98);
    headMesh.castShadow = true;
    head.add(headMesh);

    const nose = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.022, 0.05, 8)).rotateX(Math.PI / 2),
      skinMat,
    );
    nose.position.set(0, -0.005, 0.14);
    head.add(nose);

    const mustache = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.082, 0.019, 0.024)),
      hairBlackMat,
    );
    mustache.position.set(0, -0.036, 0.136);
    head.add(mustache);

    // Police Peaked Service Cap (Furaşka)
    const capBand = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.148, 0.144, 0.06, 16)),
      navyTrimMat,
    );
    capBand.position.set(0, 0.1, 0);
    head.add(capBand);

    const capCrown = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.178, 0.148, 0.09, 16)),
      uniformNavyMat,
    );
    capCrown.position.set(0, 0.165, -0.01);
    capCrown.castShadow = true;
    head.add(capCrown);

    const capVisor = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(0.145, 0.145, 0.016, 12, 1, false, -Math.PI * 0.45, Math.PI * 0.9)),
      beltBlackMat,
    );
    capVisor.position.set(0, 0.075, 0.06);
    capVisor.rotation.x = 0.22;
    head.add(capVisor);

    const capBadge = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(0.042, 0.048, 0.02)),
      goldMat,
    );
    capBadge.position.set(0, 0.145, 0.158);
    head.add(capBadge);

    const buildEye = (side: -1 | 1) => {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * 0.048, 0.025, 0.125);
      const sclera = new THREE.Mesh(scleraGeo, eyeWhiteMat);
      sclera.scale.set(1.1, 0.85, 0.6);
      eyeGroup.add(sclera);
      const iris = new THREE.Mesh(irisGeo, irisMat);
      iris.position.set(0, 0, 0.011);
      eyeGroup.add(iris);
      head.add(eyeGroup);
      return eyeGroup;
    };

    const leftEye = buildEye(-1);
    const rightEye = buildEye(1);

    const leftBrow = new THREE.Mesh(browGeo, hairBlackMat);
    leftBrow.position.set(-0.048, 0.058, 0.13);
    head.add(leftBrow);

    const rightBrow = new THREE.Mesh(browGeo, hairBlackMat);
    rightBrow.position.set(0.048, 0.058, 0.13);
    head.add(rightBrow);

    const mouth = new THREE.Mesh(mouthGeo, mouthMat);
    mouth.position.set(0, -0.065, 0.126);
    mouth.scale.set(1.25, 0.35, 0.55);
    head.add(mouth);

    return {
      root: oRoot,
      pelvis,
      torso,
      head,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      leftEye,
      rightEye,
      leftBrow,
      rightBrow,
      mouth,
    };
  };

  const officer1 = buildOfficerRig(OFFICER1_HOME_X, OFFICER1_HOME_Z, OFFICER1_HOME_ROT);
  const officer2 = buildOfficerRig(OFFICER2_HOME_X, OFFICER2_HOME_Z, 0.25);

  // Driver's Document / License Prop held by Officer 1 during funny inspection!
  const docTex = trackTex(createDocumentTexture());
  const docMat = trackMat(
    new THREE.MeshStandardMaterial({ map: docTex, roughness: 0.45 }),
  );
  const docProp = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(0.24, 0.16, 0.016)),
    docMat,
  );
  docProp.position.set(0, -0.3, 0.08);
  docProp.visible = false;
  officer1.rightArm.elbow.add(docProp);

  // State & Animation variables for Officer 1
  let state: PoliceOfficerState = 'idle';
  let stateTimer = 0;
  let walkCycle = 0;
  let targetX = OFFICER1_HOME_X;
  let targetZ = OFFICER1_HOME_Z;
  let arrivedAtTarget = false;

  const damp = THREE.MathUtils.damp;

  const animateWalk = (dt: number, o: typeof officer1, destX: number, destZ: number, speed: number) => {
    const dx = destX - o.root.position.x;
    const dz = destZ - o.root.position.z;
    const dist = Math.hypot(dx, dz);

    if (dist <= 0.18) {
      return true;
    }

    const step = Math.min(dist, speed * dt);
    o.root.position.x += (dx / dist) * step;
    o.root.position.z += (dz / dist) * step;

    const moveYaw = Math.atan2(dx, dz);
    o.root.rotation.y = damp(o.root.rotation.y, moveYaw, 10, dt);

    walkCycle += dt * 7.6;
    const swing = Math.sin(walkCycle);

    o.pelvis.position.y = 0.92 + Math.abs(Math.cos(walkCycle)) * 0.036;
    o.pelvis.rotation.z = swing * 0.04;
    o.torso.rotation.x = 0.05;
    o.leftLeg.hip.rotation.x = swing * 0.45;
    o.rightLeg.hip.rotation.x = -swing * 0.45;
    o.leftLeg.knee.rotation.x = Math.max(0, -Math.cos(walkCycle)) * 0.6;
    o.rightLeg.knee.rotation.x = Math.max(0, Math.cos(walkCycle)) * 0.6;
    o.leftArm.shoulder.rotation.x = -swing * 0.35;
    o.rightArm.shoulder.rotation.x = swing * 0.35;
    o.leftArm.elbow.rotation.x = -0.25;
    o.rightArm.elbow.rotation.x = -0.25;
    o.head.rotation.set(0, 0, 0);
    return false;
  };

  return {
    root,
    stationCenter: { x: STATION_X, z: STATION_Z },
    aabbColliders,
    circleColliders,
    getOfficerPosition() {
      return { x: officer1.root.position.x, z: officer1.root.position.z };
    },
    getState() {
      return state;
    },
    setState(next: PoliceOfficerState) {
      state = next;
      stateTimer = 0;
      if (next !== 'walking_to_car' && next !== 'returning') {
        arrivedAtTarget = false;
      }
      docProp.visible = next === 'checking_docs';
    },
    setWalkTarget(x: number, z: number) {
      targetX = x;
      targetZ = z;
      arrivedAtTarget = false;
    },
    hasArrivedAtTarget() {
      return arrivedAtTarget;
    },
    reset() {
      state = 'idle';
      stateTimer = 0;
      walkCycle = 0;
      arrivedAtTarget = false;
      docProp.visible = false;
      officer1.root.position.set(OFFICER1_HOME_X, 0.16, OFFICER1_HOME_Z);
      officer1.root.rotation.y = OFFICER1_HOME_ROT;
      officer1.pelvis.position.y = 0.92;
      officer1.pelvis.rotation.set(0, 0, 0);
      officer1.torso.rotation.set(0, 0, 0);
      officer1.head.rotation.set(0, 0, 0);
      officer1.leftLeg.hip.rotation.set(0, 0, 0);
      officer1.leftLeg.knee.rotation.set(0, 0, 0);
      officer1.rightLeg.hip.rotation.set(0, 0, 0);
      officer1.rightLeg.knee.rotation.set(0, 0, 0);
      officer1.leftArm.shoulder.rotation.set(0, 0, 0);
      officer1.leftArm.elbow.rotation.set(0, 0, 0);
      officer1.rightArm.shoulder.rotation.set(0, 0, 0);
      officer1.rightArm.elbow.rotation.set(0, 0, 0);
      officer1.leftBrow.rotation.z = 0;
      officer1.rightBrow.rotation.z = 0;
      officer1.mouth.scale.set(1.25, 0.35, 0.55);
    },
    update(dt: number, elapsed: number, carX: number, carZ: number) {
      stateTimer += dt;

      // Patrol car red/blue LED flash in daylight
      const flashLeft = Math.sin(elapsed * 9.5) > 0;
      redBeaconMat.emissiveIntensity = flashLeft ? 2.8 : 0.45;
      blueBeaconMat.emissiveIntensity = flashLeft ? 0.45 : 2.8;

      // Partner Officer 2 idle watch & subtle reaction
      officer2.head.rotation.y = Math.sin(elapsed * 0.7) * 0.28;
      officer2.pelvis.rotation.z = Math.sin(elapsed * 1.1) * 0.025;
      officer2.rightArm.shoulder.rotation.x =
        state === 'approving' ? damp(officer2.rightArm.shoulder.rotation.x, -1.35, 8, dt) : damp(officer2.rightArm.shoulder.rotation.x, 0.05, 6, dt);
      officer2.rightArm.elbow.rotation.x =
        state === 'approving' ? damp(officer2.rightArm.elbow.rotation.x, -1.65, 8, dt) : damp(officer2.rightArm.elbow.rotation.x, -0.25, 6, dt);

      const dx = carX - officer1.root.position.x;
      const dz = carZ - officer1.root.position.z;
      const yawToCar = Math.atan2(dx, dz);

      if (state === 'idle') {
        officer1.root.rotation.y = damp(officer1.root.rotation.y, OFFICER1_HOME_ROT, 6, dt);
        officer1.pelvis.position.y = damp(officer1.pelvis.position.y, 0.92, 6, dt);
        officer1.pelvis.rotation.z = Math.sin(elapsed * 1.2) * 0.025;
        officer1.torso.rotation.set(0, 0, 0);
        officer1.leftLeg.hip.rotation.x = damp(officer1.leftLeg.hip.rotation.x, 0, 8, dt);
        officer1.rightLeg.hip.rotation.x = damp(officer1.rightLeg.hip.rotation.x, 0, 8, dt);
        officer1.leftLeg.knee.rotation.x = damp(officer1.leftLeg.knee.rotation.x, 0, 8, dt);
        officer1.rightLeg.knee.rotation.x = damp(officer1.rightLeg.knee.rotation.x, 0, 8, dt);

        // Authoritative hands-behind-back / relaxed stance
        officer1.leftArm.shoulder.rotation.set(0.12, 0, -0.1);
        officer1.rightArm.shoulder.rotation.set(0.12, 0, 0.1);
        officer1.leftArm.elbow.rotation.x = -0.35;
        officer1.rightArm.elbow.rotation.x = -0.35;

        const distCar = Math.hypot(dx, dz);
        officer1.head.rotation.y = damp(
          officer1.head.rotation.y,
          distCar < 22 ? THREE.MathUtils.clamp(yawToCar - OFFICER1_HOME_ROT, -0.8, 0.8) : Math.sin(elapsed * 0.6) * 0.25,
          5,
          dt,
        );
        officer1.leftEye.scale.y = 0.92;
        officer1.rightEye.scale.y = 0.92;
        officer1.leftBrow.rotation.z = 0;
        officer1.rightBrow.rotation.z = 0;
        officer1.mouth.scale.set(1.2, 0.32, 0.55);
      } else if (state === 'walking_to_car') {
        arrivedAtTarget = animateWalk(dt, officer1, targetX, targetZ, 2.55);
      } else if (state === 'demanding_docs') {
        // Faces driver's window cleanly, crisp salute-to-gesture, stern brows, speaking mouth
        officer1.root.rotation.y = damp(officer1.root.rotation.y, yawToCar, 10, dt);
        officer1.pelvis.position.y = damp(officer1.pelvis.position.y, 0.92, 8, dt);
        officer1.leftLeg.hip.rotation.x = damp(officer1.leftLeg.hip.rotation.x, 0, 8, dt);
        officer1.rightLeg.hip.rotation.x = damp(officer1.rightLeg.hip.rotation.x, 0, 8, dt);
        officer1.leftLeg.knee.rotation.x = damp(officer1.leftLeg.knee.rotation.x, 0, 8, dt);
        officer1.rightLeg.knee.rotation.x = damp(officer1.rightLeg.knee.rotation.x, 0, 8, dt);

        officer1.torso.rotation.x = damp(officer1.torso.rotation.x, 0.1, 8, dt);
        officer1.rightArm.shoulder.rotation.x = damp(officer1.rightArm.shoulder.rotation.x, -0.85, 10, dt);
        officer1.rightArm.shoulder.rotation.z = damp(officer1.rightArm.shoulder.rotation.z, 0.2, 10, dt);
        officer1.rightArm.elbow.rotation.x = damp(officer1.rightArm.elbow.rotation.x, -0.45, 10, dt);
        officer1.leftArm.shoulder.rotation.x = damp(officer1.leftArm.shoulder.rotation.x, 0.1, 8, dt);
        officer1.leftArm.elbow.rotation.x = damp(officer1.leftArm.elbow.rotation.x, -0.4, 8, dt);

        officer1.leftBrow.rotation.z = damp(officer1.leftBrow.rotation.z, -0.32, 12, dt);
        officer1.rightBrow.rotation.z = damp(officer1.rightBrow.rotation.z, 0.32, 12, dt);
        officer1.mouth.scale.set(1.25, 0.4 + Math.abs(Math.sin(elapsed * 20)) * 0.85, 0.65);
      } else if (state === 'awaiting_response' || state === 'player_responding') {
        officer1.root.rotation.y = damp(officer1.root.rotation.y, yawToCar, 8, dt);
        officer1.head.rotation.z = damp(officer1.head.rotation.z, 0.1, 6, dt);
        officer1.rightArm.shoulder.rotation.x = damp(officer1.rightArm.shoulder.rotation.x, -0.65, 8, dt);
        officer1.rightArm.elbow.rotation.x = damp(officer1.rightArm.elbow.rotation.x, -0.55, 8, dt);
        officer1.mouth.scale.set(1.15, 0.3, 0.55);
      } else if (state === 'checking_docs') {
        // FUNNY DOCUMENT-CHECKING ANIMATION!
        // Officer holds license up close, squints, flips card upside-down & back, compares driver face vs ID twice!
        officer1.root.rotation.y = damp(officer1.root.rotation.y, yawToCar, 8, dt);
        docProp.visible = true;

        // Bring right arm up in front of face
        officer1.rightArm.shoulder.rotation.x = damp(officer1.rightArm.shoulder.rotation.x, -1.18, 10, dt);
        officer1.rightArm.shoulder.rotation.z = damp(officer1.rightArm.shoulder.rotation.z, -0.18, 10, dt);
        officer1.rightArm.elbow.rotation.x = damp(
          officer1.rightArm.elbow.rotation.x,
          -1.05 + Math.sin(stateTimer * 6.5) * 0.12,
          10,
          dt,
        );

        // Left hand strokes chin / scratches cap thoughtfully
        officer1.leftArm.shoulder.rotation.x = damp(officer1.leftArm.shoulder.rotation.x, -0.95, 8, dt);
        officer1.leftArm.elbow.rotation.x = damp(officer1.leftArm.elbow.rotation.x, -1.45, 8, dt);

        // Comedic double-take head look (down at document -> up at driver -> tilt sideways -> flip doc!)
        const doubleTake = Math.sin(stateTimer * 5.2);
        officer1.head.rotation.x = damp(officer1.head.rotation.x, 0.25 + doubleTake * 0.22, 12, dt);
        officer1.head.rotation.z = damp(officer1.head.rotation.z, Math.sin(stateTimer * 3.8) * 0.34, 12, dt);

        // Flip the license card upside down halfway through the check and back!
        const flipPhase = stateTimer > 0.7 && stateTimer < 1.55 ? Math.PI : 0;
        docProp.rotation.z = damp(docProp.rotation.z, flipPhase, 14, dt);
        docProp.rotation.x = -0.35 + Math.sin(stateTimer * 7) * 0.15;

        // Asymmetric comedic squinting ("one eyebrow raised, one squinted")
        officer1.leftBrow.rotation.z = damp(officer1.leftBrow.rotation.z, 0.32, 12, dt);
        officer1.rightBrow.rotation.z = damp(officer1.rightBrow.rotation.z, -0.35, 12, dt);
        officer1.leftEye.scale.y = 0.38;
        officer1.rightEye.scale.y = 1.25;
        officer1.mouth.scale.set(0.95, 0.28, 0.55);
      } else if (state === 'approving') {
        // Warm smile + crisp friendly salute ("Yaxşı yol, Bəhruz müəllim!")
        docProp.visible = false;
        officer1.root.rotation.y = damp(officer1.root.rotation.y, yawToCar, 8, dt);
        officer1.torso.rotation.x = damp(officer1.torso.rotation.x, -0.04, 8, dt);
        officer1.head.rotation.set(Math.sin(elapsed * 7) * 0.08, 0, 0);

        // Crisp Police Salute with Right Hand!
        officer1.rightArm.shoulder.rotation.x = damp(officer1.rightArm.shoulder.rotation.x, -1.42, 10, dt);
        officer1.rightArm.shoulder.rotation.z = damp(officer1.rightArm.shoulder.rotation.z, 0.38, 10, dt);
        officer1.rightArm.elbow.rotation.x = damp(officer1.rightArm.elbow.rotation.x, -1.72, 10, dt);

        officer1.leftArm.shoulder.rotation.x = damp(officer1.leftArm.shoulder.rotation.x, 0.05, 8, dt);
        officer1.leftArm.elbow.rotation.x = damp(officer1.leftArm.elbow.rotation.x, -0.25, 8, dt);

        officer1.leftBrow.rotation.z = damp(officer1.leftBrow.rotation.z, 0.18, 10, dt);
        officer1.rightBrow.rotation.z = damp(officer1.rightBrow.rotation.z, -0.18, 10, dt);
        officer1.leftEye.scale.y = 0.85;
        officer1.rightEye.scale.y = 0.85;
        officer1.mouth.scale.set(1.4, 0.55 + Math.abs(Math.sin(elapsed * 18)) * 0.8, 0.65);
      } else if (state === 'returning') {
        docProp.visible = false;
        const done = animateWalk(dt, officer1, OFFICER1_HOME_X, OFFICER1_HOME_Z, 2.1);
        if (done) {
          state = 'idle';
          stateTimer = 0;
        }
      }
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
