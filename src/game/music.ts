// Original Azerbaijani-inspired multi-track instrumental music synthesizer
// Supports 3 distinct original presets:
// 0: Baku Night Pop (120 BPM Azerbaijani pop-synth & tar groove)
// 1: D-Hijaz Canyon Cruise (112 BPM Tar, Kamancha & Naghara cinematic beat)
// 2: Xəzər Sahili Sunset (104 BPM Azerbaijani chill pop groove)

const NOTE_FREQ: Record<string, number> = {
  G1: 49.0,
  A1: 55.0,
  Bb1: 58.27,
  C2: 65.41,
  D2: 73.42,
  Eb2: 77.78,
  F2: 87.31,
  G2: 98.0,
  A2: 110.0,
  Bb2: 116.54,
  C3: 130.81,
  D3: 146.83,
  Eb3: 155.56,
  F3: 174.61,
  'F#3': 185.0,
  G3: 196.0,
  A3: 220.0,
  Bb3: 233.08,
  C4: 261.63,
  D4: 293.66,
  Eb4: 311.13,
  E4: 329.63,
  F4: 349.23,
  'F#4': 369.99,
  G4: 392.0,
  Ab4: 415.3,
  A4: 440.0,
  Bb4: 466.16,
  B4: 493.88,
  C5: 523.25,
  D5: 587.33,
  Eb5: 622.25,
  F5: 698.46,
};

interface MelodyNote {
  step: number;
  note: string;
  dur: number;
  grace?: number;
  vel?: number;
}

interface TrackPreset {
  bpm: number;
  steps: number;
  melody: MelodyNote[];
  bass: { step: number; note: string; dur: number }[];
  chords: { step: number; notes: string[]; dur: number }[];
  popBeat: boolean;
}

