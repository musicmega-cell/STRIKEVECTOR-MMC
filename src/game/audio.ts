import {
  getTrackForTheme,
  getTracksForMusicTheme,
  getVectormonTownTrackRange,
  type ArcadeTrackDef,
  type MusicThemeId,
  type MusicVoiceProfile,
} from './musicTracks';
import { midiToHz } from './musicArrangements';
import type { PickupType } from './types';
import type { RangedWeaponId } from './weapons';

const ASSET_BASE = import.meta.env.BASE_URL.endsWith('/')
  ? import.meta.env.BASE_URL
  : `${import.meta.env.BASE_URL}/`;

const BGM_TRACKS = [
  `${ASSET_BASE}assets/aistudio/Game-Music-001_1ba3bbc7.mp3`,
  `${ASSET_BASE}assets/aistudio/Game-Music-002_d50a59c2.mp3`,
  `${ASSET_BASE}assets/music/arcade-01-neon-brawler.mp3`,
  `${ASSET_BASE}assets/music/arcade-02-cyber-dojo.mp3`,
  `${ASSET_BASE}assets/music/arcade-03-boss-overdrive.mp3`,
  `${ASSET_BASE}assets/music/arcade-04-starlight-stage.mp3`,
  `${ASSET_BASE}assets/music/arcade-05-crimson-gauntlet.mp3`,
  `${ASSET_BASE}assets/music/arcade-06-hyper-combo.mp3`,
] as const;

