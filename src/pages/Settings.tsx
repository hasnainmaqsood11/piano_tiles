import { AnimatePresence } from 'framer-motion';
import { Check, CircleHelp, Gauge, Info, Lock, Palette, UserRound, Volume2 } from 'lucide-react';
import { useState } from 'react';
import { audio } from '../audio/audio';
import { GhostButton } from '../components/buttons';
import { Dialog } from '../components/Dialog';
import { Segmented, Slider, Toggle } from '../components/fields';
import { NameDialog } from '../components/NameDialog';
import { Page, Section } from '../components/Page';
import { LinkRow } from '../components/Row';
import { toast } from '../components/toast';
import { DIFFICULTY_INFO } from '../game/modes';
import { levelFromXp, progressStore, resetProgress } from '../game/progress';
import { activeTheme, THEMES } from '../game/themes';
import { DIFFICULTIES } from '../game/types';
import { navigate } from '../hooks/useRouter';
import { canVibrate, vibrate } from '../utils/platform';
import { settingsStore, updateSettings } from '../utils/settings';
import { useStore } from '../utils/store';

/** A table of contents. Each row shows its current value and opens a page of its own. */
export function Settings() {
  const s = useStore(settingsStore);
  const level = levelFromXp(useStore(progressStore).xp);
  const on = (value: boolean, name: string) => `${name} ${value ? 'on' : 'off'}`;
  return (
    <Page tab title="Settings">
      <Section title="Game">
        <div className="rows">
          <LinkRow icon={Volume2} title="Sound and music" detail={`${on(s.sound, 'Sound')}, ${on(s.music, 'music')}`} onClick={() => navigate('/settings/sound')} />
          <LinkRow icon={Gauge} title="Gameplay" detail={`${DIFFICULTY_INFO[s.difficulty].name} difficulty`} note={1} onClick={() => navigate('/settings/gameplay')} />
          <LinkRow icon={Palette} title="Appearance" detail={`${activeTheme(s.themeId, level).name}, ${s.appearance}`} note={2} onClick={() => navigate('/settings/appearance')} />
        </div>
      </Section>
      <Section title="You">
        <div className="rows">
          <LinkRow icon={UserRound} title="Player" detail={s.playerName} note={3} onClick={() => navigate('/settings/player')} />
        </div>
      </Section>
      <Section title="Help">
        <div className="rows">
          <LinkRow icon={CircleHelp} title="How to play" detail="Tiles, keys and rules" note={4} onClick={() => navigate('/how-to-play')} />
          <LinkRow icon={Info} title="About" detail={`Version ${__APP_VERSION__}, by Hasnain Maqsood`} note={5} onClick={() => navigate('/about')} />
        </div>
      </Section>
    </Page>
  );
}

export function SoundSettings() {
  const s = useStore(settingsStore);
  return (
    <Page title="Sound and music" parent="/settings">
      <div className="panel divide-y divide-line px-4">
        <div className="py-1">
          <Toggle label="Sound" hint="Piano notes and effects" checked={s.sound} onChange={(sound) => updateSettings({ sound })} />
          <Slider label="Sound volume" value={s.soundVolume} disabled={!s.sound} onChange={(soundVolume) => updateSettings({ soundVolume })} onRelease={() => audio.button(2)} />
        </div>
        <div className="py-1">
          <Toggle label="Music" hint="Menu music, the beat during runs, and your own song" checked={s.music} onChange={(music) => updateSettings({ music })} />
          <Slider label="Music volume" value={s.musicVolume} disabled={!s.music} onChange={(musicVolume) => updateSettings({ musicVolume })} />
        </div>
      </div>
    </Page>
  );
}

export function GameplaySettings() {
  const s = useStore(settingsStore);
  return (
    <Page title="Gameplay" parent="/settings">
      <Section title="Difficulty">
        <Segmented label="Difficulty" value={s.difficulty} onChange={(difficulty) => updateSettings({ difficulty })} options={DIFFICULTIES.map((id) => ({ id, name: DIFFICULTY_INFO[id].name }))} />
        <p className="mt-2 text-sm text-soft">
          {DIFFICULTY_INFO[s.difficulty].points} points a tile at {Math.round(DIFFICULTY_INFO[s.difficulty].speed * 100)}% speed. Applies to Classic, Arcade, Zen and Rush.
        </p>
      </Section>
      <Section title="Touch">
        <div className="panel px-4">
          <Toggle
            label="Vibration"
            hint={canVibrate ? 'A light tick on every tile' : 'This device cannot vibrate'}
            checked={s.vibration && canVibrate}
            disabled={!canVibrate}
            onChange={(vibration) => {
              updateSettings({ vibration });
              if (vibration) vibrate('mistake');
            }}
          />
        </div>
      </Section>
    </Page>
  );
}

