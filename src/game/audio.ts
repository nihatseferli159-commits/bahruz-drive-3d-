import { AzerbaijaniMusicEngine } from './music';
import { OfflineVoiceRole, speakAzerbaijaniOffline } from './offlineSpeech';
import { AudioSettings, EngineSoundProfile, MusicPlayerState, MusicTrackInfo } from './types';

export type AzerbaijaniAnnouncementId =
  | 'welcome'
  | 'nitro'
  | 'fast'
  | 'flirt'
  | 'reject'
  | 'male_confront_0'
  | 'male_confront_1'
  | 'male_confront_2'
  | 'driver_sorry_0'
  | 'driver_sorry_1'
  | 'driver_sorry_2'
  | 'male_laugh_0'
  | 'male_laugh_1'
  | 'male_laugh_2'
  | 'police_ask'
  | 'player_hand_docs'
  | 'police_approve'
  | 'ped_admire_0'
  | 'ped_admire_1'
  | 'ped_admire_2'
  | 'ped_admire_3'
  | 'ped_danger_0'
  | 'ped_danger_1'
  | 'ped_danger_2'
  | 'ped_chat_0'
  | 'ped_chat_1'
  | 'ped_chat_2';

const OFFLINE_LINES: Record<AzerbaijaniAnnouncementId, { text: string; role: OfflineVoiceRole }> = {
  welcome: {
    text: 'Bəhruzun oyununa xoş gəlmisiniz! Sükan arxasına keçin və macəraya başlayın!',
    role: 'male',
  },
  nitro: { text: 'Nitro dolduruldu! İrəli!', role: 'male' },
  fast: { text: 'Əla sürət! Belə davam edin!', role: 'male' },
  flirt: { text: 'Gözəl qız, tanış olmaq olar?', role: 'driver' },
  reject: { text: 'Cəhənnəm ol, ala!', role: 'female' },
  male_confront_0: { text: 'Nə baxsan ə, dünbələy?', role: 'male' },
  male_confront_1: { text: 'Nə baxsan ə, dünbələy? Maşın görməmisən?', role: 'male' },
  male_confront_2: { text: 'Ə, nə baxsan ə, dünbələy?!', role: 'male' },
  driver_sorry_0: { text: 'Üzürlü sayın.', role: 'driver' },
  driver_sorry_1: { text: 'Üzürlü sayın, qardaş.', role: 'driver' },
  driver_sorry_2: { text: 'Üzürlü sayın, təsadüf oldu.', role: 'driver' },
  male_laugh_0: { text: 'Hahaha! Yaxşı, sür get!', role: 'male' },
  male_laugh_1: { text: 'Hahaha! Qorxma ə, zarafat elədik!', role: 'male' },
  male_laugh_2: { text: 'Haha, əla maşındır, yolun açıq olsun!', role: 'male' },
  police_ask: { text: 'Vətəndaş Bəhruz Səfərli, sənədlərinizi təqdim edin!', role: 'police' },
  player_hand_docs: { text: 'Buyurun, cənab polis!', role: 'driver' },
  police_approve: { text: 'Yaxşı yol, Bəhruz müəllim!', role: 'police' },
  ped_admire_0: { text: 'Bəh-bəh! Əla maşındır, sağlığına qismət!', role: 'male' },
  ped_admire_1: { text: 'Maşallah, bu BMW şəhərə rəng qatır!', role: 'male' },
  ped_admire_2: { text: 'Super görünür! Yolun açıq olsun, qardaş!', role: 'female' },
  ped_admire_3: { text: 'Əsl Bakı üslubu! Rəngi də bombadır!', role: 'female' },
  ped_danger_0: { text: 'Aya ehtiyatlı ol! Az qaldı vurasan!', role: 'male' },
  ped_danger_1: { text: 'Hara belə şütüyürsən?! Yavaş sür!', role: 'female' },
  ped_danger_2: { text: 'Dayan, qardaş! Burada piyada yolu var!', role: 'male' },
  ped_chat_0: { text: 'Bu gün Bulvarda hava lap gözəldir!', role: 'female' },
  ped_chat_1: { text: 'Axşam çayxanada görüşərik, qardaş!', role: 'male' },
  ped_chat_2: { text: 'Bax gör necə gözəl maşın keçir!', role: 'female' },
};

