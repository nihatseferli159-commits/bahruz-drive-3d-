import {
  AudioSettings,
  CAR_CATALOG,
  CAR_PAINTS,
  CameraMode,
  CarModelId,
  CarPaintId,
  SavedGameData,
  TimeOfDayMode,
  WeatherMode,
} from './types';

const SAVE_STORAGE_KEY = 'bahruz_drive_3d_save_v2';

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  muted: false,
  musicEnabled: true,
  masterVolume: 0.85,
  musicVolume: 0.65,
  sfxVolume: 0.85,
  voiceVolume: 0.95,
};

export function createDefaultSaveData(): SavedGameData {
  return {
    version: 2,
    selectedCarId: 'bmw_m4',
    selectedPaintId: 'crimson',
    cameraMode: 'chase',
    cameraSensitivity: 1.0,
    timeMode: 'auto',
    weatherMode: 'auto',
    totalDistanceKm: 0,
    bestTopSpeedKmh: 0,
    totalGatesPassed: 0,
    speedViolations: 0,
    pursuitsEvaded: 0,
    completedParkingIds: [],
    audioSettings: { ...DEFAULT_AUDIO_SETTINGS },
    musicTrackIndex: 0,
  };
}

export function loadGameSave(): SavedGameData {
  const defaults = createDefaultSaveData();
  if (typeof window === 'undefined' || !window.localStorage) {
    return defaults;
  }

  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SavedGameData>;

    const validCarIds = new Set<CarModelId>(CAR_CATALOG.map((c) => c.id));
    const validPaintIds = new Set<CarPaintId>(CAR_PAINTS.map((p) => p.id));
    const validCameras = new Set<CameraMode>(['chase', 'far', 'hood']);
    const validTimes = new Set<TimeOfDayMode>(['auto', 'day', 'sunset', 'night']);
    const validWeather = new Set<WeatherMode>(['auto', 'clear', 'rain']);

    return {
      version: 2,
      selectedCarId:
        parsed.selectedCarId && validCarIds.has(parsed.selectedCarId)
          ? parsed.selectedCarId
          : defaults.selectedCarId,
      selectedPaintId:
        parsed.selectedPaintId && validPaintIds.has(parsed.selectedPaintId)
          ? parsed.selectedPaintId
          : defaults.selectedPaintId,
      cameraMode:
        parsed.cameraMode && validCameras.has(parsed.cameraMode)
          ? parsed.cameraMode
          : defaults.cameraMode,
      cameraSensitivity:
        typeof parsed.cameraSensitivity === 'number' && Number.isFinite(parsed.cameraSensitivity)
          ? Math.min(2.0, Math.max(0.4, parsed.cameraSensitivity))
          : defaults.cameraSensitivity,
      timeMode:
        parsed.timeMode && validTimes.has(parsed.timeMode)
          ? parsed.timeMode
          : defaults.timeMode,
      weatherMode:
        parsed.weatherMode && validWeather.has(parsed.weatherMode)
          ? parsed.weatherMode
          : defaults.weatherMode,
      totalDistanceKm:
        typeof parsed.totalDistanceKm === 'number' && Number.isFinite(parsed.totalDistanceKm)
          ? Math.max(0, parsed.totalDistanceKm)
          : 0,
      bestTopSpeedKmh:
        typeof parsed.bestTopSpeedKmh === 'number' && Number.isFinite(parsed.bestTopSpeedKmh)
          ? Math.max(0, parsed.bestTopSpeedKmh)
          : 0,
      totalGatesPassed:
        typeof parsed.totalGatesPassed === 'number' && Number.isFinite(parsed.totalGatesPassed)
          ? Math.max(0, Math.floor(parsed.totalGatesPassed))
          : 0,
      speedViolations:
        typeof parsed.speedViolations === 'number' && Number.isFinite(parsed.speedViolations)
          ? Math.max(0, Math.floor(parsed.speedViolations))
          : 0,
      pursuitsEvaded:
        typeof parsed.pursuitsEvaded === 'number' && Number.isFinite(parsed.pursuitsEvaded)
          ? Math.max(0, Math.floor(parsed.pursuitsEvaded))
          : 0,
      completedParkingIds: Array.isArray(parsed.completedParkingIds)
        ? parsed.completedParkingIds.filter((x): x is string => typeof x === 'string')
        : [],
      audioSettings: {
        muted: Boolean(parsed.audioSettings?.muted ?? defaults.audioSettings.muted),
        musicEnabled: Boolean(
          parsed.audioSettings?.musicEnabled ?? defaults.audioSettings.musicEnabled,
        ),
        masterVolume:
          typeof parsed.audioSettings?.masterVolume === 'number'
            ? Math.min(1, Math.max(0, parsed.audioSettings.masterVolume))
            : defaults.audioSettings.masterVolume,
        musicVolume:
          typeof parsed.audioSettings?.musicVolume === 'number'
            ? Math.min(1, Math.max(0, parsed.audioSettings.musicVolume))
            : defaults.audioSettings.musicVolume,
        sfxVolume:
          typeof parsed.audioSettings?.sfxVolume === 'number'
            ? Math.min(1, Math.max(0, parsed.audioSettings.sfxVolume))
            : defaults.audioSettings.sfxVolume,
        voiceVolume:
          typeof parsed.audioSettings?.voiceVolume === 'number'
            ? Math.min(1, Math.max(0, parsed.audioSettings.voiceVolume))
            : defaults.audioSettings.voiceVolume,
      },
      musicTrackIndex:
        typeof parsed.musicTrackIndex === 'number' && Number.isFinite(parsed.musicTrackIndex)
          ? Math.max(0, Math.floor(parsed.musicTrackIndex))
          : 0,
    };
  } catch {
    return defaults;
  }
}

export function saveGameProgress(data: SavedGameData): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota/private-mode storage errors
  }
}
