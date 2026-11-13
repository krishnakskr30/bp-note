# BP Note

A local-first blood pressure and health tracker. Log BP, pulse, SpO₂, and weight, view trends, set reminders, and export or share reports. Data stays on the device. No account and no backend.

**One codebase, three targets.** BP Note is an [Expo](https://expo.dev) / React Native app. The same components render the website (via `react-native-web`), the iOS app and the Android app.

## Quick start

```bash
npm install
npx expo start          # dev server; press w (web), i (iOS simulator), a (Android emulator)
```

| Command | What it does |
| --- | --- |
| `npm start` | Start the Expo dev server |
| `npm run web` | Dev server, opens the web app |
| `npm run ios` | Build and run the iOS app locally (needs Xcode + CocoaPods) |
| `npm run android` | Build and run the Android app locally (needs Android Studio / SDK) |
| `npm run build:web` | Static web build into `dist/` plus a service worker (installable PWA, works offline) |
| `npm test` | Unit tests (storage, encryption, CSV, exports, chart data) |
| `npm run doctor` | `expo-doctor` dependency and config checks |

Native modules (notifications, SQLite, file system, image picker) are used, so the app needs a **development build** rather than Expo Go: `npm run ios` / `npm run android`, or `npx eas-cli build --profile development`.

## Features

- **Readings** — Blood pressure (systolic/diastolic), pulse, SpO₂, and weight (kg or lb). Toggle any metric on or off per reading.
- **Categories** — BP is classified with American Heart Association ranges; SpO₂ has its own status.
- **Tags** — Chip-style tags per reading (before/after medicine, morning, fasting, custom). Filter history by tag.
- **Profiles** — Multiple people on one device, each with their own readings, reminders and weight unit. Photo, gender and birth date (age is computed).
- **Charts** — Trend for BP, pulse, SpO₂, or weight over 7 / 30 / 90 / 365 days or all time. Tap a point for its values.
- **Reminders** — Daily notifications. On iOS/Android they are real OS notifications and fire with the app closed. On the web they fire while the tab is open.
- **Export** — CSV, Excel (`.xlsx`), Word (`.docx`), or PDF with summary, trend chart and readings table. On the web this downloads; on iOS/Android it saves into the app's `Documents/exports` folder (visible in Files / file managers).
- **Share** — Same four formats through the OS share sheet (or the Web Share API, falling back to download).
- **Import** — CSV import into the current profile (backward compatible with older column layouts).
- **Auto-backup** — Appends new readings daily to a CSV: `Documents/bp-note-backup.csv` on iOS/Android, a user-picked file on Chrome/Edge (File System Access API), or a manual download elsewhere.
- **Data lock** — Optional passcode. Readings and profiles are encrypted at rest with AES-256-GCM (PBKDF2-SHA256 key). The app locks whenever it leaves the foreground.
- **Themes** — Dark, light, high contrast, or follow the system.
- **Languages** — English, Spanish, French, German, Hindi, Telugu.
- **Offline / PWA** — The web build installs from the browser and works offline.

## Project layout

```
bp-note/
├── app/                   Expo Router screens (file = route)
│   ├── _layout.jsx        Providers, loading/lock gate, root stack
│   ├── +html.jsx          Web HTML shell (manifest, meta tags)
│   ├── (tabs)/            Home, Log, History, Settings tabs
│   └── profiles.jsx       Profiles page
├── src/
│   ├── components/        Feature components (chart, form, history list, reminders, …)
│   ├── ui/                Themed primitives (Button, Input, Select, DateTimeField, …)
│   ├── theme/             Palettes + ThemeProvider
│   ├── store/             App state (StoreContext) and cross-tab UI state
│   ├── i18n/              i18next setup + locales/*.json
│   └── lib/               Platform-independent logic (db, crypto, csv, pdf, docx, xlsx, backup, …)
├── assets/                App icon, splash, adaptive icon
├── public/                Static web files (PWA manifest, icons)
├── scripts/build-sw.mjs   Generates the service worker after `expo export`
├── tests/                 Node unit tests
└── app.json               Expo config (bundle ids, plugins, permissions)
```

### Platform-specific files

Metro picks a file by extension: `foo.native.js` on iOS/Android, `foo.js` everywhere else (web and Node tests). The platform seams are small and all live in `src/lib` and `src/ui`:

| Module | Web (`.js`) | iOS/Android (`.native.js`) |
| --- | --- | --- |
| `lib/kvStore` | IndexedDB (`idb`) | `expo-sqlite/kv-store` |
| `lib/notifications` | Notification API + in-tab scheduler | `expo-notifications` daily triggers |
| `lib/fileio` | download / Web Share | `expo-file-system` + `expo-sharing` |
| `lib/backupFs` | File System Access API | Documents folder |
| `lib/chartImage` | SVG → canvas → PNG | `react-native-view-shot` |
| `lib/legacyMigration` | imports data from the previous web app | no-op |
| `lib/dialogs`, `lib/pwa` | browser dialogs, service worker | `Alert`, no-op |
| `ui/Select`, `ui/DateTimeField` | native `<select>` / `<input type=…>` | bottom-sheet list / platform pickers |

Everything else (storage layout, encryption, CSV/PDF/DOCX/XLSX builders, chart data, screens, components) is shared.

### Storage and encryption

Records are stored as JSON in a key-value store (`profiles`, `readings:<profileId>`, `reminders:<profileId>`, `prefs:<profileId>`, `meta:*`). When the data lock is on, sensitive fields are kept in an `enc` envelope (AES-GCM; WebCrypto in browsers, `@noble/ciphers` on Hermes). The record shape is identical to the previous version of the app, so a passcode set in the old web app still unlocks after migration.

## Migrating from the previous (Vite + Capacitor) version

- **Web / PWA users:** data is imported automatically on first launch from the old IndexedDB database and from any `bp-note:v1..v3` localStorage snapshots.
- **iOS / Android users of the Capacitor app:** the old app kept its data inside a WebView, which the React Native app cannot read. Export a CSV from the old app, then **History → Import CSV** in the new one.

## Native builds and store publishing

`ios/` and `android/` are generated (Continuous Native Generation) and not committed. Configure native behaviour in `app.json`.

```bash
npx expo prebuild                 # (optional) generate ios/ and android/ locally
npx eas-cli build -p ios          # cloud build for the App Store
npx eas-cli build -p android      # cloud build for the Play Store
npx eas-cli submit                # upload to the stores
```

App ID is `com.bpnote.tracker` (change `ios.bundleIdentifier` / `android.package` in `app.json` before publishing).

## Web hosting

`npm run build:web` writes a static site to `dist/`. Host it on any static host (Netlify, Vercel, GitHub Pages, S3, Expo Hosting). Serve `index.html` for unknown paths so client-side routes work.

## Adding a language

1. Copy `src/i18n/locales/en.json` to `src/i18n/locales/<code>.json` and translate the values.
2. Register it in `src/i18n/index.js` (`LANGUAGES` array and `resources`).

Health data never leaves the device unless you export or share it yourself.
