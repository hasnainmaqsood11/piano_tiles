import { useCallback, useEffect, useState, type ComponentType } from 'react';
import { installBackHandling } from './hooks/useBack';
import { navigate, usePath } from './hooks/useRouter';
import { Landing } from './landing/Landing';

/**
 * Decides between the front page and the game. The game is a separate download,
 * fetched when the player presses start, and fully unmounted on the way home.
 */
export function Root() {
  const path = usePath();
  const [Game, setGame] = useState<ComponentType | null>(null);
  const [entered, setEntered] = useState(false);
  useEffect(installBackHandling, []);

  const loadGame = useCallback(async () => {
    const { App } = await import('./App');
    setGame(() => App);
  }, []);
  const enter = useCallback(() => {
    setEntered(true);
    // Someone who opened a link to a particular mode still ends up there.
    if (window.location.pathname === '/' || import.meta.env.VITE_ROUTER === 'memory') navigate('/menu');
  }, []);

  return Game && entered && path !== '/' ? <Game /> : <Landing loadGame={loadGame} onEnter={enter} />;
}
