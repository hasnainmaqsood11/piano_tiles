import { VISIBLE_ROWS } from './engine';
import { LANES } from './types';

/**
 * The runway: lanes start narrow at the horizon and flare towards the player.
 * `v` is depth, 0 at the top edge and 1 at the bottom. The drawing and the hit
 * test share this one mapping, so what you see is exactly what you tap.
 */
export class Geometry {
  readonly near: number;
  readonly far: number;
  readonly cx: number;

  constructor(readonly width: number, readonly height: number) {
    this.near = Math.min(width * 0.97, height * 0.82);
    this.far = this.near * 0.66;
    this.cx = width / 2;
  }

  /** Board width at a depth. */
  spread(v: number): number {
    const d = Math.max(0, v);
    return this.far + (this.near - this.far) * d * d * Math.sqrt(d);
  }

  /** `u` runs 0..LANES across the board. */
  x(u: number, v: number): number {
    return this.cx + (u / LANES - 0.5) * this.spread(v);
  }

  y(v: number): number {
    return this.height * v * (0.74 + 0.26 * v);
  }

  depthOfRow(row: number, scroll: number): number {
    return 1 - (row - scroll) / VISIBLE_ROWS;
  }

  /** Screen point to lane and world row. Null when the tap is well off the board. */
  locate(px: number, py: number, scroll: number): { lane: number; row: number } | null {
    const v = (-0.74 + Math.sqrt(0.74 * 0.74 + (4 * 0.26 * Math.max(0, py)) / this.height)) / 0.52;
    const u = ((px - this.cx) / this.spread(v) + 0.5) * LANES;
    if (u < -0.5 || u > LANES + 0.5) return null;
    return {
      lane: Math.min(LANES - 1, Math.max(0, Math.floor(u))),
      row: scroll + (1 - v) * VISIBLE_ROWS,
    };
  }
}
