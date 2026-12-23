import { Check, Lock } from 'lucide-react';
import { Page } from '../components/Page';
import { audio } from '../audio/audio';
import { describeLimits, describeObjective, STAGES } from '../game/modes';
import { progressStore } from '../game/progress';
import { navigate } from '../hooks/useRouter';
import { useStore } from '../utils/store';

export function Challenge() {
  const { stageCleared } = useStore(progressStore);
  return (
    <Page title="Challenge" parent="/modes">
      <p className="mb-4 text-soft">Clear a stage to open the next one. Game speed is fixed here, whatever your difficulty setting.</p>
      <ol className="flex flex-col gap-2">
        {STAGES.map((s) => {
          const cleared = s.level <= stageCleared;
          const locked = s.level > stageCleared + 1;
          const next = s.level === stageCleared + 1;
          return (
            <li key={s.level}>
              <button
                type="button"
                disabled={locked}
                onClick={() => {
                  audio.button(s.level);
                  navigate(`/play/challenge/${s.level}`);
                }}
                className={`${next ? 'key' : 'panel ghost'} flex w-full items-center gap-4 px-4 py-3 text-left disabled:opacity-55`}
              >
                <span className="w-8 shrink-0 text-center font-neon text-2xl">{s.level}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-bold">{s.title}</span>
                  <span className={`block text-sm ${next ? 'text-white/85' : 'text-soft'}`}>{describeObjective(s.objective)}, {describeLimits(s.rules)}</span>
                </span>
                {cleared && <Check size={22} className="text-accent-ink" aria-label="Cleared" />}
                {locked && <Lock size={18} aria-label="Locked" />}
                {next && <span className="font-semibold">Play</span>}
              </button>
            </li>
          );
        })}
      </ol>
    </Page>
  );
}
