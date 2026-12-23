import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { useCallback, useEffect, useState } from 'react';
import { audio } from './audio/audio';
import { Backdrop } from './components/Backdrop';
import { Toaster } from './components/toast';
import { STAGES } from './game/modes';
import { progressStore } from './game/progress';
import { isMode, type RunMode } from './game/types';
import { useApplyLook, useLook } from './hooks/useLook';
import { navigate, usePath } from './hooks/useRouter';
import { About } from './pages/About';
import { Challenge } from './pages/Challenge';
import { Game } from './pages/Game';
import { HowToPlay } from './pages/HowToPlay';
import { Leaderboard } from './pages/Leaderboard';
import { Menu } from './pages/Menu';
import { Modes } from './pages/Modes';
import { Settings } from './pages/Settings';
import { Splash } from './pages/Splash';
import { Statistics } from './pages/Statistics';
import { onVisibility } from './utils/platform';
import { settingsStore } from './utils/settings';

const PAGES: Record<string, () => React.ReactElement> = {
  '/menu': Menu, '/modes': Modes, '/challenge': Challenge, '/leaderboard': Leaderboard, '/statistics': Statistics,
  '/settings': Settings, '/how-to-play': HowToPlay, '/about': About,
};

/** /play/<mode> or /play/challenge/<stage>. Anything invalid or still locked is null. */
function parseGame(path: string): { mode: RunMode; stage: number | null } | null {
  const [, play, mode, stage, extra] = path.split('/');
  if (play !== 'play' || extra !== undefined) return null;
  if (mode === 'challenge') {
    const n = Number(stage);
    const open = Number.isInteger(n) && n >= 1 && n <= Math.min(STAGES.length, progressStore.get().stageCleared + 1);
    return open ? { mode, stage: n } : null;
  }
  return stage === undefined && (mode === 'daily' || isMode(mode)) ? { mode, stage: null } : null;
}

/** The loading screen is only needed the first time the game is opened. */
let loadedOnce = false;

export function App() {
  const [ready, setReady] = useState(loadedOnce);
  const path = usePath();
  const look = useLook();
  useApplyLook(look);
  const finishSplash = useCallback(() => {
    loadedOnce = true;
    setReady(true);
  }, []);

  useEffect(() => {
    audio.configure(settingsStore.get());
    // Start the Game was a real click, so sound may begin straight away.
    audio.unlock();
    const off = settingsStore.subscribe(() => audio.configure(settingsStore.get()));
    const offVisibility = onVisibility((visible) => audio.setSuspended(!visible));
    const gestures = ['pointerdown', 'pointerup', 'keydown', 'click'] as const;
    gestures.forEach((g) => window.addEventListener(g, audio.unlock, true));
    return () => {
      off();
      offVisibility();
      gestures.forEach((g) => window.removeEventListener(g, audio.unlock, true));
      audio.shutdown();
    };
  }, []);

  const game = parseGame(path);
  const Page = PAGES[path];
  const known = Boolean(game || Page);
  useEffect(() => {
    if (!known) navigate(path.startsWith('/play/challenge') ? '/challenge' : '/menu', { replace: true });
  }, [known, path]);
  useEffect(() => {
    if (!game) audio.setMusic('menu');
  }, [game]);

  return (
    <MotionConfig reducedMotion="user">
      {ready && !game && <Backdrop look={look} />}
      {ready && (
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={game ? `game-${game.mode}` : path}
            className="absolute inset-0"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.13 }}
          >
            {game ? <Game mode={game.mode} stage={game.stage ? STAGES[game.stage - 1] : null} look={look} /> : Page ? <Page /> : null}
          </motion.div>
        </AnimatePresence>
      )}
      <AnimatePresence>{!ready && <Splash key="splash" onDone={finishSplash} />}</AnimatePresence>
      <Toaster />
    </MotionConfig>
  );
}
