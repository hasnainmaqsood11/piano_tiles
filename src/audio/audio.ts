import type { Settings } from '../utils/settings';
import { ownPlayer } from './ownTrack';
import { renderPiano, SAMPLE_RATE } from './synth';
import { SONGS, type Song } from './songs';

/** Four bars of an original progression for the menus: Am9, Fmaj7, C, G6. */
const MENU_CHORDS = [
  [45, 60, 64, 67, 71], [41, 57, 60, 64, 67], [48, 60, 64, 67, 74], [43, 59, 62, 64, 71],
];
const MENU_ARP = [1, 3, 2, 4, 3, 2, 4, 3];

type MusicMode = 'off' | 'menu' | 'game';

class AudioEngine {
  private ctx: AudioContext | null = null;
  private effects!: GainNode;
  private music!: GainNode;
  private samples = new Map<number, Float32Array<ArrayBuffer>>();
  private buffers = new Map<number, AudioBuffer>();
  private hat: AudioBuffer | null = null;
  private settings: Settings | null = null;
  private suspended = false;

  private mode: MusicMode = 'off';
  private timer: number | undefined;
  private nextStep = 0;
  private step = 0;
  private tempo = 92;
  private song: Song = SONGS[0];
  private noteIndex = 0;
  /** The player's own file is playing, so the game keeps its piano out of the way. */
  private own = false;
  private previewTimer: number | undefined;
  private previewEnd: (() => void) | null = null;

  /** Computes every note the game uses, reporting real progress to the splash screen. */
  async prepare(onProgress: (ratio: number) => void): Promise<void> {
    const wanted = new Set<number>(MENU_CHORDS.flat());
    for (const s of SONGS) {
      s.notes.forEach((n) => wanted.add(n));
      [s.root, s.root + 7, s.root + 12].forEach((n) => wanted.add(n));
    }
    [72, 74, 76, 79, 81, 84, 86, 88, 91].forEach((n) => wanted.add(n));
    const list = [...wanted].filter((n) => !this.samples.has(n));
    let sliceStart = performance.now();
    for (let i = 0; i < list.length; i++) {
      this.samples.set(list[i], renderPiano(list[i]));
      if (performance.now() - sliceStart > 8 || i === list.length - 1) {
        onProgress((i + 1) / list.length);
        await new Promise((r) => setTimeout(r));
        sliceStart = performance.now();
      }
    }
    onProgress(1);
  }

  /**
   * Browsers and WebViews only allow sound after a gesture, so the context is
   * created by the first tap or key press rather than at startup.
   */
  unlock = (): void => {
    if (this.suspended || this.ctx?.state === 'running') return;
    // On touch screens only lifting the finger counts as a gesture, not the press.
    if (navigator.userActivation && !navigator.userActivation.isActive) return;
    if (!this.ctx) {
      try {
        this.ctx = new AudioContext({ latencyHint: 'interactive' });
      } catch {
        return; // No audio device: the game plays on in silence.
      }
      const limiter = this.ctx.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.ratio.value = 8;
      limiter.attack.value = 0.002;
      limiter.release.value = 0.18;
      limiter.connect(this.ctx.destination);
      this.effects = this.ctx.createGain();
      this.music = this.ctx.createGain();
      this.effects.connect(limiter);
      this.music.connect(limiter);
      this.applySettings();
      this.startClock();
    }
    if (this.ctx.state !== 'running') void this.ctx.resume().catch(() => {});
  };

  configure(settings: Settings): void {
    this.settings = settings;
    this.applySettings();
  }

  private applySettings(): void {
    if (!this.settings) return;
    const s = this.settings;
    ownPlayer.volume = s.music ? s.musicVolume : 0;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.effects.gain.setTargetAtTime(s.sound ? s.soundVolume : 0, t, 0.02);
    this.music.gain.setTargetAtTime(s.music ? s.musicVolume : 0, t, 0.08);
  }

  /** App in the background: stop the audio thread as well as the sound. */
  setSuspended(suspended: boolean): void {
    this.suspended = suspended;
    if (suspended) {
      this.stopPreview();
      ownPlayer.pause();
    }
    if (!this.ctx) return;
    if (suspended) void this.ctx.suspend().catch(() => {});
    else {
      this.nextStep = 0;
      void this.ctx.resume().catch(() => {});
    }
  }

