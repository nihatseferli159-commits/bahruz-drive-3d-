import * as THREE from 'three';
import { CarModelId } from './types';

export interface SportsCarRig {
  carId: CarModelId;
  root: THREE.Group;
  bodyTiltGroup: THREE.Group;
  paintMaterial: THREE.MeshPhysicalMaterial;
  tailLightMaterial: THREE.MeshStandardMaterial;
  reverseLightMaterial: THREE.MeshStandardMaterial;
  headLightMaterial: THREE.MeshStandardMaterial;
  brakeGlowMaterial: THREE.MeshBasicMaterial;
  brakeGlowMesh: THREE.Mesh;
  headlightSpot: THREE.SpotLight;
  headlightPoolMesh: THREE.Mesh;
  headlightPoolMaterial: THREE.MeshBasicMaterial;
  wheelSpinGroups: THREE.Group[];
  frontSteerPivots: THREE.Group[];
  steeringWheel: THREE.Group;
  nitroFlames: THREE.Mesh[];
  setPaintColor: (hex: number) => void;
  setHeadlightsActive: (active: boolean) => void;
  dispose: () => void;
}

const smoothstep = (edge0: number, edge1: number, x: number): number => {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
};

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

function createDashboardTexture(carId: CarModelId): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#050811';
  ctx.fillRect(0, 0, 512, 144);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 506, 138);

  const labelMap: Record<CarModelId, { badge: string; sub: string; accent: string }> = {
    bmw_m4: { badge: 'M4', sub: 'COMPETITION G82', accent: '#ef4444' },
    bmw_m5: { badge: 'M5', sub: 'CS V8 BITURBO', accent: '#f59e0b' },
    amg_gt: { badge: 'AMG', sub: 'GT R BITURBO', accent: '#eab308' },
    gtr_r35: { badge: 'GT-R', sub: 'NISMO R35', accent: '#ef4444' },
    huracan: { badge: 'EVO', sub: 'V10 CORSA', accent: '#f97316' },
    porsche_911: { badge: 'GT3', sub: '911 MOTORSPORT', accent: '#38bdf8' },
  };
  const info = labelMap[carId];

  ctx.strokeStyle = info.accent;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(40, 108);
  ctx.lineTo(75, 42);
  ctx.lineTo(135, 42);
  ctx.stroke();

  ctx.strokeStyle = '#38bdf8';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(220, 108);
  ctx.lineTo(185, 42);
  ctx.lineTo(138, 42);
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(info.badge, 130, 88);
  ctx.fillStyle = info.accent;
  ctx.font = 'bold 11px Arial, sans-serif';
  ctx.fillText(info.sub, 130, 108);

  ctx.fillStyle = '#0a1222';
  ctx.fillRect(256, 18, 236, 108);
  ctx.strokeStyle = '#0ea5e9';
  ctx.lineWidth = 2;
  ctx.strokeRect(256, 18, 236, 108);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 17px Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`${info.badge} TELEMETRY`, 268, 56);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '12px Arial, sans-serif';
  ctx.fillText(info.sub, 268, 80);

  const barColors = ['#38bdf8', '#2563eb', '#ef4444', '#f59e0b', '#22d3ee'];
  for (let i = 0; i < 8; i++) {
    const bh = 10 + ((i * 5) % 20);
    ctx.fillStyle = barColors[i % barColors.length];
    ctx.fillRect(268 + i * 24, 114 - bh, 14, bh);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCarbonWeaveTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#13161d';
  ctx.fillRect(0, 0, 128, 128);
  for (let y = 0; y < 128; y += 8) {
    for (let x = 0; x < 128; x += 8) {
      const shift = (y / 8) % 2 === 0 ? 0 : 4;
      ctx.fillStyle = '#1f2430';
      ctx.fillRect((x + shift) % 128, y, 4, 4);
      ctx.fillStyle = '#0c0e14';
      ctx.fillRect((x + shift + 4) % 128, y + 4, 4, 4);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  return tex;
}

function createBrakeRotorTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(0, 0, 256, 256);

  for (let r = 34; r < 124; r += 5) {
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.strokeStyle = r % 10 === 0 ? '#cbd5e1' : '#64748b';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  ctx.fillStyle = '#1e293b';
  for (let a = 0; a < 14; a++) {
    const baseAngle = (a / 14) * Math.PI * 2;
    for (let ring = 0; ring < 3; ring++) {
      const dist = 60 + ring * 22;
      const ang = baseAngle + ring * 0.07;
      ctx.beginPath();
      ctx.arc(128 + Math.cos(ang) * dist, 128 + Math.sin(ang) * dist, 3.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBrandRoundelTexture(carId: CarModelId): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.arc(64, 64, 62, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 6;
  ctx.stroke();

  if (carId === 'bmw_m4' || carId === 'bmw_m5') {
    const rIn = 38;
    const quads: [number, number, string][] = [
      [0, Math.PI / 2, '#0066b1'],
      [Math.PI / 2, Math.PI, '#ffffff'],
      [Math.PI, Math.PI * 1.5, '#0066b1'],
      [Math.PI * 1.5, Math.PI * 2, '#ffffff'],
    ];
    for (const [a0, a1, col] of quads) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(64, 64);
      ctx.arc(64, 64, rIn, a0, a1);
      ctx.closePath();
      ctx.fill();
    }
  } else if (carId === 'amg_gt') {
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(64, 64, 42, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 3; i++) {
      const ang = -Math.PI / 2 + (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(64, 64);
      ctx.lineTo(64 + Math.cos(ang) * 40, 64 + Math.sin(ang) * 40);
      ctx.stroke();
    }
  } else if (carId === 'huracan') {
    ctx.fillStyle = '#d97706';
    ctx.beginPath();
    ctx.moveTo(64, 22);
    ctx.lineTo(100, 44);
    ctx.lineTo(90, 96);
    ctx.lineTo(64, 110);
    ctx.lineTo(38, 96);
    ctx.lineTo(28, 44);
    ctx.closePath();
    ctx.fill();
  } else if (carId === 'porsche_911') {
    ctx.fillStyle = '#eab308';
    ctx.fillRect(32, 30, 64, 68);
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(32, 30, 32, 34);
    ctx.fillRect(64, 64, 32, 34);
  } else {
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.arc(64, 64, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 28px Arial';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('GT', 64, 65);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildSymmetricLoftGeometry(
  zStations: number[],
  sampleRing: (z: number) => [number, number][],
): THREE.BufferGeometry {
  const rings = zStations.map((z) => ({ z, pts: sampleRing(z) }));
  const cols = rings[0].pts.length;
  const rows = rings.length;

  const ringLen = cols * 2 - 1;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < rows; r++) {
    const { z, pts } = rings[r];
    for (let c = 0; c < cols; c++) {
      positions.push(pts[c][0], pts[c][1], z);
    }
    for (let c = cols - 1; c >= 1; c--) {
      positions.push(-pts[c][0], pts[c][1], z);
    }
  }

  for (let r = 0; r < rows - 1; r++) {
    const rowA = r * ringLen;
    const rowB = (r + 1) * ringLen;
    for (let c = 0; c < ringLen; c++) {
      const nextC = (c + 1) % ringLen;
      const a = rowA + c;
      const b = rowA + nextC;
      const d = rowB + c;
      const e = rowB + nextC;
      indices.push(a, d, b);
      indices.push(b, d, e);
    }
  }

  const frontCenterIdx = positions.length / 3;
  const zFront = rings[0].z;
  const midFrontY = (rings[0].pts[0][1] + rings[0].pts[cols - 1][1]) * 0.5;
  positions.push(0, midFrontY, zFront - 0.02);
  for (let c = 0; c < ringLen; c++) {
    const nextC = (c + 1) % ringLen;
    indices.push(frontCenterIdx, c, nextC);
  }

  const rearCenterIdx = positions.length / 3;
  const lastRow = (rows - 1) * ringLen;
  const zRear = rings[rows - 1].z;
  const midRearY = (rings[rows - 1].pts[0][1] + rings[rows - 1].pts[cols - 1][1]) * 0.5;
  positions.push(0, midRearY, zRear + 0.015);
  for (let c = 0; c < ringLen; c++) {
    const nextC = (c + 1) % ringLen;
    indices.push(rearCenterIdx, lastRow + nextC, lastRow + c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

interface CarBodyParams {
  noseZ: number;
  tailZ: number;
  frontAxleZ: number;
  rearAxleZ: number;
  frontTrackX: number;
  rearTrackX: number;
  wheelRadius: number;
  baseHalfWidth: number;
  rearFlareBoost: number;
  noseHeight: number;
  cowlZ: number;
  cowlHeight: number;
  beltRearHeight: number;
  tailHeight: number;
  cabinFrontZ: number;
  cabinPeakZ: number;
  cabinRearZ: number;
  roofHeight: number;
  roofHalfWidth: number;
  powerDomeStrength: number;
  porscheFenderHump: number;
  wedgeSlope: number;
}

const CAR_PROFILES: Record<CarModelId, CarBodyParams> = {
  bmw_m4: {
    noseZ: -2.37,
    tailZ: 2.35,
    frontAxleZ: -1.42,
    rearAxleZ: 1.42,
    frontTrackX: 0.875,
    rearTrackX: 0.895,
    wheelRadius: 0.355,
    baseHalfWidth: 0.925,
    rearFlareBoost: 0.068,
    noseHeight: 0.51,
    cowlZ: -0.78,
    cowlHeight: 0.805,
    beltRearHeight: 0.905,
    tailHeight: 0.84,
    cabinFrontZ: -0.82,
    cabinPeakZ: 0.25,
    cabinRearZ: 1.48,
    roofHeight: 1.35,
    roofHalfWidth: 0.56,
    powerDomeStrength: 0.026,
    porscheFenderHump: 0,
    wedgeSlope: 0,
  },
  bmw_m5: {
    noseZ: -2.47,
    tailZ: 2.48,
    frontAxleZ: -1.49,
    rearAxleZ: 1.49,
    frontTrackX: 0.885,
    rearTrackX: 0.905,
    wheelRadius: 0.36,
    baseHalfWidth: 0.94,
    rearFlareBoost: 0.048,
    noseHeight: 0.54,
    cowlZ: -0.82,
    cowlHeight: 0.84,
    beltRearHeight: 0.92,
    tailHeight: 0.87,
    cabinFrontZ: -0.84,
    cabinPeakZ: 0.32,
    cabinRearZ: 1.72,
    roofHeight: 1.41,
    roofHalfWidth: 0.61,
    powerDomeStrength: 0.018,
    porscheFenderHump: 0,
    wedgeSlope: 0,
  },
  amg_gt: {
    noseZ: -2.46,
    tailZ: 2.26,
    frontAxleZ: -1.44,
    rearAxleZ: 1.38,
    frontTrackX: 0.895,
    rearTrackX: 0.92,
    wheelRadius: 0.355,
    baseHalfWidth: 0.945,
    rearFlareBoost: 0.075,
    noseHeight: 0.45,
    cowlZ: -0.44,
    cowlHeight: 0.81,
    beltRearHeight: 0.89,
    tailHeight: 0.79,
    cabinFrontZ: -0.46,
    cabinPeakZ: 0.48,
    cabinRearZ: 1.56,
    roofHeight: 1.27,
    roofHalfWidth: 0.54,
    powerDomeStrength: 0.02,
    porscheFenderHump: 0,
    wedgeSlope: 0,
  },
  gtr_r35: {
    noseZ: -2.38,
    tailZ: 2.34,
    frontAxleZ: -1.41,
    rearAxleZ: 1.41,
    frontTrackX: 0.89,
    rearTrackX: 0.915,
    wheelRadius: 0.36,
    baseHalfWidth: 0.94,
    rearFlareBoost: 0.065,
    noseHeight: 0.49,
    cowlZ: -0.76,
    cowlHeight: 0.82,
    beltRearHeight: 0.94,
    tailHeight: 0.88,
    cabinFrontZ: -0.78,
    cabinPeakZ: 0.22,
    cabinRearZ: 1.46,
    roofHeight: 1.34,
    roofHalfWidth: 0.58,
    powerDomeStrength: 0.015,
    porscheFenderHump: 0,
    wedgeSlope: 0,
  },
  huracan: {
    noseZ: -2.36,
    tailZ: 2.26,
    frontAxleZ: -1.38,
    rearAxleZ: 1.38,
    frontTrackX: 0.91,
    rearTrackX: 0.935,
    wheelRadius: 0.345,
    baseHalfWidth: 0.96,
    rearFlareBoost: 0.078,
    noseHeight: 0.36,
    cowlZ: -1.08,
    cowlHeight: 0.73,
    beltRearHeight: 0.86,
    tailHeight: 0.78,
    cabinFrontZ: -1.10,
    cabinPeakZ: -0.04,
    cabinRearZ: 1.10,
    roofHeight: 1.16,
    roofHalfWidth: 0.52,
    powerDomeStrength: 0.0,
    porscheFenderHump: 0,
    wedgeSlope: 0.045,
  },
  porsche_911: {
    noseZ: -2.32,
    tailZ: 2.28,
    frontAxleZ: -1.36,
    rearAxleZ: 1.36,
    frontTrackX: 0.875,
    rearTrackX: 0.915,
    wheelRadius: 0.35,
    baseHalfWidth: 0.92,
    rearFlareBoost: 0.088,
    noseHeight: 0.45,
    cowlZ: -0.86,
    cowlHeight: 0.77,
    beltRearHeight: 0.88,
    tailHeight: 0.81,
    cabinFrontZ: -0.88,
    cabinPeakZ: 0.05,
    cabinRearZ: 1.66,
    roofHeight: 1.29,
    roofHalfWidth: 0.53,
    powerDomeStrength: 0,
    porscheFenderHump: 0.045,
    wedgeSlope: 0,
  },
};

function makeBodyStations(p: CarBodyParams): number[] {
  const f = p.frontAxleZ;
  const r = p.rearAxleZ;
  const raw = [
    p.noseZ,
    p.noseZ + 0.05,
    p.noseZ + 0.15,
    p.noseZ + 0.32,
    f - 0.46,
    f - 0.42,
    f - 0.34,
    f - 0.24,
    f - 0.12,
    f,
    f + 0.12,
    f + 0.24,
    f + 0.34,
    f + 0.42,
    f + 0.47,
    p.cowlZ,
    lerp(p.cowlZ, 0.25, 0.45),
    0.0,
    0.4,
    r - 0.48,
    r - 0.43,
    r - 0.34,
    r - 0.24,
    r - 0.12,
    r,
    r + 0.12,
    r + 0.24,
    r + 0.34,
    r + 0.43,
    p.tailZ - 0.38,
    p.tailZ - 0.25,
    p.tailZ - 0.14,
    p.tailZ - 0.06,
    p.tailZ,
  ];
  const unique = Array.from(new Set(raw.map((v) => Number(v.toFixed(3)))));
  unique.sort((a, b) => a - b);
  return unique;
}

function sampleCarBodyRing(z: number, p: CarBodyParams): [number, number][] {
  const frontTaper = smoothstep(p.noseZ, p.noseZ + 0.59, z);
  const rearTaper = smoothstep(p.tailZ, p.tailZ - 0.55, z);
  const endRound = Math.min(frontTaper, rearTaper);

  const frontArchT = Math.exp(-Math.pow((z - p.frontAxleZ) / 0.44, 2));
  const rearArchT = Math.exp(-Math.pow((z - p.rearAxleZ) / 0.46, 2));
  const waistT = smoothstep(-0.9, -0.2, z) * smoothstep(1.0, 0.25, z);

  const wMax =
    0.72 +
    (p.baseHalfWidth - 0.72) * Math.pow(endRound, 0.45) +
    0.042 * frontArchT +
    p.rearFlareBoost * rearArchT -
    0.025 * waistT;

  const wShoulder =
    0.62 +
    (p.baseHalfWidth - 0.71) * Math.pow(endRound, 0.5) +
    0.028 * frontArchT +
    p.rearFlareBoost * 0.66 * rearArchT;

  let yCenterTop = p.cowlHeight;
  if (z < p.cowlZ) {
    const t = smoothstep(p.noseZ, p.cowlZ, z);
    yCenterTop = lerp(p.noseHeight, p.cowlHeight, Math.pow(t, 0.72));
  } else if (z < 0.86) {
    const t = smoothstep(p.cowlZ, 0.86, z);
    yCenterTop = lerp(p.cowlHeight, p.beltRearHeight, t);
  } else {
    const t = smoothstep(0.86, p.tailZ, z);
    const ducktail = Math.exp(-Math.pow((z - (p.tailZ - 0.14)) / 0.16, 2)) * 0.032;
    yCenterTop = lerp(p.beltRearHeight, p.tailHeight, Math.pow(t, 1.35)) + ducktail;
  }

  const hoodZone = smoothstep(p.noseZ + 0.15, p.noseZ + 0.62, z) * smoothstep(p.cowlZ + 0.02, p.cowlZ - 0.27, z);
  const powerDomeLift = hoodZone * p.powerDomeStrength;
  const creaseValleyDip = hoodZone * (p.powerDomeStrength * 0.45);
  const fenderHump = hoodZone * p.porscheFenderHump;

  const yShoulder =
    yCenterTop -
    0.045 * (1 - frontTaper * 0.5) +
    frontArchT * (0.038 + p.porscheFenderHump * 0.6) +
    rearArchT * 0.036 +
    fenderHump * 0.45;

  const dzFront = Math.abs(z - p.frontAxleZ);
  const dzRear = Math.abs(z - p.rearAxleZ);
  let yBottomLip = 0.165 + (1 - frontTaper) * 0.045 + (1 - rearTaper) * 0.085 - p.wedgeSlope * (1 - frontTaper);
  let archFlareX = 0;

  const wheelCutR = p.wheelRadius + 0.065;
  if (dzFront < wheelCutR) {
    const h = (p.wheelRadius + 0.235) * Math.sqrt(Math.max(0, 1 - (dzFront / wheelCutR) ** 2));
    yBottomLip = Math.max(yBottomLip, 0.175 + h);
    archFlareX = 0.028 * Math.sin((1 - dzFront / wheelCutR) * Math.PI * 0.5);
  }
  if (dzRear < wheelCutR + 0.01) {
    const h = (p.wheelRadius + 0.245) * Math.sqrt(Math.max(0, 1 - (dzRear / (wheelCutR + 0.01)) ** 2));
    yBottomLip = Math.max(yBottomLip, 0.175 + h);
    archFlareX = 0.032 * Math.sin((1 - dzRear / (wheelCutR + 0.01)) * Math.PI * 0.5);
  }

  const yMidFlank = Math.max(yBottomLip + 0.035, lerp(yBottomLip, yShoulder, 0.44));
  const yUpperFlank = Math.max(yMidFlank + 0.03, lerp(yBottomLip, yShoulder, 0.76));
  const wLip = wMax * 0.94 + archFlareX;
  const wInnerReturn = Math.max(0.56, wLip - (archFlareX > 0 ? 0.11 : 0.08));

  return [
    [0.0, yCenterTop - fenderHump * 0.35],
    [wShoulder * 0.34, yCenterTop + powerDomeLift - fenderHump * 0.15],
    [wShoulder * 0.68, yCenterTop - creaseValleyDip + fenderHump * 0.75],
    [wShoulder, yShoulder],
    [wMax * 0.965, yUpperFlank],
    [wMax + archFlareX * 0.5, yMidFlank],
    [wLip, yBottomLip],
    [wInnerReturn, Math.min(yBottomLip + 0.02, yBottomLip + (archFlareX > 0 ? 0.025 : -0.015))],
  ];
}

function sampleCarGreenhouseRing(z: number, p: CarBodyParams): [number, number][] {
  const frontT = smoothstep(p.cabinFrontZ, p.cabinPeakZ - 0.35, z);
  const rearT = smoothstep(p.cabinRearZ, p.cabinPeakZ + 0.3, z);
  const roofCurve = Math.min(frontT, rearT);

  const baseSlope =
    z < p.cabinPeakZ
      ? lerp(p.cowlHeight - 0.01, p.roofHeight, Math.pow(frontT, 0.82))
      : lerp(p.beltRearHeight - 0.02, p.roofHeight, Math.pow(rearT, 0.82));
  const doubleBubble = roofCurve > 0.85 ? 0.013 : 0;

  const endNarrow = Math.pow(
    Math.min(smoothstep(p.cabinFrontZ - 0.02, p.cabinFrontZ + 0.37, z), smoothstep(p.cabinRearZ + 0.02, p.cabinRearZ - 0.43, z)),
    0.45,
  );
  const wBase = 0.72 + 0.08 * endNarrow;
  const wTop = lerp(wBase * 0.88, p.roofHalfWidth, Math.pow(roofCurve, 0.7));

  const yBase = lerp(p.cowlHeight - 0.01, p.beltRearHeight - 0.01, smoothstep(p.cabinFrontZ, p.cabinRearZ, z));
  const yMid = lerp(yBase, baseSlope, 0.52);

  return [
    [0.0, baseSlope - doubleBubble * 0.5],
    [wTop * 0.52, baseSlope + doubleBubble],
    [wTop, baseSlope - 0.025],
    [lerp(wBase, wTop, 0.46), yMid],
    [wBase, yBase],
    [wBase * 0.7, yBase - 0.04],
  ];
}

export function buildVehicleRig(
  carId: CarModelId,
  initialColorHex: number,
  contactShadowTex: THREE.Texture,
): SportsCarRig {
  const p = CAR_PROFILES[carId] ?? CAR_PROFILES.bmw_m4;

  const root = new THREE.Group();
  const bodyTiltGroup = new THREE.Group();
  root.add(bodyTiltGroup);

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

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

  // --- Shared PBR Automotive Materials ---
  const paintMaterial = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: initialColorHex,
      metalness: 0.82,
      roughness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.6,
    }),
  );

  const carbonTex = trackTex(createCarbonWeaveTexture());
  const carbonMaterial = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x202530,
      map: carbonTex,
      metalness: 0.35,
      roughness: 0.22,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
    }),
  );

  const glossBlackMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0b0e14,
      metalness: 0.3,
      roughness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.4,
    }),
  );

  const bronzeGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb99352,
      metalness: 0.88,
      roughness: 0.24,
      envMapIntensity: 1.4,
    }),
  );

  const chromeMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf1f5f9,
      metalness: 0.96,
      roughness: 0.12,
      envMapIntensity: 1.5,
    }),
  );

  const wheelWellMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x090b10, metalness: 0.05, roughness: 0.95 }),
  );

  const interiorLeatherMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x161922, metalness: 0.06, roughness: 0.78 }),
  );

  const seatAccentMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: carId === 'huracan' ? 0xea580c : carId === 'porsche_911' ? 0x0ea5e9 : 0xbe123c,
      metalness: 0.1,
      roughness: 0.62,
    }),
  );

  const glassMaterial = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x091322,
      metalness: 0.18,
      roughness: 0.03,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      envMapIntensity: 1.8,
    }),
  );

  const lensCoverMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe2e8f0,
      metalness: 0.1,
      roughness: 0.04,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
  );

  const alloySilverMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.94,
      roughness: 0.15,
      envMapIntensity: 1.4,
    }),
  );

  const darkGunmetalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x262c38,
      metalness: 0.85,
      roughness: 0.26,
      envMapIntensity: 1.2,
    }),
  );

  const tireMaterial = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x13151a, metalness: 0.04, roughness: 0.88 }),
  );

  const caliperColorMap: Record<CarModelId, number> = {
    bmw_m4: 0xdc2626,
    bmw_m5: 0xd97706,
    amg_gt: 0xeab308,
    gtr_r35: 0xd97706,
    huracan: 0xea580c,
    porsche_911: 0xdc2626,
  };
  const caliperMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: caliperColorMap[carId],
      metalness: 0.45,
      roughness: 0.24,
    }),
  );

  const headLightMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf8fafc,
      emissive: 0xe0f2fe,
      emissiveIntensity: 2.4,
      roughness: 0.08,
    }),
  );

  const laserBlueMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0284c7,
      emissive: 0x38bdf8,
      emissiveIntensity: 1.6,
      roughness: 0.15,
    }),
  );

  const tailLightMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xef4444,
      emissiveIntensity: 1.4,
      roughness: 0.12,
    }),
  );

  const reverseLightMaterial = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      emissive: 0xf8fafc,
      emissiveIntensity: 0.0,
      roughness: 0.12,
    }),
  );

  const reflectorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xb91c1c,
      emissive: 0x991b1b,
      emissiveIntensity: 0.45,
      roughness: 0.2,
    }),
  );

  const flameMaterial = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );

  // 1. SMOOTH LOFTED BODY SHELL
  const bodyStations = makeBodyStations(p);
  const mainShellGeo = trackGeo(
    buildSymmetricLoftGeometry(bodyStations, (z) => sampleCarBodyRing(z, p)),
  );
  const mainShell = new THREE.Mesh(mainShellGeo, paintMaterial);
  mainShell.castShadow = true;
  mainShell.receiveShadow = true;
  bodyTiltGroup.add(mainShell);

  // Wheel-Well Liners
  const linerGeo = trackGeo(
    new THREE.CylinderGeometry(p.wheelRadius + 0.055, p.wheelRadius + 0.055, 0.34, 18, 1, false, 0, Math.PI),
  );
  linerGeo.rotateZ(Math.PI / 2);
  linerGeo.rotateX(-Math.PI / 2);
  [
    [-0.84, p.wheelRadius, p.frontAxleZ],
    [0.84, p.wheelRadius, p.frontAxleZ],
    [-0.85, p.wheelRadius, p.rearAxleZ],
    [0.85, p.wheelRadius, p.rearAxleZ],
  ].forEach(([lx, ly, lz]) => {
    const liner = new THREE.Mesh(linerGeo, wheelWellMat);
    liner.position.set(lx, ly, lz);
    bodyTiltGroup.add(liner);
  });

  // 2. SMOOTH GREENHOUSE CANOPY, ROOF & PILLARS
  const cabinStations: number[] = [];
  const cabinSteps = 11;
  for (let i = 0; i <= cabinSteps; i++) {
    cabinStations.push(lerp(p.cabinFrontZ, p.cabinRearZ, i / cabinSteps));
  }
  const canopyGeo = trackGeo(
    buildSymmetricLoftGeometry(cabinStations, (z) => sampleCarGreenhouseRing(z, p)),
  );
  const canopyGlass = new THREE.Mesh(canopyGeo, glassMaterial);
  canopyGlass.renderOrder = 4;
  bodyTiltGroup.add(canopyGlass);

  // Roof Cap (Carbon for M4/M5/GT-R/GT3, Paint for Huracan/AMG)
  const roofStart = lerp(p.cabinFrontZ, p.cabinPeakZ, 0.58);
  const roofEnd = lerp(p.cabinPeakZ, p.cabinRearZ, 0.38);
  const roofStations = [0, 0.25, 0.5, 0.75, 1].map((t) => lerp(roofStart, roofEnd, t));
  const roofMat =
    carId === 'huracan' || carId === 'amg_gt' ? paintMaterial : carbonMaterial;
  const roofGeo = trackGeo(
    buildSymmetricLoftGeometry(roofStations, (z) => {
      const t = smoothstep(roofStart, lerp(roofStart, roofEnd, 0.25), z) *
        smoothstep(roofEnd, lerp(roofStart, roofEnd, 0.75), z);
      const w = lerp(p.roofHalfWidth - 0.05, p.roofHalfWidth, t);
      const y = lerp(p.roofHeight - 0.025, p.roofHeight + 0.008, t);
      return [
        [0, y - 0.006],
        [w * 0.5, y + 0.012],
        [w, y - 0.016],
        [w * 0.96, y - 0.032],
      ];
    }),
  );
  const roofCap = new THREE.Mesh(roofGeo, roofMat);
  roofCap.castShadow = true;
  bodyTiltGroup.add(roofCap);

  // Curved A-Pillars & C-Pillars
  [-1, 1].forEach((side) => {
    const aCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.73, p.cowlHeight, p.cabinFrontZ + 0.04),
      new THREE.Vector3(side * 0.65, lerp(p.cowlHeight, p.roofHeight, 0.55), lerp(p.cabinFrontZ, roofStart, 0.5)),
      new THREE.Vector3(side * (p.roofHalfWidth + 0.01), p.roofHeight - 0.02, roofStart + 0.03),
    ]);
    bodyTiltGroup.add(
      new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(aCurve, 10, 0.03, 8, false)),
        glossBlackMat,
      ),
    );

    const cCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * (p.roofHalfWidth + 0.01), p.roofHeight - 0.02, roofEnd - 0.03),
      new THREE.Vector3(side * 0.67, lerp(p.roofHeight, p.beltRearHeight, 0.45), lerp(roofEnd, p.cabinRearZ, 0.5)),
      new THREE.Vector3(side * 0.74, p.beltRearHeight + 0.01, p.cabinRearZ - 0.08),
    ]);
    bodyTiltGroup.add(
      new THREE.Mesh(
        trackGeo(new THREE.TubeGeometry(cCurve, 10, 0.04, 8, false)),
        carId === 'gtr_r35' ? glossBlackMat : paintMaterial,
      ),
    );
  });

  // Interior Cabin: Seats, Digital Dashboard, Rotating Steering Wheel
  const dashZ = p.cabinFrontZ + 0.24;
  const dashBody = new THREE.Mesh(
    trackGeo(new THREE.BoxGeometry(1.34, 0.19, 0.32)),
    interiorLeatherMat,
  );
  dashBody.position.set(0, p.cowlHeight - 0.07, dashZ);
  bodyTiltGroup.add(dashBody);

  const dashTex = trackTex(createDashboardTexture(carId));
  const dashScreen = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(0.9, 0.15)),
    trackMat(new THREE.MeshBasicMaterial({ map: dashTex })),
  );
  dashScreen.position.set(-0.08, p.cowlHeight + 0.04, dashZ + 0.12);
  dashScreen.rotation.x = -0.18;
  bodyTiltGroup.add(dashScreen);

  const seatBaseGeo = trackGeo(new THREE.BoxGeometry(0.42, 0.1, 0.44));
  const seatBackGeo = trackGeo(new THREE.BoxGeometry(0.4, 0.52, 0.1));
  const seatCenterGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.46, 0.11));
  const seatZ = lerp(dashZ, p.cabinRearZ, 0.36);

  [-0.33, 0.33].forEach((sx) => {
    const sGroup = new THREE.Group();
    sGroup.position.set(sx, p.cowlHeight - 0.34, seatZ);
    sGroup.add(new THREE.Mesh(seatBaseGeo, interiorLeatherMat));
    const back = new THREE.Mesh(seatBackGeo, interiorLeatherMat);
    back.position.set(0, 0.28, 0.18);
    back.rotation.x = 0.22;
    sGroup.add(back);
    const center = new THREE.Mesh(seatCenterGeo, seatAccentMat);
    center.position.set(0, 0.3, 0.175);
    center.rotation.x = 0.22;
    sGroup.add(center);
    bodyTiltGroup.add(sGroup);
  });

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(-0.33, p.cowlHeight - 0.01, dashZ + 0.21);
  steeringWheel.rotation.x = -0.32;
  bodyTiltGroup.add(steeringWheel);
  steeringWheel.add(
    new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.14, 0.02, 8, 22)), interiorLeatherMat),
  );
  const topStripe = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.028, 0.042, 0.046)), seatAccentMat);
  topStripe.position.set(0, 0.14, 0);
  steeringWheel.add(topStripe);
  const sHub = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 0.032, 12)), glossBlackMat);
  sHub.rotation.x = Math.PI / 2;
  steeringWheel.add(sHub);
  steeringWheel.add(new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 0.024, 0.016)), alloySilverMat));

  // =====================================================================
  // 3. MODEL-SPECIFIC FRONT GRILLES, SPLITTERS & AERO SKIRTS
  // =====================================================================
  if (carId === 'bmw_m4') {
    const kidneyShape = new THREE.Shape();
    kidneyShape.moveTo(-0.125, -0.185);
    kidneyShape.quadraticCurveTo(0, -0.215, 0.125, -0.175);
    kidneyShape.quadraticCurveTo(0.165, 0.0, 0.13, 0.175);
    kidneyShape.quadraticCurveTo(0.0, 0.215, -0.135, 0.175);
    kidneyShape.quadraticCurveTo(-0.155, 0.0, -0.125, -0.185);
    const kidneyHole = new THREE.Path();
    kidneyHole.moveTo(-0.105, -0.162);
    kidneyHole.quadraticCurveTo(0, -0.19, 0.105, -0.152);
    kidneyHole.quadraticCurveTo(0.14, 0.0, 0.108, 0.152);
    kidneyHole.quadraticCurveTo(0.0, 0.188, -0.112, 0.152);
    kidneyHole.quadraticCurveTo(-0.132, 0.0, -0.105, -0.162);
    kidneyShape.holes.push(kidneyHole);

    const kSurroundGeo = trackGeo(
      new THREE.ExtrudeGeometry(kidneyShape, { depth: 0.045, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2, curveSegments: 10 }),
    );
    const slatGeo = trackGeo(new THREE.BoxGeometry(0.24, 0.016, 0.032));
    [-1, 1].forEach((side) => {
      const kg = new THREE.Group();
      kg.position.set(side * 0.185, 0.41, p.noseZ + 0.015);
      kg.rotation.x = 0.18;
      kg.rotation.y = side * -0.11;
      if (side < 0) kg.scale.x = -1;
      kg.add(new THREE.Mesh(kSurroundGeo, glossBlackMat));
      for (let s = 0; s < 6; s++) {
        const slat = new THREE.Mesh(slatGeo, glossBlackMat);
        slat.position.set(0, -0.13 + s * 0.052, 0.012);
        kg.add(slat);
      }
      bodyTiltGroup.add(kg);
    });
  } else if (carId === 'bmw_m5') {
    const m5Kidney = new THREE.Shape();
    m5Kidney.moveTo(-0.18, -0.09);
    m5Kidney.lineTo(0.16, -0.11);
    m5Kidney.quadraticCurveTo(0.2, 0, 0.15, 0.11);
    m5Kidney.lineTo(-0.16, 0.09);
    m5Kidney.quadraticCurveTo(-0.21, 0, -0.18, -0.09);
    const kHole = new THREE.Path();
    kHole.moveTo(-0.15, -0.068);
    kHole.lineTo(0.135, -0.085);
    kHole.lineTo(0.13, 0.085);
    kHole.lineTo(-0.14, 0.068);
    kHole.closePath();
    m5Kidney.holes.push(kHole);
    const surroundGeo = trackGeo(
      new THREE.ExtrudeGeometry(m5Kidney, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 2 }),
    );
    const vBarGeo = trackGeo(new THREE.BoxGeometry(0.014, 0.16, 0.025));
    [-1, 1].forEach((side) => {
      const kg = new THREE.Group();
      kg.position.set(side * 0.22, 0.46, p.noseZ + 0.02);
      kg.rotation.x = 0.12;
      kg.rotation.y = side * -0.08;
      if (side < 0) kg.scale.x = -1;
      kg.add(new THREE.Mesh(surroundGeo, bronzeGoldMat));
      for (let i = -2; i <= 2; i++) {
        const bar = new THREE.Mesh(vBarGeo, glossBlackMat);
        bar.position.set(i * 0.048, 0, 0.01);
        kg.add(bar);
      }
      bodyTiltGroup.add(kg);
    });
  } else if (carId === 'amg_gt') {
    // Wide Panamericana grille with 11 vertical chrome slats
    const panShape = new THREE.Shape();
    panShape.moveTo(-0.42, -0.12);
    panShape.lineTo(0.42, -0.12);
    panShape.lineTo(0.35, 0.11);
    panShape.lineTo(-0.35, 0.11);
    panShape.closePath();
    const panGeo = trackGeo(new THREE.ExtrudeGeometry(panShape, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelSegments: 2 }));
    const grilleGrp = new THREE.Group();
    grilleGrp.position.set(0, 0.36, p.noseZ + 0.02);
    grilleGrp.rotation.x = 0.15;
    grilleGrp.add(new THREE.Mesh(panGeo, wheelWellMat));
    const slatGeo = trackGeo(new THREE.BoxGeometry(0.016, 0.21, 0.032));
    for (let i = -5; i <= 5; i++) {
      const s = new THREE.Mesh(slatGeo, chromeMat);
      s.position.set(i * 0.064, 0, 0.01);
      grilleGrp.add(s);
    }
    bodyTiltGroup.add(grilleGrp);
  } else if (carId === 'gtr_r35') {
    // Bold Nissan V-Motion dark trapezoidal intake grille + NISMO red splitter stripe
    const vShape = new THREE.Shape();
    vShape.moveTo(-0.38, -0.14);
    vShape.lineTo(0.38, -0.14);
    vShape.lineTo(0.32, 0.11);
    vShape.lineTo(-0.32, 0.11);
    vShape.closePath();
    const gMesh = new THREE.Mesh(
      trackGeo(new THREE.ExtrudeGeometry(vShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.01 })),
      glossBlackMat,
    );
    gMesh.position.set(0, 0.36, p.noseZ + 0.01);
    bodyTiltGroup.add(gMesh);
  } else if (carId === 'huracan') {
    // Twin hexagonal front intakes
    const hexShape = new THREE.Shape();
    hexShape.moveTo(-0.26, -0.07);
    hexShape.lineTo(0.24, -0.07);
    hexShape.lineTo(0.29, 0.01);
    hexShape.lineTo(0.21, 0.08);
    hexShape.lineTo(-0.22, 0.08);
    hexShape.lineTo(-0.29, 0.0);
    hexShape.closePath();
    const hexGeo = trackGeo(new THREE.ExtrudeGeometry(hexShape, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008 }));
    [-1, 1].forEach((side) => {
      const m = new THREE.Mesh(hexGeo, wheelWellMat);
      m.position.set(side * 0.42, 0.27, p.noseZ + 0.16);
      m.rotation.y = side * -0.25;
      bodyTiltGroup.add(m);
    });
  } else {
    // Porsche 911 GT3 lower central radiator air dam + side brake ducts
    const gt3Intake = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.92, 0.13, 0.06)), wheelWellMat);
    gt3Intake.position.set(0, 0.27, p.noseZ + 0.07);
    bodyTiltGroup.add(gt3Intake);
  }

  // Curved Front Carbon Lip Splitter + Side Skirts
  const splitterMat = carId === 'gtr_r35' ? caliperMaterial : carbonMaterial;
  const splitterCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.84, 0.175, p.noseZ + 0.35),
    new THREE.Vector3(-0.56, 0.17, p.noseZ + 0.08),
    new THREE.Vector3(0.0, 0.165, p.noseZ - 0.04),
    new THREE.Vector3(0.56, 0.17, p.noseZ + 0.08),
    new THREE.Vector3(0.84, 0.175, p.noseZ + 0.35),
  ]);
  const frontLip = new THREE.Mesh(
    trackGeo(new THREE.TubeGeometry(splitterCurve, 18, 0.032, 8, false)),
    splitterMat,
  );
  frontLip.castShadow = true;
  bodyTiltGroup.add(frontLip);

  [-1, 1].forEach((side) => {
    const skirtCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * (p.baseHalfWidth - 0.035), 0.18, p.frontAxleZ + 0.44),
      new THREE.Vector3(side * (p.baseHalfWidth - 0.045), 0.175, 0),
      new THREE.Vector3(side * (p.baseHalfWidth - 0.025), 0.18, p.rearAxleZ - 0.44),
    ]);
    bodyTiltGroup.add(
      new THREE.Mesh(trackGeo(new THREE.TubeGeometry(skirtCurve, 10, 0.025, 6, false)), carbonMaterial),
    );
  });

  // Huracan side air intakes & V10 engine bay glass decklid
  if (carId === 'huracan') {
    [-1, 1].forEach((side) => {
      const scoop = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.32, 0.44)), glossBlackMat);
      scoop.position.set(side * 0.91, 0.56, 0.72);
      bodyTiltGroup.add(scoop);
    });
    const engineBay = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.68, 0.06, 0.85)), bronzeGoldMat);
    engineBay.position.set(0, 0.79, 1.48);
    bodyTiltGroup.add(engineBay);
    for (let i = 0; i < 4; i++) {
      const louvre = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.86, 0.02, 0.12)), glossBlackMat);
      louvre.position.set(0, 0.85, 1.18 + i * 0.21);
      louvre.rotation.x = 0.22;
      bodyTiltGroup.add(louvre);
    }
  }

  // =====================================================================
  // 4. MODEL-SPECIFIC LED HEADLIGHTS + NIGHT SPOTLIGHT BEAM
  // =====================================================================
  const projLensGeo = trackGeo(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 14));
  projLensGeo.rotateX(Math.PI / 2);

  if (carId === 'porsche_911') {
    // Iconic 911 Oval PDLS Matrix Headlights + 4-dot DRL
    const podGeo = trackGeo(new THREE.CylinderGeometry(0.125, 0.135, 0.06, 20));
    podGeo.rotateX(Math.PI / 2);
    [-1, 1].forEach((side) => {
      const hg = new THREE.Group();
      hg.position.set(side * 0.62, 0.56, p.noseZ + 0.34);
      hg.rotation.x = 0.42;
      hg.rotation.y = side * -0.22;
      hg.scale.set(0.9, 1.18, 1);
      hg.add(new THREE.Mesh(podGeo, glossBlackMat));
      const ring = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.088, 0.012, 8, 20)),
        headLightMaterial,
      );
      ring.position.z = -0.022;
      hg.add(ring);
      const proj = new THREE.Mesh(projLensGeo, headLightMaterial);
      proj.position.z = -0.018;
      hg.add(proj);
      const cover = new THREE.Mesh(podGeo, lensCoverMat);
      cover.position.z = -0.025;
      cover.scale.set(1.02, 1.02, 0.35);
      hg.add(cover);
      bodyTiltGroup.add(hg);
    });
  } else {
    const hlHousingShape = new THREE.Shape();
    hlHousingShape.moveTo(-0.22, -0.045);
    hlHousingShape.quadraticCurveTo(0, -0.065, 0.21, -0.015);
    hlHousingShape.quadraticCurveTo(0.18, 0.055, -0.02, 0.055);
    hlHousingShape.quadraticCurveTo(-0.19, 0.035, -0.22, -0.045);
    const hlHousingGeo = trackGeo(
      new THREE.ExtrudeGeometry(hlHousingShape, {
        depth: 0.06,
        bevelEnabled: true,
        bevelThickness: 0.01,
        bevelSize: 0.01,
        bevelSegments: 2,
      }),
    );

    [-1, 1].forEach((side) => {
      const hlGroup = new THREE.Group();
      hlGroup.position.set(
        side * (carId === 'huracan' ? 0.62 : 0.59),
        carId === 'huracan' ? 0.46 : 0.56,
        p.noseZ + (carId === 'amg_gt' ? 0.28 : 0.23),
      );
      hlGroup.rotation.y = side * -0.34;
      hlGroup.rotation.x = 0.22;
      if (side < 0) hlGroup.scale.x = -1;
      hlGroup.add(new THREE.Mesh(hlHousingGeo, glossBlackMat));

      if (carId === 'huracan') {
        // Y-shaped Lamborghini LED DRL
        const yCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(-0.14, 0.01, -0.012),
          new THREE.Vector3(0.02, 0.0, -0.014),
          new THREE.Vector3(0.15, 0.025, -0.01),
        ]);
        hlGroup.add(
          new THREE.Mesh(trackGeo(new THREE.TubeGeometry(yCurve, 10, 0.011, 6, false)), headLightMaterial),
        );
      } else {
        [-0.075, 0.065].forEach((ox) => {
          const drlCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(ox - 0.055, 0.025, -0.008),
            new THREE.Vector3(ox - 0.045, -0.032, -0.014),
            new THREE.Vector3(ox + 0.045, -0.032, -0.014),
            new THREE.Vector3(ox + 0.055, 0.022, -0.008),
          ]);
          hlGroup.add(
            new THREE.Mesh(trackGeo(new THREE.TubeGeometry(drlCurve, 10, 0.0085, 6, false)), headLightMaterial),
          );
          const proj = new THREE.Mesh(projLensGeo, headLightMaterial);
          proj.position.set(ox, 0.004, -0.002);
          hlGroup.add(proj);
        });
      }

      if (carId === 'bmw_m4' || carId === 'bmw_m5') {
        const laserBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.11, 0.01, 0.015)), laserBlueMat);
        laserBar.position.set(0.05, 0.034, -0.008);
        hlGroup.add(laserBar);
      }

      const cover = new THREE.Mesh(hlHousingGeo, lensCoverMat);
      cover.position.z = -0.016;
      cover.scale.set(1.02, 1.02, 0.25);
      cover.renderOrder = 3;
      hlGroup.add(cover);
      bodyTiltGroup.add(hlGroup);
    });
  }

  // Nighttime Road Headlight Projection Pool + Real SpotLight (no shadow map for mobile speed)
  const headlightSpot = new THREE.SpotLight(0xf8fafc, 0, 52, Math.PI / 5.2, 0.55, 1.35);
  headlightSpot.castShadow = false;
  headlightSpot.position.set(0, 0.72, p.noseZ + 0.1);
  headlightSpot.target.position.set(0, 0, p.noseZ - 20);
  root.add(headlightSpot);
  root.add(headlightSpot.target);

  const headlightPoolMaterial = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const headlightPoolMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(5.6, 18.0)),
    headlightPoolMaterial,
  );
  headlightPoolMesh.rotation.x = -Math.PI / 2;
  headlightPoolMesh.position.set(0, 0.04, p.noseZ - 8.5);
  headlightPoolMesh.visible = false;
  root.add(headlightPoolMesh);

  // =====================================================================
  // 5. MODEL-SPECIFIC TAILLIGHTS, REAR WING, DIFFUSER & EXHAUSTS
  // =====================================================================
  const tailZ = p.tailZ - 0.08;
  if (carId === 'gtr_r35') {
    // Iconic 4 Circular GT-R Afterburner Taillights
    const outerRingGeo = trackGeo(new THREE.TorusGeometry(0.085, 0.018, 10, 22));
    const innerRingGeo = trackGeo(new THREE.TorusGeometry(0.055, 0.013, 10, 20));
    [-1, 1].forEach((side) => {
      [0.48, 0.68].forEach((ax, idx) => {
        const ring = new THREE.Mesh(idx === 0 ? innerRingGeo : outerRingGeo, tailLightMaterial);
        ring.position.set(side * ax, 0.79, tailZ + 0.02);
        ring.rotation.y = side * 0.12;
        bodyTiltGroup.add(ring);
      });
    });
  } else if (carId === 'porsche_911') {
    // Continuous 992 Full-Width Red Lightbar
    const barCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.76, 0.76, tailZ - 0.04),
      new THREE.Vector3(-0.38, 0.77, tailZ + 0.02),
      new THREE.Vector3(0.0, 0.775, tailZ + 0.03),
      new THREE.Vector3(0.38, 0.77, tailZ + 0.02),
      new THREE.Vector3(0.76, 0.76, tailZ - 0.04),
    ]);
    bodyTiltGroup.add(
      new THREE.Mesh(trackGeo(new THREE.TubeGeometry(barCurve, 20, 0.022, 8, false)), tailLightMaterial),
    );
  } else {
    const tailHousingShape = new THREE.Shape();
    tailHousingShape.moveTo(-0.24, -0.04);
    tailHousingShape.quadraticCurveTo(0, -0.055, 0.24, -0.035);
    tailHousingShape.lineTo(0.22, 0.045);
    tailHousingShape.quadraticCurveTo(0, 0.052, -0.22, 0.025);
    tailHousingShape.closePath();
    const tailHousingGeo = trackGeo(
      new THREE.ExtrudeGeometry(tailHousingShape, { depth: 0.05, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.008, bevelSegments: 2 }),
    );
    [-1, 1].forEach((side) => {
      const tlGroup = new THREE.Group();
      tlGroup.position.set(side * 0.59, p.tailHeight - 0.07, tailZ);
      tlGroup.rotation.y = side * 0.22;
      tlGroup.rotation.x = -0.08;
      if (side < 0) tlGroup.scale.x = -1;
      tlGroup.add(new THREE.Mesh(tailHousingGeo, glossBlackMat));

      const oledCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.2, 0.005, 0.055),
        new THREE.Vector3(-0.02, -0.018, 0.058),
        new THREE.Vector3(0.18, -0.015, 0.054),
        new THREE.Vector3(0.21, 0.028, 0.046),
      ]);
      tlGroup.add(
        new THREE.Mesh(trackGeo(new THREE.TubeGeometry(oledCurve, 14, 0.014, 6, false)), tailLightMaterial),
      );
      const revStrip = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.016, 0.015)), reverseLightMaterial);
      revStrip.position.set(-0.11, 0.012, 0.052);
      tlGroup.add(revStrip);
      bodyTiltGroup.add(tlGroup);
    });
  }

  // Rear Spoiler or GT Wing (GT-R, AMG GT, Porsche 911 GT3 get sculpted wings; M4/M5/Huracan get carbon lip spoilers)
  if (carId === 'gtr_r35' || carId === 'amg_gt' || carId === 'porsche_911') {
    const wingY = carId === 'porsche_911' ? p.tailHeight + 0.24 : p.tailHeight + 0.19;
    const wingZ = p.tailZ - 0.18;
    const wingCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.82, wingY - 0.03, wingZ + 0.04),
      new THREE.Vector3(-0.4, wingY, wingZ),
      new THREE.Vector3(0, wingY + 0.01, wingZ - 0.01),
      new THREE.Vector3(0.4, wingY, wingZ),
      new THREE.Vector3(0.82, wingY - 0.03, wingZ + 0.04),
    ]);
    const wingBlade = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(wingCurve, 18, 0.035, 6, false)),
      carbonMaterial,
    );
    wingBlade.scale.set(1, 0.45, 2.2);
    wingBlade.castShadow = true;
    bodyTiltGroup.add(wingBlade);

    [-0.36, 0.36].forEach((px) => {
      const pylon = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.03, wingY - p.tailHeight + 0.06, 0.16)),
        glossBlackMat,
      );
      pylon.position.set(px, (wingY + p.tailHeight) * 0.5, wingZ + 0.02);
      bodyTiltGroup.add(pylon);
    });
  } else {
    const spoilerCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.7, p.tailHeight + 0.02, p.tailZ - 0.13),
      new THREE.Vector3(-0.36, p.tailHeight + 0.045, p.tailZ - 0.08),
      new THREE.Vector3(0.0, p.tailHeight + 0.052, p.tailZ - 0.065),
      new THREE.Vector3(0.36, p.tailHeight + 0.045, p.tailZ - 0.08),
      new THREE.Vector3(0.7, p.tailHeight + 0.02, p.tailZ - 0.13),
    ]);
    const trunkSpoiler = new THREE.Mesh(
      trackGeo(new THREE.TubeGeometry(spoilerCurve, 16, 0.026, 6, false)),
      carbonMaterial,
    );
    trunkSpoiler.castShadow = true;
    bodyTiltGroup.add(trunkSpoiler);
  }

  // Brand Roundel Badges
  const roundelTex = trackTex(createBrandRoundelTexture(carId));
  const roundelMat = trackMat(new THREE.MeshBasicMaterial({ map: roundelTex }));
  const roundelGeo = trackGeo(new THREE.CircleGeometry(0.042, 16));
  const frontRoundel = new THREE.Mesh(roundelGeo, roundelMat);
  frontRoundel.position.set(0, p.noseHeight + 0.075, p.noseZ + 0.15);
  frontRoundel.rotation.x = -Math.PI / 2 + 0.25;
  bodyTiltGroup.add(frontRoundel);

  const rearRoundel = new THREE.Mesh(roundelGeo, roundelMat);
  rearRoundel.position.set(0, p.tailHeight - 0.03, p.tailZ - 0.005);
  rearRoundel.rotation.x = -0.14;
  bodyTiltGroup.add(rearRoundel);

  // Rear Diffuser & Strakes
  const diffuserCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.76, 0.26, p.tailZ - 0.11),
    new THREE.Vector3(-0.42, 0.25, p.tailZ - 0.04),
    new THREE.Vector3(0.0, 0.24, p.tailZ - 0.02),
    new THREE.Vector3(0.42, 0.25, p.tailZ - 0.04),
    new THREE.Vector3(0.76, 0.26, p.tailZ - 0.11),
  ]);
  bodyTiltGroup.add(
    new THREE.Mesh(trackGeo(new THREE.TubeGeometry(diffuserCurve, 14, 0.055, 8, false)), glossBlackMat),
  );
  const strakeGeo = trackGeo(new THREE.BoxGeometry(0.022, 0.14, 0.18));
  [-0.22, 0, 0.22].forEach((sx) => {
    const strake = new THREE.Mesh(strakeGeo, carbonMaterial);
    strake.position.set(sx, 0.24, p.tailZ - 0.04);
    bodyTiltGroup.add(strake);
  });

  const reflGeo = trackGeo(new THREE.BoxGeometry(0.025, 0.13, 0.03));
  [-0.81, 0.81].forEach((rx) => {
    const refl = new THREE.Mesh(reflGeo, reflectorMat);
    refl.position.set(rx, 0.46, p.tailZ - 0.1);
    refl.rotation.y = rx < 0 ? -0.25 : 0.25;
    bodyTiltGroup.add(refl);
  });

  // Exhaust Tips & Nitro Flames (Model-specific pipe positions)
  const exhaustProfile = [
    new THREE.Vector2(0.044, -0.06),
    new THREE.Vector2(0.046, 0.08),
    new THREE.Vector2(0.058, 0.10),
    new THREE.Vector2(0.058, 0.0),
    new THREE.Vector2(0.048, -0.06),
  ];
  const pipeGeo = trackGeo(new THREE.LatheGeometry(exhaustProfile, 16));
  pipeGeo.rotateX(Math.PI / 2);
  const pipeInnerGeo = trackGeo(new THREE.CircleGeometry(0.044, 12));
  const flameGeo = trackGeo(new THREE.ConeGeometry(0.065, 0.82, 10));
  flameGeo.rotateX(Math.PI / 2);
  flameGeo.translate(0, 0, 0.41);

  const exhaustConfig: { xs: number[]; y: number } =
    carId === 'huracan'
      ? { xs: [-0.22, 0.22], y: 0.44 }
      : carId === 'porsche_911'
        ? { xs: [-0.11, 0.11], y: 0.25 }
        : { xs: [-0.49, -0.35, 0.35, 0.49], y: 0.25 };

  const nitroFlames: THREE.Mesh[] = [];
  exhaustConfig.xs.forEach((x) => {
    const pipe = new THREE.Mesh(
      pipeGeo,
      carId === 'gtr_r35' ? laserBlueMat : darkGunmetalMat,
    );
    pipe.position.set(x, exhaustConfig.y, p.tailZ - 0.08);
    bodyTiltGroup.add(pipe);

    const soot = new THREE.Mesh(pipeInnerGeo, wheelWellMat);
    soot.position.set(x, exhaustConfig.y, p.tailZ - 0.04);
    bodyTiltGroup.add(soot);

    const flame = new THREE.Mesh(flameGeo, flameMaterial);
    flame.position.set(x, exhaustConfig.y, p.tailZ + 0.02);
    flame.visible = false;
    bodyTiltGroup.add(flame);
    nitroFlames.push(flame);
  });

  // Ground Brake Red Glow Pool
  const brakeGlowMaterial = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      color: 0xff2a2a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const brakeGlowMesh = new THREE.Mesh(
    trackGeo(new THREE.PlaneGeometry(2.3, 2.1)),
    brakeGlowMaterial,
  );
  brakeGlowMesh.rotation.x = -Math.PI / 2;
  brakeGlowMesh.position.set(0, 0.035, p.tailZ + 0.7);
  root.add(brakeGlowMesh);

  // 6. WING MIRRORS
  const mirrorShape = new THREE.Shape();
  mirrorShape.moveTo(0, -0.042);
  mirrorShape.quadraticCurveTo(0.11, -0.045, 0.19, -0.015);
  mirrorShape.quadraticCurveTo(0.21, 0.03, 0.14, 0.055);
  mirrorShape.quadraticCurveTo(0.04, 0.065, 0, 0.032);
  mirrorShape.closePath();
  const mirrorCapGeo = trackGeo(
    new THREE.ExtrudeGeometry(mirrorShape, {
      depth: 0.095,
      bevelEnabled: true,
      bevelThickness: 0.018,
      bevelSize: 0.015,
      bevelSegments: 2,
      curveSegments: 8,
    }),
  );
  [-1, 1].forEach((side) => {
    const mGroup = new THREE.Group();
    mGroup.position.set(side * 0.79, p.cowlHeight + 0.06, p.cabinFrontZ + 0.34);
    const stalkCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, -0.03, 0),
      new THREE.Vector3(side * 0.07, 0.01, 0.02),
    ]);
    mGroup.add(
      new THREE.Mesh(trackGeo(new THREE.TubeGeometry(stalkCurve, 6, 0.018, 6, false)), glossBlackMat),
    );
    const cap = new THREE.Mesh(mirrorCapGeo, paintMaterial);
    cap.position.set(side * 0.05, 0.01, -0.04);
    cap.rotation.y = side * -0.18;
    if (side < 0) cap.scale.x = -1;
    cap.castShadow = true;
    mGroup.add(cap);
    bodyTiltGroup.add(mGroup);
  });

  // 7. FORGED WHEELS, TIRES, ROTORS & CALIPERS
  const buildWheelGeo = (halfWidth: number) => {
    const r = p.wheelRadius;
    const rimR = r * 0.69;
    const shoulderR = r * 0.90;
    const profile = [
      new THREE.Vector2(rimR, -halfWidth * 0.88),
      new THREE.Vector2(shoulderR, -halfWidth),
      new THREE.Vector2(r, -halfWidth * 0.72),
      new THREE.Vector2(r, halfWidth * 0.72),
      new THREE.Vector2(shoulderR, halfWidth),
      new THREE.Vector2(rimR, halfWidth * 0.88),
    ];
    const g = trackGeo(new THREE.LatheGeometry(profile, 28));
    g.rotateZ(Math.PI / 2);
    return g;
  };
  const frontTireGeo = buildWheelGeo(0.13);
  const rearTireGeo = buildWheelGeo(0.145);

  const rimR = p.wheelRadius * 0.698;
  const rimBarrelGeo = trackGeo(new THREE.CylinderGeometry(rimR, rimR, 0.23, 24, 1, true));
  rimBarrelGeo.rotateZ(Math.PI / 2);
  const rimLipGeo = trackGeo(new THREE.TorusGeometry(rimR - 0.002, 0.014, 8, 24));
  rimLipGeo.rotateY(Math.PI / 2);

  const spokeGeo = trackGeo(new THREE.BoxGeometry(0.024, rimR * 0.88, 0.02));
  const hubGeo = trackGeo(new THREE.CylinderGeometry(0.062, 0.062, 0.075, 14));
  hubGeo.rotateZ(Math.PI / 2);
  const capGeo = trackGeo(new THREE.CircleGeometry(0.036, 14));

  const rotorTex = trackTex(createBrakeRotorTexture());
  const rotorMat = trackMat(
    new THREE.MeshStandardMaterial({ map: rotorTex, metalness: 0.85, roughness: 0.24 }),
  );
  const rotorGeo = trackGeo(new THREE.CylinderGeometry(0.185, 0.185, 0.024, 20));
  rotorGeo.rotateZ(Math.PI / 2);
  const caliperGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.165, 0.12));

  const spokeMat =
    carId === 'bmw_m5' ? bronzeGoldMat : carId === 'huracan' || carId === 'gtr_r35' ? darkGunmetalMat : alloySilverMat;

  const wheelSpinGroups: THREE.Group[] = [];
  const frontSteerPivots: THREE.Group[] = [];

  const wheelPositions: [number, number, number, boolean][] = [
    [-p.frontTrackX, p.wheelRadius, p.frontAxleZ, true],
    [p.frontTrackX, p.wheelRadius, p.frontAxleZ, true],
    [-p.rearTrackX, p.wheelRadius, p.rearAxleZ, false],
    [p.rearTrackX, p.wheelRadius, p.rearAxleZ, false],
  ];

  wheelPositions.forEach(([x, y, z, isFront]) => {
    const steerPivot = new THREE.Group();
    steerPivot.position.set(x, y, z);
    const outSign = x < 0 ? -1 : 1;

    const caliper = new THREE.Mesh(caliperGeo, caliperMaterial);
    caliper.position.set(outSign * 0.015, 0.05, isFront ? 0.12 : -0.12);
    steerPivot.add(caliper);

    const spinGroup = new THREE.Group();
    const tire = new THREE.Mesh(isFront ? frontTireGeo : rearTireGeo, tireMaterial);
    tire.castShadow = true;
    spinGroup.add(tire);
    spinGroup.add(new THREE.Mesh(rimBarrelGeo, darkGunmetalMat));

    const outerLip = new THREE.Mesh(rimLipGeo, spokeMat);
    outerLip.position.x = outSign * (isFront ? 0.115 : 0.128);
    spinGroup.add(outerLip);

    const rotor = new THREE.Mesh(rotorGeo, rotorMat);
    rotor.position.x = -outSign * 0.02;
    spinGroup.add(rotor);

    const faceX = outSign * (isFront ? 0.092 : 0.105);
    const spokePairs = carId === 'porsche_911' || carId === 'huracan' ? 5 : 5;
    for (let s = 0; s < spokePairs; s++) {
      const baseAngle = (s / spokePairs) * Math.PI * 2;
      [-0.17, 0.17].forEach((offsetAng) => {
        const ang = baseAngle + offsetAng;
        const spoke = new THREE.Mesh(spokeGeo, spokeMat);
        const rMid = rimR * 0.56;
        spoke.position.set(faceX, Math.cos(ang) * rMid, Math.sin(ang) * rMid);
        spoke.rotation.x = -ang;
        spinGroup.add(spoke);
      });
    }

    const hub = new THREE.Mesh(hubGeo, darkGunmetalMat);
    hub.position.x = outSign * (isFront ? 0.08 : 0.092);
    spinGroup.add(hub);

    const roundelCap = new THREE.Mesh(capGeo, roundelMat);
    roundelCap.position.x = outSign * (isFront ? 0.122 : 0.134);
    roundelCap.rotation.y = outSign < 0 ? -Math.PI / 2 : Math.PI / 2;
    spinGroup.add(roundelCap);

    steerPivot.add(spinGroup);
    root.add(steerPivot);

    wheelSpinGroups.push(spinGroup);
    if (isFront) {
      frontSteerPivots.push(steerPivot);
    }
  });

  // 8. GROUNDED RADIAL CONTACT SHADOW PLANE
  const shadowPlaneGeo = trackGeo(new THREE.PlaneGeometry(2.9, 5.5));
  shadowPlaneGeo.rotateX(-Math.PI / 2);
  const shadowPlaneMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.66,
      depthWrite: false,
    }),
  );
  const contactShadow = new THREE.Mesh(shadowPlaneGeo, shadowPlaneMat);
  contactShadow.position.y = 0.024;
  root.add(contactShadow);

  return {
    carId,
    root,
    bodyTiltGroup,
    paintMaterial,
    tailLightMaterial,
    reverseLightMaterial,
    headLightMaterial,
    brakeGlowMaterial,
    brakeGlowMesh,
    headlightSpot,
    headlightPoolMesh,
    headlightPoolMaterial,
    wheelSpinGroups,
    frontSteerPivots,
    steeringWheel,
    nitroFlames,
    setPaintColor(hex: number) {
      paintMaterial.color.setHex(hex);
    },
    setHeadlightsActive(active: boolean) {
      headlightSpot.intensity = active ? 2.6 : 0;
      headlightPoolMesh.visible = active;
      headlightPoolMaterial.opacity = active ? 0.24 : 0;
      headLightMaterial.emissiveIntensity = active ? 3.8 : 2.1;
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}

export function buildSportsCar(
  initialColorHex: number,
  contactShadowTex: THREE.Texture,
  carId: CarModelId = 'bmw_m4',
): SportsCarRig {
  return buildVehicleRig(carId, initialColorHex, contactShadowTex);
}
