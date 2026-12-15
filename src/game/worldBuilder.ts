import * as THREE from 'three';
import {
  createAsphaltTexture,
  createBuildingFacadeTexture,
  createDistrictSignTexture,
  createFuelStationSignTexture,
  createGrassTerrainTexture,
  createParkingLotTexture,
  createPlazaStoneTexture,
  createSpeedLimitSignTexture,
  createWaterTexture,
} from './textures';
import {
  AABBCollider,
  BuildingMapDef,
  CircleCollider,
  GasStationDef,
  GpsDestination,
  ParkingZoneDef,
  RoadSegmentDef,
  SpeedCameraDef,
  WorldMapData,
} from './types';

export interface NitroGateObject {
  id: number;
  x: number;
  z: number;
  radius: number;
  cooldown: number;
  diamond: THREE.Mesh;
  ring: THREE.Mesh;
}

export interface ParkingZoneVisual {
  def: ParkingZoneDef;
  borderMat: THREE.MeshBasicMaterial;
  beacon: THREE.Mesh;
}

export interface SpeedCameraVisual {
  def: SpeedCameraDef;
  flashMesh: THREE.Mesh;
  flashMat: THREE.MeshBasicMaterial;
  flashTimer: number;
}

export interface ShowroomStage {
  group: THREE.Group;
  turntable: THREE.Group;
  dispose: () => void;
}

export interface OpenWorldResult {
  group: THREE.Group;
  aabbColliders: AABBCollider[];
  circleColliders: CircleCollider[];
  nitroGates: NitroGateObject[];
  gasStations: GasStationDef[];
  speedCameras: SpeedCameraVisual[];
  parkingZones: ParkingZoneVisual[];
  mapData: WorldMapData;
  updateGates: (dt: number, elapsed: number) => void;
  setAtmosphere: (nightFactor: number, wetness: number) => void;
  dispose: () => void;
}

const BRIDGE_ROAD_XS = [-480, -240, 0, 240, 480];
const NON_BRIDGE_NS_XS = [-360, -120, 120, 360];
const CANAL_Z = 300;
const CANAL_HALF_SPAN = 42;
const BRIDGE_PEAK_Y = 2.6;

export function getDistrictName(x: number, z: number): string {
  if (z < -430) return 'Dağ Yolu · Mountain Pass';
  if (z > 328) return 'Sənaye və Liman · Harbor District';
  if (x < -250) return 'Qərb Park və Bulvar · West Parkland';
  if (x > 250) return 'Şərq İş Mərkəzi · East Financial';
  if (z < -240) return 'Şimal Yaşayış · North District';
  return 'Mərkəzi Meydan · Downtown';
}

export function getSurfaceElevation(x: number, z: number): number {
  // 1. Functional Canal Bridges along the 5 main N-S boulevards at z = 258..342
  if (z > CANAL_Z - CANAL_HALF_SPAN && z < CANAL_Z + CANAL_HALF_SPAN) {
    for (let i = 0; i < BRIDGE_ROAD_XS.length; i++) {
      if (Math.abs(x - BRIDGE_ROAD_XS[i]) <= 13.5) {
        const t = (z - CANAL_Z) / CANAL_HALF_SPAN;
        return BRIDGE_PEAK_Y * (0.5 + 0.5 * Math.cos(t * Math.PI));
      }
    }
  }

  // 2. Northern Mountain Scenic Pass along z = -565 (x in -440..440)
  if (z < -515 && z > -605 && Math.abs(x) < 440) {
    const zBlend = 0.5 + 0.5 * Math.cos(((z + 565) / 48) * Math.PI);
    const xBlend = Math.min(1, Math.max(0, 1 - Math.pow(Math.abs(x) / 440, 2)));
    const hillWave = 0.65 + 0.35 * Math.cos((x / 180) * Math.PI);
    return Math.max(0, 5.2 * zBlend * xBlend * hillWave);
  }

  return 0;
}

export function buildShowroomStage(): ShowroomStage {
  const group = new THREE.Group();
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

  // Glossy dark concrete studio floor
  const floorMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0b0f18,
      metalness: 0.45,
      roughness: 0.22,
      envMapIntensity: 1.2,
    }),
  );
  const floorGeo = trackGeo(new THREE.CircleGeometry(28, 48));
  floorGeo.rotateX(-Math.PI / 2);
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.receiveShadow = true;
  group.add(floor);

  // Subtle architectural studio wall enclosure
  const wallMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.72,
      metalness: 0.25,
      side: THREE.BackSide,
    }),
  );
  const domeGeo = trackGeo(new THREE.CylinderGeometry(27, 27, 14, 36, 1, true));
  const dome = new THREE.Mesh(domeGeo, wallMat);
  dome.position.y = 7;
  group.add(dome);

  // Overhead linear studio softboxes
  const softboxMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xe2e8f0 }),
  );
  const stripGeo = trackGeo(new THREE.BoxGeometry(1.1, 0.08, 10.5));
  [-3.2, 0, 3.2].forEach((sx) => {
    const strip = new THREE.Mesh(stripGeo, softboxMat);
    strip.position.set(sx, 6.2, 0);
    group.add(strip);
  });

  // Rotating Turntable Platform
  const turntable = new THREE.Group();
  group.add(turntable);

  const deckMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x161c28,
      metalness: 0.6,
      roughness: 0.16,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
    }),
  );
  const deckGeo = trackGeo(new THREE.CylinderGeometry(3.45, 3.65, 0.16, 48));
  const deck = new THREE.Mesh(deckGeo, deckMat);
  deck.position.y = 0.08;
  deck.receiveShadow = true;
  turntable.add(deck);

  const rimGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    }),
  );
  const rimGeo = trackGeo(new THREE.TorusGeometry(3.52, 0.035, 10, 56));
  rimGeo.rotateX(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, rimGlowMat);
  rim.position.y = 0.15;
  turntable.add(rim);

  // Showroom Studio Spot & Rim Lights
  const keyLight = new THREE.SpotLight(0xfff7ed, 4.2, 26, Math.PI / 4, 0.5, 1.0);
  keyLight.position.set(5.5, 7.5, 5.5);
  keyLight.target.position.set(0, 0.7, 0);
  group.add(keyLight, keyLight.target);

  const rimLight = new THREE.SpotLight(0xbae6fd, 3.0, 24, Math.PI / 4, 0.6, 1.0);
  rimLight.position.set(-6.0, 4.5, -5.5);
  rimLight.target.position.set(0, 0.7, 0);
  group.add(rimLight, rimLight.target);

  group.visible = false;

  return {
    group,
    turntable,
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}

