import { useEffect, useRef, useState } from 'react';
import { contact } from '../config/contact';
import { useBack } from '../hooks/useBack';
import { hideNativeSplash, minimizeApp, onVisibility, styleSystemBars, vibrate } from '../utils/platform';
import { BrandIcon, PianoIcon } from './icons';
import './landing.css';
import { socialLinks } from './links';
import { LandingScene } from './scene';

const EXIT_TIME = 650;
const links = socialLinks();

/**
 * The front door. It has no game code in it: `loadGame` fetches that, and runs
 * only when Start the Game is pressed.
 */
export function Landing({ loadGame, onEnter }: { loadGame: () => Promise<unknown>; onEnter: () => void }) {
  const page = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = useRef<LandingScene | null>(null);
  const [state, setState] = useState<'idle' | 'starting' | 'failed'>('idle');
  const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useBack(minimizeApp);

  useEffect(() => {
    hideNativeSplash();
    styleSystemBars('dark');
    const node = page.current!;
    let s: LandingScene;
    try {
      s = scene.current = new LandingScene(canvas.current!, still);
    } catch {
      return; // No canvas: the gradient and the content stand on their own.
    }
    s.start();
    const onScroll = () => s.setScroll(node.scrollTop);
    const onPoint = (e: PointerEvent) => s.point(e.clientX, e.clientY);
    const observer = new ResizeObserver(() => s.resize());
    observer.observe(canvas.current!);
    node.addEventListener('scroll', onScroll, { passive: true });
    if (!still) node.addEventListener('pointermove', onPoint, { passive: true });
    if (!still) node.addEventListener('pointerdown', onPoint, { passive: true });
    const off = onVisibility((visible) => (visible ? s.start() : s.stop()));
    return () => {
      s.stop();
      off();
      observer.disconnect();
      node.removeEventListener('scroll', onScroll);
      node.removeEventListener('pointermove', onPoint);
      node.removeEventListener('pointerdown', onPoint);
      scene.current = null;
    };
  }, [still]);

  // Sections below the fold rise in as they are reached.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-seen');
        observer.unobserve(e.target);
      }),
      { root: page.current, threshold: 0.15 },
    );
    page.current!.querySelectorAll('.landing-reveal').forEach((n) => observer.observe(n));
    return () => observer.disconnect();
  }, []);

  const start = async () => {
    if (state === 'starting') return;
    setState('starting');
    vibrate('tap');
    scene.current?.burst();
    try {
      await Promise.all([loadGame(), new Promise((r) => setTimeout(r, still ? 0 : EXIT_TIME))]);
      onEnter();
    } catch {
      setState('failed');
    }
  };

  return (
    <div ref={page} className={`landing ${state === 'starting' ? 'is-starting' : ''}`}>
      <div className="landing-sky" aria-hidden="true"><i /><i /><i /></div>
      <canvas ref={canvas} className="landing-canvas" aria-hidden="true" />

      <main className="landing-body">
        <section className="landing-hero" aria-labelledby="landing-title">
          <PianoIcon />
          <h1 id="landing-title" data-text="PIANO TILES">PIANO TILES</h1>
          <p className="landing-tagline">Feel the Rhythm. Master the Beat.</p>
          <p className="landing-intro">Test your reflexes, unlock your rhythm, and beat your highest score in this addictive piano game.</p>
          <button type="button" className="landing-start" onClick={start} aria-busy={state === 'starting'}>
            <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M6 3.8v16.4a1 1 0 0 0 1.5.9l13.6-8.2a1 1 0 0 0 0-1.8L7.5 2.9A1 1 0 0 0 6 3.8Z" fill="currentColor" /></svg>
            <span>START THE GAME</span>
          </button>
          <p role="alert" className="landing-error">
            {state === 'failed' && 'The game could not load. Check your connection, then reload the page.'}
          </p>
        </section>

        {links.length > 0 && (
          <section className="landing-connect landing-reveal" aria-labelledby="connect-title">
            <h2 id="connect-title">Connect With Me</h2>
            <p className="landing-lead">Let’s Build Something Amazing Together!</p>
            <p className="landing-copy">If you want to bring ideas like this to life, let’s connect.</p>
            <ul>
              {links.map((l) => (
                <li key={l.id}>
                  <a href={l.href} className={`landing-link is-${l.id}`} {...(l.id === 'email' ? {} : { target: '_blank', rel: 'noopener noreferrer' })}>
                    <span className="landing-icon"><BrandIcon id={l.id} /></span>
                    <span><b>{l.label}</b><small>{l.detail}</small></span>
                  </a>
                </li>
              ))}
            </ul>
          </section>
        )}

        <footer className="landing-footer">
          Developed with{' '}
          <svg viewBox="0 0 24 24" width="20" height="20" role="img" aria-label="love"><path d="M12 21.2 3.3 12.6a5.7 5.7 0 0 1 8.1-8l.6.6.6-.6a5.7 5.7 0 0 1 8.1 8L12 21.2Z" fill="#ff3d6e" /></svg>{' '}
          by <strong>{contact.name}</strong>
        </footer>
      </main>
    </div>
  );
}
