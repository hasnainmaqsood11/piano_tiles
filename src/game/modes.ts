import { hashString } from '../utils/rng';
import type { Difficulty, ModeId, Objective, Rules, RunMode } from './types';

export interface ModeInfo {
  id: ModeId;
  name: string;
  summary: string;
  rules: string[];
}

export const MODES: ModeInfo[] = [
  {
    id: 'classic',
    name: 'Classic',
    summary: 'One mistake ends it. The board keeps getting faster.',
    rules: ['Tap every dark tile', 'A miss or a wrong tap ends the run', 'Speed builds with each tile'],
  },
  {
    id: 'arcade',
    name: 'Arcade',
    summary: '60 seconds. Chain taps to multiply your score.',
    rules: ['Mistakes cost 3 seconds, not the run', 'Chains multiply points up to ×5', 'Clock tiles add 3 seconds'],
  },
  {
    id: 'zen',
    name: 'Zen',
    summary: 'No clock, no losing. The board waits for you.',
    rules: ['Tiles stop and wait at the bottom', 'Wrong taps never end the run', 'Finish whenever you like'],
  },
  {
    id: 'rush',
    name: 'Rush',
    summary: 'Starts fast, then surges every 30 tiles.',
    rules: ['Speed jumps every 30 tiles', 'Expect plenty of double tiles', 'One mistake ends the run'],
  },
  {
    id: 'challenge',
    name: 'Challenge',
    summary: '20 stages, each with its own goal.',
    rules: ['Meet the goal to clear a stage', 'Each clear unlocks the next', 'Later stages are faster and stricter'],
  },
];

export const modeName = (mode: RunMode): string =>
  mode === 'daily' ? 'Daily challenge' : (MODES.find((m) => m.id === mode)?.name ?? mode);

export const DIFFICULTY_INFO: Record<Difficulty, { name: string; speed: number; points: number; xp: number }> = {
  easy: { name: 'Easy', speed: 0.8, points: 8, xp: 0.8 },
  normal: { name: 'Normal', speed: 1, points: 10, xp: 1 },
  hard: { name: 'Hard', speed: 1.25, points: 13, xp: 1.35 },
};

const BASE: Omit<Rules, 'mode' | 'seed'> = {
  speed: 2.7,
  maxSpeed: 9.5,
  accel: 0.019,
  surgeEvery: 0,
  surgeBoost: 0,
  chordChance: 0.05,
  holdChance: 0.08,
  timeLimit: null,
  lives: 1,
  timePenalty: 0,
  bonusEvery: 0,
  waits: false,
  comboMultiplier: false,
  pointsPerTile: 10,
  objective: null,
};

const PRESETS: Record<Exclude<ModeId, 'challenge'>, Partial<Rules>> = {
  classic: {},
  arcade: {
    speed: 3.4, maxSpeed: 8, accel: 0.014, timeLimit: 60, lives: Infinity, timePenalty: 3,
    bonusEvery: 45, comboMultiplier: true, chordChance: 0.08,
  },
  zen: { speed: 2.3, maxSpeed: 2.3, accel: 0, lives: Infinity, waits: true, chordChance: 0.04, holdChance: 0.14 },
  rush: { speed: 4.2, maxSpeed: 13, accel: 0.012, surgeEvery: 30, surgeBoost: 0.55, chordChance: 0.16, holdChance: 0.03 },
};

export interface Stage {
  level: number;
  title: string;
  objective: Objective;
  rules: Partial<Rules>;
}

const s = (title: string, objective: Objective, rules: Partial<Rules>) => ({ title, objective, rules });

