/**
 * The landing page's living background: a piano keyboard curving away like the
 * edge of a planet, with notes rising from each key that lights up, over
 * drifting tiles and light. One canvas, pre-drawn sprites, no blur per frame.
 */
const TAU = Math.PI * 2;
const VIOLET = '#a94dff';
const CYAN = '#4fe3ff';
const BLUE = '#4d7dff';
const COLORS = [VIOLET, CYAN, BLUE];
/** White keys with a black key on their right. */
const HAS_BLACK = [true, true, false, true, true, true, false];

interface Drifter { x: number; y: number; depth: number; size: number; speed: number; spin: number; angle: number; phase: number; sprite: HTMLCanvasElement }
interface Note { x: number; y: number; vx: number; vy: number; age: number; size: number; phase: number; sprite: HTMLCanvasElement }

function sprite(size: number, draw: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const c = canvas.getContext('2d')!;
  c.translate(size / 2, size / 2);
  draw(c);
  return canvas;
}

const glowSprite = (color: string) => sprite(64, (c) => {
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 32);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.18, color);
  g.addColorStop(1, `${color}00`);
  c.fillStyle = g;
  c.fillRect(-32, -32, 64, 64);
});

const noteSprite = (color: string, pair: boolean) => sprite(96, (c) => {
  c.shadowColor = color;
  c.shadowBlur = 16;
  c.fillStyle = c.strokeStyle = '#ffffff';
  c.lineWidth = 4.5;
  c.lineCap = c.lineJoin = 'round';
  const head = (x: number, y: number) => {
    c.beginPath();
    c.ellipse(x, y, 9.5, 7, -0.35, 0, TAU);
    c.fill();
  };
  c.beginPath();
  if (pair) {
    head(-15, 20);
    head(15, 14);
    c.beginPath();
    c.moveTo(-7, 18);
    c.lineTo(-7, -18);
    c.lineTo(23, -24);
    c.lineTo(23, 12);
    c.stroke();
    c.lineWidth = 8;
    c.beginPath();
    c.moveTo(-6, -15);
    c.lineTo(22, -21);
    c.stroke();
  } else {
    head(-6, 20);
    c.beginPath();
    c.moveTo(2, 18);
    c.lineTo(2, -24);
    c.quadraticCurveTo(6, -10, 17, -3);
    c.stroke();
  }
});

const tileSprite = (color: string) => sprite(160, (c) => {
  c.shadowColor = color;
  c.shadowBlur = 24;
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(-28, -46, 56, 96, 7);
  c.fill();
  c.shadowBlur = 0;
  const face = c.createLinearGradient(0, -46, 0, 42);
  face.addColorStop(0, '#33207a');
  face.addColorStop(1, '#0a0518');
  c.fillStyle = face;
  c.beginPath();
  c.roundRect(-27, -45, 54, 87, 6);
  c.fill();
  c.strokeStyle = 'rgba(255,255,255,.28)';
  c.stroke();
});

export class LandingScene {
  private ctx: CanvasRenderingContext2D;
  private glows = COLORS.map(glowSprite);
  private notes = COLORS.flatMap((c) => [noteSprite(c, false), noteSprite(c, true)]);
  private tiles = COLORS.map(tileSprite);
  private motes: Drifter[] = [];
  private floaters: Drifter[] = [];
  private rising: Note[] = [];
  private lit = new Map<number, number>();
  private width = 0;
  private height = 0;
  private dpr = 1;
  private frame = 0;
  private last = 0;
  private time = 0;
  private nextKey = 0;
  private melody = 0;
  private scroll = 0;
  private pointer = { x: 0, y: 0, atX: 0, atY: 0 };
  /** Rises to 1 as the player starts the game. */
  private launch = 0;
  private launching = false;
  private cost = 16;
  private slow = 0;

