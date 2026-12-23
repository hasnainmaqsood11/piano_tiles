import { App } from '@capacitor/app';
import { Capacitor, SystemBars, SystemBarsStyle } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Share } from '@capacitor/share';
import { SplashScreen } from '@capacitor/splash-screen';
import { settingsStore } from './settings';

export const isNative = Capacitor.isNativePlatform();
const quiet = (p: Promise<unknown>) => void p.catch(() => {});

export type Buzz = 'tap' | 'mistake' | 'over' | 'success';
const WEB_PATTERNS: Record<Buzz, number | number[]> = { tap: 8, mistake: 45, over: [60, 40, 110], success: [20, 40, 20, 40, 50] };

export function vibrate(kind: Buzz): void {
  if (!settingsStore.get().vibration) return;
  if (isNative) {
    if (kind === 'tap') quiet(Haptics.impact({ style: ImpactStyle.Light }));
    else if (kind === 'mistake') quiet(Haptics.impact({ style: ImpactStyle.Heavy }));
    else quiet(Haptics.notification({ type: kind === 'over' ? NotificationType.Error : NotificationType.Success }));
  } else if ('vibrate' in navigator && navigator.userActivation?.hasBeenActive) {
    navigator.vibrate(WEB_PATTERNS[kind]);
  }
}

/** Whether this device can vibrate at all, so Settings can say so instead of pretending. */
export const canVibrate = isNative || ('vibrate' in navigator && window.matchMedia('(pointer: coarse)').matches);

/** Android: hides the status and navigation bars during a run, and brings them back after. */
export function setImmersive(on: boolean): void {
  if (!isNative) return;
  quiet(on ? SystemBars.hide() : SystemBars.show());
}

export function styleSystemBars(appearance: 'dark' | 'light'): void {
  if (!isNative) return;
  quiet(SystemBars.setStyle({ style: appearance === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }));
}

export function hideNativeSplash(): void {
  if (isNative) quiet(SplashScreen.hide());
}

/** Calls back when the app goes to or from the background, on any platform. */
export function onVisibility(fn: (visible: boolean) => void): () => void {
  const handler = () => fn(!document.hidden);
  document.addEventListener('visibilitychange', handler);
  const native = isNative ? App.addListener('appStateChange', (s) => fn(s.isActive)) : null;
  return () => {
    document.removeEventListener('visibilitychange', handler);
    if (native) quiet(native.then((h) => h.remove()));
  };
}

export function onAndroidBack(fn: () => void): () => void {
  if (!isNative) return () => {};
  const handle = App.addListener('backButton', fn);
  return () => quiet(handle.then((h) => h.remove()));
}

export const minimizeApp = () => quiet(App.minimizeApp());

export async function shareText(title: string, text: string): Promise<'shared' | 'copied' | 'cancelled' | 'failed'> {
  const url = isNative ? undefined : window.location.origin;
  try {
    if (isNative) {
      await Share.share({ title, text, dialogTitle: title });
      return 'shared';
    }
    if (typeof navigator.share === 'function') {
      await navigator.share({ title, text, url });
      return 'shared';
    }
  } catch (e) {
    const message = e instanceof Error ? `${e.name} ${e.message}` : '';
    if (/abort|cancel/i.test(message)) return 'cancelled';
  }
  try {
    await navigator.clipboard.writeText(url ? `${text} ${url}` : text);
    return 'copied';
  } catch {
    return 'failed';
  }
}
