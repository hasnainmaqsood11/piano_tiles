import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.hasnainmaqsood.pianotiles',
  appName: 'Piano Tiles',
  webDir: 'dist',
  backgroundColor: '#2a0a6b',
  android: { allowMixedContent: false },
  plugins: {
    SplashScreen: {
      // The web app hides the native splash as soon as its own animated one has painted.
      launchAutoHide: true,
      launchShowDuration: 3000,
      launchFadeOutDuration: 250,
      backgroundColor: '#2a0a6b',
      showSpinner: false,
    },
    SystemBars: { insetsHandling: 'css', initialViewportFitValueHint: 'cover', style: 'DARK' },
  },
};

export default config;
