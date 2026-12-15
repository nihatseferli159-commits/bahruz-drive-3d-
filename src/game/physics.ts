import {
  AABBCollider,
  CarSpec,
  CircleCollider,
  GasStationDef,
  InputState,
  ParkingZoneDef,
  SpeedCameraDef,
} from './types';
import { getSurfaceElevation } from './worldBuilder';

export interface CarPhysicsState {
  x: number;
  y: number;
  z: number;
  heading: number; // radians, 0 = facing -Z
  speed: number; // m/s
  steerAngle: number;
  lateralSlip: number; // 0..1
  bodyPitch: number;
  slopePitch: number;
  bodyRoll: number;
  bodyHeave: number;
  bodyHeaveVel: number;
  wheelRotation: number;
  nitro: number; // 0..100
  nitroActive: boolean;
  fuel: number; // 0..100
  isRefueling: boolean;
  distanceMeters: number;
  topSpeedKmh: number;
  elapsedSec: number;
  gatesPassed: number;
  collisionShake: number;
  collisionFlash: number;
}

export interface StepResult {
  impactIntensity: number;
  gateTriggered: boolean;
  rpmRatio: number;
  gear: string;
  speedCameraTriggered: { limitKmh: number; speedKmh: number } | null;
  parkingCompleted: ParkingZoneDef | null;
  activeParkingName: string | null;
  activeParkingProgress: number;
  refuelStarted: boolean;
}

export function createInitialPhysicsState(): CarPhysicsState {
  return {
    x: 5.5,
    y: 0,
    z: 62,
    heading: 0,
    speed: 0,
    steerAngle: 0,
    lateralSlip: 0,
    bodyPitch: 0,
    slopePitch: 0,
    bodyRoll: 0,
    bodyHeave: 0,
    bodyHeaveVel: 0,
    wheelRotation: 0,
    nitro: 100,
    nitroActive: false,
    fuel: 100,
    isRefueling: false,
    distanceMeters: 0,
    topSpeedKmh: 0,
    elapsedSec: 0,
    gatesPassed: 0,
    collisionShake: 0,
    collisionFlash: 0,
  };
}

