import type { OwnTrack } from './ownTrack';
import { SONGS, type Song } from './songs';

export const RANDOM = 'random';
export const OWN = 'own';

export interface Choice { song: Song; own: boolean; title: string }

/** Turns the saved choice into something playable. Anything no longer available becomes a random pick. */
export function resolveSong(songId: string, own: OwnTrack | null, random = Math.random()): Choice {
  if (songId === OWN && own) return { song: SONGS[0], own: true, title: own.name };
  const song = SONGS.find((s) => s.id === songId) ?? SONGS[Math.floor(random * SONGS.length)];
  return { song, own: false, title: song.title };
}

export function describeChoice(songId: string, own: OwnTrack | null): string {
  if (songId === OWN && own) return own.name;
  return SONGS.find((s) => s.id === songId)?.title ?? 'Surprise me';
}
