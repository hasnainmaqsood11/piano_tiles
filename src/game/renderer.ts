import { VISIBLE_ROWS, type GameEngine } from './engine';
import { Geometry } from './geometry';
import { alpha, mix, type Theme } from './themes';
import { LANES, type Tile } from './types';

const GAP = 0.03;
const LIP = 0.026;
const DANGER = '#ff3b6b';
const MAX_PARTICLES = 220;

interface Particle {
  life: number; ttl: number; x: number; y: number; vx: number; vy: number; size: number; color: string; gravity: number;
}
interface Ripple { x: number; y: number; age: number; size: number }
interface Float { x: number; y: number; age: number; text: string; color: string }
interface Mark { lane: number; row: number; age: number; fatal: boolean }
interface Mote { x: number; y: number; r: number; speed: number; phase: number }

export interface RendererOptions {
  theme: Theme;
  light: boolean;
  reducedMotion: boolean;
}

/** Draws a GameEngine. Everything static is painted once and reused each frame. */
export class BoardRenderer {
  geometry = new Geometry(1, 1);
  private ctx: CanvasRenderingContext2D;
  private backdrop = document.createElement('canvas');
  private spark = document.createElement('canvas');
  private glow = document.createElement('canvas');
  private dpr = 1;
  private tileFill!: CanvasGradient;
  private particles: Particle[] = [];
  private cursor = 0;
  private ripples: Ripple[] = [];
  private floats: Float[] = [];
  private marks: Mark[] = [];
  private motes: Mote[] = [];
  private pulse = 0;
  private shake = 0;
  private flash = 0;
  private time = 0;

