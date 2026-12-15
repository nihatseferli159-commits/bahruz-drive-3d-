export type GamePhase = 'title' | 'garage' | 'playing' | 'paused';

export type CameraMode = 'chase' | 'far' | 'hood';

export type CarModelId =
  | 'bmw_m4'
  | 'bmw_m5'
  | 'amg_gt'
  | 'gtr_r35'
  | 'huracan'
  | 'porsche_911';

export type EngineSoundProfile = 'inline6' | 'v8_biturbo' | 'v6_gt' | 'v10_na' | 'flat6';

export interface CarSpec {
  id: CarModelId;
  brand: string;
  model: string;
  trim: string;
  horsepower: number;
  zeroToHundredSec: number;
  topSpeedKmh: number;
  nitroTopSpeedKmh: number;
  accelRate: number;
  nitroAccelRate: number;
  handling: number;
  braking: number;
  fuelEfficiency: number; // higher = slower drain
  weightKg: number;
  drivetrain: 'RWD' | 'AWD';
  engineLabel: string;
  soundProfile: EngineSoundProfile;
  defaultPaint: CarPaintId;
}

export type CarPaintId =
  | 'crimson'
  | 'cobalt'
  | 'amber'
  | 'silver'
  | 'emerald'
  | 'pearl'
  | 'obsidian'
  | 'sunset';

export interface CarPaintOption {
  id: CarPaintId;
  label: string;
  hex: number;
  swatch: string;
}

export const CAR_PAINTS: CarPaintOption[] = [
  { id: 'crimson', label: 'Toronto Red Metallic', hex: 0xc81422, swatch: '#C81422' },
  { id: 'cobalt', label: 'Tanzanite Blue', hex: 0x0b57d0, swatch: '#0B57D0' },
  { id: 'amber', label: 'Austin Yellow', hex: 0xd98200, swatch: '#D98200' },
  { id: 'silver', label: 'Skyscraper Grey', hex: 0x9aa4b2, swatch: '#9AA4B2' },
  { id: 'emerald', label: 'Isle of Man Green', hex: 0x0f6b4a, swatch: '#0F6B4A' },
  { id: 'pearl', label: 'Alpine Pearl White', hex: 0xe9eef5, swatch: '#E9EEF5' },
  { id: 'obsidian', label: 'Sapphire Black', hex: 0x181c24, swatch: '#181C24' },
  { id: 'sunset', label: 'Arancio Sunset', hex: 0xe64d14, swatch: '#E64D14' },
];

export const CAR_CATALOG: CarSpec[] = [
  {
    id: 'bmw_m4',
    brand: 'BMW',
    model: 'M4 Competition',
    trim: 'G82 Coupé',
    horsepower: 510,
    zeroToHundredSec: 3.5,
    topSpeedKmh: 250,
    nitroTopSpeedKmh: 305,
    accelRate: 26,
    nitroAccelRate: 44,
    handling: 1.02,
    braking: 1.0,
    fuelEfficiency: 1.0,
    weightKg: 1725,
    drivetrain: 'RWD',
    engineLabel: '3.0L Twin-Turbo I6',
    soundProfile: 'inline6',
    defaultPaint: 'crimson',
  },
  {
    id: 'bmw_m5',
    brand: 'BMW',
    model: 'M5 CS',
    trim: 'F90 Executive',
    horsepower: 635,
    zeroToHundredSec: 3.0,
    topSpeedKmh: 268,
    nitroTopSpeedKmh: 320,
    accelRate: 29,
    nitroAccelRate: 48,
    handling: 0.96,
    braking: 1.02,
    fuelEfficiency: 0.88,
    weightKg: 1825,
    drivetrain: 'AWD',
    engineLabel: '4.4L Twin-Turbo V8',
    soundProfile: 'v8_biturbo',
    defaultPaint: 'emerald',
  },
  {
    id: 'amg_gt',
    brand: 'Mercedes-AMG',
    model: 'GT R Pro',
    trim: 'C190 Biturbo',
    horsepower: 585,
    zeroToHundredSec: 3.4,
    topSpeedKmh: 264,
    nitroTopSpeedKmh: 318,
    accelRate: 27.5,
    nitroAccelRate: 46,
    handling: 1.05,
    braking: 1.06,
    fuelEfficiency: 0.9,
    weightKg: 1655,
    drivetrain: 'RWD',
    engineLabel: '4.0L Biturbo V8',
    soundProfile: 'v8_biturbo',
    defaultPaint: 'silver',
  },
  {
    id: 'gtr_r35',
    brand: 'Nissan',
    model: 'GT-R NISMO',
    trim: 'R35 Track Edition',
    horsepower: 600,
    zeroToHundredSec: 2.8,
    topSpeedKmh: 272,
    nitroTopSpeedKmh: 325,
    accelRate: 30.5,
    nitroAccelRate: 50,
    handling: 1.04,
    braking: 1.05,
    fuelEfficiency: 0.86,
    weightKg: 1740,
    drivetrain: 'AWD',
    engineLabel: '3.8L Twin-Turbo V6',
    soundProfile: 'v6_gt',
    defaultPaint: 'pearl',
  },
  {
    id: 'huracan',
    brand: 'Lamborghini',
    model: 'Huracán EVO',
    trim: 'LP 640-4',
    horsepower: 640,
    zeroToHundredSec: 2.9,
    topSpeedKmh: 286,
    nitroTopSpeedKmh: 340,
    accelRate: 32,
    nitroAccelRate: 53,
    handling: 1.1,
    braking: 1.1,
    fuelEfficiency: 0.8,
    weightKg: 1422,
    drivetrain: 'AWD',
    engineLabel: '5.2L Naturally Aspirated V10',
    soundProfile: 'v10_na',
    defaultPaint: 'sunset',
  },
  {
    id: 'porsche_911',
    brand: 'Porsche',
    model: '911 GT3',
    trim: '992 Motorsport',
    horsepower: 510,
    zeroToHundredSec: 3.2,
    topSpeedKmh: 266,
    nitroTopSpeedKmh: 318,
    accelRate: 28,
    nitroAccelRate: 47,
    handling: 1.14,
    braking: 1.12,
    fuelEfficiency: 1.06,
    weightKg: 1435,
    drivetrain: 'RWD',
    engineLabel: '4.0L High-Rev Flat-6',
    soundProfile: 'flat6',
    defaultPaint: 'cobalt',
  },
];