const PRESETS: TrackPreset[] = [
  // Track 0: Baku Night Pop (Original 120 BPM Azerbaijani Pop Instrumental)
  {
    bpm: 120,
    steps: 64,
    popBeat: true,
    melody: [
      { step: 0, note: 'G4', dur: 3, grace: -1, vel: 0.95 },
      { step: 3, note: 'Bb4', dur: 3, vel: 0.88 },
      { step: 6, note: 'C5', dur: 2, vel: 0.9 },
      { step: 8, note: 'D5', dur: 4, grace: -2, vel: 1.0 },
      { step: 12, note: 'C5', dur: 2, vel: 0.85 },
      { step: 14, note: 'Bb4', dur: 2, vel: 0.84 },
      { step: 16, note: 'A4', dur: 3, grace: 1, vel: 0.9 },
      { step: 19, note: 'G4', dur: 3, vel: 0.86 },
      { step: 22, note: 'F4', dur: 2, vel: 0.8 },
      { step: 24, note: 'G4', dur: 6, vel: 0.94 },

      { step: 32, note: 'Bb4', dur: 3, vel: 0.9 },
      { step: 35, note: 'C5', dur: 3, vel: 0.92 },
      { step: 38, note: 'D5', dur: 2, vel: 0.95 },
      { step: 40, note: 'Eb5', dur: 4, grace: -1, vel: 1.0 },
      { step: 44, note: 'D5', dur: 2, vel: 0.88 },
      { step: 46, note: 'C5', dur: 2, vel: 0.84 },
      { step: 48, note: 'Bb4', dur: 3, grace: 1, vel: 0.9 },
      { step: 51, note: 'A4', dur: 3, vel: 0.85 },
      { step: 54, note: 'F#4', dur: 2, vel: 0.82 },
      { step: 56, note: 'G4', dur: 6, vel: 0.96 },
    ],
    bass: [
      { step: 0, note: 'G2', dur: 16 },
      { step: 16, note: 'Eb2', dur: 16 },
      { step: 32, note: 'C2', dur: 16 },
      { step: 48, note: 'D2', dur: 16 },
    ],
    chords: [
      { step: 0, notes: ['G3', 'Bb3', 'D4'], dur: 16 },
      { step: 16, notes: ['Eb3', 'G3', 'Bb3'], dur: 16 },
      { step: 32, notes: ['C4', 'Eb4', 'G4'], dur: 16 },
      { step: 48, notes: ['D4', 'F#4', 'A3'], dur: 16 },
    ],
  },
  // Track 1: D-Hijaz Canyon Cruise (Original Cinematic Mugham Beat)
  {
    bpm: 112,
    steps: 128,
    popBeat: false,
    melody: [
      { step: 0, note: 'D4', dur: 3, vel: 0.9 },
      { step: 3, note: 'Eb4', dur: 2, vel: 0.75 },
      { step: 6, note: 'F#4', dur: 3, grace: -1, vel: 0.95 },
      { step: 10, note: 'G4', dur: 2, vel: 0.85 },
      { step: 12, note: 'A4', dur: 4, grace: -2, vel: 1.0 },
      { step: 16, note: 'Bb4', dur: 3, vel: 0.9 },
      { step: 19, note: 'A4', dur: 2, grace: 1, vel: 0.85 },
      { step: 22, note: 'G4', dur: 2, vel: 0.8 },
      { step: 24, note: 'F#4', dur: 4, vel: 0.9 },
      { step: 28, note: 'Eb4', dur: 2, vel: 0.75 },
      { step: 30, note: 'D4', dur: 2, vel: 0.8 },

      { step: 32, note: 'G4', dur: 3, grace: -1, vel: 0.92 },
      { step: 35, note: 'A4', dur: 3, vel: 0.88 },
      { step: 38, note: 'Bb4', dur: 2, vel: 0.82 },
      { step: 40, note: 'C5', dur: 4, grace: -2, vel: 0.96 },
      { step: 44, note: 'Bb4', dur: 2, vel: 0.85 },
      { step: 46, note: 'A4', dur: 2, vel: 0.82 },
      { step: 48, note: 'G4', dur: 3, grace: 1, vel: 0.9 },
      { step: 51, note: 'F#4', dur: 3, vel: 0.85 },
      { step: 54, note: 'Eb4', dur: 2, vel: 0.75 },
      { step: 56, note: 'D4', dur: 6, vel: 0.95 },

      { step: 64, note: 'D5', dur: 3, grace: -2, vel: 1.0 },
      { step: 67, note: 'C5', dur: 2, vel: 0.84 },
      { step: 70, note: 'Bb4', dur: 3, vel: 0.9 },
      { step: 73, note: 'A4', dur: 3, grace: 1, vel: 0.88 },
      { step: 76, note: 'G4', dur: 4, vel: 0.85 },
      { step: 80, note: 'A4', dur: 2, vel: 0.82 },
      { step: 82, note: 'Bb4', dur: 2, vel: 0.85 },
      { step: 84, note: 'C5', dur: 2, vel: 0.9 },
      { step: 86, note: 'Bb4', dur: 2, vel: 0.86 },
      { step: 88, note: 'A4', dur: 4, grace: 1, vel: 0.95 },
      { step: 92, note: 'G4', dur: 2, vel: 0.8 },
      { step: 94, note: 'F#4', dur: 2, vel: 0.82 },

      { step: 96, note: 'Eb4', dur: 3, vel: 0.85 },
      { step: 99, note: 'F#4', dur: 3, grace: -1, vel: 0.92 },
      { step: 102, note: 'G4', dur: 2, vel: 0.88 },
      { step: 104, note: 'A4', dur: 4, vel: 0.94 },
      { step: 108, note: 'F#4', dur: 2, vel: 0.82 },
      { step: 110, note: 'Eb4', dur: 2, vel: 0.78 },
      { step: 112, note: 'D4', dur: 4, vel: 0.92 },
      { step: 116, note: 'A3', dur: 2, vel: 0.72 },
      { step: 118, note: 'C4', dur: 2, vel: 0.78 },
      { step: 120, note: 'D4', dur: 6, vel: 0.95 },
    ],
    bass: [
      { step: 0, note: 'D2', dur: 16 },
      { step: 16, note: 'D2', dur: 16 },
      { step: 32, note: 'C2', dur: 16 },
      { step: 48, note: 'Bb1', dur: 8 },
      { step: 56, note: 'A1', dur: 8 },
      { step: 64, note: 'D2', dur: 16 },
      { step: 80, note: 'Bb1', dur: 16 },
      { step: 96, note: 'C2', dur: 16 },
      { step: 112, note: 'A1', dur: 8 },
      { step: 120, note: 'D2', dur: 8 },
    ],
    chords: [
      { step: 0, notes: ['D3', 'A3', 'F#4'], dur: 32 },
      { step: 32, notes: ['C4', 'G3', 'Eb4'], dur: 16 },
      { step: 48, notes: ['Bb3', 'D4', 'A3'], dur: 16 },
      { step: 64, notes: ['D4', 'A3', 'F#4'], dur: 16 },
      { step: 80, notes: ['Bb3', 'D4', 'G4'], dur: 16 },
      { step: 96, notes: ['C4', 'Eb4', 'G4'], dur: 16 },
      { step: 112, notes: ['A3', 'F#4', 'D4'], dur: 16 },
    ],
  },
  // Track 2: Xəzər Sahili Sunset (Original 104 BPM Azerbaijani Chill Pop)
  {
    bpm: 104,
    steps: 64,
    popBeat: true,
    melody: [
      { step: 0, note: 'A4', dur: 4, vel: 0.85 },
      { step: 4, note: 'G4', dur: 2, vel: 0.78 },
      { step: 6, note: 'F4', dur: 2, vel: 0.78 },
      { step: 8, note: 'E4', dur: 4, grace: 1, vel: 0.88 },
      { step: 12, note: 'D4', dur: 4, vel: 0.85 },
      { step: 16, note: 'F4', dur: 3, vel: 0.86 },
      { step: 19, note: 'G4', dur: 3, vel: 0.88 },
      { step: 22, note: 'A4', dur: 4, grace: -1, vel: 0.94 },
      { step: 26, note: 'G4', dur: 6, vel: 0.84 },
      { step: 32, note: 'C5', dur: 3, vel: 0.92 },
      { step: 35, note: 'Bb4', dur: 3, vel: 0.88 },
      { step: 38, note: 'A4', dur: 2, vel: 0.84 },
      { step: 40, note: 'G4', dur: 4, grace: 1, vel: 0.9 },
      { step: 44, note: 'F4', dur: 4, vel: 0.84 },
      { step: 48, note: 'E4', dur: 3, vel: 0.82 },
      { step: 51, note: 'F4', dur: 3, vel: 0.84 },
      { step: 54, note: 'E4', dur: 2, vel: 0.78 },
      { step: 56, note: 'D4', dur: 6, vel: 0.92 },
    ],
    bass: [
      { step: 0, note: 'D2', dur: 16 },
      { step: 16, note: 'F2', dur: 16 },
      { step: 32, note: 'C2', dur: 16 },
      { step: 48, note: 'A1', dur: 16 },
    ],
    chords: [
      { step: 0, notes: ['D3', 'F3', 'A3'], dur: 16 },
      { step: 16, notes: ['F3', 'A3', 'C4'], dur: 16 },
      { step: 32, notes: ['C3', 'E4', 'G3'], dur: 16 },
      { step: 48, notes: ['A3', 'E4', 'G4'], dur: 16 },
    ],
  },
];

