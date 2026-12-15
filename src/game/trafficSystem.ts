import * as THREE from 'three';
import { CircleCollider } from './types';
import { getSurfaceElevation } from './worldBuilder';

interface TrafficCar {
  mesh: THREE.Group;
  axis: 'x' | 'z';
  dir: 1 | -1;
  laneCoord: number; // fixed x (for z axis) or fixed z (for x axis)
  posAlong: number; // -540..540
  baseSpeed: number;
  currentSpeed: number;
  x: number;
  z: number;
  heading: number;
}

interface PursuitCar {
  mesh: THREE.Group;
  redBeacon: THREE.Mesh;
  blueBeacon: THREE.Mesh;
  active: boolean;
  x: number;
  z: number;
  heading: number;
  speed: number;
}

export interface TrafficAndPursuitSystem {
  root: THREE.Group;
  update: (
    dt: number,
    elapsed: number,
    playerX: number,
    playerZ: number,
    playerSpeed: number,
    wantedLevel: number,
    isNight: boolean,
  ) => void;
  getColliders: () => CircleCollider[];
  getTrafficDots: () => { x: number; z: number }[];
  getPursuitCars: () => { x: number; z: number; heading: number }[];
  getClosestPursuitDistance: (px: number, pz: number) => number;
  reset: () => void;
  dispose: () => void;
}

