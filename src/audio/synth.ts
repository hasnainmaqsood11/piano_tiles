/** Piano notes are computed once as raw samples, so playing one costs nothing during a run. */
export const SAMPLE_RATE = 24000;
const LENGTH = 1.7;

export function renderPiano(midi: number): Float32Array<ArrayBuffer> {
  const f0 = 440 * Math.pow(2, (midi - 69) / 12);
  const n = Math.floor(SAMPLE_RATE * LENGTH);
  const out = new Float32Array(n);
  // Strings are slightly stiff, so upper partials run sharp. That is most of what says "piano".
  const stiffness = 0.00032 * Math.pow(2, (midi - 60) / 14);
  const baseDecay = 1.5 * Math.pow(2, (midi - 60) / 20);
  for (let k = 1; k <= 9; k++) {
    const f = f0 * k * Math.sqrt(1 + stiffness * k * k);
    if (f > SAMPLE_RATE * 0.45) break;
    const amp = Math.pow(k, -1.35) * (k === 7 ? 0.35 : 1) * (1 - 0.25 * Math.min(1, (midi - 48) / 48));
    const decay = baseDecay * (1 + 0.55 * (k - 1));
    // Two strings a hair apart give the slow shimmer of a real unison. They are not
    // equally loud, or they would cancel each other out halfway through the note.
    for (const [detune, level] of [[-0.0003, 0.72], [0.0005, 0.28]]) {
      const w = (2 * Math.PI * f * (1 + detune)) / SAMPLE_RATE;
      // Recurrence for a decaying sine: far cheaper than Math.sin per sample.
      const r = Math.exp(-decay / SAMPLE_RATE);
      const c = 2 * r * Math.cos(w);
      const r2 = r * r;
      let y1 = 0;
      let y2 = -Math.sin(w) / r;
      for (let i = 0; i < n; i++) {
        const y = c * y1 - r2 * y2;
        y2 = y1;
        y1 = y;
        out[i] += y * amp * level;
      }
    }
  }
  // Hammer knock, soft attack, and a fade so the tail never clicks.
  let noise = 0;
  const attack = Math.floor(0.003 * SAMPLE_RATE);
  const fade = Math.floor(0.25 * SAMPLE_RATE);
  let peak = 0;
  for (let i = 0; i < n; i++) {
    if (i < SAMPLE_RATE * 0.03) {
      noise += (Math.random() * 2 - 1 - noise) * 0.25;
      out[i] += noise * 0.22 * Math.exp(-i / (SAMPLE_RATE * 0.006));
    }
    if (i < attack) out[i] *= i / attack;
    if (i > n - fade) out[i] *= (n - i) / fade;
    peak = Math.max(peak, Math.abs(out[i]));
  }
  for (let i = 0; i < n; i++) out[i] *= 0.9 / peak;
  return out;
}
