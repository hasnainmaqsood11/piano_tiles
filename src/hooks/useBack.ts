import { useEffect, useRef } from 'react';
import { onAndroidBack } from '../utils/platform';

type Handler = () => void;
const stack: Handler[] = [];

function handleBack(): void {
  stack[stack.length - 1]?.();
}

/** Wires the Android back button and Escape to whatever is on top. Call once, at the root. */
export function installBackHandling(): () => void {
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && !e.repeat) handleBack();
  };
  window.addEventListener('keydown', onKey);
  const off = onAndroidBack(handleBack);
  return () => {
    window.removeEventListener('keydown', onKey);
    off();
  };
}

/** While mounted (and active), this handler is the one that answers "back". */
export function useBack(handler: Handler, active = true): void {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    if (!active) return;
    const entry = () => ref.current();
    stack.push(entry);
    return () => {
      stack.splice(stack.indexOf(entry), 1);
    };
  }, [active]);
}
