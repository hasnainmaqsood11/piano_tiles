import { useEffect, useRef, useState } from 'react';
import { useBack } from '../hooks/useBack';
import { hideNativeSplash, minimizeApp, onVisibility, styleSystemBars } from '../utils/platform';
import { updater, type Update } from '../utils/updater';
import './update.css';

type Step = 'offer' | 'permission' | 'downloading' | 'installing' | 'failed';
const KEYS = 14;

/** Shown in place of the whole game until the new version is installed. */
export function UpdateScreen({ update }: { update: Update }) {
  const [step, setStep] = useState<Step>('offer');
  const [percent, setPercent] = useState(0);
  const [problem, setProblem] = useState('');
  const waiting = useRef(false);
  useBack(minimizeApp);

  const run = async () => {
    const api = updater!;
    const { allowed } = await api.canInstall();
    if (!allowed) {
      setStep('permission');
      return;
    }
    waiting.current = false;
    setPercent(0);
    setStep('downloading');
    try {
      await api.install();
      setStep('installing');
    } catch (e) {
      const text = e instanceof Error ? e.message : '';
      setProblem(/damaged|room/i.test(text) ? `${text}.` : 'The download stopped. Check your internet connection.');
      setStep('failed');
    }
  };
  const latest = useRef(run);
  useEffect(() => {
    latest.current = run;
  });

  useEffect(() => {
    hideNativeSplash();
    styleSystemBars('dark');
    const api = updater!;
    const handles = [
      api.addListener('progress', (e) => {
        setPercent(e.percent);
        if (e.percent >= 100) setStep((s) => (s === 'downloading' ? 'installing' : s));
      }),
      api.addListener('installFailed', (e) => {
        setProblem(e.cancelled ? 'The install was cancelled.' : 'Android could not install the update.');
        setStep('failed');
      }),
    ];
    // Back from Android's settings with permission given: carry straight on.
    const off = onVisibility((visible) => {
      if (!visible || !waiting.current) return;
      void api.canInstall().then(({ allowed }) => (allowed ? latest.current() : undefined));
    });
    return () => {
      off();
      handles.forEach((h) => void h.then((x) => x.remove()));
    };
  }, []);

  const openSettings = () => {
    waiting.current = true;
    void updater!.openInstallSettings();
  };

  const busy = step === 'downloading' || step === 'installing';
  const size = update.size ? `${(update.size / 1_048_576).toFixed(1)} MB` : '';
  const lit = step === 'installing' ? KEYS : Math.round((percent / 100) * KEYS);

  return (
    <main className="update" aria-labelledby="update-title">
      <div className="update-body">
        <h1 id="update-title">{step === 'permission' ? 'One switch to turn on' : busy ? 'Updating' : step === 'failed' ? 'Update not finished' : 'New update is here'}</h1>
        <div aria-live="polite">
          {step === 'offer' && (
            <>
              <p className="update-version">Version {update.version}{size && `, ${size}`}</p>
              {update.notes && <p>{update.notes}</p>}
              <p>Update to keep playing. Your scores and progress stay.</p>
            </>
          )}
          {step === 'permission' && <p>Android needs your permission before a game can update itself. Turn on “Allow from this source” and come back. You only do this once.</p>}
          {step === 'downloading' && <p className="update-version">Downloading, {percent}%</p>}
          {step === 'installing' && <p>Installing. If Android asks, tap Update. The game closes for a moment, then you can open it again.</p>}
          {step === 'failed' && <p>{problem}</p>}
        </div>

        {step === 'permission' ? (
          <button type="button" className="key" onClick={openSettings}>Open settings</button>
        ) : (
          !busy && <button type="button" className="key" onClick={() => void run()}>{step === 'failed' ? 'Try again' : 'Update now'}</button>
        )}
        {step === 'failed' && <a href={update.apk} target="_blank" rel="noopener noreferrer">Download in browser instead</a>}
      </div>

      <div className="update-keys" role="progressbar" aria-label="Update progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={step === 'installing' ? 100 : percent}>
        {Array.from({ length: KEYS }, (_, i) => <i key={i} className={i < lit ? 'is-lit' : ''} />)}
      </div>
    </main>
  );
}
