import { describe, expect, it } from 'vitest';
import { GameEngine, VISIBLE_ROWS, type EngineEvent } from './engine';
import { Geometry } from './geometry';
import { buildRules, dailyChallenge, STAGES } from './modes';
import { DIFFICULTIES, LANES, type Rules } from './types';

const DT = 1 / 60;

/** Plays like a person: taps whatever is due once it is comfortably in view. */
function play(rules: Rules, { maxTiles = Infinity, maxTime = 600, useKeys = false, holdOn = true } = {}) {
  const engine = new GameEngine(rules);
  const events: EngineEvent[] = [];
  engine.onEvent = (e) => events.push(e);
  let guard = 0;
  while (engine.phase !== 'over' && engine.time < maxTime && guard++ < maxTime * 120) {
    if (engine.tapped < maxTiles && (engine.phase === 'ready' || engine.phase === 'playing')) {
      const due = engine.tiles.find((t) => t.state === 'idle');
      if (due && due.row < engine.scroll + 1.6) {
        for (const t of engine.tiles.filter((x) => x.state === 'idle' && x.row === due.row)) {
          if (useKeys) engine.tapLane(t.lane, 900 + t.id);
          else engine.tapAt(t.lane, t.row + 0.5, t.id);
          if (!holdOn) engine.release(useKeys ? 900 + t.id : t.id);
        }
      }
    }
    engine.update(DT);
  }
  return { engine, events };
}

const start = (rules = buildRules('classic', 'normal', 1)) => {
  const engine = new GameEngine(rules);
  const first = engine.tiles[0];
  engine.tapAt(first.lane, 0.5, 1);
  return engine;
};

describe('board', () => {
  it('is contiguous, in range and reproducible from its seed', () => {
    for (let seed = 0; seed < 40; seed++) {
      const { engine } = play(buildRules('rush', 'normal', seed), { maxTime: 20 });
      const again = play(buildRules('rush', 'normal', seed), { maxTime: 20 }).engine;
      expect(again.tiles).toEqual(engine.tiles);
      let row = engine.tiles[0].row;
      for (const t of engine.tiles) {
        expect(t.lane).toBeGreaterThanOrEqual(0);
        expect(t.lane).toBeLessThan(LANES);
        expect(t.row === row || engine.tiles.some((o) => o.row + o.len === t.row)).toBe(true);
        row = t.row;
      }
      expect(engine.tiles.length).toBeLessThan(60); // old tiles are released
    }
  });
});

describe('rules', () => {
  it('waits for the first tap, and forgives strays before it', () => {
    const engine = new GameEngine(buildRules('classic', 'normal', 1));
    const before = engine.scroll;
    for (let i = 0; i < 100; i++) engine.update(DT);
    engine.tapAt((engine.tiles[0].lane + 1) % 4, 0.5, 1);
    expect(engine.phase).toBe('ready');
    expect(engine.scroll).toBe(before);
  });

  it('scores a tap and ends on a white tile', () => {
    const engine = start();
    expect(engine.score).toBe(10);
    const next = engine.tiles[1];
    const empty = [0, 1, 2, 3].find((l) => !engine.tiles.some((t) => t.lane === l && Math.abs(t.row - next.row) <= 1))!;
    engine.tapAt(empty, next.row + 0.5, 1);
    expect(engine.phase).toBe('ending');
    expect(engine.reason).toBe('wrong');
  });

  it('ends when a tile escapes, not before its top edge leaves', () => {
    const engine = start();
    const next = engine.tiles[1];
    while (engine.phase === 'playing') {
      expect(engine.scroll).toBeLessThan(next.row + next.len);
      engine.update(DT);
    }
    expect(engine.reason).toBe('missed');
  });

  it('ignores a double tap and a tap ahead of the queue', () => {
    const engine = start();
    const [first, , third] = engine.tiles;
    engine.tapAt(first.lane, 0.5, 2);
    engine.tapAt(third.lane, third.row + 0.5, 3);
    expect(engine.phase).toBe('playing');
    expect(engine.tapped).toBe(1);
  });

  it('speeds up as tiles are tapped, up to the cap', () => {
    const { engine } = play(buildRules('classic', 'normal', 3), { maxTime: 120 });
    expect(engine.topSpeed).toBeGreaterThan(8);
    expect(engine.topSpeed).toBeLessThanOrEqual(9.5);
    expect(engine.phase).toBe('playing');
  });

  it('takes two fingers for a chord, in either order', () => {
    const engine = new GameEngine({ ...buildRules('classic', 'normal', 5), chordChance: 1, holdChance: 0 });
    while (engine.tapped < 12) {
      const due = engine.tiles.find((t) => t.state === 'idle')!;
      const row = engine.tiles.filter((t) => t.row === due.row);
      [...row].reverse().forEach((t, i) => engine.tapAt(t.lane, t.row + 0.5, i));
      engine.update(DT);
    }
    expect(engine.mistakes).toBe(0);
  });

  it('pays for a full hold and not for an early release', () => {
    const rules = { ...buildRules('classic', 'normal', 5), holdChance: 1 };
    expect(play(rules, { maxTime: 15 }).engine.holds).toBeGreaterThan(4);
    const early = play(rules, { maxTime: 15, holdOn: false }).engine;
    expect(early.holds).toBe(0);
    expect(early.mistakes).toBe(0);
  });

  it('freezes completely while paused', () => {
    const engine = start();
    engine.update(DT);
    engine.pause();
    const { scroll, time } = engine;
    for (let i = 0; i < 50; i++) engine.update(DT);
    engine.tapAt(0, scroll + 1, 1);
    expect([engine.scroll, engine.time, engine.phase]).toEqual([scroll, time, 'paused']);
    engine.resume();
    engine.update(DT);
    expect(engine.scroll).toBeGreaterThan(scroll);
  });
});

