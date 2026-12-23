import { createRng, type Rng } from '../utils/rng';
import { LANES, type EndReason, type HudState, type Rules, type Tile } from './types';

/** Rows visible between the horizon and the bottom edge. */
export const VISIBLE_ROWS = 4.4;
/** Where the first tile rests before the run starts, in rows above the bottom edge. */
const START_OFFSET = 1.15;
/** A tap this far (in rows) above or below a tile still counts. Fingers are not cursors. */
const TAP_SLACK = 0.38;
/** How long the board lingers on a fatal mistake. */
export const ENDING_TIME = 1.05;
const BONUS_SECONDS = 3;

export type EngineEvent =
  | { type: 'start' }
  | { type: 'hit'; tile: Tile; points: number; combo: number; chord: boolean }
  | { type: 'holdEnd'; tile: Tile; points: number; full: boolean }
  | { type: 'mistake'; lane: number; row: number; tile: Tile | null; fatal: boolean }
  | { type: 'surge'; count: number }
  | { type: 'bonusTime'; tile: Tile; seconds: number }
  | { type: 'end'; reason: EndReason }
  | { type: 'over'; reason: EndReason };

/**
 * The whole game, with no DOM, canvas or audio in it. Feed it time and taps,
 * read `tiles` and `scroll` to draw it, and listen to `onEvent` for feedback.
 */
export class GameEngine {
  readonly rules: Rules;
  phase: HudState['phase'] = 'ready';
  /** World row currently at the bottom edge of the board. */
  scroll = -START_OFFSET;
  speed: number;
  time = 0;
  /** Time including the ending, for animations that outlive the run. */
  clock = 0;
  timeLeft: number | null;
  tiles: Tile[] = [];

  score = 0;
  tapped = 0;
  mistakes = 0;
  holds = 0;
  combo = 0;
  bestCombo = 0;
  topSpeed: number;
  surges = 0;
  livesLeft: number;
  reason: EndReason | null = null;
  waiting = false;

  onEvent: (e: EngineEvent) => void = () => {};

  private rng: Rng;
  private nextRow = 0;
  private nextId = 0;
  private lastLane = -1;
  private repeat = 0;
  private sinceBonus = 0;
  private endingFor = 0;
  private settleTo: number | null = null;
  private holdingBy = new Map<number, Tile>();

  constructor(rules: Rules) {
    this.rules = rules;
    this.rng = createRng(rules.seed);
    this.speed = rules.speed;
    this.topSpeed = rules.speed;
    this.timeLeft = rules.timeLimit;
    this.livesLeft = rules.lives;
    this.fill();
  }

  // ---- time ----------------------------------------------------------------

  update(dt: number): void {
    if (this.phase === 'paused' || this.phase === 'over') return;
    // A long frame (tab switch, GC) must not teleport tiles past the player.
    const step = Math.min(dt, 0.05);
    this.clock += step;
    if (this.phase === 'ending') {
      this.updateEnding(step);
      return;
    }
    if (this.phase !== 'playing') return;

    this.time += step;
    if (this.timeLeft !== null) {
      this.timeLeft = Math.max(0, this.timeLeft - step);
      if (this.timeLeft === 0) {
        this.end('time');
        return;
      }
    }

    this.speed = Math.min(
      this.rules.maxSpeed,
      this.rules.speed + this.tapped * this.rules.accel + this.surges * this.rules.surgeBoost,
    );
    this.topSpeed = Math.max(this.topSpeed, this.speed);

    let next = this.scroll + this.speed * step;
    this.waiting = false;
    if (this.rules.waits) {
      const due = this.firstIdle();
      if (due && next > due.row - 0.15) {
        next = Math.max(this.scroll, due.row - 0.15);
        this.waiting = true;
      }
    }
    this.scroll = next;
    this.updateHolds();
    this.checkEscapes();
    if (this.phase !== 'playing') return;
    this.checkObjective();
    this.fill();
    this.prune();
  }

  private updateEnding(step: number): void {
    this.endingFor += step;
    if (this.settleTo !== null) {
      this.scroll += (this.settleTo - this.scroll) * Math.min(1, step * 9);
    }
    if (this.endingFor >= ENDING_TIME) {
      this.phase = 'over';
      this.onEvent({ type: 'over', reason: this.reason! });
    }
  }

