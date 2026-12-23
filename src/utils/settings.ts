import { createStore } from './store';
import { isDifficulty, isMode, type Difficulty, type ModeId } from '../game/types';

export interface Settings {
  sound: boolean;
  music: boolean;
  vibration: boolean;
  soundVolume: number;
  musicVolume: number;
  appearance: 'dark' | 'light';
  difficulty: Difficulty;
  themeId: string;
  playerName: string;
  /** What the big Play button starts. */
  lastMode: ModeId;
  /** A song id, 'random', or 'own' for the player's own file. */
  songId: string;
}

export const DEFAULT_SETTINGS: Settings = {
  sound: true,
  music: true,
  vibration: true,
  soundVolume: 0.8,
  musicVolume: 0.5,
  appearance: 'dark',
  difficulty: 'normal',
  themeId: 'dusk',
  playerName: 'Player',
  lastMode: 'classic',
  songId: 'random',
};

export const MAX_NAME = 16;
export const cleanName = (name: string) => name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME) || 'Player';

const bool = (v: unknown, d: boolean) => (typeof v === 'boolean' ? v : d);
const unit = (v: unknown, d: number) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : d);

export const settingsStore = createStore<Settings>('piano-tiles/settings', (saved) => {
  const s = (saved && typeof saved === 'object' ? saved : {}) as Partial<Settings>;
  const d = DEFAULT_SETTINGS;
  return {
    sound: bool(s.sound, d.sound),
    music: bool(s.music, d.music),
    vibration: bool(s.vibration, d.vibration),
    soundVolume: unit(s.soundVolume, d.soundVolume),
    musicVolume: unit(s.musicVolume, d.musicVolume),
    appearance: s.appearance === 'light' ? 'light' : 'dark',
    difficulty: isDifficulty(s.difficulty) ? s.difficulty : d.difficulty,
    themeId: typeof s.themeId === 'string' ? s.themeId : d.themeId,
    playerName: typeof s.playerName === 'string' ? cleanName(s.playerName) : d.playerName,
    lastMode: isMode(s.lastMode) ? s.lastMode : d.lastMode,
    songId: typeof s.songId === 'string' ? s.songId : d.songId,
  };
});

export function updateSettings(patch: Partial<Settings>): void {
  settingsStore.set((prev) => ({ ...prev, ...patch }));
}