export class AzerbaijaniMusicEngine {
  private ctx: AudioContext | null = null;
  private outputNode: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private isRunning = false;
  private timerId = 0;
  private currentStep = 0;
  private nextNoteTime = 0;
  private presetIndex = 0;

  public attach(ctx: AudioContext, destination: AudioNode, noiseBuffer: AudioBuffer): void {
    this.ctx = ctx;
    this.outputNode = ctx.createGain();
    this.outputNode.gain.value = 1.0;
    this.outputNode.connect(destination);
    this.noiseBuffer = noiseBuffer;
  }

  public setPreset(index: number): void {
    const safeIdx = ((index % PRESETS.length) + PRESETS.length) % PRESETS.length;
    this.presetIndex = safeIdx;
    this.currentStep = 0;
    if (this.ctx && this.isRunning) {
      this.nextNoteTime = this.ctx.currentTime + 0.05;
    }
  }

  public start(): void {
    if (!this.ctx || !this.outputNode || this.isRunning) return;
    this.isRunning = true;
    this.nextNoteTime = this.ctx.currentTime + 0.06;
    this.scheduleLoop();
  }

  public stop(): void {
    this.isRunning = false;
    window.clearTimeout(this.timerId);
  }

  private scheduleLoop = () => {
    if (!this.isRunning || !this.ctx) return;

    const preset = PRESETS[this.presetIndex] ?? PRESETS[0];
    const stepDur = 60 / preset.bpm / 4;

    const lookAheadSec = 0.14;
    while (this.nextNoteTime < this.ctx.currentTime + lookAheadSec) {
      this.scheduleStep(preset, stepDur, this.currentStep, this.nextNoteTime);
      this.nextNoteTime += stepDur;
      this.currentStep = (this.currentStep + 1) % preset.steps;
    }

    this.timerId = window.setTimeout(this.scheduleLoop, 45);
  };

