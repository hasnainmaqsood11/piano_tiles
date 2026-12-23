import { useSyncExternalStore } from 'react';
import { readJson, writeJson } from './storage';

export interface Store<T> {
  get(): T;
  set(update: T | ((prev: T) => T)): void;
  subscribe(fn: () => void): () => void;
}

/** A tiny persisted store. `revive` turns whatever was saved into a valid value. */
export function createStore<T>(key: string, revive: (saved: unknown) => T): Store<T> {
  let value = revive(readJson(key));
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(update) {
      const next = typeof update === 'function' ? (update as (p: T) => T)(value) : update;
      if (Object.is(next, value)) return;
      value = next;
      writeJson(key, value);
      listeners.forEach((fn) => fn());
    },
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}

export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get);
}
