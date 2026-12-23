# Piano Tiles

A neon arcade piano game for the web and Android, from one codebase.
**Developed by Hasnain Maqsood.**

React, TypeScript, Vite, Tailwind CSS, Framer Motion, HTML5 Canvas, Web Audio and Capacitor 8.

## Your contact links

Open `src/config/contact.ts` and fill in your email, WhatsApp number, GitHub and Instagram. Each button on the landing page appears once its value is filled in, and stays hidden while it is empty.

## Run it

Needs Node 22 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # game rules, progress and audio tests
npm run build      # production build in dist/
```

## Put the website on Vercel

1. Push this folder to a GitHub repository.
2. In Vercel choose **Add New > Project** and import it.
3. Press **Deploy**. `vercel.json` already sets the build, output folder, routing and caching.

Using your own domain? Set the environment variable `SITE_URL` (for example `https://pianotiles.example`) so link previews show the right image.

## Get the Android APK

### Without installing anything: GitHub Actions

1. Push the project to GitHub.
2. Open **Actions > Android APK > Run workflow**.
3. When it finishes, download **piano-tiles-debug** from the run's page. Unzip it, copy `app-debug.apk` to your phone and open it.

To get a signed release APK as well, create a keystore (below) and add these under **Settings > Secrets and variables > Actions**:

| Secret | Value |
| --- | --- |
| `PIANO_KEYSTORE_BASE64` | output of `base64 -w0 android/piano-tiles.keystore` (macOS: `base64 -i android/piano-tiles.keystore`) |
| `PIANO_KEYSTORE_PASSWORD` | your keystore password |
| `PIANO_KEY_ALIAS` | `piano-tiles` |
| `PIANO_KEY_PASSWORD` | your key password |

### On your own computer

Install [Android Studio](https://developer.android.com/studio), which includes the SDK and a JDK 21. In its SDK Manager install **Android SDK Platform 36** and **Build-Tools**. Then point the terminal at it:

```bash
# macOS:   export ANDROID_HOME=$HOME/Library/Android/sdk
# Linux:   export ANDROID_HOME=$HOME/Android/Sdk
# Windows: setx ANDROID_HOME "%LOCALAPPDATA%\Android\Sdk"
```

If you use the command-line tools instead of Android Studio:

```bash
sdkmanager "platform-tools" "platforms;android-36" "build-tools;36.0.0"
sdkmanager --licenses
```

**Debug APK**

```bash
npm run android:sync
cd android
./gradlew assembleDebug          # Windows: gradlew.bat assembleDebug
# android/app/build/outputs/apk/debug/app-debug.apk
```

**Signed release APK**

```bash
# once, and keep the file and passwords safe: updates must use the same key
keytool -genkeypair -v -keystore android/piano-tiles.keystore -alias piano-tiles -keyalg RSA -keysize 2048 -validity 10000
cp android/keystore.properties.example android/keystore.properties    # then fill it in

npm run android:sync
cd android
./gradlew assembleRelease
# android/app/build/outputs/apk/release/app-release.apk
```

Without a keystore, `assembleRelease` produces `app-release-unsigned.apk`, which phones will not install.
For Google Play, run `./gradlew bundleRelease` and upload the `.aab`. Raise `versionCode` in `android/app/build.gradle` for every update.

Always run `npm run android:sync` after changing the web code. Needs Android 7 or newer with an up-to-date Android System WebView.

## Where things are

```
src/
  landing/     the front page. Loads no game code until Start the Game is pressed
  config/      your contact details
  game/        rules, modes, engine, renderer, progress, themes. The engine has no UI in it.
  audio/       piano synthesis, melodies, music and effects
  components/  buttons, dialogs, HUD, results
  pages/       one file per screen
  hooks/       routing, back button, theme
  utils/       storage, settings, platform features
  styles/      design tokens and shared styles
  assets/      brand artwork
android/       the native project
scripts/       make_brand.py redraws every icon from one drawing
```

- Change speeds, stages and daily goals in `src/game/modes.ts`.
- Change colours in `src/game/themes.ts`.
- Add a melody in `src/audio/songs.ts`.

Scores, progress and settings are stored only on the player's device. The leaderboard is local and labelled that way.
