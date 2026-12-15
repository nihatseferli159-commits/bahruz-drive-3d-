import * as THREE from 'three';

export type NpcMoodState =
  | 'idle'
  | 'listening'
  | 'reacting'
  | 'turning'
  | 'walking_away'
  | 'resting';

export interface FemaleNpcController {
  root: THREE.Group;
  getPosition: () => { x: number; z: number };
  getState: () => NpcMoodState;
  setState: (state: NpcMoodState) => void;
  reset: () => void;
  update: (dt: number, elapsed: number, carX: number, carZ: number) => void;
  dispose: () => void;
}

const START_X = 12.4;
const START_Y = 0.16;
const START_Z = 38.0;
const START_ROT_Y = -Math.PI / 2; // Local +Z faces -X (toward the main boulevard)

export function buildFemaleNpc(contactShadowTex: THREE.Texture): FemaleNpcController {
  const root = new THREE.Group();
  root.position.set(START_X, START_Y, START_Z);
  root.rotation.y = START_ROT_Y;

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

  // Materials
  const skinMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf1c2a0, roughness: 0.56, metalness: 0.02 }),
  );
  const jacketMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe11d48,
      roughness: 0.42,
      metalness: 0.06,
      clearcoat: 0.25,
    }),
  );
  const blouseMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.65 }),
  );
  const skirtMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.62, metalness: 0.05 }),
  );
  const bootMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.28, metalness: 0.25 }),
  );
  const hairMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2c1810, roughness: 0.52, metalness: 0.08 }),
  );
  const goldMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.22, metalness: 0.88 }),
  );
  const bagMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.35, metalness: 0.15 }),
  );
  const eyeWhiteMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.2 }),
  );
  const irisMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1f130e, roughness: 0.15 }),
  );
  const lipMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.28 }),
  );

  // Ground contact shadow
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(0.95, 0.95));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    }),
  );
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.position.y = 0.015;
  root.add(shadow);

  // Pelvis pivot (center of mass at y = 0.88)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.88, 0);
  root.add(pelvis);

  // Stylish A-line skirt
  const skirtGeo = trackGeo(new THREE.CylinderGeometry(0.145, 0.24, 0.42, 18));
  const skirt = new THREE.Mesh(skirtGeo, skirtMat);
  skirt.position.y = -0.11;
  skirt.castShadow = true;
  pelvis.add(skirt);

  // Gold waist belt
  const beltGeo = trackGeo(new THREE.CylinderGeometry(0.148, 0.148, 0.045, 18));
  const belt = new THREE.Mesh(beltGeo, goldMat);
  belt.position.y = 0.09;
  pelvis.add(belt);

  // Articulated Legs
  const thighGeo = trackGeo(new THREE.CylinderGeometry(0.068, 0.056, 0.42, 12));
  thighGeo.translate(0, -0.21, 0);
  const calfGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.04, 0.36, 12));
  calfGeo.translate(0, -0.18, 0);
  const bootShaftGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.044, 0.16, 12));
  const bootFootGeo = trackGeo(new THREE.BoxGeometry(0.09, 0.06, 0.19));

  const buildLeg = (side: -1 | 1) => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.095, -0.04, 0);

    const thigh = new THREE.Mesh(thighGeo, skinMat);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.41, 0);
    hip.add(knee);

    const calf = new THREE.Mesh(calfGeo, skinMat);
    calf.castShadow = true;
    knee.add(calf);

    const bootShaft = new THREE.Mesh(bootShaftGeo, bootMat);
    bootShaft.position.set(0, -0.34, 0);
    bootShaft.castShadow = true;
    knee.add(bootShaft);

    const bootFoot = new THREE.Mesh(bootFootGeo, bootMat);
    bootFoot.position.set(0, -0.41, 0.045);
    bootFoot.castShadow = true;
    knee.add(bootFoot);

    pelvis.add(hip);
    return { hip, knee };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // Torso Pivot
  const torso = new THREE.Group();
  torso.position.set(0, 0.1, 0);
  pelvis.add(torso);

  const torsoGeo = trackGeo(new THREE.CylinderGeometry(0.165, 0.135, 0.44, 16));
  const torsoMesh = new THREE.Mesh(torsoGeo, jacketMat);
  torsoMesh.position.y = 0.22;
  torsoMesh.scale.set(1.12, 1, 0.78);
  torsoMesh.castShadow = true;
  torso.add(torsoMesh);

  // Inner white blouse accent
  const blouseGeo = trackGeo(new THREE.BoxGeometry(0.13, 0.34, 0.06));
  const blouse = new THREE.Mesh(blouseGeo, blouseMat);
  blouse.position.set(0, 0.26, 0.105);
  torso.add(blouse);

  // Articulated Arms
  const upperArmGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.038, 0.27, 10));
  upperArmGeo.translate(0, -0.135, 0);
  const forearmGeo = trackGeo(new THREE.CylinderGeometry(0.036, 0.03, 0.25, 10));
  forearmGeo.translate(0, -0.125, 0);
  const handGeo = trackGeo(new THREE.SphereGeometry(0.038, 10, 10));

  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.21, 0.41, 0);

    const upper = new THREE.Mesh(upperArmGeo, jacketMat);
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.26, 0);
    shoulder.add(elbow);

    const fore = new THREE.Mesh(forearmGeo, skinMat);
    fore.castShadow = true;
    elbow.add(fore);

    const hand = new THREE.Mesh(handGeo, skinMat);
    hand.position.set(0, -0.26, 0);
    elbow.add(hand);

    torso.add(shoulder);
    return { shoulder, elbow, hand };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Chic leather handbag hanging from left forearm
  const bagGeo = trackGeo(new THREE.BoxGeometry(0.08, 0.16, 0.2));
  const bagMesh = new THREE.Mesh(bagGeo, bagMat);
  bagMesh.position.set(-0.04, -0.24, 0.02);
  bagMesh.castShadow = true;
  leftArm.elbow.add(bagMesh);

  // Neck & Head Group
  const neck = new THREE.Group();
  neck.position.set(0, 0.45, 0);
  torso.add(neck);

  const neckGeo = trackGeo(new THREE.CylinderGeometry(0.048, 0.056, 0.11, 12));
  const neckMesh = new THREE.Mesh(neckGeo, skinMat);
  neckMesh.position.y = 0.05;
  neck.add(neckMesh);

  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.19, 0.01);
  neck.add(headGroup);

  const headGeo = trackGeo(new THREE.SphereGeometry(0.132, 20, 18));
  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.scale.set(0.92, 1.08, 0.96);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Nose
  const noseGeo = trackGeo(new THREE.ConeGeometry(0.018, 0.045, 8));
  noseGeo.rotateX(Math.PI / 2);
  const nose = new THREE.Mesh(noseGeo, skinMat);
  nose.position.set(0, -0.005, 0.132);
  headGroup.add(nose);

  // Gold earrings
  const earringGeo = trackGeo(new THREE.TorusGeometry(0.018, 0.004, 6, 12));
  [-0.125, 0.125].forEach((ex) => {
    const ear = new THREE.Mesh(earringGeo, goldMat);
    ear.position.set(ex, -0.025, 0.0);
    ear.rotation.y = Math.PI / 2;
    headGroup.add(ear);
  });

  // Flowing dark hair + animated ponytail
  const hairTopGeo = trackGeo(
    new THREE.SphereGeometry(0.142, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
  );
  const hairTop = new THREE.Mesh(hairTopGeo, hairMat);
  hairTop.position.set(0, 0.018, -0.012);
  hairTop.scale.set(0.95, 1.05, 1.02);
  hairTop.castShadow = true;
  headGroup.add(hairTop);

  const sideLockGeo = trackGeo(new THREE.CapsuleGeometry(0.036, 0.16, 4, 8));
  [-0.105, 0.105].forEach((sx) => {
    const lock = new THREE.Mesh(sideLockGeo, hairMat);
    lock.position.set(sx, -0.04, 0.02);
    lock.rotation.z = sx < 0 ? 0.14 : -0.14;
    headGroup.add(lock);
  });

  const ponytailPivot = new THREE.Group();
  ponytailPivot.position.set(0, 0.02, -0.13);
  headGroup.add(ponytailPivot);

  const ponytailGeo = trackGeo(new THREE.ConeGeometry(0.068, 0.34, 10));
  ponytailGeo.rotateX(Math.PI);
  ponytailGeo.translate(0, -0.16, 0);
  const ponytail = new THREE.Mesh(ponytailGeo, hairMat);
  ponytail.rotation.x = 0.25;
  ponytail.castShadow = true;
  ponytailPivot.add(ponytail);

  // Expressive Eyes
  const scleraGeo = trackGeo(new THREE.SphereGeometry(0.024, 12, 10));
  const irisGeo = trackGeo(new THREE.SphereGeometry(0.015, 10, 8));

  const buildEye = (side: -1 | 1) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.048, 0.026, 0.114);

    const sclera = new THREE.Mesh(scleraGeo, eyeWhiteMat);
    sclera.scale.set(1.1, 0.85, 0.6);
    eyeGroup.add(sclera);

    const iris = new THREE.Mesh(irisGeo, irisMat);
    iris.position.set(0, 0, 0.011);
    eyeGroup.add(iris);

    headGroup.add(eyeGroup);
    return eyeGroup;
  };

  const leftEye = buildEye(-1);
  const rightEye = buildEye(1);

  // Expressive Eyebrows
  const browGeo = trackGeo(new THREE.BoxGeometry(0.046, 0.011, 0.014));
  const leftBrow = new THREE.Mesh(browGeo, hairMat);
  leftBrow.position.set(-0.048, 0.058, 0.12);
  headGroup.add(leftBrow);

  const rightBrow = new THREE.Mesh(browGeo, hairMat);
  rightBrow.position.set(0.048, 0.058, 0.12);
  headGroup.add(rightBrow);

  // Expressive Lips / Mouth
  const mouthGeo = trackGeo(new THREE.SphereGeometry(0.024, 12, 10));
  const mouthMesh = new THREE.Mesh(mouthGeo, lipMat);
  mouthMesh.position.set(0, -0.055, 0.118);
  mouthMesh.scale.set(1.35, 0.38, 0.55);
  headGroup.add(mouthMesh);

  // Animation state variables
  let state: NpcMoodState = 'idle';
  let stateTimer = 0;
  let walkCycle = 0;
  let currentPosZ = START_Z;
  let currentRotY = START_ROT_Y;
  let blinkTimer = 2.4;

  const damp = THREE.MathUtils.damp;

  return {
    root,
    getPosition() {
      return { x: root.position.x, z: root.position.z };
    },
    getState() {
      return state;
    },
    setState(next: NpcMoodState) {
      state = next;
      stateTimer = 0;
    },
    reset() {
      state = 'idle';
      stateTimer = 0;
      walkCycle = 0;
      currentPosZ = START_Z;
      currentRotY = START_ROT_Y;
      root.position.set(START_X, START_Y, START_Z);
      root.rotation.y = START_ROT_Y;
      pelvis.position.y = 0.88;
      pelvis.rotation.set(0, 0, 0);
      torso.rotation.set(0, 0, 0);
      headGroup.rotation.set(0, 0, 0);
      leftLeg.hip.rotation.set(0, 0, 0);
      leftLeg.knee.rotation.set(0, 0, 0);
      rightLeg.hip.rotation.set(0, 0, 0);
      rightLeg.knee.rotation.set(0, 0, 0);
      leftArm.shoulder.rotation.set(0, 0, 0);
      leftArm.elbow.rotation.set(0, 0, 0);
      rightArm.shoulder.rotation.set(0, 0, 0);
      rightArm.elbow.rotation.set(0, 0, 0);
      leftBrow.rotation.z = 0;
      rightBrow.rotation.z = 0;
      mouthMesh.scale.set(1.35, 0.38, 0.55);
    },
    update(dt: number, elapsed: number, carX: number, carZ: number) {
      stateTimer += dt;
      blinkTimer -= dt;
      let isBlinking = false;
      if (blinkTimer <= 0) {
        isBlinking = true;
        if (blinkTimer < -0.12) {
          blinkTimer = 2.2 + Math.sin(elapsed * 1.7) * 1.1;
        }
      }

      // Compute head angle toward car when close
      const dx = carX - root.position.x;
      const dz = carZ - root.position.z;
      const distToCar = Math.hypot(dx, dz);
      const worldYawToCar = Math.atan2(dx, dz);
      let relHeadYaw = worldYawToCar - currentRotY;
      while (relHeadYaw > Math.PI) relHeadYaw -= Math.PI * 2;
      while (relHeadYaw < -Math.PI) relHeadYaw += Math.PI * 2;
      relHeadYaw = THREE.MathUtils.clamp(relHeadYaw, -0.75, 0.75);

      if (state === 'idle') {
        // Subtle weight-shift idle & gentle breathing
        const sway = Math.sin(elapsed * 1.45) * 0.04;
        pelvis.position.y = damp(pelvis.position.y, 0.88 + Math.sin(elapsed * 2.9) * 0.008, 8, dt);
        pelvis.rotation.z = damp(pelvis.rotation.z, sway, 6, dt);
        torso.rotation.x = damp(torso.rotation.x, Math.sin(elapsed * 2.1) * 0.025, 6, dt);

        leftLeg.hip.rotation.x = damp(leftLeg.hip.rotation.x, 0.03, 6, dt);
        rightLeg.hip.rotation.x = damp(rightLeg.hip.rotation.x, -0.03, 6, dt);
        leftLeg.knee.rotation.x = damp(leftLeg.knee.rotation.x, 0.04, 6, dt);
        rightLeg.knee.rotation.x = damp(rightLeg.knee.rotation.x, 0.04, 6, dt);

        leftArm.shoulder.rotation.set(
          damp(leftArm.shoulder.rotation.x, Math.sin(elapsed * 1.4) * 0.05, 6, dt),
          0,
          damp(leftArm.shoulder.rotation.z, -0.1, 6, dt),
        );
        leftArm.elbow.rotation.x = damp(leftArm.elbow.rotation.x, -0.42, 6, dt);

        rightArm.shoulder.rotation.set(
          damp(rightArm.shoulder.rotation.x, -Math.sin(elapsed * 1.4) * 0.05, 6, dt),
          0,
          damp(rightArm.shoulder.rotation.z, 0.08, 6, dt),
        );
        rightArm.elbow.rotation.x = damp(rightArm.elbow.rotation.x, -0.18, 6, dt);

        const lookTarget = distToCar < 16 ? relHeadYaw : Math.sin(elapsed * 0.6) * 0.25;
        headGroup.rotation.y = damp(headGroup.rotation.y, lookTarget, 5, dt);
        headGroup.rotation.z = damp(headGroup.rotation.z, 0.04 * Math.sin(elapsed * 0.9), 5, dt);

        leftBrow.rotation.z = damp(leftBrow.rotation.z, 0.06, 8, dt);
        rightBrow.rotation.z = damp(rightBrow.rotation.z, -0.06, 8, dt);
        mouthMesh.scale.set(
          damp(mouthMesh.scale.x, 1.35, 8, dt),
          damp(mouthMesh.scale.y, 0.38, 8, dt),
          0.55,
        );
        const eyeY = isBlinking ? 0.1 : 0.92;
        leftEye.scale.y = eyeY;
        rightEye.scale.y = eyeY;
      } else if (state === 'listening') {
        // Skeptical pose: hand on hip, head tilt, one raised eyebrow!
        headGroup.rotation.y = damp(headGroup.rotation.y, relHeadYaw, 8, dt);
        headGroup.rotation.z = damp(headGroup.rotation.z, 0.18, 7, dt);
        torso.rotation.y = damp(torso.rotation.y, relHeadYaw * 0.35, 6, dt);

        // Right hand on hip
        rightArm.shoulder.rotation.z = damp(rightArm.shoulder.rotation.z, 0.55, 8, dt);
        rightArm.shoulder.rotation.x = damp(rightArm.shoulder.rotation.x, -0.15, 8, dt);
        rightArm.elbow.rotation.x = damp(rightArm.elbow.rotation.x, -1.25, 8, dt);

        // Left brow raised skeptically, right brow flat
        leftBrow.position.y = damp(leftBrow.position.y, 0.074, 10, dt);
        leftBrow.rotation.z = damp(leftBrow.rotation.z, 0.26, 10, dt);
        rightBrow.position.y = damp(rightBrow.position.y, 0.052, 10, dt);
        rightBrow.rotation.z = damp(rightBrow.rotation.z, -0.1, 10, dt);

        // Side-eye squint
        const eyeY = isBlinking ? 0.1 : 0.65;
        leftEye.scale.y = eyeY;
        rightEye.scale.y = eyeY;
        mouthMesh.scale.set(
          damp(mouthMesh.scale.x, 0.95, 8, dt),
          damp(mouthMesh.scale.y, 0.28, 8, dt),
          0.55,
        );
      } else if (state === 'reacting') {
        // Funny sassy outburst: angry comedic brows, wide eyes, dismissive hand gesture, talking lips!
        headGroup.rotation.y = damp(
          headGroup.rotation.y,
          relHeadYaw + Math.sin(elapsed * 16) * 0.14,
          14,
          dt,
        );
        headGroup.rotation.z = damp(headGroup.rotation.z, Math.sin(elapsed * 11) * 0.12, 12, dt);
        torso.rotation.x = damp(torso.rotation.x, 0.12, 10, dt);

        // Right arm snapping up in comedic "get lost!" wave
        rightArm.shoulder.rotation.x = damp(
          rightArm.shoulder.rotation.x,
          -1.35 + Math.sin(elapsed * 18) * 0.28,
          14,
          dt,
        );
        rightArm.shoulder.rotation.z = damp(rightArm.shoulder.rotation.z, 0.42, 12, dt);
        rightArm.elbow.rotation.x = damp(
          rightArm.elbow.rotation.x,
          -0.65 + Math.cos(elapsed * 18) * 0.3,
          14,
          dt,
        );

        // Angry comedic V-shaped eyebrows
        leftBrow.position.y = damp(leftBrow.position.y, 0.05, 14, dt);
        rightBrow.position.y = damp(rightBrow.position.y, 0.05, 14, dt);
        leftBrow.rotation.z = damp(leftBrow.rotation.z, -0.45, 14, dt);
        rightBrow.rotation.z = damp(rightBrow.rotation.z, 0.45, 14, dt);

        // Wide outraged eyes
        leftEye.scale.y = 1.32;
        rightEye.scale.y = 1.32;

        // Talking mouth animation
        const talkOpen = 0.45 + Math.abs(Math.sin(elapsed * 22)) * 0.95;
        mouthMesh.scale.set(1.25, talkOpen, 0.65);
        ponytailPivot.rotation.z = Math.sin(elapsed * 14) * 0.22;
      } else if (state === 'turning') {
        // Spin 180 degrees away from the road (+Z along sidewalk) with hair whip
        const targetRot = 0.08;
        currentRotY = damp(currentRotY, targetRot, 7, dt);
        root.rotation.y = currentRotY;
        ponytailPivot.rotation.z = damp(ponytailPivot.rotation.z, -0.45, 9, dt);
        headGroup.rotation.y = damp(headGroup.rotation.y, 0, 8, dt);
        headGroup.rotation.z = damp(headGroup.rotation.z, 0, 8, dt);
        rightArm.shoulder.rotation.x = damp(rightArm.shoulder.rotation.x, 0, 8, dt);
        rightArm.shoulder.rotation.z = damp(rightArm.shoulder.rotation.z, 0.08, 8, dt);
        rightArm.elbow.rotation.x = damp(rightArm.elbow.rotation.x, -0.2, 8, dt);
        mouthMesh.scale.set(1.0, 0.3, 0.55);

        if (Math.abs(currentRotY - targetRot) < 0.06 || stateTimer > 0.7) {
          state = 'walking_away';
          stateTimer = 0;
        }
      } else if (state === 'walking_away') {
        // Articulated brisk walk cycle down the sidewalk (+Z)
        const walkSpeed = 1.75; // m/s brisk strut
        currentPosZ += walkSpeed * dt;
        root.position.z = currentPosZ;

        walkCycle += dt * 7.8;
        const swing = Math.sin(walkCycle);
        const oppSwing = -swing;

        // Vertical stride bob
        pelvis.position.y = 0.88 + Math.abs(Math.cos(walkCycle)) * 0.042;
        pelvis.rotation.z = swing * 0.055;
        pelvis.rotation.y = swing * 0.06;
        torso.rotation.x = 0.06;
        torso.rotation.y = -swing * 0.07;

        // Legs + knee bend on lift phase
        leftLeg.hip.rotation.x = swing * 0.48;
        rightLeg.hip.rotation.x = oppSwing * 0.48;
        leftLeg.knee.rotation.x = Math.max(0, -Math.cos(walkCycle)) * 0.65;
        rightLeg.knee.rotation.x = Math.max(0, Math.cos(walkCycle)) * 0.65;

        // Opposite arm swing (left arm carries handbag slightly bent)
        leftArm.shoulder.rotation.x = oppSwing * 0.28;
        leftArm.elbow.rotation.x = -0.48;
        rightArm.shoulder.rotation.x = swing * 0.42;
        rightArm.elbow.rotation.x = -0.24 - Math.max(0, swing) * 0.2;

        // Ponytail bounce
        ponytailPivot.rotation.x = 0.25 + Math.abs(swing) * 0.18;
        ponytailPivot.rotation.z = Math.sin(walkCycle * 0.5) * 0.14;

        // Calm annoyed expression while walking away
        leftBrow.rotation.z = damp(leftBrow.rotation.z, -0.24, 6, dt);
        rightBrow.rotation.z = damp(rightBrow.rotation.z, 0.24, 6, dt);
        leftEye.scale.y = isBlinking ? 0.1 : 0.85;
        rightEye.scale.y = isBlinking ? 0.1 : 0.85;

        if (currentPosZ >= 66.5) {
          state = 'resting';
          stateTimer = 0;
        }
      } else if (state === 'resting') {
        // Stands casually by the far bench facing away from the avenue
        pelvis.position.y = damp(pelvis.position.y, 0.88, 6, dt);
        pelvis.rotation.set(0, 0, damp(pelvis.rotation.z, 0.03 * Math.sin(elapsed), 5, dt));
        torso.rotation.x = damp(torso.rotation.x, 0, 6, dt);
        torso.rotation.y = damp(torso.rotation.y, 0, 6, dt);

        leftLeg.hip.rotation.x = damp(leftLeg.hip.rotation.x, 0, 6, dt);
        rightLeg.hip.rotation.x = damp(rightLeg.hip.rotation.x, 0, 6, dt);
        leftLeg.knee.rotation.x = damp(leftLeg.knee.rotation.x, 0, 6, dt);
        rightLeg.knee.rotation.x = damp(rightLeg.knee.rotation.x, 0, 6, dt);

        leftArm.shoulder.rotation.x = damp(leftArm.shoulder.rotation.x, 0, 6, dt);
        rightArm.shoulder.rotation.x = damp(rightArm.shoulder.rotation.x, 0, 6, dt);
        leftArm.elbow.rotation.x = damp(leftArm.elbow.rotation.x, -0.45, 6, dt);
        rightArm.elbow.rotation.x = damp(rightArm.elbow.rotation.x, -0.25, 6, dt);
        ponytailPivot.rotation.z = damp(ponytailPivot.rotation.z, 0, 5, dt);

        leftEye.scale.y = isBlinking ? 0.1 : 0.92;
        rightEye.scale.y = isBlinking ? 0.1 : 0.92;
      }
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
