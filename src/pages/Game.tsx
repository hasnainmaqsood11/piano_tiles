import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useRef, useState } from 'react';
import { audio } from '../audio/audio';
import { resolveSong } from '../audio/choice';
import { ownTrackStore } from '../audio/ownTrack';
import { GhostButton, TileButton } from '../components/buttons';
import { Dialog } from '../components/Dialog';
import { Hud } from '../components/Hud';
import { Results } from '../components/Results';
import { buildRules, dailyChallenge, modeName, STAGES, type Stage } from '../game/modes';
import { progressStore, recordRun, type RunSummary } from '../game/progress';
import type { RendererOptions } from '../game/renderer';
import { GameSession } from '../game/session';
import { isMode, type RunMode } from '../game/types';
import { useBack } from '../hooks/useBack';
import { goHome, navigate } from '../hooks/useRouter';
import { updatePending } from '../update/useUpdate';
import { dayKey } from '../utils/date';
import { isNative, onVisibility, setImmersive } from '../utils/platform';
import { settingsStore } from '../utils/settings';

interface Props {
  mode: RunMode;
  stage: Stage | null;
  look: RendererOptions;
}

/** Keeps Android's bars hidden across restarts, and remounts the run for each new attempt. */
export function Game(props: Props) {
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    setImmersive(true);
    return () => setImmersive(false);
  }, []);
  return <Run key={`${props.mode}-${props.stage?.level ?? 0}-${attempt}`} {...props} onRestart={() => (updatePending() ? navigate('/menu', { replace: true }) : setAttempt((n) => n + 1))} />;
}

function createSession(canvas: HTMLCanvasElement, { mode, stage, look }: Props, onOver: (s: RunSummary) => void) {
  const { difficulty, playerName, songId } = settingsStore.get();
  const daily = mode === 'daily' ? dailyChallenge(dayKey()) : undefined;
  const fixed = mode === 'daily' || mode === 'challenge';
  return new GameSession(canvas, {
    rules: buildRules(mode, difficulty, Math.floor(Math.random() * 2 ** 31), { stage: stage ?? undefined, daily }),
    difficulty: fixed ? 'normal' : difficulty,
    challengeLevel: stage?.level ?? null,
    music: resolveSong(songId, ownTrackStore.get()),
    look,
    onOver: (result) => onOver(recordRun(result, playerName)),
  });
}

function Run({ onRestart, ...props }: Props & { onRestart: () => void }) {
  const { mode, stage } = props;
  const canvas = useRef<HTMLCanvasElement>(null);
  const [session, setSession] = useState<GameSession | null>(null);
  const [summary, setSummary] = useState<RunSummary | null>(null);
  const [paused, setPaused] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const initial = useRef(props);
  // The record to beat is the one that stood when the run began.
  const [best] = useState(() => (isMode(mode) ? progressStore.get().modes[mode].best : 0));

  useEffect(() => {
    let recorded = false;
    const s: GameSession = createSession(canvas.current!, initial.current, (result) => {
      recorded = true;
      setSummary(result);
      if (result.newRecord || result.result.completed) s.celebrate();
    });
    setSession(s);
    if (import.meta.env.DEV) (window as unknown as { __session?: GameSession }).__session = s;
    return () => {
      // Leaving mid-run still counts towards totals and bests.
      if (!recorded && s.engine.tapped > 0) recordRun(s.result(), settingsStore.get().playerName);
      s.dispose();
    };
  }, []);

  const toMenu = useCallback(() => navigate(stage ? '/challenge' : '/menu', { replace: true }), [stage]);

  const pause = useCallback(() => {
    if (!session) return;
    if (session.engine.phase === 'ready') {
      toMenu();
      return;
    }
    if (session.engine.phase !== 'playing' && session.engine.phase !== 'paused') return;
    session.pause();
    setCountdown(0);
    setPaused(true);
  }, [session, toMenu]);

  // One stray tap near the pause button must not end a good run, so ask mid-play.
  const askHome = () => {
    if (session?.engine.phase !== 'playing') {
      goHome();
      return;
    }
    session.pause();
    setLeaving(true);
  };

  // Calls, notifications, tab switches: the run waits.
  useEffect(() => {
    if (!session) return;
    const interrupted = () => {
      if (session.engine.phase === 'playing' || session.engine.phase === 'paused') pause();
    };
    const off = onVisibility((visible) => !visible && interrupted());
    window.addEventListener('blur', interrupted);
    return () => {
      off();
      window.removeEventListener('blur', interrupted);
    };
  }, [session, pause]);

  const resume = () => {
    setPaused(false);
    setLeaving(false);
    setCountdown(3);
  };
  useEffect(() => {
    if (!countdown || !session) return;
    audio.countdown(false);
    const id = window.setTimeout(() => {
      if (countdown === 1) {
        audio.countdown(true);
        session.resume();
      }
      setCountdown(countdown - 1);
    }, 600);
    return () => window.clearTimeout(id);
  }, [countdown, session]);

  // Back: from play to pause, from results to the menu. The pause dialog handles its own.
  useBack(() => (summary ? toMenu() : pause()));

  const next = stage && summary?.result.completed && stage.level < STAGES.length ? () => navigate(updatePending() ? '/menu' : `/play/challenge/${stage.level + 1}`, { replace: true }) : null;

  return (
    <div className="absolute inset-0 overflow-hidden">
      <canvas ref={canvas} className="absolute inset-0 h-full w-full touch-none" aria-label={`${modeName(mode)} board. Use the keys D, F, J and K, one for each lane.`} role="img" />
      {session && !summary && <Hud session={session} best={best} onPause={pause} onHome={askHome} />}

      <AnimatePresence>
        {countdown > 0 && (
          <motion.div
            key={countdown}
            aria-live="assertive"
            className="neon pointer-events-none absolute inset-0 grid place-items-center text-[9rem] text-white"
            initial={{ scale: 1.7, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.08 } }}
            transition={{ duration: 0.22 }}
          >
            {countdown}
          </motion.div>
        )}
        {leaving && !paused && (
          <Dialog key="leave" title="Back to home?" onClose={resume}>
            <p className="mt-2 text-soft">This run ends here. Your {session?.engine.score.toLocaleString()} points are saved.</p>
            <div className="mt-5 grid gap-3">
              <TileButton data-autofocus className="min-h-14 text-lg" onClick={resume} note={4}>Keep playing</TileButton>
              <GhostButton onClick={goHome} note={0}>Back to home</GhostButton>
            </div>
          </Dialog>
        )}
        {paused && (
          <Dialog key="pause" title="Paused" onClose={resume}>
            <p className="mt-1 text-soft">{modeName(mode)}, {session?.engine.score.toLocaleString()} points</p>
            <div className="mt-5 grid gap-3">
              <TileButton data-autofocus className="min-h-14 text-lg" onClick={resume} note={4}>Resume</TileButton>
              {mode === 'zen' && (
                <GhostButton note={3} onClick={() => { setPaused(false); session?.finish(); }}>Finish and save score</GhostButton>
              )}
              <GhostButton note={2} onClick={onRestart}>Restart</GhostButton>
              <GhostButton note={0} onClick={toMenu}>{stage ? 'Back to stages' : 'Main menu'}</GhostButton>
              {!isNative && <GhostButton note={0} onClick={goHome}>Back to home</GhostButton>}
            </div>
          </Dialog>
        )}
      </AnimatePresence>

      {summary && <Results summary={summary} onAgain={onRestart} onNext={next} onMenu={() => navigate('/menu', { replace: true })} onHome={goHome} />}
    </div>
  );
}
