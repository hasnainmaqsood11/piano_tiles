/** Melodies the player performs, one note per tile: two written for this game, the rest long out of copyright. */
export interface Song {
  id: string;
  kind: 'original' | 'classic';
  /** A few words on how it feels to play. */
  mood: string;
  title: string;
  composer: string;
  /** Root of the bass pulse, as a MIDI note. */
  root: number;
  notes: number[];
}

const NAMES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function parseNote(name: string): number {
  const m = /^([A-G])(#|b)?(\d)$/.exec(name);
  if (!m) throw new Error(`Bad note: ${name}`);
  return (Number(m[3]) + 1) * 12 + NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
}

const song = (id: string, kind: Song['kind'], title: string, composer: string, mood: string, root: string, notes: string): Song => ({
  id, kind, mood, title, composer, root: parseNote(root), notes: notes.trim().split(/\s+/).map(parseNote),
});

export const SONGS: Song[] = [
  song('khamosh-lehrein', 'original', 'Khamosh Lehrein', 'Original', 'Sad and slow, like waves at night', 'A2', `
    A3 E4 A4 B4 C5 B4 A4 E4 F3 C4 A4 C5 F5 E5 C5 A4
    D4 A4 D5 E5 F5 E5 D5 A4 E4 B4 G#4 B4 E5 D5 B4 G#4
    A4 C5 E5 A5 G5 E5 C5 E5 G4 B4 D5 G5 F5 D5 B4 D5
    F4 A4 C5 F5 E5 C5 A4 C5 E4 G#4 B4 E5 D5 C5 B4 G#4
    C5 A4 E5 C5 A5 G#5 A5 E5 F5 D5 A4 D5 F5 E5 D5 F5
    E5 C5 G4 C5 E5 D5 C5 E5 D5 B4 G#4 E4 G#4 B4 C5 B4
    A4 E4 C4 E4 A4 C5 B4 A4 F4 C4 A3 C4 E4 D4 C4 B3
    A3 C4 E4 A4 C5 E5 A5 E5 C5 B4 A4 E4 C4 B3 A3 E3`),
  song('shaam-ka-safar', 'original', 'Shaam Ka Safar', 'Original', 'Romantic, with a warm rise', 'D3', `
    D4 F4 A4 G4 F4 E4 F4 D4 Bb3 D4 F4 Bb4 A4 G4 F4 G4
    C4 E4 G4 C5 Bb4 A4 G4 E4 F4 A4 C5 F5 E5 C5 A4 F4
    G4 Bb4 D5 G5 F5 D5 Bb4 D5 A4 C#5 E5 A5 G5 E5 C#5 E5
    D5 A4 F4 A4 D5 E5 F5 E5 D5 C#5 D5 A4 F4 E4 D4 A3
    F5 E5 D5 F5 A5 G5 F5 E5 D5 Bb4 F4 Bb4 D5 F5 E5 D5
    E5 C5 G4 C5 E5 G5 F5 E5 F5 C5 A4 C5 F5 A5 G5 F5
    Bb5 A5 G5 D5 Bb4 D5 G5 F5 E5 C#5 A4 C#5 E5 D5 C#5 E5
    D5 A4 F4 D4 F4 A4 D5 F5 E5 D5 A4 F4 E4 C#4 D4 D4`),
  song('fur-elise', 'classic', 'Für Elise', 'Beethoven', 'Wistful, turns on a sigh', 'A2', `
    E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 G#4 B4 C5 E4
    E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 C5 B4 A4
    B4 C5 D5 E5 G4 F5 E5 D5 F4 E5 D5 C5 E4 D5 C5 B4
    E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 G#4 B4 C5 E4
    E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 C5 B4 A4`),
  song('ode-to-joy', 'classic', 'Ode to Joy', 'Beethoven', 'Bright and steady', 'C3', `
    E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4 D4 D4
    E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4 C4 C4
    D4 D4 E4 C4 D4 E4 F4 E4 C4 D4 E4 F4 E4 D4 C4 D4 G4
    E5 E5 F5 G5 G5 F5 E5 D5 C5 C5 D5 E5 D5 C5 C5`),
  song('canon-in-d', 'classic', 'Canon in D', 'Pachelbel', 'Calm, slowly unfolding', 'D3', `
    F#5 E5 D5 C#5 B4 A4 B4 C#5 D5 C#5 B4 A4 G4 F#4 G4 E4
    D4 F#4 A4 G4 F#4 D4 F#4 E4 D4 B3 D4 A4 G4 B4 A4 G4
    F#4 D4 E4 C#5 D5 F#5 A5 A4 B4 G4 A4 F#4 D4 D5 D5 C#5
    D5 C#5 D5 D4 C#4 A4 E4 F#4 D4 D5 C#5 B4 C#5 F#5 A5 B5
    G5 F#5 E5 G5 F#5 E5 D5 C#5 B4 A4 G4 F#4 E4 G4 F#4 E4`),
  song('turkish-march', 'classic', 'Turkish March', 'Mozart', 'Quick and playful', 'A2', `
    B4 A4 G#4 A4 C5 D5 C5 B4 C5 E5 F5 E5 D#5 E5
    B5 A5 G#5 A5 B5 A5 G#5 A5 C6 A5 C6 B5 A5 G5 A5 B5 A5 G5 A5 B5 A5 G5 F#5 E5
    B4 A4 G#4 A4 C5 D5 C5 B4 C5 E5 F5 E5 D#5 E5
    B5 A5 G#5 A5 B5 A5 G#5 A5 C6 A5 B5 C6 B5 A5 G#5 A5 E5 F5 D5 C5 B4 A4`),
  song('minuet-in-g', 'classic', 'Minuet in G', 'Petzold', 'Light, like a dance', 'G2', `
    D5 G4 A4 B4 C5 D5 G4 G4 E5 C5 D5 E5 F#5 G5 G4 G4
    C5 D5 C5 B4 A4 B4 C5 B4 A4 G4 F#4 G4 A4 B4 G4 A4
    D5 G4 A4 B4 C5 D5 G4 G4 E5 C5 D5 E5 F#5 G5 G4 G4
    C5 D5 C5 B4 A4 B4 C5 B4 A4 G4 A4 B4 A4 G4 F#4 G4`),
  song('prelude-in-c', 'classic', 'Prelude in C', 'J. S. Bach', 'Flowing and even', 'C3', `
    C4 E4 G4 C5 E5 G4 C5 E5 C4 D4 A4 D5 F5 A4 D5 F5
    B3 D4 G4 D5 F5 G4 D5 F5 C4 E4 G4 C5 E5 G4 C5 E5
    C4 E4 A4 E5 A5 A4 E5 A5 C4 D4 F#4 A4 D5 F#4 A4 D5
    B3 D4 G4 D5 G5 G4 D5 G5 B3 C4 E4 G4 C5 E4 G4 C5
    A3 C4 E4 G4 C5 E4 G4 C5 D4 A4 D5 F#5 C5 A4 D5 F#5 G3 B3 D4 G4 B4 D4 G4 B4`),
  song('twinkle', 'classic', 'Twinkle, Twinkle', 'Traditional', 'Simple and sweet', 'C3', `
    C4 C4 G4 G4 A4 A4 G4 F4 F4 E4 E4 D4 D4 C4 G4 G4 F4 F4 E4 E4 D4 G4 G4 F4 F4 E4 E4 D4
    C5 E5 C5 E5 G5 E5 G5 E5 A5 F5 A5 F5 G5 E5 F5 D5 F5 D5 E5 C5 E5 C5 D5 B4 D5 B4 C5`),
];