  constructor(private canvas: HTMLCanvasElement, private options: RendererOptions) {
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas is not available on this device.');
    this.ctx = ctx;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({ life: 0, ttl: 1, x: 0, y: 0, vx: 0, vy: 0, size: 1, color: '#fff', gravity: 0 });
    }
    this.resize();
  }

  setOptions(options: RendererOptions): void {
    this.options = options;
    this.paintStatic();
  }

  /** Matches the backing store to the element. Returns false when nothing changed. */
  resize(): boolean {
    const w = Math.max(1, this.canvas.clientWidth);
    const h = Math.max(1, this.canvas.clientHeight);
    // Past 2x the eye gains nothing here and the fill cost doubles.
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    if (w === this.geometry.width && h === this.geometry.height && dpr === this.dpr) return false;
    this.dpr = dpr;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.geometry = new Geometry(w, h);
    this.motes = Array.from({ length: this.options.reducedMotion ? 0 : 26 }, () => ({
      x: Math.random() * w, y: Math.random() * h, r: 1 + Math.random() * 2.4, speed: 8 + Math.random() * 22, phase: Math.random() * 6.3,
    }));
    this.paintStatic();
    return true;
  }

  // ---- static layers -------------------------------------------------------

  private paintStatic(): void {
    const { theme, light } = this.options;
    const { width: w, height: h, cx } = this.geometry;
    const g = this.geometry;
    this.backdrop.width = this.canvas.width;
    this.backdrop.height = this.canvas.height;
    const c = this.backdrop.getContext('2d', { alpha: false })!;
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const lift = light ? 0.42 : 0;
    const sky = theme.sky.map((s) => mix(s, '#ffffff', lift));
    const bg = c.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, sky[0]);
    bg.addColorStop(0.52, sky[1]);
    bg.addColorStop(1, sky[2]);
    c.fillStyle = bg;
    c.fillRect(0, 0, w, h);

    // Light rings rising behind the horizon.
    const R = Math.max(w * 0.5, h * 0.3);
    const ringY = h * 0.13;
    const haze = c.createRadialGradient(cx, ringY, 0, cx, ringY, R * 1.9);
    haze.addColorStop(0, alpha(theme.ring, light ? 0.5 : 0.42));
    haze.addColorStop(1, alpha(theme.ring, 0));
    c.fillStyle = haze;
    c.fillRect(0, 0, w, h);
    for (const [radius, thick, a] of [[0.62, 0.15, 0.3], [1.02, 0.09, 0.2], [1.42, 0.2, 0.11]]) {
      c.beginPath();
      c.arc(cx, ringY, R * radius, 0, Math.PI * 2);
      c.lineWidth = R * thick;
      c.strokeStyle = alpha(theme.ring, a);
      c.stroke();
      for (const side of [-1, 1]) {
        c.beginPath();
        c.arc(cx, ringY, R * radius + (side * R * thick) / 2, 0, Math.PI * 2);
        c.lineWidth = 1.4;
        c.strokeStyle = alpha('#ffffff', a * 1.5);
        c.stroke();
      }
    }

    // Glass lanes.
    for (let lane = 0; lane < LANES; lane++) {
      this.quad(c, lane, lane + 1, -0.02, 1.02, 20);
      const fill = c.createLinearGradient(0, 0, 0, h);
      const boost = lane % 2 ? 0.05 : 0;
      fill.addColorStop(0, alpha('#ffffff', 0.05 + boost));
      fill.addColorStop(1, alpha('#ffffff', 0.24 + boost));
      c.fillStyle = fill;
      c.fill();
    }

    // Rails: a soft bloom, then a bright core that thickens towards the player.
    for (let u = 0; u <= LANES; u++) {
      const outer = u === 0 || u === LANES;
      for (const [scale, color, blur] of [[2.2, alpha(theme.edge, 0.4), 16], [1, theme.rail, 6]] as const) {
        c.save();
        c.shadowColor = outer ? theme.ring : theme.edge;
        c.shadowBlur = blur * this.dpr;
        c.beginPath();
        for (let i = 0; i <= 28; i++) {
          const v = -0.02 + (i / 28) * 1.04;
          c.lineTo(g.x(u, v) - this.railWidth(v, outer) * scale, g.y(v));
        }
        for (let i = 28; i >= 0; i--) {
          const v = -0.02 + (i / 28) * 1.04;
          c.lineTo(g.x(u, v) + this.railWidth(v, outer) * scale, g.y(v));
        }
        c.closePath();
        c.fillStyle = color;
        c.fill();
        c.restore();
      }
    }

    // Reused sprites.
    this.paintSprite(this.spark, 32, '#ffffff', theme.edge);
    this.paintSprite(this.glow, 128, theme.edge, theme.edge);

    this.tileFill = this.ctx.createLinearGradient(0, 0, 0, h);
    this.tileFill.addColorStop(0, theme.tile[0]);
    this.tileFill.addColorStop(0.75, theme.tile[1]);
    this.tileFill.addColorStop(1, theme.tile[1]);
  }

  private railWidth(v: number, outer: boolean): number {
    return (0.55 + 1.5 * Math.max(0, v)) * (outer ? 1.5 : 1);
  }

  private paintSprite(target: HTMLCanvasElement, size: number, core: string, rim: string): void {
    target.width = target.height = size;
    const c = target.getContext('2d')!;
    const half = size / 2;
    const fill = c.createRadialGradient(half, half, 0, half, half, half);
    fill.addColorStop(0, alpha(core, 1));
    fill.addColorStop(0.25, alpha(rim, 0.55));
    fill.addColorStop(1, alpha(rim, 0));
    c.fillStyle = fill;
    c.fillRect(0, 0, size, size);
  }

  /** Traces the curved four-sided patch between two lane positions and two depths. */
  private quad(c: CanvasRenderingContext2D, u0: number, u1: number, v0: number, v1: number, steps: number): void {
    const g = this.geometry;
    c.beginPath();
    for (let i = 0; i <= steps; i++) {
      const v = v0 + ((v1 - v0) * i) / steps;
      c.lineTo(g.x(u0, v), g.y(v));
    }
    for (let i = steps; i >= 0; i--) {
      const v = v0 + ((v1 - v0) * i) / steps;
      c.lineTo(g.x(u1, v), g.y(v));
    }
    c.closePath();
  }

  // ---- frame ---------------------------------------------------------------

  render(engine: GameEngine, dt: number): void {
    const c = this.ctx;
    const { width: w, height: h } = this.geometry;
    this.time += dt;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.globalAlpha = 1;
    c.drawImage(this.backdrop, 0, 0);
    let sx = 0;
    if (this.shake > 0.01 && !this.options.reducedMotion) {
      sx = Math.sin(this.time * 90) * this.shake * 9;
      this.shake *= Math.exp(-dt * 9);
    }
    c.setTransform(this.dpr, 0, 0, this.dpr, sx * this.dpr, 0);

    this.drawAmbient(dt);
    for (const tile of engine.tiles) {
      if (tile.row > engine.scroll + VISIBLE_ROWS + 0.2) break;
      this.drawTile(tile, engine);
    }
    this.drawMarks(engine, dt);
    this.drawEffects(dt);

    if (this.flash > 0.01) {
      c.fillStyle = alpha(DANGER, this.flash * 0.32);
      c.fillRect(-20, 0, w + 40, h);
      this.flash *= Math.exp(-dt * 5);
    }
  }

  private drawAmbient(dt: number): void {
    const c = this.ctx;
    const { width: w, height: h, cx } = this.geometry;
    if (this.pulse > 0.01) {
      const R = Math.max(w * 0.5, h * 0.3);
      c.beginPath();
      c.arc(cx, h * 0.13, R * (1.24 - this.pulse * 0.22), 0, Math.PI * 2);
      c.lineWidth = 2 + this.pulse * 5;
      c.strokeStyle = alpha(this.options.theme.ring, this.pulse * 0.6);
      c.stroke();
      this.pulse *= Math.exp(-dt * 5);
    }
    for (const m of this.motes) {
      m.y -= m.speed * dt;
      if (m.y < -6) {
        m.y = h + 6;
        m.x = Math.random() * w;
      }
      c.globalAlpha = 0.25 + 0.25 * Math.sin(this.time * 1.4 + m.phase);
      const size = m.r * 5;
      c.drawImage(this.spark, m.x + Math.sin(this.time * 0.6 + m.phase) * 10 - size / 2, m.y - size / 2, size, size);
    }
    c.globalAlpha = 1;
  }

  private drawTile(tile: Tile, engine: GameEngine): void {
    const c = this.ctx;
    const g = this.geometry;
    const { theme } = this.options;
    const v0 = g.depthOfRow(tile.row + tile.len, engine.scroll);
    const v1 = g.depthOfRow(tile.row, engine.scroll) - LIP;
    if (v0 > 1.06 || v1 < -0.12) return;
    const u0 = tile.lane + GAP;
    const u1 = tile.lane + 1 - GAP;
    const steps = tile.len > 1 ? 9 : 5;
    const mid = tile.lane + 0.5;

    if (tile.state === 'done') {
      // A struck tile stays as clear glass: it shows the path you played.
      const heat = Math.max(0, 1 - (engine.clock - tile.hitAt) / 0.3);
      this.quad(c, u0, u1, v0, v1 + LIP, steps);
      c.fillStyle = alpha(theme.edge, 0.13 + heat * 0.6);
      c.fill();
      return;
    }

    const holding = tile.state === 'holding';
    const lost = tile.state === 'missed';
    const blink = lost && Math.sin(engine.clock * 22) > 0;

    // Light spilling from under the front edge.
    const yEdge = g.y(v1 + LIP);
    const span = g.x(u1, v1) - g.x(u0, v1);
    c.globalAlpha = holding ? 0.95 : 0.6;
    c.drawImage(this.glow, g.x(mid, v1) - span * 0.72, yEdge - span * 0.26, span * 1.44, span * 0.52);
    c.globalAlpha = 1;

    this.quad(c, u0, u1, v0, v1, steps);
    c.fillStyle = lost ? (blink ? DANGER : '#8f1d44') : this.tileFill;
    c.fill();
    // A faint sheen along the far edge keeps dark tiles from looking flat.
    c.strokeStyle = alpha('#ffffff', 0.16);
    c.lineWidth = 1;
    c.stroke();

    // The lit front edge.
    this.quad(c, u0, u1, v1, v1 + LIP, 1);
    c.fillStyle = lost ? '#ff9db4' : tile.bonusTime ? '#ffd76a' : theme.edge;
    c.fill();
    c.fillStyle = 'rgba(255,255,255,.9)';
    c.fillRect(g.x(u0, v1), g.y(v1), span, 1.6);

    if (tile.len > 1) this.drawHold(tile, v0, v1, mid);
    else if (tile.bonusTime) this.drawClock(mid, (v0 + v1) / 2, span);
    if (engine.phase === 'ready' && tile.row === 0) this.drawStartCue(mid, (v0 + v1) / 2, span);
  }

  private drawHold(tile: Tile, v0: number, v1: number, mid: number): void {
    const c = this.ctx;
    const g = this.geometry;
    const from = v1 - 0.075;
    const to = v0 + 0.05;
    const reach = tile.state === 'holding' ? tile.held : 0;
    const beam = (a: number, b: number, width: number, color: string) => {
      c.beginPath();
      for (let i = 0; i <= 8; i++) {
        const v = a + ((b - a) * i) / 8;
        c.lineTo(g.x(mid, v), g.y(v));
      }
      c.lineWidth = width;
      c.lineCap = 'round';
      c.strokeStyle = color;
      c.stroke();
    };
    const { theme } = this.options;
    beam(from, to, 9, alpha(theme.edge, 0.18));
    beam(from, to, 2.5, alpha('#ffffff', 0.75));
    if (reach > 0) beam(from, from + (to - from) * reach, 9, theme.edge);
    const v = from + (to - from) * reach;
    const r = this.geometry.near * 0.034;
    c.beginPath();
    c.ellipse(g.x(mid, v), g.y(v), r, r * 0.72, 0, 0, Math.PI * 2);
    c.fillStyle = reach > 0 ? '#ffffff' : theme.tile[1];
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = '#ffffff';
    c.stroke();
  }

  private drawClock(mid: number, v: number, span: number): void {
    const c = this.ctx;
    const x = this.geometry.x(mid, v);
    const y = this.geometry.y(v);
    const r = span * 0.17;
    c.strokeStyle = '#ffd76a';
    c.lineWidth = 2.5;
    c.lineCap = 'round';
    c.beginPath();
    c.arc(x, y, r, 0, Math.PI * 2);
    c.moveTo(x, y - r * 0.6);
    c.lineTo(x, y);
    c.lineTo(x + r * 0.45, y + r * 0.2);
    c.stroke();
  }

  private drawStartCue(mid: number, v: number, span: number): void {
    const c = this.ctx;
    const x = this.geometry.x(mid, v);
    const y = this.geometry.y(v);
    const beat = this.options.reducedMotion ? 0.5 : 0.5 + 0.5 * Math.sin(this.time * 4);
    c.strokeStyle = alpha(this.options.theme.edge, 0.9 - beat * 0.7);
    c.lineWidth = 2.5;
    c.beginPath();
    c.ellipse(x, y, span * (0.3 + beat * 0.14), span * (0.22 + beat * 0.1), 0, 0, Math.PI * 2);
    c.stroke();
    c.fillStyle = '#ffffff';
    c.font = `${Math.round(span * 0.2)}px "Tilt Neon", sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText('Start', x, y + 1);
  }

  private drawMarks(engine: GameEngine, dt: number): void {
    const c = this.ctx;
    const g = this.geometry;
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const m = this.marks[i];
      m.age += dt;
      if (!m.fatal && m.age > 0.45) {
        this.marks.splice(i, 1);
        continue;
      }
      const a = m.fatal ? (Math.sin(m.age * 20) > -0.2 ? 0.95 : 0.35) : 0.75 * (1 - m.age / 0.45);
      const v0 = g.depthOfRow(m.row + 1, engine.scroll);
      const v1 = g.depthOfRow(m.row, engine.scroll);
      if (v0 > 1.05 || v1 < -0.05) continue;
      this.quad(c, m.lane + GAP, m.lane + 1 - GAP, v0, v1, 5);
      c.fillStyle = alpha(DANGER, a);
      c.fill();
    }
  }

  private drawEffects(dt: number): void {
    const c = this.ctx;
    for (let i = this.ripples.length - 1; i >= 0; i--) {
      const r = this.ripples[i];
      r.age += dt;
      const t = r.age / 0.45;
      if (t >= 1) {
        this.ripples.splice(i, 1);
        continue;
      }
      c.beginPath();
      const size = r.size * (0.35 + 0.75 * (1 - (1 - t) ** 3));
      c.ellipse(r.x, r.y, size, size * 0.66, 0, 0, Math.PI * 2);
      c.lineWidth = 4 * (1 - t) + 0.5;
      c.strokeStyle = alpha('#ffffff', 0.85 * (1 - t));
      c.stroke();
    }
    for (const p of this.particles) {
      if (p.life <= 0) continue;
      p.life -= dt;
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const t = Math.max(0, p.life / p.ttl);
      const size = p.size * (0.4 + 0.6 * t);
      c.globalAlpha = t;
      if (p.color === 'spark') c.drawImage(this.spark, p.x - size * 2, p.y - size * 2, size * 4, size * 4);
      else {
        c.fillStyle = p.color;
        c.fillRect(p.x - size / 2, p.y - size, size, size * 2);
      }
    }
    c.globalAlpha = 1;
    for (let i = this.floats.length - 1; i >= 0; i--) {
      const f = this.floats[i];
      f.age += dt;
      const t = f.age / 0.9;
      if (t >= 1) {
        this.floats.splice(i, 1);
        continue;
      }
      c.globalAlpha = 1 - t * t;
      c.font = '26px "Tilt Neon", sans-serif';
      c.textAlign = 'center';
      c.textBaseline = 'middle';
      c.lineWidth = 5;
      c.lineJoin = 'round';
      c.strokeStyle = 'rgba(11,10,42,.75)';
      const y = f.y - 54 * (1 - (1 - t) ** 2);
      c.strokeText(f.text, f.x, y);
      c.fillStyle = f.color;
      c.fillText(f.text, f.x, y);
      c.globalAlpha = 1;
    }
  }

  // ---- triggers ------------------------------------------------------------

  private centre(lane: number, row: number, scroll: number): { x: number; y: number } {
    const v = Math.min(0.97, this.geometry.depthOfRow(row, scroll));
    return { x: this.geometry.x(lane + 0.5, v), y: this.geometry.y(v) };
  }

  private emit(x: number, y: number, vx: number, vy: number, size: number, ttl: number, color: string, gravity: number): void {
    const p = this.particles[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    Object.assign(p, { x, y, vx, vy, size, ttl, life: ttl, color, gravity });
  }

  strike(tile: Tile, scroll: number): void {
    const { x, y } = this.centre(tile.lane, tile.row + 0.45, scroll);
    this.pulse = 1;
    this.ripples.push({ x, y, age: 0, size: this.geometry.near / LANES / 1.5 });
    const count = this.options.reducedMotion ? 0 : 9;
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI * (0.1 + 0.8 * Math.random());
      const speed = 90 + Math.random() * 230;
      this.emit(x, y, Math.cos(angle) * speed, Math.sin(angle) * speed, 2.5 + Math.random() * 3.5, 0.35 + Math.random() * 0.35, 'spark', 520);
    }
  }

  label(lane: number, row: number, scroll: number, text: string, tone: 'good' | 'bad' = 'good'): void {
    const { x, y } = this.centre(lane, row, scroll);
    this.floats.push({ x, y, age: 0, text, color: tone === 'good' ? '#ffffff' : '#ff9db4' });
  }

  wrong(lane: number, row: number, tile: Tile | null, fatal: boolean): void {
    if (!tile) this.marks.push({ lane, row, age: 0, fatal });
    this.flash = fatal ? 1 : 0.55;
    this.shake = fatal ? 1 : 0.4;
  }

  /** New record or cleared stage. */
  celebrate(): void {
    if (this.options.reducedMotion) return;
    const { theme } = this.options;
    const { width: w, height: h } = this.geometry;
    const colors = [theme.edge, theme.ring, '#ffffff', theme.accent[0], theme.accent[1]];
    for (let i = 0; i < 170; i++) {
      const left = i % 2 === 0;
      const speed = h * (0.7 + Math.random() * 0.75);
      const angle = left ? -Math.PI * (0.28 + Math.random() * 0.17) : -Math.PI * (0.55 + Math.random() * 0.17);
      this.emit(left ? 0 : w, h * 0.92, Math.cos(angle) * speed * 0.8, Math.sin(angle) * speed,
        4 + Math.random() * 5, 1.6 + Math.random() * 1.4, colors[i % colors.length], h * 0.95);
    }
  }
}