  constructor(private canvas: HTMLCanvasElement, private still: boolean) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('No canvas');
    this.ctx = ctx;
    this.resize();
    if (still) this.time = 3;
  }

  resize(): void {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    if (!w || !h) return;
    // Phones fire resize as the address bar slides away. Only a new width reshuffles the scene.
    const fresh = w !== this.width;
    this.width = w;
    this.height = h;
    this.dpr = Math.min(this.slow ? 1 : 1.75, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(w * this.dpr);
    this.canvas.height = Math.round(h * this.dpr);
    if (fresh) {
      const make = (depth: number, size: number, set: HTMLCanvasElement[]): Drifter => ({
        x: Math.random() * w, y: Math.random() * h, depth, size, speed: 6 + depth * 16, spin: (Math.random() - 0.5) * 0.22,
        angle: (Math.random() - 0.5) * 1.1, phase: Math.random() * TAU, sprite: set[Math.floor(Math.random() * set.length)],
      });
      const area = Math.min(1.9, (w * h) / 330_000);
      this.motes = Array.from({ length: Math.round(26 * area) }, () => make(0.15 + Math.random() * 0.75, 4 + Math.random() * 13, this.glows));
      this.floaters = Array.from({ length: Math.round(6 + 3 * area) }, (_, i) => {
        const depth = 0.25 + Math.random() * 0.7;
        const d = make(depth, 46 + depth * 74, this.tiles);
        // Keep tiles to the sides, so the words stay clear.
        const lane = Math.random() * 0.24;
        d.x = w * (i % 2 ? lane : 1 - lane);
        return d;
      });
    }
    if (this.still || !this.frame) this.draw(0);
  }

  start(): void {
    if (this.still || this.frame) return;
    this.last = performance.now();
    this.frame = requestAnimationFrame(this.tick);
  }

  stop(): void {
    cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  setScroll(y: number): void {
    this.scroll = y;
    if (this.still) this.draw(0);
  }

  point(x: number, y: number): void {
    this.pointer.x = x / this.width - 0.5;
    this.pointer.y = y / this.height - 0.5;
    const key = this.keyAt(x, y);
    if (key !== null && (this.lit.get(key) ?? 0) < 0.6) this.strike(key);
  }

  burst(): void {
    this.launching = true;
  }

  private tick = (now: number): void => {
    this.frame = requestAnimationFrame(this.tick);
    const elapsed = now - this.last;
    this.last = now;
    // A phone that cannot keep up gets fewer pixels, once.
    this.cost += (Math.min(100, elapsed) - this.cost) * 0.05;
    if (!this.slow && this.time > 2 && this.cost > 26) {
      this.slow = 1;
      this.motes.length = Math.ceil(this.motes.length / 2);
      this.resize();
    }
    this.draw(Math.min(0.05, elapsed / 1000));
  };

  // ---- the keyboard --------------------------------------------------------

  private get arc() {
    const { width: w, height: h } = this;
    const radius = Math.max(w * 1.15, 640);
    const key = Math.min(64, Math.max(38, w / 13));
    const length = Math.min(190, h * 0.21);
    const rise = Math.min(h * 0.205, 180);
    return { cx: w / 2, cy: h - rise + radius - this.scroll, radius, length, step: key / radius };
  }

  private turn(): number {
    return this.time * 0.35;
  }

  private keyAt(x: number, y: number): number | null {
    const a = this.arc;
    const d = Math.hypot(x - a.cx, y - a.cy);
    if (d > a.radius || d < a.radius - a.length) return null;
    return Math.floor(Math.atan2(x - a.cx, a.cy - y) / a.step + this.turn());
  }

  private strike(key: number): void {
    this.lit.set(key, 1);
    const a = this.arc;
    const angle = (key + 0.5 - this.turn()) * a.step;
    if (this.rising.length < 14) {
      this.rising.push({
        x: a.cx + Math.sin(angle) * a.radius, y: a.cy - Math.cos(angle) * a.radius, vx: Math.sin(angle) * 34 + (Math.random() - 0.5) * 22,
        vy: -(62 + Math.random() * 46), age: 0, size: 34 + Math.random() * 26, phase: Math.random() * TAU,
        sprite: this.notes[Math.floor(Math.random() * this.notes.length)],
      });
    }
  }

  private wedge(c: CanvasRenderingContext2D, a: LandingScene['arc'], from: number, to: number, outer: number, inner: number): void {
    c.beginPath();
    c.moveTo(a.cx + Math.sin(from) * outer, a.cy - Math.cos(from) * outer);
    c.lineTo(a.cx + Math.sin(to) * outer, a.cy - Math.cos(to) * outer);
    c.lineTo(a.cx + Math.sin(to) * inner, a.cy - Math.cos(to) * inner);
    c.lineTo(a.cx + Math.sin(from) * inner, a.cy - Math.cos(from) * inner);
    c.closePath();
  }

  private drawKeyboard(dt: number): void {
    const c = this.ctx;
    const a = this.arc;
    if (a.cy - a.radius > this.height || a.cy - a.radius + a.length < -60) return;
    const reach = Math.asin(Math.min(1, (this.width / 2 + 60) / a.radius));
    const offset = this.turn();
    const first = Math.floor(offset - reach / a.step);
    const last = Math.ceil(offset + reach / a.step);
    const outer = a.radius;
    const inner = a.radius - a.length;
    const gap = a.step * 0.035;

    // Light from beyond the horizon.
    const halo = c.createRadialGradient(a.cx, a.cy, outer - 30, a.cx, a.cy, outer + 150);
    halo.addColorStop(0, 'rgba(190,120,255,0)');
    halo.addColorStop(0.16, 'rgba(190,120,255,.55)');
    halo.addColorStop(0.34, 'rgba(120,70,255,.26)');
    halo.addColorStop(1, 'rgba(70,40,220,0)');
    c.fillStyle = halo;
    c.fillRect(0, a.cy - outer - 150, this.width, 150 + a.length + this.height * 0.2);

    const ivory = c.createRadialGradient(a.cx, a.cy, inner, a.cx, a.cy, outer);
    ivory.addColorStop(0, '#180b3a');
    ivory.addColorStop(0.55, '#4a2a9c');
    ivory.addColorStop(1, '#d9c8ff');
    for (let k = first; k <= last; k++) {
      const from = (k - offset) * a.step;
      this.wedge(c, a, from + gap, from + a.step - gap, outer, inner);
      c.fillStyle = ivory;
      c.fill();
      const light = this.lit.get(k) ?? 0;
      if (light > 0.02) {
        c.globalAlpha = light;
        c.fillStyle = k % 2 ? CYAN : '#c98bff';
        c.fill();
        const mid = from + a.step / 2;
        const x = a.cx + Math.sin(mid) * outer;
        const y = a.cy - Math.cos(mid) * outer;
        const size = 190 * light + 60;
        c.drawImage(this.glows[k % 2 ? 1 : 0], x - size / 2, y - size / 2, size, size);
        c.globalAlpha = 1;
        this.lit.set(k, light * Math.exp(-dt * 2.6));
      } else if (light) this.lit.delete(k);
    }
    for (let k = first; k <= last; k++) {
      if (!HAS_BLACK[((k % 7) + 7) % 7]) continue;
      const at = (k + 1 - offset) * a.step;
      this.wedge(c, a, at - a.step * 0.29, at + a.step * 0.29, outer + 1, outer - a.length * 0.56);
      c.fillStyle = '#0a0418';
      c.fill();
      this.wedge(c, a, at - a.step * 0.25, at + a.step * 0.25, outer - a.length * 0.52, outer - a.length * 0.56);
      c.fillStyle = CYAN;
      c.fill();
    }
    // The lit rim.
    c.beginPath();
    c.arc(a.cx, a.cy, outer, -Math.PI / 2 - reach, -Math.PI / 2 + reach);
    c.lineWidth = 7;
    c.strokeStyle = 'rgba(169,77,255,.45)';
    c.stroke();
    c.lineWidth = 2;
    c.strokeStyle = '#ffffff';
    c.stroke();
  }

  // ---- frame ---------------------------------------------------------------

  private draw(dt: number): void {
    const c = this.ctx;
    const { width: w, height: h, pointer: p } = this;
    this.time += dt;
    p.atX += (p.x - p.atX) * Math.min(1, dt * 4);
    p.atY += (p.y - p.atY) * Math.min(1, dt * 4);
    if (this.launching) this.launch = Math.min(1, this.launch + dt * 1.6);
    const rush = this.launch * this.launch;

    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.clearRect(0, 0, w, h);

    const drift = (d: Drifter, wobble: number) => {
      d.y -= (d.speed + rush * 900 * d.depth) * dt;
      const margin = d.size;
      if (d.y < -margin) d.y += h + margin * 2;
      const span = h + margin * 2;
      const y = ((((d.y - this.scroll * d.depth * 0.45 + margin) % span) + span) % span) - margin;
      return { x: d.x + Math.sin(this.time * 0.5 + d.phase) * wobble - p.atX * d.depth * 60, y: y - p.atY * d.depth * 40 };
    };
    for (const m of this.motes) {
      const at = drift(m, 14);
      c.globalAlpha = 0.35 + 0.35 * Math.sin(this.time * 1.3 + m.phase);
      c.drawImage(m.sprite, at.x - m.size / 2, at.y - m.size / 2, m.size, m.size);
    }
    for (const t of this.floaters) {
      const at = drift(t, 18);
      t.angle += t.spin * dt;
      // A slow tumble, faked by squeezing the width.
      const turn = 0.72 + 0.28 * Math.cos(this.time * 0.7 + t.phase);
      c.globalAlpha = 0.22 + t.depth * 0.5;
      c.save();
      c.translate(at.x, at.y);
      c.rotate(t.angle);
      c.drawImage(t.sprite, (-t.size * turn) / 2, -t.size / 2, t.size * turn, t.size);
      c.restore();
    }
    c.globalAlpha = 1;

    if (!this.still) {
      this.nextKey -= dt;
      if (this.nextKey <= 0) {
        const span = Math.max(3, Math.floor(w / 2 / (this.arc.step * this.arc.radius)) - 1);
        this.melody = Math.max(-span, Math.min(span, this.melody + Math.round((Math.random() - 0.5) * 7) || 1));
        this.strike(Math.floor(this.turn()) + this.melody);
        this.nextKey = this.launching ? 0.05 : 0.42 + (Math.random() < 0.3 ? 0.42 : 0);
      }
    } else if (this.lit.size === 0) [-4, -1, 2, 5].forEach((k) => this.lit.set(Math.floor(this.turn()) + k, 0.8));
    this.drawKeyboard(dt);

    for (let i = this.rising.length - 1; i >= 0; i--) {
      const n = this.rising[i];
      n.age += dt;
      const t = n.age / 5;
      if (t >= 1) {
        this.rising.splice(i, 1);
        continue;
      }
      n.x += n.vx * dt;
      n.y += (n.vy - rush * 700) * dt;
      c.globalAlpha = Math.min(1, t * 9) * (1 - t) * 0.85;
      const size = n.size * (0.7 + 0.5 * Math.min(1, t * 4));
      c.save();
      c.translate(n.x + Math.sin(this.time * 1.6 + n.phase) * 9, n.y - this.scroll * 0.3);
      c.rotate(Math.sin(this.time * 1.2 + n.phase) * 0.28);
      c.drawImage(n.sprite, -size / 2, -size / 2, size, size);
      c.restore();
    }
    c.globalAlpha = 1;
  }
}