export interface AudioTelemetry {
  left: number;
  right: number;
  bass: number;
  mid: number;
  treble: number;
  pulse: number;
  isLiveAudio: boolean;
}

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private analyser: AnalyserNode | null = null;
  private freqBins: Uint8Array<ArrayBuffer> | null = null;
  private bgmSource: MediaElementAudioSourceNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private destroyed = false;
  private visualPulse = 0;
  private lastTelemetryTime = 0;

  private bgm: HTMLAudioElement | null = null;
  private bgmQueue: number[] = [];
  private readonly bgmVolume = 0.28;

  // Dynamic Procedural Soundtrack state
  private musicTheme: MusicThemeId = 'arcade';
  private musicTrackIndex = 0;
  private symphonicFloor = 1;
  private symphonicTimer: number | null = null;
  private symphonicStep = 0;
  private symphonicLoopCycles = 0;
  private symphonicBus: GainNode | null = null;
  private driveCurve: Float32Array<ArrayBuffer> | null = null;
  private bossThemeOverride: ArcadeTrackDef | null = null;
  private menuMusicLocked = false;
  private vectormonTownScope: number | null = null;

  constructor(initialMuted = false) {
    this.muted = initialMuted;
  }

  private pickNextTrackIndex(): number {
    if (this.bgmQueue.length === 0) {
      this.bgmQueue = BGM_TRACKS.map((_, i) => i);
      for (let i = this.bgmQueue.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = this.bgmQueue[i];
        this.bgmQueue[i] = this.bgmQueue[j];
        this.bgmQueue[j] = tmp;
      }
    }
    return this.bgmQueue.shift() ?? 0;
  }

  private handleBgmEnded = (): void => {
    if (this.destroyed || !this.bgm) return;
    const nextIdx = this.pickNextTrackIndex();
    this.bgm.src = BGM_TRACKS[nextIdx];
    this.bgm.currentTime = 0;
    if (!this.muted) {
      const playPromise = this.bgm.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {});
      }
    }
  };

  private handleBgmError = (): void => {
    // Ignore transient decode/network errors without interrupting gameplay
  };

  private ensureBgm(): HTMLAudioElement | null {
    if (this.destroyed || typeof Audio === 'undefined') return null;
    if (!this.bgm) {
      const audio = new Audio();
      audio.preload = 'auto';
      audio.loop = false;
      audio.volume = this.bgmSource ? 1 : this.bgmVolume;
      audio.muted = this.muted;
      audio.src = BGM_TRACKS[this.pickNextTrackIndex()];
      audio.addEventListener('ended', this.handleBgmEnded);
      audio.addEventListener('error', this.handleBgmError);
      this.bgm = audio;
    }
    if (this.ctx && this.analyser && !this.bgmSource) {
      try {
        const src = this.ctx.createMediaElementSource(this.bgm);
        const bgmGain = this.ctx.createGain();
        bgmGain.gain.value = 0.58;
        src.connect(bgmGain);
        bgmGain.connect(this.master ?? this.analyser);
        this.bgm.volume = 1;
        this.bgmSource = src;
      } catch {
        // Fallback: HTMLAudioElement plays directly if media source already attached or unsupported
      }
    }
    return this.bgm;
  }

  private startOrResumeBgm(): void {
    if (this.destroyed || this.muted) return;
    if (this.musicTheme !== 'arcade' || this.bossThemeOverride) {
      if (this.bgm && !this.bgm.paused) {
        this.bgm.pause();
      }
      this.startSymphonicLoop();
      return;
    }
    this.stopSymphonicLoop();
    const bgm = this.ensureBgm();
    if (!bgm) return;
    bgm.muted = false;
    bgm.volume = this.bgmSource ? 1 : this.bgmVolume;
    if (bgm.paused) {
      const playPromise = bgm.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {});
      }
    }
  }

  public getMusicTheme(): MusicThemeId {
    return this.musicTheme;
  }

  public setBossThemeOverride(track: ArcadeTrackDef | null): void {
    if (this.bossThemeOverride?.id === track?.id && Boolean(this.bossThemeOverride) === Boolean(track)) {
      return;
    }
    this.bossThemeOverride = track;
    this.symphonicStep = 0;
    this.symphonicLoopCycles = 0;
    if (track) {
      if (this.bgm && !this.bgm.paused) {
        this.bgm.pause();
      }
      if (!this.muted && this.ctx) {
        this.startSymphonicLoop();
      }
    } else if (this.musicTheme === 'arcade') {
      this.stopSymphonicLoop();
      if (!this.muted && this.ctx) {
        this.startOrResumeBgm();
      }
    } else if (!this.muted && this.ctx) {
      this.startSymphonicLoop();
    }
  }

  public setMusicTheme(
    theme: MusicThemeId,
    floor = 1,
    trackIndex?: number,
    lockFirstTrack = false,
  ): void {
    const prevTheme = this.musicTheme;
    const prevTrack = this.musicTrackIndex;
    this.musicTheme = theme;
    this.symphonicFloor = Math.max(1, Math.min(30, floor));
    this.menuMusicLocked = lockFirstTrack;
    if (typeof trackIndex === 'number' && Number.isFinite(trackIndex)) {
      this.musicTrackIndex = Math.max(0, Math.floor(trackIndex));
    }
    if (theme !== 'arcade' || this.bossThemeOverride) {
      if (this.bgm && !this.bgm.paused) {
        this.bgm.pause();
      }
      if (prevTheme !== theme || prevTrack !== this.musicTrackIndex) {
        this.symphonicStep = 0;
        this.symphonicLoopCycles = 0;
      }
      if (!this.muted && this.ctx) {
        this.startSymphonicLoop();
      }
    } else {
      this.stopSymphonicLoop();
      if (!this.muted && this.ctx) {
        this.startOrResumeBgm();
      }
    }
  }

  public getMusicTrackIndex(): number {
    return this.musicTrackIndex;
  }

  public unlockMenuMusic(): void {
    this.menuMusicLocked = false;
  }

  public playArcadeTrackAtIndex(index: number): string {
    const safeIdx = ((Math.floor(index) % BGM_TRACKS.length) + BGM_TRACKS.length) % BGM_TRACKS.length;
    this.musicTheme = 'arcade';
    this.musicTrackIndex = safeIdx;
    this.bossThemeOverride = null;
    this.menuMusicLocked = false;
    this.stopSymphonicLoop();
    const audio = this.ensureBgm();
    if (audio) {
      audio.src = BGM_TRACKS[safeIdx];
      audio.currentTime = 0;
      if (!this.muted) {
        const playPromise = audio.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          playPromise.catch(() => {});
        }
      }
    }
    return this.getCurrentTrackTitle();
  }

  public setMusicTrackIndex(trackIndex: number): string {
    this.musicTrackIndex = Math.max(0, Math.floor(trackIndex));
    this.symphonicStep = 0;
    this.symphonicLoopCycles = 0;
    return this.getCurrentTrackTitle();
  }

  private pickRandomDifferentTrackIndex(len: number, currentIdx: number): number {
    if (len <= 1) return 0;
    const safeCur = ((Math.floor(currentIdx) % len) + len) % len;
    const offset = 1 + Math.floor(Math.random() * (len - 1));
    return (safeCur + offset) % len;
  }

  public setVectormonTownScope(townIndex: number | null): void {
    this.vectormonTownScope =
      typeof townIndex === 'number' && Number.isFinite(townIndex)
        ? Math.max(1, Math.min(10, Math.floor(townIndex)))
        : null;
  }

  public nextMusicTrack(): string {
    if (this.bossThemeOverride) {
      return this.getCurrentTrackTitle();
    }
    if (this.musicTheme === 'arcade') {
      if (this.bgm) {
        const nextIdx = this.pickNextTrackIndex();
        this.bgm.src = BGM_TRACKS[nextIdx];
        this.bgm.currentTime = 0;
        if (!this.muted) {
          void this.bgm.play().catch(() => {});
        }
      }
      return this.getCurrentTrackTitle();
    }
    if (this.musicTheme === 'cyberpunk' && this.menuMusicLocked) {
      this.musicTrackIndex = 0;
      this.symphonicStep = 0;
      this.symphonicLoopCycles = 0;
      return this.getCurrentTrackTitle();
    }
    if (this.musicTheme === 'vectormon' && this.vectormonTownScope !== null && !this.menuMusicLocked) {
      const { start, end } = getVectormonTownTrackRange(this.vectormonTownScope);
      if (this.musicTrackIndex < start || this.musicTrackIndex >= end) {
        this.musicTrackIndex = start;
      } else {
        this.musicTrackIndex = start + ((this.musicTrackIndex - start + 1) % (end - start));
      }
      this.symphonicStep = 0;
      this.symphonicLoopCycles = 0;
      return this.getCurrentTrackTitle();
    }
    const bank = getTracksForMusicTheme(this.musicTheme);
    if (
      (this.musicTheme === 'cyberpunk' ||
        this.musicTheme === 'dragon_ball' ||
        this.musicTheme === 'south_park') &&
      !this.menuMusicLocked &&
      bank.length > 1
    ) {
      this.musicTrackIndex = this.pickRandomDifferentTrackIndex(bank.length, this.musicTrackIndex);
    } else {
      this.musicTrackIndex = (this.musicTrackIndex + 1) % Math.max(1, bank.length);
    }
    this.symphonicStep = 0;
    this.symphonicLoopCycles = 0;
    return this.getCurrentTrackTitle();
  }

  public getCurrentTrackTitle(): string {
    if (this.bossThemeOverride) {
      return `BOSS OST · ${this.bossThemeOverride.title}`;
    }
    if (this.musicTheme === 'arcade') {
      const src = this.bgm?.src ?? '';
      if (src.includes('Game-Music-001')) return 'Arcade · Game Music 001';
      if (src.includes('Game-Music-002')) return 'Arcade · Game Music 002';
      if (src.includes('arcade-01')) return 'Arcade · Neon Brawler';
      if (src.includes('arcade-02')) return 'Arcade · Cyber Dojo';
      if (src.includes('arcade-03')) return 'Arcade · Boss Overdrive';
      if (src.includes('arcade-04')) return 'Arcade · Starlight Stage';
      if (src.includes('arcade-05')) return 'Arcade · Crimson Gauntlet';
      if (src.includes('arcade-06')) return 'Arcade · Hyper Combo';
      return 'Arcade · Game Music 001';
    }
    return getTrackForTheme(this.musicTheme, this.musicTrackIndex).title;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.42, this.ctx.currentTime, 0.015);
    }
    if (this.bgm) {
      this.bgm.muted = muted;
      if (muted) {
        this.bgm.pause();
      }
    }
    if (muted) {
      this.stopSymphonicLoop();
    } else {
      this.unlock();
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (this.destroyed) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        const comp = this.ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.knee.value = 18;
        comp.ratio.value = 6;
        comp.attack.value = 0.002;
        comp.release.value = 0.12;

        const analyser = this.ctx.createAnalyser();
        analyser.fftSize = 256;
        analyser.smoothingTimeConstant = 0.72;
        this.analyser = analyser;
        this.freqBins = new Uint8Array(new ArrayBuffer(analyser.frequencyBinCount));

        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.42;
        this.master.connect(analyser);
        analyser.connect(comp);
        comp.connect(this.ctx.destination);

        const sampleRate = this.ctx.sampleRate;
        const len = Math.floor(sampleRate * 0.45);
        const buffer = this.ctx.createBuffer(1, len, sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < len; i++) {
          data[i] = Math.random() * 2 - 1;
        }
        this.noiseBuffer = buffer;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    this.startOrResumeBgm();
  }

  public triggerVisualPulse(strength: number): void {
    this.visualPulse = Math.min(1.4, Math.max(this.visualPulse, strength));
  }

  public getAudioTelemetry(nowMs = performance.now()): AudioTelemetry {
    const dt = this.lastTelemetryTime > 0 ? Math.min(0.1, (nowMs - this.lastTelemetryTime) / 1000) : 0.016;
    this.lastTelemetryTime = nowMs;
    this.visualPulse = Math.max(0, this.visualPulse - dt * 2.6);

    const t = nowMs * 0.001;
    const ambientBass = Math.max(0, 0.22 + 0.16 * Math.sin(t * 2.9) + 0.08 * Math.sin(t * 6.3));
    const ambientMid = Math.max(0, 0.18 + 0.14 * Math.cos(t * 3.7));
    const ambientTreble = Math.max(0, 0.14 + 0.12 * Math.sin(t * 5.2));

    if (this.analyser && this.freqBins && this.ctx && this.ctx.state === 'running' && !this.muted) {
      this.analyser.getByteFrequencyData(this.freqBins);
      const bins = this.freqBins;
      const n = bins.length;
      let bassSum = 0;
      let midSum = 0;
      let trebleSum = 0;
      const bEnd = Math.max(1, Math.floor(n * 0.14));
      const mEnd = Math.max(bEnd + 1, Math.floor(n * 0.48));
      for (let i = 0; i < n; i++) {
        const v = bins[i] / 255;
        if (i < bEnd) bassSum += v;
        else if (i < mEnd) midSum += v;
        else trebleSum += v;
      }
      const bass = Math.min(1, (bassSum / bEnd) * 1.15);
      const mid = Math.min(1, (midSum / Math.max(1, mEnd - bEnd)) * 1.25);
      const treble = Math.min(1, (trebleSum / Math.max(1, n - mEnd)) * 1.45);
      const liveLevel = Math.min(1, Math.max(bass * 0.65 + mid * 0.35, this.visualPulse * 0.72));
      if (liveLevel > 0.025) {
        const stereoSplit = 0.08 * Math.sin(t * 4.2);
        return {
          left: Math.max(0, Math.min(1, liveLevel + stereoSplit + mid * 0.12)),
          right: Math.max(0, Math.min(1, liveLevel - stereoSplit + treble * 0.14)),
          bass: Math.min(1, Math.max(bass, this.visualPulse * 0.85)),
          mid,
          treble,
          pulse: this.visualPulse,
          isLiveAudio: true,
        };
      }
    }

    const pulseLeft = Math.min(1, Math.max(ambientBass, this.visualPulse));
    const pulseRight = Math.min(1, Math.max(ambientMid * 1.1, this.visualPulse * 0.92));
    return {
      left: pulseLeft,
      right: pulseRight,
      bass: Math.min(1, Math.max(ambientBass, this.visualPulse)),
      mid: ambientMid,
      treble: ambientTreble,
      pulse: this.visualPulse,
      isLiveAudio: false,
    };
  }

  public destroy(): void {
    this.destroyed = true;
    this.stopSymphonicLoop();
    if (this.bgm) {
      this.bgm.removeEventListener('ended', this.handleBgmEnded);
      this.bgm.removeEventListener('error', this.handleBgmError);
      this.bgm.pause();
      this.bgm.removeAttribute('src');
      this.bgm.load();
      this.bgm = null;
    }
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.master = null;
      this.analyser = null;
      this.symphonicBus = null;
      this.bgmSource = null;
    }
  }

  private ensureSymphonicBus(): GainNode | null {
    if (!this.ctx || !this.master) return null;
    if (!this.symphonicBus) {
      const bus = this.ctx.createGain();
      bus.gain.value = 0.72;

      const delayL = this.ctx.createDelay(1.0);
      delayL.delayTime.value = 0.24;
      const delayR = this.ctx.createDelay(1.0);
      delayR.delayTime.value = 0.37;
      const fb = this.ctx.createGain();
      fb.gain.value = 0.32;
      const damp = this.ctx.createBiquadFilter();
      damp.type = 'lowpass';
      damp.frequency.value = 1850;
      const wet = this.ctx.createGain();
      wet.gain.value = 0.42;

      bus.connect(this.master);
      bus.connect(delayL);
      delayL.connect(damp);
      damp.connect(delayR);
      delayR.connect(fb);
      fb.connect(delayL);
      damp.connect(wet);
      wet.connect(this.master);

      this.symphonicBus = bus;
    }
    return this.symphonicBus;
  }

  private stopSymphonicLoop(): void {
    if (this.symphonicTimer !== null) {
      window.clearTimeout(this.symphonicTimer);
      this.symphonicTimer = null;
    }
  }

  private startSymphonicLoop(): void {
    if (this.destroyed || this.muted || (this.musicTheme === 'arcade' && !this.bossThemeOverride)) return;
    if (this.symphonicTimer !== null) return;
    this.scheduleNextSymphonicStep();
  }

  private getDriveCurve(): Float32Array<ArrayBuffer> {
    if (!this.driveCurve) {
      const samples = 256;
      const curve = new Float32Array(new ArrayBuffer(samples * 4));
      const k = 18;
      for (let i = 0; i < samples; i++) {
        const x = (i * 2) / samples - 1;
        curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
      }
      this.driveCurve = curve;
    }
    return this.driveCurve;
  }

  private getTrackTotalSteps(track: ArcadeTrackDef): number {
    if (track.melodyNotes && track.melodyNotes.length >= 16) {
      return track.melodyNotes.length;
    }
    if (track.chordVoicings && track.chordVoicings.length > 0) {
      return track.chordVoicings.length * 16;
    }
    return 64;
  }

  private countSustainSteps(notes: Array<number | null>, startIdx: number): number {
    const len = notes.length;
    if (len === 0) return 1;
    let count = 1;
    for (let k = 1; k < 16; k++) {
      if (notes[(startIdx + k) % len] === -2) {
        count += 1;
      } else {
        break;
      }
    }
    return count;
  }

  private playFmVoice(
    bus: AudioNode,
    now: number,
    freq: number,
    dur: number,
    ratio: number,
    modPeak: number,
    modDecay: number,
    vol: number,
    carrierType: OscillatorType = 'sine',
  ): void {
    if (!this.ctx) return;
    const mod = this.ctx.createOscillator();
    mod.type = 'sine';
    mod.frequency.setValueAtTime(Math.max(20, freq * ratio), now);

    const modGain = this.ctx.createGain();
    modGain.gain.setValueAtTime(Math.max(10, freq * modPeak), now);
    modGain.gain.exponentialRampToValueAtTime(Math.max(4, freq * modPeak * 0.12), now + Math.max(0.02, modDecay));

    const carrier = this.ctx.createOscillator();
    carrier.type = carrierType;
    carrier.frequency.setValueAtTime(Math.max(20, freq), now);

    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(0.001, now);
    amp.gain.linearRampToValueAtTime(vol, now + 0.004);
    amp.gain.exponentialRampToValueAtTime(0.001, now + Math.max(0.03, dur));

    mod.connect(modGain);
    modGain.connect(carrier.frequency);
    carrier.connect(amp);
    amp.connect(bus);

    mod.start(now);
    carrier.start(now);
    const end = now + Math.max(0.04, dur) + 0.02;
    mod.stop(end);
    carrier.stop(end);
  }

  private playMusicBoxNote(
    bus: AudioNode,
    now: number,
    freq: number,
    dur: number,
    vol: number,
  ): void {
    if (!this.ctx) return;
    const safeFreq = Math.min(3600, Math.max(120, freq));
    const fund = this.ctx.createOscillator();
    fund.type = 'sine';
    fund.frequency.setValueAtTime(safeFreq, now);

    // Subtle inharmonic chime partial gives an authentic celesta / music-box sparkle
    const over = this.ctx.createOscillator();
    over.type = 'triangle';
    over.frequency.setValueAtTime(Math.min(5200, safeFreq * 2.003), now);

    const overGain = this.ctx.createGain();
    overGain.gain.setValueAtTime(vol * 0.42, now);
    overGain.gain.exponentialRampToValueAtTime(0.001, now + Math.min(dur, 0.22));

    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(0.001, now);
    amp.gain.linearRampToValueAtTime(vol, now + 0.003);
    amp.gain.exponentialRampToValueAtTime(0.001, now + dur);

    fund.connect(amp);
    over.connect(overGain);
    overGain.connect(amp);
    amp.connect(bus);

    fund.start(now);
    over.start(now);
    fund.stop(now + dur + 0.03);
    over.stop(now + dur + 0.03);
  }

  private playGuitarPowerChord(
    bus: AudioNode,
    now: number,
    rootFreq: number,
    dur: number,
    vol: number,
    cutoff = 1480,
  ): void {
    if (!this.ctx) return;
    const shaper = this.ctx.createWaveShaper();
    shaper.curve = this.getDriveCurve();
    shaper.oversample = 'none';

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(cutoff * 1.35, now);
    lp.frequency.exponentialRampToValueAtTime(Math.max(420, cutoff * 0.55), now + dur);

    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(0.001, now);
    amp.gain.linearRampToValueAtTime(vol, now + 0.005);
    amp.gain.exponentialRampToValueAtTime(0.001, now + dur);

    shaper.connect(lp);
    lp.connect(amp);
    amp.connect(bus);

    const ratios = [1, 1.498, 2]; // Root + 5th + Octave power chord
    for (const r of ratios) {
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(Math.min(1100, rootFreq * r), now);
      osc.connect(shaper);
      osc.start(now);
      osc.stop(now + dur + 0.03);
    }
  }

  private resolveVoiceProfile(track: ArcadeTrackDef): MusicVoiceProfile {
    if (track.voiceProfile) return track.voiceProfile;
    switch (track.feel) {
      case 'opera':
        return 'ironmouse_opera';
      case 'chiptune_8':
        return 'nes_2a03';
      case 'chiptune_16':
        return 'ym2612_fm';
      case 'banjo_folk':
        return 'south_park_folk';
      case 'synth_acid':
        return 'matrix_acid';
      case 'orchestral':
        return 'dark_souls_organ';
      case 'symphonic_rock':
      default:
        return 'dragon_ball_rock';
    }
  }

  private scheduleNextSymphonicStep = (): void => {
    if (this.destroyed || this.muted || (this.musicTheme === 'arcade' && !this.bossThemeOverride)) {
      this.symphonicTimer = null;
      return;
    }

    const track =
      this.bossThemeOverride ??
      getTrackForTheme(this.musicTheme === 'arcade' ? 'arcade_rock' : this.musicTheme, this.musicTrackIndex);
    const floorBoost = this.musicTheme === 'symphonic' ? Math.min(18, (this.symphonicFloor - 1) * 0.6) : 0;
    const effectiveBpm = track.bpm + floorBoost;
    const baseStepMs = (60 / effectiveBpm / 4) * 1000;
    const totalSteps = this.getTrackTotalSteps(track);
    const swing = Math.max(0, Math.min(0.24, track.swing ?? 0));
    const stepMs =
      swing > 0
        ? this.symphonicStep % 2 === 0
          ? baseStepMs * (1 + swing)
          : baseStepMs * (1 - swing)
        : baseStepMs;

    if (this.ctx && this.ctx.state === 'running') {
      this.playThemedTrackStep(track, this.symphonicStep, baseStepMs / 1000);
    }
    this.symphonicStep = (this.symphonicStep + 1) % totalSteps;
    if (this.symphonicStep === 0) {
      this.symphonicLoopCycles += 1;
      if (
        this.musicTheme === 'vectormon' &&
        this.vectormonTownScope !== null &&
        !this.bossThemeOverride &&
        !this.menuMusicLocked &&
        this.symphonicLoopCycles >= 2
      ) {
        const { start, end } = getVectormonTownTrackRange(this.vectormonTownScope);
        this.musicTrackIndex =
          this.musicTrackIndex < start || this.musicTrackIndex >= end
            ? start
            : start + ((this.musicTrackIndex - start + 1) % (end - start));
        this.symphonicLoopCycles = 0;
      } else if (
        (this.musicTheme === 'cyberpunk' ||
          this.musicTheme === 'dragon_ball' ||
          this.musicTheme === 'south_park') &&
        !this.bossThemeOverride &&
        !this.menuMusicLocked &&
        this.symphonicLoopCycles >= 2
      ) {
        const bank = getTracksForMusicTheme(this.musicTheme);
        if (bank.length > 1) {
          this.musicTrackIndex = this.pickRandomDifferentTrackIndex(bank.length, this.musicTrackIndex);
        }
        this.symphonicLoopCycles = 0;
      }
    }
    this.symphonicTimer = window.setTimeout(this.scheduleNextSymphonicStep, stepMs);
  };

  private playThemedTrackStep(track: ArcadeTrackDef, step: number, stepSec: number): void {
    const bus = this.ensureSymphonicBus();
    if (!this.ctx || !bus) return;
    const now = this.ctx.currentTime;

    const totalBars = Math.max(
      4,
      track.chordVoicings?.length ?? (track.melodyNotes ? Math.ceil(track.melodyNotes.length / 16) : 4),
    );
    const bar = Math.floor(step / 16) % totalBars;
    const stepInBar = step % 16;
    const profile = this.resolveVoiceProfile(track);
    const rootsList = track.rootProgression && track.rootProgression.length > 0 ? track.rootProgression : track.roots;
    const chordsList = track.chordVoicings && track.chordVoicings.length > 0 ? track.chordVoicings : track.chords;
    const root = rootsList[bar % rootsList.length];
    const chord = chordsList[bar % chordsList.length];
    const beatDuck = track.sidechain ? (stepInBar % 4 === 0 ? 0.62 : stepInBar % 4 === 1 ? 0.85 : 1.0) : 1.0;

    // 1. Mode-Specific Pad / Organ / Choir / Guitar Rhythm Bed
    if (stepInBar === 0 || (track.sidechain && stepInBar === 8)) {
      const padDur = stepSec * (track.sidechain ? 7.6 : 15.2);
      if (profile === 'cyberpunk_synth') {
        // Lush detuned Juno polysynth pad with warm analog filter sweep
        chord.slice(0, 3).forEach((freq, idx) => {
          if (!this.ctx) return;
          const pad = this.ctx.createOscillator();
          pad.type = 'sawtooth';
          pad.frequency.setValueAtTime(freq * 0.5, now);
          pad.detune.value = idx === 0 ? -11 : idx === 1 ? 0 : 11;
          const pf = this.ctx.createBiquadFilter();
          pf.type = 'lowpass';
          pf.frequency.setValueAtTime(520, now);
          pf.frequency.linearRampToValueAtTime(1750, now + Math.min(0.42, padDur * 0.35));
          pf.frequency.exponentialRampToValueAtTime(720, now + padDur);
          const pg = this.ctx.createGain();
          pg.gain.setValueAtTime(0.001, now);
          pg.gain.linearRampToValueAtTime(0.036, now + 0.08);
          pg.gain.exponentialRampToValueAtTime(0.001, now + padDur);
          pad.connect(pf);
          pf.connect(pg);
          pg.connect(bus);
          pad.start(now);
          pad.stop(now + padDur + 0.04);
        });
      } else if (profile === 'ironmouse_opera' || profile === 'vampire_baroque' || profile === 'dark_souls_organ') {
        // Cathedral pipe organ / gothic string ensemble pad
        chord.slice(0, 3).forEach((freq, idx) => {
          if (!this.ctx) return;
          const pad = this.ctx.createOscillator();
          pad.type = profile === 'dark_souls_organ' ? (idx === 0 ? 'sawtooth' : 'triangle') : idx % 2 === 0 ? 'triangle' : 'sine';
          pad.frequency.setValueAtTime(freq * (profile === 'dark_souls_organ' ? 0.5 : 1), now);
          pad.detune.value = idx === 0 ? -6 : 6;
          const pf = this.ctx.createBiquadFilter();
          pf.type = 'lowpass';
          pf.frequency.value = profile === 'dark_souls_organ' ? 1280 : 1850;
          const pg = this.ctx.createGain();
          pg.gain.setValueAtTime(0.001, now);
          pg.gain.linearRampToValueAtTime(profile === 'dark_souls_organ' ? 0.046 : 0.034, now + 0.1);
          pg.gain.exponentialRampToValueAtTime(0.001, now + padDur);
          pad.connect(pf);
          pf.connect(pg);
          pg.connect(bus);
          pad.start(now);
          pad.stop(now + padDur + 0.04);
        });
      } else if (profile === 'xbox_soundstorm') {
        // Gregorian fifths choir pad
        [root * 2, root * 3, root * 4].forEach((freq, idx) => {
          if (!this.ctx) return;
          const ch = this.ctx.createOscillator();
          ch.type = idx === 1 ? 'sawtooth' : 'triangle';
          ch.frequency.setValueAtTime(freq, now);
          ch.detune.value = (idx - 1) * 9;
          const formant = this.ctx.createBiquadFilter();
          formant.type = 'bandpass';
          formant.frequency.value = 680 + idx * 340;
          formant.Q.value = 2.0;
          const cg = this.ctx.createGain();
          cg.gain.setValueAtTime(0.001, now);
          cg.gain.linearRampToValueAtTime(0.042, now + 0.14);
          cg.gain.exponentialRampToValueAtTime(0.001, now + padDur);
          ch.connect(formant);
          formant.connect(cg);
          cg.connect(bus);
          ch.start(now);
          ch.stop(now + padDur + 0.04);
        });
      } else if (profile === 'ps1_spu' || profile === 'snes_spc700' || profile === 'dragon_ball_rock') {
        // Warm low-pass ADPCM / SPC700 string wash (or anthemic 1989 anime-rock synth-string bed)
        chord.slice(0, 3).forEach((freq, idx) => {
          if (!this.ctx) return;
          const str = this.ctx.createOscillator();
          str.type = profile === 'snes_spc700' ? 'triangle' : 'sawtooth';
          str.frequency.setValueAtTime(freq * 0.5, now);
          str.detune.value = idx === 0 ? -9 : idx === 1 ? 0 : 9;
          const lf = this.ctx.createBiquadFilter();
          lf.type = 'lowpass';
          lf.frequency.value = profile === 'snes_spc700' ? 1250 : profile === 'dragon_ball_rock' ? 1850 : 1650;
          const sg = this.ctx.createGain();
          sg.gain.setValueAtTime(0.001, now);
          sg.gain.linearRampToValueAtTime(profile === 'dragon_ball_rock' ? 0.028 : 0.032, now + 0.12);
          sg.gain.exponentialRampToValueAtTime(0.001, now + padDur);
          str.connect(lf);
          lf.connect(sg);
          sg.connect(bus);
          str.start(now);
          str.stop(now + padDur + 0.04);
        });
      }
    }

    // 1b. Heavy Guitar / Brass Stabs for Rock, Xbox, Dragon Ball, One Piece & Alt-Funk South Park
    if (
      (profile === 'xbox_soundstorm' || profile === 'dragon_ball_rock' || track.arpStyle === 'chug') &&
      (stepInBar % 4 === 0 || (profile === 'xbox_soundstorm' && stepInBar === 14))
    ) {
      this.playGuitarPowerChord(
        bus,
        now,
        root * 2,
        stepSec * (profile === 'xbox_soundstorm' ? 2.6 : 2.1),
        profile === 'xbox_soundstorm' ? 0.068 : 0.052,
        profile === 'xbox_soundstorm' ? 1220 : 1680,
      );
    }
    if (
      profile === 'south_park_folk' &&
      (track.drumStyle === 'industrial' || track.drumStyle === 'rock') &&
      (stepInBar === 0 || stepInBar === 6 || stepInBar === 12)
    ) {
      // Crunchy Primus-style alt-rock / funk-metal guitar stabs contrasting the banjo
      this.playGuitarPowerChord(bus, now, root * 2, stepSec * 1.45, 0.054, 1520);
    }
    if (
      (profile === 'one_piece_brass' && (stepInBar === 0 || stepInBar === 6 || stepInBar === 12)) ||
      (profile === 'dragon_ball_rock' &&
        (stepInBar === 0 || stepInBar === 6 || stepInBar === 12 || (bar % 4 === 3 && stepInBar === 14)))
    ) {
      // Bright heroic anime / adventure brass section hits
      chord.slice(0, 3).forEach((freq, idx) => {
        if (!this.ctx) return;
        const br = this.ctx.createOscillator();
        br.type = 'sawtooth';
        br.frequency.setValueAtTime(freq * (profile === 'dragon_ball_rock' ? 1.0 : 1.0), now);
        br.detune.value = (idx - 1) * 6;
        const bf = this.ctx.createBiquadFilter();
        bf.type = 'lowpass';
        bf.frequency.setValueAtTime(920, now);
        bf.frequency.exponentialRampToValueAtTime(profile === 'dragon_ball_rock' ? 2900 : 2400, now + 0.035);
        bf.frequency.exponentialRampToValueAtTime(1150, now + stepSec * 2.1);
        const bg = this.ctx.createGain();
        bg.gain.setValueAtTime(0.001, now);
        bg.gain.linearRampToValueAtTime(profile === 'dragon_ball_rock' ? 0.03 : 0.032, now + 0.014);
        bg.gain.exponentialRampToValueAtTime(0.001, now + stepSec * 2.3);
        br.connect(bf);
        bf.connect(bg);
        bg.connect(bus);
        br.start(now);
        br.stop(now + stepSec * 2.4);
      });
    }

    // 2. Mode-Specific Arpeggiator / Music Box / Harpsichord / Banjo / Shimmer
    const arpPattern =
      Array.isArray(track.arpPattern) && track.arpPattern.length > 0
        ? track.arpPattern
        : [0, 1, 2, 3];
    const arpIdx = arpPattern[stepInBar % arpPattern.length] % chord.length;
    const arpStyle = track.arpStyle;
    const arpFreq = chord[arpIdx] * (bar % 4 >= 2 && stepInBar % 4 === 3 && profile !== 'dark_souls_organ' ? 2 : 1);

    if (arpStyle === 'music_box' || (profile === 'ironmouse_opera' && !arpStyle)) {
      if (stepInBar % 2 === 0 || stepInBar === 15) {
        this.playMusicBoxNote(bus, now, arpFreq * 2, stepSec * 2.4, 0.056 * beatDuck);
      }
    } else if (arpStyle === 'shimmer_chorus' || (profile === 'cyberpunk_synth' && !arpStyle)) {
      // Bright nostalgic chorus synth-pop arp (signature Edgerunners sparkle!)
      const arp = this.ctx.createOscillator();
      arp.type = 'sawtooth';
      arp.frequency.setValueAtTime(arpFreq, now);
      arp.detune.value = stepInBar % 2 === 0 ? -9 : 9;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.value = 1750;
      hp.Q.value = 0.85;
      const ag = this.ctx.createGain();
      ag.gain.setValueAtTime(0.001, now);
      ag.gain.linearRampToValueAtTime(0.055 * beatDuck, now + 0.005);
      ag.gain.exponentialRampToValueAtTime(0.001, now + stepSec * 1.65);
      arp.connect(hp);
      hp.connect(ag);
      ag.connect(bus);
      arp.start(now);
      arp.stop(now + stepSec * 1.7);
    } else if (arpStyle === 'banjo' || profile === 'south_park_folk') {
      // Twangy 3-finger bluegrass banjo roll with crisp resonator body snap
      const banjo = this.ctx.createOscillator();
      banjo.type = 'sawtooth';
      banjo.frequency.setValueAtTime(arpFreq * 1.045, now);
      banjo.frequency.exponentialRampToValueAtTime(arpFreq, now + 0.018);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = stepInBar % 3 === 0 ? 1860 : 1620;
      bp.Q.value = 3.1;
      const bg = this.ctx.createGain();
      const rollAccent = stepInBar % 3 === 0 ? 0.084 : 0.064;
      bg.gain.setValueAtTime(0.001, now);
      bg.gain.linearRampToValueAtTime(rollAccent, now + 0.0025);
      bg.gain.exponentialRampToValueAtTime(0.001, now + stepSec * 1.08);
      banjo.connect(bp);
      bp.connect(bg);
      bg.connect(bus);
      banjo.start(now);
      banjo.stop(now + stepSec * 1.15);
    } else if (arpStyle === 'bell' || (profile === 'snes_spc700' && arpStyle !== 'fast_chip')) {
      if (stepInBar % 2 === 0) {
        this.playFmVoice(bus, now, arpFreq, stepSec * 2.2, 2.0, 1.4, 0.14, 0.044, 'sine');
      }
    } else if (arpStyle === 'harpsichord' || profile === 'vampire_baroque') {
      const harp = this.ctx.createOscillator();
      harp.type = 'sawtooth';
      harp.frequency.setValueAtTime(arpFreq, now);
      const hf = this.ctx.createBiquadFilter();
      hf.type = 'highpass';
      hf.frequency.value = 480;
      const hg = this.ctx.createGain();
      hg.gain.setValueAtTime(0.001, now);
      hg.gain.linearRampToValueAtTime(0.05, now + 0.002);
      hg.gain.exponentialRampToValueAtTime(0.001, now + stepSec * 1.25);
      harp.connect(hf);
      hf.connect(hg);
      hg.connect(bus);
      harp.start(now);
      harp.stop(now + stepSec * 1.3);
    } else if (arpStyle === 'sparkle') {
      this.playMusicBoxNote(bus, now, arpFreq * (stepInBar % 4 === 3 ? 2 : 1), stepSec * 1.45, 0.042 * beatDuck);
    } else if (arpStyle !== 'none') {
      const arp = this.ctx.createOscillator();
      arp.type = profile === 'nes_2a03' || arpStyle === 'psg_square' ? 'square' : stepInBar % 2 === 0 ? 'sawtooth' : 'triangle';
      arp.frequency.setValueAtTime(arpFreq, now);
      const af = this.ctx.createBiquadFilter();
      af.type = 'lowpass';
      af.frequency.value = profile === 'nes_2a03' ? 3600 : profile === 'snes_spc700' ? 1650 : 2200;
      const ag = this.ctx.createGain();
      ag.gain.setValueAtTime(0.001, now);
      ag.gain.linearRampToValueAtTime((profile === 'nes_2a03' ? 0.044 : 0.054) * beatDuck, now + 0.004);
      ag.gain.exponentialRampToValueAtTime(0.001, now + stepSec * (profile === 'nes_2a03' ? 0.92 : 1.25));
      arp.connect(af);
      af.connect(ag);
      ag.connect(bus);
      arp.start(now);
      arp.stop(now + stepSec * 1.3);
    }

    // 3. Mode-Specific Bassline (FM Slap, TB-303 Acid, Oom-Pah Tuba, NES Triangle, Sidechain Synth)
    const customBass = track.bassNotes && track.bassNotes.length > 0 ? track.bassNotes[step % track.bassNotes.length] : undefined;
    const playBassNow = customBass !== undefined ? customBass !== null && customBass >= 0 : stepInBar % 2 === 0;
    if (playBassNow) {
      const bassFreq =
        customBass !== undefined && customBass !== null && customBass >= 0
          ? midiToHz(customBass)
          : root * (stepInBar % 4 === 2 && profile !== 'dark_souls_organ' ? 2 : 1);

      if (profile === 'ym2612_fm') {
        // Authentic punchy metallic Genesis slap bass (2-op FM)
        this.playFmVoice(bus, now, bassFreq, stepSec * 1.65, 1.0, 3.6, 0.065, 0.16, 'sine');
      } else if (profile === 'matrix_acid') {
        // Resonant squelchy TB-303 acid filter envelope
        const acid = this.ctx.createOscillator();
        acid.type = 'sawtooth';
        acid.frequency.setValueAtTime(bassFreq, now);
        const af = this.ctx.createBiquadFilter();
        af.type = 'lowpass';
        af.Q.value = stepInBar % 4 === 2 ? 12.0 : 8.5;
        af.frequency.setValueAtTime(stepInBar % 3 === 0 ? 1850 : 980, now);
        af.frequency.exponentialRampToValueAtTime(140, now + stepSec * 1.65);
        const bg = this.ctx.createGain();
        bg.gain.setValueAtTime(0.14 * beatDuck, now);
        bg.gain.exponentialRampToValueAtTime(0.002, now + stepSec * 1.75);
        acid.connect(af);
        af.connect(bg);
        bg.connect(bus);
        acid.start(now);
        acid.stop(now + stepSec * 1.8);
      } else if (profile === 'south_park_folk' && customBass !== undefined) {
        // Percussive Primus-style slap/pop funk bass when track defines a custom bassline
        const isPop = stepInBar % 4 === 2 || stepInBar === 7 || stepInBar === 14;
        this.playFmVoice(
          bus,
          now,
          bassFreq,
          stepSec * (isPop ? 1.1 : 1.55),
          isPop ? 2.0 : 1.0,
          isPop ? 4.4 : 2.9,
          isPop ? 0.048 : 0.075,
          isPop ? 0.165 : 0.19,
          'triangle',
        );
      } else if (profile === 'south_park_folk') {
        // Bouncy oom-pah tuba bass
        const tuba = this.ctx.createOscillator();
        tuba.type = 'triangle';
        tuba.frequency.setValueAtTime(stepInBar % 4 === 0 ? root : root * 1.498, now);
        const bg = this.ctx.createGain();
        bg.gain.setValueAtTime(stepInBar % 4 === 0 ? 0.18 : 0.12, now);
        bg.gain.exponentialRampToValueAtTime(0.002, now + stepSec * 1.7);
        tuba.connect(bg);
        bg.connect(bus);
        tuba.start(now);
        tuba.stop(now + stepSec * 1.75);
      } else if (profile === 'nes_2a03') {
        // Pure crisp gated NES triangle bass
        const tri = this.ctx.createOscillator();
        tri.type = 'triangle';
        tri.frequency.setValueAtTime(bassFreq * 2, now);
        const bg = this.ctx.createGain();
        bg.gain.setValueAtTime(0.19, now);
        bg.gain.setValueAtTime(0.19, now + stepSec * 1.3);
        bg.gain.exponentialRampToValueAtTime(0.002, now + stepSec * 1.6);
        tri.connect(bg);
        bg.connect(bus);
        tri.start(now);
        tri.stop(now + stepSec * 1.65);
      } else {
        const bass = this.ctx.createOscillator();
        bass.type = track.bassWave;
        bass.frequency.setValueAtTime(bassFreq, now);
        const bf = this.ctx.createBiquadFilter();
        bf.type = 'lowpass';
        const bassStartCut =
          profile === 'dragon_ball_rock' ? 1050 : profile === 'cyberpunk_synth' ? 760 : 560;
        bf.frequency.setValueAtTime(bassStartCut, now);
        bf.frequency.exponentialRampToValueAtTime(150, now + stepSec * 1.75);
        const bg = this.ctx.createGain();
        bg.gain.setValueAtTime((profile === 'dragon_ball_rock' ? 0.165 : 0.15) * beatDuck, now);
        bg.gain.exponentialRampToValueAtTime(0.002, now + stepSec * 1.85);
        bass.connect(bf);
        bf.connect(bg);
        bg.connect(bus);
        bass.start(now);
        bass.stop(now + stepSec * 1.9);
      }
    }

    // 3b. Counter-Melody / Music Box Harmony Line (multi-bar arrangements)
    if (track.counterNotes && track.counterNotes.length > 0) {
      const cNote = track.counterNotes[step % track.counterNotes.length];
      if (cNote !== null && cNote >= 0) {
        this.playMusicBoxNote(bus, now, midiToHz(cNote), stepSec * 2.1, 0.036 * beatDuck);
      }
    }

    // 4. Lead Melody (Multi-Bar Legato MIDI Phrases when present, fallback to leadPattern)
    let leadFreq = -1;
    let leadDurSteps = 1.85;
    if (track.melodyNotes && track.melodyNotes.length > 0) {
      const mNote = track.melodyNotes[step % track.melodyNotes.length];
      if (mNote !== null && mNote >= 0) {
        leadFreq = Math.min(1980, midiToHz(mNote));
        leadDurSteps = this.countSustainSteps(track.melodyNotes, step) * 0.96 + 0.35;
      }
    } else {
      const leadPattern =
        Array.isArray(track.leadPattern) && track.leadPattern.length > 0
          ? track.leadPattern
          : [-1];
      const leadSlot = leadPattern[stepInBar % leadPattern.length];
      if (leadSlot >= 0) {
        const baseNote = chord[leadSlot % chord.length];
        leadFreq = Math.min(1480, baseNote * (track.hasVibratoVox ? 1.5 : 1.0));
      }
    }

    if (leadFreq > 0) {
      const dur = stepSec * leadDurSteps;
      if (profile === 'ym2612_fm') {
        // Punchy expressive Genesis FM brass/lead
        this.playFmVoice(bus, now, leadFreq, dur, 2.0, 1.85, 0.09, 0.095, 'sawtooth');
      } else if (profile === 'cyberpunk_synth') {
        // Emotional shimmering dual-oscillator synth-pop lead
        const l1 = this.ctx.createOscillator();
        const l2 = this.ctx.createOscillator();
        l1.type = 'sawtooth';
        l2.type = 'triangle';
        l1.frequency.setValueAtTime(leadFreq, now);
        l2.frequency.setValueAtTime(leadFreq, now);
        l1.detune.value = -7;
        l2.detune.value = 7;

        const vib = this.ctx.createOscillator();
        vib.frequency.value = 5.4;
        const vg = this.ctx.createGain();
        vg.gain.value = 11;
        vib.connect(vg);
        vg.connect(l1.detune);
        vg.connect(l2.detune);

        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(2900, now);
        lp.frequency.exponentialRampToValueAtTime(1450, now + dur);
        const lg = this.ctx.createGain();
        lg.gain.setValueAtTime(0.001, now);
        lg.gain.linearRampToValueAtTime(0.078, now + 0.018);
        lg.gain.exponentialRampToValueAtTime(0.002, now + dur);
        l1.connect(lp);
        l2.connect(lp);
        lp.connect(lg);
        lg.connect(bus);
        l1.start(now);
        l2.start(now);
        vib.start(now);
        l1.stop(now + dur + 0.04);
        l2.stop(now + dur + 0.04);
        vib.stop(now + dur + 0.04);
      } else if (profile === 'ironmouse_opera' || track.hasVibratoVox) {
        // Soaring operatic soprano vibrato with harmonic formant
        const lead = this.ctx.createOscillator();
        lead.type = track.leadWave;
        lead.frequency.setValueAtTime(leadFreq, now);
        const harm = this.ctx.createOscillator();
        harm.type = 'sine';
        harm.frequency.setValueAtTime(Math.min(2640, leadFreq * 2), now);
        const vib = this.ctx.createOscillator();
        vib.frequency.value = profile === 'ironmouse_opera' ? 6.4 : 5.8;
        const vibGain = this.ctx.createGain();
        vibGain.gain.value = profile === 'ironmouse_opera' ? 19 : 14;
        vib.connect(vibGain);
        vibGain.connect(lead.detune);
        vibGain.connect(harm.detune);

        const formant = this.ctx.createBiquadFilter();
        formant.type = 'bandpass';
        formant.frequency.value = profile === 'ironmouse_opera' ? 1560 : 1280;
        formant.Q.value = 1.6;
        const lg = this.ctx.createGain();
        lg.gain.setValueAtTime(0.001, now);
        lg.gain.linearRampToValueAtTime(0.105, now + 0.022);
        lg.gain.exponentialRampToValueAtTime(0.002, now + dur);
        lead.connect(formant);
        harm.connect(formant);
        formant.connect(lg);
        lg.connect(bus);
        lead.start(now);
        harm.start(now);
        vib.start(now);
        lead.stop(now + dur + 0.04);
        harm.stop(now + dur + 0.04);
        vib.stop(now + dur + 0.04);
      } else if (profile === 'dragon_ball_rock') {
        // Soaring dual-oscillator overdriven anime-rock guitar/tenor lead with vibrato
        const lead1 = this.ctx.createOscillator();
        const lead2 = this.ctx.createOscillator();
        lead1.type = 'sawtooth';
        lead2.type = track.leadWave === 'square' ? 'square' : 'sawtooth';
        lead1.frequency.setValueAtTime(leadFreq, now);
        lead2.frequency.setValueAtTime(leadFreq, now);
        lead1.detune.value = -5;
        lead2.detune.value = 5;
        const vib = this.ctx.createOscillator();
        vib.frequency.value = 5.6;
        const vg = this.ctx.createGain();
        vg.gain.value = 11;
        vib.connect(vg);
        vg.connect(lead1.detune);
        vg.connect(lead2.detune);

        const shaper = this.ctx.createWaveShaper();
        shaper.curve = this.getDriveCurve();
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.setValueAtTime(2850, now);
        lp.frequency.exponentialRampToValueAtTime(1750, now + dur);
        const lg = this.ctx.createGain();
        lg.gain.setValueAtTime(0.001, now);
        lg.gain.linearRampToValueAtTime(0.068, now + 0.01);
        lg.gain.exponentialRampToValueAtTime(0.002, now + dur);
        lead1.connect(shaper);
        lead2.connect(shaper);
        shaper.connect(lp);
        lp.connect(lg);
        lg.connect(bus);
        lead1.start(now);
        lead2.start(now);
        vib.start(now);
        lead1.stop(now + dur + 0.04);
        lead2.stop(now + dur + 0.04);
        vib.stop(now + dur + 0.04);
      } else if (profile === 'south_park_folk' && track.drumStyle === 'industrial') {
        // Quirky nasal twang lead (Primus carnival guitar/banjo hook)
        const tw = this.ctx.createOscillator();
        tw.type = 'sawtooth';
        tw.frequency.setValueAtTime(leadFreq * 1.03, now);
        tw.frequency.exponentialRampToValueAtTime(leadFreq, now + 0.02);
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1480;
        bp.Q.value = 2.2;
        const lg = this.ctx.createGain();
        lg.gain.setValueAtTime(0.001, now);
        lg.gain.linearRampToValueAtTime(0.115, now + 0.006);
        lg.gain.exponentialRampToValueAtTime(0.002, now + dur);
        tw.connect(bp);
        bp.connect(lg);
        lg.connect(bus);
        tw.start(now);
        tw.stop(now + dur + 0.03);
      } else if (profile === 'snes_spc700') {
        // Warm cozy SPC700 flute/ocarina tone
        const lead = this.ctx.createOscillator();
        lead.type = 'triangle';
        lead.frequency.setValueAtTime(leadFreq, now);
        const vib = this.ctx.createOscillator();
        vib.frequency.value = 5.0;
        const vg = this.ctx.createGain();
        vg.gain.value = 9;
        vib.connect(vg);
        vg.connect(lead.detune);
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = 1850;
        const lg = this.ctx.createGain();
        lg.gain.setValueAtTime(0.001, now);
        lg.gain.linearRampToValueAtTime(0.095, now + 0.025);
        lg.gain.exponentialRampToValueAtTime(0.002, now + dur);
        lead.connect(lp);
        lp.connect(lg);
        lg.connect(bus);
        lead.start(now);
        vib.start(now);
        lead.stop(now + dur + 0.04);
        vib.stop(now + dur + 0.04);
      } else {
        const lead = this.ctx.createOscillator();
        lead.type = profile === 'nes_2a03' ? 'square' : track.leadWave;
        lead.frequency.setValueAtTime(leadFreq, now);
        const lp = this.ctx.createBiquadFilter();
        lp.type = 'lowpass';
        lp.frequency.value = profile === 'nes_2a03' ? 4200 : 2800;
        const lg = this.ctx.createGain();
        lg.gain.setValueAtTime(0.001, now);
        lg.gain.linearRampToValueAtTime(profile === 'nes_2a03' ? 0.068 : 0.085, now + 0.012);
        lg.gain.exponentialRampToValueAtTime(0.002, now + dur);
        lead.connect(lp);
        lp.connect(lg);
        lg.connect(bus);
        lead.start(now);
        lead.stop(now + dur + 0.03);
      }
    }

    // 5. Mode-Specific Drum Kit + Bar-4/8 Fill
    const isPhraseEndBar = (bar + 1) % 4 === 0;
    const drumMask =
      track.drumPattern && track.drumPattern.length > 0
        ? track.drumPattern[stepInBar % track.drumPattern.length]
        : ((track.drumStyle === 'breakbeat'
            ? stepInBar === 0 || stepInBar === 6 || stepInBar === 10
            : track.drumStyle === 'industrial'
              ? stepInBar % 4 === 0
              : stepInBar === 0 || stepInBar === 6 || stepInBar === 8 || stepInBar === 10)
            ? 1
            : 0) |
          ((track.drumStyle === 'breakbeat'
            ? stepInBar === 4 || stepInBar === 12 || stepInBar === 15
            : stepInBar === 4 || stepInBar === 12)
            ? 2
            : 0) |
          (stepInBar % 2 === 1 ? 4 : 0);

    const isKick = Boolean(drumMask & 1);
    const isSnare = Boolean(drumMask & 2) || (isPhraseEndBar && stepInBar === 15);
    const isHat = Boolean(drumMask & 4);
    const isAccent = Boolean(drumMask & 8);

    if (isKick) {
      const kick = this.ctx.createOscillator();
      kick.type = profile === 'ym2612_fm' ? 'triangle' : 'sine';
      kick.frequency.setValueAtTime(profile === 'xbox_soundstorm' ? 128 : profile === 'ym2612_fm' ? 175 : 148, now);
      kick.frequency.exponentialRampToValueAtTime(profile === 'xbox_soundstorm' ? 36 : 42, now + (profile === 'xbox_soundstorm' ? 0.16 : 0.12));
      const kg = this.ctx.createGain();
      kg.gain.setValueAtTime(profile === 'snes_spc700' ? 0.18 : 0.24, now);
      kg.gain.exponentialRampToValueAtTime(0.001, now + (profile === 'xbox_soundstorm' ? 0.19 : 0.14));
      kick.connect(kg);
      kg.connect(bus);
      kick.start(now);
      kick.stop(now + 0.2);
      if (stepInBar === 0 || stepInBar === 8) {
        this.triggerVisualPulse(0.42);
      }
    }

    if (isSnare && this.noiseBuffer) {
      const sn = this.ctx.createBufferSource();
      sn.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value =
        profile === 'cyberpunk_synth'
          ? 1450
          : profile === 'ym2612_fm'
            ? 2750
            : profile === 'south_park_folk'
              ? 1850
              : 2150;
      bp.Q.value = profile === 'ym2612_fm' ? 1.8 : 0.9;
      const snDur = profile === 'cyberpunk_synth' ? 0.17 : 0.1;
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(profile === 'cyberpunk_synth' ? 0.14 : 0.12, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + snDur);
      sn.connect(bp);
      bp.connect(sg);
      sg.connect(bus);
      sn.start(now);
      sn.stop(now + snDur + 0.02);
    }

    if (isHat && this.noiseBuffer) {
      const hat = this.ctx.createBufferSource();
      hat.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = profile === 'south_park_folk' ? 5200 : profile === 'nes_2a03' ? 7600 : 6400;
      const htg = this.ctx.createGain();
      htg.gain.setValueAtTime(profile === 'south_park_folk' ? 0.05 : 0.038, now);
      htg.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
      hat.connect(hp);
      hp.connect(htg);
      htg.connect(bus);
      hat.start(now);
      hat.stop(now + 0.04);
    }

    if (isAccent) {
      if (profile === 'xbox_soundstorm' || profile === 'one_piece_brass' || profile === 'dark_souls_organ') {
        // Booming cinematic taiko / timpani hit
        const tom = this.ctx.createOscillator();
        tom.type = 'sine';
        tom.frequency.setValueAtTime(118, now);
        tom.frequency.exponentialRampToValueAtTime(52, now + 0.18);
        const tg = this.ctx.createGain();
        tg.gain.setValueAtTime(0.16, now);
        tg.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        tom.connect(tg);
        tg.connect(bus);
        tom.start(now);
        tom.stop(now + 0.24);
      } else if (profile === 'dragon_ball_rock' && this.noiseBuffer) {
        // Bright open-hat / crash splash driving anime-rock chorus hooks
        const cr = this.ctx.createBufferSource();
        cr.buffer = this.noiseBuffer;
        const hp = this.ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 5400;
        const cg = this.ctx.createGain();
        cg.gain.setValueAtTime(0.075, now);
        cg.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        cr.connect(hp);
        hp.connect(cg);
        cg.connect(bus);
        cr.start(now);
        cr.stop(now + 0.26);
      } else if (profile === 'south_park_folk') {
        if (track.drumStyle === 'industrial') {
          // Quirky mountain cowbell / woodblock pop
          this.playFmVoice(bus, now, 560, 0.09, 1.48, 0.9, 0.05, 0.065, 'square');
        } else {
          // Sleigh-bell shimmer
          this.playMusicBoxNote(bus, now, 2637, 0.08, 0.026);
        }
      }
    }
  }

  public playWhoosh(pitch = 1, intensity = 0.25): void {
    this.triggerVisualPulse(0.28);
    if (this.muted || !this.ctx || !this.master || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 2.2;
    filter.frequency.setValueAtTime(520 * pitch, now);
    filter.frequency.exponentialRampToValueAtTime(160 * pitch, now + 0.14);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(intensity, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now);
    src.stop(now + 0.16);
  }

  public playImpact(heavy = false, crit = false): void {
    this.triggerVisualPulse(heavy ? 0.92 : crit ? 0.8 : 0.56);
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;

    // Punchy sub-thump
    const osc = this.ctx.createOscillator();
    osc.type = heavy ? 'triangle' : 'sine';
    const startFreq = heavy ? 175 : 220;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + (heavy ? 0.19 : 0.11));

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.72 : 0.48, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.21 : 0.12));

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.22);

    // Crisp transient crack
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const hp = this.ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = heavy ? 900 : 1400;

      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(heavy ? 0.36 : 0.24, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

      noise.connect(hp);
      hp.connect(ng);
      ng.connect(this.master);
      noise.start(now);
      noise.stop(now + 0.08);
    }

    if (crit) {
      const ring = this.ctx.createOscillator();
      ring.type = 'sawtooth';
      ring.frequency.setValueAtTime(880, now);
      ring.frequency.exponentialRampToValueAtTime(1320, now + 0.09);

      const rg = this.ctx.createGain();
      rg.gain.setValueAtTime(0.16, now);
      rg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

      ring.connect(rg);
      rg.connect(this.master);
      ring.start(now);
      ring.stop(now + 0.15);
    }
  }

  public playParry(): void {
    this.triggerVisualPulse(0.85);
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const freqs = [980, 1470, 2210];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.master) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.06, now + 0.24);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.24 / (idx + 1), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.3);
    });
  }

  public playBlock(): void {
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.09);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 720;

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.25, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playJump(isDouble = false): void {
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(isDouble ? 290 : 190, now);
    osc.frequency.exponentialRampToValueAtTime(isDouble ? 540 : 370, now + 0.09);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);

    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  public playDash(): void {
    this.playWhoosh(1.45, 0.32);
  }

  public playLand(): void {
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(45, now + 0.065);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  public playSpecial(): void {
    this.triggerVisualPulse(1.25);
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const notes = [220, 330, 440, 660];
    notes.forEach((n, i) => {
      if (!this.ctx || !this.master) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n, now + i * 0.03);
      osc.frequency.exponentialRampToValueAtTime(n * 1.5, now + 0.35);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(2200, now);
      filter.frequency.exponentialRampToValueAtTime(420, now + 0.4);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.13, now + i * 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.master);
      osc.start(now + i * 0.03);
      osc.stop(now + 0.44);
    });
    this.playImpact(true, true);
  }

  public playGunshot(kind: RangedWeaponId): void {
    const pulseAmt =
      kind === 'railgun' || kind === 'plasma_cannon'
        ? 0.92
        : kind === 'fast_shotgun'
          ? 0.78
          : kind === 'dual_handguns' || kind === 'beam_laser'
            ? 0.48
            : 0.34;
    this.triggerVisualPulse(pulseAmt);
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    osc.type =
      kind === 'railgun' || kind === 'beam_laser'
        ? 'sawtooth'
        : kind === 'plasma_cannon'
          ? 'sine'
          : kind === 'fast_shotgun'
            ? 'sawtooth'
            : kind === 'machine_gun' || kind === 'shuriken_fan'
              ? 'square'
              : 'triangle';
    const startF =
      kind === 'railgun'
        ? 1350
        : kind === 'beam_laser'
          ? 1080
          : kind === 'plasma_cannon'
            ? 320
            : kind === 'shuriken_fan'
              ? 780
              : kind === 'flamethrower'
                ? 210
                : kind === 'fast_shotgun'
                  ? 280
                  : kind === 'machine_gun'
                    ? 420
                    : 540;
    const endF =
      kind === 'railgun' ? 180 : kind === 'beam_laser' ? 320 : kind === 'shuriken_fan' ? 420 : 65;
    const dur =
      kind === 'railgun'
        ? 0.19
        : kind === 'plasma_cannon'
          ? 0.18
          : kind === 'fast_shotgun'
            ? 0.14
            : kind === 'flamethrower'
              ? 0.085
              : kind === 'machine_gun'
                ? 0.06
                : 0.095;
    osc.frequency.setValueAtTime(startF, now);
    osc.frequency.exponentialRampToValueAtTime(endF, now + dur);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(
      kind === 'railgun' || kind === 'fast_shotgun' || kind === 'plasma_cannon'
        ? 0.38
        : kind === 'flamethrower'
          ? 0.16
          : kind === 'machine_gun'
            ? 0.2
            : 0.26,
      now,
    );
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + dur + 0.01);

    if (this.noiseBuffer) {
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = kind === 'flamethrower' ? 'lowpass' : 'bandpass';
      bp.frequency.value =
        kind === 'flamethrower'
          ? 680
          : kind === 'railgun'
            ? 2600
            : kind === 'fast_shotgun'
              ? 1100
              : kind === 'machine_gun'
                ? 2100
                : 1750;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(
        kind === 'fast_shotgun' || kind === 'flamethrower' ? 0.32 : 0.18,
        now,
      );
      ng.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.9);
      nSrc.connect(bp);
      bp.connect(ng);
      ng.connect(this.master);
      nSrc.start(now);
      nSrc.stop(now + dur);
    }
  }

  public playPickup(type: PickupType): void {
    this.triggerVisualPulse(0.45);
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const seqMap: Record<PickupType, number[]> = {
      heal: [523.25, 659.25, 783.99],
      maxhp: [440, 554.37, 659.25, 880],
      dmg: [587.33, 739.99, 987.77],
      armor: [392, 523.25, 659.25],
      xp: [783.99, 987.77],
    };
    const notes = seqMap[type];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.master) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(freq, t);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);

      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }

  public playStageClear(): void {
    this.triggerVisualPulse(1.1);
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const chord = [440, 554.37, 659.25, 880, 1108.73];
    chord.forEach((freq, i) => {
      if (!this.ctx || !this.master) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.19, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);

      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  public playLevelUp(): void {
    this.triggerVisualPulse(1.0);
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, i) => {
      if (!this.ctx || !this.master) return;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(freq, t);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);

      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playWaveTransition(isBossOrStage: boolean): void {
    this.triggerVisualPulse(isBossOrStage ? 1.25 : 0.95);
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const arp = isBossOrStage
      ? [293.66, 369.99, 440, 587.33, 880]
      : [392, 493.88, 587.33, 783.99];
    arp.forEach((freq, i) => {
      if (!this.ctx || !this.master) return;
      const osc = this.ctx.createOscillator();
      osc.type = i === arp.length - 1 ? 'sawtooth' : 'triangle';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.03, t + 0.28);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 2600;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.32);

      osc.connect(filter);
      filter.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.34);
    });
  }

  public playSlotTick(): void {
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(760 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.035);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.038);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playJackpotFanfare(tier: 'bonus' | 'mega' | 'jackpot'): void {
    this.triggerVisualPulse(tier === 'jackpot' ? 1.4 : 1.1);
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const notes =
      tier === 'jackpot'
        ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093.0]
        : tier === 'mega'
          ? [440, 554.37, 659.25, 880, 1108.73, 1318.5]
          : [523.25, 659.25, 783.99, 1046.5];

    notes.forEach((freq, i) => {
      if (!this.ctx || !this.master) return;
      const t = now + i * 0.055;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      const bell = this.ctx.createOscillator();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(freq * 2, t);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);

      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.11, t);
      bg.gain.exponentialRampToValueAtTime(0.001, t + 0.35);

      osc.connect(g);
      bell.connect(bg);
      g.connect(this.master);
      bg.connect(this.master);
      osc.start(t);
      bell.start(t);
      osc.stop(t + 0.47);
      bell.stop(t + 0.37);
    });
  }

  public playZap(): void {
    this.triggerVisualPulse(0.45);
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.11);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);

    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playSoulsParry(): void {
    this.triggerVisualPulse(1.1);
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    [320, 480, 960, 1440].forEach((freq, idx) => {
      if (!this.ctx || !this.master) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.96, now + 0.55);

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(idx === 0 ? 0.28 : 0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.58);

      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.6);
    });
  }

  public playSoulsRiposte(): void {
    this.triggerVisualPulse(1.35);
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(135, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.42);
    const sg = this.ctx.createGain();
    sg.gain.setValueAtTime(0.42, now);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
    sub.connect(sg);
    sg.connect(this.master);
    sub.start(now);
    sub.stop(now + 0.46);

    const ring = this.ctx.createOscillator();
    ring.type = 'sawtooth';
    ring.frequency.setValueAtTime(740, now);
    ring.frequency.exponentialRampToValueAtTime(190, now + 0.25);
    const rg = this.ctx.createGain();
    rg.gain.setValueAtTime(0.22, now);
    rg.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    ring.connect(rg);
    rg.connect(this.master);
    ring.start(now);
    ring.stop(now + 0.3);
  }

  public playFlaskDrink(): void {
    this.triggerVisualPulse(0.65);
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    [392, 523.25, 659.25, 783.99].forEach((freq, i) => {
      if (!this.ctx || !this.master) return;
      const t = now + i * 0.07;
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.37);
    });
  }

  public playTransformationAwaken(tier: number): void {
    this.triggerVisualPulse(1.4);
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;

    // Dramatic sub-bass sky-beam rumble
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(92, now);
    sub.frequency.exponentialRampToValueAtTime(42, now + 1.45);
    const subG = this.ctx.createGain();
    subG.gain.setValueAtTime(0.001, now);
    subG.gain.linearRampToValueAtTime(0.36, now + 0.12);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 1.55);
    sub.connect(subG);
    subG.connect(this.master);
    sub.start(now);
    sub.stop(now + 1.6);

    // Rising power-up aura sweep
    const sweep = this.ctx.createOscillator();
    sweep.type = 'sawtooth';
    sweep.frequency.setValueAtTime(140, now);
    sweep.frequency.exponentialRampToValueAtTime(580 + tier * 65, now + 1.15);

    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(550, now);
    f.frequency.exponentialRampToValueAtTime(4800, now + 1.05);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.4);

    sweep.connect(f);
    f.connect(g);
    g.connect(this.master);
    sweep.start(now);
    sweep.stop(now + 1.45);

    const chord = [440, 659.25, 880, 1108.73, 1318.5];
    chord.forEach((freq, idx) => {
      if (!this.ctx || !this.master) return;
      const t = now + 0.25 + idx * 0.08;
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, t);
      const og = this.ctx.createGain();
      og.gain.setValueAtTime(0.15, t);
      og.gain.exponentialRampToValueAtTime(0.001, t + 1.05);
      o.connect(og);
      og.connect(this.master);
      o.start(t);
      o.stop(t + 1.1);
    });
  }

  public playBossEntrance(): void {
    this.triggerVisualPulse(1.4);
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;

    const drop = this.ctx.createOscillator();
    drop.type = 'sawtooth';
    drop.frequency.setValueAtTime(195, now);
    drop.frequency.exponentialRampToValueAtTime(48, now + 1.1);
    const df = this.ctx.createBiquadFilter();
    df.type = 'lowpass';
    df.frequency.setValueAtTime(980, now);
    df.frequency.exponentialRampToValueAtTime(190, now + 1.1);
    const dg = this.ctx.createGain();
    dg.gain.setValueAtTime(0.32, now);
    dg.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
    drop.connect(df);
    df.connect(dg);
    dg.connect(this.master);
    drop.start(now);
    drop.stop(now + 1.3);

    const brass = [220, 277.18, 329.63, 440, 659.25];
    brass.forEach((freq, idx) => {
      if (!this.ctx || !this.master) return;
      const t = now + 0.18 + idx * 0.09;
      const osc = this.ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'lowpass';
      filt.frequency.value = 1800;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
      osc.connect(filt);
      filt.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 1.0);
    });
  }

  public playShieldDeflect(): void {
    this.triggerVisualPulse(0.35);
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    [1320, 1980].forEach((freq, i) => {
      if (!this.ctx || !this.master) return;
      const osc = this.ctx.createOscillator();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.15, now + 0.09);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.12, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now);
      osc.stop(now + 0.12);
    });
  }

  public playSouthParkHit(heavy = false, crit = false): void {
    this.triggerVisualPulse(heavy ? 0.78 : 0.45);
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;

    // Cartoon comic slapstick pop + boing
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(heavy ? 320 : 440, now);
    osc.frequency.exponentialRampToValueAtTime(heavy ? 120 : 210, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(crit ? 680 : 340, now + 0.14);

    const g = this.ctx.createGain();
    g.gain.setValueAtTime(heavy ? 0.42 : 0.3, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.17);

    if (this.noiseBuffer) {
      const slap = this.ctx.createBufferSource();
      slap.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1650;
      const sg = this.ctx.createGain();
      sg.gain.setValueAtTime(0.28, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
      slap.connect(bp);
      bp.connect(sg);
      sg.connect(this.master);
      slap.start(now);
      slap.stop(now + 0.07);
    }
  }

  public playKennyMuffle(): void {
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    [220, 265, 210].forEach((freq, idx) => {
      if (!this.ctx || !this.master) return;
      const t = now + idx * 0.075;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 420;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.16, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.065);
      osc.connect(lp);
      lp.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.07);
    });
  }

  public playSymphonicVictory(): void {
    this.triggerVisualPulse(1.4);
    if (this.muted || !this.ctx || !this.master) return;
    const now = this.ctx.currentTime;
    const fanfare = [293.66, 369.99, 440, 587.33, 739.99, 880];
    fanfare.forEach((freq, i) => {
      if (!this.ctx || !this.master) return;
      const t = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.22, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 1.15);
    });
  }
}
