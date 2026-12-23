import { AnimatePresence } from 'framer-motion';
import { ArrowLeft, CalendarCheck, Layers, Music2, Pencil } from 'lucide-react';
import { useState } from 'react';
import { describeChoice } from '../audio/choice';
import { ownTrackStore } from '../audio/ownTrack';
import { IconButton, TileButton } from '../components/buttons';
import { Meter } from '../components/fields';
import { NameDialog } from '../components/NameDialog';
import { LinkRow } from '../components/Row';
import { dailyChallenge, describeObjective, modeName, STAGES } from '../game/modes';
import { currentStreak, levelProgress, progressStore } from '../game/progress';
import { useBack } from '../hooks/useBack';
import { goHome, navigate } from '../hooks/useRouter';
import { dayKey } from '../utils/date';
import { isNative, minimizeApp } from '../utils/platform';
import { settingsStore } from '../utils/settings';
import { useStore } from '../utils/store';

/** Home: who is playing, one big Play button, and what it will start. Everything else has its own tab. */
export function Menu() {
  const progress = useStore(progressStore);
  const settings = useStore(settingsStore);
  const own = useStore(ownTrackStore);
  const [naming, setNaming] = useState(false);
  // Nothing lies behind this screen in the Android app, so back leaves the app.
  useBack(isNative ? minimizeApp : goHome);

  const level = levelProgress(progress.xp);
  const today = dayKey();
  const dailyDone = progress.daily.lastCompleted === today;
  const streak = currentStreak(progress);
  const mode = settings.lastMode;
  const best = progress.modes[mode].best;
  const record = mode === 'challenge' ? `${progress.stageCleared} of ${STAGES.length} stages cleared` : best ? `best score ${best.toLocaleString()}` : 'not played yet';

  return (
    <div className="page home scroller">
      <div className="page-width home-grid">
        <div className="home-player flex items-center gap-2.5">
          {!isNative && <IconButton label="Back to home" onClick={goHome} note={0}><ArrowLeft size={21} /></IconButton>}
          <button
            type="button"
            onClick={() => setNaming(true)}
            aria-label={`${settings.playerName}, level ${level.level}. Change your name`}
            className="panel ghost flex min-w-0 flex-1 items-center gap-3 p-2 pr-4 text-left"
          >
            <span className="row-icon font-neon text-xl">{level.level}</span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-2 font-bold">
                <span className="truncate">{settings.playerName}</span>
                <Pencil size={13} className="shrink-0 text-soft" />
                <span className="tabular ml-auto text-sm font-medium whitespace-nowrap text-soft">{level.into} / {level.needed} XP</span>
              </span>
              <span className="mt-1.5 block"><Meter ratio={level.ratio} label="Progress to next level" /></span>
            </span>
          </button>
        </div>

        <div className="home-hero">
          <h1 className="neon neon-title text-[clamp(3.4rem,17vw,5.4rem)] leading-[0.92] text-white">Piano Tiles</h1>
          <TileButton onClick={() => navigate(mode === 'challenge' ? '/challenge' : `/play/${mode}`)} note={0} aria-label={`Play ${modeName(mode)}`} className="mt-8 w-full max-w-76 py-5">
            <span className="block font-neon text-[2.6rem] leading-none">Play</span>
          </TileButton>
        </div>

        <div className="home-setup flex flex-col gap-3">
          <div className="rows">
            <LinkRow icon={Layers} title="Mode" detail={`${modeName(mode)}, ${record}`} note={1} onClick={() => navigate('/modes')} />
            <LinkRow icon={Music2} title="Song" detail={describeChoice(settings.songId, own)} note={2} onClick={() => navigate('/songs')} />
          </div>
          <div className="rows">
            <LinkRow
              icon={CalendarCheck}
              title="Daily challenge"
              detail={dailyDone ? `Done today, ${streak} day${streak === 1 ? '' : 's'} running` : `${describeObjective(dailyChallenge(today).objective)} for 150 XP`}
              note={3}
              onClick={() => navigate('/play/daily')}
            />
          </div>
        </div>
      </div>
      <AnimatePresence>{naming && <NameDialog onClose={() => setNaming(false)} />}</AnimatePresence>
    </div>
  );
}
