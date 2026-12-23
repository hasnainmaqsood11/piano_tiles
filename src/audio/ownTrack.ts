import { createStore } from '../utils/store';

/**
 * One audio file of the player's own, kept in this browser's database.
 * It is never uploaded, and it is not part of the game.
 */
export interface OwnTrack { name: string; seconds: number }

export const ownTrackStore = createStore<OwnTrack | null>('piano-tiles/own-track', (saved) => {
  const s = saved as Partial<OwnTrack> | null;
  return s && typeof s.name === 'string' && typeof s.seconds === 'number' ? { name: s.name, seconds: s.seconds } : null;
});

export const MAX_BYTES = 80 * 1024 * 1024;
const FILES = 'files';
const KEY = 'own';

/** Ready to play without waiting, because browsers only allow sound straight after a tap. */
export const ownPlayer = new Audio();
ownPlayer.loop = true;
ownPlayer.preload = 'auto';
let url: string | null = null;

function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open('piano-tiles', 1);
    open.onupgradeneeded = () => open.result.createObjectStore(FILES);
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}

async function withFiles<T>(mode: IDBTransactionMode, run: (files: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await database();
  try {
    return await new Promise<T>((resolve, reject) => {
      const work = db.transaction(FILES, mode);
      const request = run(work.objectStore(FILES));
      work.oncomplete = () => resolve(request.result);
      work.onerror = work.onabort = () => reject(work.error);
    });
  } finally {
    db.close();
  }
}

function load(file: Blob | null): void {
  ownPlayer.pause();
  if (url) URL.revokeObjectURL(url);
  url = file ? URL.createObjectURL(file) : null;
  if (url) ownPlayer.src = url;
  else ownPlayer.removeAttribute('src');
}

/** Rejects files this device cannot decode before they replace a working one. */
function measure(file: Blob): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = new Audio();
    const address = URL.createObjectURL(file);
    const done = (finish: () => void) => {
      window.clearTimeout(timer);
      probe.removeAttribute('src');
      URL.revokeObjectURL(address);
      finish();
    };
    const timer = window.setTimeout(() => done(() => reject(new Error('unplayable'))), 12_000);
    probe.onloadedmetadata = () => {
      const seconds = Number.isFinite(probe.duration) ? probe.duration : 0;
      done(() => resolve(seconds));
    };
    probe.onerror = () => done(() => reject(new Error('unplayable')));
    probe.src = address;
  });
}

export async function saveOwnTrack(file: File): Promise<void> {
  if (file.size > MAX_BYTES) throw new Error('large');
  const seconds = await measure(file);
  // A plain copy: the picked file itself can vanish when the app restarts.
  const copy = new Blob([await file.arrayBuffer()], { type: file.type });
  await withFiles('readwrite', (files) => files.put(copy, KEY));
  load(copy);
  ownTrackStore.set({ name: file.name.replace(/\.[^.]+$/, '').slice(0, 80) || 'My song', seconds });
}

export async function removeOwnTrack(): Promise<void> {
  load(null);
  ownTrackStore.set(null);
  await withFiles('readwrite', (files) => files.delete(KEY)).catch(() => {});
}

/** Called at startup. If the browser cleared the file, forget it rather than show a song that cannot play. */
export async function restoreOwnTrack(): Promise<void> {
  if (!ownTrackStore.get() || url) return;
  const file = await withFiles<Blob | undefined>('readonly', (files) => files.get(KEY)).catch(() => undefined);
  if (file) load(file);
  else ownTrackStore.set(null);
}
