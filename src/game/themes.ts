export interface Theme {
  id: string;
  name: string;
  unlockLevel: number;
  /** Background, horizon to foreground. */
  sky: [string, string, string];
  /** Big light rings behind the board. */
  ring: string;
  /** The lit front edge of every tile. */
  edge: string;
  /** Lane borders. */
  rail: string;
  /** Tile face, far to near. */
  tile: [string, string];
  /** UI accents: primary, secondary. */
  accent: [string, string];
}

export const THEMES: Theme[] = [
  {
    id: 'dusk', name: 'Neon dusk', unlockLevel: 1,
    sky: ['#9a1cff', '#7a4bff', '#46d9ff'], ring: '#ff5fd2', edge: '#6fe6ff', rail: '#ffffff',
    tile: ['#2b3a96', '#0b0a2a'], accent: ['#5fe3ff', '#ff5fd2'],
  },
  {
    id: 'aurora', name: 'Aurora', unlockLevel: 3,
    sky: ['#10307f', '#0e7c93', '#59f0b4'], ring: '#7dffcf', edge: '#a6ffd9', rail: '#f2fffb',
    tile: ['#1a4c74', '#04152b'], accent: ['#7dffcf', '#7fb2ff'],
  },
  {
    id: 'ember', name: 'Ember', unlockLevel: 5,
    sky: ['#5b0f6b', '#e0325c', '#ffb14a'], ring: '#ffd06b', edge: '#ffd98f', rail: '#fff7ec',
    tile: ['#6b1b4f', '#1e0620'], accent: ['#ffc861', '#ff6f91'],
  },
  {
    id: 'deep', name: 'Deep sea', unlockLevel: 8,
    sky: ['#071b5c', '#0f4fc4', '#35b6ff'], ring: '#58a8ff', edge: '#8fe0ff', rail: '#eef8ff',
    tile: ['#173a86', '#030b28'], accent: ['#6fd0ff', '#9aa8ff'],
  },
  {
    id: 'blossom', name: 'Blossom', unlockLevel: 12,
    sky: ['#b0308f', '#ff6fae', '#ffd0c4'], ring: '#ffffff', edge: '#ffe3ef', rail: '#ffffff',
    tile: ['#6d2468', '#260a30'], accent: ['#ffb3d3', '#ffd9a8'],
  },
  {
    id: 'eclipse', name: 'Eclipse', unlockLevel: 16,
    sky: ['#0a0818', '#2a1857', '#7a3fd0'], ring: '#f4c95d', edge: '#f4c95d', rail: '#f8ecd0',
    tile: ['#2d2358', '#07050f'], accent: ['#f4c95d', '#b18cff'],
  },
];

export const getTheme = (id: string): Theme => THEMES.find((t) => t.id === id) ?? THEMES[0];

/** The saved theme, unless progress was reset and it is locked again. */
export const activeTheme = (id: string, level: number): Theme => {
  const theme = getTheme(id);
  return theme.unlockLevel <= level ? theme : THEMES[0];
};

const parse = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

export function mix(a: string, b: string, t: number): string {
  const x = parse(a);
  const y = parse(b);
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
}

export function alpha(hex: string, a: number): string {
  const [r, g, b] = parse(hex);
  return `rgba(${r},${g},${b},${a})`;
}