  private scheduleStep(
    preset: TrackPreset,
    stepDur: number,
    step: number,
    time: number,
  ): void {
    for (const m of preset.melody) {
      if (m.step === step) {
        const freq = NOTE_FREQ[m.note];
        if (freq) {
          this.playTarPluck(time, freq, m.dur * stepDur, m.vel ?? 0.85, m.grace ?? 0);
        }
      }
    }

    for (const pad of preset.chords) {
      if (pad.step === step) {
        this.playKamanchaPad(time, pad.notes, pad.dur * stepDur);
      }
    }

    const barStep = step % 16;
    for (const b of preset.bass) {
      if (step >= b.step && step < b.step + b.dur) {
        const bassTrigger = preset.popBeat ? barStep % 2 === 0 : barStep % 4 === 0;
        if (bassTrigger) {
          const freq = NOTE_FREQ[b.note];
          if (freq) {
            this.playSubBass(
              time,
              freq,
              stepDur * (preset.popBeat ? 1.5 : 3.2),
              preset.popBeat && barStep % 4 === 2 ? 0.65 : 1.0,
            );
          }
        }
      }
    }

    if (preset.popBeat) {
      // Four-on-the-floor pop kick + crisp snare clap on 2 & 4 + Naghara fill
      if (barStep % 4 === 0) {
        this.playCinematicKick(time, 0.92);
      }
      if (barStep === 4 || barStep === 12) {
        this.playPopClap(time);
      }
      if (barStep === 3 || barStep === 10 || barStep === 14) {
        this.playNagharaTek(time, 0.65);
      }
      if (barStep % 2 === 1) {
        this.playHiHat(time, 0.11);
      }
    } else {
      if (barStep === 0 || barStep === 6 || barStep === 8 || barStep === 14) {
        this.playCinematicKick(time, barStep === 0 || barStep === 8 ? 1.0 : 0.68);
      }
      if (barStep === 3 || barStep === 10) {
        this.playNagharaDum(time);
      }
      if (barStep === 4 || barStep === 7 || barStep === 12 || barStep === 15) {
        this.playNagharaTek(time, barStep === 4 || barStep === 12 ? 0.85 : 0.45);
      }
      if (barStep % 2 === 1) {
        this.playHiHat(time, barStep % 4 === 3 ? 0.14 : 0.08);
      }
    }
  }

