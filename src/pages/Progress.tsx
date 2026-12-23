import { Award } from 'lucide-react';
import { useState } from 'react';
import { Meter, Segmented } from '../components/fields';
import { Page, Section } from '../components/Page';
import { MODES, STAGES } from '../game/modes';
import { ACHIEVEMENTS, levelProgress, overallAccuracy, progressStore } from '../game/progress';
import { formatDate, formatDuration } from '../utils/date';
import { useStore } from '../utils/store';
import { LeaderboardPanel } from './Leaderboard';

function StatisticsPanel() {
  const p = useStore(progressStore);
  const level = levelProgress(p.xp);
  const totals: Array<[string, string]> = [
    ['Tiles tapped', p.tiles.toLocaleString()],
    ['Accuracy', p.tiles ? `${(overallAccuracy(p) * 100).toFixed(1)}%` : '0%'],
    ['Games played', p.games.toLocaleString()],
    ['Time played', formatDuration(p.playTime)],
    ['Longest chain', p.bestCombo.toLocaleString()],
    ['Top speed', `${p.topSpeed.toFixed(1)} tiles/s`],
    ['Long tiles held', p.holds.toLocaleString()],
    ['Best daily streak', `${p.daily.bestStreak} day${p.daily.bestStreak === 1 ? '' : 's'}`],
  ];

  return (
    <>
      <Section title={`Level ${level.level}`}>
        <div className="panel p-4">
          <Meter ratio={level.ratio} label="Progress to next level" />
          <p className="tabular mt-2 text-sm text-soft">{(level.needed - level.into).toLocaleString()} XP to level {level.level + 1}</p>
        </div>
      </Section>
      <Section title="All modes">
        <dl className="panel grid grid-cols-2 gap-x-6 gap-y-4 p-4">
          {totals.map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-soft">{label}</dt>
              <dd className="tabular font-neon text-2xl leading-tight">{value}</dd>
            </div>
          ))}
        </dl>
      </Section>
      <Section title="Personal bests">
        <div className="panel scroller overflow-x-auto px-4 py-1">
          <table className="tabular w-full text-left">
            <thead className="text-sm text-soft">
              <tr>{['Mode', 'Best', 'Games', 'Tiles', 'Chain'].map((h, i) => <th key={h} scope="col" className={`py-2 font-medium ${i ? 'pl-3 text-right' : ''}`}>{h}</th>)}</tr>
            </thead>
            <tbody>
              {MODES.map((m) => {
                const s = p.modes[m.id];
                return (
                  <tr key={m.id} className="border-t border-line">
                    <th scope="row" className="py-2.5 font-bold">{m.name}</th>
                    {[s.best, s.games, s.tiles, s.bestCombo].map((n, i) => <td key={i} className="py-2.5 pl-3 text-right">{n.toLocaleString()}</td>)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-sm text-soft">Challenge stages cleared: {p.stageCleared} of {STAGES.length}</p>
      </Section>
    </>
  );
}

function AchievementsPanel() {
  const p = useStore(progressStore);
  const earned = Object.keys(p.achievements).length;
  return (
    <>
      <p className="mb-3 text-soft">{earned} of {ACHIEVEMENTS.length} earned.</p>
      <ul className="flex flex-col gap-2">
        {ACHIEVEMENTS.map((a) => {
          const at = p.achievements[a.id];
          const [value, target] = a.measure(p);
          return (
            <li key={a.id} className="panel flex items-center gap-4 p-3.5">
              <span
                className="grid size-11 shrink-0 place-items-center rounded-lg text-white"
                style={at ? { background: 'linear-gradient(var(--tile-far), var(--tile-near))', boxShadow: 'inset 0 -4px 0 var(--edge)' } : { background: 'var(--line)', color: 'var(--soft)' }}
              >
                <Award size={22} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-bold">{a.name}</div>
                <div className="text-sm text-soft">{a.detail}</div>
                {!at && target > 1 && (
                  <div className="mt-2 flex items-center gap-3">
                    <div className="flex-1"><Meter ratio={value / target} label={a.name} /></div>
                    <span className="tabular text-xs text-soft">{Math.floor(Math.min(value, target)).toLocaleString()} / {target.toLocaleString()}</span>
                  </div>
                )}
                {at && <div className="mt-0.5 text-sm font-semibold text-accent-ink">Earned {formatDate(at)}</div>}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

const VIEWS = [
  { id: 'statistics', name: 'Statistics' },
  { id: 'leaderboard', name: 'Leaderboard' },
  { id: 'achievements', name: 'Awards' },
] as const;

/** Everything the player has done so far, one view at a time. */
export function Progress() {
  const [view, setView] = useState<(typeof VIEWS)[number]['id']>('statistics');
  return (
    <Page tab title="Progress" intro="Your numbers, best runs and awards.">
      <Segmented label="View" value={view} onChange={setView} options={[...VIEWS]} />
      <div className="mt-5">
        {view === 'statistics' && <StatisticsPanel />}
        {view === 'leaderboard' && <LeaderboardPanel />}
        {view === 'achievements' && <AchievementsPanel />}
      </div>
    </Page>
  );
}