/** Hand-tuned: every new idea appears gently, then returns harder. */
export const STAGES: Stage[] = [
  s('First steps', { kind: 'tiles', target: 25 }, { speed: 2.4, accel: 0.005, chordChance: 0, holdChance: 0, lives: 3 }),
  s('Long notes', { kind: 'holds', target: 4 }, { speed: 2.5, accel: 0.005, chordChance: 0, holdChance: 0.35, lives: 3 }),
  s('Two hands', { kind: 'tiles', target: 40 }, { speed: 2.7, accel: 0.006, chordChance: 0.2, holdChance: 0, lives: 3 }),
  s('Clean chain', { kind: 'combo', target: 30 }, { speed: 3, accel: 0.008, lives: 5 }),
  s('Half a minute', { kind: 'survive', target: 30 }, { speed: 3.2, accel: 0.01, lives: 2 }),
  s('Beat the clock', { kind: 'tiles', target: 60 }, { speed: 3.8, accel: 0.008, timeLimit: 24, lives: 3 }),
  s('Held breath', { kind: 'holds', target: 10 }, { speed: 3.4, accel: 0.01, holdChance: 0.4, lives: 2 }),
  s('Sudden death', { kind: 'tiles', target: 70 }, { speed: 3.6, accel: 0.014, lives: 1 }),
  s('Multiplier', { kind: 'score', target: 1800 }, { speed: 3.9, accel: 0.012, comboMultiplier: true, lives: 3 }),
  s('Doubles', { kind: 'tiles', target: 90 }, { speed: 3.8, accel: 0.012, chordChance: 0.4, holdChance: 0, lives: 2 }),
  s('Fifty in a row', { kind: 'combo', target: 50 }, { speed: 4.3, accel: 0.014, lives: 3 }),
  s('Quick minute', { kind: 'survive', target: 45 }, { speed: 4.3, accel: 0.014, lives: 2 }),
  s('Sprint', { kind: 'tiles', target: 100 }, { speed: 5.2, accel: 0.01, timeLimit: 25, lives: 2 }),
  s('Surge', { kind: 'tiles', target: 110 }, { speed: 4.2, accel: 0.008, surgeEvery: 25, surgeBoost: 0.6, lives: 1 }),
  s('Sustained', { kind: 'holds', target: 18 }, { speed: 4.6, accel: 0.012, holdChance: 0.42, chordChance: 0.12, lives: 1 }),
  s('High score', { kind: 'score', target: 5000 }, { speed: 4.8, accel: 0.014, comboMultiplier: true, lives: 2 }),
  s('Eighty clean', { kind: 'combo', target: 80 }, { speed: 5.2, accel: 0.014, chordChance: 0.15, lives: 2 }),
  s('Hold the line', { kind: 'survive', target: 60 }, { speed: 5, accel: 0.016, chordChance: 0.15, lives: 1 }),
  s('Overdrive', { kind: 'tiles', target: 160 }, { speed: 6, accel: 0.01, timeLimit: 32, chordChance: 0.18, lives: 1 }),
  s('Encore', { kind: 'tiles', target: 220 }, { speed: 5.6, accel: 0.014, surgeEvery: 40, surgeBoost: 0.5, chordChance: 0.22, lives: 1 }),
].map((stage, i) => ({ level: i + 1, ...stage }));

export function describeObjective(o: Objective): string {
  switch (o.kind) {
    case 'tiles': return `Tap ${o.target} tiles`;
    case 'score': return `Score ${o.target.toLocaleString()} points`;
    case 'combo': return `Tap ${o.target} in a row`;
    case 'holds': return `Hold ${o.target} long tiles to the end`;
    case 'survive': return `Last ${o.target} seconds`;
  }
}

/** The extra conditions of a stage, in words. */
export function describeLimits(r: Partial<Rules>): string {
  const parts: string[] = [];
  if (r.timeLimit) parts.push(`${r.timeLimit} seconds`);
  const lives = r.lives ?? 1;
  parts.push(lives === 1 ? 'no mistakes allowed' : `${lives} lives`);
  return parts.join(', ');
}

export interface DailyChallenge {
  key: string;
  objective: Objective;
  rules: Partial<Rules>;
}

export function dailyChallenge(key: string): DailyChallenge {
  const h = hashString(`piano-tiles:${key}`);
  const tier = (h >>> 8) % 3;
  const templates: Array<{ objective: Objective; rules: Partial<Rules> }> = [
    { objective: { kind: 'tiles', target: 80 + tier * 20 }, rules: { speed: 3.6, accel: 0.012, lives: 1 } },
    { objective: { kind: 'combo', target: 45 + tier * 10 }, rules: { speed: 3.8, accel: 0.012, lives: 3 } },
    { objective: { kind: 'survive', target: 35 + tier * 5 }, rules: { speed: 3.7, accel: 0.014, lives: 2 } },
    { objective: { kind: 'holds', target: 10 + tier * 2 }, rules: { speed: 3.4, accel: 0.01, holdChance: 0.4, lives: 2 } },
    { objective: { kind: 'tiles', target: 75 + tier * 10 }, rules: { speed: 4.6, accel: 0.008, timeLimit: 26, lives: 3 } },
    { objective: { kind: 'score', target: 2200 + tier * 400 }, rules: { speed: 4, accel: 0.012, comboMultiplier: true, lives: 2 } },
  ];
  return { key, ...templates[h % templates.length] };
}

export function buildRules(
  mode: RunMode,
  difficulty: Difficulty,
  seed: number,
  extra: { stage?: Stage; daily?: DailyChallenge } = {},
): Rules {
  // Goals are fixed targets, so stages and the daily run ignore the difficulty setting.
  const tuned = mode !== 'challenge' && mode !== 'daily';
  const d = DIFFICULTY_INFO[tuned ? difficulty : 'normal'];
  const source = extra.stage ?? extra.daily;
  const preset = source
    ? { ...source.rules, objective: source.objective }
    : mode === 'challenge' || mode === 'daily'
      ? {}
      : PRESETS[mode];
  const r: Rules = { ...BASE, ...preset, mode, seed };
  return {
    ...r,
    speed: r.speed * d.speed,
    maxSpeed: r.maxSpeed * d.speed,
    accel: r.accel * d.speed,
    surgeBoost: r.surgeBoost * d.speed,
    pointsPerTile: d.points,
    seed: mode === 'daily' && extra.daily ? hashString(extra.daily.key) : seed,
  };
}
