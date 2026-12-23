import { useId, type ReactNode } from 'react';
import { audio } from '../audio/audio';

export function Toggle({ label, hint, checked, onChange, disabled }: {
  label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void; disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="flex min-h-15 items-center justify-between gap-4 py-2">
      <div id={id}>
        <div className="font-semibold">{label}</div>
        {hint && <div className="text-sm text-soft">{hint}</div>}
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-labelledby={id}
        disabled={disabled}
        onClick={() => {
          onChange(!checked);
          audio.button(checked ? 0 : 4);
        }}
        className="relative h-8 w-14 shrink-0 rounded-full border border-line transition-colors disabled:opacity-40"
        style={{ background: checked && !disabled ? 'var(--accent-ink)' : 'var(--line)' }}
      >
        <span
          className="absolute top-[3px] left-[3px] size-6 rounded-full bg-white shadow-md transition-transform"
          style={{ transform: checked ? 'translateX(24px)' : 'none' }}
        />
      </button>
    </div>
  );
}

export function Slider({ label, value, onChange, onRelease, disabled }: {
  label: string; value: number; onChange: (v: number) => void; onRelease?: () => void; disabled?: boolean;
}) {
  const id = useId();
  const percent = Math.round(value * 100);
  return (
    <div className="py-2">
      <div className="flex justify-between text-sm">
        <label htmlFor={id} className="text-soft">{label}</label>
        <span className="tabular font-semibold">{percent}%</span>
      </div>
      <input
        id={id}
        type="range"
        min={0}
        max={100}
        step={5}
        value={percent}
        disabled={disabled}
        style={{ '--fill': `${percent}%` } as React.CSSProperties}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        onPointerUp={onRelease}
        onKeyUp={onRelease}
      />
    </div>
  );
}

export function Segmented<T extends string>({ label, options, value, onChange }: {
  label: string; options: Array<{ id: T; name: ReactNode }>; value: T; onChange: (v: T) => void;
}) {
  const move = (e: React.KeyboardEvent, i: number) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = (i + step + options.length) % options.length;
    onChange(options[next].id);
    (e.currentTarget.parentElement?.children[next] as HTMLElement | undefined)?.focus();
  };
  return (
    <div role="radiogroup" aria-label={label} className="scroller flex gap-1 rounded-xl border border-line bg-panel p-1">
      {options.map((o, i) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            tabIndex={on ? 0 : -1}
            onKeyDown={(e) => move(e, i)}
            onClick={() => {
              onChange(o.id);
              audio.button(i);
            }}
            className={`min-h-11 flex-1 rounded-lg px-3 text-[0.95rem] font-semibold whitespace-nowrap transition-colors ${on ? 'text-white' : 'ghost text-soft'}`}
            style={on ? { background: 'linear-gradient(var(--tile-far), var(--tile-near))', boxShadow: 'inset 0 -3px 0 var(--edge)' } : undefined}
          >
            {o.name}
          </button>
        );
      })}
    </div>
  );
}

export function Meter({ ratio, label }: { ratio: number; label: string }) {
  const percent = Math.round(Math.min(1, Math.max(0, ratio)) * 100);
  return (
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent} className="h-2 overflow-hidden rounded-full bg-line">
      <div className="h-full rounded-full transition-[width] duration-700" style={{ width: `${percent}%`, background: 'linear-gradient(90deg, var(--accent-2), var(--accent))' }} />
    </div>
  );
}
