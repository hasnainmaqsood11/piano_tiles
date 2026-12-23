import { useState } from 'react';
import { GhostButton } from '../components/buttons';
import { Page, Section } from '../components/Page';
import { SONGS } from '../audio/songs';
import { checkForUpdate } from '../update/useUpdate';
import { updater } from '../utils/updater';

/** Android app only. If there is an update, the update screen takes over by itself. */
function UpdateCheck() {
  const [state, setState] = useState<'idle' | 'checking' | 'update' | 'current' | 'failed'>('idle');
  const text = { idle: '', checking: 'Checking', update: 'Update found', current: 'You have the latest version', failed: 'Could not check. Look at your internet connection and try again.' }[state];
  return (
    <div className="mt-4 text-center">
      <GhostButton
        className="mx-auto bg-panel"
        disabled={state === 'checking'}
        onClick={() => {
          setState('checking');
          void checkForUpdate().then(setState);
        }}
      >
        Check for updates
      </GhostButton>
      <p role="status" className="mt-2 min-h-6 text-sm text-soft">{text}</p>
    </div>
  );
}

export function About() {
  return (
    <Page title="About" parent="/settings">
      <div className="key px-6 pt-10 pb-7 text-center">
        <p className="neon text-5xl leading-none">Piano Tiles</p>
        <p className="mt-6 text-white/85">A game by</p>
        <p className="mt-0.5 text-3xl font-extrabold tracking-tight">Hasnain Maqsood</p>
        <p className="mt-3 font-semibold text-white/90">Developed by Hasnain Maqsood</p>
      </div>
      <Section title="The game" className="mt-9">
        <div className="panel p-4 text-soft">
          <p>Five modes, twenty stages and a new challenge every day, on a runway of neon. Every tile you tap plays the next note of the song you chose.</p>
          <p className="mt-3">Once it has loaded, it plays without a connection. Scores, progress and settings are kept only on this device, and nothing is sent anywhere.</p>
        </div>
      </Section>
      <Section title="The music">
        <div className="panel p-4">
          <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {SONGS.map((s) => <li key={s.id}><span className="font-semibold">{s.title}</span> <span className="text-soft">{s.composer}</span></li>)}
          </ul>
          <p className="mt-3 text-sm text-soft">The originals were written for this game. The classics are in the public domain. All are played on a piano synthesised by the game itself.</p>
        </div>
      </Section>
      <p className="text-center text-sm text-soft">Version {__APP_VERSION__}</p>
      {updater && <UpdateCheck />}
    </Page>
  );
}
