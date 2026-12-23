import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { isNative } from './platform';

export interface Update { versionCode: number; version: string; apk: string; size: number; notes?: string }

interface UpdaterPlugin {
  check(options: { network: boolean }): Promise<{ update?: Update; error?: string }>;
  canInstall(): Promise<{ allowed: boolean }>;
  openInstallSettings(): Promise<void>;
  askNotifications(): Promise<void>;
  install(): Promise<void>;
  addListener(event: 'progress', fn: (e: { percent: number }) => void): Promise<PluginListenerHandle>;
  addListener(event: 'installFailed', fn: (e: { cancelled: boolean; message: string }) => void): Promise<PluginListenerHandle>;
}

// The website is always current, so all of this is for the Android app only.
const stand = import.meta.env.DEV ? (window as unknown as { __updater?: UpdaterPlugin }).__updater : undefined;
export const updater: UpdaterPlugin | null = stand ?? (isNative ? registerPlugin<UpdaterPlugin>('Updater') : null);
