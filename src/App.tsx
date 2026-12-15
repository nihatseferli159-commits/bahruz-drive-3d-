import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Car,
  ChevronDown,
  ChevronUp,
  CloudRain,
  Disc3,
  Download,
  HelpCircle,
  MapPin,
  Maximize2,
  Minimize2,
  Moon,
  Music,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  SkipForward,
  SlidersHorizontal,
  Smartphone,
  Sun,
  Sunset,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { AudioMixerPanel } from './components/AudioMixerPanel';
import { GarageModal } from './components/GarageModal';
import { Minimap } from './components/Minimap';
import { MusicPlayerPanel } from './components/MusicPlayerPanel';
import { SpeedometerHud } from './components/SpeedometerHud';
import { DriveEngine } from './game/DriveEngine';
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
  TelemetrySnapshot,
  TimeOfDayMode,
  WeatherMode,
  WorldMapData,
} from './game/types';

const INITIAL_TELEMETRY: TelemetrySnapshot = {
  speedKmh: 0,
  rpmRatio: 0.16,
  gear: 'N',
  nitro: 100,
  nitroActive: false,
  fuel: 100,
  isRefueling: false,
  topSpeedKmh: 0,
  distanceKm: 0,
  elapsedSec: 0,
  gatesPassed: 0,
  collisionFlash: 0,
  carX: 5.5,
  carZ: 62,
  carHeading: 0,
  npcX: 12.4,
  npcZ: 38,
  maleGroups: [
    { x: -12.8, z: 18 },
    { x: 12.8, z: -34 },
    { x: -36, z: -12.8 },
  ],
  policeStation: { x: 60, z: -26 },
  trafficDots: [],
  pursuitCars: [],
  wantedLevel: 0,
  pursuitCooldownRatio: 0,
  speedViolations: 0,
  parkingCompleted: 0,
  parkingTotal: 4,
  activeParkingProgress: 0,
  activeParkingName: null,
  districtName: 'Baku Central Plaza',
  timeNormalized: 0.42,
  isNight: false,
  isRaining: false,
  gpsTarget: null,
  gpsDistanceM: 0,
};

