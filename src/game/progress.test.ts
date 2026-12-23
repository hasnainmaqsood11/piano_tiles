import { describe, expect, it } from 'vitest';
import { describeChoice, resolveSong } from '../audio/choice';
import { SONGS } from '../audio/songs';
import { renderPiano } from '../audio/synth';
import { applyRun, BOARD_SIZE, currentStreak, emptyProgress, levelFromXp, reviveProgress, xpForLevel } from './progress';
import type { RunResult } from './types';

const run = (patch: Partial<RunResult> = {}): RunResult => ({
  mode: 'classic', challengeLevel: null, difficulty: 'normal', score: 500, tiles: 50, mistakes: 1, holds: 2, bestCombo: 50,
  accuracy: 50 / 51, duration: 20, topSpeed: 4, reason: 'missed', completed: false, ...patch,
});

describe('progress', () => {
  it('records bests per mode and flags only real records', () => {
    const [a, first] = applyRun(emptyProgress(), run(), 'Hasnain');
    expect(first).toMatchObject({ newRecord: true, best: 500, previousBest: 0, rank: 1, xpGained: 54 });
    const [b, second] = applyRun(a, run({ score: 400 }), 'Hasnain');
    expect(second).toMatchObject({ newRecord: false, best: 500, rank: 2 });
    expect(b.modes.classic.games).toBe(2);
    expect(b.modes.rush.best).toBe(0);
    expect(applyRun(b, run({ score: 0, tiles: 0 }), 'x')[1].newRecord).toBe(false);
  });

  it('keeps the leaderboard sorted and capped', () => {
    let p = emptyProgress();
    for (let i = 1; i <= 15; i++) [p] = applyRun(p, run({ score: i * 10 }), 'A');
    expect(p.leaderboard.classic).toHaveLength(BOARD_SIZE);
    expect(p.leaderboard.classic[0].score).toBe(150);
    expect(applyRun(p, run({ score: 10 }), 'A')[1].rank).toBeNull();
  });

  it('counts daily streaks across days, months and gaps', () => {
    const daily = run({ mode: 'daily', completed: true, reason: 'complete' });
    let [p] = applyRun(emptyProgress(), daily, 'A', new Date(2026, 0, 31, 23));
    [p] = applyRun(p, daily, 'A', new Date(2026, 1, 1, 1));
    expect(p.daily).toMatchObject({ streak: 2, total: 2 });
    const [again] = applyRun(p, daily, 'A', new Date(2026, 1, 1, 5));
    expect(again.daily.total).toBe(2);
    expect(currentStreak(p, new Date(2026, 1, 4))).toBe(0);
    [p] = applyRun(p, daily, 'A', new Date(2026, 1, 4));
    expect(p.daily).toMatchObject({ streak: 1, bestStreak: 2 });
  });

  it('clears stages once, in order of the furthest', () => {
    const clear = (n: number) => run({ mode: 'challenge', challengeLevel: n, completed: true });
    const [p, s] = applyRun(emptyProgress(), clear(3), 'A');
    expect(p.stageCleared).toBe(3);
    expect(applyRun(p, clear(2), 'A')[1].xpGained).toBeLessThan(s.xpGained);
    expect(applyRun(p, clear(2), 'A')[0].stageCleared).toBe(3);
  });

  it('survives corrupt or partial saves and round-trips good ones', () => {
    for (const bad of [null, 5, 'x', [], { xp: 'lots', modes: 3, leaderboard: { classic: [null, { name: 1 }] }, daily: null }]) {
      expect(reviveProgress(bad)).toEqual(emptyProgress());
    }
    const [p] = applyRun(emptyProgress(), run(), 'A');
    expect(reviveProgress(JSON.parse(JSON.stringify(p)))).toEqual(p);
  });

  it('levels line up with their thresholds', () => {
    for (let l = 1; l < 60; l++) {
      expect(levelFromXp(xpForLevel(l))).toBe(l);
      expect(levelFromXp(xpForLevel(l + 1) - 1)).toBe(l);
    }
  });
});

describe('audio', () => {
  it('plays the chosen song, and falls back when it is gone', () => {
    const own = { name: 'Mine', seconds: 60 };
    expect(new Set(SONGS.map((s) => s.id)).size).toBe(SONGS.length);
    expect(resolveSong('canon-in-d', null)).toMatchObject({ title: 'Canon in D', own: false });
    expect(resolveSong('own', own)).toMatchObject({ title: 'Mine', own: true });
    for (const id of ['own', 'random', 'deleted-song']) expect(resolveSong(id, null, 0.999)).toMatchObject({ song: SONGS.at(-1), own: false });
    expect(describeChoice('own', null)).toBe('Surprise me');
  });

  it('every song parses into the playable range', () => {
    for (const s of SONGS) for (const n of s.notes) expect(n >= 48 && n <= 91).toBe(true);
  });
  it('renders clean notes at the right pitch', () => {
    const a4 = renderPiano(69);
    expect(a4.every((x) => Number.isFinite(x) && Math.abs(x) <= 0.901)).toBe(true);
    let crossings = 0;
    // Late in the note only the fundamental is left, so zero crossings give its pitch.
    for (let i = 18000; i < 30000; i++) if (a4[i - 1] <= 0 && a4[i] > 0) crossings++;
    expect(Math.abs(crossings * 2 - 440)).toBeLessThan(6);
  });
});
