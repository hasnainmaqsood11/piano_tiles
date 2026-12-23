import { Page, Section } from '../components/Page';
import { SONGS } from '../audio/songs';

export function About() {
  return (
    <Page title="About">
      <div className="key px-6 pt-10 pb-7 text-center">
        <p className="neon text-5xl leading-none">Piano Tiles</p>
        <p className="mt-6 text-white/85">A game by</p>
        <p className="mt-0.5 text-3xl font-extrabold tracking-tight">Hasnain Maqsood</p>
        <p className="mt-3 font-semibold text-white/90">Developed by Hasnain Maqsood</p>
      </div>
      <Section title="The game" className="mt-9">
        <div className="panel p-4 text-soft">
          <p>Five modes, twenty stages and a new challenge every day, on a runway of neon. Every tile you tap plays the next note of a real piece of music.</p>
          <p className="mt-3">Once it has loaded, it plays without a connection. Scores, progress and settings are kept only on this device, and nothing is sent anywhere.</p>
        </div>
      </Section>
      <Section title="The music">
        <div className="panel p-4">
          <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {SONGS.map((s) => <li key={s.title}><span className="font-semibold">{s.title}</span> <span className="text-soft">{s.composer}</span></li>)}
          </ul>
          <p className="mt-3 text-sm text-soft">All in the public domain, played on a piano synthesised by the game itself.</p>
        </div>
      </Section>
      <p className="text-center text-sm text-soft">Version {__APP_VERSION__}</p>
    </Page>
  );
}
