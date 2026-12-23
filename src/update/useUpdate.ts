import { useEffect, useState } from 'react';
import { onVisibility } from '../utils/platform';
import { updater, type Update } from '../utils/updater';

const RECHECK = 10 * 60 * 1000;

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
      // First what is already known, which needs no connection, then the latest.
      for (const network of [false, true]) {
        const found = await api.check({ network }).catch(() => null);
        if (!alive || !found) continue;
        pending = Boolean(found.update);
        setUpdate((prev) => (found.update?.versionCode === prev?.versionCode ? prev : (found.update ?? null)));
      }
    };
    void check();
    const off = onVisibility((visible) => {
      if (visible && Date.now() - checked > RECHECK) void check();
    });
    return () => {
      alive = false;
      off();
    };
  }, []);
  return update;
}
