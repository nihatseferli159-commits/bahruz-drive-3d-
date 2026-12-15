import React, { useRef } from 'react';
import {
  Disc3,
  FolderOpen,
  Music,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Volume2,
  X,
} from 'lucide-react';
import { MusicPlayerState } from '../game/types';

interface MusicPlayerPanelProps {
  state: MusicPlayerState;
  musicVolume: number;
  onPlay: () => void;
  onPause: () => void;
  onNext: () => void;
  onPrev: () => void;
  onSelectTrack: (index: number) => void;
  onVolumeChange: (volume: number) => void;
  onUploadFiles: (files: FileList) => void;
  onClose: () => void;
}

export const MusicPlayerPanel: React.FC<MusicPlayerPanelProps> = ({
  state,
  musicVolume,
  onPlay,
  onPause,
  onNext,
  onPrev,
  onSelectTrack,
  onVolumeChange,
  onUploadFiles,
  onClose,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const currentTrack = state.tracks[state.currentIndex] ?? state.tracks[0];
  const volumePct = Math.round(musicVolume * 100);

  return (
    <div
      className="w-80 max-w-[90vw] max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-xl border border-white/15 p-4 shadow-2xl space-y-3.5 pointer-events-auto"
      style={{ backgroundColor: 'rgba(10, 15, 26, 0.96)' }}
    >
      <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
        <div className="flex items-center gap-2">
          <Music className="w-4 h-4 text-cyan-400" />
          <span className="font-display font-bold text-sm tracking-wide text-white">
            Azerbaijani Music Player
          </span>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close music player"
          className="p-1 rounded hover:bg-slate-800 text-slate-400 hover:text-white cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Now Playing */}
      {currentTrack && (
        <div className="rounded-lg border border-white/10 bg-slate-900/90 p-3 flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-cyan-500/15 border border-cyan-400/30 flex items-center justify-center shrink-0">
            <Disc3 className="w-5 h-5 text-cyan-400" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-xs font-bold text-white truncate">
              {currentTrack.title}
            </div>
            <div className="text-[11px] text-slate-400 truncate">
              {currentTrack.artist}
            </div>
          </div>
          <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 shrink-0">
            {currentTrack.kind === 'local' ? 'File' : 'Original'}
          </span>
        </div>
      )}

      {/* Transport Controls: Prev / Play-Pause / Next */}
      <div className="flex items-center justify-center gap-3">
        <button
          type="button"
          onClick={onPrev}
          aria-label="Previous track"
          className="p-2.5 rounded-lg border border-white/15 bg-slate-800/80 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
        >
          <SkipBack className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={state.isPlaying ? onPause : onPlay}
          className="flex items-center gap-2 px-5 py-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs tracking-wide transition-colors cursor-pointer"
        >
          {state.isPlaying ? (
            <>
              <Pause className="w-4 h-4 fill-current" />
              PAUSE
            </>
          ) : (
            <>
              <Play className="w-4 h-4 fill-current" />
              PLAY
            </>
          )}
        </button>

        <button
          type="button"
          onClick={onNext}
          aria-label="Next track"
          className="p-2.5 rounded-lg border border-white/15 bg-slate-800/80 hover:bg-slate-700 text-slate-200 transition-colors cursor-pointer"
        >
          <SkipForward className="w-4 h-4" />
        </button>
      </div>

      {/* Music Volume Slider */}
      <label className="block space-y-1">
        <div className="flex items-center justify-between text-xs">
          <span className="flex items-center gap-1.5 font-medium text-slate-200">
            <Volume2 className="w-3.5 h-3.5 text-amber-400" />
            Music Volume
          </span>
          <span className="font-mono-num text-amber-400">{volumePct}%</span>
        </div>
        <input
          type="range"
          min={0}
          max={100}
          value={volumePct}
          onChange={(e) => onVolumeChange(Number(e.target.value) / 100)}
          className="w-full h-1.5 accent-amber-500 bg-slate-700 rounded-lg cursor-pointer"
        />
      </label>

      {/* Playlist */}
      <div className="space-y-1.5">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          Playlist ({state.tracks.length})
        </div>
        <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
          {state.tracks.map((track, idx) => {
            const active = idx === state.currentIndex;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => onSelectTrack(idx)}
                className={`w-full text-left px-2.5 py-2 rounded-lg border text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  active
                    ? 'border-cyan-400/50 bg-cyan-500/15 text-white'
                    : 'border-white/5 bg-slate-900/60 hover:bg-slate-800/80 text-slate-300'
                }`}
              >
                <div className="min-w-0">
                  <div className="font-semibold truncate">{track.title}</div>
                  <div className="text-[10px] text-slate-400 truncate">{track.artist}</div>
                </div>
                {active && (
                  <span className="text-[10px] font-semibold text-cyan-300 shrink-0">
                    {state.isPlaying ? 'Playing' : 'Paused'}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Add Legal Local Azerbaijani Pop / Röya Audio File */}
      <div className="pt-1 border-t border-white/10 space-y-2">
        <input
          ref={fileInputRef}
          type="file"
          accept="audio/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onUploadFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg border border-cyan-400/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-xs font-semibold text-cyan-200 transition-colors cursor-pointer"
        >
          <FolderOpen className="w-4 h-4" />
          Load Audio File (e.g. Röya MP3)
        </button>
        <p className="text-[10px] leading-snug text-slate-400">
          Select a legally obtained audio file (.mp3, .wav, .m4a, .ogg) from your device to play while driving.
        </p>
      </div>
    </div>
  );
};
