import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AzerbaijaniAnnouncementId, DriveAudioEngine } from './audio';
import { buildVehicleRig, SportsCarRig } from './carBuilder';
import { buildCityPedestrians, CityPedestrianSystem } from './cityPedestrianSystem';
import { buildMaleNpcGroups, MaleNpcGroup, MaleNpcSystem } from './maleNpcBuilder';
import { buildFemaleNpc, FemaleNpcController } from './npcBuilder';
import { createInitialPhysicsState, stepCarPhysics, CarPhysicsState } from './physics';
import { buildPoliceStationAndNpcs, PoliceSystem } from './policeBuilder';
import { loadGameSave, saveGameProgress } from './save';
import {
  createContactShadowTexture,
  createDaySkyTexture,
  createNightSkyTexture,
  createSunsetSkyTexture,
} from './textures';
import { buildTrafficAndPursuitSystem, TrafficAndPursuitSystem } from './trafficSystem';
import {
  AudioSettings,
  CameraMode,
  CAR_PAINTS,
  CarModelId,
  CarPaintId,
  GamePhase,
  getCarSpec,
  GpsDestination,
  InputState,
  MusicPlayerState,
  SavedGameData,
  TelemetrySnapshot,
  TimeOfDayMode,
  WeatherMode,
  WorldMapData,
} from './types';
import {
  buildOpenWorld,
  buildShowroomStage,
  getDistrictName,
  OpenWorldResult,
  ShowroomStage,
} from './worldBuilder';

const _camTargetPos = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _particleDummy = new THREE.Object3D();
const _rainDummy = new THREE.Object3D();

const _dayBg = new THREE.Color(0xc8e4f6);
const _sunsetBg = new THREE.Color(0xd9845b);
const _nightBg = new THREE.Color(0x091326);
const _skyColorScratch = new THREE.Color();

const _daySunColor = new THREE.Color(0xfff5e0);
const _sunsetSunColor = new THREE.Color(0xff9b54);
const _nightSunColor = new THREE.Color(0x6488c4);

interface SparkParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
}

interface RainDrop {
  x: number;
  y: number;
  z: number;
  speed: number;
}

