import * as THREE from 'three';

export type MaleGroupState = 'idle' | 'confronting' | 'listening_apology' | 'laughing';

interface MaleMemberRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftEye: THREE.Group;
  rightEye: THREE.Group;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  mouth: THREE.Mesh;
  baseRotY: number;
  phaseOffset: number;
}

export interface MaleNpcGroup {
  id: number;
  centerX: number;
  centerZ: number;
  state: MaleGroupState;
  speakerIndex: number;
  stationarySec: number;
  interacted: boolean;
  members: MaleMemberRig[];
}

export interface MaleNpcSystem {
  root: THREE.Group;
  groups: MaleNpcGroup[];
  reset: () => void;
  update: (dt: number, elapsed: number, carX: number, carZ: number) => void;
  dispose: () => void;
}

interface MemberStyle {
  jacketHex: number;
  shirtHex: number;
  pantsHex: number;
  skinHex: number;
  hairHex: number;
  heightScale: number;
  hasPapaq: boolean;
  hasBeard: boolean;
  offsetX: number;
  offsetZ: number;
  rotY: number;
}

export function buildMaleNpcGroups(contactShadowTex: THREE.Texture): MaleNpcSystem {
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

  // Shared geometries for high performance on school computers
  const shadowGeo = trackGeo(new THREE.PlaneGeometry(0.95, 0.95));
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
  );

  const legGeo = trackGeo(new THREE.CylinderGeometry(0.082, 0.064, 0.84, 10));
  legGeo.translate(0, -0.42, 0);
  const shoeGeo = trackGeo(new THREE.BoxGeometry(0.11, 0.075, 0.22));
  const torsoGeo = trackGeo(new THREE.CylinderGeometry(0.21, 0.175, 0.54, 12));
  const shirtGeo = trackGeo(new THREE.BoxGeometry(0.14, 0.36, 0.07));
  const upperArmGeo = trackGeo(new THREE.CylinderGeometry(0.056, 0.048, 0.29, 8));
  upperArmGeo.translate(0, -0.145, 0);
  const foreArmGeo = trackGeo(new THREE.CylinderGeometry(0.045, 0.036, 0.26, 8));
  foreArmGeo.translate(0, -0.13, 0);
  const handGeo = trackGeo(new THREE.SphereGeometry(0.044, 8, 8));
  const neckGeo = trackGeo(new THREE.CylinderGeometry(0.058, 0.068, 0.1, 10));
  const headGeo = trackGeo(new THREE.SphereGeometry(0.142, 16, 14));
  const noseGeo = trackGeo(new THREE.ConeGeometry(0.022, 0.05, 8));
  noseGeo.rotateX(Math.PI / 2);
  const hairCapGeo = trackGeo(
    new THREE.SphereGeometry(0.148, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
  );
  const papaqGeo = trackGeo(new THREE.CylinderGeometry(0.165, 0.145, 0.16, 14));
  const mustacheGeo = trackGeo(new THREE.BoxGeometry(0.078, 0.018, 0.024));
  const beardGeo = trackGeo(new THREE.SphereGeometry(0.115, 12, 10, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55));
  const scleraGeo = trackGeo(new THREE.SphereGeometry(0.024, 10, 8));
  const irisGeo = trackGeo(new THREE.SphereGeometry(0.015, 8, 8));
  const browGeo = trackGeo(new THREE.BoxGeometry(0.052, 0.014, 0.016));
  const mouthGeo = trackGeo(new THREE.SphereGeometry(0.026, 10, 8));

  const shoeMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.2 }),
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
  const papaqMat = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1e1b18, roughness: 0.92 }),
  );

  const buildMember = (
    groupX: number,
    groupZ: number,
    style: MemberStyle,
    phaseOffset: number,
  ): MaleMemberRig => {
    const mRoot = new THREE.Group();
    mRoot.position.set(groupX + style.offsetX, 0.16, groupZ + style.offsetZ);
    mRoot.rotation.y = style.rotY;
    mRoot.scale.setScalar(style.heightScale);

    const jacketMat = trackMat(
      new THREE.MeshStandardMaterial({ color: style.jacketHex, roughness: 0.58, metalness: 0.12 }),
    );
    const shirtMat = trackMat(
      new THREE.MeshStandardMaterial({ color: style.shirtHex, roughness: 0.72 }),
    );
    const pantsMat = trackMat(
      new THREE.MeshStandardMaterial({ color: style.pantsHex, roughness: 0.78 }),
    );
    const skinMat = trackMat(
      new THREE.MeshStandardMaterial({ color: style.skinHex, roughness: 0.6 }),
    );
    const hairMat = trackMat(
      new THREE.MeshStandardMaterial({ color: style.hairHex, roughness: 0.72 }),
    );

    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.y = 0.015;
    mRoot.add(shadow);

    const pelvis = new THREE.Group();
    pelvis.position.set(0, 0.92, 0);
    mRoot.add(pelvis);

    [-0.105, 0.105].forEach((lx) => {
      const leg = new THREE.Mesh(legGeo, pantsMat);
      leg.position.set(lx, 0, 0);
      leg.castShadow = true;
      pelvis.add(leg);

      const shoe = new THREE.Mesh(shoeGeo, shoeMat);
      shoe.position.set(lx, -0.87, 0.045);
      shoe.castShadow = true;
      pelvis.add(shoe);
    });

    const torso = new THREE.Group();
    torso.position.set(0, 0.06, 0);
    pelvis.add(torso);

    const chest = new THREE.Mesh(torsoGeo, jacketMat);
    chest.position.y = 0.27;
    chest.scale.set(1.16, 1, 0.76);
    chest.castShadow = true;
    torso.add(chest);

    const shirt = new THREE.Mesh(shirtGeo, shirtMat);
    shirt.position.set(0, 0.31, 0.13);
    torso.add(shirt);

    const buildArm = (side: -1 | 1) => {
      const shoulder = new THREE.Group();
      shoulder.position.set(side * 0.25, 0.49, 0);

      const upper = new THREE.Mesh(upperArmGeo, jacketMat);
      upper.castShadow = true;
      shoulder.add(upper);

      const elbow = new THREE.Group();
      elbow.position.set(0, -0.28, 0);
      shoulder.add(elbow);

      const fore = new THREE.Mesh(foreArmGeo, jacketMat);
      fore.castShadow = true;
      elbow.add(fore);

      const hand = new THREE.Mesh(handGeo, skinMat);
      hand.position.set(0, -0.27, 0);
      elbow.add(hand);

      torso.add(shoulder);
      return { shoulder, elbow };
    };

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);

    const neck = new THREE.Mesh(neckGeo, skinMat);
    neck.position.set(0, 0.56, 0);
    torso.add(neck);

    const head = new THREE.Group();
    head.position.set(0, 0.72, 0.01);
    torso.add(head);

    const headMesh = new THREE.Mesh(headGeo, skinMat);
    headMesh.scale.set(0.94, 1.08, 0.98);
    headMesh.castShadow = true;
    head.add(headMesh);

    const nose = new THREE.Mesh(noseGeo, skinMat);
    nose.position.set(0, -0.005, 0.14);
    head.add(nose);

    const hairCap = new THREE.Mesh(hairCapGeo, hairMat);
    hairCap.position.set(0, 0.02, -0.01);
    hairCap.scale.set(0.96, 1.05, 1.0);
    head.add(hairCap);

    if (style.hasPapaq) {
      const papaq = new THREE.Mesh(papaqGeo, papaqMat);
      papaq.position.set(0, 0.13, -0.01);
      papaq.castShadow = true;
      head.add(papaq);
    }

    // Signature Azerbaijani mustache + optional beard
    const mustache = new THREE.Mesh(mustacheGeo, hairMat);
    mustache.position.set(0, -0.036, 0.135);
    head.add(mustache);

    if (style.hasBeard) {
      const beard = new THREE.Mesh(beardGeo, hairMat);
      beard.position.set(0, -0.04, 0.035);
      beard.scale.set(0.96, 1.02, 0.96);
      head.add(beard);
    }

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

    const leftBrow = new THREE.Mesh(browGeo, hairMat);
    leftBrow.position.set(-0.048, 0.058, 0.13);
    head.add(leftBrow);

    const rightBrow = new THREE.Mesh(browGeo, hairMat);
    rightBrow.position.set(0.048, 0.058, 0.13);
    head.add(rightBrow);

    const mouth = new THREE.Mesh(mouthGeo, mouthMat);
    mouth.position.set(0, -0.065, 0.126);
    mouth.scale.set(1.25, 0.35, 0.55);
    head.add(mouth);

    root.add(mRoot);

    return {
      root: mRoot,
      pelvis,
      torso,
      head,
      leftShoulder: leftArm.shoulder,
      leftElbow: leftArm.elbow,
      rightShoulder: rightArm.shoulder,
      rightElbow: rightArm.elbow,
      leftEye,
      rightEye,
      leftBrow,
      rightBrow,
      mouth,
      baseRotY: style.rotY,
      phaseOffset,
    };
  };

  // 3 Sidewalk Groups placed cleanly around the city avenues
  const groupConfigs: { x: number; z: number; members: MemberStyle[] }[] = [
    {
      // Group 0: West Boulevard Sidewalk (right near Plaza)
      x: -12.8,
      z: 18.0,
      members: [
        {
          jacketHex: 0x1e293b,
          shirtHex: 0xe2e8f0,
          pantsHex: 0x0f172a,
          skinHex: 0xdfb18d,
          hairHex: 0x1b120d,
          heightScale: 1.03,
          hasPapaq: false,
          hasBeard: true,
          offsetX: 0,
          offsetZ: -0.9,
          rotY: Math.PI * 0.35,
        },
        {
          jacketHex: 0x7f1d1d,
          shirtHex: 0xf8fafc,
          pantsHex: 0x1e293b,
          skinHex: 0xe8be9e,
          hairHex: 0x221611,
          heightScale: 0.99,
          hasPapaq: true,
          hasBeard: false,
          offsetX: -0.75,
          offsetZ: 0.35,
          rotY: Math.PI * 0.52,
        },
        {
          jacketHex: 0x1e3a5f,
          shirtHex: 0xf1f5f9,
          pantsHex: 0x111827,
          skinHex: 0xd9a884,
          hairHex: 0x140d09,
          heightScale: 1.05,
          hasPapaq: false,
          hasBeard: true,
          offsetX: 0.2,
          offsetZ: 1.05,
          rotY: Math.PI * 0.72,
        },
      ],
    },
    {
      // Group 1: North-East Boulevard Sidewalk
      x: 12.8,
      z: -34.0,
      members: [
        {
          jacketHex: 0x365314,
          shirtHex: 0xf8fafc,
          pantsHex: 0x1e293b,
          skinHex: 0xe5b896,
          hairHex: 0x1e140f,
          heightScale: 1.02,
          hasPapaq: false,
          hasBeard: false,
          offsetX: 0,
          offsetZ: -0.85,
          rotY: -Math.PI * 0.35,
        },
        {
          jacketHex: 0x27272a,
          shirtHex: 0xcbd5e1,
          pantsHex: 0x09090b,
          skinHex: 0xd9a680,
          hairHex: 0x17100c,
          heightScale: 1.06,
          hasPapaq: true,
          hasBeard: true,
          offsetX: 0.75,
          offsetZ: 0.25,
          rotY: -Math.PI * 0.5,
        },
        {
          jacketHex: 0x4c1d95,
          shirtHex: 0xf8fafc,
          pantsHex: 0x1f2937,
          skinHex: 0xebbda0,
          hairHex: 0x261a14,
          heightScale: 0.98,
          hasPapaq: false,
          hasBeard: false,
          offsetX: -0.15,
          offsetZ: 0.95,
          rotY: -Math.PI * 0.72,
        },
      ],
    },
    {
      // Group 2: North-West Avenue Sidewalk
      x: -36.0,
      z: -12.8,
      members: [
        {
          jacketHex: 0x334155,
          shirtHex: 0xf8fafc,
          pantsHex: 0x0f172a,
          skinHex: 0xe2b492,
          hairHex: 0x19100b,
          heightScale: 1.04,
          hasPapaq: false,
          hasBeard: true,
          offsetX: -0.75,
          offsetZ: 0,
          rotY: 0.25,
        },
        {
          jacketHex: 0x78350f,
          shirtHex: 0xe2e8f0,
          pantsHex: 0x1e293b,
          skinHex: 0xd7a37e,
          hairHex: 0x211510,
          heightScale: 1.0,
          hasPapaq: true,
          hasBeard: false,
          offsetX: 0.75,
          offsetZ: -0.25,
          rotY: -0.35,
        },
      ],
    },
  ];

  const groups: MaleNpcGroup[] = groupConfigs.map((cfg, idx) => ({
    id: idx,
    centerX: cfg.x,
    centerZ: cfg.z,
    state: 'idle',
    speakerIndex: 0,
    stationarySec: 0,
    interacted: false,
    members: cfg.members.map((m, mIdx) =>
      buildMember(cfg.x, cfg.z, m, idx * 2.1 + mIdx * 1.3),
    ),
  }));

  const damp = THREE.MathUtils.damp;

  return {
    root,
    groups,
    reset() {
      for (const g of groups) {
        g.state = 'idle';
        g.stationarySec = 0;
        g.interacted = false;
        g.speakerIndex = 0;
        for (const m of g.members) {
          m.root.rotation.y = m.baseRotY;
          m.torso.rotation.set(0, 0, 0);
          m.head.rotation.set(0, 0, 0);
          m.leftBrow.rotation.z = 0;
          m.rightBrow.rotation.z = 0;
          m.mouth.scale.set(1.25, 0.35, 0.55);
        }
      }
    },
    update(dt: number, elapsed: number, carX: number, carZ: number) {
      for (const g of groups) {
        for (let idx = 0; idx < g.members.length; idx++) {
          const m = g.members[idx];
          const t = elapsed + m.phaseOffset;
          const isSpeaker = idx === g.speakerIndex;

          const dx = carX - m.root.position.x;
          const dz = carZ - m.root.position.z;
          const yawToCar = Math.atan2(dx, dz);

          if (g.state === 'idle') {
            m.root.rotation.y = damp(m.root.rotation.y, m.baseRotY, 5, dt);
            m.pelvis.rotation.z = damp(m.pelvis.rotation.z, Math.sin(t * 1.2) * 0.03, 5, dt);
            m.torso.rotation.x = damp(m.torso.rotation.x, 0, 6, dt);
            m.head.rotation.y = damp(m.head.rotation.y, Math.sin(t * 1.6) * 0.22, 5, dt);
            m.head.rotation.z = damp(m.head.rotation.z, Math.sin(t * 0.9) * 0.05, 5, dt);

            // Casual conversational hand gestures
            m.rightShoulder.rotation.x = damp(
              m.rightShoulder.rotation.x,
              -0.25 + Math.sin(t * 2.3) * 0.16,
              6,
              dt,
            );
            m.rightElbow.rotation.x = damp(
              m.rightElbow.rotation.x,
              -0.85 + Math.cos(t * 2.3) * 0.25,
              6,
              dt,
            );
            m.leftShoulder.rotation.x = damp(m.leftShoulder.rotation.x, 0.05, 6, dt);
            m.leftElbow.rotation.x = damp(m.leftElbow.rotation.x, -0.32, 6, dt);

            m.leftBrow.rotation.z = damp(m.leftBrow.rotation.z, 0.04, 8, dt);
            m.rightBrow.rotation.z = damp(m.rightBrow.rotation.z, -0.04, 8, dt);
            m.leftEye.scale.y = 0.9;
            m.rightEye.scale.y = 0.9;
            m.mouth.scale.set(1.2, 0.32, 0.55);
          } else if (g.state === 'confronting') {
            // Turn toward the car!
            m.root.rotation.y = damp(m.root.rotation.y, yawToCar, 8, dt);
            m.head.rotation.y = damp(m.head.rotation.y, 0, 8, dt);

            if (isSpeaker) {
              // Comedic tough-guy stance: leaning forward, furrowed brows, wide hands "nə baxsan?!"
              m.torso.rotation.x = damp(m.torso.rotation.x, 0.16, 10, dt);
              m.head.rotation.z = damp(m.head.rotation.z, Math.sin(t * 9) * 0.12, 10, dt);
              m.leftShoulder.rotation.z = damp(m.leftShoulder.rotation.z, -0.58, 10, dt);
              m.rightShoulder.rotation.z = damp(m.rightShoulder.rotation.z, 0.58, 10, dt);
              m.leftShoulder.rotation.x = damp(m.leftShoulder.rotation.x, -0.55, 10, dt);
              m.rightShoulder.rotation.x = damp(m.rightShoulder.rotation.x, -0.55, 10, dt);
              m.leftElbow.rotation.x = damp(m.leftElbow.rotation.x, -0.85, 10, dt);
              m.rightElbow.rotation.x = damp(m.rightElbow.rotation.x, -0.85, 10, dt);

              m.leftBrow.rotation.z = damp(m.leftBrow.rotation.z, -0.42, 12, dt);
              m.rightBrow.rotation.z = damp(m.rightBrow.rotation.z, 0.42, 12, dt);
              m.leftEye.scale.y = 1.25;
              m.rightEye.scale.y = 1.25;
              m.mouth.scale.set(1.3, 0.45 + Math.abs(Math.sin(t * 20)) * 0.8, 0.65);
            } else {
              // Buddies fold arms / squint dramatically backing him up
              m.torso.rotation.x = damp(m.torso.rotation.x, 0.08, 8, dt);
              m.leftBrow.rotation.z = damp(m.leftBrow.rotation.z, -0.28, 10, dt);
              m.rightBrow.rotation.z = damp(m.rightBrow.rotation.z, 0.28, 10, dt);
              m.leftEye.scale.y = 0.55;
              m.rightEye.scale.y = 0.55;
            }
          } else if (g.state === 'listening_apology') {
            m.root.rotation.y = damp(m.root.rotation.y, yawToCar, 8, dt);
            m.torso.rotation.x = damp(m.torso.rotation.x, -0.04, 8, dt);
            m.leftBrow.rotation.z = damp(m.leftBrow.rotation.z, 0.14, 10, dt);
            m.rightBrow.rotation.z = damp(m.rightBrow.rotation.z, -0.14, 10, dt);
            m.leftEye.scale.y = 0.95;
            m.rightEye.scale.y = 0.95;
            m.mouth.scale.set(1.25, 0.35, 0.55);
          } else if (g.state === 'laughing') {
            // Whole group bursts out laughing! Heads tilt back, chests rock, happy squinted eyes, big open laughs
            const laughBob = Math.sin(t * 14);
            m.root.rotation.y = damp(m.root.rotation.y, yawToCar, 6, dt);
            m.torso.rotation.x = damp(m.torso.rotation.x, -0.14 + laughBob * 0.12, 14, dt);
            m.head.rotation.x = damp(m.head.rotation.x, -0.22 + laughBob * 0.14, 14, dt);
            m.head.rotation.z = damp(m.head.rotation.z, Math.cos(t * 9) * 0.1, 12, dt);

            // Friendly wave / knee-slap laugh gesture
            m.rightShoulder.rotation.x = damp(
              m.rightShoulder.rotation.x,
              -0.85 + Math.sin(t * 10) * 0.25,
              12,
              dt,
            );
            m.rightShoulder.rotation.z = damp(m.rightShoulder.rotation.z, 0.32, 12, dt);
            m.rightElbow.rotation.x = damp(m.rightElbow.rotation.x, -0.65, 12, dt);

            m.leftShoulder.rotation.x = damp(m.leftShoulder.rotation.x, -0.25, 10, dt);
            m.leftShoulder.rotation.z = damp(m.leftShoulder.rotation.z, -0.15, 10, dt);
            m.leftElbow.rotation.x = damp(m.leftElbow.rotation.x, -0.9, 10, dt);

            // Happy squinted laughing eyes & raised brows
            m.leftBrow.rotation.z = damp(m.leftBrow.rotation.z, 0.22, 12, dt);
            m.rightBrow.rotation.z = damp(m.rightBrow.rotation.z, -0.22, 12, dt);
            m.leftEye.scale.y = 0.36;
            m.rightEye.scale.y = 0.36;
            m.mouth.scale.set(1.45, 0.7 + Math.abs(Math.sin(t * 16)) * 0.85, 0.7);
          }
        }
      }
    },
    dispose() {
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
