import React from 'react';
import { Music, Volume2, VolumeX, X } from 'lucide-react';
import { AudioSettings } from '../game/types';

interface AudioMixerPanelProps {
  settings: AudioSettings;
  onChange: (next: AudioSettings) => void;
  cameraSensitivity?: number;
  onCameraSensitivityChange?: (next: number) => void;
  onResetCamera?: () => void;
  onClose: () => void;
}

export const AudioMixerPanel: React.FC<AudioMixerPanelProps> = ({
  settings,
  onChange,
  cameraSensitivity,
  onCameraSensitivityChange,
  onResetCamera,
  onClose,
}) => {
  const updateField = <K extends keyof AudioSettings>(
    key: K,
    value: AudioSettings[K],
  ) => {
    onChange({ ...settings, [key]: value });
  };

  const renderSlider = (
    label: string,
    key: 'masterVolume' | 'musicVolume' | 'sfxVolume' | 'voiceVolume',
  ) => {
    const pct = Math.round(settings[key] * 100);
    return (
      <label className="block space-y-1.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-medium text-slate-200">{label}</span>
          <span className="font-mono-num text-amber-400">{pct}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={pct}
          onChange={(e) => updateField(key, Number(e.target.value) / 100)}
          className="w-full h-1.5 accent-amber-500 bg-slate-700 rounded-lg cursor-pointer"
        />
      </label>
    );
  };

  return (
    <div
      className="w-72 max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-xl border border-white/15 p-4 shadow-2xl space-y-4 pointer-events-auto"
      style={{ backgroundColor: 'rgba(10, 15, 26, 0.96)' }}
    >
      <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
        <div className="font-display font-bold text-sm tracking-wide text-white">
          Audio &amp; Camera Settings
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close settings panel"
          className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Quick Toggles */}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => updateField('musicEnabled', !settings.musicEnabled)}
          className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
            settings.musicEnabled
              ? 'border-cyan-400/50 bg-cyan-500/15 text-cyan-300'
              : 'border-white/10 bg-slate-800/80 text-slate-400'
          }`}
        >
          <Music className="w-3.5 h-3.5" />
          Music: {settings.musicEnabled ? 'ON' : 'OFF'}
        </button>

        <button
          type="button"
          onClick={() => updateField('muted', !settings.muted)}
          className={`flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
            !settings.muted
              ? 'border-amber-400/50 bg-amber-500/15 text-amber-300'
              : 'border-red-500/40 bg-red-500/15 text-red-300'
          }`}
        >
          {settings.muted ? (
            <>
              <VolumeX className="w-3.5 h-3.5" />
              Muted
            </>
          ) : (
            <>
              <Volume2 className="w-3.5 h-3.5" />
              Sound: ON
            </>
          )}
        </button>
      </div>

      {/* Sliders */}
      <div className="space-y-3 pt-1">
        {renderSlider('Master Volume', 'masterVolume')}
        {renderSlider('Azerbaijani Music', 'musicVolume')}
        {renderSlider('Engine & Tires SFX', 'sfxVolume')}
        {renderSlider('Voice Announcements', 'voiceVolume')}

        {typeof cameraSensitivity === 'number' && onCameraSensitivityChange && (
          <div className="pt-2 border-t border-white/10 space-y-2.5">
            <label className="block space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-cyan-200">360° Camera Sensitivity</span>
                <span className="font-mono-num text-cyan-400">
                  {cameraSensitivity.toFixed(1)}x
                </span>
              </div>
              <input
                type="range"
                min={4}
                max={20}
                value={Math.round(cameraSensitivity * 10)}
                onChange={(e) => onCameraSensitivityChange(Number(e.target.value) / 10)}
                className="w-full h-1.5 accent-cyan-400 bg-slate-700 rounded-lg cursor-pointer"
              />
            </label>
            {onResetCamera && (
              <button
                type="button"
                onClick={onResetCamera}
                className="w-full py-1.5 rounded-md border border-cyan-400/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-[11px] font-semibold text-cyan-200 cursor-pointer"
              >
                Center 360° Camera Behind Car (V)
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