export class DriveEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private isMobileGpu: boolean;

  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private skyDomeMat: THREE.MeshBasicMaterial;
  private daySkyTex: THREE.Texture;
  private sunsetSkyTex: THREE.Texture;
  private nightSkyTex: THREE.Texture;
  private currentSkyPhase: 'day' | 'sunset' | 'night' = 'day';

  private carRig: SportsCarRig;
  private selectedCarId: CarModelId = 'bmw_m4';
  private selectedPaintId: CarPaintId = 'crimson';
  private femaleNpc: FemaleNpcController;
  private maleNpcs: MaleNpcSystem;
  private cityPeds: CityPedestrianSystem;
  private police: PoliceSystem;
  private traffic: TrafficAndPursuitSystem;
  private world: OpenWorldResult;
  private showroom: ShowroomStage;
  private audio: DriveAudioEngine;

  private shadowTex: THREE.Texture;
  private envRT: THREE.WebGLRenderTarget;
  private extraGeos: THREE.BufferGeometry[] = [];
  private extraMats: THREE.Material[] = [];

  private physics: CarPhysicsState;
  private phase: GamePhase = 'title';
  private cameraMode: CameraMode = 'chase';
  private touchInput: Partial<InputState> = {};
  private keysPressed = new Set<string>();

  // Day/Night & Rain State
  private timeMode: TimeOfDayMode = 'auto';
  private weatherMode: WeatherMode = 'auto';
  private timeNormalized = 0.42; // starts bright morning/noon
  private autoWeatherTimer = 0;
  private autoWeatherRain = false;
  private wetness = 0;
  private rainDrops: RainDrop[] = [];
  private rainMesh: THREE.InstancedMesh;

  // Garage Showroom & 360-Degree Playing Orbit Camera State
  private garageYaw = 0.65;
  private garageDragging = false;
  private garagePointerId: number | null = null;
  private garageLastClientX = 0;

  private cameraSensitivity = 1.0;
  private freeCamYaw = 0;
  private freeCamPitch = 0.06;
  private cameraPointerId: number | null = null;
  private cameraLastClientX = 0;
  private cameraLastClientY = 0;
  private cameraReturning = false;

  // GPS 3D Waypoint
  private gpsTarget: GpsDestination | null = null;
  private gpsBeamGroup: THREE.Group;

  // Pursuit / Challenge / Save State
  private wantedLevel = 0;
  private pursuitEvadeTimer = 0;
  private speedViolations = 0;
  private pursuitsEvaded = 0;
  private saveData: SavedGameData;
  private lastSaveMs = 0;

  private particles: SparkParticle[] = [];
  private particleMesh: THREE.InstancedMesh;
  private particleCursor = 0;

  private frameId = 0;
  private lastTimeMs = 0;
  private titleOrbitAngle = 0.55;
  private camHeading = 0;
  private lastHudEmitMs = 0;
  private disposed = false;

  private onTelemetry: (snap: TelemetrySnapshot) => void;
  private onContextLostChange?: (lost: boolean) => void;
  private onAnnouncement?: (text: string | null) => void;
  private onAudioError?: (msg: string) => void;
  private onPolicePromptChange?: (visible: boolean) => void;
  private onEventToast?: (toast: { kind: 'radar' | 'fuel' | 'parking' | 'pursuit'; text: string } | null) => void;

  private npcStationarySec = 0;
  private npcInteracted = false;
  private policeStationarySec = 0;
  private policeInteracted = false;
  private policeWalkElapsed = 0;
  private dialogueBusy = false;

  constructor(
    container: HTMLElement,
    onTelemetry: (snap: TelemetrySnapshot) => void,
    onContextLostChange?: (lost: boolean) => void,
    onAnnouncement?: (text: string | null) => void,
    onAudioError?: (msg: string) => void,
    onPolicePromptChange?: (visible: boolean) => void,
    onEventToast?: (toast: { kind: 'radar' | 'fuel' | 'parking' | 'pursuit'; text: string } | null) => void,
  ) {
    this.container = container;
    this.onTelemetry = onTelemetry;
    this.onContextLostChange = onContextLostChange;
    this.onAnnouncement = onAnnouncement;
    this.onAudioError = onAudioError;
    this.onPolicePromptChange = onPolicePromptChange;
    this.onEventToast = onEventToast;

    this.saveData = loadGameSave();
    this.selectedCarId = this.saveData.selectedCarId;
    this.selectedPaintId = this.saveData.selectedPaintId;
    this.cameraMode = this.saveData.cameraMode;
    this.cameraSensitivity = this.saveData.cameraSensitivity;
    this.timeMode = this.saveData.timeMode;
    this.weatherMode = this.saveData.weatherMode;
    this.speedViolations = this.saveData.speedViolations;
    this.pursuitsEvaded = this.saveData.pursuitsEvaded;

    this.audio = new DriveAudioEngine();
    this.audio.setOnVoiceError((msg) => this.onAudioError?.(msg));
    this.audio.applySettings(this.saveData.audioSettings);
    this.audio.setEngineProfile(getCarSpec(this.selectedCarId).soundProfile);
    if (this.saveData.musicTrackIndex > 0) {
      this.audio.selectTrack(this.saveData.musicTrackIndex);
    }
    void this.audio.prefetchAnnouncement('welcome', true);

    this.physics = createInitialPhysicsState();
    this.camHeading = this.physics.heading;

    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2') || probe.getContext('webgl');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.isMobileGpu =
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches ||
        navigator.maxTouchPoints > 0 ||
        /Android|Mobi/i.test(navigator.userAgent));

    const rawDpr = window.devicePixelRatio || 1;
    const targetDpr = this.isSoftwareGl
      ? 1
      : this.isMobileGpu
        ? Math.min(rawDpr, rawDpr >= 2.5 ? 1.3 : 1.45)
        : Math.min(rawDpr, 2);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isMobileGpu,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(targetDpr);
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = this.isMobileGpu
      ? THREE.PCFShadowMap
      : THREE.PCFSoftShadowMap;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.renderer.setSize(width, height);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    // Scene & Dynamic Sky
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xc8e4f6);
    this.scene.fog = new THREE.FogExp2(0xc8e4f6, 0.00145);

    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.25, 1600);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const roomEnv = new RoomEnvironment();
    this.envRT = pmrem.fromScene(roomEnv, 0.04);
    this.scene.environment = this.envRT.texture;
    roomEnv.dispose();
    pmrem.dispose();

    this.daySkyTex = createDaySkyTexture();
    this.sunsetSkyTex = createSunsetSkyTexture();
    this.nightSkyTex = createNightSkyTexture();
    const skyGeo = new THREE.SphereGeometry(1180, 24, 16);
    this.skyDomeMat = new THREE.MeshBasicMaterial({
      map: this.daySkyTex,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    this.extraGeos.push(skyGeo);
    this.extraMats.push(this.skyDomeMat);
    this.scene.add(new THREE.Mesh(skyGeo, this.skyDomeMat));

    this.hemiLight = new THREE.HemisphereLight(0x9bd3fc, 0x4c6244, 0.78);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff5e0, 2.05);
    this.sunLight.position.set(70, 95, 45);
    this.sunLight.castShadow = true;
    const shadowRes = this.isMobileGpu ? 512 : 1024;
    this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 220;
    const d = this.isMobileGpu ? 44 : 56;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight, this.sunLight.target);

    const hwAniso = this.renderer.capabilities.getMaxAnisotropy();
    const maxAniso = this.isMobileGpu ? Math.min(4, hwAniso) : hwAniso;

    // Build Expanded World + Showroom Stage
    this.world = buildOpenWorld(maxAniso);
    // Restore saved parking completions
    const completedSet = new Set(this.saveData.completedParkingIds);
    this.world.parkingZones.forEach((pv) => {
      if (completedSet.has(pv.def.id)) {
        pv.def.completed = true;
        pv.def.progress = 1;
      }
    });
    this.world.mapData.parkingZones.forEach((p) => {
      if (completedSet.has(p.id)) p.completed = true;
    });
    this.scene.add(this.world.group);

    this.showroom = buildShowroomStage();
    this.scene.add(this.showroom.group);

    this.shadowTex = createContactShadowTexture();
    const paintHex =
      CAR_PAINTS.find((p) => p.id === this.selectedPaintId)?.hex ?? CAR_PAINTS[0].hex;
    this.carRig = buildVehicleRig(this.selectedCarId, paintHex, this.shadowTex);
    this.scene.add(this.carRig.root);

    // Preserved NPCs & Police Station + Intelligent City Pedestrians + AI Traffic
    this.femaleNpc = buildFemaleNpc(this.shadowTex);
    this.world.group.add(this.femaleNpc.root);

    this.maleNpcs = buildMaleNpcGroups(this.shadowTex);
    this.world.group.add(this.maleNpcs.root);

    this.cityPeds = buildCityPedestrians(this.shadowTex);
    this.world.group.add(this.cityPeds.root);

    this.police = buildPoliceStationAndNpcs(this.shadowTex, maxAniso);
    this.world.group.add(this.police.root);
    this.world.aabbColliders.push(...this.police.aabbColliders);
    this.world.circleColliders.push(...this.police.circleColliders);

    this.traffic = buildTrafficAndPursuitSystem(this.shadowTex);
    this.world.group.add(this.traffic.root);

    // 3D GPS Waypoint Beacon
    this.gpsBeamGroup = new THREE.Group();
    const beamMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.35,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const beamGeo = new THREE.CylinderGeometry(1.1, 1.4, 34, 14, 1, true);
    beamGeo.translate(0, 17, 0);
    const ringGeo = new THREE.RingGeometry(2.2, 2.8, 24);
    ringGeo.rotateX(-Math.PI / 2);
    this.extraGeos.push(beamGeo, ringGeo);
    this.extraMats.push(beamMat);
    this.gpsBeamGroup.add(new THREE.Mesh(beamGeo, beamMat));
    const groundRing = new THREE.Mesh(ringGeo, beamMat);
    groundRing.position.y = 0.14;
    this.gpsBeamGroup.add(groundRing);
    this.gpsBeamGroup.visible = false;
    this.world.group.add(this.gpsBeamGroup);

    // Pooled Nitro Trail Particles
    const pCount = 42;
    const pGeo = new THREE.SphereGeometry(0.16, 6, 6);
    const pMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.75,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.extraGeos.push(pGeo);
    this.extraMats.push(pMat);
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, pCount);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < pCount; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -50,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 0.35,
      });
      _particleDummy.position.set(0, -50, 0);
      _particleDummy.scale.setScalar(0.001);
      _particleDummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _particleDummy.matrix);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    this.world.group.add(this.particleMesh);

    // Pooled 3D Raindrop Streaks (lightweight for Android Chrome)
    const rainCount = this.isMobileGpu ? 90 : 170;
    const rainGeo = new THREE.CylinderGeometry(0.015, 0.015, 1.35, 4);
    const rainMat = new THREE.MeshBasicMaterial({
      color: 0xcbd5e1,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.extraGeos.push(rainGeo);
    this.extraMats.push(rainMat);
    this.rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
    this.rainMesh.frustumCulled = false;
    this.rainMesh.visible = false;
    for (let i = 0; i < rainCount; i++) {
      this.rainDrops.push({
        x: (Math.random() - 0.5) * 44,
        y: Math.random() * 18,
        z: (Math.random() - 0.5) * 44,
        speed: 22 + Math.random() * 10,
      });
    }
    this.world.group.add(this.rainMesh);

    this.syncCarTransform(0);
    this.camera.position.set(this.physics.x + 5.2, 2.5, this.physics.z + 6.4);
    this.camera.lookAt(this.physics.x, 0.9, this.physics.z - 2);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('blur', this.clearHeldKeys);
    document.addEventListener('visibilitychange', this.handleVisibility);
    this.renderer.domElement.addEventListener('pointerdown', this.handleCanvasPointerDown);
    window.addEventListener('pointermove', this.handleCanvasPointerMove);
    window.addEventListener('pointerup', this.handleCanvasPointerUp);
    window.addEventListener('pointercancel', this.handleCanvasPointerUp);
    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    this.lastTimeMs = performance.now();
    this.startLoop();
  }

  public getMapData(): WorldMapData {
    return this.world.mapData;
  }

  public getInitialSaveData(): SavedGameData {
    return this.saveData;
  }

  public setPhase(phase: GamePhase): void {
    this.phase = phase;
    const isGarage = phase === 'garage';
    this.world.group.visible = !isGarage;
    this.showroom.group.visible = isGarage;

    if (isGarage) {
      this.clearHeldKeys();
      this.audio.update(0, 0, false, false, 0, false, 'N', 0, false);
      this.carRig.root.position.set(0, 0.16, 0);
      this.carRig.root.rotation.set(0, 0, 0);
      this.carRig.bodyTiltGroup.position.set(0, 0, 0);
      this.carRig.bodyTiltGroup.rotation.set(0, 0, 0);
      this.carRig.setHeadlightsActive(true);
      this.scene.background = new THREE.Color(0x090d16);
      this.scene.fog = new THREE.FogExp2(0x090d16, 0.012);
    } else {
      this.scene.fog = new THREE.FogExp2(0xc8e4f6, 0.00145);
      this.syncCarTransform(0);
    }

    if (phase === 'playing') {
      this.audio.unlock();
      void this.audio.playWelcomeOnce();
      this.showCaption(
        'Bəhruzun oyununa xoş gəlmisiniz! Sükan arxasına keçin və macəraya başlayın!',
        5200,
      );
    } else if (phase !== 'garage') {
      this.clearHeldKeys();
      this.audio.update(0, 0, false, false, 0, false, 'N', 0, false);
    }
  }

  public setCarModel(carId: CarModelId): void {
    if (this.selectedCarId === carId) return;
    this.selectedCarId = carId;
    this.audio.setEngineProfile(getCarSpec(carId).soundProfile);

    const oldRig = this.carRig;
    const paintHex =
      CAR_PAINTS.find((p) => p.id === this.selectedPaintId)?.hex ?? CAR_PAINTS[0].hex;
    this.carRig = buildVehicleRig(carId, paintHex, this.shadowTex);
    this.scene.add(this.carRig.root);
    this.scene.remove(oldRig.root);
    oldRig.dispose();

    if (this.phase === 'garage') {
      this.carRig.root.position.set(0, 0.16, 0);
      this.carRig.setHeadlightsActive(true);
    } else {
      this.syncCarTransform(0);
    }
    this.persistProgress(true);
  }

  public setCarPaint(id: CarPaintId): void {
    this.selectedPaintId = id;
    const found = CAR_PAINTS.find((p) => p.id === id);
    if (found) this.carRig.setPaintColor(found.hex);
    this.persistProgress(true);
  }

  public setTimeMode(mode: TimeOfDayMode): void {
    this.timeMode = mode;
    this.persistProgress(true);
  }

  public setWeatherMode(mode: WeatherMode): void {
    this.weatherMode = mode;
    this.persistProgress(true);
  }

  public setGpsDestination(dest: GpsDestination | null): void {
    this.gpsTarget = dest;
    if (dest) {
      this.gpsBeamGroup.position.set(dest.x, 0, dest.z);
      this.gpsBeamGroup.visible = true;
    } else {
      this.gpsBeamGroup.visible = false;
    }
  }

  private persistProgress(force = false): void {
    const now = performance.now();
    if (!force && now - this.lastSaveMs < 3000) return;
    this.lastSaveMs = now;
    const completedIds = this.world.parkingZones
      .filter((pz) => pz.def.completed)
      .map((pz) => pz.def.id);
    this.saveData = {
      version: 2,
      selectedCarId: this.selectedCarId,
      selectedPaintId: this.selectedPaintId,
      cameraMode: this.cameraMode,
      cameraSensitivity: this.cameraSensitivity,
      timeMode: this.timeMode,
      weatherMode: this.weatherMode,
      totalDistanceKm: Number((this.physics.distanceMeters / 1000).toFixed(2)),
      bestTopSpeedKmh: Math.max(
        this.saveData.bestTopSpeedKmh,
        Math.round(this.physics.topSpeedKmh),
      ),
      totalGatesPassed: this.physics.gatesPassed,
      speedViolations: this.speedViolations,
      pursuitsEvaded: this.pursuitsEvaded,
      completedParkingIds: completedIds,
      audioSettings: this.saveData.audioSettings,
      musicTrackIndex: this.audio.getMusicState().currentIndex,
    };
    saveGameProgress(this.saveData);
  }

  private captionShownForWelcome = false;
  private captionTimeoutId = 0;

  private showCaption(text: string, durationMs: number): void {
    if (text.includes('xoş gəlmisiniz')) {
      if (this.captionShownForWelcome) return;
      this.captionShownForWelcome = true;
    }
    this.onAnnouncement?.(text);
    window.clearTimeout(this.captionTimeoutId);
    this.captionTimeoutId = window.setTimeout(() => {
      this.onAnnouncement?.(null);
    }, durationMs);
  }

  public restart(): void {
    this.physics = createInitialPhysicsState();
    this.wantedLevel = 0;
    this.pursuitEvadeTimer = 0;
    for (const g of this.world.nitroGates) g.cooldown = 0;
    this.femaleNpc.reset();
    this.maleNpcs.reset();
    this.cityPeds.reset();
    this.police.reset();
    this.traffic.reset();
    this.npcStationarySec = 0;
    this.npcInteracted = false;
    this.policeStationarySec = 0;
    this.policeInteracted = false;
    this.policeWalkElapsed = 0;
    this.dialogueBusy = false;
    this.freeCamYaw = 0;
    this.freeCamPitch = 0.06;
    this.cameraReturning = false;
    this.cameraPointerId = null;
    this.onPolicePromptChange?.(false);
    this.clearHeldKeys();
    this.camHeading = this.physics.heading;
    this.syncCarTransform(0);
    this.camera.position.set(this.physics.x, 2.38, this.physics.z + 6.95);
    this.camera.lookAt(this.physics.x, 1.05, this.physics.z - 6);
    this.emitTelemetry(0.18, 'N', false, false, null, 0);
  }

  public respondToPolice(): void {
    if (this.police.getState() !== 'awaiting_response') return;
    this.onPolicePromptChange?.(false);
    void this.runPoliceApprovalSequence();
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.freeCamYaw = 0;
    this.freeCamPitch = 0.06;
    this.cameraReturning = false;
    this.persistProgress(true);
  }

  public setCameraSensitivity(sensitivity: number): void {
    this.cameraSensitivity = Math.min(2.0, Math.max(0.4, sensitivity));
    this.persistProgress(true);
  }

  public resetCameraOrbit(): void {
    this.cameraReturning = true;
    this.cameraPointerId = null;
  }

  public setAudioSettings(settings: AudioSettings): void {
    this.saveData.audioSettings = { ...settings };
    this.audio.applySettings(settings);
    this.persistProgress(true);
  }

  public playMusic(): void {
    this.audio.playMusic();
  }

  public pauseMusic(): void {
    this.audio.pauseMusic();
  }

  public nextTrack(): void {
    this.audio.nextTrack();
    this.persistProgress(true);
  }

  public prevTrack(): void {
    this.audio.prevTrack();
    this.persistProgress(true);
  }

  public selectTrack(index: number): void {
    this.audio.selectTrack(index);
    this.persistProgress(true);
  }

  public addLocalMusicFiles(files: FileList | File[]): void {
    this.audio.addLocalMusicFiles(files);
  }

  public getMusicState(): MusicPlayerState {
    return this.audio.getMusicState();
  }

  public setOnMusicStateChange(cb: (state: MusicPlayerState) => void): void {
    this.audio.setOnMusicStateChange(cb);
  }

  public setTouchControl(key: keyof InputState, active: boolean): void {
    this.touchInput[key] = active;
    if (active) this.audio.unlock();
  }

  private handleCanvasPointerDown = (e: PointerEvent) => {
    if (this.phase === 'garage') {
      this.garageDragging = true;
      this.garagePointerId = e.pointerId;
      this.garageLastClientX = e.clientX;
      return;
    }
    if (this.phase === 'playing') {
      // Multi-touch safe: only track one active camera drag finger at a time
      if (this.cameraPointerId === null) {
        this.cameraPointerId = e.pointerId;
        this.cameraLastClientX = e.clientX;
        this.cameraLastClientY = e.clientY;
        this.cameraReturning = false;
      }
    }
  };

  private handleCanvasPointerMove = (e: PointerEvent) => {
    if (this.phase === 'garage' && this.garageDragging && e.pointerId === this.garagePointerId) {
      const dx = e.clientX - this.garageLastClientX;
      this.garageLastClientX = e.clientX;
      this.garageYaw -= dx * 0.008;
      return;
    }
    if (this.phase === 'playing' && e.pointerId === this.cameraPointerId) {
      const dx = e.clientX - this.cameraLastClientX;
      const dy = e.clientY - this.cameraLastClientY;
      this.cameraLastClientX = e.clientX;
      this.cameraLastClientY = e.clientY;

      const scale = 0.0068 * this.cameraSensitivity;
      this.freeCamYaw -= dx * scale;
      // Normalize yaw cleanly across full 360 degrees
      if (this.freeCamYaw > Math.PI * 2) this.freeCamYaw -= Math.PI * 2;
      if (this.freeCamYaw < -Math.PI * 2) this.freeCamYaw += Math.PI * 2;

      this.freeCamPitch = THREE.MathUtils.clamp(this.freeCamPitch + dy * scale * 0.65, -0.22, 0.72);
    }
  };

  private handleCanvasPointerUp = (e: PointerEvent) => {
    if (e.pointerId === this.garagePointerId) {
      this.garageDragging = false;
      this.garagePointerId = null;
    }
    if (e.pointerId === this.cameraPointerId) {
      this.cameraPointerId = null;
    }
  };

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.onContextLostChange?.(true);
  };

  private handleContextRestored = () => {
    this.onContextLostChange?.(false);
  };

  private handleResize = () => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
    const rawDpr = window.devicePixelRatio || 1;
    const targetDpr = this.isSoftwareGl
      ? 1
      : this.isMobileGpu
        ? Math.min(rawDpr, rawDpr >= 2.5 ? 1.3 : 1.45)
        : Math.min(rawDpr, 2);
    this.renderer.setPixelRatio(targetDpr);
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      if (this.phase === 'playing') {
        e.preventDefault();
      }
    }
    this.keysPressed.add(code);
  };

  private handleKeyUp = (e: KeyboardEvent) => {
    this.keysPressed.delete(e.code);
  };

  private clearHeldKeys = () => {
    this.keysPressed.clear();
    this.touchInput = {};
  };

  private handleVisibility = () => {
    if (document.hidden) {
      this.clearHeldKeys();
      this.audio.update(0, 0, false, false, 0, false, 'N', 0, false);
    } else {
      this.lastTimeMs = performance.now();
    }
  };

  private getCurrentInput(): InputState {
    const k = this.keysPressed;
    return {
      forward: k.has('KeyW') || k.has('ArrowUp') || !!this.touchInput.forward,
      backward: k.has('KeyS') || k.has('ArrowDown') || !!this.touchInput.backward,
      left: k.has('KeyA') || k.has('ArrowLeft') || !!this.touchInput.left,
      right: k.has('KeyD') || k.has('ArrowRight') || !!this.touchInput.right,
      brake: k.has('Space') || !!this.touchInput.brake,
      nitro:
        k.has('ShiftLeft') ||
        k.has('ShiftRight') ||
        k.has('KeyN') ||
        !!this.touchInput.nitro,
    };
  }

  private updateAtmosphere(dt: number): { isNight: boolean; isRaining: boolean } {
    if (this.timeMode === 'auto') {
      this.timeNormalized = (this.timeNormalized + dt / 240) % 1; // full day-night cycle in 4 minutes
    } else if (this.timeMode === 'day') {
      this.timeNormalized = 0.5;
    } else if (this.timeMode === 'sunset') {
      this.timeNormalized = 0.76;
    } else {
      this.timeNormalized = 0.02;
    }

    // Sun elevation sin curve (0.5 = noon peak, 0/1 = midnight)
    const sunElev = -Math.cos(this.timeNormalized * Math.PI * 2); // -1 midnight .. +1 noon
    const dayFactor = THREE.MathUtils.clamp((sunElev + 0.15) / 0.75, 0, 1);
    const sunsetFactor = THREE.MathUtils.clamp(1 - Math.abs(sunElev - 0.05) * 3.8, 0, 1);
    const nightFactor = THREE.MathUtils.clamp(1 - dayFactor - sunsetFactor * 0.45, 0, 1);

    // Weather (Clear / Rain / Auto)
    this.autoWeatherTimer += dt;
    if (this.autoWeatherTimer > 65) {
      this.autoWeatherTimer = 0;
      this.autoWeatherRain = !this.autoWeatherRain;
    }
    const isRaining =
      this.weatherMode === 'rain' || (this.weatherMode === 'auto' && this.autoWeatherRain);
    this.wetness = THREE.MathUtils.damp(this.wetness, isRaining ? 1 : 0, 0.7, dt);

    // Sky texture switch
    const targetSky: 'day' | 'sunset' | 'night' =
      nightFactor > 0.55 ? 'night' : sunsetFactor > 0.42 ? 'sunset' : 'day';
    if (targetSky !== this.currentSkyPhase) {
      this.currentSkyPhase = targetSky;
      this.skyDomeMat.map =
        targetSky === 'night'
          ? this.nightSkyTex
          : targetSky === 'sunset'
            ? this.sunsetSkyTex
            : this.daySkyTex;
      this.skyDomeMat.needsUpdate = true;
    }

    if (this.phase !== 'garage') {
      _skyColorScratch.copy(_dayBg).lerp(_sunsetBg, sunsetFactor * 0.85).lerp(_nightBg, nightFactor);
      if (isRaining) _skyColorScratch.lerp(_nightBg, 0.25);
      (this.scene.background as THREE.Color).copy(_skyColorScratch);
      if (this.scene.fog instanceof THREE.FogExp2) {
        this.scene.fog.color.copy(_skyColorScratch);
        this.scene.fog.density = isRaining ? 0.0024 : 0.0014 + nightFactor * 0.0008;
      }
    }

    this.sunLight.color
      .copy(_daySunColor)
      .lerp(_sunsetSunColor, sunsetFactor)
      .lerp(_nightSunColor, nightFactor);
    this.sunLight.intensity = 0.48 + dayFactor * 1.65 - this.wetness * 0.3;
    this.hemiLight.intensity = 0.34 + dayFactor * 0.52;

    const isNight = nightFactor > 0.35 || sunsetFactor > 0.5;
    this.world.setAtmosphere(nightFactor, this.wetness);

    // Update 3D raindrops around camera
    this.rainMesh.visible = isRaining && this.phase !== 'garage';
    if (this.rainMesh.visible) {
      const cx = this.camera.position.x;
      const cz = this.camera.position.z;
      for (let i = 0; i < this.rainDrops.length; i++) {
        const rd = this.rainDrops[i];
        rd.y -= rd.speed * dt;
        if (rd.y < 0) {
          rd.y = 16 + Math.random() * 6;
          rd.x = (Math.random() - 0.5) * 44;
          rd.z = (Math.random() - 0.5) * 44;
        }
        _rainDummy.position.set(cx + rd.x, rd.y, cz + rd.z);
        _rainDummy.rotation.set(0.08, 0, 0.04);
        _rainDummy.updateMatrix();
        this.rainMesh.setMatrixAt(i, _rainDummy.matrix);
      }
      this.rainMesh.instanceMatrix.needsUpdate = true;
    }

    return { isNight, isRaining };
  }

  private syncCarTransform(dt: number, isNight = false): void {
    const p = this.physics;
    if (this.phase === 'garage') {
      this.carRig.setHeadlightsActive(true);
      return;
    }

    this.carRig.root.position.set(p.x, p.y, p.z);
    this.carRig.root.rotation.y = p.heading;

    this.carRig.bodyTiltGroup.position.y = p.bodyHeave;
    this.carRig.bodyTiltGroup.rotation.x = p.bodyPitch - p.slopePitch;
    this.carRig.bodyTiltGroup.rotation.z = p.bodyRoll;

    for (const pivot of this.carRig.frontSteerPivots) {
      pivot.rotation.y = p.steerAngle;
    }
    for (const wheel of this.carRig.wheelSpinGroups) {
      wheel.rotation.x = p.wheelRotation;
    }
    this.carRig.steeringWheel.rotation.z = p.steerAngle * 2.2;
    this.carRig.setHeadlightsActive(isNight);

    const input = this.getCurrentInput();
    const isBraking =
      this.phase === 'playing' &&
      (input.brake || (input.backward && p.speed > 0.5));
    const isReversing =
      this.phase === 'playing' && input.backward && p.speed < -0.4;

    this.carRig.tailLightMaterial.emissiveIntensity = isBraking ? 4.2 : isNight ? 2.1 : 1.3;
    this.carRig.reverseLightMaterial.emissiveIntensity = isReversing ? 2.6 : 0.0;
    const targetBrakeGlow = isBraking ? 0.5 : 0;
    this.carRig.brakeGlowMaterial.opacity =
      dt > 0
        ? THREE.MathUtils.damp(this.carRig.brakeGlowMaterial.opacity, targetBrakeGlow, 14, dt)
        : targetBrakeGlow;
    this.carRig.brakeGlowMesh.visible = this.carRig.brakeGlowMaterial.opacity > 0.01;

    const flicker = 0.85 + Math.random() * 0.45;
    for (const flame of this.carRig.nitroFlames) {
      flame.visible = this.phase === 'playing' && p.nitroActive;
      if (flame.visible) {
        flame.scale.set(1, 1, flicker * 1.15);
      }
    }

    if (this.phase === 'playing' && p.nitroActive) {
      const fwdX = -Math.sin(p.heading);
      const fwdZ = -Math.cos(p.heading);
      const part = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % this.particles.length;
      part.active = true;
      part.x = p.x - fwdX * 2.42 + (Math.random() - 0.5) * 0.55;
      part.y = p.y + 0.27 + Math.random() * 0.1;
      part.z = p.z - fwdZ * 2.42 + (Math.random() - 0.5) * 0.55;
      part.vx = -fwdX * 5.4 + (Math.random() - 0.5) * 1.4;
      part.vy = 0.35 + Math.random() * 0.7;
      part.vz = -fwdZ * 5.4 + (Math.random() - 0.5) * 1.4;
      part.life = 0;
      part.maxLife = 0.32;
    }

    let particlesDirty = false;
    for (let i = 0; i < this.particles.length; i++) {
      const pt = this.particles[i];
      if (!pt.active) continue;
      particlesDirty = true;
      pt.life += dt;
      if (pt.life >= pt.maxLife) {
        pt.active = false;
        _particleDummy.position.set(0, -50, 0);
        _particleDummy.scale.setScalar(0.001);
        _particleDummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _particleDummy.matrix);
      } else {
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.z += pt.vz * dt;
        const s = Math.max(0.05, 1 - pt.life / pt.maxLife);
        _particleDummy.position.set(pt.x, pt.y, pt.z);
        _particleDummy.scale.setScalar(s);
        _particleDummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _particleDummy.matrix);
      }
    }
    if (particlesDirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
    }

    this.sunLight.position.set(p.x + 68, p.y + 95, p.z + 42);
    this.sunLight.target.position.set(p.x, p.y, p.z);
    this.sunLight.target.updateMatrixWorld();
  }

  private updateCamera(dt: number): void {
    const p = this.physics;
    const viewH = this.container.clientHeight || window.innerHeight;
    const isCompactLandscape = this.camera.aspect > 1.3 && viewH < 540;

    if (this.phase === 'garage') {
      if (!this.garageDragging) {
        this.garageYaw += dt * 0.25;
      }
      const radius = isCompactLandscape ? 5.15 : 5.6;
      const cx = Math.sin(this.garageYaw) * radius;
      const cz = Math.cos(this.garageYaw) * radius;
      _camTargetPos.set(cx, isCompactLandscape ? 1.55 : 1.75, cz);
      this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-9 * dt));
      _camLookTarget.set(0, 0.72, 0);
      this.camera.lookAt(_camLookTarget);
      if (Math.abs(this.camera.fov - 46) > 0.1) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 46, 6, dt);
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    if (this.phase === 'title') {
      this.camHeading = p.heading;
      this.titleOrbitAngle += dt * 0.22;
      const radius = isCompactLandscape ? 6.15 : 6.75;
      const cx = p.x + Math.sin(this.titleOrbitAngle) * radius;
      const cz = p.z + Math.cos(this.titleOrbitAngle) * radius;
      _camTargetPos.set(cx, p.y + (isCompactLandscape ? 2.05 : 2.25), cz);
      this.camera.position.lerp(_camTargetPos, 1 - Math.exp(-5 * dt));
      _camLookTarget.set(
        p.x - (isCompactLandscape ? 1.4 : 1.05),
        p.y + (isCompactLandscape ? 0.86 : 0.92),
        p.z - 0.45,
      );
      this.camera.lookAt(_camLookTarget);
      if (Math.abs(this.camera.fov - 52) > 0.1) {
        this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 52, 5, dt);
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    let headingDiff = p.heading - this.camHeading;
    while (headingDiff > Math.PI) headingDiff -= Math.PI * 2;
    while (headingDiff < -Math.PI) headingDiff += Math.PI * 2;
    const headingLambda = this.cameraMode === 'hood' ? 22 : 8.5;
    this.camHeading += headingDiff * (1 - Math.exp(-headingLambda * dt));

    if (this.cameraReturning) {
      let yawDelta = -this.freeCamYaw;
      while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
      while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
      this.freeCamYaw += yawDelta * (1 - Math.exp(-10 * dt));
      this.freeCamPitch = THREE.MathUtils.damp(this.freeCamPitch, 0.06, 10, dt);
      if (Math.abs(yawDelta) < 0.005 && Math.abs(this.freeCamPitch - 0.06) < 0.005) {
        this.freeCamYaw = 0;
        this.freeCamPitch = 0.06;
        this.cameraReturning = false;
      }
    }

    const effectiveHeading = this.camHeading + this.freeCamYaw;
    const camFwdX = -Math.sin(effectiveHeading);
    const camFwdZ = -Math.cos(effectiveHeading);
    const speedRatio = Math.min(1, Math.abs(p.speed) / 76);

    let distBehind = isCompactLandscape ? 6.65 : 6.95;
    let camHeight = isCompactLandscape ? 2.18 : 2.38;
    let lookAhead = isCompactLandscape ? 8.0 : 7.5;
    let lookY = p.y + 1.06;
    let targetFov = (isCompactLandscape ? 60 : 58) + speedRatio * 12 + (p.nitroActive ? 8 : 0);

    if (this.cameraMode === 'far') {
      distBehind = isCompactLandscape ? 9.2 : 9.8;
      camHeight = isCompactLandscape ? 3.25 : 3.65;
      lookAhead = 9.5;
      lookY = p.y + 1.02;
    } else if (this.cameraMode === 'hood') {
      distBehind = -0.35;
      camHeight = 1.28;
      lookAhead = 18;
      lookY = p.y + 1.12;
      targetFov = 64 + speedRatio * 10 + (p.nitroActive ? 6 : 0);
    }

    const shakeAmt = p.collisionShake * 0.35 + (p.nitroActive ? 0.03 : 0);
    const sx = (Math.random() - 0.5) * shakeAmt;
    const sy = (Math.random() - 0.5) * shakeAmt;

    const orbited = Math.abs(this.freeCamYaw) > 0.02 || Math.abs(this.freeCamPitch - 0.06) > 0.03;

    if (this.cameraMode === 'hood') {
      const pitchLookY = p.y + 1.12 - this.freeCamPitch * 6.5;
      _camTargetPos.set(
        p.x - (-Math.sin(this.camHeading)) * distBehind + sx,
        p.y + camHeight + sy,
        p.z - (-Math.cos(this.camHeading)) * distBehind,
      );
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, 32, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, 32, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, 32, dt);
      _camLookTarget.set(p.x + camFwdX * lookAhead, pitchLookY, p.z + camFwdZ * lookAhead);
      this.camera.lookAt(_camLookTarget);
    } else if (orbited) {
      // Full 360-degree spherical orbit centered cleanly around player car
      const horizDist = distBehind * Math.cos(this.freeCamPitch);
      const vertHeight = Math.max(0.9, camHeight + distBehind * Math.sin(this.freeCamPitch) * 0.85);
      _camTargetPos.set(
        p.x - camFwdX * horizDist + sx,
        p.y + vertHeight + sy,
        p.z - camFwdZ * horizDist,
      );
      const posLambda = this.cameraPointerId !== null ? 28 : 16;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, posLambda, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, posLambda, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, posLambda, dt);
      _camLookTarget.set(p.x, p.y + 0.95, p.z);
      this.camera.lookAt(_camLookTarget);
    } else {
      _camTargetPos.set(
        p.x - camFwdX * distBehind + sx,
        p.y + camHeight + sy,
        p.z - camFwdZ * distBehind,
      );

      const posLambda = 16;
      this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _camTargetPos.x, posLambda, dt);
      this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _camTargetPos.y, posLambda, dt);
      this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _camTargetPos.z, posLambda, dt);

      _camLookTarget.set(p.x + camFwdX * lookAhead, lookY, p.z + camFwdZ * lookAhead);
      this.camera.lookAt(_camLookTarget);
    }

    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 7, dt);
    this.camera.updateProjectionMatrix();
  }

  private emitTelemetry(
    rpmRatio: number,
    gear: string,
    isNight: boolean,
    isRaining: boolean,
    activeParkingName: string | null,
    activeParkingProgress: number,
  ): void {
    const p = this.physics;
    const npcPos = this.femaleNpc.getPosition();
    const completedCount = this.world.parkingZones.filter((pz) => pz.def.completed).length;
    const gpsDist = this.gpsTarget
      ? Math.round(Math.hypot(p.x - this.gpsTarget.x, p.z - this.gpsTarget.z))
      : 0;

    this.onTelemetry({
      speedKmh: Math.round(Math.abs(p.speed) * 3.6),
      rpmRatio,
      gear,
      nitro: Math.round(p.nitro),
      nitroActive: p.nitroActive,
      fuel: Math.round(p.fuel),
      isRefueling: p.isRefueling,
      topSpeedKmh: Math.round(p.topSpeedKmh),
      distanceKm: p.distanceMeters / 1000,
      elapsedSec: p.elapsedSec,
      gatesPassed: p.gatesPassed,
      collisionFlash: p.collisionFlash,
      carX: p.x,
      carZ: p.z,
      carHeading: p.heading,
      npcX: npcPos.x,
      npcZ: npcPos.z,
      maleGroups: this.maleNpcs.groups.map((g) => ({ x: g.centerX, z: g.centerZ })),
      policeStation: this.police.stationCenter,
      trafficDots: this.traffic.getTrafficDots(),
      pursuitCars: this.traffic.getPursuitCars(),
      wantedLevel: this.wantedLevel,
      pursuitCooldownRatio: this.wantedLevel > 0 ? Math.min(1, this.pursuitEvadeTimer / 10.5) : 0,
      speedViolations: this.speedViolations,
      parkingCompleted: completedCount,
      parkingTotal: this.world.parkingZones.length,
      activeParkingProgress,
      activeParkingName,
      districtName: getDistrictName(p.x, p.z),
      timeNormalized: this.timeNormalized,
      isNight,
      isRaining,
      gpsTarget: this.gpsTarget,
      gpsDistanceM: gpsDist,
    });
  }

  private async runPoliceDemandSequence(): Promise<void> {
    if (this.disposed) return;
    this.showCaption('Polis: "Vətəndaş Bəhruz Səfərli, sənədlərinizi təqdim edin!"', 4400);
    await this.audio.playClipAndWait('police_ask');
    if (this.disposed || this.police.getState() !== 'demanding_docs') return;
    this.police.setState('awaiting_response');
    this.onPolicePromptChange?.(true);
  }

  private async runPoliceApprovalSequence(): Promise<void> {
    if (this.disposed) return;
    try {
      this.police.setState('player_responding');
      this.showCaption('Bəhruz: "Buyurun, cənab polis!"', 2800);
      await this.audio.playClipAndWait('player_hand_docs');
      if (this.disposed || this.police.getState() !== 'player_responding') return;

      this.police.setState('checking_docs');
      this.audio.playDocumentCheckSfx();
      this.showCaption('Polis sənədləri yoxlayır...', 2400);
      await new Promise<void>((resolve) => window.setTimeout(resolve, 2400));
      if (this.disposed || this.police.getState() !== 'checking_docs') return;

      this.police.setState('approving');
      this.showCaption('Polis: "Yaxşı yol, Bəhruz müəllim!"', 3400);
      await this.audio.playClipAndWait('police_approve');
      if (this.disposed) return;

      this.police.setState('returning');
    } finally {
      this.onPolicePromptChange?.(false);
      this.dialogueBusy = false;
    }
  }

  private async runNpcDialogueSequence(): Promise<void> {
    if (this.disposed) return;
    this.dialogueBusy = true;
    try {
      this.femaleNpc.setState('listening');
      this.showCaption('Sürücü: "Gözəl qız, tanış olmaq olar?"', 3600);
      await this.audio.playClipAndWait('flirt');
      if (this.disposed) return;

      this.audio.playComicReactionSound();
      this.femaleNpc.setState('reacting');
      this.showCaption('Qız: "Cəhənnəm ol, ala!"', 3200);
      await this.audio.playClipAndWait('reject');
      if (this.disposed) return;

      this.femaleNpc.setState('turning');
    } finally {
      this.dialogueBusy = false;
    }
  }

  private async runMaleNpcDialogueSequence(group: MaleNpcGroup, variation: number): Promise<void> {
    if (this.disposed) return;
    const confrontLines = [
      'Nə baxsan ə, dünbələy?',
      'Nə baxsan ə, dünbələy? Maşın görməmisən?',
      'Ə, nə baxsan ə, dünbələy?!',
    ];
    const sorryLines = ['Üzürlü sayın.', 'Üzürlü sayın, qardaş.', 'Üzürlü sayın, təsadüf oldu.'];
    const laughLines = [
      'Hahaha! Yaxşı, sür get!',
      'Hahaha! Qorxma ə, zarafat elədik!',
      'Haha, əla maşındır, yolun açıq olsun!',
    ];
    const v = variation % 3;
    const confrontId = `male_confront_${v}` as AzerbaijaniAnnouncementId;
    const sorryId = 'driver_sorry_0' as AzerbaijaniAnnouncementId;
    const laughId = `male_laugh_${v}` as AzerbaijaniAnnouncementId;

    this.dialogueBusy = true;
    try {
      group.state = 'confronting';
      this.showCaption(`Oğlan: "${confrontLines[v]}"`, 3600);
      await this.audio.playClipAndWait(confrontId);
      if (this.disposed) return;

      group.state = 'listening_apology';
      this.showCaption(`Sürücü: "${sorryLines[0]}"`, 2800);
      await this.audio.playClipAndWait(sorryId);
      if (this.disposed) return;

      group.state = 'laughing';
      this.audio.playMaleLaughSfx();
      this.showCaption(`Qrup: "${laughLines[v]}"`, 3400);
      await this.audio.playClipAndWait(laughId);
      if (this.disposed) return;

      group.state = 'idle';
    } finally {
      if (group.state !== 'idle') group.state = 'idle';
      this.dialogueBusy = false;
    }
  }

  private triggerEventToast(kind: 'radar' | 'fuel' | 'parking' | 'pursuit', text: string): void {
    this.onEventToast?.({ kind, text });
    window.setTimeout(() => {
      this.onEventToast?.(null);
    }, 3400);
  }

  private startLoop(): void {
    const afterDraw = (cb: () => void) => {
      const gl = this.renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (this.disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
          if (status === gl.UNSIGNALED) {
            this.frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            this.frameId = window.setTimeout(cb, 80);
          }
        };
        this.frameId = window.setTimeout(poll, 5);
      } else {
        this.frameId = window.setTimeout(cb, 80);
      }
    };

    const tick = () => {
      if (this.disposed) return;

      const now = performance.now();
      const rawDt = (now - this.lastTimeMs) / 1000;
      this.lastTimeMs = now;
      const dt = Math.min(Math.max(rawDt, 0.001), 0.05);
      const elapsed = now * 0.001;

      const { isNight, isRaining } = this.updateAtmosphere(dt);

      if (this.phase === 'garage') {
        this.showroom.turntable.rotation.y = elapsed * 0.25;
        this.carRig.root.rotation.y = this.showroom.turntable.rotation.y;
        this.updateCamera(dt);
        this.renderer.render(this.scene, this.camera);
        if (this.isSoftwareGl) afterDraw(tick);
        else this.frameId = requestAnimationFrame(tick);
        return;
      }

      this.world.updateGates(dt, elapsed);

      if (this.phase === 'playing') {
        const spec = getCarSpec(this.selectedCarId);
        const input = this.getCurrentInput();

        // Update AI Traffic & Pursuit Cruisers
        this.traffic.update(
          dt,
          elapsed,
          this.physics.x,
          this.physics.z,
          this.physics.speed,
          this.wantedLevel,
          isNight,
        );

        const res = stepCarPhysics(
          this.physics,
          spec,
          input,
          dt,
          this.wetness,
          this.world.aabbColliders,
          this.world.circleColliders,
          this.traffic.getColliders(),
          this.world.nitroGates,
          this.world.gasStations,
          this.world.speedCameras.map((s) => s.def),
          this.world.parkingZones.map((p) => p.def),
        );

        if (res.impactIntensity > 0.16) {
          this.audio.playImpact(res.impactIntensity);
          // Bumping a pursuit car or crashing hard near police escalates pursuit!
          if (this.traffic.getClosestPursuitDistance(this.physics.x, this.physics.z) < 6) {
            this.wantedLevel = Math.min(3, Math.max(1, this.wantedLevel + 1));
            this.pursuitEvadeTimer = 0;
          }
        }

        if (res.gateTriggered) {
          this.audio.playGateChime();
          void this.audio.playNitroGateAnnouncement();
          this.showCaption('Nitro dolduruldu! İrəli!', 2400);
          this.physics.collisionFlash = Math.max(this.physics.collisionFlash, 0.25);
        }

        if (res.refuelStarted) {
          this.audio.playFuelChimeSfx();
          this.triggerEventToast('fuel', 'Yanacaq doldurulur · Refueling...');
        }

        if (res.speedCameraTriggered) {
          const cam = res.speedCameraTriggered;
          this.speedViolations += 1;
          this.audio.playRadarFlashSfx();
          // Trigger camera visual flash
          const visual = this.world.speedCameras.find(
            (s) => Math.hypot(this.physics.x - s.def.x, this.physics.z - s.def.z) < 20,
          );
          if (visual) visual.flashTimer = 0.35;

          const over = cam.speedKmh - cam.limitKmh;
          if (over >= 38) {
            this.wantedLevel = Math.min(3, Math.max(1, this.wantedLevel + (over >= 75 ? 2 : 1)));
            this.pursuitEvadeTimer = 0;
            this.triggerEventToast(
              'pursuit',
              `RADAR ${cam.speedKmh} km/h (Limit ${cam.limitKmh}) · POLİS TƏQİBİ BAŞLADI!`,
            );
          } else {
            this.triggerEventToast(
              'radar',
              `RADAR FLASH! ${cam.speedKmh} km/h · Limit ${cam.limitKmh} km/h`,
            );
          }
          this.persistProgress(true);
        }

        if (res.parkingCompleted) {
          this.audio.playParkingSuccessSfx();
          this.world.mapData.parkingZones.forEach((p) => {
            if (p.id === res.parkingCompleted!.id) p.completed = true;
          });
          this.triggerEventToast(
            'parking',
            `Dayanacaq tamamlandı: ${res.parkingCompleted.name}!`,
          );
          this.persistProgress(true);
        }

        // Pursuit Evasion / Pull-over Logic
        if (this.wantedLevel > 0) {
          const closestDist = this.traffic.getClosestPursuitDistance(this.physics.x, this.physics.z);
          if (closestDist > 85) {
            this.pursuitEvadeTimer += dt;
            if (this.pursuitEvadeTimer >= 10.5) {
              this.wantedLevel = 0;
              this.pursuitEvadeTimer = 0;
              this.pursuitsEvaded += 1;
              this.triggerEventToast('pursuit', 'Təqibdən yayındınız! Wanted cleared.');
              this.persistProgress(true);
            }
          } else if (Math.abs(this.physics.speed) < 0.6 && closestDist < 12) {
            this.pursuitEvadeTimer += dt * 3.5;
            if (this.pursuitEvadeTimer >= 7.0) {
              this.wantedLevel = 0;
              this.pursuitEvadeTimer = 0;
              this.triggerEventToast('pursuit', 'Dayandınız — Polis xəbərdarlığı ilə sərbəstsiniz.');
            }
          } else {
            this.pursuitEvadeTimer = Math.max(0, this.pursuitEvadeTimer - dt * 0.6);
          }
        }

        // Clear GPS automatically upon arrival
        if (this.gpsTarget && Math.hypot(this.physics.x - this.gpsTarget.x, this.physics.z - this.gpsTarget.z) < 14) {
          this.triggerEventToast('parking', `Təyinata çatdınız: ${this.gpsTarget.label}`);
          this.setGpsDestination(null);
        }

        const speedKmh = Math.abs(this.physics.speed) * 3.6;
        if (speedKmh >= 220) {
          void this.audio.playHighSpeedOnce();
        }

        const isBrakingAudio = input.brake || (input.backward && this.physics.speed > 1.2);
        const speedRatio = Math.min(1, Math.abs(this.physics.speed) / (spec.nitroTopSpeedKmh / 3.6));
        this.audio.update(
          speedRatio,
          res.rpmRatio,
          input.forward || input.backward,
          this.physics.nitroActive,
          this.physics.lateralSlip,
          true,
          res.gear,
          isRaining ? 1 : 0,
          this.wantedLevel > 0,
          isBrakingAudio,
        );

        this.syncCarTransform(dt, isNight);
        this.updateCamera(dt);

        // Intelligent Multi-Zone City Pedestrians
        const pedEvent = this.cityPeds.update(
          dt,
          elapsed,
          this.physics.x,
          this.physics.z,
          this.physics.speed,
          this.physics.heading,
          this.dialogueBusy,
        );
        if (pedEvent) {
          this.showCaption(pedEvent.caption, 3200);
          void this.audio.playClipAndWait(pedEvent.clipId as AzerbaijaniAnnouncementId);
        }

        // Female NPC interaction (preserved)
        this.femaleNpc.update(dt, elapsed, this.physics.x, this.physics.z);
        const npcPos = this.femaleNpc.getPosition();
        const distToNpc = Math.hypot(this.physics.x - npcPos.x, this.physics.z - npcPos.z);
        const isStationary = Math.abs(this.physics.speed) < 0.75;

        if (!this.npcInteracted && this.femaleNpc.getState() === 'idle' && !this.dialogueBusy) {
          if (distToNpc <= 11.5 && isStationary) {
            this.npcStationarySec += dt;
            if (this.npcStationarySec >= 3.0) {
              this.npcInteracted = true;
              this.npcStationarySec = 0;
              void this.runNpcDialogueSequence();
            }
          } else {
            this.npcStationarySec = Math.max(0, this.npcStationarySec - dt * 2);
          }
        } else if (this.npcInteracted && this.femaleNpc.getState() === 'resting' && distToNpc > 60) {
          this.femaleNpc.reset();
          this.npcInteracted = false;
          this.npcStationarySec = 0;
        }

        // Male NPC groups (preserved)
        this.maleNpcs.update(dt, elapsed, this.physics.x, this.physics.z);
        for (const g of this.maleNpcs.groups) {
          const distToGroup = Math.hypot(this.physics.x - g.centerX, this.physics.z - g.centerZ);
          if (!g.interacted && g.state === 'idle' && !this.dialogueBusy) {
            if (distToGroup <= 12.0 && isStationary) {
              g.stationarySec += dt;
              if (g.stationarySec >= 3.0) {
                g.interacted = true;
                g.stationarySec = 0;
                const variation = Math.floor(Math.random() * 3);
                g.speakerIndex = Math.floor(Math.random() * g.members.length);
                void this.runMaleNpcDialogueSequence(g, variation);
              }
            } else {
              g.stationarySec = Math.max(0, g.stationarySec - dt * 2);
            }
          } else if (g.interacted && g.state === 'idle' && distToGroup > 60) {
            g.interacted = false;
            g.stationarySec = 0;
          }
        }

        // Police Station Document-Check Encounter (preserved)
        this.police.update(dt, elapsed, this.physics.x, this.physics.z);
        const pState = this.police.getState();
        const officerPos = this.police.getOfficerPosition();
        const distToOfficer = Math.hypot(this.physics.x - officerPos.x, this.physics.z - officerPos.z);
        const distToStation = Math.hypot(this.physics.x - this.police.stationCenter.x, this.physics.z + 13.2);

        if (!this.policeInteracted && pState === 'idle' && !this.dialogueBusy && this.wantedLevel === 0) {
          if (distToOfficer <= 14.5 && isStationary) {
            this.policeStationarySec += dt;
            if (this.policeStationarySec >= 3.0) {
              this.policeInteracted = true;
              this.policeStationarySec = 0;
              this.dialogueBusy = true;
              const h = this.physics.heading;
              const winX = this.physics.x - Math.cos(h) * 1.55 - Math.sin(h) * 0.15;
              const winZ = this.physics.z + Math.sin(h) * 1.55 - Math.cos(h) * 0.15;
              this.police.setWalkTarget(winX, winZ);
              this.police.setState('walking_to_car');
              this.policeWalkElapsed = 0;
            }
          } else {
            this.policeStationarySec = Math.max(0, this.policeStationarySec - dt * 2);
          }
        } else if (pState === 'walking_to_car') {
          this.policeWalkElapsed += dt;
          if (Math.abs(this.physics.speed) > 3.0 || distToOfficer > 19) {
            this.police.setState('returning');
            this.dialogueBusy = false;
            this.onPolicePromptChange?.(false);
          } else if (this.police.hasArrivedAtTarget() || this.policeWalkElapsed >= 3.5) {
            this.police.setState('demanding_docs');
            void this.runPoliceDemandSequence();
          }
        } else if (pState === 'awaiting_response') {
          if (Math.abs(this.physics.speed) > 3.2 || distToOfficer > 18) {
            this.onPolicePromptChange?.(false);
            this.police.setState('returning');
            this.dialogueBusy = false;
          }
        } else if (this.policeInteracted && pState === 'idle' && distToStation > 60) {
          this.policeInteracted = false;
          this.policeStationarySec = 0;
        }

        this.persistProgress(false);

        if (now - this.lastHudEmitMs > 50) {
          this.lastHudEmitMs = now;
          this.emitTelemetry(
            res.rpmRatio,
            res.gear,
            isNight,
            isRaining,
            res.activeParkingName,
            res.activeParkingProgress,
          );
        }
      } else if (this.phase === 'title') {
        this.femaleNpc.update(dt, elapsed, this.physics.x, this.physics.z);
        this.maleNpcs.update(dt, elapsed, this.physics.x, this.physics.z);
        this.cityPeds.update(dt, elapsed, this.physics.x, this.physics.z, 0, this.physics.heading, true);
        this.police.update(dt, elapsed, this.physics.x, this.physics.z);
        this.traffic.update(dt, elapsed, this.physics.x, this.physics.z, 0, 0, isNight);
        this.syncCarTransform(dt, isNight);
        this.updateCamera(dt);
      } else {
        this.syncCarTransform(0, isNight);
      }

      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) afterDraw(tick);
      else this.frameId = requestAnimationFrame(tick);
    };

    if (this.isSoftwareGl) afterDraw(tick);
    else this.frameId = requestAnimationFrame(tick);
  }

  public dispose(): void {
    this.disposed = true;
    this.persistProgress(true);
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.clearTimeout(this.captionTimeoutId);

    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.clearHeldKeys);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    this.renderer.domElement.removeEventListener('pointerdown', this.handleCanvasPointerDown);
    window.removeEventListener('pointermove', this.handleCanvasPointerMove);
    window.removeEventListener('pointerup', this.handleCanvasPointerUp);
    window.removeEventListener('pointercancel', this.handleCanvasPointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.audio.dispose();
    this.carRig.dispose();
    this.femaleNpc.dispose();
    this.maleNpcs.dispose();
    this.cityPeds.dispose();
    this.police.dispose();
    this.traffic.dispose();
    this.world.dispose();
    this.showroom.dispose();
    this.daySkyTex.dispose();
    this.sunsetSkyTex.dispose();
    this.nightSkyTex.dispose();
    this.shadowTex.dispose();
    this.envRT.dispose();
    this.extraGeos.forEach((g) => g.dispose());
    this.extraMats.forEach((m) => m.dispose());
    this.renderer.dispose();

    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
