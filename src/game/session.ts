import { audio } from '../audio/audio';
import type { Choice } from '../audio/choice';
import { vibrate } from '../utils/platform';
import { GameEngine, type EngineEvent } from './engine';
import { BoardRenderer, type RendererOptions } from './renderer';
import type { Difficulty, HudState, Rules, RunResult } from './types';

const KEY_LANES: Record<string, number> = {
  KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3,
  Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3,
  ArrowLeft: 0, ArrowDown: 1, ArrowUp: 2, ArrowRight: 3,
};
/** Keyboard "pointers" sit far above any real pointer id. */
const KEY_POINTER = 1_000_000;

export interface SessionOptions {
  rules: Rules;
  difficulty: Difficulty;
  challengeLevel: number | null;
  look: RendererOptions;
  music: Choice;
  onOver: (result: RunResult) => void;
}

/**
 * One run: owns the engine, the renderer, the frame loop and input, and turns
 * engine events into sound, vibration and particles. React only sees `hud`.
 */
export class GameSession {
  readonly engine: GameEngine;
  readonly songTitle: string;
  private renderer: BoardRenderer;
  private frame = 0;
  private last = 0;
  private hud: HudState;
  private listeners = new Set<() => void>();
  private observer: ResizeObserver;
  private cleanups: Array<() => void> = [];

  constructor(private canvas: HTMLCanvasElement, private options: SessionOptions) {
    this.engine = new GameEngine(options.rules);
    this.engine.onEvent = this.onEngineEvent;
    this.renderer = new BoardRenderer(canvas, options.look);
    this.hud = this.engine.hud();
    this.songTitle = options.music.title;
    audio.setMusic('off');
    audio.startSong(options.music.song, options.music.own);
    this.observer = new ResizeObserver(() => {
      if (this.renderer.resize()) this.renderer.render(this.engine, 0);
    });
    this.observer.observe(canvas);
    this.bindInput();
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  // ---- loop ----------------------------------------------------------------

  private tick = (now: number): void => {
    const dt = Math.min(0.1, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    this.engine.update(dt);
    audio.setGameSpeed(this.engine.speed);
    // While paused the board is frozen, so there is nothing to redraw.
    if (this.engine.phase !== 'paused') this.renderer.render(this.engine, dt);
    this.publish();
    this.frame = requestAnimationFrame(this.tick);
  };

  private publish(): void {
    const next = this.engine.hud();
    const prev = this.hud;
    let changed = false;
    for (const k in next) {
      if (next[k as keyof HudState] !== prev[k as keyof HudState]) {
        changed = true;
        break;
      }
    }
    if (!changed) return;
    this.hud = next;
    this.listeners.forEach((fn) => fn());
  }

  subscribe = (fn: () => void): (() => void) => {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  };
  getHud = (): HudState => this.hud;

  // ---- feedback ------------------------------------------------------------

  private onEngineEvent = (e: EngineEvent): void => {
    const { engine, renderer } = this;
    switch (e.type) {
      case 'start':
        audio.setMusic('game');
        break;
      case 'hit':
        audio.tile(e.tile.lane, e.tile.len > 1);
        vibrate('tap');
        renderer.strike(e.tile, engine.scroll);
        if (engine.rules.comboMultiplier && e.combo % 15 === 0 && e.combo <= 60) {
          renderer.label(e.tile.lane, e.tile.row + 0.8, engine.scroll, `×${engine.multiplier}`);
        }
        break;
      case 'holdEnd':
        if (e.full) {
          audio.holdComplete();
          renderer.label(e.tile.lane, e.tile.row + 1, engine.scroll, `+${e.points}`);
        }
        break;
      case 'bonusTime':
        audio.bonus();
        renderer.label(e.tile.lane, e.tile.row + 0.8, engine.scroll, `+${e.seconds}s`);
        break;
      case 'surge':
        audio.surge();
        break;
      case 'mistake': {
        renderer.wrong(e.lane, e.row, e.tile, e.fatal);
        if (e.fatal) break;
        audio.mistake();
        vibrate('mistake');
        const penalty = engine.rules.timePenalty;
        if (penalty) renderer.label(e.lane, e.row + 0.6, engine.scroll, `−${penalty}s`, 'bad');
        break;
      }
      case 'end':
        audio.setMusic('off');
        if (e.reason === 'missed' || e.reason === 'wrong' || (e.reason === 'time' && engine.rules.objective)) {
          audio.gameOver();
          vibrate('over');
        } else {
          audio.success();
          vibrate('success');
        }
        break;
      case 'over':
        this.options.onOver(this.result());
        break;
    }
  };

  result(): RunResult {
    const e = this.engine;
    return {
      mode: e.rules.mode,
      challengeLevel: this.options.challengeLevel,
      difficulty: this.options.difficulty,
      score: e.score, tiles: e.tapped, mistakes: e.mistakes, holds: e.holds, bestCombo: e.bestCombo,
      accuracy: e.accuracy, duration: e.time, topSpeed: e.topSpeed,
      reason: e.reason ?? 'finished', completed: e.reason === 'complete',
    };
  }

  celebrate(): void {
    this.renderer.celebrate();
  }

  pause(): void {
    if (this.engine.phase !== 'playing') return;
    this.engine.pause();
    audio.setMusic('off');
    this.publish();
  }

  resume(): void {
    this.engine.resume();
    if (this.engine.phase === 'playing') audio.setMusic('game');
    this.last = performance.now();
    this.publish();
  }

  finish(): void {
    this.engine.finish();
    this.publish();
  }

  // ---- input ---------------------------------------------------------------

  private bindInput(): void {
    const on = <K extends keyof HTMLElementEventMap>(target: HTMLElement | Window, type: K, fn: (e: HTMLElementEventMap[K]) => void) => {
      target.addEventListener(type, fn as EventListener, { passive: false });
      this.cleanups.push(() => target.removeEventListener(type, fn as EventListener));
    };
    // Each finger is its own pointer, so chords and holds need nothing special.
    on(this.canvas, 'pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      audio.unlock();
      const box = this.canvas.getBoundingClientRect();
      const spot = this.renderer.geometry.locate(e.clientX - box.left, e.clientY - box.top, this.engine.scroll);
      if (spot) this.engine.tapAt(spot.lane, spot.row, e.pointerId);
    });
    on(window, 'pointerup', (e) => this.engine.release(e.pointerId));
    on(window, 'pointercancel', (e) => this.engine.release(e.pointerId));
    on(this.canvas, 'contextmenu', (e) => e.preventDefault());
    on(window, 'keydown', (e) => {
      const lane = KEY_LANES[e.code];
      if (lane === undefined || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (this.engine.phase !== 'ready' && this.engine.phase !== 'playing') return;
      e.preventDefault();
      audio.unlock();
      this.engine.tapLane(lane, KEY_POINTER + lane);
    });
    on(window, 'keyup', (e) => {
      const lane = KEY_LANES[e.code];
      if (lane !== undefined) this.engine.release(KEY_POINTER + lane);
    });
  }

  dispose(): void {
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.cleanups.forEach((fn) => fn());
    this.listeners.clear();
    this.engine.onEvent = () => {};
    audio.setMusic('off');
  }
}