function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = Math.floor(totalSeconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<DriveEngine | null>(null);

  const [phase, setPhase] = useState<GamePhase>('title');
  const [garageOrigin, setGarageOrigin] = useState<'title' | 'paused'>('title');
  const [telemetry, setTelemetry] = useState<TelemetrySnapshot>(INITIAL_TELEMETRY);
  const [mapData, setMapData] = useState<WorldMapData | null>(null);
  const [selectedCarId, setSelectedCarId] = useState<CarModelId>('bmw_m4');
  const [paintId, setPaintId] = useState<CarPaintId>('crimson');
  const [cameraMode, setCameraMode] = useState<CameraMode>('chase');
  const [cameraSensitivity, setCameraSensitivity] = useState(1.0);
  const [timeMode, setTimeMode] = useState<TimeOfDayMode>('auto');
  const [weatherMode, setWeatherMode] = useState<WeatherMode>('auto');
  const [gpsTarget, setGpsTarget] = useState<GpsDestination | null>(null);
  const [showGpsMenu, setShowGpsMenu] = useState(false);
  const [savedStats, setSavedStats] = useState({
    totalDistanceKm: 0,
    bestTopSpeedKmh: 0,
    parkingDone: 0,
  });

  const [audioSettings, setAudioSettings] = useState<AudioSettings>({
    muted: false,
    musicEnabled: true,
    masterVolume: 0.85,
    musicVolume: 0.65,
    sfxVolume: 0.85,
    voiceVolume: 0.95,
  });
  const [showMixer, setShowMixer] = useState(false);
  const [showMusicPlayer, setShowMusicPlayer] = useState(false);
  const [musicState, setMusicState] = useState<MusicPlayerState>({
    tracks: [
      { id: 'builtin-0', title: 'Baku Night Pop', artist: 'Bahruz Original Pop Mix', kind: 'builtin' },
      { id: 'builtin-1', title: 'D-Hijaz Canyon Cruise', artist: 'Tar & Naghara Cinematic', kind: 'builtin' },
      { id: 'builtin-2', title: 'Xəzər Sahili Sunset', artist: 'Azerbaijani Chill Pop', kind: 'builtin' },
    ],
    currentIndex: 0,
    isPlaying: true,
  });
  const [announcementText, setAnnouncementText] = useState<string | null>(null);
  const [eventToast, setEventToast] = useState<{
    kind: 'radar' | 'fuel' | 'parking' | 'pursuit';
    text: string;
  } | null>(null);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [contextLost, setContextLost] = useState(false);
  const [policePromptOpen, setPolicePromptOpen] = useState(false);
  const [portraitDismissed, setPortraitDismissed] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [touchActive, setTouchActive] = useState<Record<keyof InputState, boolean>>({
    forward: false,
    backward: false,
    left: false,
    right: false,
    brake: false,
    nitro: false,
  });
  const [viewport, setViewport] = useState(() => ({
    w: typeof window !== 'undefined' ? window.innerWidth : 1280,
    h: typeof window !== 'undefined' ? window.innerHeight : 720,
    isTouch:
      typeof window !== 'undefined' &&
      (window.matchMedia?.('(pointer: coarse)').matches ||
        navigator.maxTouchPoints > 0 ||
        /Android|Mobi/i.test(navigator.userAgent)),
  }));

  useEffect(() => {
    const updateViewport = () => {
      setViewport({
        w: window.innerWidth,
        h: window.innerHeight,
        isTouch:
          window.matchMedia?.('(pointer: coarse)').matches ||
          navigator.maxTouchPoints > 0 ||
          /Android|Mobi/i.test(navigator.userAgent),
      });
    };
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };

    window.addEventListener('resize', updateViewport);
    window.addEventListener('orientationchange', updateViewport);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      window.removeEventListener('resize', updateViewport);
      window.removeEventListener('orientationchange', updateViewport);
      document.removeEventListener('fullscreenchange', onFsChange);
    };
  }, []);

  const isCompactLandscape = viewport.w > viewport.h && viewport.h <= 560;
  const useTouchLayout = viewport.isTouch || viewport.w < 768 || isCompactLandscape;
  const isPortraitTouch = viewport.isTouch && viewport.h > viewport.w;
  const supportsFullscreen =
    typeof document !== 'undefined' &&
    typeof document.documentElement.requestFullscreen === 'function';

  // Initialize Three.js DriveEngine once in isolated container ref
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const engine = new DriveEngine(
      container,
      (snap) => setTelemetry(snap),
      (lost) => setContextLost(lost),
      (text) => setAnnouncementText(text),
      (err) => setAudioError(err),
      (visible) => setPolicePromptOpen(visible),
      (toast) => setEventToast(toast),
    );
    engineRef.current = engine;
    setMapData(engine.getMapData());

    const saved = engine.getInitialSaveData();
    setSelectedCarId(saved.selectedCarId);
    setPaintId(saved.selectedPaintId);
    setCameraMode(saved.cameraMode);
    setCameraSensitivity(saved.cameraSensitivity);
    setTimeMode(saved.timeMode);
    setWeatherMode(saved.weatherMode);
    setAudioSettings(saved.audioSettings);
    setSavedStats({
      totalDistanceKm: saved.totalDistanceKm,
      bestTopSpeedKmh: saved.bestTopSpeedKmh,
      parkingDone: saved.completedParkingIds.length,
    });

    engine.setOnMusicStateChange((ms) => {
      setMusicState(ms);
      setAudioSettings((prev) =>
        prev.musicEnabled === ms.isPlaying ? prev : { ...prev, musicEnabled: ms.isPlaying },
      );
    });

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const enterMobileFullscreenLandscape = useCallback(() => {
    if (!viewport.isTouch) return;
    try {
      const rootEl = document.documentElement;
      if (!document.fullscreenElement && typeof rootEl.requestFullscreen === 'function') {
        void rootEl.requestFullscreen().catch(() => {});
      }
      const ori = screen.orientation as ScreenOrientation & {
        lock?: (orientation: string) => Promise<void>;
      };
      if (ori && typeof ori.lock === 'function') {
        void ori.lock('landscape').catch(() => {});
      }
    } catch {
      // Ignore fullscreen/orientation lock errors in restricted containers
    }
  }, [viewport.isTouch]);

  const toggleFullscreen = useCallback(() => {
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen?.().catch(() => {});
      } else {
        void document.documentElement.requestFullscreen?.().catch(() => {});
        const ori = screen.orientation as ScreenOrientation & {
          lock?: (orientation: string) => Promise<void>;
        };
        if (viewport.isTouch && ori && typeof ori.lock === 'function') {
          void ori.lock('landscape').catch(() => {});
        }
      }
    } catch {
      // Ignore restricted fullscreen error
    }
  }, [viewport.isTouch]);

  const clearTouchActive = useCallback(() => {
    setTouchActive({
      forward: false,
      backward: false,
      left: false,
      right: false,
      brake: false,
      nitro: false,
    });
  }, []);

  const startGame = useCallback(() => {
    enterMobileFullscreenLandscape();
    setShowInstructions(false);
    setShowGpsMenu(false);
    setPhase('playing');
    engineRef.current?.setPhase('playing');
  }, [enterMobileFullscreenLandscape]);

  const openGarage = useCallback(
    (from: 'title' | 'paused') => {
      clearTouchActive();
      setShowInstructions(false);
      setShowMixer(false);
      setShowMusicPlayer(false);
      setShowGpsMenu(false);
      setGarageOrigin(from);
      setPhase('garage');
      engineRef.current?.setPhase('garage');
    },
    [clearTouchActive],
  );

  const closeGarageBack = useCallback(() => {
    setPhase(garageOrigin);
    engineRef.current?.setPhase(garageOrigin);
  }, [garageOrigin]);

  const pauseGame = useCallback(() => {
    clearTouchActive();
    setShowGpsMenu(false);
    setPhase('paused');
    engineRef.current?.setPhase('paused');
  }, [clearTouchActive]);

  const resumeGame = useCallback(() => {
    setShowGpsMenu(false);
    setPhase('playing');
    engineRef.current?.setPhase('playing');
  }, []);

  const restartGame = useCallback(() => {
    clearTouchActive();
    setPolicePromptOpen(false);
    setShowGpsMenu(false);
    engineRef.current?.restart();
    setTelemetry(INITIAL_TELEMETRY);
    setPhase('playing');
    engineRef.current?.setPhase('playing');
  }, [clearTouchActive]);

  const returnToTitle = useCallback(() => {
    clearTouchActive();
    setPolicePromptOpen(false);
    setShowGpsMenu(false);
    engineRef.current?.restart();
    setTelemetry(INITIAL_TELEMETRY);
    setPhase('title');
    engineRef.current?.setPhase('title');
  }, [clearTouchActive]);

  const handlePoliceRespond = useCallback(() => {
    engineRef.current?.respondToPolice();
  }, []);

  const handleCarSelect = useCallback((id: CarModelId) => {
    setSelectedCarId(id);
    engineRef.current?.setCarModel(id);
  }, []);

  const handlePaintChange = useCallback((id: CarPaintId) => {
    setPaintId(id);
    engineRef.current?.setCarPaint(id);
  }, []);

  const cycleCamera = useCallback(() => {
    setCameraMode((prev) => {
      const order: CameraMode[] = ['chase', 'far', 'hood'];
      const next = order[(order.indexOf(prev) + 1) % order.length];
      engineRef.current?.setCameraMode(next);
      return next;
    });
  }, []);

  const handleSelectCamera = useCallback((mode: CameraMode) => {
    setCameraMode(mode);
    engineRef.current?.setCameraMode(mode);
  }, []);

  const handleResetCamera = useCallback(() => {
    engineRef.current?.resetCameraOrbit();
  }, []);

  const handleCameraSensitivityChange = useCallback((val: number) => {
    setCameraSensitivity(val);
    engineRef.current?.setCameraSensitivity(val);
  }, []);

  const cycleTimeMode = useCallback(() => {
    setTimeMode((prev) => {
      const order: TimeOfDayMode[] = ['auto', 'day', 'sunset', 'night'];
      const next = order[(order.indexOf(prev) + 1) % order.length];
      engineRef.current?.setTimeMode(next);
      return next;
    });
  }, []);

  const cycleWeatherMode = useCallback(() => {
    setWeatherMode((prev) => {
      const order: WeatherMode[] = ['auto', 'clear', 'rain'];
      const next = order[(order.indexOf(prev) + 1) % order.length];
      engineRef.current?.setWeatherMode(next);
      return next;
    });
  }, []);

  const handleSelectGps = useCallback((dest: GpsDestination | null) => {
    setGpsTarget(dest);
    engineRef.current?.setGpsDestination(dest);
    setShowGpsMenu(false);
  }, []);

  const handleDownloadZip = useCallback(() => {
    const link = document.createElement('a');
    link.href = '/api/export-zip';
    link.download = 'bahruz-drive-3d.zip';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, []);

  const updateAudioSettings = useCallback((next: AudioSettings) => {
    setAudioSettings(next);
    engineRef.current?.setAudioSettings(next);
  }, []);

  const toggleMute = useCallback(() => {
    setAudioSettings((prev) => {
      const next = { ...prev, muted: !prev.muted };
      engineRef.current?.setAudioSettings(next);
      return next;
    });
  }, []);

  const toggleMusic = useCallback(() => {
    setAudioSettings((prev) => {
      const next = { ...prev, musicEnabled: !prev.musicEnabled };
      engineRef.current?.setAudioSettings(next);
      return next;
    });
  }, []);

  const handleMusicPlay = useCallback(() => {
    engineRef.current?.playMusic();
  }, []);

  const handleMusicPause = useCallback(() => {
    engineRef.current?.pauseMusic();
  }, []);

  const handleMusicNext = useCallback(() => {
    engineRef.current?.nextTrack();
  }, []);

  const handleMusicPrev = useCallback(() => {
    engineRef.current?.prevTrack();
  }, []);

  const handleSelectTrack = useCallback((index: number) => {
    engineRef.current?.selectTrack(index);
  }, []);

  const handleMusicVolumeChange = useCallback((volume: number) => {
    setAudioSettings((prev) => {
      const next = { ...prev, musicVolume: volume };
      engineRef.current?.setAudioSettings(next);
      return next;
    });
  }, []);

  const handleUploadMusicFiles = useCallback((files: FileList) => {
    engineRef.current?.addLocalMusicFiles(files);
  }, []);

  // Global keyboard shortcuts for game flow
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (phase === 'title') {
        if (e.code === 'Enter' || e.code === 'Space') {
          e.preventDefault();
          startGame();
        }
        return;
      }

      if (phase === 'garage') {
        if (e.code === 'Escape') {
          e.preventDefault();
          closeGarageBack();
        } else if (e.code === 'Enter') {
          e.preventDefault();
          startGame();
        }
        return;
      }

      if (e.code === 'Escape') {
        e.preventDefault();
        if (phase === 'playing') pauseGame();
        else if (phase === 'paused') resumeGame();
        return;
      }

      if (phase === 'playing') {
        if (policePromptOpen && (e.code === 'KeyE' || e.code === 'Enter')) {
          e.preventDefault();
          handlePoliceRespond();
        } else if (e.code === 'KeyC') {
          cycleCamera();
        } else if (e.code === 'KeyV') {
          handleResetCamera();
        } else if (e.code === 'KeyH') {
          setDockCollapsed((prev) => !prev);
        } else if (e.code === 'KeyM') {
          toggleMute();
        } else if (e.code === 'KeyR') {
          restartGame();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    phase,
    policePromptOpen,
    handlePoliceRespond,
    startGame,
    closeGarageBack,
    pauseGame,
    resumeGame,
    cycleCamera,
    handleResetCamera,
    toggleMute,
    restartGame,
  ]);

  const setTouchKey = useCallback((key: keyof InputState, active: boolean) => {
    engineRef.current?.setTouchControl(key, active);
    setTouchActive((prev) => (prev[key] === active ? prev : { ...prev, [key]: active }));
  }, []);

  const bindTouch = (key: keyof InputState) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore if pointer capture unavailable
      }
      setTouchKey(key, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      try {
        if (e.currentTarget.hasPointerCapture(e.pointerId)) {
          e.currentTarget.releasePointerCapture(e.pointerId);
        }
      } catch {
        // Ignore
      }
      setTouchKey(key, false);
    },
    onPointerCancel: () => setTouchKey(key, false),
    onLostPointerCapture: () => setTouchKey(key, false),
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const activeCarSpec = getCarSpec(selectedCarId);

  return (
    <div
      className="relative w-screen overflow-hidden bg-slate-950 text-slate-50 select-none"
      style={{ height: '100dvh' }}
    >
      {/* Isolated WebGL Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full z-0" />

      {/* Collision Impact Flash Vignette */}
      {phase === 'playing' && telemetry.collisionFlash > 0.05 && (
        <div
          className="pointer-events-none absolute inset-0 z-10 border-[6px] border-amber-400/60"
          style={{
            opacity: Math.min(0.65, telemetry.collisionFlash),
            boxShadow: 'inset 0 0 80px rgba(245, 158, 11, 0.35)',
          }}
        />
      )}

      {/* WebGL Context Lost Fallback */}
      {contextLost && (
        <div
          className="absolute inset-0 z-50 flex items-center justify-center p-6"
          style={{ backgroundColor: 'rgba(6, 10, 18, 0.94)' }}
        >
          <div className="max-w-md rounded-xl border border-white/15 bg-slate-900 p-6 text-center space-y-3">
            <h2 className="font-display text-2xl font-bold text-white">
              Graphics Context Restoring
            </h2>
            <p className="text-sm text-slate-300">
              Your browser paused WebGL rendering. Waiting for graphics recovery, or reload the page if needed.
            </p>
          </div>
        </div>
      )}

      {/* Portrait Rotation Notice for Mobile Phones */}
      {isPortraitTouch && !portraitDismissed && (
        <div className="pointer-events-auto fixed top-2 left-1/2 -translate-x-1/2 z-50 w-[92vw] max-w-sm">
          <div
            className="flex items-center justify-between gap-2.5 rounded-lg border border-cyan-400/50 px-3 py-2 text-xs text-slate-100 shadow-xl"
            style={{ backgroundColor: 'rgba(10, 15, 26, 0.94)' }}
          >
            <div className="flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-cyan-400 shrink-0 rotate-90" />
              <span>Rotate phone to 16:9 landscape for best driving controls</span>
            </div>
            <button
              type="button"
              onClick={() => setPortraitDismissed(true)}
              className="px-2 py-0.5 rounded bg-slate-800 text-[11px] font-semibold text-cyan-300 shrink-0 cursor-pointer"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* TITLE SCREEN OVERLAY */}
      {phase === 'title' && (
        <div className="absolute inset-0 z-20 flex flex-col justify-between pointer-events-none overflow-y-auto">
          <div
            className="absolute inset-y-0 left-0 w-full md:w-[660px] pointer-events-none"
            style={{
              background:
                'linear-gradient(90deg, rgba(6,10,18,0.88) 0%, rgba(6,10,18,0.62) 60%, rgba(6,10,18,0) 100%)',
            }}
          />

          {/* Top Bar */}
          <div
            className={`relative z-10 flex items-center justify-between gap-2 ${
              isCompactLandscape ? 'px-4 py-2' : 'px-6 py-4 md:px-10'
            }`}
          >
            <div className="text-[11px] md:text-xs font-medium tracking-widest text-slate-300 uppercase truncate">
              Open-World Baku · 6 Supercars · Dynamic Weather
            </div>
            <div className="relative flex flex-wrap items-center justify-end gap-1.5 md:gap-2 pointer-events-auto">
              <button
                type="button"
                onClick={toggleMusic}
                className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  audioSettings.musicEnabled
                    ? 'border-cyan-400/50 text-cyan-300'
                    : 'border-white/15 text-slate-300'
                }`}
                style={{ backgroundColor: 'rgba(15, 23, 42, 0.85)' }}
              >
                <Music className="w-4 h-4" />
                Music: {audioSettings.musicEnabled ? 'ON' : 'OFF'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMusicPlayer((v) => !v);
                  setShowMixer(false);
                }}
                className={`flex items-center gap-1.5 px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showMusicPlayer
                    ? 'border-cyan-400/60 text-cyan-300'
                    : 'border-white/15 text-slate-100 hover:bg-slate-800'
                }`}
                style={{ backgroundColor: 'rgba(15, 23, 42, 0.85)' }}
              >
                <Disc3 className="w-4 h-4 text-cyan-400" />
                Player
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowMixer((v) => !v);
                  setShowMusicPlayer(false);
                }}
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-white/15 text-xs font-semibold text-slate-100 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                style={{ backgroundColor: 'rgba(15, 23, 42, 0.85)' }}
              >
                <SlidersHorizontal className="w-4 h-4 text-amber-400" />
                Volume
              </button>

              <button
                type="button"
                onClick={() => setShowInstructions((v) => !v)}
                className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-white/15 text-xs font-semibold text-slate-100 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                style={{ backgroundColor: 'rgba(15, 23, 42, 0.85)' }}
              >
                <HelpCircle className="w-4 h-4 text-amber-400" />
                Guide
              </button>

              <button
                type="button"
                onClick={handleDownloadZip}
                title="Download full project ZIP"
                className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg border border-white/15 text-xs font-semibold text-slate-100 hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                style={{ backgroundColor: 'rgba(15, 23, 42, 0.85)' }}
              >
                <Download className="w-4 h-4 text-emerald-400" />
                ZIP
              </button>

              <button
                type="button"
                onClick={toggleMute}
                aria-label={audioSettings.muted ? 'Unmute audio' : 'Mute audio'}
                className="p-2 rounded-lg border border-white/15 text-slate-100 hover:bg-slate-800 transition-colors cursor-pointer"
                style={{ backgroundColor: 'rgba(15, 23, 42, 0.85)' }}
              >
                {audioSettings.muted ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>

              {showMixer && (
                <div className="absolute right-0 top-12 z-40">
                  <AudioMixerPanel
                    settings={audioSettings}
                    onChange={updateAudioSettings}
                    cameraSensitivity={cameraSensitivity}
                    onCameraSensitivityChange={handleCameraSensitivityChange}
                    onResetCamera={handleResetCamera}
                    onClose={() => setShowMixer(false)}
                  />
                </div>
              )}

              {showMusicPlayer && (
                <div className="absolute right-0 top-12 z-40">
                  <MusicPlayerPanel
                    state={musicState}
                    musicVolume={audioSettings.musicVolume}
                    onPlay={handleMusicPlay}
                    onPause={handleMusicPause}
                    onNext={handleMusicNext}
                    onPrev={handleMusicPrev}
                    onSelectTrack={handleSelectTrack}
                    onVolumeChange={handleMusicVolumeChange}
                    onUploadFiles={handleUploadMusicFiles}
                    onClose={() => setShowMusicPlayer(false)}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Center-Left Hero Title Lockup */}
          <div
            className={`relative z-10 my-auto pointer-events-auto ${
              isCompactLandscape ? 'px-5 max-w-lg' : 'px-6 md:px-12 max-w-xl'
            }`}
          >
            <svg
              viewBox="0 0 540 130"
              className={`w-full h-auto ${
                isCompactLandscape ? 'max-w-[260px] mb-1.5' : 'max-w-[440px] mb-3.5'
              }`}
              role="img"
              aria-label="BAHRUZ DRIVE 3D"
            >
              <defs>
                <linearGradient id="bahruzGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#FFFFFF" />
                  <stop offset="68%" stopColor="#F8FAFC" />
                  <stop offset="100%" stopColor="#CBD5E1" />
                </linearGradient>
                <linearGradient id="accentBar" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#F59E0B" />
                  <stop offset="55%" stopColor="#EF4444" />
                  <stop offset="100%" stopColor="#06B6D4" />
                </linearGradient>
              </defs>
              <polygon points="0,12 18,12 10,32 0,32" fill="#F59E0B" />
              <text
                x="28"
                y="29"
                fill="#94A3B8"
                fontFamily="Chakra Petch, sans-serif"
                fontWeight="600"
                fontSize="16"
                letterSpacing="5"
              >
                BAKU OPEN WORLD · 6 SUPERCARS
              </text>
              <text
                x="0"
                y="84"
                fill="url(#bahruzGrad)"
                fontFamily="Chakra Petch, sans-serif"
                fontWeight="700"
                fontStyle="italic"
                fontSize="58"
                letterSpacing="1"
              >
                BAHRUZ DRIVE
              </text>
              <rect x="0" y="98" width="290" height="5" fill="url(#accentBar)" />
              <text
                x="306"
                y="108"
                fill="#22D3EE"
                fontFamily="Chakra Petch, sans-serif"
                fontWeight="700"
                fontStyle="italic"
                fontSize="30"
                letterSpacing="2"
              >
                3D
              </text>
            </svg>

            <p
              className={`text-slate-200 leading-relaxed max-w-md ${
                isCompactLandscape ? 'text-xs mb-1.5' : 'text-sm md:text-base mb-2.5'
              }`}
            >
              Bəhruzun oyununa xoş gəlmisiniz! Sükan arxasına keçin və macəraya başlayın!
            </p>
            {!isCompactLandscape && (
              <p className="text-xs md:text-sm text-slate-300 leading-relaxed max-w-md mb-5">
                Explore highways, bridges, roundabouts, mountain passes, gas stations, and speed cameras with AI traffic, police pursuits, and 6 selectable sports cars.
              </p>
            )}

            {/* Selected Vehicle & Paint Swatches */}
            <div className={isCompactLandscape ? 'space-y-2' : 'space-y-4'}>
              <div className="flex flex-wrap items-center gap-3">
                <div className="text-xs text-slate-200">
                  <span className="text-slate-400">Active Car: </span>
                  <span className="font-display font-bold text-amber-300">
                    {activeCarSpec.brand} {activeCarSpec.model}
                  </span>
                  <span className="text-slate-400 ml-2">
                    ({activeCarSpec.horsepower} hp)
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {CAR_PAINTS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => handlePaintChange(p.id)}
                    title={p.label}
                    aria-label={p.label}
                    className={`${
                      isCompactLandscape ? 'w-6 h-6' : 'w-7 h-7'
                    } rounded-full border-2 transition-transform cursor-pointer ${
                      paintId === p.id
                        ? 'border-white scale-110'
                        : 'border-white/30 hover:scale-105'
                    }`}
                    style={{ backgroundColor: p.swatch }}
                  />
                ))}
              </div>

              {/* Primary Start + 3D Garage CTAs */}
              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={startGame}
                  className={`flex items-center gap-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold tracking-wide shadow-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isCompactLandscape ? 'px-5 py-2 text-sm' : 'px-7 py-3.5 text-lg'
                  }`}
                >
                  <Play className={`${isCompactLandscape ? 'w-4 h-4' : 'w-5 h-5'} fill-current`} />
                  START
                </button>

                <button
                  type="button"
                  onClick={() => openGarage('title')}
                  className={`flex items-center gap-2 rounded-lg border border-cyan-400/50 text-cyan-200 hover:bg-slate-800 font-display font-bold tracking-wide shadow-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isCompactLandscape ? 'px-4 py-2 text-sm' : 'px-5 py-3.5 text-base'
                  }`}
                  style={{ backgroundColor: 'rgba(15, 23, 42, 0.88)' }}
                >
                  <Car className="w-4 h-4 text-cyan-400" />
                  3D GARAGE
                </button>
              </div>
            </div>
          </div>

          {/* Bottom Control Hint Line */}
          <div
            className={`relative z-10 flex flex-wrap items-center justify-between gap-4 text-slate-300 ${
              isCompactLandscape ? 'px-5 py-1.5 text-[11px]' : 'px-6 py-4 md:px-12 text-xs'
            }`}
          >
            <div>
              {useTouchLayout
                ? '16:9 Landscape Touch Steering · Gas · Brake · Nitro · 6 Cars & GPS Ready'
                : 'WASD / Arrows Drive · Shift Nitro · Space Handbrake · C Camera · Esc Pause'}
            </div>
          </div>

          {/* Instructions Modal on Title Screen */}
          {showInstructions && (
            <div
              className="absolute inset-0 z-30 flex items-center justify-center p-4 pointer-events-auto"
              style={{ backgroundColor: 'rgba(6, 10, 18, 0.8)' }}
            >
              <div className="w-full max-w-xl rounded-xl border border-white/15 bg-slate-900 p-5 shadow-2xl space-y-4 max-h-[90dvh] overflow-y-auto">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <h2 className="font-display text-xl font-bold text-white">
                    Driving Controls &amp; Open-World Guide
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowInstructions(false)}
                    className="px-3 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
                  >
                    Close
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="rounded-lg bg-slate-800/80 p-3">
                    <div className="font-semibold text-amber-400 mb-1">Controls</div>
                    <div className="text-slate-200 text-xs space-y-1">
                      <div>W / Up — Accelerate · S / Down — Brake &amp; Reverse</div>
                      <div>A / D or Left / Right — Steer · Space — Handbrake</div>
                      <div>Shift or N — Nitro Boost · Drag Screen — 360° Free Camera</div>
                      <div>C — Camera Mode · V — Reset Camera · H — Hide Controls</div>
                    </div>
                  </div>
                  <div className="rounded-lg bg-slate-800/80 p-3">
                    <div className="font-semibold text-cyan-400 mb-1">World Systems</div>
                    <div className="text-slate-200 text-xs space-y-1">
                      <div>3D Garage — Switch between 6 curved supercars &amp; 8 paints</div>
                      <div>Baku Pedestrians — Admirers wave, pedestrians dodge fast cars</div>
                      <div>Fuel &amp; Parking — Refill at Azpetrol, park in yellow P bays</div>
                      <div>Police Station — Stop by &ldquo;POLİS&rdquo; or outrun pursuit patrols</div>
                    </div>
                  </div>
                </div>

                <div className="rounded-lg bg-slate-800/60 p-3 text-xs text-slate-300 space-y-1.5 leading-relaxed">
                  <div className="font-semibold text-white">Android APK &amp; Offline Mode</div>
                  <div>
                    This app runs 100% offline with bundled Capacitor Android files (<code className="text-amber-300">com.bahruz.drive3d</code>), custom launcher icons, landscape lock, and offline Azerbaijani speech fallback. See <code className="text-cyan-300">ANDROID_APK_BUILD.md</code> inside the project ZIP to compile your signed release <code className="text-emerald-300">.apk</code>.
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadZip}
                    className="inline-flex items-center gap-1.5 mt-1 px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white font-semibold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Download Full Project + Android Studio ZIP
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3D GARAGE SHOWROOM OVERLAY */}
      {phase === 'garage' && (
        <GarageModal
          selectedCarId={selectedCarId}
          selectedPaintId={paintId}
          bestTopSpeedKmh={Math.max(savedStats.bestTopSpeedKmh, telemetry.topSpeedKmh)}
          totalDistanceKm={Math.max(savedStats.totalDistanceKm, telemetry.distanceKm)}
          parkingDone={telemetry.parkingCompleted || savedStats.parkingDone}
          parkingTotal={telemetry.parkingTotal}
          compact={isCompactLandscape || viewport.w < 700}
          onSelectCar={handleCarSelect}
          onSelectPaint={handlePaintChange}
          onDrive={startGame}
          onBack={closeGarageBack}
        />
      )}

      {/* ACTIVE PLAYING HUD */}
      {(phase === 'playing' || phase === 'paused') && (
        <div
          className={`pointer-events-none absolute inset-0 z-20 flex flex-col justify-between ${
            isCompactLandscape ? 'p-2' : 'p-3.5 md:p-5'
          }`}
          style={{
            paddingLeft: isCompactLandscape ? 'max(0.65rem, env(safe-area-inset-left))' : undefined,
            paddingRight: isCompactLandscape ? 'max(0.65rem, env(safe-area-inset-right))' : undefined,
            paddingBottom: isCompactLandscape ? 'max(0.55rem, env(safe-area-inset-bottom))' : undefined,
          }}
        >
          {/* Top Perimeter Row */}
          <div className="flex items-start justify-between gap-2">
            {/* Top-Left Telemetry & Quick Controls */}
            <div className="pointer-events-auto flex flex-col gap-1.5 max-w-[calc(100%-116px)] sm:max-w-none">
              <div
                className={`flex flex-wrap items-center rounded-lg border border-white/15 shadow-lg ${
                  isCompactLandscape ? 'gap-2 px-2.5 py-1' : 'gap-2.5 px-3.5 py-2'
                }`}
                style={{ backgroundColor: 'rgba(10, 15, 26, 0.88)' }}
              >
                {!isCompactLandscape && (
                  <>
                    <span className="font-display font-bold text-xs tracking-wide text-amber-300 whitespace-nowrap shrink-0">
                      {activeCarSpec.brand} {activeCarSpec.model}
                    </span>
                    <span className="text-slate-600" aria-hidden="true">|</span>
                  </>
                )}
                <div
                  className={`flex flex-wrap items-center text-slate-200 tabular-nums ${
                    isCompactLandscape ? 'gap-1.5 text-[10px]' : 'gap-2.5 text-xs'
                  }`}
                >
                  <span>
                    <span className="text-slate-400 mr-1">DIST</span>
                    <span className="font-mono-num font-semibold">
                      {telemetry.distanceKm.toFixed(2)} km
                    </span>
                  </span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span>
                    <span className="text-slate-400 mr-1">TOP</span>
                    <span className="font-mono-num font-semibold text-amber-400">
                      {telemetry.topSpeedKmh}
                    </span>
                  </span>
                  <span className="text-slate-600" aria-hidden="true">·</span>
                  <span>
                    <span className="text-slate-400 mr-1">PARK</span>
                    <span className="font-mono-num font-semibold text-emerald-400">
                      {telemetry.parkingCompleted}/{telemetry.parkingTotal}
                    </span>
                  </span>
                  {!isCompactLandscape && (
                    <>
                      <span className="text-slate-600" aria-hidden="true">·</span>
                      <span className="text-cyan-300 font-medium">{telemetry.districtName}</span>
                    </>
                  )}
                  <span className="text-slate-600 hidden sm:inline" aria-hidden="true">·</span>
                  <span className="hidden sm:inline font-mono-num text-slate-300">
                    {formatTime(telemetry.elapsedSec)}
                  </span>
                </div>
              </div>

              {/* Action Buttons Row */}
              <div className="relative flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={phase === 'paused' ? resumeGame : pauseGame}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-white/15 text-[11px] font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  style={{ backgroundColor: 'rgba(10, 15, 26, 0.88)' }}
                >
                  {phase === 'paused' ? (
                    <Play className="w-3.5 h-3.5 text-amber-400" />
                  ) : (
                    <Pause className="w-3.5 h-3.5 text-amber-400" />
                  )}
                  <span>{phase === 'paused' ? 'Resume' : 'Pause'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => openGarage('paused')}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-white/15 text-[11px] font-semibold text-cyan-200 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  style={{ backgroundColor: 'rgba(10, 15, 26, 0.88)' }}
                >
                  <Car className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Garage</span>
                </button>

                <button
                  type="button"
                  onClick={cycleCamera}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-white/15 text-[11px] font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  style={{ backgroundColor: 'rgba(10, 15, 26, 0.88)' }}
                >
                  <Camera className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{cameraMode === 'chase' ? 'Chase' : cameraMode === 'far' ? 'Wide' : 'Hood'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetCamera}
                  title="Reset 360° Camera Behind Car (V)"
                  aria-label="Reset 360 degree camera"
                  className="flex items-center gap-1 px-2 py-1.5 rounded-md border border-white/15 text-[11px] font-semibold text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  style={{ backgroundColor: 'rgba(10, 15, 26, 0.88)' }}
                >
                  <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
                </button>

                <button
                  type="button"
                  onClick={cycleTimeMode}
                  title="Switch Time of Day"
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-white/15 text-[11px] font-semibold text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap shrink-0 capitalize"
                  style={{ backgroundColor: 'rgba(10, 15, 26, 0.88)' }}
                >
                  {timeMode === 'night' || telemetry.isNight ? (
                    <Moon className="w-3.5 h-3.5 text-indigo-300" />
                  ) : timeMode === 'sunset' ? (
                    <Sunset className="w-3.5 h-3.5 text-orange-400" />
                  ) : (
                    <Sun className="w-3.5 h-3.5 text-amber-400" />
                  )}
                  <span>{timeMode}</span>
                </button>

                <button
                  type="button"
                  onClick={cycleWeatherMode}
                  title="Switch Weather"
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 capitalize ${
                    weatherMode === 'rain' || telemetry.isRaining
                      ? 'border-sky-400/50 text-sky-300'
                      : 'border-white/15 text-slate-200 hover:bg-slate-800'
                  }`}
                  style={{ backgroundColor: 'rgba(10, 15, 26, 0.88)' }}
                >
                  <CloudRain className="w-3.5 h-3.5 text-sky-400" />
                  <span>{weatherMode}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowGpsMenu((v) => !v);
                    setShowMixer(false);
                    setShowMusicPlayer(false);
                  }}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    gpsTarget
                      ? 'border-cyan-400/60 text-cyan-300'
                      : 'border-white/15 text-slate-200 hover:bg-slate-800'
                  }`}
                  style={{ backgroundColor: 'rgba(10, 15, 26, 0.88)' }}
                >
                  <MapPin className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{gpsTarget ? `${Math.round(telemetry.gpsDistanceM)}m` : 'GPS'}</span>
                </button>

                <button
                  type="button"
                  onClick={toggleMusic}
                  className={`flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    audioSettings.musicEnabled
                      ? 'border-cyan-400/50 text-cyan-300'
                      : 'border-white/15 text-slate-300'
                  }`}
                  style={{ backgroundColor: 'rgba(10, 15, 26, 0.88)' }}
                >
                  <Music className="w-3.5 h-3.5" />
                  <span>{audioSettings.musicEnabled ? 'ON' : 'OFF'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleMusicNext}
                  aria-label="Next music track"
                  className="flex items-center gap-1 px-2 py-1.5 rounded-md border border-white/15 text-[11px] font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                  style={{ backgroundColor: 'rgba(10, 15, 26, 0.88)' }}
                >
                  <SkipForward className="w-3.5 h-3.5 text-cyan-400" />
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowMusicPlayer((v) => !v);
                    setShowMixer(false);
                    setShowGpsMenu(false);
                  }}
                  className="flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-white/15 text-[11px] font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                  style={{ backgroundColor: 'rgba(10, 15, 26, 0.88)' }}
                >
                  <Disc3 className="w-3.5 h-3.5 text-cyan-400" />
                  {!isCompactLandscape && <span>Player</span>}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setShowMixer((v) => !v);
                    setShowMusicPlayer(false);
                    setShowGpsMenu(false);
                  }}
                  aria-label="Open volume controls"
                  className="flex items-center gap-1 px-2 py-1.5 rounded-md border border-white/15 text-[11px] font-semibold text-white hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                  style={{ backgroundColor: 'rgba(10, 15, 26, 0.88)' }}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
                </button>

                <button
                  type="button"
                  onClick={toggleMute}
                  aria-label={audioSettings.muted ? 'Unmute audio' : 'Mute audio'}
                  className="p-1.5 rounded-md border border-white/15 text-white hover:bg-slate-800 transition-colors cursor-pointer"
                  style={{ backgroundColor: 'rgba(10, 15, 26, 0.88)' }}
                >
                  {audioSettings.muted ? (
                    <VolumeX className="w-3.5 h-3.5" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                </button>

                {supportsFullscreen && (
                  <button
                    type="button"
                    onClick={toggleFullscreen}
                    aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                    className="p-1.5 rounded-md border border-white/15 text-slate-200 hover:bg-slate-800 transition-colors cursor-pointer"
                    style={{ backgroundColor: 'rgba(10, 15, 26, 0.88)' }}
                  >
                    {isFullscreen ? (
                      <Minimize2 className="w-3.5 h-3.5" />
                    ) : (
                      <Maximize2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}

                {showGpsMenu && mapData && (
                  <div
                    className="absolute left-0 top-10 z-40 w-64 rounded-xl border border-white/15 p-2.5 shadow-2xl space-y-1.5 max-h-64 overflow-y-auto"
                    style={{ backgroundColor: 'rgba(10, 15, 26, 0.96)' }}
                  >
                    <div className="flex items-center justify-between border-b border-white/10 pb-1.5 text-xs font-semibold text-cyan-300">
                      <span>GPS Destinations</span>
                      {gpsTarget && (
                        <button
                          type="button"
                          onClick={() => handleSelectGps(null)}
                          className="text-[11px] text-slate-400 hover:text-white cursor-pointer"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    {mapData.destinations.map((dest) => {
                      const active = gpsTarget?.id === dest.id;
                      return (
                        <button
                          key={dest.id}
                          type="button"
                          onClick={() => handleSelectGps(dest)}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs text-left cursor-pointer ${
                            active
                              ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-400/40'
                              : 'hover:bg-slate-800 text-slate-200'
                          }`}
                        >
                          <span className="truncate">{dest.label}</span>
                          <span className="text-[10px] uppercase text-slate-400 ml-2">
                            {dest.category}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {showMixer && (
                  <div className="absolute left-0 top-10 z-40">
                    <AudioMixerPanel
                      settings={audioSettings}
                      onChange={updateAudioSettings}
                      cameraSensitivity={cameraSensitivity}
                      onCameraSensitivityChange={handleCameraSensitivityChange}
                      onResetCamera={handleResetCamera}
                      onClose={() => setShowMixer(false)}
                    />
                  </div>
                )}

                {showMusicPlayer && (
                  <div className="absolute left-0 top-10 z-40">
                    <MusicPlayerPanel
                      state={musicState}
                      musicVolume={audioSettings.musicVolume}
                      onPlay={handleMusicPlay}
                      onPause={handleMusicPause}
                      onNext={handleMusicNext}
                      onPrev={handleMusicPrev}
                      onSelectTrack={handleSelectTrack}
                      onVolumeChange={handleMusicVolumeChange}
                      onUploadFiles={handleUploadMusicFiles}
                      onClose={() => setShowMusicPlayer(false)}
                    />
                  </div>
                )}
              </div>

              {/* Wanted Level & Parking Challenge Progress Strips */}
              <div className="flex flex-wrap items-center gap-2 pointer-events-none">
                {telemetry.wantedLevel > 0 && (
                  <div
                    className="flex items-center gap-2 rounded-md border border-red-500/60 px-2.5 py-1 text-xs font-bold text-red-200 shadow-lg"
                    style={{ backgroundColor: 'rgba(30, 10, 16, 0.9)' }}
                  >
                    <ShieldAlert className="w-3.5 h-3.5 text-red-400" />
                    <span>PURSUIT</span>
                    <span className="text-amber-400 tracking-widest">
                      {'★'.repeat(telemetry.wantedLevel)}
                      {'☆'.repeat(3 - telemetry.wantedLevel)}
                    </span>
                    <div className="w-12 h-1.5 bg-slate-800 rounded overflow-hidden">
                      <div
                        className="h-full bg-sky-400"
                        style={{ width: `${Math.round(telemetry.pursuitCooldownRatio * 100)}%` }}
                      />
                    </div>
                  </div>
                )}

                {telemetry.activeParkingName && (
                  <div
                    className="flex items-center gap-2 rounded-md border border-emerald-400/50 px-2.5 py-1 text-xs font-semibold text-emerald-200 shadow-lg"
                    style={{ backgroundColor: 'rgba(10, 22, 18, 0.9)' }}
                  >
                    <span>{telemetry.activeParkingName}: Align &amp; Hold</span>
                    <div className="w-16 h-1.5 bg-slate-800 rounded overflow-hidden">
                      <div
                        className="h-full bg-emerald-400"
                        style={{ width: `${Math.round(telemetry.activeParkingProgress * 100)}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Top-Right Minimap */}
            <div className="shrink-0">
              <Minimap
                mapData={mapData}
                carX={telemetry.carX}
                carZ={telemetry.carZ}
                carHeading={telemetry.carHeading}
                npcX={telemetry.npcX}
                npcZ={telemetry.npcZ}
                maleGroups={telemetry.maleGroups}
                policeStation={telemetry.policeStation}
                trafficDots={telemetry.trafficDots}
                pursuitCars={telemetry.pursuitCars}
                gpsTarget={telemetry.gpsTarget}
                gpsDistanceM={telemetry.gpsDistanceM}
                districtName={telemetry.districtName}
                compact={isCompactLandscape || viewport.w < 640}
              />
            </div>
          </div>

          {/* Bottom Perimeter Row */}
          {useTouchLayout ? (
            <div className="flex items-end justify-between gap-2 w-full">
              {/* Left Steering Cluster */}
              <div className="flex items-center gap-2.5 pointer-events-auto touch-none shrink-0">
                <button
                  type="button"
                  {...bindTouch('left')}
                  className={`rounded-xl border font-bold text-xl flex items-center justify-center shadow-xl touch-none select-none transition-colors ${
                    isCompactLandscape ? 'w-16 h-16' : 'w-14 h-14'
                  } ${
                    touchActive.left
                      ? 'bg-amber-500 border-amber-300 text-slate-950'
                      : 'border-white/25 text-white'
                  }`}
                  style={
                    touchActive.left
                      ? undefined
                      : { backgroundColor: 'rgba(10, 15, 26, 0.86)' }
                  }
                  aria-label="Steer Left"
                >
                  ◀
                </button>
                <button
                  type="button"
                  {...bindTouch('right')}
                  className={`rounded-xl border font-bold text-xl flex items-center justify-center shadow-xl touch-none select-none transition-colors ${
                    isCompactLandscape ? 'w-16 h-16' : 'w-14 h-14'
                  } ${
                    touchActive.right
                      ? 'bg-amber-500 border-amber-300 text-slate-950'
                      : 'border-white/25 text-white'
                  }`}
                  style={
                    touchActive.right
                      ? undefined
                      : { backgroundColor: 'rgba(10, 15, 26, 0.86)' }
                  }
                  aria-label="Steer Right"
                >
                  ▶
                </button>
              </div>

              {/* Bottom-Center Compact Speedometer */}
              {viewport.w >= 540 && (
                <div className="pointer-events-none shrink-0">
                  <SpeedometerHud
                    speedKmh={telemetry.speedKmh}
                    rpmRatio={telemetry.rpmRatio}
                    gear={telemetry.gear}
                    nitro={telemetry.nitro}
                    nitroActive={telemetry.nitroActive}
                    fuel={telemetry.fuel}
                    isRefueling={telemetry.isRefueling}
                    compact={true}
                  />
                </div>
              )}

              {/* Right Pedals Cluster */}
              <div className="flex flex-col items-end gap-2 pointer-events-auto touch-none shrink-0">
                <button
                  type="button"
                  {...bindTouch('nitro')}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border font-display font-bold text-xs tracking-wider shadow-xl touch-none select-none transition-colors ${
                    isCompactLandscape ? 'w-[144px] h-10' : 'w-[128px] h-10'
                  } ${
                    touchActive.nitro
                      ? 'bg-cyan-400 border-cyan-200 text-slate-950'
                      : 'border-cyan-400/50 text-cyan-300'
                  }`}
                  style={
                    touchActive.nitro
                      ? undefined
                      : { backgroundColor: 'rgba(10, 15, 26, 0.86)' }
                  }
                  aria-label="Nitro Boost"
                >
                  <Zap className="w-4 h-4 fill-current" />
                  <span>NITRO</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    {...bindTouch('backward')}
                    className={`rounded-xl border font-display font-bold text-xs tracking-wider shadow-xl touch-none select-none transition-colors ${
                      isCompactLandscape ? 'w-16 h-14' : 'w-14 h-14'
                    } ${
                      touchActive.backward
                        ? 'bg-red-500 border-red-300 text-white'
                        : 'border-red-400/40 text-red-200'
                    }`}
                    style={
                      touchActive.backward
                        ? undefined
                        : { backgroundColor: 'rgba(10, 15, 26, 0.86)' }
                    }
                    aria-label="Brake or Reverse"
                  >
                    BRK
                  </button>
                  <button
                    type="button"
                    {...bindTouch('forward')}
                    className={`rounded-xl border font-display font-bold text-sm tracking-wider shadow-xl touch-none select-none transition-colors ${
                      isCompactLandscape ? 'w-[72px] h-14' : 'w-16 h-14'
                    } ${
                      touchActive.forward
                        ? 'bg-amber-500 border-amber-300 text-slate-950'
                        : 'border-amber-400/50 text-amber-300'
                    }`}
                    style={
                      touchActive.forward
                        ? undefined
                        : { backgroundColor: 'rgba(10, 15, 26, 0.86)' }
                    }
                    aria-label="Gas Accelerate"
                  >
                    GAS
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* DESKTOP BOTTOM PERIMETER */
            <div className="flex items-end justify-between gap-4">
              <div className="flex flex-col items-start pointer-events-auto">
                <button
                  type="button"
                  onClick={() => setDockCollapsed((v) => !v)}
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-t-md border border-b-0 border-white/15 text-[11px] font-medium text-slate-300 hover:text-white cursor-pointer"
                  style={{ backgroundColor: 'rgba(10, 15, 26, 0.88)' }}
                >
                  {dockCollapsed ? (
                    <>
                      <ChevronUp className="w-3.5 h-3.5" />
                      Show Controls (H)
                    </>
                  ) : (
                    <>
                      <ChevronDown className="w-3.5 h-3.5" />
                      Hide Controls (H)
                    </>
                  )}
                </button>

                {!dockCollapsed && (
                  <div
                    className="flex items-center gap-4 rounded-b-lg rounded-tr-lg border border-white/15 px-3.5 py-2 shadow-lg"
                    style={{ backgroundColor: 'rgba(10, 15, 26, 0.88)' }}
                  >
                    <div className="flex items-center gap-1.5">
                      {CAR_PAINTS.map((p) => (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => handlePaintChange(p.id)}
                          title={p.label}
                          aria-label={p.label}
                          className={`w-5 h-5 rounded-full border cursor-pointer transition-transform ${
                            paintId === p.id
                              ? 'border-white scale-110'
                              : 'border-white/30 hover:scale-105'
                          }`}
                          style={{ backgroundColor: p.swatch }}
                        />
                      ))}
                    </div>

                    <span className="text-slate-600" aria-hidden="true">|</span>

                    <div className="flex items-center gap-1 bg-slate-900/90 p-0.5 rounded-md border border-white/10">
                      {(['chase', 'far', 'hood'] as CameraMode[]).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => handleSelectCamera(mode)}
                          className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer capitalize ${
                            cameraMode === mode
                              ? 'bg-amber-500 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {mode === 'far' ? 'Wide' : mode}
                        </button>
                      ))}
                    </div>

                    <span className="text-slate-600" aria-hidden="true">|</span>

                    <div className="text-[11px] text-slate-300 whitespace-nowrap">
                      WASD Drive · Drag 360° Cam · V Reset · C Mode
                    </div>
                  </div>
                )}
              </div>

              <SpeedometerHud
                speedKmh={telemetry.speedKmh}
                rpmRatio={telemetry.rpmRatio}
                gear={telemetry.gear}
                nitro={telemetry.nitro}
                nitroActive={telemetry.nitroActive}
                fuel={telemetry.fuel}
                isRefueling={telemetry.isRefueling}
              />
            </div>
          )}
        </div>
      )}

      {/* PAUSE MODAL */}
      {phase === 'paused' && (
        <div
          className="absolute inset-0 z-30 flex items-center justify-center p-4"
          style={{ backgroundColor: 'rgba(6, 10, 18, 0.78)' }}
        >
          <div className="w-full max-w-md rounded-xl border border-white/15 bg-slate-900 p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="font-display text-2xl font-bold text-white">Game Paused</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {activeCarSpec.brand} {activeCarSpec.model} · {telemetry.distanceKm.toFixed(2)} km · Top {telemetry.topSpeedKmh} km/h
                </p>
              </div>
              <span className="font-mono-num text-sm text-amber-400">
                {formatTime(telemetry.elapsedSec)}
              </span>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={resumeGame}
                className="w-full py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-base tracking-wide transition-colors cursor-pointer"
              >
                Resume Driving
              </button>
              <button
                type="button"
                onClick={() => openGarage('paused')}
                className="w-full py-2 rounded-lg border border-cyan-400/50 hover:bg-slate-800 text-cyan-200 font-semibold text-sm transition-colors cursor-pointer flex items-center justify-center gap-2"
              >
                <Car className="w-4 h-4 text-cyan-400" />
                Open 3D Garage Showroom
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={restartGame}
                  className="py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold text-sm transition-colors cursor-pointer"
                >
                  Restart
                </button>
                <button
                  type="button"
                  onClick={handleDownloadZip}
                  className="py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 font-semibold text-sm transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Download className="w-4 h-4" />
                  Export ZIP
                </button>
              </div>
              <button
                type="button"
                onClick={returnToTitle}
                className="w-full py-2 rounded-lg border border-white/15 hover:bg-slate-800 text-slate-300 font-semibold text-sm transition-colors cursor-pointer"
              >
                Return to Title Screen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Player Dialogue Response Option during Police Stop */}
      {policePromptOpen && phase === 'playing' && (
        <div
          className={`pointer-events-auto absolute left-1/2 -translate-x-1/2 z-30 px-4 ${
            isCompactLandscape ? 'bottom-20' : 'bottom-28'
          }`}
        >
          <div
            className="flex flex-col items-center gap-2 rounded-xl border border-sky-400/50 px-5 py-3 shadow-2xl"
            style={{ backgroundColor: 'rgba(10, 15, 26, 0.94)' }}
          >
            <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-sky-300 uppercase">
              <ShieldCheck className="w-4 h-4 text-sky-400" />
              <span>Polis Yoxlaması · Sənədləri təqdim edin</span>
            </div>
            <button
              type="button"
              onClick={handlePoliceRespond}
              className="flex items-center gap-2.5 px-5 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-display font-bold text-sm tracking-wide shadow-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>&ldquo;Buyurun, cənab polis!&rdquo;</span>
              <span className="rounded bg-slate-950/20 px-1.5 py-0.5 text-[11px] font-mono-num">
                E
              </span>
            </button>
          </div>
        </div>
      )}

      {/* World Event Toast (Speed Camera / Refuel / Parking / Pursuit) */}
      {eventToast && phase === 'playing' && (
        <div className="pointer-events-none absolute top-16 right-1/2 translate-x-1/2 z-30 max-w-md px-3">
          <div
            className={`rounded-lg border px-3.5 py-1.5 text-center text-xs font-semibold shadow-xl ${
              eventToast.kind === 'radar' || eventToast.kind === 'pursuit'
                ? 'border-red-400/60 text-red-200'
                : eventToast.kind === 'parking'
                  ? 'border-emerald-400/60 text-emerald-200'
                  : 'border-amber-400/60 text-amber-200'
            }`}
            style={{ backgroundColor: 'rgba(10, 15, 26, 0.94)' }}
          >
            {eventToast.text}
          </div>
        </div>
      )}

      {/* Azerbaijani Voice Announcement Caption */}
      {announcementText && phase === 'playing' && (
        <div className="pointer-events-none absolute top-24 left-1/2 -translate-x-1/2 z-30 max-w-lg px-4">
          <div
            className="rounded-lg border border-amber-400/40 px-4 py-2 text-center text-sm font-semibold text-amber-200 shadow-lg"
            style={{ backgroundColor: 'rgba(10, 15, 26, 0.92)' }}
          >
            {announcementText}
          </div>
        </div>
      )}

      {audioError && (
        <div className="pointer-events-auto absolute bottom-5 left-1/2 -translate-x-1/2 z-40 max-w-md px-4">
          <div
            className="flex items-center gap-3 rounded-lg border border-red-400/40 px-4 py-2 text-xs text-red-200 shadow-lg"
            style={{ backgroundColor: 'rgba(15, 23, 42, 0.94)' }}
          >
            <span>Voice synthesis notice: {audioError}</span>
            <button
              type="button"
              onClick={() => setAudioError(null)}
              className="text-slate-300 hover:text-white font-semibold cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
