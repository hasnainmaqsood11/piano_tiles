import { TileButton } from '../components/buttons';
import { Page } from '../components/Page';
import { MODES, STAGES } from '../game/modes';
import { progressStore } from '../game/progress';
import type { ModeId } from '../game/types';
import { navigate } from '../hooks/useRouter';
import { updateSettings } from '../utils/settings';
import { useStore } from '../utils/store';

export function openMode(mode: ModeId): void {
  updateSettings({ lastMode: mode });
  navigate(mode === 'challenge' ? '/challenge' : `/play/${mode}`);
}

export function Modes() {
  const progress = useStore(progressStore);
  return (
    <Page title="Game modes">
      <ul className="flex flex-col gap-3">
        {MODES.map((m, i) => {
          const best = progress.modes[m.id].best;
          const record = m.id === 'challenge' ? `${progress.stageCleared} of ${STAGES.length} cleared` : best ? `Best ${best.toLocaleString()}` : 'Not played yet';
          return (
            <li key={m.id} className="panel p-4">
              <div className="flex items-start gap-4">
                <div className="min-w-0 flex-1">
                  <h2 className="font-neon text-2xl leading-tight">{m.name}</h2>
                  <p className="mt-0.5 text-soft">{m.summary}</p>
                </div>
                <TileButton note={i} onClick={() => openMode(m.id)} className="min-h-12 shrink-0" aria-label={`${m.id === 'challenge' ? 'Choose a stage in' : 'Play'} ${m.name}`}>
                  {m.id === 'challenge' ? 'Stages' : 'Play'}
                </TileButton>
              </div>
              <p className="tabular mt-2 text-sm font-semibold text-accent-ink">{record}</p>
            </li>
          );
        })}
      </ul>
    </Page>
  );
}