function createCurvedTrafficBodyGeo(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-2.1, 0.25);
  shape.quadraticCurveTo(-2.15, 0.58, -1.75, 0.68);
  shape.lineTo(-0.85, 0.78);
  shape.quadraticCurveTo(-0.45, 1.24, -0.05, 1.26);
  shape.lineTo(0.75, 1.24);
  shape.quadraticCurveTo(1.25, 0.92, 1.65, 0.80);
  shape.quadraticCurveTo(2.1, 0.74, 2.08, 0.30);
  shape.lineTo(1.85, 0.22);
  shape.lineTo(-1.85, 0.22);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.72,
    bevelEnabled: true,
    bevelThickness: 0.11,
    bevelSize: 0.08,
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.translate(0, 0, -0.86);
  // Side profile was drawn along X; rotate -PI/2 around Y so front (-X) faces -Z
  geo.rotateY(-Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

export function buildTrafficAndPursuitSystem(
  contactShadowTex: THREE.Texture,
): TrafficAndPursuitSystem {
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

  const bodyGeo = trackGeo(createCurvedTrafficBodyGeo());
  const glassGeo = trackGeo(new THREE.BoxGeometry(1.42, 0.36, 1.62));
  const wheelGeo = trackGeo(new THREE.CylinderGeometry(0.32, 0.32, 0.22, 14));
  wheelGeo.rotateZ(Math.PI / 2);
  const lampGeo = trackGeo(new THREE.BoxGeometry(0.28, 0.11, 0.06));
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(2.5, 4.8));
  shadowGeo.rotateX(-Math.PI / 2);

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.2, clearcoat: 1 }),
  );
  const wheelMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.85 }));
  const headMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe0f2fe, emissiveIntensity: 0.8 }),
  );
  const tailMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0xef4444, emissiveIntensity: 1.1 }),
  );
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({ map: contactShadowTex, transparent: true, opacity: 0.55, depthWrite: false }),
  );

  const trafficColors = [0xdbe2ea, 0x334155, 0x1e3a8a, 0x0f766e, 0x991b1b, 0xca8a04];
  const trafficMats = trafficColors.map((hex) =>
    trackMat(
      new THREE.MeshPhysicalMaterial({
        color: hex,
        metalness: 0.65,
        roughness: 0.22,
        clearcoat: 0.85,
      }),
    ),
  );

  const assembleCarMesh = (bodyMat: THREE.Material, isPolice = false) => {
    const g = new THREE.Group();
    const shell = new THREE.Mesh(bodyGeo, bodyMat);
    shell.castShadow = true;
    g.add(shell);

    const cabin = new THREE.Mesh(glassGeo, glassMat);
    cabin.position.set(0, 1.01, 0.18);
    g.add(cabin);

    if (isPolice) {
      const doorStripe = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(1.94, 0.34, 1.45)),
        trackMat(new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 })),
      );
      doorStripe.position.set(0, 0.54, 0.08);
      g.add(doorStripe);
    }

    [
      [-0.84, 0.32, -1.28],
      [0.84, 0.32, -1.28],
      [-0.84, 0.32, 1.28],
      [0.84, 0.32, 1.28],
    ].forEach(([wx, wy, wz]) => {
      const w = new THREE.Mesh(wheelGeo, wheelMat);
      w.position.set(wx, wy, wz);
      g.add(w);
    });

    [-0.56, 0.56].forEach((lx) => {
      const hl = new THREE.Mesh(lampGeo, headMat);
      hl.position.set(lx, 0.52, -2.11);
      g.add(hl);
      const tl = new THREE.Mesh(lampGeo, tailMat);
      tl.position.set(lx, 0.58, 2.09);
      g.add(tl);
    });

    const sh = new THREE.Mesh(shadowGeo, shadowMat);
    sh.position.y = 0.03;
    g.add(sh);

    return g;
  };

  // Spawn 16 AI Traffic Cars spread cleanly across connected avenues & bridged boulevards
  const laneConfigs: { axis: 'x' | 'z'; roadCoord: number; dir: 1 | -1; startPos: number; speed: number }[] = [
    { axis: 'z', roadCoord: -480, dir: 1, startPos: -380, speed: 18 },
    { axis: 'z', roadCoord: -240, dir: 1, startPos: -220, speed: 17 },
    { axis: 'z', roadCoord: -240, dir: -1, startPos: 190, speed: 18 },
    { axis: 'z', roadCoord: 0, dir: 1, startPos: -360, speed: 14 },
    { axis: 'z', roadCoord: 0, dir: -1, startPos: 420, speed: 16 },
    { axis: 'z', roadCoord: 240, dir: 1, startPos: -160, speed: 17 },
    { axis: 'z', roadCoord: 240, dir: -1, startPos: 260, speed: 18 },
    { axis: 'z', roadCoord: 480, dir: -1, startPos: 180, speed: 18 },
    { axis: 'x', roadCoord: -120, dir: 1, startPos: -340, speed: 16 },
    { axis: 'x', roadCoord: -120, dir: -1, startPos: 280, speed: 15 },
    { axis: 'x', roadCoord: 0, dir: 1, startPos: 160, speed: 15 },
    { axis: 'x', roadCoord: 120, dir: -1, startPos: -210, speed: 16 },
    { axis: 'x', roadCoord: 240, dir: 1, startPos: -410, speed: 19 },
    { axis: 'x', roadCoord: -240, dir: -1, startPos: 390, speed: 19 },
    { axis: 'x', roadCoord: -480, dir: 1, startPos: -320, speed: 21 },
    { axis: 'x', roadCoord: 480, dir: -1, startPos: 340, speed: 20 },
  ];

  const trafficCars: TrafficCar[] = laneConfigs.map((cfg, idx) => {
    const mesh = assembleCarMesh(trafficMats[idx % trafficMats.length], false);
    root.add(mesh);
    // Right-hand lane offset = +-4.2m
    const laneOffset = cfg.axis === 'z' ? -cfg.dir * 4.2 : cfg.dir * 4.2;
    return {
      mesh,
      axis: cfg.axis,
      dir: cfg.dir,
      laneCoord: cfg.roadCoord + laneOffset,
      posAlong: cfg.startPos,
      baseSpeed: cfg.speed,
      currentSpeed: cfg.speed,
      x: 0,
      z: 0,
      heading: 0,
    };
  });

  // 2 Active Police Pursuit Cruisers
  const policeBodyMat = trackMat(
    new THREE.MeshPhysicalMaterial({ color: 0x0f294a, metalness: 0.45, roughness: 0.2, clearcoat: 0.9 }),
  );
  const redBeaconMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0xef4444 }),
  );
  const blueBeaconMat = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x3b82f6 }),
  );
  const beaconGeo = trackGeo(new THREE.BoxGeometry(0.45, 0.14, 0.22));

  const pursuitCars: PursuitCar[] = [0, 1].map(() => {
    const mesh = assembleCarMesh(policeBodyMat, true);
    const redBeacon = new THREE.Mesh(beaconGeo, redBeaconMat);
    redBeacon.position.set(-0.26, 1.33, 0.12);
    const blueBeacon = new THREE.Mesh(beaconGeo, blueBeaconMat);
    blueBeacon.position.set(0.26, 1.33, 0.12);
    mesh.add(redBeacon, blueBeacon);
    mesh.visible = false;
    root.add(mesh);
    return {
      mesh,
      redBeacon,
      blueBeacon,
      active: false,
      x: 60,
      z: -13,
      heading: 0,
      speed: 0,
    };
  });

  const colliders: CircleCollider[] = [];
  const trafficDots: { x: number; z: number }[] = [];
  const pursuitDots: { x: number; z: number; heading: number }[] = [];

  const syncTrafficTransform = (tc: TrafficCar) => {
    if (tc.axis === 'z') {
      tc.x = tc.laneCoord;
      tc.z = tc.posAlong;
      // dir = +1 moves toward +Z (heading = PI), dir = -1 moves toward -Z (heading = 0)
      tc.heading = tc.dir === 1 ? Math.PI : 0;
    } else {
      tc.x = tc.posAlong;
      tc.z = tc.laneCoord;
      // dir = +1 moves toward +X (heading = -PI/2), dir = -1 moves toward -X (heading = PI/2)
      tc.heading = tc.dir === 1 ? -Math.PI / 2 : Math.PI / 2;
    }
    const y = getSurfaceElevation(tc.x, tc.z);
    tc.mesh.position.set(tc.x, y, tc.z);
    tc.mesh.rotation.y = tc.heading;
  };

  trafficCars.forEach(syncTrafficTransform);

  const signalIntersections: [number, number][] = [
    [-120, -120], [120, -120], [-120, 120], [120, 120],
    [-240, 0], [240, 0], [0, -240], [0, 240],
  ];

  return {
    root,
    update(dt, elapsed, playerX, playerZ, _playerSpeed, wantedLevel, isNight) {
      headMat.emissiveIntensity = isNight ? 2.6 : 0.7;
      colliders.length = 0;
      trafficDots.length = 0;
      pursuitDots.length = 0;

      const cycle = elapsed % 12;
      const nsRedOrAmber = cycle >= 5.0;
      const ewRedOrAmber = cycle < 6.0 || cycle >= 11.0;

      // Update AI Traffic Cars
      for (let i = 0; i < trafficCars.length; i++) {
        const tc = trafficCars[i];
        const fwdX = -Math.sin(tc.heading);
        const fwdZ = -Math.cos(tc.heading);

        // Check obstacle ahead (player or traffic car ahead)
        let targetSpeed = tc.baseSpeed;
        const toPlayerX = playerX - tc.x;
        const toPlayerZ = playerZ - tc.z;
        const distPlayer = Math.hypot(toPlayerX, toPlayerZ);
        if (distPlayer < 16) {
          const dot = (toPlayerX * fwdX + toPlayerZ * fwdZ) / Math.max(0.1, distPlayer);
          if (dot > 0.72) targetSpeed = 0;
        }

        // Stop cleanly at intersection stop lines when facing Red/Amber
        const stopRed = tc.axis === 'z' ? nsRedOrAmber : ewRedOrAmber;
        if (stopRed) {
          for (let s = 0; s < signalIntersections.length; s++) {
            const [ix, iz] = signalIntersections[s];
            const crossDist = Math.abs((tc.axis === 'z' ? tc.x - ix : tc.z - iz));
            if (crossDist < 9) {
              const alongOffset = (tc.axis === 'z' ? iz - tc.z : ix - tc.x) * tc.dir;
              if (alongOffset > 12.5 && alongOffset < 19.5) {
                targetSpeed = 0;
                break;
              }
            }
          }
        }

        // Keep safe distance from other traffic cars ahead
        for (let j = 0; j < trafficCars.length; j++) {
          if (i === j) continue;
          const other = trafficCars[j];
          const ox = other.x - tc.x;
          const oz = other.z - tc.z;
          const dOther = Math.hypot(ox, oz);
          if (dOther < 13) {
            const dot = (ox * fwdX + oz * fwdZ) / Math.max(0.1, dOther);
            if (dot > 0.78) {
              targetSpeed = Math.min(targetSpeed, other.currentSpeed * 0.6);
              if (dOther < 8) targetSpeed = 0;
            }
          }
        }

        // Avoid central roundabout monument at (0,0) or outer roundabouts gently
        if (Math.hypot(tc.x, tc.z) < 20) {
          targetSpeed = Math.max(targetSpeed, tc.baseSpeed * 1.15);
        }

        tc.currentSpeed += (targetSpeed - tc.currentSpeed) * Math.min(1, 5 * dt);
        tc.posAlong += tc.dir * tc.currentSpeed * dt;
        if (tc.posAlong > 545) tc.posAlong = -545;
        if (tc.posAlong < -545) tc.posAlong = 545;

        syncTrafficTransform(tc);
        colliders.push({ x: tc.x, z: tc.z, radius: 1.55 });
        trafficDots.push({ x: tc.x, z: tc.z });
      }

      // Update Police Pursuit Cruisers
      const desiredActive = wantedLevel >= 2 ? 2 : wantedLevel === 1 ? 1 : 0;
      const strobe = Math.floor(elapsed * 10) % 2 === 0;

      for (let i = 0; i < pursuitCars.length; i++) {
        const pc = pursuitCars[i];
        if (i < desiredActive) {
          if (!pc.active) {
            pc.active = true;
            // Spawn 65-85m away from player on open ground/road
            const ang = (i === 0 ? 0.8 : -2.2) + elapsed * 0.1;
            pc.x = Math.max(-540, Math.min(540, playerX + Math.cos(ang) * 72));
            pc.z = Math.max(-540, Math.min(540, playerZ + Math.sin(ang) * 72));
            pc.speed = 24;
          }
          pc.mesh.visible = true;
          pc.redBeacon.visible = strobe;
          pc.blueBeacon.visible = !strobe;

          const dx = playerX - pc.x;
          const dz = playerZ - pc.z;
          const dist = Math.hypot(dx, dz);
          const desiredHeading = Math.atan2(-dx, -dz);

          let diff = desiredHeading - pc.heading;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          pc.heading += diff * Math.min(1, 3.2 * dt);

          const targetPursuitSpeed = dist > 16 ? (wantedLevel >= 3 ? 42 : 34) : 10;
          pc.speed += (targetPursuitSpeed - pc.speed) * Math.min(1, 3.5 * dt);

          const pFwdX = -Math.sin(pc.heading);
          const pFwdZ = -Math.cos(pc.heading);
          pc.x = Math.max(-580, Math.min(580, pc.x + pFwdX * pc.speed * dt));
          pc.z = Math.max(-580, Math.min(580, pc.z + pFwdZ * pc.speed * dt));

          const py = getSurfaceElevation(pc.x, pc.z);
          pc.mesh.position.set(pc.x, py, pc.z);
          pc.mesh.rotation.y = pc.heading;

          colliders.push({ x: pc.x, z: pc.z, radius: 1.6 });
          pursuitDots.push({ x: pc.x, z: pc.z, heading: pc.heading });
        } else {
          pc.active = false;
          pc.mesh.visible = false;
        }
      }
    },
    getColliders: () => colliders,
    getTrafficDots: () => trafficDots,
    getPursuitCars: () => pursuitDots,
    getClosestPursuitDistance(px: number, pz: number) {
      let best = Infinity;
      for (const pc of pursuitCars) {
        if (!pc.active) continue;
        const d = Math.hypot(px - pc.x, pz - pc.z);
        if (d < best) best = d;
      }
      return best;
    },
    reset() {
      trafficCars.forEach((tc, idx) => {
        tc.posAlong = laneConfigs[idx].startPos;
        tc.currentSpeed = tc.baseSpeed;
        syncTrafficTransform(tc);
      });
      pursuitCars.forEach((pc) => {
        pc.active = false;
        pc.mesh.visible = false;
      });
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