describe('modes', () => {
  it.each(DIFFICULTIES)('arcade runs its clock out and survives mistakes (%s)', (difficulty) => {
    const { engine, events } = play(buildRules('arcade', difficulty, 2));
    expect(engine.reason).toBe('time');
    expect(engine.time).toBeGreaterThan(60); // clock tiles extended it
    expect(events.some((e) => e.type === 'bonusTime')).toBe(true);
    expect(engine.score).toBeGreaterThan(engine.tapped * engine.rules.pointsPerTile * 2);
    const idle = play(buildRules('arcade', difficulty, 2), { maxTiles: 5 }).engine;
    expect(idle.mistakes).toBeGreaterThan(5);
    expect(idle.reason).toBe('time');
    expect(idle.time).toBeLessThan(60);
  });

  it('zen never ends by itself and waits for the player', () => {
    const { engine } = play(buildRules('zen', 'normal', 4), { maxTiles: 10, maxTime: 60 });
    expect(engine.phase).toBe('playing');
    expect(engine.waiting).toBe(true);
    expect(engine.mistakes).toBe(0);
    engine.pause();
    engine.finish();
    for (let i = 0; i < 90; i++) engine.update(DT);
    expect(engine.phase).toBe('over');
    expect(engine.reason).toBe('finished');
  });

  it('rush surges and outpaces classic', () => {
    const rush = play(buildRules('rush', 'normal', 6), { maxTime: 40 });
    const classic = play(buildRules('classic', 'normal', 6), { maxTime: 40 });
    expect(rush.events.filter((e) => e.type === 'surge').length).toBeGreaterThan(4);
    expect(rush.engine.topSpeed).toBeGreaterThan(classic.engine.topSpeed);
  });

  it.each(STAGES)('challenge stage $level ($title) can be cleared by touch and keyboard', (stage) => {
    for (const useKeys of [false, true]) {
      for (let seed = 1; seed < 9; seed++) {
        const { engine } = play(buildRules('challenge', 'hard', seed, { stage }), { useKeys });
        expect(engine.reason).toBe('complete');
      }
    }
  });

  it('challenge stages can be lost', () => {
    for (const stage of STAGES) {
      const { engine } = play(buildRules('challenge', 'normal', 3, { stage }), { maxTiles: 3 });
      expect(engine.reason).not.toBe('complete');
    }
  });

  it('every daily challenge for two years can be cleared, and is the same all day', () => {
    const day = new Date(2026, 0, 1);
    for (let i = 0; i < 730; i++, day.setDate(day.getDate() + 1)) {
      const key = day.toISOString().slice(0, 10);
      const a = buildRules('daily', 'easy', 1, { daily: dailyChallenge(key) });
      expect(buildRules('daily', 'hard', 99, { daily: dailyChallenge(key) })).toEqual(a);
      expect(play(a).engine.reason).toBe('complete');
    }
  });
});

describe('geometry', () => {
  it('maps a tap back to the tile drawn under it, on every screen shape', () => {
    for (const [w, h] of [[320, 568], [390, 844], [768, 1024], [1440, 900], [844, 390]]) {
      const g = new Geometry(w, h);
      const scroll = 12.3;
      for (let lane = 0; lane < LANES; lane++) {
        for (let row = 13; row < 12 + VISIBLE_ROWS; row++) {
          const v = g.depthOfRow(row + 0.5, scroll);
          const hit = g.locate(g.x(lane + 0.5, v), g.y(v), scroll)!;
          expect(hit.lane).toBe(lane);
          expect(hit.row).toBeCloseTo(row + 0.5, 5);
        }
      }
    }
  });
});
