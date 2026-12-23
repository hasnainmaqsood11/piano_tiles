import { useSyncExternalStore } from 'react';
import { isNative } from '../utils/platform';

/**
 * A minimal path router. Builds made with VITE_ROUTER=memory keep the route in
 * memory, for hosts that cannot rewrite unknown paths to index.html.
 */
const inMemory = import.meta.env.VITE_ROUTER === 'memory';
const listeners = new Set<() => void>();
let memoryStack = ['/'];
let depth = 0;

const notify = () => listeners.forEach((fn) => fn());
const current = () => (inMemory ? memoryStack[memoryStack.length - 1] : window.location.pathname);

window.addEventListener('popstate', () => {
  depth = Math.max(0, depth - 1);
  notify();
});

export function navigate(path: string, { replace = false } = {}): void {
  if (path === current()) return;
  if (inMemory) {
    memoryStack = replace ? [...memoryStack.slice(0, -1), path] : [...memoryStack, path];
  } else if (replace) {
    window.history.replaceState(null, '', path);
  } else {
    window.history.pushState(null, '', path);
    depth++;
  }
  notify();
}

/** Back one screen, or to `fallback` when this was the first page opened. */
export function goBack(fallback = '/menu'): void {
  if (inMemory) {
    if (memoryStack.length > 1) {
      memoryStack = memoryStack.slice(0, -1);
      notify();
    } else navigate(fallback, { replace: true });
  } else if (depth > 0) window.history.back();
  else navigate(fallback, { replace: true });
}

/**
 * Home is the landing page on the web, where leaving unmounts the game completely.
 * The Android app has no landing page: there, home is the menu.
 */
export const goHome = () => navigate(isNative ? '/menu' : '/');

export function usePath(): string {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    current,
    current,
  );
}
