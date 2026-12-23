import { motion } from 'framer-motion';
import { Heart, House, Pause } from 'lucide-react';
import { useSyncExternalStore } from 'react';
import type { GameSession } from '../game/session';
import { describeLimits, describeObjective } from '../game/modes';
import { IconButton } from './buttons';

const finePointer = window.matchMedia('(pointer: fine)').matches;

/** Subscribes to the session on its own, so a score change re-renders this and nothing else. */
export function Hud({ session, best, onPause, onHome }: { session: GameSession; best: number; onPause: () => void; onHome: () => void }) {
  const hud = useSyncExternalStore(session.subscribe, session.getHud);
  const { rules } = session.engine;
  const o = rules.objective;
  const lives = Number.isFinite(rules.lives) && rules.lives > 1;
  const seconds = hud.timeLeft === null ? null : hud.timeLeft / 10;
  const chain = hud.combo >= 10;

  return (
    <>
      <div className="hud-text pointer-events-none absolute inset-x-0 top-0 grid grid-cols-[1fr_auto_1fr] items-start gap-2 text-white" style={{ padding: 'calc(var(--top) + 12px) calc(var(--right) + 14px) 0 calc(var(--left) + 14px)' }}>
        <div className="flex flex-col items-start gap-1.5 pt-1">
          {seconds !== null && (
            <span role="timer" className={`tabular font-neon text-3xl leading-none ${seconds <= 5 ? 'text-[#ffb3c4]' : ''}`}>
              {seconds <= 5 ? seconds.toFixed(1) : Math.ceil(seconds)}
            </span>
          )}
          {lives && (
            <span className="flex gap-1" aria-label={`${hud.livesLeft} lives left`}>
              {Array.from({ length: rules.lives }, (_, i) => (
                <Heart key={i} size={19} fill={i < hud.livesLeft ? '#ff5f8f' : 'transparent'} color={i < hud.livesLeft ? '#ffffff' : 'rgb(255 255 255 / .6)'} />
              ))}
            </span>
          )}
          {hud.surge > 0 && (
            <motion.span key={hud.surge} initial={{ scale: 1.7 }} animate={{ scale: 1 }} className="origin-left text-sm font-bold">Surge {hud.surge}</motion.span>
          )}
        </div>

        <div className="text-center">
          <div data-testid="score" className="tabular font-neon text-6xl leading-none">{hud.score}</div>
          {o ? (
            <div className="tabular mt-1.5 text-sm font-bold">
              {o.kind === 'score' ? `Goal ${o.target.toLocaleString()}` : `${hud.objectiveProgress} / ${o.target}`}
              <div className="mx-auto mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-[#0b0a2a]/50">
                <div className="h-full origin-left rounded-full bg-white transition-transform duration-150" style={{ transform: `scaleX(${hud.objectiveProgress / o.target})` }} />
              </div>
            </div>
          ) : (
            <div className="tabular mt-1 text-sm font-semibold">Best {Math.max(best, hud.score).toLocaleString()}</div>
          )}
          {chain && (
            <motion.div key={hud.multiplier} initial={{ scale: 1.6 }} animate={{ scale: 1 }} className="tabular mt-1 text-base font-extrabold">
              {hud.combo} in a row{hud.multiplier > 1 && `, ×${hud.multiplier}`}
            </motion.div>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <IconButton label="Back to home" onClick={onHome} disabled={hud.phase !== 'playing' && hud.phase !== 'ready'} className="pointer-events-auto border-white/40! bg-[#0b0a2a]/55! text-white!">
            <House size={20} />
          </IconButton>
          <IconButton label="Pause" onClick={onPause} disabled={hud.phase !== 'playing' && hud.phase !== 'ready'} className="pointer-events-auto border-white/40! bg-[#0b0a2a]/55! text-white!">
            <Pause size={20} fill="currentColor" />
          </IconButton>
        </div>
      </div>

      {hud.phase === 'ready' && (
        <div className="pointer-events-none absolute inset-x-0 flex flex-col items-center gap-2 px-6 text-center text-white" style={{ bottom: 'calc(var(--bottom) + 20px)' }}>
          {o && <p className="rounded-full bg-[#0b0a2a]/85 px-4 py-2 font-semibold">{describeObjective(o)}, {describeLimits(rules)}</p>}
          <p className="rounded-full bg-[#0b0a2a]/85 px-4 py-2 text-sm">
            {session.song.title}{finePointer && <span className="ml-3 font-semibold">Keys D F J K</span>}
          </p>
        </div>
      )}
    </>
  );
}
