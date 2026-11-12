# BP Note

A local-first blood pressure and health tracker. Log BP, pulse, SpO₂, and weight, view trends, set reminders, and export or share reports. Data stays on the device (IndexedDB). No account and no backend.

Runs as a web app, an installable PWA, or a native iOS/Android app via Capacitor.

## Quick start

```bash
cd bp-note
npm install
npm run dev
```

Then open the URL Vite prints (usually [http://localhost:5173](http://localhost:5173)).

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server with hot reload |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run gen:icons` | Regenerate PWA icons from `public/icon.svg` |

## Features

- **Readings** — Blood pressure (systolic/diastolic), pulse, SpO₂, and weight (kg or lb). Toggle any metric on or off per reading.
- **Categories** — BP is classified with American Heart Association ranges; SpO₂ has its own status.
- **Tags** — Chip-style tags per reading (before/after medicine, morning, fasting, and custom tags). Filter the table by tag.
- **Profiles** — Multiple people on one device. Switch, add, rename, or delete profiles. Each profile has its own readings and reminders.
- **Charts** — Time-series trend for BP, pulse, SpO₂, or weight. Range: last 7 / 30 / 90 / 365 days or all time.
- **Reminders** — Daily local notifications. On the web they fire while the app is open; on iOS/Android they fire in the background via Capacitor.
- **Export** — CSV, Excel (`.xlsx`), Word (`.docx`), or PDF with summary + readings table (and a chart image in PDF/Word).
- **Share** — Same four formats. On native apps this opens the OS share sheet (Messages, Mail, WhatsApp, AirDrop, Drive). On the web it uses the Web Share API, or downloads the file if share is unavailable.
- **Import** — CSV import into the current profile (backward compatible with older column layouts).
- **Auto-backup** — On desktop Chrome/Edge/Opera, append new readings weekly to a CSV you pick (works well if that file lives in iCloud Drive, Google Drive, Dropbox, or OneDrive). Hidden on native apps; use Share instead.
- **Offline / PWA** — Install from the browser (“Add to Home Screen”). Works offline after the first load.
- **Languages** — English, Spanish, French, German, Hindi, Telugu. Picker is in the profile card. Choice is saved locally; missing keys fall back to English.

## Use in the browser (PWA)

1. Run `npm run dev` (development) or host `dist/` after `npm run build`.
2. Open the site in Chrome, Edge, or Safari.
3. Use the browser’s **Install** / **Add to Home Screen** prompt.

The service worker is skipped automatically when the app runs inside the native iOS/Android shell, so you do not get double caching.

## iOS and Android

The same React app is wrapped with [Capacitor](https://capacitorjs.com/). Native projects live in `ios/` and `android/`.

### One-time setup

- **Android:** [Android Studio](https://developer.android.com/studio)
- **iOS (macOS only):** [Xcode](https://apps.apple.com/us/app/xcode/id497799835) and [CocoaPods](https://cocoapods.org)

```bash
# CocoaPods (pick one)
sudo gem install cocoapods
# or
brew install cocoapods

cd ios/App && pod install && cd -
```

### Run on a device or simulator

```bash
# Android — opens Android Studio; click Run
npm run cap:android

# iOS — opens Xcode; click Run
npm run cap:ios
```

After you change React code, rebuild and copy into the native projects:

```bash
npm run cap:sync
```

Other scripts:

| Command | What it does |
| --- | --- |
| `npm run cap:ios` | Build, sync iOS, open Xcode |
| `npm run cap:android` | Build, sync Android, open Android Studio |
| `npm run cap:run:ios` | Build and run on an iOS simulator/device |
| `npm run cap:run:android` | Build and run on an Android emulator/device |
| `npm run cap:sync` | Build web assets and sync both platforms |

App ID is `com.bpnote.tracker` (change it in `capacitor.config.json` before publishing). Launch-screen color is `#0F1220`.

### Store publishing

- **App Store:** Xcode → Product → Archive → Distribute App. Needs an [Apple Developer](https://developer.apple.com/programs/) account.
- **Play Store:** Android Studio → Build → Generate Signed Bundle / APK. Needs a [Google Play](https://play.google.com/console/) developer account.

## Adding a language

1. Copy `src/i18n/locales/en.json` to `src/i18n/locales/<code>.json` and translate the values.
2. Register it in `src/i18n/index.js` (`LANGUAGES` array and `resources`).

## Project layout

```
bp-note/
├── src/                 React app (UI, IndexedDB, exports, i18n)
├── public/              Icons and static assets
├── dist/                Vite production output
├── android/             Android Studio project
├── ios/                 Xcode project
├── capacitor.config.json
├── vite.config.js
└── package.json
```

Health data never leaves the device unless you export or share it yourself.
