export type OfflineVoiceRole = 'male' | 'female' | 'driver' | 'police';

/**
 * Offline-first Azerbaijani voice playback fallback.
 * 1) Uses device Web Speech API (`az-AZ` if installed, or `tr-TR` which shares close Turkic phonetics)
 * 2) Falls back gracefully to a short WebAudio speech-cadence formant synth if OS TTS is absent.
 */
export function speakAzerbaijaniOffline(
  text: string,
  role: OfflineVoiceRole,
  ctx: AudioContext | null,
  voiceGain: GainNode | null,
): Promise<void> {
  return new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };

    // Guard timeout so dialogues never hang
    const estMs = Math.min(4200, Math.max(1400, text.length * 68));
    const safetyTimer = window.setTimeout(finish, estMs + 600);

    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        const synth = window.speechSynthesis;
        const voices = synth.getVoices?.() ?? [];
        const azVoice = voices.find((v) => /^az/i.test(v.lang));
        const trVoice = voices.find((v) => /^tr/i.test(v.lang));
        const chosenVoice = azVoice || trVoice || null;

        if (chosenVoice || voices.length > 0) {
          synth.cancel();
          const utter = new SpeechSynthesisUtterance(text);
          if (chosenVoice) {
            utter.voice = chosenVoice;
            utter.lang = chosenVoice.lang;
          } else {
            utter.lang = 'az-AZ';
          }
          utter.rate = role === 'female' ? 1.08 : role === 'police' ? 0.96 : 1.02;
          utter.pitch =
            role === 'female' ? 1.24 : role === 'driver' ? 1.04 : role === 'police' ? 0.88 : 0.94;
          utter.volume = 0.92;
          utter.onend = () => {
            window.clearTimeout(safetyTimer);
            finish();
          };
          utter.onerror = () => {
            window.clearTimeout(safetyTimer);
            playFormantCadenceFallback(text, role, ctx, voiceGain, finish);
          };
          synth.speak(utter);
          return;
        }
      }
    } catch {
      // Fallback cleanly to formant synth below
    }

    window.clearTimeout(safetyTimer);
    playFormantCadenceFallback(text, role, ctx, voiceGain, finish);
  });
}

function playFormantCadenceFallback(
  text: string,
  role: OfflineVoiceRole,
  ctx: AudioContext | null,
  voiceGain: GainNode | null,
  done: () => void,
): void {
  if (!ctx || !voiceGain) {
    window.setTimeout(done, 1500);
    return;
  }

  const words = text.trim().split(/\s+/).slice(0, 10);
  const basePitch =
    role === 'female' ? 235 : role === 'driver' ? 148 : role === 'police' ? 122 : 134;
  const now = ctx.currentTime;
  let cursor = 0.02;

  for (let i = 0; i < words.length; i++) {
    const syllDur = Math.min(0.24, Math.max(0.11, words[i].length * 0.026));
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    const f0 = basePitch * (0.94 + ((i * 37) % 15) / 100);
    osc.frequency.setValueAtTime(f0, now + cursor);
    osc.frequency.linearRampToValueAtTime(f0 * (i === words.length - 1 ? 0.86 : 1.08), now + cursor + syllDur);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = role === 'female' ? 980 : 640;
    filter.Q.value = 3.2;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now + cursor);
    g.gain.linearRampToValueAtTime(0.18, now + cursor + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, now + cursor + syllDur);

    osc.connect(filter);
    filter.connect(g);
    g.connect(voiceGain);
    osc.start(now + cursor);
    osc.stop(now + cursor + syllDur + 0.02);

    cursor += syllDur + 0.045;
  }

  window.setTimeout(done, Math.max(1200, cursor * 1000));
}
