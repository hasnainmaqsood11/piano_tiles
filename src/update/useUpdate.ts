import { useEffect, useState } from 'react';
import { onVisibility } from '../utils/platform';
import { updater, type Update } from '../utils/updater';

const RECHECK = 60 * 1000;

let checkNow: (() => Promise<'update' | 'current' | 'failed'>) | null = null;
/** For the button on the About page. */
export const checkForUpdate = () => checkNow?.() ?? Promise.resolve('failed' as const);

let pending = false;
/** True once an update is known: the current run may finish, but no new one may start. */
export const updatePending = () => pending;

/** The update this phone must install before playing, or null. */
export function useUpdate(): Update | null {
  const [update, setUpdate] = useState<Update | null>(null);
  useEffect(() => {
    if (!updater) return;
    const api = updater;
    let alive = true;
    let checked = 0;
    const check = async () => {
      checked = Date.now();
      let outcome: 'update' | 'current' | 'failed' = 'failed';
      // First what is already known, which needs no connection, then the latest.
      for (const network of [false, true]) {
        const found = await api.check({ network }).catch(() => null);
        if (!alive || !found) continue;
        pending = Boolean(found.update);
        outcome = found.update ? 'update' : found.error ? 'failed' : 'current';
        setUpdate((prev) => (found.update?.versionCode === prev?.versionCode ? prev : (found.update ?? null)));
      }
      return outcome;
    };
    checkNow = check;
    void check();
    const off = onVisibility((visible) => {
      if (visible && Date.now() - checked > RECHECK) void check();
    });
    return () => {
      checkNow = null;
      alive = false;
      off();
    };
  }, []);
  return update;
}