export function getCarSpec(id: CarModelId): CarSpec {
  return CAR_CATALOG.find((c) => c.id === id) ?? CAR_CATALOG[0];
}

export type TimeOfDayMode = 'auto' | 'day' | 'sunset' | 'night';
export type WeatherMode = 'auto' | 'clear' | 'rain';

export interface GpsDestination {
  id: string;
  label: string;
  category: 'landmark' | 'gas' | 'parking' | 'police' | 'district';
  x: number;
  z: number;
}

export interface GasStationDef {
  id: string;
  name: string;
  x: number;
  z: number;
  radius: number;
}

export interface SpeedCameraDef {
  id: string;
  x: number;
  z: number;
  limitKmh: number;
  cooldown: number;
}

export interface ParkingZoneDef {
  id: string;
  name: string;
  x: number;
  z: number;
  heading: number; // ideal car heading
  radius: number;
  progress: number; // 0..1
  completed: boolean;
}

export interface TelemetrySnapshot {
  speedKmh: number;
  rpmRatio: number;
  gear: string;
  nitro: number;
  nitroActive: boolean;
  fuel: number; // 0..100
  isRefueling: boolean;
  topSpeedKmh: number;
  distanceKm: number;
  elapsedSec: number;
  gatesPassed: number;
  collisionFlash: number;
  carX: number;
  carZ: number;
  carHeading: number;
  npcX: number;
  npcZ: number;
  maleGroups: { x: number; z: number }[];
  policeStation: { x: number; z: number };
  trafficDots: { x: number; z: number }[];
  pursuitCars: { x: number; z: number; heading: number }[];
  wantedLevel: number; // 0..3
  pursuitCooldownRatio: number; // 0..1
  speedViolations: number;
  parkingCompleted: number;
  parkingTotal: number;
  activeParkingProgress: number; // 0..1
  activeParkingName: string | null;
  districtName: string;
  timeNormalized: number; // 0..1 (0.5 = noon, 0/1 = midnight)
  isNight: boolean;
  isRaining: boolean;
  gpsTarget: GpsDestination | null;
  gpsDistanceM: number;
}

export interface AABBCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface CircleCollider {
  x: number;
  z: number;
  radius: number;
}

export interface RoadSegmentDef {
  x: number;
  z: number;
  width: number;
  length: number;
  rotY?: number;
}

export interface BuildingMapDef {
  x: number;
  z: number;
  w: number;
  d: number;
}

export interface WorldMapData {
  worldHalfSize: number;
  roads: RoadSegmentDef[];
  buildings: BuildingMapDef[];
  gates: { x: number; z: number }[];
  gasStations: GasStationDef[];
  speedCameras: SpeedCameraDef[];
  parkingZones: { id: string; name: string; x: number; z: number; completed: boolean }[];
  roundabouts: { x: number; z: number; radius: number }[];
  canalZ: number;
  bridgesX: number[];
  mountainRing: { x: number; z: number; radius: number }[];
  destinations: GpsDestination[];
}

export interface InputState {
  forward: boolean;
  backward: boolean;
  left: boolean;
  right: boolean;
  brake: boolean;
  nitro: boolean;
}

export interface AudioSettings {
  muted: boolean;
  musicEnabled: boolean;
  masterVolume: number; // 0..1
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  voiceVolume: number; // 0..1
}

export interface MusicTrackInfo {
  id: string;
  title: string;
  artist: string;
  kind: 'builtin' | 'local';
  url?: string;
}

export interface MusicPlayerState {
  tracks: MusicTrackInfo[];
  currentIndex: number;
  isPlaying: boolean;
}

export interface SavedGameData {
  version: 2;
  selectedCarId: CarModelId;
  selectedPaintId: CarPaintId;
  cameraMode: CameraMode;
  cameraSensitivity: number;
  timeMode: TimeOfDayMode;
  weatherMode: WeatherMode;
  totalDistanceKm: number;
  bestTopSpeedKmh: number;
  totalGatesPassed: number;
  speedViolations: number;
  pursuitsEvaded: number;
  completedParkingIds: string[];
  audioSettings: AudioSettings;
  musicTrackIndex: number;
}
