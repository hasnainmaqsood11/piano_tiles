import { animate, motion, useReducedMotion } from 'framer-motion';
import { Award, House, LayoutGrid, Palette, RotateCcw, Share2, TrendingUp } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { modeName, STAGES } from '../game/modes';
import { levelProgress, progressStore, type RunSummary } from '../game/progress';
import type { RunResult } from '../game/types';
import { isNative, shareText } from '../utils/platform';
import { GhostButton, TileButton } from './buttons';
import { Meter } from './fields';
import { toast } from './toast';

function headline(r: RunResult): string {
  if (r.reason === 'complete') return r.mode === 'daily' ? 'Challenge complete' : 'Stage cleared';
  if (r.reason === 'finished') return 'Nicely played';
  if (r.reason === 'time') return 'Time\u2019s up';
  return r.reason === 'missed' ? 'A tile got away' : 'Wrong tile';
}

function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const still = useReducedMotion();
  useEffect(() => {
    const node = ref.current!;
    if (still) {
      node.textContent = to.toLocaleString();
      return;
    }
    const run = animate(0, to, { duration: Math.min(1.1, 0.3 + to / 2500), ease: 'easeOut', onUpdate: (v) => (node.textContent = Math.round(v).toLocaleString()) });
    return () => run.stop();
  }, [to, still]);
  return <span ref={ref} className="tabular" aria-label={to.toLocaleString()}>0</span>;
}

export function Results({ summary, onAgain, onNext, onMenu, onHome }: {
  summary: RunSummary; onAgain: () => void; onNext: (() => void) | null; onMenu: () => void; onHome: () => void;
}) {
  const r = summary.result;
  const level = levelProgress(progressStore.get().xp);
  const ranked = r.mode !== 'daily';
  const mode = r.challengeLevel ? `Challenge ${r.challengeLevel}, ${STAGES[r.challengeLevel - 1].title}` : modeName(r.mode);

  const share = async () => {
    const outcome = await shareText('Piano Tiles', `I scored ${r.score.toLocaleString()} in ${modeName(r.mode)} on Piano Tiles, with ${r.tiles} tiles at ${Math.round(r.accuracy * 100)}% accuracy. Can you beat it?`);
    if (outcome === 'copied') toast('Score copied, ready to paste');
    if (outcome === 'failed') toast('Sharing is not available here');
  };

  const stats: Array<[string, string]> = [
    ['Best score', ranked ? summary.best.toLocaleString() : 'Not ranked'],
    ['Tiles tapped', r.tiles.toLocaleString()],
    ['Accuracy', `${Math.round(r.accuracy * 100)}%`],
    ['Longest chain', r.bestCombo.toLocaleString()],
  ];

  return (
    <motion.div
      className="scroller absolute inset-0 z-20 grid"
      style={{ background: 'var(--scrim)', padding: 'calc(var(--top) + 16px) calc(var(--right) + 16px) calc(var(--bottom) + 16px) calc(var(--left) + 16px)' }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.25 }}
    >
      <section aria-labelledby="result-title" className="m-auto w-full max-w-sm text-center">
        <h1 id="result-title" className="font-neon text-3xl">{headline(r)}</h1>
        <p className="mt-1 text-soft">{mode}</p>

        <div className="relative mt-3">
          {summary.newRecord && (
            <motion.div
              aria-hidden="true"
              className="absolute top-1/2 left-1/2 -z-10 size-72"
              style={{ x: '-50%', y: '-50%', background: 'repeating-conic-gradient(var(--accent-2) 0 7deg, transparent 7deg 20deg)', maskImage: 'radial-gradient(closest-side, #000c, transparent)', WebkitMaskImage: 'radial-gradient(closest-side, #000c, transparent)' }}
              initial={{ scale: 0, rotate: 0 }}
              animate={{ scale: 1, rotate: 360 }}
              transition={{ scale: { type: 'spring', stiffness: 130, damping: 13, delay: 0.35 }, rotate: { duration: 30, repeat: Infinity, ease: 'linear' } }}
            />
          )}
          <div className="font-neon text-[5.2rem] leading-none"><CountUp to={r.score} /></div>
          <p className="mt-1 font-semibold">Final score</p>
          {summary.newRecord && (
            <motion.p
              className="mx-auto mt-2 w-fit rounded-md bg-white px-4 py-1.5 text-lg font-extrabold text-[#17143d]"
              style={{ boxShadow: '0 5px 0 var(--accent-2), 0 10px 30px var(--accent-2)' }}
              initial={{ scale: 0, rotate: -14 }}
              animate={{ scale: 1, rotate: -3 }}
              transition={{ type: 'spring', stiffness: 320, damping: 11, delay: 0.55 }}
            >
              New record
            </motion.p>
          )}
        </div>

        <dl className="panel mt-5 grid grid-cols-2 gap-y-3 px-2 py-4">
          {stats.map(([label, value]) => (
            <div key={label} className="flex flex-col-reverse">
              <dt className="text-sm text-soft">{label}</dt>
              <dd className="tabular font-neon text-2xl leading-tight">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="panel mt-3 px-4 py-3 text-left">
          <div className="mb-2 flex justify-between text-sm">
            <span className="font-bold">Level {level.level}</span>
            <span className="tabular text-soft">+{summary.xpGained} XP</span>
          </div>
          <Meter ratio={level.ratio} label="Progress to next level" />
          <ul className="mt-2.5 flex flex-col gap-1.5 text-sm font-semibold empty:hidden">
            {summary.levelAfter > summary.levelBefore && <li className="flex items-center gap-2"><TrendingUp size={17} className="text-accent-ink" />You reached level {summary.levelAfter}</li>}
            {summary.newThemes.map((t) => <li key={t} className="flex items-center gap-2"><Palette size={17} className="text-accent-ink" />{t} theme unlocked, see Appearance</li>)}
            {summary.newAchievements.map((a) => <li key={a.id} className="flex items-center gap-2"><Award size={17} className="text-accent-ink" />{a.name}: {a.detail}</li>)}
          </ul>
        </div>

        <TileButton autoFocus note={0} onClick={onNext ?? onAgain} className="mt-5 min-h-15 w-full text-xl">
          {onNext ? 'Next stage' : 'Play again'}
        </TileButton>
        <div className={`mt-3 grid gap-2 ${onNext ? 'grid-cols-3' : 'grid-cols-2'}`}>
          {onNext && <GhostButton className="bg-panel px-2!" onClick={onAgain} note={2}><RotateCcw size={18} />Replay</GhostButton>}
          <GhostButton className="bg-panel px-2!" onClick={onMenu} note={3}><LayoutGrid size={18} />{onNext ? 'Menu' : 'Main menu'}</GhostButton>
          <GhostButton className="bg-panel px-2!" onClick={share} note={4}><Share2 size={18} />{onNext ? 'Share' : 'Share score'}</GhostButton>
        </div>
        {!isNative && <GhostButton className="mt-2 w-full bg-panel" onClick={onHome} note={0}><House size={18} />Back to home</GhostButton>}
      </section>
    </motion.div>
  );
}