const BUILTIN_TRACKS: MusicTrackInfo[] = [
  {
    id: 'builtin-0',
    title: 'Baku Night Pop',
    artist: 'Bahruz Original Pop Mix',
    kind: 'builtin',
  },
  {
    id: 'builtin-1',
    title: 'D-Hijaz Canyon Cruise',
    artist: 'Tar & Naghara Cinematic',
    kind: 'builtin',
  },
  {
    id: 'builtin-2',
    title: 'Xəzər Sahili Sunset',
    artist: 'Azerbaijani Chill Pop',
    kind: 'builtin',
  },
];

export class DriveAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private voiceGain: GainNode | null = null;

  private engineOsc1: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;

  // Acceleration turbo / intake roar layer
  private accelOsc: OscillatorNode | null = null;
  private accelFilter: BiquadFilterNode | null = null;
  private accelGain: GainNode | null = null;

  private nitroGain: GainNode | null = null;
  private nitroFilter: BiquadFilterNode | null = null;

  // Tire screech + road roll hum + brake hiss + rain spray + city ambience
  private screechGain: GainNode | null = null;
  private screechFilter: BiquadFilterNode | null = null;
  private roadRollGain: GainNode | null = null;
  private roadRollFilter: BiquadFilterNode | null = null;
  private brakeGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private ambienceGain: GainNode | null = null;

  // Police pursuit dual-tone siren
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;

  private engineProfile: EngineSoundProfile = 'inline6';

  private noiseBuffer: AudioBuffer | null = null;
  private music = new AzerbaijaniMusicEngine();

  // Multi-track & legal local audio player state
  private tracks: MusicTrackInfo[] = [...BUILTIN_TRACKS];
  private currentTrackIndex = 0;
  private htmlAudio: HTMLAudioElement | null = null;
  private activeLocalUrl: string | null = null;
  private voiceDucking = false;
  private onMusicStateChange?: (state: MusicPlayerState) => void;

  private settings: AudioSettings = {
    muted: false,
    musicEnabled: true,
    masterVolume: 0.85,
    musicVolume: 0.65,
    sfxVolume: 0.85,
    voiceVolume: 0.95,
  };

  private initialized = false;
  private lastGear = 'N';
  private welcomePlayed = false;
  private fastPlayed = false;
  private lastNitroVoiceMs = 0;

  private rawWavCache = new Map<AzerbaijaniAnnouncementId, ArrayBuffer>();
  private decodedBufferCache = new Map<AzerbaijaniAnnouncementId, AudioBuffer>();
  private prefetchPromises = new Map<AzerbaijaniAnnouncementId, Promise<ArrayBuffer | null>>();

  private onVoiceError?: (msg: string) => void;
  private quotaNoticeShown = false;

  public setOnVoiceError(cb: (msg: string) => void): void {
    this.onVoiceError = cb;
  }

  public setEngineProfile(profile: EngineSoundProfile): void {
    this.engineProfile = profile;
  }

  public setOnMusicStateChange(cb: (state: MusicPlayerState) => void): void {
    this.onMusicStateChange = cb;
    cb(this.getMusicState());
  }

  public getMusicState(): MusicPlayerState {
    return {
      tracks: [...this.tracks],
      currentIndex: this.currentTrackIndex,
      isPlaying: this.settings.musicEnabled,
    };
  }

  private emitMusicState(): void {
    this.onMusicStateChange?.(this.getMusicState());
  }

  private getEffectiveLocalVolume(): number {
    if (this.settings.muted || !this.settings.musicEnabled) return 0;
    const duck = this.voiceDucking ? 0.42 : 1.0;
    return Math.min(1, Math.max(0, this.settings.masterVolume * this.settings.musicVolume * duck));
  }

  private ensureHtmlAudio(): HTMLAudioElement {
    if (this.htmlAudio) return this.htmlAudio;
    const audio = new Audio();
    audio.preload = 'auto';
    audio.onended = () => {
      this.nextTrack();
    };
    audio.onerror = () => {
      this.onVoiceError?.('Could not play this audio file format in browser.');
    };
    this.htmlAudio = audio;
    return audio;
  }

  private syncMusicPlayback(): void {
    const track = this.tracks[this.currentTrackIndex] ?? this.tracks[0];
    if (!track) return;

    if (!this.settings.musicEnabled) {
      this.music.stop();
      if (this.htmlAudio && !this.htmlAudio.paused) {
        this.htmlAudio.pause();
      }
      return;
    }

    if (track.kind === 'builtin') {
      if (this.htmlAudio && !this.htmlAudio.paused) {
        this.htmlAudio.pause();
      }
      const presetIdx = Number(track.id.replace('builtin-', '')) || 0;
      this.music.setPreset(presetIdx);
      if (this.initialized) {
        this.music.start();
      }
    } else if (track.url) {
      this.music.stop();
      const audio = this.ensureHtmlAudio();
      if (this.activeLocalUrl !== track.url) {
        this.activeLocalUrl = track.url;
        audio.src = track.url;
        audio.currentTime = 0;
      }
      audio.volume = this.getEffectiveLocalVolume();
      void audio.play().catch(() => {
        // Browser autoplay guard until next user interaction
      });
    }
  }

  public playMusic(): void {
    this.settings = { ...this.settings, musicEnabled: true };
    this.unlock();
    if (this.ctx && this.musicGain) {
      this.musicGain.gain.setTargetAtTime(this.settings.musicVolume, this.ctx.currentTime, 0.05);
    }
    this.syncMusicPlayback();
    this.emitMusicState();
  }

  public pauseMusic(): void {
    this.settings = { ...this.settings, musicEnabled: false };
    if (this.ctx && this.musicGain) {
      this.musicGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
    this.syncMusicPlayback();
    this.emitMusicState();
  }

  public selectTrack(index: number): void {
    if (this.tracks.length === 0) return;
    const safeIdx = ((index % this.tracks.length) + this.tracks.length) % this.tracks.length;
    this.currentTrackIndex = safeIdx;
    this.activeLocalUrl = null;
    this.settings = { ...this.settings, musicEnabled: true };
    this.unlock();
    if (this.ctx && this.musicGain) {
      this.musicGain.gain.setTargetAtTime(this.settings.musicVolume, this.ctx.currentTime, 0.05);
    }
    this.syncMusicPlayback();
    this.emitMusicState();
  }

  public nextTrack(): void {
    if (this.tracks.length === 0) return;
    this.selectTrack(this.currentTrackIndex + 1);
  }

  public prevTrack(): void {
    if (this.tracks.length === 0) return;
    this.selectTrack(this.currentTrackIndex - 1);
  }

  public addLocalMusicFiles(files: FileList | File[]): void {
    const list = Array.from(files);
    if (list.length === 0) return;

    let firstAddedIndex = -1;
    for (const file of list) {
      const url = URL.createObjectURL(file);
      const cleanName = file.name.replace(/\.[^/.]+$/, '');
      const nextTrack: MusicTrackInfo = {
        id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        title: cleanName || file.name,
        artist: 'Local Audio Track',
        kind: 'local',
        url,
      };
      if (firstAddedIndex === -1) {
        firstAddedIndex = this.tracks.length;
      }
      this.tracks.push(nextTrack);
    }

    if (firstAddedIndex !== -1) {
      this.selectTrack(firstAddedIndex);
    } else {
      this.emitMusicState();
    }
  }

  public prefetchAnnouncement(
    id: AzerbaijaniAnnouncementId,
    silent = false,
  ): Promise<ArrayBuffer | null> {
    const cached = this.rawWavCache.get(id);
    if (cached) return Promise.resolve(cached);

    // Capacitor native WebView / offline mode skips remote API calls immediately
    if (
      typeof window !== 'undefined' &&
      (window.location.protocol === 'capacitor:' ||
        (typeof navigator !== 'undefined' && navigator.onLine === false))
    ) {
      return Promise.resolve(null);
    }

    const inflight = this.prefetchPromises.get(id);
    if (inflight) return inflight;

    const p = fetch(`/api/audio/speech/${id}`)
      .then(async (res) => {
        if (!res.ok) {
          let errMsg = `Speech API error (${res.status})`;
          let isQuotaErr = res.status === 429;
          try {
            const json = (await res.json()) as { error?: string };
            if (json.error) {
              if (json.error.includes('RESOURCE_EXHAUSTED') || json.error.includes('429')) {
                isQuotaErr = true;
              }
              errMsg = isQuotaErr
                ? 'Offline Azerbaijani voice fallback active — all captions & speech remain enabled.'
                : json.error;
            }
          } catch {
            // ignore json parse error
          }
          const error = new Error(errMsg) as Error & { isQuota?: boolean };
          error.isQuota = isQuotaErr;
          throw error;
        }
        const buf = await res.arrayBuffer();
        this.rawWavCache.set(id, buf);
        return buf;
      })
      .catch((err) => {
        const isQuota = Boolean((err as { isQuota?: boolean } | null)?.isQuota);
        if (!silent && !isQuota && !this.quotaNoticeShown) {
          this.quotaNoticeShown = true;
          const msg = err instanceof Error ? err.message : 'Offline voice mode';
          this.onVoiceError?.(msg);
        }
        return null;
      })
      .finally(() => {
        this.prefetchPromises.delete(id);
      });

    this.prefetchPromises.set(id, p);
    return p;
  }

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      this.syncMusicPlayback();
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }

      const master = ctx.createGain();
      master.gain.value = this.settings.muted ? 0 : this.settings.masterVolume;
      master.connect(ctx.destination);
      this.masterGain = master;

      const sfx = ctx.createGain();
      sfx.gain.value = this.settings.sfxVolume;
      sfx.connect(master);
      this.sfxGain = sfx;

      const musicG = ctx.createGain();
      musicG.gain.value = this.settings.musicEnabled ? this.settings.musicVolume : 0;
      musicG.connect(master);
      this.musicGain = musicG;

      const voiceG = ctx.createGain();
      voiceG.gain.value = this.settings.voiceVolume;
      voiceG.connect(master);
      this.voiceGain = voiceG;

      // Shared white noise buffer
      const bufSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = noiseBuf;

      // Attach & start Azerbaijani background music
      this.music.attach(ctx, musicG, noiseBuf);
      this.initialized = true;
      this.syncMusicPlayback();

      // 1. Engine multi-harmonic growl + sub rumble
      const engFilter = ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 210;
      engFilter.Q.value = 2.8;

      const engGain = ctx.createGain();
      engGain.gain.value = 0;

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.value = 54;

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 108;

      const subOsc = ctx.createOscillator();
      subOsc.type = 'sine';
      subOsc.frequency.value = 27;

      osc1.connect(engFilter);
      osc2.connect(engFilter);
      subOsc.connect(engFilter);
      engFilter.connect(engGain);
      engGain.connect(sfx);

      osc1.start();
      osc2.start();
      subOsc.start();

      this.engineOsc1 = osc1;
      this.engineOsc2 = osc2;
      this.engineSubOsc = subOsc;
      this.engineFilter = engFilter;
      this.engineGain = engGain;

      // 2. Acceleration intake & turbo whine layer
      const aOsc = ctx.createOscillator();
      aOsc.type = 'sawtooth';
      aOsc.frequency.value = 140;

      const aFilter = ctx.createBiquadFilter();
      aFilter.type = 'bandpass';
      aFilter.frequency.value = 520;
      aFilter.Q.value = 2.0;

      const aGain = ctx.createGain();
      aGain.gain.value = 0;

      aOsc.connect(aFilter);
      aFilter.connect(aGain);
      aGain.connect(sfx);
      aOsc.start();

      this.accelOsc = aOsc;
      this.accelFilter = aFilter;
      this.accelGain = aGain;

      // 3. Nitro whoosh noise loop
      const nitroSrc = ctx.createBufferSource();
      nitroSrc.buffer = noiseBuf;
      nitroSrc.loop = true;

      const nFilter = ctx.createBiquadFilter();
      nFilter.type = 'bandpass';
      nFilter.frequency.value = 880;
      nFilter.Q.value = 1.5;

      const nGain = ctx.createGain();
      nGain.gain.value = 0;

      nitroSrc.connect(nFilter);
      nFilter.connect(nGain);
      nGain.connect(sfx);
      nitroSrc.start();

      this.nitroFilter = nFilter;
      this.nitroGain = nGain;

      // 4. Tire screech & asphalt roll hum
      const screechSrc = ctx.createBufferSource();
      screechSrc.buffer = noiseBuf;
      screechSrc.loop = true;

      const sFilter = ctx.createBiquadFilter();
      sFilter.type = 'bandpass';
      sFilter.frequency.value = 1720;
      sFilter.Q.value = 7.2;

      const sGain = ctx.createGain();
      sGain.gain.value = 0;

      screechSrc.connect(sFilter);
      sFilter.connect(sGain);
      sGain.connect(sfx);
      screechSrc.start();

      this.screechFilter = sFilter;
      this.screechGain = sGain;

      const rollSrc = ctx.createBufferSource();
      rollSrc.buffer = noiseBuf;
      rollSrc.loop = true;

      const rFilter = ctx.createBiquadFilter();
      rFilter.type = 'lowpass';
      rFilter.frequency.value = 180;

      const rGain = ctx.createGain();
      rGain.gain.value = 0;

      rollSrc.connect(rFilter);
      rFilter.connect(rGain);
      rGain.connect(sfx);
      rollSrc.start();

      this.roadRollFilter = rFilter;
      this.roadRollGain = rGain;

      // 5. Rain & wet-asphalt spray noise layer
      const rainSrc = ctx.createBufferSource();
      rainSrc.buffer = noiseBuf;
      rainSrc.loop = true;
      const rainFilter = ctx.createBiquadFilter();
      rainFilter.type = 'bandpass';
      rainFilter.frequency.value = 2600;
      rainFilter.Q.value = 0.7;
      const rainGain = ctx.createGain();
      rainGain.gain.value = 0;
      rainSrc.connect(rainFilter);
      rainFilter.connect(rainGain);
      rainGain.connect(sfx);
      rainSrc.start();
      this.rainGain = rainGain;

      // 5b. Carbon-ceramic brake friction hiss
      const brakeSrc = ctx.createBufferSource();
      brakeSrc.buffer = noiseBuf;
      brakeSrc.loop = true;
      const brakeFilter = ctx.createBiquadFilter();
      brakeFilter.type = 'bandpass';
      brakeFilter.frequency.value = 2850;
      brakeFilter.Q.value = 4.2;
      const brakeGain = ctx.createGain();
      brakeGain.gain.value = 0;
      brakeSrc.connect(brakeFilter);
      brakeFilter.connect(brakeGain);
      brakeGain.connect(sfx);
      brakeSrc.start();
      this.brakeGain = brakeGain;

      // 5c. Subtle Baku city street breeze & urban ambience
      const ambSrc = ctx.createBufferSource();
      ambSrc.buffer = noiseBuf;
      ambSrc.loop = true;
      const ambFilter = ctx.createBiquadFilter();
      ambFilter.type = 'lowpass';
      ambFilter.frequency.value = 310;
      const ambGain = ctx.createGain();
      ambGain.gain.value = 0;
      ambSrc.connect(ambFilter);
      ambFilter.connect(ambGain);
      ambGain.connect(sfx);
      ambSrc.start();
      this.ambienceGain = ambGain;

      // 6. Police pursuit siren oscillator
      const sirenOsc = ctx.createOscillator();
      sirenOsc.type = 'triangle';
      sirenOsc.frequency.value = 660;
      const sirenGain = ctx.createGain();
      sirenGain.gain.value = 0;
      sirenOsc.connect(sirenGain);
      sirenGain.connect(sfx);
      sirenOsc.start();
      this.sirenOsc = sirenOsc;
      this.sirenGain = sirenGain;

      this.initialized = true;
    } catch {
      // AudioContext unavailable
    }
  }

  public applySettings(next: AudioSettings): void {
    const musicToggled = next.musicEnabled !== this.settings.musicEnabled;
    this.settings = { ...next };

    if (this.htmlAudio) {
      this.htmlAudio.volume = this.getEffectiveLocalVolume();
    }

    if (this.initialized && this.ctx) {
      const now = this.ctx.currentTime;
      this.masterGain?.gain.setTargetAtTime(
        next.muted ? 0 : next.masterVolume,
        now,
        0.04,
      );
      this.sfxGain?.gain.setTargetAtTime(next.sfxVolume, now, 0.04);
      this.voiceGain?.gain.setTargetAtTime(next.voiceVolume, now, 0.04);
      this.musicGain?.gain.setTargetAtTime(
        next.musicEnabled ? next.musicVolume : 0,
        now,
        0.06,
      );
    }

    this.syncMusicPlayback();
    if (musicToggled) {
      this.emitMusicState();
    }
  }

  public async playWelcomeOnce(): Promise<void> {
    if (this.welcomePlayed) return;
    this.welcomePlayed = true;
    await this.playAnnouncement('welcome');
  }

  public async playNitroGateAnnouncement(): Promise<void> {
    const now = performance.now();
    if (now - this.lastNitroVoiceMs < 14000) return;
    this.lastNitroVoiceMs = now;
    await this.playAnnouncement('nitro');
  }

  public async playHighSpeedOnce(): Promise<void> {
    if (this.fastPlayed) return;
    this.fastPlayed = true;
    await this.playAnnouncement('fast');
  }

  public async playClipAndWait(id: AzerbaijaniAnnouncementId): Promise<void> {
    await this.playAnnouncement(id, true);
  }

  public playComicReactionSound(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // Funny comedic "boing-record-stop" reaction sting
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(195, now + 0.34);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.4);

    // Quick comedic rim-pop accent
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1900, now);
      filter.Q.value = 5.5;

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.18, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.sfxGain);
      src.start(now);
      src.stop(now + 0.08);
    }
  }

  public playMaleLaughSfx(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // Playful multi-burst comedic chuckle reaction sting
    const bursts = [0, 0.13, 0.27];
    bursts.forEach((offset, i) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const base = 310 - i * 32;
      osc.frequency.setValueAtTime(base, now + offset);
      osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + offset + 0.05);
      osc.frequency.exponentialRampToValueAtTime(base * 0.85, now + offset + 0.11);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.linearRampToValueAtTime(0.16, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.115);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.125);
    });
  }

  public playDocumentCheckSfx(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;

    // Comedic paper flip rustle + inspector "hmm?" tone + approval stamp thump
    if (this.noiseBuffer) {
      [0.05, 0.72, 1.45].forEach((offset) => {
        if (!this.ctx || !this.sfxGain || !this.noiseBuffer) return;
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(2400, now + offset);
        filter.Q.value = 3.0;
        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.001, now + offset);
        g.gain.linearRampToValueAtTime(0.14, now + offset + 0.03);
        g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
        src.connect(filter);
        filter.connect(g);
        g.connect(this.sfxGain);
        src.start(now + offset);
        src.stop(now + offset + 0.16);
      });
    }

    // Playful questioning pitch bend -> cheerful approval chime
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(260, now + 0.25);
    osc.frequency.linearRampToValueAtTime(390, now + 0.55);
    osc.frequency.setValueAtTime(440, now + 1.85);
    osc.frequency.exponentialRampToValueAtTime(587.33, now + 2.02);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now + 0.25);
    gain.gain.linearRampToValueAtTime(0.12, now + 0.3);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    gain.gain.setValueAtTime(0.001, now + 1.84);
    gain.gain.linearRampToValueAtTime(0.16, now + 1.88);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 2.15);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now + 0.25);
    osc.stop(now + 2.18);
  }

  private async playAnnouncement(
    id: AzerbaijaniAnnouncementId,
    waitForEnd = false,
  ): Promise<void> {
    this.unlock();
    if (!this.ctx || !this.voiceGain) return;

    const restoreMusicVolume = () => {
      this.voiceDucking = false;
      if (this.ctx && this.musicGain && this.settings.musicEnabled) {
        this.musicGain.gain.setTargetAtTime(
          this.settings.musicVolume,
          this.ctx.currentTime,
          0.25,
        );
      }
      if (this.htmlAudio) {
        this.htmlAudio.volume = this.getEffectiveLocalVolume();
      }
    };

    const duckMusicVolume = () => {
      if (!this.ctx) return;
      this.voiceDucking = true;
      if (this.musicGain && this.settings.musicEnabled) {
        this.musicGain.gain.setTargetAtTime(
          this.settings.musicVolume * 0.42,
          this.ctx.currentTime,
          0.08,
        );
      }
      if (this.htmlAudio) {
        this.htmlAudio.volume = this.getEffectiveLocalVolume();
      }
    };

    try {
      let decoded = this.decodedBufferCache.get(id);
      if (!decoded) {
        const raw = await this.prefetchAnnouncement(id, true);
        if (!raw || !this.ctx) {
          // Offline / Quota fallback: speak natural Azerbaijani locally
          const fallback = OFFLINE_LINES[id];
          if (fallback && !this.settings.muted && this.settings.voiceVolume > 0.05) {
            duckMusicVolume();
            const speechPromise = speakAzerbaijaniOffline(
              fallback.text,
              fallback.role,
              this.ctx,
              this.voiceGain,
            ).finally(restoreMusicVolume);
            if (waitForEnd) {
              await speechPromise;
            }
          } else if (waitForEnd) {
            await new Promise<void>((r) => window.setTimeout(r, 2000));
          }
          return;
        }
        // Clone ArrayBuffer before decodeAudioData detaches it
        decoded = await this.ctx.decodeAudioData(raw.slice(0));
        this.decodedBufferCache.set(id, decoded);
      }

      const source = this.ctx.createBufferSource();
      source.buffer = decoded;
      source.connect(this.voiceGain);

      const now = this.ctx.currentTime;
      duckMusicVolume();

      const donePromise = new Promise<void>((resolve) => {
        source.onended = () => {
          restoreMusicVolume();
          resolve();
        };
      });

      source.start(now + 0.03);
      if (waitForEnd) {
        await donePromise;
      }
    } catch {
      restoreMusicVolume();
      const fallback = OFFLINE_LINES[id];
      if (fallback && !this.settings.muted && this.settings.voiceVolume > 0.05) {
        const p = speakAzerbaijaniOffline(fallback.text, fallback.role, this.ctx, this.voiceGain);
        if (waitForEnd) await p;
      }
    }
  }

  private playGearShiftPop(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(340, now);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.09);
  }

  public update(
    speedRatio: number,
    rpmRatio: number,
    throttleActive: boolean,
    nitroActive: boolean,
    tireSlip: number,
    playing: boolean,
    gear = 'N',
    rainIntensity = 0,
    pursuitActive = false,
    brakingActive = false,
  ): void {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;

    if (!playing) {
      this.engineGain?.gain.setTargetAtTime(0, now, 0.08);
      this.accelGain?.gain.setTargetAtTime(0, now, 0.06);
      this.nitroGain?.gain.setTargetAtTime(0, now, 0.06);
      this.screechGain?.gain.setTargetAtTime(0, now, 0.06);
      this.roadRollGain?.gain.setTargetAtTime(0, now, 0.06);
      this.brakeGain?.gain.setTargetAtTime(0, now, 0.06);
      this.rainGain?.gain.setTargetAtTime(0, now, 0.08);
      this.ambienceGain?.gain.setTargetAtTime(0, now, 0.12);
      this.sirenGain?.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    if (gear !== this.lastGear && gear !== 'N' && this.lastGear !== 'N') {
      if (Number(gear) > Number(this.lastGear)) {
        this.playGearShiftPop();
      }
    }
    this.lastGear = gear;

    // Distinct vehicle engine acoustic tuning
    let baseLow = 44;
    let span = 136;
    let harmRatio = 1.98;
    let subRatio = 0.5;
    let intakeBase = 160;
    let intakeSpan = 520;
    if (this.engineProfile === 'v8_biturbo') {
      baseLow = 34;
      span = 108;
      harmRatio = 1.5;
      subRatio = 0.5;
      intakeBase = 120;
      intakeSpan = 410;
    } else if (this.engineProfile === 'v6_gt') {
      baseLow = 46;
      span = 148;
      harmRatio = 2.02;
      subRatio = 0.5;
      intakeBase = 210;
      intakeSpan = 680;
    } else if (this.engineProfile === 'v10_na') {
      baseLow = 62;
      span = 210;
      harmRatio = 2.5;
      subRatio = 0.5;
      intakeBase = 260;
      intakeSpan = 760;
    } else if (this.engineProfile === 'flat6') {
      baseLow = 54;
      span = 178;
      harmRatio = 2.15;
      subRatio = 0.5;
      intakeBase = 195;
      intakeSpan = 610;
    }

    const baseFreq = baseLow + rpmRatio * span + (nitroActive ? 38 : 0);
    this.engineOsc1?.frequency.setTargetAtTime(baseFreq, now, 0.045);
    this.engineOsc2?.frequency.setTargetAtTime(baseFreq * harmRatio, now, 0.045);
    this.engineSubOsc?.frequency.setTargetAtTime(baseFreq * subRatio, now, 0.05);

    const cutoff =
      195 + rpmRatio * 740 + (throttleActive ? 280 : 0) + (nitroActive ? 450 : 0);
    this.engineFilter?.frequency.setTargetAtTime(cutoff, now, 0.05);

    const engVol = 0.085 + speedRatio * 0.07 + (throttleActive ? 0.065 : 0);
    this.engineGain?.gain.setTargetAtTime(engVol, now, 0.05);

    const accelFreq = intakeBase + rpmRatio * intakeSpan + (nitroActive ? 260 : 0);
    this.accelOsc?.frequency.setTargetAtTime(accelFreq, now, 0.05);
    this.accelFilter?.frequency.setTargetAtTime(480 + rpmRatio * 1100, now, 0.05);
    this.accelGain?.gain.setTargetAtTime(
      throttleActive ? 0.045 + rpmRatio * 0.05 : 0.004,
      now,
      0.06,
    );

    this.nitroGain?.gain.setTargetAtTime(nitroActive ? 0.24 : 0, now, 0.05);
    this.nitroFilter?.frequency.setTargetAtTime(
      nitroActive ? 1200 + speedRatio * 720 : 750,
      now,
      0.08,
    );

    const sVol = Math.min(0.22, Math.max(0, tireSlip) * 0.24);
    this.screechGain?.gain.setTargetAtTime(sVol, now, 0.035);
    this.screechFilter?.frequency.setTargetAtTime(1480 + speedRatio * 620, now, 0.05);

    const rollVol = speedRatio > 0.03 ? 0.02 + speedRatio * 0.06 : 0;
    this.roadRollGain?.gain.setTargetAtTime(rollVol, now, 0.08);
    this.roadRollFilter?.frequency.setTargetAtTime(140 + speedRatio * 260, now, 0.08);

    // Carbon-ceramic brake disc friction hiss when braking at speed
    const bVol = brakingActive && speedRatio > 0.06 ? Math.min(0.11, 0.03 + speedRatio * 0.08) : 0;
    this.brakeGain?.gain.setTargetAtTime(bVol, now, 0.05);

    // Subtle Baku city ambience
    this.ambienceGain?.gain.setTargetAtTime(0.018, now, 0.15);

    // Rain ambiance + wet road hiss
    const rainVol = rainIntensity > 0.02 ? rainIntensity * (0.045 + speedRatio * 0.06) : 0;
    this.rainGain?.gain.setTargetAtTime(rainVol, now, 0.12);

    // Police pursuit hi-lo siren
    if (pursuitActive) {
      const hiLo = Math.floor(now * 2.4) % 2 === 0 ? 790 : 590;
      this.sirenOsc?.frequency.setTargetAtTime(hiLo, now, 0.03);
      this.sirenGain?.gain.setTargetAtTime(0.065, now, 0.08);
    } else {
      this.sirenGain?.gain.setTargetAtTime(0, now, 0.08);
    }
  }

  public playImpact(intensity: number): void {
    if (!this.initialized || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const level = Math.min(1, Math.max(0.2, intensity));

    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(135 * level + 45, now);
    osc.frequency.exponentialRampToValueAtTime(28, now + 0.19);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.45 * level, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.23);

    if (this.noiseBuffer) {
      const burst = this.ctx.createBufferSource();
      burst.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 620;

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.28 * level, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      burst.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.sfxGain);
      burst.start(now);
      burst.stop(now + 0.18);
    }
  }

  public playGateChime(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const freqs = [587.33, 739.99, 880.0]; // D5 - F#5 - A5 matching Azerbaijani D Hijaz!
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.045);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + idx * 0.045);
      gain.gain.linearRampToValueAtTime(0.14, now + idx * 0.045 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.26);

      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + idx * 0.045);
      osc.stop(now + idx * 0.045 + 0.28);
    });
  }

  public playRadarFlashSfx(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1450, now);
    osc.frequency.exponentialRampToValueAtTime(720, now + 0.14);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.22, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playFuelChimeSfx(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25].forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.08);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + idx * 0.08);
      g.gain.linearRampToValueAtTime(0.14, now + idx * 0.08 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.22);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.24);
    });
  }

  public playParkingSuccessSfx(): void {
    if (!this.initialized || !this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    [587.33, 739.99, 880, 1174.66].forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.065);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now + idx * 0.065);
      g.gain.linearRampToValueAtTime(0.16, now + idx * 0.065 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.065 + 0.3);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now + idx * 0.065);
      osc.stop(now + idx * 0.065 + 0.32);
    });
  }

  public dispose(): void {
    this.music.dispose();
    if (this.htmlAudio) {
      this.htmlAudio.pause();
      this.htmlAudio.onended = null;
      this.htmlAudio.onerror = null;
      this.htmlAudio.src = '';
      this.htmlAudio = null;
    }
    for (const track of this.tracks) {
      if (track.kind === 'local' && track.url) {
        URL.revokeObjectURL(track.url);
      }
    }
    try {
      this.engineOsc1?.stop();
      this.engineOsc2?.stop();
      this.engineSubOsc?.stop();
      this.accelOsc?.stop();
      this.sirenOsc?.stop();
      void this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.initialized = false;
    this.ctx = null;
  }
}
