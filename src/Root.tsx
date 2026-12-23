import { useCallback, useEffect, useState, type ComponentType } from 'react';
import { installBackHandling } from './hooks/useBack';
import { navigate, usePath } from './hooks/useRouter';
import { Landing } from './landing/Landing';
import { UpdateScreen } from './update/UpdateScreen';
import { useUpdate } from './update/useUpdate';
import { isNative } from './utils/platform';
import { updater } from './utils/updater';

/**
 * On the web, decides between the front page and the game. The game is a separate download,
 * fetched when the player presses start, and fully unmounted on the way home.
 */
export function Root() {
  const path = usePath();
  const [Game, setGame] = useState<ComponentType | null>(null);
  const [entered, setEntered] = useState(false);
  const update = useUpdate();
  useEffect(installBackHandling, []);

  // The Android app is the game itself, so it opens straight into it.
  useEffect(() => {
    if (!isNative) return;
    navigate('/menu', { replace: true });
    import('./App').then(
      ({ App }) => {
        setGame(() => App);
        setEntered(true);
        void updater?.askNotifications().catch(() => {});
      },
      (error) => setGame(() => { throw error; }),
    );
  }, []);

  const loadGame = useCallback(async () => {
    const { App } = await import('./App');
    setGame(() => App);
  }, []);
  const enter = useCallback(() => {
    setEntered(true);
    // Asked once by Android itself: this is how a new version announces itself later.
    void updater?.askNotifications().catch(() => {});
    // Someone who opened a link to a particular mode still ends up there.
    if (window.location.pathname === '/' || import.meta.env.VITE_ROUTER === 'memory') navigate('/menu');
  }, []);

  // No playing on an old version. A run already in progress is allowed to finish first.
  const midRun = Game !== null && entered && path.startsWith('/play/');
  if (update && !midRun) return <UpdateScreen update={update} />;

  if (isNative) return Game ? <Game /> : null;
  return Game && entered && path !== '/' ? <Game /> : <Landing loadGame={loadGame} onEnter={enter} />;
}
