/** localStorage that never throws: private windows and full disks fall back to memory. */
const memory = new Map<string, string>();

export function readJson(key: string): unknown {
  let raw: string | null = memory.get(key) ?? null;
  try {
    raw = window.localStorage.getItem(key) ?? raw;
  } catch {
    /* storage unavailable */
  }
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function writeJson(key: string, value: unknown): void {
  const raw = JSON.stringify(value);
  memory.set(key, raw);
  try {
    window.localStorage.setItem(key, raw);
  } catch {
    /* storage unavailable: kept in memory for this session */
  }
}
