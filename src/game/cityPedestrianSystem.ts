import * as THREE from 'three';
import { getSurfaceElevation } from './worldBuilder';

export type PedestrianDistrictZone =
  | 'park_sidewalk'
  | 'shopping_street'
  | 'cafe_restaurant'
  | 'parking_area'
  | 'police_plaza'
  | 'public_square';

export type PedestrianPersonality = 'friendly' | 'car_enthusiast' | 'chatty' | 'cautious';
export type PedestrianBehavior = 'walk' | 'chat' | 'wave_admire' | 'dodge_danger';

export interface PedestrianInteractionEvent {
  kind: 'admire' | 'danger' | 'chat';
  clipId: string;
  caption: string;
  zone: PedestrianDistrictZone;
}

interface PedRig {
  id: number;
  zone: PedestrianDistrictZone;
  personality: PedestrianPersonality;
  femaleStyle: boolean;
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftEye: THREE.Group;
  rightEye: THREE.Group;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  mouth: THREE.Mesh;

  homeA: { x: number; z: number };
  homeB: { x: number; z: number };
  targetForward: boolean;
  walkSpeed: number;
  x: number;
  z: number;
  rotY: number;
  walkCycle: number;
  phaseOffset: number;

  behavior: PedestrianBehavior;
  behaviorTimer: number;
  dodgeVecX: number;
  dodgeVecZ: number;
  partnerIndex: number; // -1 if solo walker
  cooldownSec: number;
  blinkTimer: number;
}

export interface CityPedestrianSystem {
  root: THREE.Group;
  getCount: () => number;
  update: (
    dt: number,
    elapsed: number,
    carX: number,
    carZ: number,
    carSpeedMps: number,
    carHeading: number,
    dialogueBusy: boolean,
  ) => PedestrianInteractionEvent | null;
  reset: () => void;
  dispose: () => void;
}

interface PedBlueprint {
  zone: PedestrianDistrictZone;
  personality: PedestrianPersonality;
  femaleStyle: boolean;
  coatHex: number;
  pantsHex: number;
  skinHex: number;
  hairHex: number;
  heightScale: number;
  hasCap: boolean;
  ax: number;
  az: number;
  bx: number;
  bz: number;
  walkSpeed: number;
  partnerIndex: number;
}

const ADMIRE_POOL = [
  {
    clipId: 'ped_admire_0',
    caption: 'Sakin: "Bəh-bəh! Əla maşındır, sağlığına qismət!"',
  },
  {
    clipId: 'ped_admire_1',
    caption: 'Gənc: "Maşallah, bu BMW şəhərə rəng qatır!"',
  },
  {
    clipId: 'ped_admire_2',
    caption: 'Sakin: "Super görünür! Yolun açıq olsun, qardaş!"',
  },
  {
    clipId: 'ped_admire_3',
    caption: 'Piyada: "Əsl Bakı üslubu! Rəngi də bombadır!"',
  },
];

const DANGER_POOL = [
  {
    clipId: 'ped_danger_0',
    caption: 'Piyada: "Aya ehtiyatlı ol! Az qaldı vurasan!"',
  },
  {
    clipId: 'ped_danger_1',
    caption: 'Sakin: "Hara belə şütüyürsən?! Yavaş sür!"',
  },
  {
    clipId: 'ped_danger_2',
    caption: 'Piyada: "Dayan, qardaş! Burada piyada yolu var!"',
  },
];

const CHAT_POOL = [
  {
    clipId: 'ped_chat_0',
    caption: 'Sakinlər: "Bu gün Bulvarda hava lap gözəldir!"',
  },
  {
    clipId: 'ped_chat_1',
    caption: 'Dostlar: "Axşam çayxanada görüşərik, qardaş!"',
  },
  {
    clipId: 'ped_chat_2',
    caption: 'Kafe qonaqları: "Bax gör necə gözəl maşın keçir!"',
  },
];

