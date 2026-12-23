/** Melodies the player performs, one note per tile. All are long out of copyright. */
export interface Song {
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

const song = (title: string, composer: string, root: string, notes: string): Song => ({
  title, composer, root: parseNote(root), notes: notes.trim().split(/\s+/).map(parseNote),
});

export const SONGS: Song[] = [
  song('Für Elise', 'Beethoven', 'A2', `
    E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 G#4 B4 C5 E4
    E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 C5 B4 A4
    B4 C5 D5 E5 G4 F5 E5 D5 F4 E5 D5 C5 E4 D5 C5 B4
    E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 G#4 B4 C5 E4
    E5 D#5 E5 D#5 E5 B4 D5 C5 A4 C4 E4 A4 B4 E4 C5 B4 A4`),
  song('Ode to Joy', 'Beethoven', 'C3', `
    E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4 D4 D4
    E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4 C4 C4
    D4 D4 E4 C4 D4 E4 F4 E4 C4 D4 E4 F4 E4 D4 C4 D4 G4
    E5 E5 F5 G5 G5 F5 E5 D5 C5 C5 D5 E5 D5 C5 C5`),
  song('Canon in D', 'Pachelbel', 'D3', `
    F#5 E5 D5 C#5 B4 A4 B4 C#5 D5 C#5 B4 A4 G4 F#4 G4 E4
    D4 F#4 A4 G4 F#4 D4 F#4 E4 D4 B3 D4 A4 G4 B4 A4 G4
    F#4 D4 E4 C#5 D5 F#5 A5 A4 B4 G4 A4 F#4 D4 D5 D5 C#5
    D5 C#5 D5 D4 C#4 A4 E4 F#4 D4 D5 C#5 B4 C#5 F#5 A5 B5
    G5 F#5 E5 G5 F#5 E5 D5 C#5 B4 A4 G4 F#4 E4 G4 F#4 E4`),
  song('Turkish March', 'Mozart', 'A2', `
    B4 A4 G#4 A4 C5 D5 C5 B4 C5 E5 F5 E5 D#5 E5
    B5 A5 G#5 A5 B5 A5 G#5 A5 C6 A5 C6 B5 A5 G5 A5 B5 A5 G5 A5 B5 A5 G5 F#5 E5
    B4 A4 G#4 A4 C5 D5 C5 B4 C5 E5 F5 E5 D#5 E5
    B5 A5 G#5 A5 B5 A5 G#5 A5 C6 A5 B5 C6 B5 A5 G#5 A5 E5 F5 D5 C5 B4 A4`),
  song('Minuet in G', 'Petzold', 'G2', `
    D5 G4 A4 B4 C5 D5 G4 G4 E5 C5 D5 E5 F#5 G5 G4 G4
    C5 D5 C5 B4 A4 B4 C5 B4 A4 G4 F#4 G4 A4 B4 G4 A4
    D5 G4 A4 B4 C5 D5 G4 G4 E5 C5 D5 E5 F#5 G5 G4 G4
    C5 D5 C5 B4 A4 B4 C5 B4 A4 G4 A4 B4 A4 G4 F#4 G4`),
  song('Prelude in C', 'J. S. Bach', 'C3', `
    C4 E4 G4 C5 E5 G4 C5 E5 C4 D4 A4 D5 F5 A4 D5 F5
    B3 D4 G4 D5 F5 G4 D5 F5 C4 E4 G4 C5 E5 G4 C5 E5
    C4 E4 A4 E5 A5 A4 E5 A5 C4 D4 F#4 A4 D5 F#4 A4 D5
    B3 D4 G4 D5 G5 G4 D5 G5 B3 C4 E4 G4 C5 E4 G4 C5
    A3 C4 E4 G4 C5 E4 G4 C5 D4 A4 D5 F#5 C5 A4 D5 F#5 G3 B3 D4 G4 B4 D4 G4 B4`),
  song('Twinkle, Twinkle', 'Traditional', 'C3', `
    C4 C4 G4 G4 A4 A4 G4 F4 F4 E4 E4 D4 D4 C4 G4 G4 F4 F4 E4 E4 D4 G4 G4 F4 F4 E4 E4 D4
    C5 E5 C5 E5 G5 E5 G5 E5 A5 F5 A5 F5 G5 E5 F5 D5 F5 D5 E5 C5 E5 C5 D5 B4 D5 B4 C5`),
];
