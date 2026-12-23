import { motion, useReducedMotion } from 'framer-motion';
import { useEffect, useState } from 'react';
import { audio } from '../audio/audio';
import { hideNativeSplash } from '../utils/platform';

const MIN_TIME = 2900;
/** Two octaves less a few: which gaps between white keys carry a black one. */
const WHITE = 10;
const BLACK_AFTER = [0, 1, 3, 4, 5, 7, 8];

/** Loading is real: each key lights as its share of the piano samples is ready. */
export function Splash({ onDone }: { onDone: () => void }) {
  const [progress, setProgress] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const still = useReducedMotion();

  useEffect(() => {
    let alive = true;
    const began = performance.now();
    hideNativeSplash();
    const minimum = still ? 1400 : MIN_TIME;
    const samples = audio.prepare((r) => alive && setProgress(r)).catch(() => {});
    const fonts = document.fonts.load('32px "Tilt Neon"').catch(() => {});
    void Promise.all([samples, fonts]).then(() => {
      if (!alive) return;
      setLoaded(true);
      window.setTimeout(() => alive && onDone(), Math.max(0, minimum - (performance.now() - began)));
    });
    // Whatever happens above, never strand the player here.
    const failsafe = window.setTimeout(() => alive && onDone(), 9000);
    return () => {
      alive = false;
      window.clearTimeout(failsafe);
    };
  }, [onDone, still]);

  // Keys light left to right, never ahead of the actual loading.
  const [lit, setLit] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => setLit((n) => (n < Math.floor(progress * WHITE) ? n + 1 : n)), still ? 0 : 210);
    return () => window.clearInterval(id);
  }, [progress, still]);

  const rise = (delay: number) => ({
    initial: { opacity: 0, y: still ? 0 : 18 },
    animate: { opacity: 1, y: 0 },
    transition: { delay: still ? 0 : delay, duration: 0.7, ease: [0.2, 0.8, 0.2, 1] as const },
  });

  return (
    <motion.div
      className="fixed inset-0 z-50 overflow-hidden text-white"
      style={{ background: 'linear-gradient(165deg, #2a0a6b 0%, #8a1cff 38%, #5a5cff 66%, #22c7f2 100%)' }}
      exit={{ opacity: 0, scale: still ? 1 : 1.12 }}
      transition={{ duration: 0.55, ease: 'easeIn' }}
      onClick={() => loaded && onDone()}
    >
      {[0, 1, 2].map((i) => (
        <motion.div
          key={i}
          aria-hidden="true"
          className="absolute top-[34%] left-1/2 aspect-square w-[min(150vw,1100px)] rounded-full border border-white/40"
          style={{ x: '-50%', y: '-50%', boxShadow: 'inset 0 0 90px rgb(255 95 210 / .5), 0 0 60px rgb(255 95 210 / .35)' }}
          initial={{ scale: 0.1, opacity: 0 }}
          animate={still ? { scale: 0.5 + i * 0.25, opacity: 0.35 } : { scale: [0.1, 1.2], opacity: [0, 0.75, 0] }}
          transition={still ? { duration: 0 } : { duration: 3.6, delay: i * 1.1, repeat: Infinity, ease: 'easeOut' }}
        />
      ))}

      <div className="relative flex h-full flex-col items-center justify-center px-6 pb-[24vh] text-center">
        <motion.h1
          className="neon text-[clamp(3.2rem,17vw,7rem)] leading-[0.95]"
          initial={{ opacity: 0, scale: still ? 1 : 0.7, filter: still ? 'none' : 'blur(14px)' }}
          animate={{ opacity: still ? 1 : [0, 1, 0.45, 1], scale: 1, filter: 'blur(0px)' }}
          transition={{ duration: still ? 0.3 : 0.95, ease: [0.2, 0.9, 0.2, 1] }}
        >
          Piano Tiles
        </motion.h1>
        <motion.p className="mt-9 text-lg text-white/90" {...rise(0.85)}>A game by</motion.p>
        <motion.p className="mt-1 text-[clamp(1.7rem,7.4vw,2.6rem)] leading-tight font-extrabold tracking-tight" {...rise(1.05)}>
          Hasnain Maqsood
        </motion.p>
        <motion.p className="mt-2 text-base font-semibold text-white/90" {...rise(1.3)}>Developed by Hasnain Maqsood</motion.p>
      </div>

      <motion.div
        role="progressbar"
        aria-label="Loading"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(progress * 100)}
        className="absolute inset-x-0 bottom-0 mx-auto flex h-[25vh] max-w-3xl px-2"
        initial={{ y: still ? 0 : '100%' }}
        animate={{ y: 0 }}
        transition={{ delay: 0.25, type: 'spring', stiffness: 120, damping: 20 }}
      >
        {Array.from({ length: WHITE }, (_, i) => (
          <div key={i} className="relative flex-1 px-[1.5px]">
            <div
              className="h-full rounded-t-[3px] transition-all duration-300"
              style={{
                background: i < lit ? 'linear-gradient(#ffffff, #7fe9ff 70%, #5fe3ff)' : 'linear-gradient(rgb(255 255 255 / .4), rgb(255 255 255 / .2))',
                boxShadow: i < lit ? '0 0 34px #7fe9ff' : 'none',
              }}
            />
            {BLACK_AFTER.includes(i) && (
              <div
                className="absolute top-0 right-0 z-10 h-[58%] w-[58%] translate-x-1/2 rounded-b-md transition-shadow duration-300"
                style={{
                  background: 'linear-gradient(#0b0a2a, #2b3a96)',
                  boxShadow: i < lit ? '0 5px 0 #ff5fd2, 0 10px 26px #ff5fd2' : '0 4px 0 #15123f',
                }}
              />
            )}
          </div>
        ))}
      </motion.div>
    </motion.div>
  );
}