export function stepCarPhysics(
  state: CarPhysicsState,
  spec: CarSpec,
  input: InputState,
  dt: number,
  wetness: number,
  aabbColliders: AABBCollider[],
  circleColliders: CircleCollider[],
  extraCircleColliders: CircleCollider[],
  gates: { x: number; z: number; radius: number; cooldown: number }[],
  gasStations: GasStationDef[],
  speedCameras: SpeedCameraDef[],
  parkingZones: ParkingZoneDef[],
): StepResult {
  state.elapsedSec += dt;
  state.collisionShake = Math.max(0, state.collisionShake - dt * 2.8);
  state.collisionFlash = Math.max(0, state.collisionFlash - dt * 3.2);

  // Fuel check & Gas Station Refueling
  const prevRefueling = state.isRefueling;
  let insideGasStation = false;
  for (let i = 0; i < gasStations.length; i++) {
    const gs = gasStations[i];
    if (Math.hypot(state.x - gs.x, state.z - gs.z) <= gs.radius && Math.abs(state.speed) < 6) {
      insideGasStation = true;
      break;
    }
  }
  state.isRefueling = insideGasStation && state.fuel < 99.8;
  if (insideGasStation) {
    state.fuel = Math.min(100, state.fuel + dt * 34);
  } else if (Math.abs(state.speed) > 0.5 || input.forward) {
    const throttleBurn = input.forward ? 0.34 : 0.08;
    const nitroBurn = state.nitroActive ? 0.32 : 0;
    const drain = ((throttleBurn + nitroBurn + Math.abs(state.speed) * 0.005) / spec.fuelEfficiency) * dt;
    state.fuel = Math.max(0, state.fuel - drain);
  }
  const refuelStarted = !prevRefueling && state.isRefueling;

  // Nitro logic
  const hasFuel = state.fuel > 0.5;
  const wantsNitro = hasFuel && input.nitro && (input.forward || state.speed > 5) && state.nitro > 1;
  if (wantsNitro) {
    state.nitroActive = true;
    state.nitro = Math.max(0, state.nitro - dt * 23);
    if (state.nitro <= 0.1) state.nitroActive = false;
  } else {
    state.nitroActive = false;
    state.nitro = Math.min(100, state.nitro + dt * 6.0);
  }

  const limpFactor = hasFuel ? 1.0 : 0.25; // Low-fuel limp mode (~35 km/h max)
  const maxFwdSpeed = ((state.nitroActive ? spec.nitroTopSpeedKmh : spec.topSpeedKmh) / 3.6) * limpFactor;
  const maxRevSpeed = -19;
  const gripFactor = 1 - wetness * 0.16;

  // Longitudinal acceleration & braking
  let targetPitch = 0;
  let targetHeave = 0;
  if (input.forward) {
    if (state.speed < 0) {
      state.speed += 54 * spec.braking * gripFactor * dt;
      targetPitch = 0.052;
      targetHeave = -0.025;
    } else {
      const speedRatio = Math.min(1, state.speed / Math.max(1, maxFwdSpeed));
      const baseAccel = (state.nitroActive ? spec.nitroAccelRate : spec.accelRate) * limpFactor;
      const accel = baseAccel * (1 - speedRatio * 0.62);
      state.speed = Math.min(maxFwdSpeed, state.speed + accel * dt);
      targetPitch = state.nitroActive ? -0.058 : -0.036 * (1 - speedRatio * 0.45);
      targetHeave = state.nitroActive ? -0.022 : -0.01;
    }
  } else if (input.backward) {
    if (state.speed > 1.5) {
      state.speed = Math.max(0, state.speed - 50 * spec.braking * gripFactor * dt);
      targetPitch = 0.062;
      targetHeave = -0.032;
    } else {
      state.speed = Math.max(maxRevSpeed, state.speed - 19 * dt);
      targetPitch = 0.028;
      targetHeave = -0.008;
    }
  } else {
    const drag = 5.2 + Math.abs(state.speed) * 0.16;
    if (state.speed > 0) {
      state.speed = Math.max(0, state.speed - drag * dt);
    } else if (state.speed < 0) {
      state.speed = Math.min(0, state.speed + drag * dt);
    }
  }

  if (input.brake) {
    const decel = 60 * spec.braking * gripFactor * dt;
    if (state.speed > 0) state.speed = Math.max(0, state.speed - decel);
    else if (state.speed < 0) state.speed = Math.min(0, state.speed + decel);
    if (Math.abs(state.speed) > 2) {
      targetPitch = 0.068;
      targetHeave = -0.036;
    }
  }

  // Smooth steering
  let targetSteer = 0;
  if (input.left) targetSteer += 1;
  if (input.right) targetSteer -= 1;

  const speedAbs = Math.abs(state.speed);
  const maxSteerAngle = (0.52 - Math.min(0.24, (speedAbs / 76) * 0.24)) * Math.min(1.1, spec.handling);
  const steerGoal = targetSteer * maxSteerAngle;
  const steerRate = targetSteer !== 0 ? 7.8 : 10.8;
  state.steerAngle += (steerGoal - state.steerAngle) * Math.min(1, steerRate * dt);

  if (speedAbs > 0.25) {
    const dirSign = state.speed >= 0 ? 1 : -1;
    const turnAuthority = Math.min(1, speedAbs / 6.5);
    const driftBoost = input.brake && speedAbs > 12 ? 1.38 : 1.0;
    const angularVel =
      state.steerAngle * 3.1 * spec.handling * gripFactor * turnAuthority * driftBoost * dirSign;
    state.heading += angularVel * dt;
  }

  // Suspension heave, roll, and pitch
  const roadRipple =
    speedAbs > 3
      ? Math.sin(state.elapsedSec * (9 + speedAbs * 0.45)) * Math.min(0.008, speedAbs * 0.00018)
      : 0;
  const springForce = (targetHeave + roadRipple - state.bodyHeave) * 145 - state.bodyHeaveVel * 16;
  state.bodyHeaveVel += springForce * dt;
  state.bodyHeave = Math.max(-0.055, Math.min(0.045, state.bodyHeave + state.bodyHeaveVel * dt));

  const targetRoll = -state.steerAngle * Math.min(1, speedAbs / 24) * 0.145;
  state.bodyRoll += (targetRoll - state.bodyRoll) * Math.min(1, 10.5 * dt);
  state.bodyPitch += (targetPitch - state.bodyPitch) * Math.min(1, 9.5 * dt);

  // Tire slip indicator for audio (amplified slightly on wet roads)
  const sharpTurnSlip =
    Math.abs(state.steerAngle) > 0.22 && speedAbs > 22
      ? (Math.abs(state.steerAngle) - 0.22) * (speedAbs / 54) * (2.2 + wetness * 0.8)
      : 0;
  const brakeSlip = input.brake && speedAbs > 9 ? 0.78 : 0;
  state.lateralSlip = Math.min(1, Math.max(sharpTurnSlip, brakeSlip));

  // Forward displacement
  const fwdX = -Math.sin(state.heading);
  const fwdZ = -Math.cos(state.heading);

  const prevX = state.x;
  const prevZ = state.z;
  state.x += fwdX * state.speed * dt;
  state.z += fwdZ * state.speed * dt;

  // 3D Elevation & slope pitch over bridges and mountain roads
  const elevCenter = getSurfaceElevation(state.x, state.z);
  const elevFront = getSurfaceElevation(state.x + fwdX * 1.4, state.z + fwdZ * 1.4);
  const elevBack = getSurfaceElevation(state.x - fwdX * 1.4, state.z - fwdZ * 1.4);
  state.y = elevCenter;
  const targetSlope = Math.atan2(elevFront - elevBack, 2.8);
  state.slopePitch += (targetSlope - state.slopePitch) * Math.min(1, 14 * dt);

  // Spin wheels proportional to distance traveled
  state.wheelRotation -= (state.speed * dt) / 0.355;

  // Collision Detection (AABB buildings + static circles + AI traffic/pursuit circles + +-590.5m guardrail)
  let impactIntensity = 0;
  const sphereRadius = 1.18;
  const spineOffset = 1.08;

  const resolveCircleArray = (
    c: { cx: number; cz: number },
    arr: CircleCollider[],
  ) => {
    for (let i = 0; i < arr.length; i++) {
      const col = arr[i];
      const dx = c.cx - col.x;
      const dz = c.cz - col.z;
      const minD = sphereRadius + col.radius;
      const distSq = dx * dx + dz * dz;
      if (distSq < minD * minD && distSq > 0.00001) {
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const nz = dz / dist;
        const overlap = minD - dist;
        state.x += nx * overlap;
        state.z += nz * overlap;
        c.cx += nx * overlap;
        c.cz += nz * overlap;

        const velDotN = fwdX * state.speed * nx + fwdZ * state.speed * nz;
        if (velDotN < 0) {
          const hit = Math.min(1, Math.abs(velDotN) / 34);
          impactIntensity = Math.max(impactIntensity, hit);
          const glance = Math.abs(nx * fwdX + nz * fwdZ);
          state.speed *= Math.max(0.2, 1 - glance * 0.7);
        }
      }
    }
  };

  const centers = [
    { cx: state.x + fwdX * spineOffset, cz: state.z + fwdZ * spineOffset },
    { cx: state.x - fwdX * spineOffset, cz: state.z - fwdZ * spineOffset },
  ];

  for (const c of centers) {
    for (let i = 0; i < aabbColliders.length; i++) {
      const box = aabbColliders[i];
      const closestX = Math.max(box.minX, Math.min(c.cx, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(c.cz, box.maxZ));
      const dx = c.cx - closestX;
      const dz = c.cz - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < sphereRadius * sphereRadius) {
        const dist = Math.sqrt(distSq);
        let nx = 0;
        let nz = 0;
        let overlap = 0;
        if (dist > 0.0001) {
          nx = dx / dist;
          nz = dz / dist;
          overlap = sphereRadius - dist;
        } else {
          const toLeft = Math.abs(c.cx - box.minX);
          const toRight = Math.abs(box.maxX - c.cx);
          const toTop = Math.abs(c.cz - box.minZ);
          const toBot = Math.abs(box.maxZ - c.cz);
          const m = Math.min(toLeft, toRight, toTop, toBot);
          if (m === toLeft) nx = -1;
          else if (m === toRight) nx = 1;
          else if (m === toTop) nz = -1;
          else nz = 1;
          overlap = sphereRadius;
        }

        state.x += nx * overlap;
        state.z += nz * overlap;
        c.cx += nx * overlap;
        c.cz += nz * overlap;

        const velDotN = fwdX * state.speed * nx + fwdZ * state.speed * nz;
        if (velDotN < 0) {
          const hit = Math.min(1, Math.abs(velDotN) / 36);
          impactIntensity = Math.max(impactIntensity, hit);
          const glance = Math.abs(nx * fwdX + nz * fwdZ);
          state.speed *= Math.max(0.15, 1 - glance * 0.72);
        }
      }
    }

    resolveCircleArray(c, circleColliders);
    resolveCircleArray(c, extraCircleColliders);
  }

  // Outer perimeter guardrail boundary (+-590.5m)
  const limit = 590.5;
  if (state.x > limit) {
    state.x = limit;
    if (fwdX * state.speed > 0) {
      impactIntensity = Math.max(impactIntensity, Math.min(1, Math.abs(state.speed) / 40));
      state.speed *= 0.65;
    }
  } else if (state.x < -limit) {
    state.x = -limit;
    if (fwdX * state.speed < 0) {
      impactIntensity = Math.max(impactIntensity, Math.min(1, Math.abs(state.speed) / 40));
      state.speed *= 0.65;
    }
  }
  if (state.z > limit) {
    state.z = limit;
    if (fwdZ * state.speed > 0) {
      impactIntensity = Math.max(impactIntensity, Math.min(1, Math.abs(state.speed) / 40));
      state.speed *= 0.65;
    }
  } else if (state.z < -limit) {
    state.z = -limit;
    if (fwdZ * state.speed < 0) {
      impactIntensity = Math.max(impactIntensity, Math.min(1, Math.abs(state.speed) / 40));
      state.speed *= 0.65;
    }
  }

  if (impactIntensity > 0.14) {
    state.collisionShake = Math.max(state.collisionShake, impactIntensity * 0.85);
    state.collisionFlash = Math.max(state.collisionFlash, impactIntensity * 0.85);
  }

  const stepDist = Math.hypot(state.x - prevX, state.z - prevZ);
  state.distanceMeters += stepDist;

  const speedKmh = Math.abs(state.speed) * 3.6;
  if (speedKmh > state.topSpeedKmh) {
    state.topSpeedKmh = speedKmh;
  }

  // Nitro Gates
  let gateTriggered = false;
  for (let i = 0; i < gates.length; i++) {
    const g = gates[i];
    if (g.cooldown <= 0) {
      if (Math.hypot(state.x - g.x, state.z - g.z) < g.radius) {
        g.cooldown = 6.0;
        state.nitro = Math.min(100, state.nitro + 38);
        state.gatesPassed += 1;
        gateTriggered = true;
      }
    }
  }

  // Speed Cameras
  let speedCameraTriggered: { limitKmh: number; speedKmh: number } | null = null;
  for (let i = 0; i < speedCameras.length; i++) {
    const sc = speedCameras[i];
    if (sc.cooldown <= 0 && Math.hypot(state.x - sc.x, state.z - sc.z) < 13) {
      if (speedKmh > sc.limitKmh + 8) {
        sc.cooldown = 9.0;
        speedCameraTriggered = {
          limitKmh: sc.limitKmh,
          speedKmh: Math.round(speedKmh),
        };
      }
    }
  }

  // Parking Challenges
  let parkingCompleted: ParkingZoneDef | null = null;
  let activeParkingName: string | null = null;
  let activeParkingProgress = 0;
  for (let i = 0; i < parkingZones.length; i++) {
    const pz = parkingZones[i];
    if (pz.completed) continue;
    const d = Math.hypot(state.x - pz.x, state.z - pz.z);
    if (d <= pz.radius) {
      activeParkingName = pz.name;
      if (speedKmh < 3.0) {
        pz.progress = Math.min(1, pz.progress + dt / 1.4);
        if (pz.progress >= 1) {
          pz.completed = true;
          parkingCompleted = pz;
        }
      } else {
        pz.progress = Math.max(0, pz.progress - dt * 0.5);
      }
      activeParkingProgress = pz.progress;
    } else if (pz.progress > 0) {
      pz.progress = Math.max(0, pz.progress - dt);
    }
  }

  // Gear & RPM calculation
  let gear = 'N';
  let rpmRatio = 0.18;
  if (state.speed < -0.5) {
    gear = 'R';
    rpmRatio = Math.min(1, 0.25 + (Math.abs(state.speed) / 19) * 0.72);
  } else if (state.speed < 0.8) {
    gear = input.forward ? '1' : 'N';
    rpmRatio = input.forward ? 0.38 : 0.16;
  } else {
    const scale = spec.topSpeedKmh / 250;
    const thresholds = [0, 38 * scale, 78 * scale, 122 * scale, 168 * scale, 214 * scale, spec.nitroTopSpeedKmh + 10];
    let gearIdx = 1;
    for (let g = 1; g < thresholds.length; g++) {
      if (speedKmh >= thresholds[g - 1]) gearIdx = g;
    }
    gear = String(gearIdx);
    const low = thresholds[gearIdx - 1];
    const high = thresholds[gearIdx];
    const local = (speedKmh - low) / Math.max(1, high - low);
    rpmRatio = Math.min(0.98, 0.28 + local * 0.7);
  }

  return {
    impactIntensity,
    gateTriggered,
    rpmRatio,
    gear,
    speedCameraTriggered,
    parkingCompleted,
    activeParkingName,
    activeParkingProgress,
    refuelStarted,
  };
}