  private updateHolds(): void {
    for (const [pointer, tile] of this.holdingBy) {
      // The held glow climbs with the board: it is full when the tile's top reaches the finger.
      tile.held = Math.min(1, ((this.clock - tile.hitAt) * this.speed) / (tile.len - 1 + 0.25));
      if (tile.held >= 1) {
        this.holdingBy.delete(pointer);
        this.finishHold(tile, true);
      }
    }
  }

  private checkEscapes(): void {
    for (const t of this.tiles) {
      if (t.row > this.scroll) break;
      if (t.state === 'idle' && this.scroll >= t.row + t.len) {
        t.state = 'missed';
        this.mistake(t.lane, t.row, t, 'missed');
        if (this.phase !== 'playing') return;
      }
    }
  }

  // ---- input ---------------------------------------------------------------

  /** A tap at a lane and a world row (fractional). Used by touch and mouse. */
  tapAt(lane: number, row: number, pointer: number): void {
    if (!this.canTap(lane)) return;
    let best: Tile | null = null;
    let bestDistance = Infinity;
    for (const t of this.tiles) {
      if (t.lane !== lane || t.state === 'missed') continue;
      if (t.row - TAP_SLACK > row) break;
      const distance = Math.max(0, t.row - row, row - (t.row + t.len));
      // Prefer a live tile over the ghost of one just tapped.
      const rank = distance + (t.state === 'idle' ? 0 : 0.2);
      if (distance <= TAP_SLACK && rank < bestDistance) {
        best = t;
        bestDistance = rank;
      }
    }
    if (best) {
      // Re-taps and taps ahead of the queue are ignored rather than punished.
      if (best.state === 'idle' && this.isDue(best)) this.hit(best, pointer);
      return;
    }
    this.wrongTap(lane, Math.floor(row));
  }

  /** A tap that only knows its lane. Used by the keyboard: it always aims at the next row due. */
  tapLane(lane: number, pointer: number): void {
    if (!this.canTap(lane)) return;
    const due = this.firstIdle();
    if (!due || due.row > this.scroll + VISIBLE_ROWS - 0.4) return;
    const target = this.tiles.find((t) => t.state === 'idle' && t.row === due.row && t.lane === lane);
    if (target) this.hit(target, pointer);
    else this.wrongTap(lane, due.row);
  }

  release(pointer: number): void {
    const tile = this.holdingBy.get(pointer);
    if (!tile) return;
    this.holdingBy.delete(pointer);
    this.finishHold(tile, tile.held > 0.85);
  }

  pause(): void {
    if (this.phase !== 'playing') return;
    for (const pointer of [...this.holdingBy.keys()]) this.release(pointer);
    this.phase = 'paused';
  }

  resume(): void {
    if (this.phase === 'paused') this.phase = 'playing';
  }

  /** The player chose to stop (Zen). */
  finish(): void {
    if (this.phase === 'paused') this.phase = 'playing';
    if (this.phase === 'playing') this.end('finished');
  }

  private canTap(lane: number): boolean {
    return (this.phase === 'ready' || this.phase === 'playing') && lane >= 0 && lane < LANES;
  }

  private hit(tile: Tile, pointer: number): void {
    if (this.phase === 'ready') {
      this.phase = 'playing';
      this.onEvent({ type: 'start' });
    }
    tile.state = 'done';
    tile.hitAt = this.clock;
    this.tapped++;
    this.combo++;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    const points = this.rules.pointsPerTile * this.multiplier;
    this.score += points;
    if (tile.len > 1) {
      tile.state = 'holding';
      this.holdingBy.set(pointer, tile);
    }
    const chord = this.tiles.some((t) => t !== tile && t.row === tile.row);
    this.onEvent({ type: 'hit', tile, points, combo: this.combo, chord });
    if (tile.bonusTime && this.timeLeft !== null) {
      this.timeLeft += BONUS_SECONDS;
      this.onEvent({ type: 'bonusTime', tile, seconds: BONUS_SECONDS });
    }
    if (this.rules.surgeEvery > 0 && this.tapped % this.rules.surgeEvery === 0) {
      this.surges++;
      this.onEvent({ type: 'surge', count: this.surges });
    }
    this.checkObjective();
  }

  private finishHold(tile: Tile, full: boolean): void {
    tile.state = 'done';
    if (full) tile.held = 1;
    let points = 0;
    if (full) {
      this.holds++;
      points = this.rules.pointsPerTile * (tile.len - 1) * this.multiplier;
      this.score += points;
    }
    this.onEvent({ type: 'holdEnd', tile, points, full });
    if (this.phase === 'playing') this.checkObjective();
  }