export function AppearanceSettings() {
  const s = useStore(settingsStore);
  const level = levelFromXp(useStore(progressStore).xp);
  const theme = activeTheme(s.themeId, level);
  return (
    <Page title="Appearance" parent="/settings">
      <Section title="Brightness">
        <Segmented label="Appearance" value={s.appearance} onChange={(appearance) => updateSettings({ appearance })} options={[{ id: 'dark', name: 'Dark' }, { id: 'light', name: 'Light' }]} />
      </Section>
      <Section title="Colour theme">
        <p className="mb-3 text-soft">You are level {level}. New themes open as you level up.</p>
        <div role="radiogroup" aria-label="Colour theme" className="grid grid-cols-3 gap-2.5">
          {THEMES.map((t, i) => {
            const locked = t.unlockLevel > level;
            const on = t.id === theme.id;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={locked}
                onClick={() => {
                  updateSettings({ themeId: t.id });
                  audio.button(i);
                }}
                className="relative h-28 overflow-hidden rounded-xl border-2 text-left"
                style={{ background: `linear-gradient(${t.sky.join(', ')})`, borderColor: on ? '#fff' : 'transparent', boxShadow: on ? '0 0 0 3px var(--accent-ink)' : 'none' }}
              >
                <span aria-hidden="true" className="absolute top-3 left-1/2 h-9 w-11 -translate-x-1/2 rounded-t-md rounded-b-[2px]" style={{ background: `linear-gradient(${t.tile.join(', ')})`, boxShadow: `0 5px 0 ${t.edge}, 0 9px 16px ${t.edge}` }} />
                {(locked || on) && (
                  <span className="absolute top-1.5 right-1.5 grid size-6 place-items-center rounded-full bg-[#0b0a2a] text-white">{locked ? <Lock size={12} /> : <Check size={14} />}</span>
                )}
                <span className="absolute inset-x-0 bottom-0 bg-[#0b0a2a]/80 px-2 py-1 text-center text-xs font-semibold text-white">
                  {t.name}
                  {locked && <span className="block font-medium text-white/80">Level {t.unlockLevel}</span>}
                </span>
              </button>
            );
          })}
        </div>
      </Section>
    </Page>
  );
}

export function PlayerSettings() {
  const { playerName } = useStore(settingsStore);
  const [dialog, setDialog] = useState<'reset' | 'name' | null>(null);
  return (
    <Page title="Player" parent="/settings">
      <Section title="Name">
        <div className="panel flex items-center gap-4 p-4">
          <p className="min-w-0 flex-1 truncate text-lg font-bold">{playerName}</p>
          <GhostButton onClick={() => setDialog('name')}>Change name</GhostButton>
        </div>
      </Section>
      <Section title="Saved progress">
        <div className="panel p-4">
          <p className="text-soft">Your scores, level and awards are kept only on this device.</p>
          <GhostButton className="mt-4 text-(--danger)!" onClick={() => setDialog('reset')}>Reset progress</GhostButton>
        </div>
      </Section>
      <AnimatePresence>
        {dialog === 'name' && <NameDialog key="name" onClose={() => setDialog(null)} />}
        {dialog === 'reset' && (
          <Dialog key="reset" title="Reset progress?" onClose={() => setDialog(null)}>
            <p className="mt-2 text-soft">This erases your scores, level, achievements, cleared stages and daily streak from this device. It cannot be undone. Your settings and name stay.</p>
            <div className="mt-5 grid gap-3">
              <GhostButton data-autofocus onClick={() => setDialog(null)}>Keep my progress</GhostButton>
              <button
                type="button"
                className="min-h-12 rounded-xl bg-[#b3123f] px-4 font-semibold text-white hover:bg-[#cf1a4c]"
                onClick={() => {
                  resetProgress();
                  setDialog(null);
                  toast('Progress reset');
                }}
              >
                Reset progress
              </button>
            </div>
          </Dialog>
        )}
      </AnimatePresence>
    </Page>
  );
}
