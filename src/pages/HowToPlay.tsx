import { Page, Section } from '../components/Page';
import { MODES } from '../game/modes';

const LANE_KEYS = [['D', '1', '←'], ['F', '2', '↓'], ['J', '3', '↑'], ['K', '4', '→']];

function Tile({ kind }: { kind: 'tap' | 'double' | 'hold' | 'clock' }) {
  const tile = (x: number, h = 34) => (
    <g key={x}>
      <rect x={x} y={62 - h} width="18" height={h} fill="var(--tile-near)" stroke="rgb(255 255 255 / .35)" />
      <rect x={x} y="62" width="18" height="5" fill={kind === 'clock' ? '#ffd76a' : 'var(--edge)'} />
    </g>
  );
  return (
    <svg viewBox="0 0 80 76" className="w-20 shrink-0 rounded-lg" aria-hidden="true" style={{ background: 'linear-gradient(var(--sky-far), var(--sky-near))' }}>
      {[0, 20, 40, 60].map((x) => <line key={x} x1={x} x2={x} y1="0" y2="76" stroke="rgb(255 255 255 / .6)" />)}
      {tile(21, kind === 'hold' ? 56 : 34)}
      {kind === 'double' && tile(61)}
      {kind === 'hold' && <><line x1="30" x2="30" y1="14" y2="50" stroke="#fff" strokeWidth="2" /><ellipse cx="30" cy="50" rx="5" ry="4" fill="var(--tile-near)" stroke="#fff" strokeWidth="2" /></>}
      {kind === 'clock' && <path d="M30 38a7 7 0 1 0 .01 0M30 41v4l3 2" fill="none" stroke="#ffd76a" strokeWidth="1.6" />}
    </svg>
  );
}

const TILES = [
  { kind: 'tap', name: 'Dark tile', text: 'Tap it before it slides off the bottom. Lowest first.' },
  { kind: 'double', name: 'Two together', text: 'Tap both, with two fingers or two keys.' },
  { kind: 'hold', name: 'Long tile', text: 'Tap and hold until the light reaches the top for extra points. Letting go early costs nothing.' },
  { kind: 'clock', name: 'Clock tile', text: 'Arcade only. Adds 3 seconds.' },
] as const;

export function HowToPlay() {
  return (
    <Page title="How to play" parent="/settings">
      <Section title="Tiles">
        <ul className="flex flex-col gap-2">
          {TILES.map((t) => (
            <li key={t.kind} className="panel flex items-center gap-4 p-3">
              <Tile kind={t.kind} />
              <div><h3 className="font-bold">{t.name}</h3><p className="text-soft">{t.text}</p></div>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-soft">Every tile plays the next note of the piece. Tapping an empty lane is a mistake.</p>
      </Section>
      <Section title="Keyboard">
        <div className="panel p-4">
          <div className="grid grid-cols-4 gap-1">
            {LANE_KEYS.map((keys, i) => (
              <div key={i} className="ivory flex flex-col items-center gap-1 pt-3 pb-3">
                {keys.map((k, j) => <kbd key={k} className={j === 0 ? 'font-neon text-2xl' : 'text-sm font-semibold text-[#56517f]'}>{k}</kbd>)}
              </div>
            ))}
          </div>
          <p className="mt-3 text-soft">One key per lane, left to right. Escape pauses.</p>
        </div>
      </Section>
      <Section title="Modes">
        <ul className="flex flex-col gap-2">
          {MODES.map((m) => (
            <li key={m.id} className="panel p-4">
              <h3 className="font-bold">{m.name}</h3>
              <ul className="mt-1 list-disc pl-5 text-soft">{m.rules.map((r) => <li key={r}>{r}</li>)}</ul>
            </li>
          ))}
        </ul>
      </Section>
    </Page>
  );
}