  private wrongTap(lane: number, row: number): void {
    // Before the run starts, a stray tap is free.
    if (this.phase === 'ready') return;
    this.mistake(lane, row, null, 'wrong');
  }

  private mistake(lane: number, row: number, tile: Tile | null, reason: EndReason): void {
    this.mistakes++;
    this.combo = 0;
    if (Number.isFinite(this.livesLeft)) this.livesLeft--;
    if (this.timeLeft !== null && this.rules.timePenalty > 0) {
      this.timeLeft = Math.max(0, this.timeLeft - this.rules.timePenalty);
    }
    const fatal = this.livesLeft <= 0;
    this.onEvent({ type: 'mistake', lane, row, tile, fatal });
    if (fatal) {
      // Slide back so the tile that got away is in view.
      if (tile) this.settleTo = tile.row - 0.5;
      this.end(reason);
    }
  }

  private end(reason: EndReason): void {
    if (this.phase !== 'playing') return;
    this.reason = reason;
    this.phase = 'ending';
    this.endingFor = 0;
    for (const tile of this.holdingBy.values()) tile.state = 'done';
    this.holdingBy.clear();
    this.onEvent({ type: 'end', reason });
  }

  // ---- goals ---------------------------------------------------------------

  get multiplier(): number {
    return this.rules.comboMultiplier ? Math.min(5, 1 + Math.floor(this.combo / 15)) : 1;
  }

  get objectiveProgress(): number {
    const o = this.rules.objective;
    if (!o) return 0;
    switch (o.kind) {
      case 'tiles': return this.tapped;
      case 'score': return this.score;
      case 'combo': return this.bestCombo;
      case 'holds': return this.holds;
      case 'survive': return Math.floor(this.time);
    }
  }

  private checkObjective(): void {
    const o = this.rules.objective;
    if (o && this.objectiveProgress >= o.target) this.end('complete');
  }

  get accuracy(): number {
    const total = this.tapped + this.mistakes;
    return total === 0 ? 0 : this.tapped / total;
  }

  hud(): HudState {
    const o = this.rules.objective;
    return {
      phase: this.phase,
      score: this.score,
      tiles: this.tapped,
      combo: this.combo,
      multiplier: this.multiplier,
      timeLeft: this.timeLeft === null ? null : Math.ceil(this.timeLeft * 10),
      livesLeft: this.livesLeft,
      objectiveProgress: o ? Math.min(o.target, this.objectiveProgress) : 0,
      surge: this.surges,
    };
  }

  // ---- board ---------------------------------------------------------------

  private firstIdle(): Tile | undefined {
    return this.tiles.find((t) => t.state === 'idle');
  }

  private isDue(tile: Tile): boolean {
    return this.firstIdle()?.row === tile.row;
  }

  private fill(): void {
    while (this.nextRow < this.scroll + VISIBLE_ROWS + 4) this.spawn();
  }

  private prune(): void {
    let drop = 0;
    while (drop < this.tiles.length && this.tiles[drop].row + this.tiles[drop].len < this.scroll - 1.5) drop++;
    if (drop > 8) this.tiles.splice(0, drop);
  }

  private spawn(): void {
    const { chordChance, holdChance, bonusEvery } = this.rules;
    // The opening rows are always plain so the player can find the rhythm.
    const warm = this.nextRow >= 4;
    let lane = Math.floor(this.rng() * LANES);
    if (lane === this.lastLane && ++this.repeat >= 2) lane = (lane + 1 + Math.floor(this.rng() * (LANES - 1))) % LANES;
    if (lane !== this.lastLane) this.repeat = 0;

    const roll = this.rng();
    const hold = warm && roll < holdChance;
    const chord = warm && !hold && roll < holdChance + chordChance;
    const len = hold ? (this.rng() < 0.35 ? 3 : 2) : 1;
    let bonusTime = false;
    if (bonusEvery > 0 && !hold && !chord && ++this.sinceBonus >= bonusEvery) {
      bonusTime = true;
      this.sinceBonus = 0;
    }
    this.addTile(lane, len, bonusTime);
    if (chord) this.addTile((lane + 2) % LANES, 1, false);
    this.lastLane = lane;
    this.nextRow += len;
  }

  private addTile(lane: number, len: number, bonusTime: boolean): void {
    this.tiles.push({
      id: this.nextId++, lane, row: this.nextRow, len, state: 'idle', hitAt: 0, held: 0, bonusTime,
    });
  }
}