  private playTarPluck(
    time: number,
    freq: number,
    dur: number,
    vel: number,
    graceSemitones: number,
  ): void {
    if (!this.ctx || !this.outputNode) return;

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'triangle';
    osc2.type = 'sawtooth';

    const startFreq =
      graceSemitones !== 0 ? freq * Math.pow(2, graceSemitones / 12) : freq;

    osc1.frequency.setValueAtTime(startFreq, time);
    osc2.frequency.setValueAtTime(startFreq * 2.0, time);

    if (graceSemitones !== 0) {
      osc1.frequency.exponentialRampToValueAtTime(freq, time + 0.042);
      osc2.frequency.exponentialRampToValueAtTime(freq * 2.0, time + 0.042);
    }

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(2800, time);
    filter.frequency.exponentialRampToValueAtTime(480, time + Math.min(dur, 0.36));

    const gain = this.ctx.createGain();
    const peak = 0.15 * vel;
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(peak, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, time + Math.max(0.18, dur * 1.15));

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.outputNode);

    const stopAt = time + Math.max(0.22, dur * 1.2);
    osc1.start(time);
    osc2.start(time);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
  }

  private playKamanchaPad(time: number, notes: string[], dur: number): void {
    if (!this.ctx || !this.outputNode) return;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(700, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.048, time + dur * 0.22);
    gain.gain.setValueAtTime(0.048, time + dur * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    filter.connect(gain);
    gain.connect(this.outputNode);

    const lfo = this.ctx.createOscillator();
    const lfoGain = this.ctx.createGain();
    lfo.frequency.value = 5.2;
    lfoGain.gain.value = 2.6;
    lfo.connect(lfoGain);

    for (const n of notes) {
      const f = NOTE_FREQ[n];
      if (!f) continue;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, time);
      lfoGain.connect(osc.frequency);
      osc.connect(filter);
      osc.start(time);
      osc.stop(time + dur + 0.04);
    }

    lfo.start(time);
    lfo.stop(time + dur + 0.04);
  }

  private playSubBass(time: number, freq: number, dur: number, vel = 1.0): void {
    if (!this.ctx || !this.outputNode) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(220, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(0.17 * vel, time + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, time + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.outputNode);
    osc.start(time);
    osc.stop(time + dur + 0.02);
  }

  private playCinematicKick(time: number, vel: number): void {
    if (!this.ctx || !this.outputNode) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(118, time);
    osc.frequency.exponentialRampToValueAtTime(42, time + 0.14);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.26 * vel, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.2);

    osc.connect(gain);
    gain.connect(this.outputNode);
    osc.start(time);
    osc.stop(time + 0.22);
  }

  private playPopClap(time: number): void {
    if (!this.ctx || !this.outputNode || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1450, time);
    filter.Q.value = 1.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.13, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.12);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.outputNode);
    src.start(time);
    src.stop(time + 0.13);
  }

  private playNagharaDum(time: number): void {
    if (!this.ctx || !this.outputNode) return;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165, time);
    osc.frequency.exponentialRampToValueAtTime(72, time + 0.11);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.16, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.15);

    osc.connect(gain);
    gain.connect(this.outputNode);
    osc.start(time);
    osc.stop(time + 0.16);
  }

  private playNagharaTek(time: number, vel: number): void {
    if (!this.ctx || !this.outputNode || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(2450, time);
    filter.Q.value = 3.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.11 * vel, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.065);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.outputNode);
    src.start(time);
    src.stop(time + 0.075);
  }

  private playHiHat(time: number, vel: number): void {
    if (!this.ctx || !this.outputNode || !this.noiseBuffer) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(7200, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vel, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.04);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.outputNode);
    src.start(time);
    src.stop(time + 0.045);
  }

  public dispose(): void {
    this.stop();
    this.outputNode?.disconnect();
    this.outputNode = null;
    this.ctx = null;
  }
}
