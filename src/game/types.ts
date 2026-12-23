export const LANES = 4;

export const MODE_IDS = ['classic', 'arcade', 'zen', 'rush', 'challenge'] as const;
export type ModeId = (typeof MODE_IDS)[number];
/** The daily challenge is a one-off run, so it never competes with the five mode records. */
export type RunMode = ModeId | 'daily';

export const DIFFICULTIES = ['easy', 'normal', 'hard'] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export const isDifficulty = (v: unknown): v is Difficulty => DIFFICULTIES.includes(v as Difficulty);
export const isMode = (v: unknown): v is ModeId => MODE_IDS.includes(v as ModeId);

export type TileState = 'idle' | 'holding' | 'done' | 'missed';

export interface Tile {
  id: number;
  lane: number;
  /** Bottom row of the tile. Rows count upwards from 0. */
  row: number;
  /** Height in rows. Anything above 1 is a hold tile. */
  len: number;
  state: TileState;
  /** Engine time of the tap, for animation. */
  hitAt: number;
  /** 0..1, how much of a hold tile has been held. */
  held: number;
  /** Arcade only: adds seconds to the clock. */
  bonusTime: boolean;
}

export type Objective =
  | { kind: 'tiles'; target: number }
  | { kind: 'score'; target: number }
  | { kind: 'combo'; target: number }
  | { kind: 'holds'; target: number }
  | { kind: 'survive'; target: number };

/** Everything that makes one run differ from another. The engine has no mode-specific branches. */
export interface Rules {
  mode: RunMode;
  /** Rows per second at the start. */
  speed: number;
  maxSpeed: number;
  /** Rows per second gained for each tile tapped. */
  accel: number;
  /** Every N tiles the speed jumps by `surgeBoost`. 0 turns surges off. */
  surgeEvery: number;
  surgeBoost: number;
  chordChance: number;
  holdChance: number;
  timeLimit: number | null;
  /** Mistakes allowed before the run ends. 1 is sudden death, Infinity never ends. */
  lives: number;
  /** Seconds a mistake takes off the clock. */
  timePenalty: number;
  /** Every N tiles one is a bonus tile worth +3 seconds. */
  bonusEvery: number;
  /** The board waits for the player instead of letting tiles escape. */
  waits: boolean;
  comboMultiplier: boolean;
  pointsPerTile: number;
  objective: Objective | null;
  seed: number;
}

export type EndReason = 'missed' | 'wrong' | 'time' | 'finished' | 'complete';

export interface RunResult {
  mode: RunMode;
  challengeLevel: number | null;
  difficulty: Difficulty;
  score: number;
  tiles: number;
  mistakes: number;
  holds: number;
  bestCombo: number;
  accuracy: number;
  duration: number;
  topSpeed: number;
  reason: EndReason;
  completed: boolean;
}

export interface HudState {
  phase: 'ready' | 'playing' | 'paused' | 'ending' | 'over';
  score: number;
  tiles: number;
  combo: number;
  multiplier: number;
  /** Tenths of a second, so React only re-renders when the display would change. */
  timeLeft: number | null;
  livesLeft: number;
  objectiveProgress: number;
  surge: number;
}