export function buildOpenWorld(maxAnisotropy: number): OpenWorldResult {
  const group = new THREE.Group();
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

  const aabbColliders: AABBCollider[] = [];
  const circleColliders: CircleCollider[] = [];
  const roadDefs: RoadSegmentDef[] = [];
  const buildingDefs: BuildingMapDef[] = [];

  const worldHalfSize = 680; // >4x area vs original 330

  // 1. Vast Valley Terrain (2600 x 2600m)
  const grassTex = trackTex(createGrassTerrainTexture(maxAnisotropy));
  const groundMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: grassTex,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );
  const groundGeo = trackGeo(new THREE.PlaneGeometry(2600, 2600));
  groundGeo.rotateX(-Math.PI / 2);
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.receiveShadow = true;
  group.add(ground);

  // 2. Road Network (Inner core + Outer Districts + Ring Express Highway)
  const asphaltTexBase = trackTex(createAsphaltTexture(maxAnisotropy));
  const roadMatCache = new Map<number, THREE.MeshStandardMaterial>();
  const roadMaterials: THREE.MeshStandardMaterial[] = [];

  const getRoadMat = (length: number): THREE.MeshStandardMaterial => {
    const repeatY = Math.max(1, Math.round(length / 24));
    let mat = roadMatCache.get(repeatY);
    if (!mat) {
      const tex = trackTex(asphaltTexBase.clone());
      tex.needsUpdate = true;
      tex.repeat.set(1, repeatY);
      mat = trackMat(
        new THREE.MeshStandardMaterial({
          map: tex,
          roughness: 0.82,
          metalness: 0.05,
          envMapIntensity: 1.0,
          polygonOffset: true,
          polygonOffsetFactor: -1,
          polygonOffsetUnits: -1,
        }),
      );
      roadMatCache.set(repeatY, mat);
      roadMaterials.push(mat);
    }
    return mat;
  };

  const addRoadSegment = (
    x: number,
    z: number,
    width: number,
    length: number,
    rotY = 0,
    yOffset = 0.03,
  ) => {
    const mat = getRoadMat(length);
    const geo = trackGeo(new THREE.PlaneGeometry(width, length));
    geo.rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, yOffset, z);
    mesh.rotation.y = rotY;
    mesh.receiveShadow = true;
    group.add(mesh);
    roadDefs.push({ x, z, width, length, rotY });
  };

  // Outer Express Ring Highway at +-565m (24m wide, 1154m long)
  addRoadSegment(0, 565, 24, 1154, Math.PI / 2, 0.028);
  addRoadSegment(-565, 0, 24, 1154, 0, 0.03);
  addRoadSegment(565, 0, 24, 1154, 0, 0.03);
  // North Mountain Scenic Pass (z = -565): ends flat at +-440..565, solid embankment underneath
  addRoadSegment(-508, -565, 24, 140, Math.PI / 2, 0.028);
  addRoadSegment(508, -565, 24, 140, Math.PI / 2, 0.028);
  const ridgeSegs = 28;
  const ridgeMat = getRoadMat(880);
  const ridgeWidth = 24;
  const ridgePositions: number[] = [];
  const ridgeUvs: number[] = [];
  const ridgeIndices: number[] = [];
  const skirtMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88, metalness: 0.06 }),
  );
  const skirtPositions: number[] = [];
  const skirtIndices: number[] = [];

  for (let i = 0; i <= ridgeSegs; i++) {
    const rx = -440 + (880 * i) / ridgeSegs;
    const ry = getSurfaceElevation(rx, -565) + 0.04;
    ridgePositions.push(rx, ry, -565 - ridgeWidth / 2);
    ridgePositions.push(rx, ry, -565 + ridgeWidth / 2);
    ridgeUvs.push(0, i * 1.4, 1, i * 1.4);

    // Grounded stone embankment walls on both North & South edges of mountain pass
    skirtPositions.push(
      rx, ry, -565 - ridgeWidth / 2,
      rx, -0.2, -565 - ridgeWidth / 2 - 2.4,
      rx, ry, -565 + ridgeWidth / 2,
      rx, -0.2, -565 + ridgeWidth / 2 + 2.4,
    );

    if (i < ridgeSegs) {
      const base = i * 2;
      ridgeIndices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
      const sb = i * 4;
      // North face (facing -Z) & South face (facing +Z)
      skirtIndices.push(sb, sb + 4, sb + 1, sb + 1, sb + 4, sb + 5);
      skirtIndices.push(sb + 2, sb + 3, sb + 6, sb + 3, sb + 7, sb + 6);
    }
  }
  const ridgeGeo = trackGeo(new THREE.BufferGeometry());
  ridgeGeo.setAttribute('position', new THREE.Float32BufferAttribute(ridgePositions, 3));
  ridgeGeo.setAttribute('uv', new THREE.Float32BufferAttribute(ridgeUvs, 2));
  ridgeGeo.setIndex(ridgeIndices);
  ridgeGeo.computeVertexNormals();
  const ridgeRoad = new THREE.Mesh(ridgeGeo, ridgeMat);
  ridgeRoad.receiveShadow = true;
  group.add(ridgeRoad);

  const skirtGeo = trackGeo(new THREE.BufferGeometry());
  skirtGeo.setAttribute('position', new THREE.Float32BufferAttribute(skirtPositions, 3));
  skirtGeo.setIndex(skirtIndices);
  skirtGeo.computeVertexNormals();
  const skirtMesh = new THREE.Mesh(skirtGeo, skirtMat);
  skirtMesh.receiveShadow = true;
  group.add(skirtMesh);
  roadDefs.push({ x: 0, z: -565, width: 24, length: 880, rotY: Math.PI / 2 });

  // Secondary E-W Avenues at +-480, +-360, +-240, +-120, 0
  [-480, -360, -240, -120, 0, 120, 240, 360, 480].forEach((rz, idx) => {
    const w = rz === 0 || Math.abs(rz) === 240 || Math.abs(rz) === 480 ? 20 : 18;
    addRoadSegment(0, rz, w, 1140, Math.PI / 2, 0.032 + (idx % 3) * 0.002);
  });

  // Main N-S Boulevards crossing the 5 functional Canal Bridges (z = 258..342)
  BRIDGE_ROAD_XS.forEach((rx, idx) => {
    const w = rx === 0 || Math.abs(rx) === 240 || Math.abs(rx) === 480 ? 20 : 18;
    const yOff = 0.036 + (idx % 3) * 0.002;
    addRoadSegment(rx, -153.5, w, 823, 0, yOff);
    addRoadSegment(rx, 453.5, w, 223, 0, yOff);
  });

  // Intermediate N-S Avenues connecting cleanly to North Bank (z = 240) and South Bank (z = 360)
  NON_BRIDGE_NS_XS.forEach((rx, idx) => {
    const yOff = 0.035 + (idx % 3) * 0.002;
    addRoadSegment(rx, -162.5, 18, 805, 0, yOff); // z = -565..240
    addRoadSegment(rx, 462.5, 18, 205, 0, yOff);  // z = 360..565
  });

  // 3. Caspian Scenic Canal (z = 280..320) & 5 Grounded Functional Bridges (zero floating arches)
  const waterTex = trackTex(createWaterTexture(maxAnisotropy));
  const waterMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      map: waterTex,
      color: 0x0c749b,
      roughness: 0.14,
      metalness: 0.25,
      clearcoat: 0.9,
      envMapIntensity: 1.5,
    }),
  );
  const canalGeo = trackGeo(new THREE.PlaneGeometry(1260, 44));
  canalGeo.rotateX(-Math.PI / 2);
  const canalMesh = new THREE.Mesh(canalGeo, waterMat);
  canalMesh.position.set(0, -0.35, CANAL_Z);
  canalMesh.receiveShadow = true;
  group.add(canalMesh);

  const bridgeConcreteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65, metalness: 0.12 }),
  );
  const bridgeSteelMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.4, metalness: 0.68 }),
  );
  const bridgeDeckMat = getRoadMat(84);

  BRIDGE_ROAD_XS.forEach((bx) => {
    const bw = 20;
    const segs = 16;
    const pos: number[] = [];
    const uvs: number[] = [];
    const idxs: number[] = [];
    const underPos: number[] = [];
    const underIdxs: number[] = [];

    for (let i = 0; i <= segs; i++) {
      const t = -1 + (2 * i) / segs;
      const z = CANAL_Z + t * CANAL_HALF_SPAN;
      const y = getSurfaceElevation(bx, z) + 0.04;
      pos.push(bx - bw / 2, y, z);
      pos.push(bx + bw / 2, y, z);
      uvs.push(0, i * 0.25, 1, i * 0.25);

      // Solid concrete deck thickness & grounded stone embankment sides
      const yBase = Math.max(-0.5, y - 0.65);
      underPos.push(
        bx - bw / 2 - 0.6, y + 0.6, z,
        bx - bw / 2 - 0.6, yBase, z,
        bx + bw / 2 + 0.6, y + 0.6, z,
        bx + bw / 2 + 0.6, yBase, z,
      );

      if (i < segs) {
        const b = i * 2;
        idxs.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
        const ub = i * 4;
        underIdxs.push(ub, ub + 4, ub + 1, ub + 1, ub + 4, ub + 5);
        underIdxs.push(ub + 2, ub + 3, ub + 6, ub + 3, ub + 7, ub + 6);
      }
    }
    const deckGeo = trackGeo(new THREE.BufferGeometry());
    deckGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    deckGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    deckGeo.setIndex(idxs);
    deckGeo.computeVertexNormals();
    const deckMesh = new THREE.Mesh(deckGeo, bridgeDeckMat);
    deckMesh.receiveShadow = true;
    group.add(deckMesh);

    const parapetGeo = trackGeo(new THREE.BufferGeometry());
    parapetGeo.setAttribute('position', new THREE.Float32BufferAttribute(underPos, 3));
    parapetGeo.setIndex(underIdxs);
    parapetGeo.computeVertexNormals();
    const parapetMesh = new THREE.Mesh(parapetGeo, bridgeConcreteMat);
    parapetMesh.castShadow = true;
    parapetMesh.receiveShadow = true;
    group.add(parapetMesh);

    // Grounded Concrete Piers in the Canal Water supporting every bridge span
    [-16, 16].forEach((pierDz) => {
      const pier = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(bw + 1.4, 3.6, 2.4)),
        bridgeConcreteMat,
      );
      pier.position.set(bx, 0.25, CANAL_Z + pierDz);
      pier.castShadow = true;
      pier.receiveShadow = true;
      group.add(pier);
    });

    // Side steel safety rails & collision walls keeping vehicles safely on bridge
    [-bw / 2 - 0.35, bw / 2 + 0.35].forEach((sideX) => {
      const railCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(bx + sideX, 0.95, CANAL_Z - CANAL_HALF_SPAN),
        new THREE.Vector3(bx + sideX, BRIDGE_PEAK_Y + 0.95, CANAL_Z),
        new THREE.Vector3(bx + sideX, 0.95, CANAL_Z + CANAL_HALF_SPAN),
      ]);
      group.add(
        new THREE.Mesh(
          trackGeo(new THREE.TubeGeometry(railCurve, 16, 0.14, 6, false)),
          bridgeSteelMat,
        ),
      );
      aabbColliders.push({
        minX: bx + sideX - 0.65,
        maxX: bx + sideX + 0.65,
        minZ: CANAL_Z - 34,
        maxZ: CANAL_Z + 34,
      });
    });

    roadDefs.push({ x: bx, z: CANAL_Z, width: bw, length: CANAL_HALF_SPAN * 2, rotY: 0 });
  });

  // Canal bank guardrails cleanly spanning between the 5 bridges
  const bankRailMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xdbe2ea, metalness: 0.65, roughness: 0.35 }),
  );
  for (let i = 0; i < BRIDGE_ROAD_XS.length - 1; i++) {
    const x0 = BRIDGE_ROAD_XS[i] + 12;
    const x1 = BRIDGE_ROAD_XS[i + 1] - 12;
    const span = x1 - x0;
    const midX = (x0 + x1) * 0.5;
    [CANAL_Z - 24, CANAL_Z + 24].forEach((bz) => {
      const r = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(span, 0.85, 0.45)), bankRailMat);
      r.position.set(midX, 0.42, bz);
      group.add(r);
      aabbColliders.push({
        minX: x0,
        maxX: x1,
        minZ: bz - 0.6,
        maxZ: bz + 0.6,
      });
    });
  }

  // 4. Four Architectural Roundabouts (All monuments firmly grounded on base plinths)
  const plazaTex = trackTex(createPlazaStoneTexture(maxAnisotropy));
  const plazaMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: plazaTex,
      roughness: 0.78,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );
  const islandMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.55, metalness: 0.1 }),
  );
  const monumentGoldMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.25, metalness: 0.85 }),
  );

  const roundabouts: { x: number; z: number; radius: number }[] = [
    { x: 0, z: 0, radius: 36 },
    { x: 360, z: -360, radius: 32 },
    { x: -360, z: 360, radius: 32 },
    { x: 360, z: 360, radius: 32 },
  ];

  roundabouts.forEach((rb, idx) => {
    const discGeo = trackGeo(new THREE.CircleGeometry(rb.radius, 40));
    discGeo.rotateX(-Math.PI / 2);
    const disc = new THREE.Mesh(discGeo, plazaMat);
    disc.position.set(rb.x, 0.05, rb.z);
    disc.receiveShadow = true;
    group.add(disc);

    const baseGeo = trackGeo(new THREE.CylinderGeometry(8.2, 9.0, 0.7, 28));
    const base = new THREE.Mesh(baseGeo, islandMat);
    base.position.set(rb.x, 0.35, rb.z);
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const plinth = new THREE.Mesh(
      trackGeo(new THREE.CylinderGeometry(3.0, 4.2, 2.4, 8)),
      islandMat,
    );
    plinth.position.set(rb.x, 1.8, rb.z);
    plinth.castShadow = true;
    group.add(plinth);

    if (idx === 0) {
      const spire = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(1.8, 13.5, 4)),
        monumentGoldMat,
      );
      spire.position.set(rb.x, 9.75, rb.z);
      spire.rotation.y = Math.PI / 4;
      spire.castShadow = true;
      group.add(spire);
    } else {
      // Grounded stepped architectural obelisk seated flush on plinth top (y = 3.0)
      const shaft = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(1.1, 1.85, 6.2, 8)),
        idx === 1 ? monumentGoldMat : bridgeSteelMat,
      );
      shaft.position.set(rb.x, 6.1, rb.z);
      shaft.castShadow = true;
      group.add(shaft);
      const cap = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(1.25, 2.2, 8)),
        monumentGoldMat,
      );
      cap.position.set(rb.x, 10.3, rb.z);
      cap.castShadow = true;
      group.add(cap);
    }

    circleColliders.push({ x: rb.x, z: rb.z, radius: 9.0 });
  });

  // 5. Outer Guardrails at +-594m
  const railMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xdbe2ea, metalness: 0.65, roughness: 0.35 }),
  );
  const postMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.5, roughness: 0.5 }),
  );
  const railGeo = trackGeo(new THREE.BoxGeometry(1192, 0.45, 0.28));
  const railSideGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.45, 1192));

  [-594, 594].forEach((pos) => {
    const nRail = new THREE.Mesh(railGeo, railMat);
    nRail.position.set(0, 0.62, pos);
    group.add(nRail);
    const eRail = new THREE.Mesh(railSideGeo, railMat);
    eRail.position.set(pos, 0.62, 0);
    group.add(eRail);
  });

  const postGeo = trackGeo(new THREE.BoxGeometry(0.22, 0.85, 0.22));
  const postPositions: [number, number][] = [];
  for (let i = -590; i <= 590; i += 24) {
    postPositions.push([i, -594], [i, 594], [-594, i], [594, i]);
  }
  const postsInst = new THREE.InstancedMesh(postGeo, postMat, postPositions.length);
  const dummy = new THREE.Object3D();
  postPositions.forEach(([px, pz], idx) => {
    dummy.position.set(px, 0.425, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    postsInst.setMatrixAt(idx, dummy.matrix);
  });
  postsInst.instanceMatrix.needsUpdate = true;
  postsInst.computeBoundingSphere();
  group.add(postsInst);

  // 6. Preserved Sidewalk Promenades & Bench for Female & Male NPCs
  const sidewalkMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.85, metalness: 0.05 }),
  );
  const promenade = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.8, 0.16, 48)), sidewalkMat);
  promenade.position.set(14.6, 0.08, 50);
  promenade.receiveShadow = true;
  group.add(promenade);

  const westApron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.8, 0.16, 36)), sidewalkMat);
  westApron.position.set(-14.6, 0.08, 26);
  westApron.receiveShadow = true;
  group.add(westApron);

  const neApron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(8.8, 0.16, 34)), sidewalkMat);
  neApron.position.set(14.6, 0.08, -34);
  neApron.receiveShadow = true;
  group.add(neApron);

  const nwApron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(36, 0.16, 8.8)), sidewalkMat);
  nwApron.position.set(-36, 0.08, -14.6);
  nwApron.receiveShadow = true;
  group.add(nwApron);

  const benchWoodMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.78 }));
  const benchSeat = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 0.08, 2.2)), benchWoodMat);
  benchSeat.position.set(14.4, 0.62, 67);
  benchSeat.castShadow = true;
  group.add(benchSeat);
  const benchBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.08, 0.48, 2.2)), benchWoodMat);
  benchBack.position.set(14.7, 0.88, 67);
  group.add(benchBack);

  // 7. Four Gas Stations (AZPETROL · YANACAQ)
  const gasStations: GasStationDef[] = [
    { id: 'fuel-central', name: 'Mərkəzi AzPetrol', x: 54, z: 184, radius: 10 },
    { id: 'fuel-west', name: 'Qərb Park Fuel', x: -184, z: -54, radius: 10 },
    { id: 'fuel-east', name: 'Şərq İş Fuel', x: 304, z: -184, radius: 10 },
    { id: 'fuel-harbor', name: 'Liman AzPetrol', x: -184, z: 422, radius: 10 },
  ];

  const fuelCanopyMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.35, metalness: 0.35 }),
  );
  const fuelGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.25,
      roughness: 0.2,
    }),
  );
  const fuelPadMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x10b981,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
    }),
  );
  const fuelSignMat = trackMat(
    new THREE.MeshBasicMaterial({ map: trackTex(createFuelStationSignTexture()) }),
  );

  gasStations.forEach((gs) => {
    const fGrp = new THREE.Group();
    fGrp.position.set(gs.x, 0, gs.z);

    const apron = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(24, 0.1, 20)), sidewalkMat);
    apron.position.y = 0.05;
    apron.receiveShadow = true;
    fGrp.add(apron);

    const canopy = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16, 0.9, 11)), fuelCanopyMat);
    canopy.position.set(0, 4.9, 0);
    canopy.castShadow = true;
    fGrp.add(canopy);

    const signPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(14, 2.2)), fuelSignMat);
    signPlane.position.set(0, 4.9, 5.56);
    fGrp.add(signPlane);
    const signBack = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(14, 2.2)), fuelSignMat);
    signBack.position.set(0, 4.9, -5.56);
    signBack.rotation.y = Math.PI;
    fGrp.add(signBack);

    const trim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(16.2, 0.18, 11.2)), fuelGlowMat);
    trim.position.set(0, 4.4, 0);
    fGrp.add(trim);

    [-6, 6].forEach((px) => {
      [-3.5, 3.5].forEach((pz) => {
        const col = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.28, 0.32, 4.6, 10)), islandMat);
        col.position.set(px, 2.3, pz);
        col.castShadow = true;
        fGrp.add(col);
      });
    });

    // Center fuel pump island (small collider in center, drive bays on both sides!)
    const pump = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.6, 1.8, 1.2)), fuelCanopyMat);
    pump.position.set(0, 0.9, 0);
    fGrp.add(pump);
    circleColliders.push({ x: gs.x, z: gs.z, radius: 1.6 });

    // Glowing refueling pad
    const padGlow = new THREE.Mesh(trackGeo(new THREE.RingGeometry(5.5, 6.2, 32)), fuelPadMat);
    padGlow.rotation.x = -Math.PI / 2;
    padGlow.position.y = 0.12;
    fGrp.add(padGlow);

    group.add(fGrp);
  });

  // 8. Four Parking Challenge Zones
  const parkingDefs: ParkingZoneDef[] = [
    { id: 'park-downtown', name: 'Mərkəz Dayanacaq', x: -60, z: 54, heading: 0, radius: 4.5, progress: 0, completed: false },
    { id: 'park-east', name: 'Şərq Biznes Lot', x: 180, z: -174, heading: Math.PI / 2, radius: 4.5, progress: 0, completed: false },
    { id: 'park-west', name: 'Qərb Park Lot', x: -300, z: -174, heading: 0, radius: 4.5, progress: 0, completed: false },
    { id: 'park-harbor', name: 'Liman Marina Lot', x: 180, z: 420, heading: -Math.PI / 2, radius: 4.5, progress: 0, completed: false },
  ];

  const parkingTex = trackTex(createParkingLotTexture(maxAnisotropy));
  const parkingLotMat = trackMat(
    new THREE.MeshStandardMaterial({ map: parkingTex, roughness: 0.78, metalness: 0.08 }),
  );
  const parkingZones: ParkingZoneVisual[] = [];

  parkingDefs.forEach((pd) => {
    const pGrp = new THREE.Group();
    pGrp.position.set(pd.x, 0, pd.z);

    const lotPlane = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(28, 22)), parkingLotMat);
    lotPlane.rotation.x = -Math.PI / 2;
    lotPlane.position.y = 0.06;
    lotPlane.receiveShadow = true;
    pGrp.add(lotPlane);

    const borderMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide }),
    );
    const ringGeo = trackGeo(new THREE.RingGeometry(3.2, 3.65, 4));
    ringGeo.rotateZ(Math.PI / 4);
    ringGeo.rotateX(-Math.PI / 2);
    const bayOutline = new THREE.Mesh(ringGeo, borderMat);
    bayOutline.position.y = 0.09;
    bayOutline.rotation.y = pd.heading;
    pGrp.add(bayOutline);

    const beacon = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(0.65, 1.4, 4)),
      borderMat,
    );
    beacon.position.y = 2.6;
    beacon.rotation.x = Math.PI;
    pGrp.add(beacon);

    group.add(pGrp);
    parkingZones.push({ def: pd, borderMat, beacon });
  });

  // 9. Six Roadside Speed Cameras (Radar Poles + Limit Signs)
  const speedCameraDefs: SpeedCameraDef[] = [
    { id: 'cam-1', x: 12, z: -180, limitKmh: 90, cooldown: 0 },
    { id: 'cam-2', x: 240, z: -180, limitKmh: 120, cooldown: 0 },
    { id: 'cam-3', x: -240, z: 180, limitKmh: 110, cooldown: 0 },
    { id: 'cam-4', x: 160, z: 565, limitKmh: 130, cooldown: 0 },
    { id: 'cam-5', x: -160, z: -565, limitKmh: 110, cooldown: 0 },
    { id: 'cam-6', x: 480, z: 80, limitKmh: 110, cooldown: 0 },
  ];

  const speedCameras: SpeedCameraVisual[] = [];
  const camPoleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.3 }));

  speedCameraDefs.forEach((sc) => {
    const cg = new THREE.Group();
    const baseY = getSurfaceElevation(sc.x, sc.z);
    cg.position.set(sc.x + 11, baseY, sc.z);

    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.14, 0.16, 4.8, 8)), camPoleMat);
    pole.position.y = 2.4;
    cg.add(pole);

    const head = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.65, 0.75, 0.45)), camPoleMat);
    head.position.y = 4.6;
    cg.add(head);

    const signMat = trackMat(
      new THREE.MeshBasicMaterial({ map: trackTex(createSpeedLimitSignTexture(sc.limitKmh)) }),
    );
    const sign = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(0.55, 18)), signMat);
    sign.position.set(0, 3.3, 0.18);
    cg.add(sign);

    const flashMat = trackMat(
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.2 }),
    );
    const flashMesh = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.32, 10, 10)), flashMat);
    flashMesh.position.set(0, 4.6, 0.3);
    cg.add(flashMesh);

    group.add(cg);
    speedCameras.push({ def: sc, flashMesh, flashMat, flashTimer: 0 });
  });

  // 10. District Welcome Highway Signs
  const districtSigns: [number, number, number, string, string][] = [
    [13, -270, 0, 'ŞİMAL RAYONU', 'NORTH DISTRICT · 90'],
    [13, 355, 0, 'LİMAN & SƏNAYE', 'HARBOR DISTRICT'],
    [275, 13, Math.PI / 2, 'ŞƏRQ İŞ MƏRKƏZİ', 'EAST FINANCIAL'],
    [-275, 13, -Math.PI / 2, 'QƏRB BULVARI', 'WEST PARKLAND'],
    [-13, -490, 0, 'DAĞ YOLU', 'MOUNTAIN PASS'],
  ];
  districtSigns.forEach(([sx, sz, ry, title, sub]) => {
    const sg = new THREE.Group();
    sg.position.set(sx, 0, sz);
    sg.rotation.y = ry;
    const p1 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 3.8, 6)), camPoleMat);
    p1.position.set(-1.6, 1.9, 0);
    const p2 = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.1, 0.1, 3.8, 6)), camPoleMat);
    p2.position.set(1.6, 1.9, 0);
    const board = new THREE.Mesh(
      trackGeo(new THREE.BoxGeometry(4.2, 1.15, 0.14)),
      trackMat(new THREE.MeshBasicMaterial({ map: trackTex(createDistrictSignTexture(title, sub)) })),
    );
    board.position.set(0, 3.5, 0);
    sg.add(p1, p2, board);
    group.add(sg);
  });

  // 11. Expanded District City Buildings across blocks (-540..540)
  let seed = 4217;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const facadeMats = ([0, 1, 2] as const).map((variant) =>
    trackMat(
      new THREE.MeshStandardMaterial({
        map: trackTex(createBuildingFacadeTexture(variant, maxAnisotropy)),
        roughness: variant === 0 ? 0.25 : 0.65,
        metalness: variant === 0 ? 0.45 : 0.12,
        emissive: 0x0f172a,
        emissiveIntensity: 0.0,
      }),
    ),
  );
  const roofMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78, metalness: 0.15 }),
  );

  const blockCenters = [-522, -420, -300, -180, -60, 60, 180, 300, 420, 522];
  const buildingBoxGeo = trackGeo(new THREE.BoxGeometry(1, 1, 1));

  // Keep special zones clear of buildings
  const isReservedZone = (cx: number, cz: number): boolean => {
    if (Math.hypot(cx, cz) < 58) return true;
    for (const rb of roundabouts) {
      if (Math.hypot(cx - rb.x, cz - rb.z) < rb.radius + 22) return true;
    }
    // Canal strip
    if (cz > CANAL_Z - 58 && cz < CANAL_Z + 58) return true;
    // Northern mountain pass
    if (cz < -490) return true;
    // Police Station block
    if (cx > 30 && cx < 90 && cz > -50 && cz < -6) return true;
    // Gas stations & parking lots
    for (const gs of gasStations) {
      if (Math.hypot(cx - gs.x, cz - gs.z) < 28) return true;
    }
    for (const pk of parkingDefs) {
      if (Math.hypot(cx - pk.x, cz - pk.z) < 30) return true;
    }
    return false;
  };

  blockCenters.forEach((bx) => {
    blockCenters.forEach((bz) => {
      // Leave parks & canal banks green
      const isParkBlock =
        (bx === -180 && bz === -180) ||
        (bx === 180 && bz === 180) ||
        (bx === -180 && bz === 180) ||
        (bx === -420 && bz === -180) ||
        (bx === -300 && bz === 60) ||
        (bx === 420 && bz === 180) ||
        bz === 300 ||
        bz < -490;

      if (Math.abs(bx) <= 240 && Math.abs(bz) <= 240) {
        const pad = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(82, 0.16, 82)),
          isParkBlock ? groundMat : sidewalkMat,
        );
        pad.position.set(bx, 0.08, bz);
        pad.receiveShadow = true;
        group.add(pad);
      }

      if (isParkBlock) return;

      const subOffsets: [number, number][] =
        Math.abs(bx) > 360 || Math.abs(bz) > 360
          ? [[0, 0]] // sparser outer suburbs/industrial for great Android FPS
          : [
              [-19, -19],
              [19, -18],
              [0, 20],
            ];

      subOffsets.forEach(([ox, oz]) => {
        const cx = bx + ox;
        const cz = bz + oz;
        if (isReservedZone(cx, cz)) return;
        // Skip buildings too close to any road line
        const roadLines = [-565, -480, -360, -240, -120, 0, 120, 240, 360, 480, 565];
        for (const r of roadLines) {
          if (Math.abs(cx - r) < 22 || Math.abs(cz - r) < 22) return;
        }

        const w = 18 + rand() * 14;
        const d = 18 + rand() * 14;
        const isDowntown = Math.abs(bx) <= 60 && Math.abs(bz) <= 60;
        const isEastFinancial = bx >= 300 && Math.abs(bz) <= 180;
        const h = (isDowntown || isEastFinancial ? 36 : 16) + rand() * (isDowntown || isEastFinancial ? 38 : 22);

        const variant = Math.floor(rand() * 3) as 0 | 1 | 2;
        const bGroup = new THREE.Group();
        bGroup.position.set(cx, 0, cz);

        const tower = new THREE.Mesh(buildingBoxGeo, facadeMats[variant]);
        tower.scale.set(w, h, d);
        tower.position.y = h / 2;
        tower.castShadow = true;
        tower.receiveShadow = true;
        bGroup.add(tower);

        const crownH = 3.2 + rand() * 4.2;
        const crown = new THREE.Mesh(buildingBoxGeo, facadeMats[(variant + 1) % 3]);
        crown.scale.set(w * 0.72, crownH, d * 0.72);
        crown.position.y = h + crownH / 2;
        bGroup.add(crown);

        const roof = new THREE.Mesh(buildingBoxGeo, roofMat);
        roof.scale.set(w * 0.38, 2.0, d * 0.38);
        roof.position.y = h + crownH + 1.0;
        bGroup.add(roof);

        group.add(bGroup);

        aabbColliders.push({
          minX: cx - w / 2,
          maxX: cx + w / 2,
          minZ: cz - d / 2,
          maxZ: cz + d / 2,
        });
        buildingDefs.push({ x: cx, z: cz, w, d });
      });
    });
  });

  // 12. Instanced Trees (460+ lush trees across city parks, canal banks & mountain ridge)
  const treeCoords: [number, number, number][] = [];
  const isNearObstacle = (tx: number, tz: number) => {
    if (Math.hypot(tx, tz) < 42) return true;
    if (tz > CANAL_Z - 32 && tz < CANAL_Z + 32) return true;
    if (tx > 37 && tx < 83 && tz > -41 && tz < -9) return true;
    for (const gs of gasStations) if (Math.hypot(tx - gs.x, tz - gs.z) < 20) return true;
    for (const pk of parkingDefs) if (Math.hypot(tx - pk.x, tz - pk.z) < 20) return true;
    const roadLines = [-565, -480, -360, -240, -120, 0, 120, 240, 360, 480, 565];
    for (const r of roadLines) {
      if (Math.abs(tx - r) < 17 || Math.abs(tz - r) < 17) return true;
    }
    for (const b of aabbColliders) {
      if (tx > b.minX - 5 && tx < b.maxX + 5 && tz > b.minZ - 5 && tz < b.maxZ + 5) return true;
    }
    return false;
  };

  for (let i = 0; i < 1200 && treeCoords.length < 460; i++) {
    const tx = (rand() - 0.5) * 1240;
    const tz = (rand() - 0.5) * 1240;
    if (!isNearObstacle(tx, tz)) {
      const scale = 0.85 + rand() * 0.35;
      treeCoords.push([tx, tz, scale]);
      if (Math.abs(tx) < 600 && Math.abs(tz) < 600) {
        circleColliders.push({ x: tx, z: tz, radius: 1.1 * scale });
      }
    }
  }

  const trunkGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.44, 3.2, 7));
  trunkGeo.translate(0, 1.6, 0);
  const trunkMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x5c4033, roughness: 0.9 }));
  const canopyLowGeo = trackGeo(new THREE.ConeGeometry(2.4, 4.4, 8));
  canopyLowGeo.translate(0, 4.4, 0);
  const canopyTopGeo = trackGeo(new THREE.ConeGeometry(1.75, 3.6, 8));
  canopyTopGeo.translate(0, 6.4, 0);
  const foliageMat = trackMat(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.82 }));

  const trunksInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
  const canopyLowInst = new THREE.InstancedMesh(canopyLowGeo, foliageMat, treeCoords.length);
  const canopyTopInst = new THREE.InstancedMesh(canopyTopGeo, foliageMat, treeCoords.length);
  trunksInst.castShadow = true;
  canopyLowInst.castShadow = true;

  const tintColor = new THREE.Color();
  treeCoords.forEach(([tx, tz, s], idx) => {
    const ty = getSurfaceElevation(tx, tz);
    dummy.position.set(tx, ty, tz);
    dummy.rotation.set(0, rand() * Math.PI * 2, 0);
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    trunksInst.setMatrixAt(idx, dummy.matrix);
    canopyLowInst.setMatrixAt(idx, dummy.matrix);
    canopyTopInst.setMatrixAt(idx, dummy.matrix);

    const gShift = 0.34 + rand() * 0.16;
    tintColor.setRGB(0.14 + rand() * 0.07, gShift, 0.13 + rand() * 0.05);
    canopyLowInst.setColorAt(idx, tintColor);
    tintColor.offsetHSL(0, 0, 0.05);
    canopyTopInst.setColorAt(idx, tintColor);
  });

  trunksInst.instanceMatrix.needsUpdate = true;
  canopyLowInst.instanceMatrix.needsUpdate = true;
  canopyTopInst.instanceMatrix.needsUpdate = true;
  if (canopyLowInst.instanceColor) canopyLowInst.instanceColor.needsUpdate = true;
  if (canopyTopInst.instanceColor) canopyTopInst.instanceColor.needsUpdate = true;
  group.add(trunksInst, canopyLowInst, canopyTopInst);

  // 13. Instanced Streetlights across boulevards (skipping roundabouts and bridges)
  const streetLampPositions: [number, number, number][] = [];
  for (let d = -520; d <= 520; d += 65) {
    if (Math.abs(d) < 42 || (d > 246 && d < 354)) continue;
    streetLampPositions.push([-12, d, 0], [12, d, Math.PI], [d, -12, Math.PI / 2], [d, 12, -Math.PI / 2]);
    streetLampPositions.push([-252, d, 0], [252, d, Math.PI]);
  }
  const lampPoleGeo = trackGeo(new THREE.CylinderGeometry(0.12, 0.16, 7.2, 6));
  lampPoleGeo.translate(0, 3.6, 0);
  const lampHeadGeo = trackGeo(new THREE.BoxGeometry(1.6, 0.2, 0.45));
  lampHeadGeo.translate(0.7, 7.2, 0);

  const lampPoleMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7, roughness: 0.35 }));
  const lampHeadMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 0.4,
      roughness: 0.25,
    }),
  );

  const polesInst = new THREE.InstancedMesh(lampPoleGeo, lampPoleMat, streetLampPositions.length);
  const headsInst = new THREE.InstancedMesh(lampHeadGeo, lampHeadMat, streetLampPositions.length);
  streetLampPositions.forEach(([lx, lz, rot], idx) => {
    dummy.position.set(lx, 0, lz);
    dummy.rotation.set(0, rot, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    polesInst.setMatrixAt(idx, dummy.matrix);
    headsInst.setMatrixAt(idx, dummy.matrix);
  });
  polesInst.instanceMatrix.needsUpdate = true;
  headsInst.instanceMatrix.needsUpdate = true;
  polesInst.computeBoundingSphere();
  headsInst.computeBoundingSphere();
  group.add(polesInst, headsInst);

  // 13b. Coherent Intersections: Zebra Crosswalks, Animated Traffic Lights, & Street Cafes / Shops
  const stripeGeo = trackGeo(new THREE.PlaneGeometry(1.1, 3.4));
  stripeGeo.rotateX(-Math.PI / 2);
  const stripeMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xf1f5f9,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );
  const intersectionCoords: [number, number][] = [
    [0, -120], [0, 120], [-120, 0], [120, 0],
    [-120, -120], [120, -120], [-120, 120], [120, 120],
    [0, 240], [-240, 0], [240, 0], [0, -240],
  ];
  const cwTransforms: [number, number, number][] = [];
  intersectionCoords.forEach(([ix, iz]) => {
    for (let s = -6; s <= 6; s += 2.4) {
      cwTransforms.push([ix + s, iz - 11.5, 0], [ix + s, iz + 11.5, 0]);
      cwTransforms.push([ix - 11.5, iz + s, Math.PI / 2], [ix + 11.5, iz + s, Math.PI / 2]);
    }
  });
  const crosswalkInst = new THREE.InstancedMesh(stripeGeo, stripeMat, cwTransforms.length);
  cwTransforms.forEach(([cx, cz, ry], idx) => {
    dummy.position.set(cx, 0.06, cz);
    dummy.rotation.set(0, ry, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    crosswalkInst.setMatrixAt(idx, dummy.matrix);
  });
  crosswalkInst.instanceMatrix.needsUpdate = true;
  crosswalkInst.computeBoundingSphere();
  group.add(crosswalkInst);

  // Animated 3D Traffic Signal Poles at key 4-way intersections
  const trafficSignalCoords: [number, number][] = [
    [-120, -120], [120, -120], [-120, 120], [120, 120],
    [-240, 0], [240, 0], [0, -240], [0, 240],
  ];
  const signalPoleGeo = trackGeo(new THREE.CylinderGeometry(0.11, 0.14, 5.2, 8));
  const signalArmGeo = trackGeo(new THREE.BoxGeometry(3.2, 0.16, 0.16));
  const signalBoxGeo = trackGeo(new THREE.BoxGeometry(0.45, 1.15, 0.35));
  const signalLensGeo = trackGeo(new THREE.CircleGeometry(0.12, 10));
  const signalBoxMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.6 }));

  const nsRedMat = trackMat(new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  const nsAmberMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x332205 }));
  const nsGreenMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x06331a }));
  const ewRedMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x330808 }));
  const ewAmberMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x332205 }));
  const ewGreenMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x22c55e }));

  trafficSignalCoords.forEach(([ix, iz]) => {
    // 2 diagonally opposite poles per intersection (clean, fast, zero clutter)
    [
      [ix - 11.2, iz - 11.2, 0, true],
      [ix + 11.2, iz + 11.2, Math.PI / 2, false],
    ].forEach(([px, pz, ry, isNs]) => {
      const sg = new THREE.Group();
      sg.position.set(px as number, 0, pz as number);
      sg.rotation.y = ry as number;

      const pole = new THREE.Mesh(signalPoleGeo, camPoleMat);
      pole.position.y = 2.6;
      sg.add(pole);

      const arm = new THREE.Mesh(signalArmGeo, camPoleMat);
      arm.position.set(1.5, 5.05, 0);
      sg.add(arm);

      const head = new THREE.Mesh(signalBoxGeo, signalBoxMat);
      head.position.set(2.4, 4.95, 0);
      sg.add(head);

      const rMat = isNs ? nsRedMat : ewRedMat;
      const aMat = isNs ? nsAmberMat : ewAmberMat;
      const gMat = isNs ? nsGreenMat : ewGreenMat;

      [
        [0.34, rMat],
        [0, aMat],
        [-0.34, gMat],
      ].forEach(([dy, lMat]) => {
        const front = new THREE.Mesh(signalLensGeo, lMat as THREE.Material);
        front.position.set(2.4, 4.95 + (dy as number), 0.19);
        const back = new THREE.Mesh(signalLensGeo, lMat as THREE.Material);
        back.position.set(2.4, 4.95 + (dy as number), -0.19);
        back.rotation.y = Math.PI;
        sg.add(front, back);
      });

      group.add(sg);
    });
  });

  // Outdoor Cafe & Shopping Street Furnishings along sidewalk promenades
  const awningMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 }),
  );
  const umbrellaMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.5 }),
  );
  const tableMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.45 }),
  );

  const cafeSpots: [number, number][] = [
    [-21, 34], [-21, 20], [21, -70], [21, -82], [-80, 21], [-94, 21], [80, -21], [94, -21],
  ];
  cafeSpots.forEach(([cx, cz], idx) => {
    const table = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.7, 0.7, 0.08, 12)), tableMat);
    table.position.set(cx, 0.88, cz);
    const leg = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.06, 0.12, 0.8, 8)), camPoleMat);
    leg.position.set(cx, 0.44, cz);
    const pole = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.04, 0.04, 2.5, 6)), camPoleMat);
    pole.position.set(cx, 1.3, cz);
    const canopy = new THREE.Mesh(
      trackGeo(new THREE.ConeGeometry(1.5, 0.65, 8)),
      idx % 2 === 0 ? umbrellaMat : awningMat,
    );
    canopy.position.set(cx, 2.55, cz);
    canopy.castShadow = true;
    group.add(table, leg, pole, canopy);
  });

  // 14. Distant Scenic Alpine Mountain Ring (grounded firmly into valley floor)
  const mountainMat = trackMat(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.88,
      metalness: 0.04,
      flatShading: true,
    }),
  );
  const peakCount = 56;
  const peakGeo = trackGeo(new THREE.ConeGeometry(1, 1, 6));
  const posAttr = peakGeo.attributes.position;
  const colors = new Float32Array(posAttr.count * 3);
  for (let i = 0; i < posAttr.count; i++) {
    const py = posAttr.getY(i);
    if (py > 0.24) {
      colors[i * 3] = 0.92;
      colors[i * 3 + 1] = 0.95;
      colors[i * 3 + 2] = 0.98;
    } else if (py > -0.18) {
      colors[i * 3] = 0.42;
      colors[i * 3 + 1] = 0.46;
      colors[i * 3 + 2] = 0.52;
    } else {
      colors[i * 3] = 0.24;
      colors[i * 3 + 1] = 0.41;
      colors[i * 3 + 2] = 0.26;
    }
  }
  peakGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

  const mountainRing: { x: number; z: number; radius: number }[] = [];
  const mountainsInst = new THREE.InstancedMesh(peakGeo, mountainMat, peakCount);
  for (let i = 0; i < peakCount; i++) {
    const angle = (i / peakCount) * Math.PI * 2;
    const dist = 760 + (i % 3) * 85 + rand() * 55;
    const radius = 125 + rand() * 85;
    const height = 140 + rand() * 145;
    const mx = Math.cos(angle) * dist;
    const mz = Math.sin(angle) * dist;
    mountainRing.push({ x: mx, z: mz, radius });

    dummy.position.set(mx, height * 0.44, mz);
    dummy.rotation.set(0, rand() * Math.PI, 0);
    dummy.scale.set(radius, height, radius);
    dummy.updateMatrix();
    mountainsInst.setMatrixAt(i, dummy.matrix);
  }
  mountainsInst.instanceMatrix.needsUpdate = true;
  mountainsInst.computeBoundingSphere();
  group.add(mountainsInst);

  // 15. Twelve Nitro Recharge Gates across Inner City, Bridges & Ring Highway
  const gateDefs: [number, number, number][] = [
    [0, -165, 0],
    [0, -240, Math.PI / 2],
    [165, -240, Math.PI / 2],
    [240, 0, 0],
    [120, 240, Math.PI / 2],
    [-120, 240, Math.PI / 2],
    [-240, -120, 0],
    [-120, 0, 0],
    [0, 300, 0], // Center Canal Bridge Nitro Gate!
    [480, -300, 0],
    [0, -565, Math.PI / 2], // Mountain Pass Nitro Gate!
    [-480, 480, 0],
  ];

  const archPillarGeo = trackGeo(new THREE.BoxGeometry(0.65, 5.2, 0.65));
  const archTopGeo = trackGeo(new THREE.BoxGeometry(12.6, 0.7, 0.7));
  const gateBeaconGeo = trackGeo(new THREE.OctahedronGeometry(0.95, 0));
  const gateRingGeo = trackGeo(new THREE.TorusGeometry(1.45, 0.1, 8, 24));

  const archFrameMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.7, roughness: 0.25 }));
  const archGlowMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x06b6d4,
      emissive: 0x22d3ee,
      emissiveIntensity: 1.6,
      roughness: 0.15,
    }),
  );

  const nitroGates: NitroGateObject[] = [];
  gateDefs.forEach(([gx, gz, rotY], idx) => {
    const gy = getSurfaceElevation(gx, gz);
    const gGroup = new THREE.Group();
    gGroup.position.set(gx, gy, gz);
    gGroup.rotation.y = rotY;

    const leftPillar = new THREE.Mesh(archPillarGeo, archFrameMat);
    leftPillar.position.set(-6.0, 2.6, 0);
    gGroup.add(leftPillar);

    const rightPillar = new THREE.Mesh(archPillarGeo, archFrameMat);
    rightPillar.position.set(6.0, 2.6, 0);
    gGroup.add(rightPillar);

    const topBar = new THREE.Mesh(archTopGeo, archGlowMat);
    topBar.position.set(0, 5.3, 0);
    gGroup.add(topBar);

    const diamond = new THREE.Mesh(gateBeaconGeo, archGlowMat);
    diamond.position.set(0, 2.5, 0);
    gGroup.add(diamond);

    const ring = new THREE.Mesh(gateRingGeo, archGlowMat);
    ring.position.set(0, 2.5, 0);
    gGroup.add(ring);

    group.add(gGroup);
    nitroGates.push({ id: idx, x: gx, z: gz, radius: 6.2, cooldown: 0, diamond, ring });
  });

  // GPS Destinations Catalog
  const destinations: GpsDestination[] = [
    { id: 'dest-plaza', label: 'Mərkəzi Meydan (Downtown)', category: 'landmark', x: 0, z: 0 },
    { id: 'dest-police', label: 'POLİS İdarəsi', category: 'police', x: 60, z: -13 },
    { id: 'dest-mountain', label: 'Dağ Yolu (Mountain Pass)', category: 'district', x: 0, z: -565 },
    { id: 'dest-bridge', label: 'Xəzər Körpüsü (Main Bridge)', category: 'landmark', x: 0, z: 300 },
    ...gasStations.map((g) => ({
      id: g.id,
      label: `${g.name} (Yanacaq)`,
      category: 'gas' as const,
      x: g.x,
      z: g.z,
    })),
    ...parkingDefs.map((p) => ({
      id: p.id,
      label: `${p.name} (Parking)`,
      category: 'parking' as const,
      x: p.x,
      z: p.z,
    })),
  ];

  return {
    group,
    aabbColliders,
    circleColliders,
    nitroGates,
    gasStations,
    speedCameras,
    parkingZones,
    mapData: {
      worldHalfSize,
      roads: roadDefs,
      buildings: buildingDefs,
      gates: gateDefs.map(([x, z]) => ({ x, z })),
      gasStations,
      speedCameras: speedCameraDefs,
      parkingZones: parkingDefs.map((p) => ({
        id: p.id,
        name: p.name,
        x: p.x,
        z: p.z,
        completed: p.completed,
      })),
      roundabouts,
      canalZ: CANAL_Z,
      bridgesX: [...BRIDGE_ROAD_XS],
      mountainRing,
      destinations,
    },
    updateGates(dt: number, elapsed: number) {
      for (const gate of nitroGates) {
        if (gate.cooldown > 0) {
          gate.cooldown = Math.max(0, gate.cooldown - dt);
        }
        const activeScale = gate.cooldown > 0 ? 0.35 : 1.0;
        gate.diamond.rotation.y = elapsed * 2.2 + gate.id;
        gate.diamond.position.y = 2.4 + Math.sin(elapsed * 3.0 + gate.id) * 0.28;
        gate.diamond.scale.setScalar(activeScale);
        gate.ring.rotation.x = Math.sin(elapsed * 1.4 + gate.id) * 0.35;
        gate.ring.rotation.y = -elapsed * 1.6;
        gate.ring.scale.setScalar(activeScale);
      }

      for (const pv of parkingZones) {
        pv.beacon.rotation.y = elapsed * 2.0;
        pv.beacon.position.y = 2.5 + Math.sin(elapsed * 3.0) * 0.25;
        if (pv.def.completed) {
          pv.borderMat.color.setHex(0x10b981);
        } else if (pv.def.progress > 0.05) {
          pv.borderMat.color.setHex(0x22d3ee);
        } else {
          pv.borderMat.color.setHex(0xf59e0b);
        }
      }

      for (const sc of speedCameras) {
        if (sc.def.cooldown > 0) sc.def.cooldown = Math.max(0, sc.def.cooldown - dt);
        if (sc.flashTimer > 0) {
          sc.flashTimer = Math.max(0, sc.flashTimer - dt);
          sc.flashMat.opacity = 0.2 + (sc.flashTimer / 0.35) * 0.8;
          sc.flashMesh.scale.setScalar(1 + (sc.flashTimer / 0.35) * 1.8);
        } else {
          sc.flashMat.opacity = 0.15;
          sc.flashMesh.scale.setScalar(1);
        }
      }

      // Cycle Traffic Signal Lights every 12s (NS Green -> Amber -> EW Green -> Amber)
      const cycle = elapsed % 12;
      if (cycle < 5.0) {
        nsGreenMat.color.setHex(0x22c55e);
        nsAmberMat.color.setHex(0x332205);
        nsRedMat.color.setHex(0x330808);
        ewRedMat.color.setHex(0xef4444);
        ewAmberMat.color.setHex(0x332205);
        ewGreenMat.color.setHex(0x06331a);
      } else if (cycle < 6.0) {
        nsGreenMat.color.setHex(0x06331a);
        nsAmberMat.color.setHex(0xf59e0b);
        nsRedMat.color.setHex(0x330808);
        ewRedMat.color.setHex(0xef4444);
        ewAmberMat.color.setHex(0x332205);
        ewGreenMat.color.setHex(0x06331a);
      } else if (cycle < 11.0) {
        nsGreenMat.color.setHex(0x06331a);
        nsAmberMat.color.setHex(0x332205);
        nsRedMat.color.setHex(0xef4444);
        ewRedMat.color.setHex(0x330808);
        ewAmberMat.color.setHex(0x332205);
        ewGreenMat.color.setHex(0x22c55e);
      } else {
        nsGreenMat.color.setHex(0x06331a);
        nsAmberMat.color.setHex(0x332205);
        nsRedMat.color.setHex(0xef4444);
        ewRedMat.color.setHex(0x330808);
        ewAmberMat.color.setHex(0xf59e0b);
        ewGreenMat.color.setHex(0x06331a);
      }
    },
    setAtmosphere(nightFactor: number, wetness: number) {
      lampHeadMat.emissiveIntensity = 0.35 + nightFactor * 2.4;
      for (let i = 0; i < facadeMats.length; i++) {
        facadeMats[i].emissive.setHex(i === 0 ? 0x1e3a5f : 0x332b1c);
        facadeMats[i].emissiveIntensity = nightFactor * 0.42;
      }
      const roadRough = 0.82 - wetness * 0.62; // wet roads become glossy!
      const roadMetal = 0.05 + wetness * 0.32;
      const roadEnv = 1.0 + wetness * 0.85;
      for (const rm of roadMaterials) {
        rm.roughness = roadRough;
        rm.metalness = roadMetal;
        rm.envMapIntensity = roadEnv;
      }
      waterMat.roughness = 0.14 - wetness * 0.05;
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
