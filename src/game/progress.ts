import { dayKey, previousDayKey } from '../utils/date';
import { createStore } from '../utils/store';
import { DIFFICULTY_INFO, STAGES } from './modes';
import { THEMES } from './themes';
import { DIFFICULTIES, isDifficulty, isMode, MODE_IDS, type Difficulty, type ModeId, type RunResult } from './types';

export interface LeaderboardEntry {
  name: string;
  score: number;
  tiles: number;
  accuracy: number;
  difficulty: Difficulty;
  at: number;
}

export interface ModeStats {
  best: number;
  games: number;
  tiles: number;
  bestCombo: number;
}

export interface Progress {
  xp: number;
  games: number;
  tiles: number;
  mistakes: number;
  holds: number;
  bestCombo: number;
  topSpeed: number;
  playTime: number;
  modes: Record<ModeId, ModeStats>;
  leaderboard: Record<ModeId, LeaderboardEntry[]>;
  /** Highest challenge stage cleared. */
  stageCleared: number;
  /** Achievement id to the time it was earned. */
  achievements: Record<string, number>;
  daily: { lastCompleted: string | null; streak: number; bestStreak: number; total: number };
}

export const BOARD_SIZE = 10;
const DAILY_XP = 150;

export function emptyProgress(): Progress {
  const each = <T>(make: () => T) => Object.fromEntries(MODE_IDS.map((id) => [id, make()])) as Record<ModeId, T>;
  return {
    xp: 0, games: 0, tiles: 0, mistakes: 0, holds: 0, bestCombo: 0, topSpeed: 0, playTime: 0,
    modes: each(() => ({ best: 0, games: 0, tiles: 0, bestCombo: 0 })),
    leaderboard: each(() => []),
    stageCleared: 0,
    achievements: {},
    daily: { lastCompleted: null, streak: 0, bestStreak: 0, total: 0 },
  };
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : 0);
const obj = (v: unknown) => (v && typeof v === 'object' ? (v as Record<string, unknown>) : {});

