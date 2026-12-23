import { AnimatePresence, motion } from 'framer-motion';
import { BarChart3, CalendarCheck, CircleHelp, House, Info, Layers, Pencil, Settings as Cog, Trophy, type LucideIcon } from 'lucide-react';
import { useState } from 'react';
import { IconButton, IvoryButton, TileButton } from '../components/buttons';
import { NameDialog } from '../components/NameDialog';
import { Meter } from '../components/fields';
import { dailyChallenge, describeObjective, modeName } from '../game/modes';
import { bestScore, currentStreak, levelProgress, progressStore } from '../game/progress';
import { useBack } from '../hooks/useBack';
import { goHome, navigate } from '../hooks/useRouter';
import { dayKey } from '../utils/date';
import { isNative, minimizeApp } from '../utils/platform';
import { settingsStore } from '../utils/settings';
import { useStore } from '../utils/store';

const KEYS: Array<{ path: string; label: string; icon: LucideIcon }> = [
  { path: '/modes', label: 'Game modes', icon: Layers },
  { path: '/leaderboard', label: 'Leaderboard', icon: Trophy },
  { path: '/statistics', label: 'Statistics', icon: BarChart3 },
  { path: '/settings', label: 'Settings', icon: Cog },
  { path: '/how-to-play', label: 'How to play', icon: CircleHelp },
  { path: '/about', label: 'About', icon: Info },
];

export function Menu() {
  const progress = useStore(progressStore);
  const settings = useStore(settingsStore);
  const [naming, setNaming] = useState(false);
  // Nothing lies behind the menu in the Android app, so back leaves the app.
  useBack(isNative ? minimizeApp : goHome);

  const level = levelProgress(progress.xp);
  const today = dayKey();
  const daily = dailyChallenge(today);
  const dailyDone = progress.daily.lastCompleted === today;
  const streak = currentStreak(progress);
  const start = settings.lastMode === 'challenge' ? '/challenge' : `/play/${settings.lastMode}`;

  const stats: Array<[string, string]> = [
    ['Best score', bestScore(progress).toLocaleString()],
    ['Games played', progress.games.toLocaleString()],
    ['Highest level', String(level.level)],
    ['Tiles tapped', progress.tiles.toLocaleString()],
  ];

  return (
    <div
      className="scroller absolute inset-0 bg-(--menu-scrim)"
      style={{ padding: 'calc(var(--top) + 14px) calc(var(--right) + 16px) calc(var(--bottom) + 18px) calc(var(--left) + 16px)' }}
    >
      <div className="menu-grid mx-auto min-h-full w-full max-w-md">
        <div className="menu-player flex items-center gap-2.5">
        {!isNative && <IconButton label="Back to home" onClick={goHome} note={0}><House size={21} /></IconButton>}
        <button
          type="button"
          onClick={() => setNaming(true)}
          aria-label={`${settings.playerName}, level ${level.level}. Change your name`}
          className="panel flex min-w-0 flex-1 items-center gap-3 p-2.5 pr-4 text-left"
        >
          <span className="grid size-12 shrink-0 place-items-center rounded-xl font-neon text-xl text-white" style={{ background: 'linear-gradient(var(--tile-far), var(--tile-near))', boxShadow: 'inset 0 -4px 0 var(--edge)' }}>
            {level.level}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-2 font-bold">
              <span className="truncate">{settings.playerName}</span>
              <Pencil size={14} className="shrink-0 text-soft" />
              <span className="tabular ml-auto text-sm font-medium whitespace-nowrap text-soft">{level.into} / {level.needed} XP</span>
            </span>
            <span className="mt-2 block"><Meter ratio={level.ratio} label="Progress to next level" /></span>
          </span>
        </button>
        </div>

        <div className="menu-hero flex flex-col items-center justify-center py-5 text-center">
          <h1 className="neon neon-title text-[clamp(3.4rem,17vw,5rem)] leading-[0.92] text-white">Piano Tiles</h1>
          <TileButton onClick={() => navigate(start)} note={0} className="mt-7 w-full max-w-72 py-4">
            <span className="block font-neon text-4xl leading-none">Play</span>
            <span className="mt-1.5 block text-sm font-medium text-white/85">{modeName(settings.lastMode)}</span>
          </TileButton>
        </div>

        <div className="menu-rest flex flex-col gap-3">
          <button type="button" onClick={() => navigate('/play/daily')} className="panel ghost flex w-full items-center gap-3 px-4 py-3 text-left transition-colors">
            <CalendarCheck size={24} className="shrink-0 text-accent-ink" />
            <span className="min-w-0 flex-1">
              <span className="block font-bold">Daily challenge</span>
              <span className="block text-sm text-soft">
                {dailyDone ? 'Done. A new one arrives at midnight.' : describeObjective(daily.objective)}
              </span>
            </span>
            <span className="text-right text-sm font-semibold whitespace-nowrap">
              {dailyDone || streak > 0 ? `${streak} day${streak === 1 ? '' : 's'}` : '+150 XP'}
            </span>
          </button>

          <nav aria-label="Menu" className="grid grid-cols-3 gap-x-1 gap-y-2">
            {KEYS.map(({ path, label, icon: Icon }, i) => (
              <motion.div key={path} initial={{ y: -14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.04 * i, type: 'spring', stiffness: 380, damping: 24 }}>
                <IvoryButton note={i + 1} onClick={() => navigate(path)} className="flex h-19 w-full flex-col items-center justify-end gap-1.5 pb-2.5 text-[0.86rem] font-bold">
                  <Icon size={23} strokeWidth={2.2} color="#5a1fb8" />
                  {label}
                </IvoryButton>
              </motion.div>
            ))}
          </nav>

          <dl className="panel grid grid-cols-4 px-1 py-3 text-center">
            {stats.map(([label, value]) => (
              <div key={label} className="flex flex-col-reverse px-1">
                <dt className="text-xs leading-tight text-soft">{label}</dt>
                <dd className="tabular font-neon text-xl leading-tight">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </div>
      <AnimatePresence>{naming && <NameDialog onClose={() => setNaming(false)} />}</AnimatePresence>
    </div>
  );
}