  /** Leaving the game: silence everything at once and stop the scheduler. */
  shutdown(): void {
    this.stopPreview();
    ownPlayer.pause();
    this.own = false;
    window.clearInterval(this.timer);
    this.timer = undefined;
    this.mode = 'off';
    this.suspended = false;
    const ctx = this.ctx;
    this.ctx = null;
    void ctx?.close().catch(() => {});
  }

  // ---- notes ---------------------------------------------------------------

  private buffer(midi: number): AudioBuffer {
    let b = this.buffers.get(midi);
    if (!b) {
      let data = this.samples.get(midi);
      if (!data) this.samples.set(midi, (data = renderPiano(midi)));
      b = this.ctx!.createBuffer(1, data.length, SAMPLE_RATE);
      b.copyToChannel(data, 0);
      this.buffers.set(midi, b);
    }
    return b;
  }

  private play(midi: number, volume: number, out: GainNode, when = 0, pan = 0): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state === 'closed') return;
    const src = ctx.createBufferSource();
    src.buffer = this.buffer(midi);
    const gain = ctx.createGain();
    gain.gain.value = volume;
    const panner = ctx.createStereoPanner();
    panner.pan.value = pan;
    src.connect(gain).connect(panner).connect(out);
    src.onended = () => panner.disconnect();
    src.start(when);
  }

  startSong(song: Song, own = false): void {
    this.stopPreview();
    this.song = song;
    this.own = own;
    this.noteIndex = 0;
    if (own) ownPlayer.currentTime = 0;
  }

  // ---- previews ------------------------------------------------------------

  /** Plays a taste of a song on the Songs page. `onEnd` runs however it stops. */
  preview(song: Song | 'own', onEnd: () => void): void {
    this.stopPreview();
    this.setMusic('off');
    this.previewEnd = onEnd;
    if (song === 'own') {
      ownPlayer.currentTime = 0;
      void ownPlayer.play().catch(() => this.stopPreview());
      this.previewTimer = window.setTimeout(() => this.stopPreview(), 20_000);
      return;
    }
    let i = 0;
    const next = () => {
      if (i >= 32) {
        this.stopPreview();
        return;
      }
      if (i % 8 === 0) this.play(song.root, 0.3, this.effects);
      this.play(song.notes[i % song.notes.length], 0.6, this.effects);
      i++;
      this.previewTimer = window.setTimeout(next, 300);
    };
    next();
  }

  stopPreview(): void {
    if (!this.previewEnd) return;
    window.clearTimeout(this.previewTimer);
    ownPlayer.pause();
    const end = this.previewEnd;
    this.previewEnd = null;
    this.setMusic('menu');
    end();
  }

  /** The next note of the melody, placed where the tile was. */
  tile(lane: number, long: boolean): void {
    if (this.own) {
      this.tick(this.ctx?.currentTime ?? 0, this.effects, 0.5);
      return;
    }
    const midi = this.song.notes[this.noteIndex++ % this.song.notes.length];
    const pan = (lane - 1.5) * 0.28;
    this.play(midi, 0.72, this.effects, 0, pan);
    if (long) this.play(midi - 12 < 36 ? midi : midi - 12, 0.32, this.effects, 0, pan);
  }

  holdComplete(): void {
    if (this.own) return;
    const t = this.ctx?.currentTime ?? 0;
    this.play(this.song.root + 24, 0.22, this.effects, t);
    this.play(this.song.root + 31, 0.2, this.effects, t + 0.05);
  }

  bonus(): void {
    const t = this.ctx?.currentTime ?? 0;
    [79, 84, 91].forEach((n, i) => this.play(n, 0.32, this.effects, t + i * 0.06));
  }

  surge(): void {
    this.sweep(220, 880, 0.35, 0.12, 'triangle');
  }

  /** A menu key. Each button has its own note, so the menu itself is playable. */
  button(index = 0): void {
    this.play([72, 74, 76, 79, 81, 84, 86, 88][index % 8], 0.3, this.effects);
  }

  mistake(): void {
    this.sweep(180, 90, 0.18, 0.2, 'sawtooth');
  }

  gameOver(): void {
    const t = this.ctx?.currentTime ?? 0;
    this.sweep(160, 50, 0.6, 0.24, 'sawtooth');
    const r = this.song.root;
    // A low cluster, as if a hand fell on the keys.
    [r, r + 1, r + 12, r + 13].forEach((n) => this.play(n, 0.4, this.effects, t));
  }

  success(): void {
    const t = this.ctx?.currentTime ?? 0;
    [72, 76, 79, 84, 88].forEach((n, i) => this.play(n, 0.42, this.effects, t + i * 0.09, -0.4 + i * 0.2));
  }

  countdown(last: boolean): void {
    this.play(last ? 84 : 72, 0.35, this.effects);
  }

  private sweep(from: number, to: number, seconds: number, volume: number, type: OscillatorType): void {
    const ctx = this.ctx;
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + seconds);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
    osc.connect(filter).connect(gain).connect(this.effects);
    osc.onended = () => gain.disconnect();
    osc.start(t);
    osc.stop(t + seconds);
  }

  // ---- background music ----------------------------------------------------

  setMusic(mode: MusicMode): void {
    if (this.mode === mode) return;
    this.mode = mode;
    if (this.own) {
      if (mode === 'game') void ownPlayer.play().catch(() => {});
      else ownPlayer.pause();
    }
    if (mode === 'menu') this.own = false;
    this.step = 0;
    this.nextStep = 0;
  }

  /** In a run the pulse follows the board, one beat per two rows. */
  setGameSpeed(rowsPerSecond: number): void {
    this.tempo = Math.min(190, Math.max(70, rowsPerSecond * 30));
  }

  private startClock(): void {
    // Look-ahead scheduling: the timer is sloppy, the audio clock is not.
    this.timer ??= window.setInterval(() => this.schedule(), 40);
  }

  private schedule(): void {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.mode === 'off' || !this.settings?.music) {
      this.nextStep = 0;
      return;
    }
    if (this.nextStep < ctx.currentTime) this.nextStep = ctx.currentTime + 0.06;
    while (this.nextStep < ctx.currentTime + 0.14) {
      if (this.mode === 'menu') this.menuStep(this.nextStep);
      else if (!this.own) this.gameStep(this.nextStep);
      this.step++;
      this.nextStep += this.mode === 'menu' ? 60 / 84 / 2 : 60 / this.tempo / 2;
    }
  }

  private menuStep(t: number): void {
    const bar = Math.floor(this.step / 8);
    const chord = MENU_CHORDS[bar % MENU_CHORDS.length];
    const beat = this.step % 8;
    if (beat === 0) this.play(chord[0], 0.42, this.music, t);
    // Every fourth bar thins out so the loop breathes.
    if (bar % 4 === 3 && beat % 2 === 1) return;
    this.play(chord[MENU_ARP[beat]], beat % 4 === 0 ? 0.26 : 0.17, this.music, t, beat % 2 ? 0.35 : -0.35);
  }

  private gameStep(t: number): void {
    const beat = this.step % 8;
    if (beat === 0) this.play(this.song.root, 0.42, this.music, t);
    if (beat === 4) this.play(this.song.root + 7, 0.3, this.music, t);
    if (beat % 2 === 0) this.kick(t);
    else this.tick(t);
  }

  private kick(t: number): void {
    const ctx = this.ctx!;
    const osc = ctx.createOscillator();
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.34, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    osc.connect(gain).connect(this.music);
    osc.onended = () => gain.disconnect();
    osc.start(t);
    osc.stop(t + 0.22);
  }

  private tick(t: number, out = this.music, volume = 0.12): void {
    const ctx = this.ctx;
    if (!ctx) return;
    if (!this.hat) {
      this.hat = ctx.createBuffer(1, 1800, 44100);
      const d = this.hat.getChannelData(0);
      let last = 0;
      for (let i = 0; i < d.length; i++) {
        const white = Math.random() * 2 - 1;
        d[i] = (white - last) * 0.5 * Math.exp(-i / 320);
        last = white;
      }
    }
    const src = ctx.createBufferSource();
    src.buffer = this.hat;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    src.connect(gain).connect(out);
    src.onended = () => gain.disconnect();
    src.start(t);
  }
}

export const audio = new AudioEngine();