/** Saved data can be old, partial or edited by hand. Keep what is valid, default the rest. */
export function reviveProgress(saved: unknown): Progress {
  const s = obj(saved);
  const p = emptyProgress();
  for (const k of ['xp', 'games', 'tiles', 'mistakes', 'holds', 'bestCombo', 'topSpeed', 'playTime'] as const) p[k] = num(s[k]);
  p.stageCleared = Math.min(STAGES.length, Math.floor(num(s.stageCleared)));
  for (const id of MODE_IDS) {
    const m = obj(obj(s.modes)[id]);
    p.modes[id] = { best: num(m.best), games: num(m.games), tiles: num(m.tiles), bestCombo: num(m.bestCombo) };
    const rows = obj(s.leaderboard)[id];
    if (Array.isArray(rows)) {
      p.leaderboard[id] = rows
        .map(obj)
        .filter((r) => typeof r.name === 'string' && num(r.score) > 0)
        .map((r) => ({
          name: String(r.name).slice(0, 16), score: num(r.score), tiles: num(r.tiles), accuracy: Math.min(1, num(r.accuracy)),
          difficulty: isDifficulty(r.difficulty) ? r.difficulty : DIFFICULTIES[1], at: num(r.at),
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, BOARD_SIZE);
    }
  }
  for (const a of ACHIEVEMENTS) {
    const at = obj(s.achievements)[a.id];
    if (num(at) > 0) p.achievements[a.id] = num(at);
  }
  const d = obj(s.daily);
  p.daily = {
    lastCompleted: typeof d.lastCompleted === 'string' ? d.lastCompleted : null,
    streak: num(d.streak), bestStreak: num(d.bestStreak), total: num(d.total),
  };
  return p;
}

// ---- levels ----------------------------------------------------------------

/** Total XP needed to reach a level. */
export const xpForLevel = (level: number) => Math.round(90 * Math.pow(level - 1, 1.65));

export function levelFromXp(xp: number): number {
  let level = 1;
  while (level < 999 && xp >= xpForLevel(level + 1)) level++;
  return level;
}

export function levelProgress(xp: number) {
  const level = levelFromXp(xp);
  const from = xpForLevel(level);
  const to = xpForLevel(level + 1);
  return { level, into: Math.floor(xp - from), needed: to - from, ratio: (xp - from) / (to - from) };
}

// ---- achievements ----------------------------------------------------------

export interface Achievement {
  id: string;
  name: string;
  detail: string;
  /** Current value and the target; earned once value reaches target. */
  measure: (p: Progress, run?: RunResult) => [value: number, target: number];
}

const runOnly = (test: (r: RunResult) => boolean) => (_: Progress, r?: RunResult): [number, number] => [r && test(r) ? 1 : 0, 1];

export const ACHIEVEMENTS: Achievement[] = [
  { id: 'first', name: 'First note', detail: 'Finish your first run', measure: (p) => [p.games, 1] },
  { id: 'tiles-500', name: 'Warmed up', detail: 'Tap 500 tiles in total', measure: (p) => [p.tiles, 500] },
  { id: 'tiles-5000', name: 'Well practised', detail: 'Tap 5,000 tiles in total', measure: (p) => [p.tiles, 5000] },
  { id: 'tiles-25000', name: 'Worn keys', detail: 'Tap 25,000 tiles in total', measure: (p) => [p.tiles, 25000] },
  { id: 'classic-100', name: 'Century', detail: 'Score 1,000 in Classic', measure: (p) => [p.modes.classic.best, 1000] },
  { id: 'classic-300', name: 'Concert ready', detail: 'Score 3,000 in Classic', measure: (p) => [p.modes.classic.best, 3000] },
  { id: 'arcade-5000', name: 'High roller', detail: 'Score 5,000 in Arcade', measure: (p) => [p.modes.arcade.best, 5000] },
  { id: 'rush-1000', name: 'Rush hour', detail: 'Score 1,000 in Rush', measure: (p) => [p.modes.rush.best, 1000] },
  { id: 'zen-200', name: 'Deep breath', detail: 'Tap 200 tiles in one Zen run', measure: runOnly((r) => r.mode === 'zen' && r.tiles >= 200) },
  { id: 'combo-50', name: 'In the pocket', detail: 'Tap 50 in a row', measure: (p) => [p.bestCombo, 50] },
  { id: 'combo-200', name: 'Unbroken', detail: 'Tap 200 in a row', measure: (p) => [p.bestCombo, 200] },
  { id: 'holds-100', name: 'Sustain pedal', detail: 'Hold 100 long tiles to the end', measure: (p) => [p.holds, 100] },
  { id: 'perfect', name: 'Not a foot wrong', detail: 'Finish an Arcade run without a mistake', measure: runOnly((r) => r.mode === 'arcade' && r.reason === 'time' && r.mistakes === 0 && r.tiles >= 50) },
  { id: 'fast', name: 'Speed of light', detail: 'Reach 8 tiles a second', measure: (p) => [p.topSpeed, 8] },
  { id: 'stage-10', name: 'Halfway there', detail: 'Clear Challenge stage 10', measure: (p) => [p.stageCleared, 10] },
  { id: 'stage-20', name: 'Encore', detail: 'Clear every Challenge stage', measure: (p) => [p.stageCleared, 20] },
  { id: 'daily-1', name: 'Today\u2019s special', detail: 'Complete a daily challenge', measure: (p) => [p.daily.total, 1] },
  { id: 'daily-7', name: 'Full week', detail: 'Complete the daily challenge 7 days running', measure: (p) => [p.daily.bestStreak, 7] },
];

// ---- recording a run -------------------------------------------------------

export interface RunSummary {
  result: RunResult;
  previousBest: number;
  best: number;
  newRecord: boolean;
  xpGained: number;
  levelBefore: number;
  levelAfter: number;
  newAchievements: Achievement[];
  newThemes: string[];
  rank: number | null;
}

/** Pure: takes the old progress and a run, returns the new progress and what changed. */
export function applyRun(prev: Progress, run: RunResult, playerName: string, now = new Date()): [Progress, RunSummary] {
  const p: Progress = structuredClone(prev);
  p.games++;
  p.tiles += run.tiles;
  p.mistakes += run.mistakes;
  p.holds += run.holds;
  p.playTime += run.duration;
  p.bestCombo = Math.max(p.bestCombo, run.bestCombo);
  if (run.tiles >= 10) p.topSpeed = Math.max(p.topSpeed, run.topSpeed);

  let previousBest = 0;
  let best = run.score;
  let newRecord = false;
  let rank: number | null = null;
  if (isMode(run.mode)) {
    const m = p.modes[run.mode];
    previousBest = m.best;
    newRecord = run.score > m.best;
    best = m.best = Math.max(m.best, run.score);
    m.games++;
    m.tiles += run.tiles;
    m.bestCombo = Math.max(m.bestCombo, run.bestCombo);
    if (run.score > 0) {
      const entry: LeaderboardEntry = {
        name: playerName, score: run.score, tiles: run.tiles, accuracy: run.accuracy, difficulty: run.difficulty, at: now.getTime(),
      };
      const rows = [...p.leaderboard[run.mode], entry].sort((a, b) => b.score - a.score).slice(0, BOARD_SIZE);
      p.leaderboard[run.mode] = rows;
      const at = rows.indexOf(entry);
      rank = at === -1 ? null : at + 1;
    }
  }

  let xpGained = Math.round((run.tiles + run.holds * 2) * DIFFICULTY_INFO[run.difficulty].xp);
  if (run.mode === 'challenge' && run.completed && run.challengeLevel && run.challengeLevel > p.stageCleared) {
    p.stageCleared = run.challengeLevel;
    xpGained += 40 + run.challengeLevel * 10;
  }
  if (run.mode === 'daily' && run.completed && p.daily.lastCompleted !== dayKey(now)) {
    p.daily.streak = p.daily.lastCompleted === previousDayKey(now) ? p.daily.streak + 1 : 1;
    p.daily.bestStreak = Math.max(p.daily.bestStreak, p.daily.streak);
    p.daily.lastCompleted = dayKey(now);
    p.daily.total++;
    xpGained += DAILY_XP;
  }

  const levelBefore = levelFromXp(p.xp);
  p.xp += xpGained;
  const levelAfter = levelFromXp(p.xp);

  const newAchievements = ACHIEVEMENTS.filter((a) => {
    if (p.achievements[a.id]) return false;
    const [value, target] = a.measure(p, run);
    if (value < target) return false;
    p.achievements[a.id] = now.getTime();
    return true;
  });
  const newThemes = THEMES.filter((t) => t.unlockLevel > levelBefore && t.unlockLevel <= levelAfter).map((t) => t.name);

  return [p, { result: run, previousBest, best, newRecord, xpGained, levelBefore, levelAfter, newAchievements, newThemes, rank }];
}

export const progressStore = createStore<Progress>('piano-tiles/progress', reviveProgress);

export function recordRun(run: RunResult, playerName: string): RunSummary {
  const [next, summary] = applyRun(progressStore.get(), run, playerName);
  progressStore.set(next);
  return summary;
}

export const resetProgress = () => progressStore.set(emptyProgress());

/** A streak only counts while it can still be continued today. */
export function currentStreak(p: Progress, now = new Date()): number {
  const last = p.daily.lastCompleted;
  return last === dayKey(now) || last === previousDayKey(now) ? p.daily.streak : 0;
}

export const overallAccuracy = (p: Progress) => (p.tiles + p.mistakes === 0 ? 0 : p.tiles / (p.tiles + p.mistakes));
export const bestScore = (p: Progress) => Math.max(...MODE_IDS.map((id) => p.modes[id].best));
