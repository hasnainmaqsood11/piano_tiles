import { useState } from 'react';
import { TileButton } from '../components/buttons';
import { Segmented } from '../components/fields';
import { Page } from '../components/Page';
import { DIFFICULTY_INFO, modeName, MODES } from '../game/modes';
import { progressStore } from '../game/progress';
import type { ModeId } from '../game/types';
import { formatDate } from '../utils/date';
import { settingsStore } from '../utils/settings';
import { useStore } from '../utils/store';
import { openMode } from './Modes';

export function Leaderboard() {
  const { leaderboard } = useStore(progressStore);
  const [mode, setMode] = useState<ModeId>(settingsStore.get().lastMode);
  const rows = leaderboard[mode];
  return (
    <Page title="Leaderboard">
      <p className="mb-3 text-soft">The ten best runs on this device. Scores stay here and are not compared online.</p>
      <Segmented label="Mode" options={MODES.map((m) => ({ id: m.id, name: m.name }))} value={mode} onChange={setMode} />
      {rows.length === 0 ? (
        <div className="panel mt-4 p-6 text-center">
          <p className="font-bold">No {modeName(mode)} scores yet</p>
          <p className="mt-1 mb-4 text-soft">Your first run takes the top spot.</p>
          <TileButton className="min-h-12" note={2} onClick={() => openMode(mode)}>Play {modeName(mode)}</TileButton>
        </div>
      ) : (
        <ol className="panel mt-4 divide-y divide-line">
          {rows.map((r, i) => (
            <li key={`${r.at}-${i}`} className="flex items-center gap-3 px-4 py-3">
              <span className={`w-8 shrink-0 text-center font-neon text-2xl ${i === 0 ? 'text-accent-ink' : 'text-soft'}`}>{i + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold">{r.name}</span>
                <span className="block text-sm text-soft">
                  {mode === 'challenge' ? '' : `${DIFFICULTY_INFO[r.difficulty].name}, `}{Math.round(r.accuracy * 100)}% accuracy, {formatDate(r.at)}
                </span>
              </span>
              <span className="tabular font-neon text-xl">{r.score.toLocaleString()}</span>
            </li>
          ))}
        </ol>
      )}
    </Page>
  );
}