export function buildCityPedestrians(contactShadowTex: THREE.Texture): CityPedestrianSystem {
  const root = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Shared geometries for smooth Android Chrome FPS
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(0.85, 0.85));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    }),
  );

  const thighGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.056, 0.41, 8));
  thighGeo.translate(0, -0.205, 0);
  const calfGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.042, 0.39, 8));
  calfGeo.translate(0, -0.195, 0);
  const shoeGeo = trackGeo(new THREE.BoxGeometry(0.095, 0.065, 0.2));

  const torsoGeo = trackGeo(new THREE.CylinderGeometry(0.18, 0.145, 0.5, 10));
  const skirtGeo = trackGeo(new THREE.CylinderGeometry(0.14, 0.22, 0.36, 12));
  const upperArmGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.04, 0.27, 7));
  upperArmGeo.translate(0, -0.135, 0);
  const foreArmGeo = trackGeo(new THREE.CylinderGeometry(0.038, 0.032, 0.25, 7));
  foreArmGeo.translate(0, -0.125, 0);
  const handGeo = trackGeo(new THREE.SphereGeometry(0.038, 7, 7));

  const neckGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.058, 0.09, 8));
  const headGeo = trackGeo(new THREE.SphereGeometry(0.132, 14, 12));
  const noseGeo = trackGeo(new THREE.ConeGeometry(0.018, 0.044, 6));
  noseGeo.rotateX(Math.PI / 2);
  const hairCapGeo = trackGeo(
    new THREE.SphereGeometry(0.139, 12, 9, 0, Math.PI * 2, 0, Math.PI * 0.58),
  );
  const bunGeo = trackGeo(new THREE.SphereGeometry(0.062, 8, 8));
  const capTopGeo = trackGeo(new THREE.CylinderGeometry(0.142, 0.142, 0.06, 12));
  const capVisorGeo = trackGeo(new THREE.BoxGeometry(0.15, 0.018, 0.11));

  const scleraGeo = trackGeo(new THREE.SphereGeometry(0.022, 8, 6));
  const irisGeo = trackGeo(new THREE.SphereGeometry(0.013, 6, 6));
  const browGeo = trackGeo(new THREE.BoxGeometry(0.046, 0.012, 0.014));
  const mouthGeo = trackGeo(new THREE.SphereGeometry(0.023, 8, 6));

  const shoeMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45 }));
  const eyeWhiteMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 }));
  const irisMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1c120d, roughness: 0.18 }));
  const mouthMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x9f3f38, roughness: 0.45 }));
  const capMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.7 }));

  // 22 Blueprints distributed thoughtfully across all 6 city zone types (safely on sidewalks/plazas)
  const blueprints: PedBlueprint[] = [
    // 0-3: Parks & Sidewalks (South/North Boulevards)
    {
      zone: 'park_sidewalk',
      personality: 'car_enthusiast',
      femaleStyle: false,
      coatHex: 0x0f766e,
      pantsHex: 0x1e293b,
      skinHex: 0xe2b492,
      hairHex: 0x1c120d,
      heightScale: 1.02,
      hasCap: true,
      ax: -13.2,
      az: 78,
      bx: -13.2,
      bz: 112,
      walkSpeed: 1.35,
      partnerIndex: -1,
    },
    {
      zone: 'park_sidewalk',
      personality: 'friendly',
      femaleStyle: true,
      coatHex: 0xf59e0b,
      pantsHex: 0x1e293b,
      skinHex: 0xf1c2a0,
      hairHex: 0x2c1810,
      heightScale: 0.96,
      hasCap: false,
      ax: 13.5,
      az: 84,
      bx: 13.5,
      bz: 118,
      walkSpeed: 1.25,
      partnerIndex: -1,
    },
    {
      zone: 'park_sidewalk',
      personality: 'chatty',
      femaleStyle: false,
      coatHex: 0x1d4ed8,
      pantsHex: 0x0f172a,
      skinHex: 0xdfb18d,
      hairHex: 0x140d09,
      heightScale: 1.04,
      hasCap: false,
      ax: -14.2,
      az: -76,
      bx: -14.2,
      bz: -76,
      walkSpeed: 0,
      partnerIndex: 3,
    },
    {
      zone: 'park_sidewalk',
      personality: 'chatty',
      femaleStyle: true,
      coatHex: 0xdb2777,
      pantsHex: 0x334155,
      skinHex: 0xecc1a3,
      hairHex: 0x3b2217,
      heightScale: 0.95,
      hasCap: false,
      ax: -15.2,
      az: -75.4,
      bx: -15.2,
      bz: -75.4,
      walkSpeed: 0,
      partnerIndex: 2,
    },

    // 4-7: Shopping Streets (Nizami Shopping Boulevard)
    {
      zone: 'shopping_street',
      personality: 'friendly',
      femaleStyle: true,
      coatHex: 0x7c3aed,
      pantsHex: 0x0f172a,
      skinHex: 0xf0c4a2,
      hairHex: 0x24140d,
      heightScale: 0.97,
      hasCap: false,
      ax: 44,
      az: -13.2,
      bx: 92,
      bz: -13.2,
      walkSpeed: 1.4,
      partnerIndex: -1,
    },
    {
      zone: 'shopping_street',
      personality: 'cautious',
      femaleStyle: false,
      coatHex: 0x334155,
      pantsHex: 0x111827,
      skinHex: 0xd9a884,
      hairHex: 0x17100c,
      heightScale: 1.03,
      hasCap: false,
      ax: -46,
      az: 13.2,
      bx: -98,
      bz: 13.2,
      walkSpeed: 1.5,
      partnerIndex: -1,
    },
    {
      zone: 'shopping_street',
      personality: 'car_enthusiast',
      femaleStyle: false,
      coatHex: 0xb91c1c,
      pantsHex: 0x1e293b,
      skinHex: 0xe8be9e,
      hairHex: 0x1b120d,
      heightScale: 1.0,
      hasCap: true,
      ax: 13.2,
      az: -58,
      bx: 13.2,
      bz: -98,
      walkSpeed: 1.45,
      partnerIndex: -1,
    },
    {
      zone: 'shopping_street',
      personality: 'friendly',
      femaleStyle: true,
      coatHex: 0x059669,
      pantsHex: 0x1e293b,
      skinHex: 0xedc09f,
      hairHex: 0x2e1a12,
      heightScale: 0.96,
      hasCap: false,
      ax: -13.2,
      az: -138,
      bx: -13.2,
      bz: -182,
      walkSpeed: 1.35,
      partnerIndex: -1,
    },

    // 8-11: Restaurants & Cafes (Seated / chatting beside cafe umbrellas)
    {
      zone: 'cafe_restaurant',
      personality: 'chatty',
      femaleStyle: true,
      coatHex: 0xe11d48,
      pantsHex: 0x1e293b,
      skinHex: 0xf1c2a0,
      hairHex: 0x22140d,
      heightScale: 0.95,
      hasCap: false,
      ax: -19.2,
      az: 27,
      bx: -19.2,
      bz: 27,
      walkSpeed: 0,
      partnerIndex: 9,
    },
    {
      zone: 'cafe_restaurant',
      personality: 'car_enthusiast',
      femaleStyle: false,
      coatHex: 0x27272a,
      pantsHex: 0x0f172a,
      skinHex: 0xe0b28e,
      hairHex: 0x19100b,
      heightScale: 1.02,
      hasCap: false,
      ax: -19.2,
      az: 28.1,
      bx: -19.2,
      bz: 28.1,
      walkSpeed: 0,
      partnerIndex: 8,
    },
    {
      zone: 'cafe_restaurant',
      personality: 'chatty',
      femaleStyle: false,
      coatHex: 0x0284c7,
      pantsHex: 0x1e293b,
      skinHex: 0xe5b896,
      hairHex: 0x1e140f,
      heightScale: 1.04,
      hasCap: true,
      ax: 19.5,
      az: -75.5,
      bx: 19.5,
      bz: -75.5,
      walkSpeed: 0,
      partnerIndex: 11,
    },
    {
      zone: 'cafe_restaurant',
      personality: 'friendly',
      femaleStyle: true,
      coatHex: 0xd97706,
      pantsHex: 0x334155,
      skinHex: 0xf2c8a8,
      hairHex: 0x311e15,
      heightScale: 0.94,
      hasCap: false,
      ax: 19.5,
      az: -76.6,
      bx: 19.5,
      bz: -76.6,
      walkSpeed: 0,
      partnerIndex: 10,
    },

    // 12-14: Parking Areas
    {
      zone: 'parking_area',
      personality: 'car_enthusiast',
      femaleStyle: false,
      coatHex: 0x475569,
      pantsHex: 0x0f172a,
      skinHex: 0xdfb18d,
      hairHex: 0x17100c,
      heightScale: 1.03,
      hasCap: true,
      ax: 196,
      az: 35,
      bx: 222,
      bz: 35,
      walkSpeed: 1.3,
      partnerIndex: -1,
    },
    {
      zone: 'parking_area',
      personality: 'cautious',
      femaleStyle: true,
      coatHex: 0x0d9488,
      pantsHex: 0x1e293b,
      skinHex: 0xeec1a2,
      hairHex: 0x261710,
      heightScale: 0.97,
      hasCap: false,
      ax: -222,
      az: -42,
      bx: -196,
      bz: -42,
      walkSpeed: 1.35,
      partnerIndex: -1,
    },
    {
      zone: 'parking_area',
      personality: 'friendly',
      femaleStyle: false,
      coatHex: 0x78350f,
      pantsHex: 0x1e293b,
      skinHex: 0xd7a37e,
      hairHex: 0x1b120d,
      heightScale: 1.01,
      hasCap: false,
      ax: -242,
      az: 36,
      bx: -220,
      bz: 36,
      walkSpeed: 1.25,
      partnerIndex: -1,
    },

    // 15-17: Police Station Plaza (Near "POLİS" station at x=60, z=-26)
    {
      zone: 'police_plaza',
      personality: 'cautious',
      femaleStyle: false,
      coatHex: 0x1e3a8a,
      pantsHex: 0x0f172a,
      skinHex: 0xe2b492,
      hairHex: 0x19100b,
      heightScale: 1.02,
      hasCap: false,
      ax: 46,
      az: -15.5,
      bx: 74,
      bz: -15.5,
      walkSpeed: 1.35,
      partnerIndex: -1,
    },
    {
      zone: 'police_plaza',
      personality: 'friendly',
      femaleStyle: true,
      coatHex: 0xbe185d,
      pantsHex: 0x1e293b,
      skinHex: 0xf1c2a0,
      hairHex: 0x2a1810,
      heightScale: 0.95,
      hasCap: false,
      ax: 76,
      az: -13.5,
      bx: 102,
      bz: -13.5,
      walkSpeed: 1.4,
      partnerIndex: -1,
    },
    {
      zone: 'police_plaza',
      personality: 'cautious',
      femaleStyle: false,
      coatHex: 0x3f6212,
      pantsHex: 0x111827,
      skinHex: 0xd8a680,
      hairHex: 0x140d09,
      heightScale: 1.05,
      hasCap: true,
      ax: 38,
      az: 13.5,
      bx: 68,
      bz: 13.5,
      walkSpeed: 1.3,
      partnerIndex: -1,
    },

    // 18-21: Public Squares (Central Fountain Plaza + District Roundabout Squares)
    {
      zone: 'public_square',
      personality: 'car_enthusiast',
      femaleStyle: false,
      coatHex: 0xd97706,
      pantsHex: 0x1e293b,
      skinHex: 0xe8be9e,
      hairHex: 0x1c120d,
      heightScale: 1.04,
      hasCap: false,
      ax: -24,
      az: -24,
      bx: 24,
      bz: -24,
      walkSpeed: 1.4,
      partnerIndex: -1,
    },
    {
      zone: 'public_square',
      personality: 'friendly',
      femaleStyle: true,
      coatHex: 0x2563eb,
      pantsHex: 0x0f172a,
      skinHex: 0xf0c3a2,
      hairHex: 0x2c1810,
      heightScale: 0.96,
      hasCap: false,
      ax: 24,
      az: 24,
      bx: -24,
      bz: 24,
      walkSpeed: 1.32,
      partnerIndex: -1,
    },
    {
      zone: 'public_square',
      personality: 'chatty',
      femaleStyle: false,
      coatHex: 0x991b1b,
      pantsHex: 0x1e293b,
      skinHex: 0xe2b492,
      hairHex: 0x19100b,
      heightScale: 1.01,
      hasCap: true,
      ax: 228,
      az: -22,
      bx: 228,
      bz: -22,
      walkSpeed: 0,
      partnerIndex: 21,
    },
    {
      zone: 'public_square',
      personality: 'friendly',
      femaleStyle: true,
      coatHex: 0x047857,
      pantsHex: 0x1f2937,
      skinHex: 0xf1c2a0,
      hairHex: 0x2e1b12,
      heightScale: 0.95,
      hasCap: false,
      ax: 229.1,
      az: -22,
      bx: 229.1,
      bz: -22,
      walkSpeed: 0,
      partnerIndex: 20,
    },
  ];

  const peds: PedRig[] = blueprints.map((bp, idx) => {
    const pRoot = new THREE.Group();
    const startY = getSurfaceElevation(bp.ax, bp.az) + 0.14;
    pRoot.position.set(bp.ax, startY, bp.az);
    pRoot.scale.setScalar(bp.heightScale);

    const coatMat = trackMat(
      new THREE.MeshStandardMaterial({ color: bp.coatHex, roughness: 0.6, metalness: 0.08 }),
    );
    const pantsMat = trackMat(
      new THREE.MeshStandardMaterial({ color: bp.pantsHex, roughness: 0.78 }),
    );
    const skinMat = trackMat(
      new THREE.MeshStandardMaterial({ color: bp.skinHex, roughness: 0.58 }),
    );
    const hairMat = trackMat(
      new THREE.MeshStandardMaterial({ color: bp.hairHex, roughness: 0.65 }),
    );

    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.015;
    pRoot.add(shadow);

    const pelvis = new THREE.Group();
    pelvis.position.set(0, 0.88, 0);
    pRoot.add(pelvis);

    if (bp.femaleStyle) {
      const skirt = new THREE.Mesh(skirtGeo, pantsMat);
      skirt.position.y = -0.1;
      skirt.castShadow = true;
      pelvis.add(skirt);
    }

    const buildLeg = (side: -1 | 1) => {
      const hip = new THREE.Group();
      hip.position.set(side * 0.095, -0.04, 0);
      const legMat = bp.femaleStyle ? skinMat : pantsMat;
      const thigh = new THREE.Mesh(thighGeo, legMat);
      thigh.castShadow = true;
      hip.add(thigh);

      const knee = new THREE.Group();
      knee.position.set(0, -0.4, 0);
      hip.add(knee);

      const calf = new THREE.Mesh(calfGeo, legMat);
      calf.castShadow = true;
      knee.add(calf);

      const shoe = new THREE.Mesh(shoeGeo, shoeMat);
      shoe.position.set(0, -0.4, 0.04);
      shoe.castShadow = true;
      knee.add(shoe);

      pelvis.add(hip);
      return { hip, knee };
    };
    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    const torso = new THREE.Group();
    torso.position.set(0, 0.06, 0);
    pelvis.add(torso);

    const chest = new THREE.Mesh(torsoGeo, coatMat);
    chest.position.y = 0.25;
    chest.scale.set(bp.femaleStyle ? 1.0 : 1.14, 1, bp.femaleStyle ? 0.74 : 0.78);
    chest.castShadow = true;
    torso.add(chest);

    const buildArm = (side: -1 | 1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * (bp.femaleStyle ? 0.2 : 0.23), 0.45, 0);
      const upper = new THREE.Mesh(upperArmGeo, coatMat);
      upper.castShadow = true;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.26, 0);
      shoulder.add(elbow);

      const fore = new THREE.Mesh(foreArmGeo, bp.femaleStyle ? skinMat : coatMat);
      fore.castShadow = true;
      elbow.add(fore);

      const hand = new THREE.Mesh(handGeo, skinMat);
      hand.position.set(0, -0.25, 0);
      elbow.add(hand);

      torso.add(shoulder);
      return { shoulder, elbow };
    };
    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    const neck = new THREE.Mesh(neckGeo, skinMat);
    neck.position.set(0, 0.52, 0);
    torso.add(neck);

    const head = new THREE.Group();
    head.position.set(0, 0.67, 0.01);
    torso.add(head);

    const headMesh = new THREE.Mesh(headGeo, skinMat);
    headMesh.scale.set(0.93, 1.08, 0.96);
    headMesh.castShadow = true;
    head.add(headMesh);

    const nose = new THREE.Mesh(noseGeo, skinMat);
    nose.position.set(0, -0.005, 0.13);
    head.add(nose);

    const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
    hairCap.position.set(0, 0.02, -0.01);
    hairCap.scale.set(0.95, 1.04, 1.0);
    head.add(hairCap);

    if (bp.femaleStyle) {
      const bun = new THREE.Mesh(bunGeo, hairMat);
      bun.position.set(0, 0.05, -0.145);
      head.add(bun);
    } else if (bp.hasCap) {
      const capTop = new THREE.Mesh(capTopGeo, capMat);
      capTop.position.set(0, 0.09, 0);
      const capVisor = new THREE.Mesh(capVisorGeo, capMat);
      capVisor.position.set(0, 0.07, 0.135);
      head.add(capTop, capVisor);
    }

    const buildEye = (side: -1 | 1) => {
      const eyeGroup = new THREE.Group();
      eyeGroup.position.set(side * 0.045, 0.024, 0.114);
      const sclera = new THREE.Mesh(scleraGeo, eyeWhiteMat);
      sclera.scale.set(1.1, 0.85, 0.6);
      eyeGroup.add(sclera);
      const iris = new THREE.Mesh(irisGeo, irisMat);
      iris.position.set(0, 0, 0.01);
      eyeGroup.add(iris);
      head.add(eyeGroup);
      return eyeGroup;
    };
    const leftEye = buildEye(-1);
    const rightEye = buildEye(1);

    const leftBrow = new THREE.Mesh(browGeo, hairMat);
    leftBrow.position.set(-0.045, 0.056, 0.12);
    head.add(leftBrow);

    const rightBrow = new THREE.Mesh(browGeo, hairMat);
    rightBrow.position.set(0.045, 0.056, 0.12);
    head.add(rightBrow);

    const mouth = new THREE.Mesh(mouthGeo, mouthMat);
    mouth.position.set(0, -0.055, 0.118);
    mouth.scale.set(1.25, 0.36, 0.55);
    head.add(mouth);

    root.add(pRoot);

    const initialRot =
      bp.walkSpeed > 0
        ? Math.atan2(bp.bx - bp.ax, bp.bz - bp.az)
        : bp.partnerIndex > idx
          ? Math.atan2(blueprints[bp.partnerIndex].ax - bp.ax, blueprints[bp.partnerIndex].az - bp.az)
          : bp.partnerIndex >= 0
            ? Math.atan2(blueprints[bp.partnerIndex].ax - bp.ax, blueprints[bp.partnerIndex].az - bp.az)
            : 0;
    pRoot.rotation.y = initialRot;

    return {
      id: idx,
      zone: bp.zone,
      personality: bp.personality,
      femaleStyle: bp.femaleStyle,
      root: pRoot,
      pelvis,
      torso,
      head,
      leftHip: leftLeg.hip,
      leftKnee: leftLeg.knee,
      rightHip: rightLeg.hip,
      rightKnee: rightLeg.knee,
      leftShoulder: leftArm.shoulder,
      leftElbow: leftArm.elbow,
      rightShoulder: rightArm.shoulder,
      rightElbow: rightArm.elbow,
      leftEye,
      rightEye,
      leftBrow,
      rightBrow,
      mouth,
      homeA: { x: bp.ax, z: bp.az },
      homeB: { x: bp.bx, z: bp.bz },
      targetForward: true,
      walkSpeed: bp.walkSpeed,
      x: bp.ax,
      z: bp.az,
      rotY: initialRot,
      walkCycle: idx * 0.9,
      phaseOffset: idx * 1.4,
      behavior: bp.walkSpeed > 0 ? 'walk' : 'chat',
      behaviorTimer: 0,
      dodgeVecX: 0,
      dodgeVecZ: 0,
      partnerIndex: bp.partnerIndex,
      cooldownSec: 0,
      blinkTimer: 1.5 + (idx % 5) * 0.6,
    };
  });

  let globalDialogueCooldown = 0;
  let admireCursor = 0;
  let dangerCursor = 0;
  let chatCursor = 0;

  const damp = THREE.MathUtils.damp;

  const normalizeAngleDiff = (a: number, b: number) => {
    let d = a - b;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  };

  return {
    root,
    getCount: () => peds.length,
    update(dt, elapsed, carX, carZ, carSpeedMps, carHeading, dialogueBusy) {
      globalDialogueCooldown = Math.max(0, globalDialogueCooldown - dt);
      let emitted: PedestrianInteractionEvent | null = null;
      const absSpeed = Math.abs(carSpeedMps);
      const carFwdX = -Math.sin(carHeading);
      const carFwdZ = -Math.cos(carHeading);

      for (let i = 0; i < peds.length; i++) {
        const p = peds[i];
        p.cooldownSec = Math.max(0, p.cooldownSec - dt);
        p.blinkTimer -= dt;
        let blinking = false;
        if (p.blinkTimer <= 0) {
          blinking = true;
          if (p.blinkTimer < -0.12) p.blinkTimer = 2.4 + (i % 4) * 0.65;
        }

        const dx = carX - p.x;
        const dz = carZ - p.z;
        const dist = Math.hypot(dx, dz);

        // Quick spatial cull for animations when far (>110m), still advance position cheaply
        if (dist > 110) {
          if (p.behavior === 'walk' && p.walkSpeed > 0) {
            const tx = p.targetForward ? p.homeB.x : p.homeA.x;
            const tz = p.targetForward ? p.homeB.z : p.homeA.z;
            const vx = tx - p.x;
            const vz = tz - p.z;
            const rem = Math.hypot(vx, vz);
            if (rem < 0.8) {
              p.targetForward = !p.targetForward;
            } else {
              p.x += (vx / rem) * p.walkSpeed * dt;
              p.z += (vz / rem) * p.walkSpeed * dt;
              p.root.position.set(p.x, getSurfaceElevation(p.x, p.z) + 0.14, p.z);
            }
          }
          continue;
        }

        // Danger check: fast car nearby or heading straight toward pedestrian
        const toPedDot = dist > 0.1 ? ((-dx) * carFwdX + (-dz) * carFwdZ) / dist : 0;
        const dangerousApproach =
          (dist < 13.5 && absSpeed > 13.5 && toPedDot > 0.45) ||
          (dist < 6.2 && absSpeed > 5.5);

        if (dangerousApproach && p.behavior !== 'dodge_danger') {
          p.behavior = 'dodge_danger';
          p.behaviorTimer = 2.6;
          // Jump sideways away from car vector
          const inv = dist > 0.1 ? 1 / dist : 1;
          p.dodgeVecX = -dx * inv;
          p.dodgeVecZ = -dz * inv;
          if (p.cooldownSec <= 0 && globalDialogueCooldown <= 0 && !dialogueBusy && !emitted) {
            const line = DANGER_POOL[dangerCursor % DANGER_POOL.length];
            dangerCursor++;
            p.cooldownSec = 14;
            globalDialogueCooldown = 6.5;
            emitted = { kind: 'danger', clipId: line.clipId, caption: line.caption, zone: p.zone };
          }
        } else if (
          p.behavior !== 'dodge_danger' &&
          p.behavior !== 'wave_admire' &&
          p.cooldownSec <= 0 &&
          dist < 12.0 &&
          absSpeed < 9.5 &&
          absSpeed > 0.6 &&
          (p.personality === 'car_enthusiast' || p.personality === 'friendly')
        ) {
          // Admire & wave at player's BMW/supercar!
          p.behavior = 'wave_admire';
          p.behaviorTimer = 3.2;
          if (globalDialogueCooldown <= 0 && !dialogueBusy && !emitted) {
            const line = ADMIRE_POOL[admireCursor % ADMIRE_POOL.length];
            admireCursor++;
            p.cooldownSec = 22;
            globalDialogueCooldown = 8.0;
            emitted = { kind: 'admire', clipId: line.clipId, caption: line.caption, zone: p.zone };
          } else {
            p.cooldownSec = 10;
          }
        } else if (
          p.behavior === 'chat' &&
          p.partnerIndex >= 0 &&
          dist < 10.0 &&
          absSpeed < 1.2 &&
          p.cooldownSec <= 0 &&
          globalDialogueCooldown <= 0 &&
          !dialogueBusy &&
          !emitted
        ) {
          const line = CHAT_POOL[chatCursor % CHAT_POOL.length];
          chatCursor++;
          p.cooldownSec = 24;
          globalDialogueCooldown = 9.0;
          emitted = { kind: 'chat', clipId: line.clipId, caption: line.caption, zone: p.zone };
        }

        // Update Behavior State Machine & Kinematics
        const yawToCar = Math.atan2(dx, dz);
        const t = elapsed + p.phaseOffset;

        if (p.behavior === 'dodge_danger') {
          p.behaviorTimer -= dt;
          p.x += p.dodgeVecX * 3.1 * dt;
          p.z += p.dodgeVecZ * 3.1 * dt;

          const dodgeYaw = Math.atan2(p.dodgeVecX, p.dodgeVecZ);
          p.rotY += normalizeAngleDiff(dodgeYaw, p.rotY) * Math.min(1, 10 * dt);
          p.walkCycle += dt * 11.5;
          const s = Math.sin(p.walkCycle);
          p.pelvis.position.y = 0.88 + Math.abs(Math.cos(p.walkCycle)) * 0.05;
          p.leftHip.rotation.x = s * 0.58;
          p.rightHip.rotation.x = -s * 0.58;
          p.leftKnee.rotation.x = Math.max(0, -Math.cos(p.walkCycle)) * 0.72;
          p.rightKnee.rotation.x = Math.max(0, Math.cos(p.walkCycle)) * 0.72;

          // Hands raised defensively + startled eyebrows/mouth
          p.leftShoulder.rotation.x = damp(p.leftShoulder.rotation.x, -2.1, 14, dt);
          p.rightShoulder.rotation.x = damp(p.rightShoulder.rotation.x, -2.1, 14, dt);
          p.leftShoulder.rotation.z = damp(p.leftShoulder.rotation.z, -0.38, 12, dt);
          p.rightShoulder.rotation.z = damp(p.rightShoulder.rotation.z, 0.38, 12, dt);
          p.leftElbow.rotation.x = damp(p.leftElbow.rotation.x, -0.7, 12, dt);
          p.rightElbow.rotation.x = damp(p.rightElbow.rotation.x, -0.7, 12, dt);

          p.head.rotation.y = damp(p.head.rotation.y, normalizeAngleDiff(yawToCar, p.rotY) * 0.6, 10, dt);
          p.leftBrow.rotation.z = damp(p.leftBrow.rotation.z, -0.35, 14, dt);
          p.rightBrow.rotation.z = damp(p.rightBrow.rotation.z, 0.35, 14, dt);
          p.leftEye.scale.y = 1.3;
          p.rightEye.scale.y = 1.3;
          p.mouth.scale.set(1.2, 0.75 + Math.abs(Math.sin(t * 18)) * 0.6, 0.65);

          if (p.behaviorTimer <= 0) {
            p.behavior = p.walkSpeed > 0 ? 'walk' : 'chat';
          }
        } else if (p.behavior === 'wave_admire') {
          p.behaviorTimer -= dt;
          p.rotY += normalizeAngleDiff(yawToCar, p.rotY) * Math.min(1, 7 * dt);
          p.pelvis.position.y = damp(p.pelvis.position.y, 0.88, 8, dt);
          p.torso.rotation.x = damp(p.torso.rotation.x, -0.04, 8, dt);
          p.leftHip.rotation.x = damp(p.leftHip.rotation.x, 0, 8, dt);
          p.rightHip.rotation.x = damp(p.rightHip.rotation.x, 0, 8, dt);
          p.leftKnee.rotation.x = damp(p.leftKnee.rotation.x, 0, 8, dt);
          p.rightKnee.rotation.x = damp(p.rightKnee.rotation.x, 0, 8, dt);

          // Friendly raised-arm wave!
          p.rightShoulder.rotation.x = damp(p.rightShoulder.rotation.x, -2.35, 10, dt);
          p.rightShoulder.rotation.z = damp(p.rightShoulder.rotation.z, 0.35 + Math.sin(t * 11) * 0.32, 12, dt);
          p.rightElbow.rotation.x = damp(p.rightElbow.rotation.x, -0.55 + Math.cos(t * 11) * 0.25, 12, dt);
          p.leftShoulder.rotation.x = damp(p.leftShoulder.rotation.x, 0.06, 8, dt);
          p.leftShoulder.rotation.z = damp(p.leftShoulder.rotation.z, -0.08, 8, dt);
          p.leftElbow.rotation.x = damp(p.leftElbow.rotation.x, -0.25, 8, dt);

          // Happy smile & animated mouth
          p.head.rotation.y = damp(p.head.rotation.y, 0, 8, dt);
          p.head.rotation.z = damp(p.head.rotation.z, 0.08 * Math.sin(t * 3), 8, dt);
          p.leftBrow.rotation.z = damp(p.leftBrow.rotation.z, 0.18, 10, dt);
          p.rightBrow.rotation.z = damp(p.rightBrow.rotation.z, -0.18, 10, dt);
          p.leftEye.scale.y = blinking ? 0.1 : 0.92;
          p.rightEye.scale.y = blinking ? 0.1 : 0.92;
          p.mouth.scale.set(1.38, 0.5 + Math.abs(Math.sin(t * 15)) * 0.65, 0.62);

          if (p.behaviorTimer <= 0) {
            p.behavior = p.walkSpeed > 0 ? 'walk' : 'chat';
          }
        } else if (p.behavior === 'chat') {
          // Animated partner conversation
          if (p.partnerIndex >= 0 && peds[p.partnerIndex]) {
            const partner = peds[p.partnerIndex];
            const partnerYaw = Math.atan2(partner.x - p.x, partner.z - p.z);
            p.rotY += normalizeAngleDiff(partnerYaw, p.rotY) * Math.min(1, 5 * dt);
          }
          p.pelvis.position.y = damp(p.pelvis.position.y, 0.88 + Math.sin(t * 2.2) * 0.008, 6, dt);
          p.torso.rotation.x = damp(p.torso.rotation.x, Math.sin(t * 1.8) * 0.04, 6, dt);
          p.leftHip.rotation.x = damp(p.leftHip.rotation.x, 0, 6, dt);
          p.rightHip.rotation.x = damp(p.rightHip.rotation.x, 0, 6, dt);
          p.leftKnee.rotation.x = damp(p.leftKnee.rotation.x, 0, 6, dt);
          p.rightKnee.rotation.x = damp(p.rightKnee.rotation.x, 0, 6, dt);

          const isTalkingTurn = Math.sin(t * 0.9) > 0;
          p.rightShoulder.rotation.x = damp(p.rightShoulder.rotation.x, isTalkingTurn ? -0.45 + Math.sin(t * 4) * 0.18 : 0.04, 6, dt);
          p.rightShoulder.rotation.z = damp(p.rightShoulder.rotation.z, 0.08, 6, dt);
          p.rightElbow.rotation.x = damp(p.rightElbow.rotation.x, isTalkingTurn ? -0.95 : -0.35, 6, dt);
          p.leftShoulder.rotation.x = damp(p.leftShoulder.rotation.x, 0.04, 6, dt);
          p.leftShoulder.rotation.z = damp(p.leftShoulder.rotation.z, -0.06, 6, dt);
          p.leftElbow.rotation.x = damp(p.leftElbow.rotation.x, -0.35, 6, dt);

          p.head.rotation.y = damp(p.head.rotation.y, dist < 14 ? normalizeAngleDiff(yawToCar, p.rotY) * 0.35 : Math.sin(t * 1.4) * 0.14, 5, dt);
          p.head.rotation.z = damp(p.head.rotation.z, Math.sin(t * 2.1) * 0.06, 6, dt);
          p.leftBrow.rotation.z = damp(p.leftBrow.rotation.z, 0.08, 8, dt);
          p.rightBrow.rotation.z = damp(p.rightBrow.rotation.z, -0.08, 8, dt);
          p.leftEye.scale.y = blinking ? 0.1 : 0.94;
          p.rightEye.scale.y = blinking ? 0.1 : 0.94;
          p.mouth.scale.set(1.22, isTalkingTurn ? 0.38 + Math.abs(Math.sin(t * 13)) * 0.45 : 0.34, 0.55);
        } else {
          // Natural independent sidewalk walk
          const tx = p.targetForward ? p.homeB.x : p.homeA.x;
          const tz = p.targetForward ? p.homeB.z : p.homeA.z;
          const vx = tx - p.x;
          const vz = tz - p.z;
          const rem = Math.hypot(vx, vz);
          if (rem < 0.8) {
            p.targetForward = !p.targetForward;
          } else {
            const nx = vx / rem;
            const nz = vz / rem;
            p.x += nx * p.walkSpeed * dt;
            p.z += nz * p.walkSpeed * dt;
            const targetYaw = Math.atan2(nx, nz);
            p.rotY += normalizeAngleDiff(targetYaw, p.rotY) * Math.min(1, 7 * dt);
          }

          p.walkCycle += dt * (p.walkSpeed * 5.2);
          const s = Math.sin(p.walkCycle);
          p.pelvis.position.y = 0.88 + Math.abs(Math.cos(p.walkCycle)) * 0.036;
          p.pelvis.rotation.z = s * 0.04;
          p.torso.rotation.x = 0.04;
          p.torso.rotation.y = -s * 0.06;

          p.leftHip.rotation.x = s * 0.44;
          p.rightHip.rotation.x = -s * 0.44;
          p.leftKnee.rotation.x = Math.max(0, -Math.cos(p.walkCycle)) * 0.56;
          p.rightKnee.rotation.x = Math.max(0, Math.cos(p.walkCycle)) * 0.56;

          p.leftShoulder.rotation.x = -s * 0.34;
          p.rightShoulder.rotation.x = s * 0.34;
          p.leftShoulder.rotation.z = damp(p.leftShoulder.rotation.z, -0.06, 6, dt);
          p.rightShoulder.rotation.z = damp(p.rightShoulder.rotation.z, 0.06, 6, dt);
          p.leftElbow.rotation.x = -0.22;
          p.rightElbow.rotation.x = -0.22;

          const headLook = dist < 16 ? THREE.MathUtils.clamp(normalizeAngleDiff(yawToCar, p.rotY), -0.65, 0.65) : 0;
          p.head.rotation.y = damp(p.head.rotation.y, headLook, 5, dt);
          p.head.rotation.z = damp(p.head.rotation.z, 0, 6, dt);
          p.leftBrow.rotation.z = damp(p.leftBrow.rotation.z, 0.05, 8, dt);
          p.rightBrow.rotation.z = damp(p.rightBrow.rotation.z, -0.05, 8, dt);
          p.leftEye.scale.y = blinking ? 0.1 : 0.92;
          p.rightEye.scale.y = blinking ? 0.1 : 0.92;
          p.mouth.scale.set(1.2, 0.32, 0.55);
        }

        const groundY = getSurfaceElevation(p.x, p.z) + 0.14;
        p.root.position.set(p.x, groundY, p.z);
        p.root.rotation.y = p.rotY;
      }

      return emitted;
    },
    reset() {
      globalDialogueCooldown = 0;
      peds.forEach((p, idx) => {
        const bp = blueprints[idx];
        p.x = bp.ax;
        p.z = bp.az;
        p.targetForward = true;
        p.behavior = bp.walkSpeed > 0 ? 'walk' : 'chat';
        p.behaviorTimer = 0;
        p.cooldownSec = 0;
        p.root.position.set(p.x, getSurfaceElevation(p.x, p.z) + 0.14, p.z);
      });
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
