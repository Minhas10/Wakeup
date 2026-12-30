# WakeUp

Smart Alarm & Sleep Assistant for Android. *Wake Up Smarter. Sleep Better.*

Offline-first. Every feature is free; ads are the only income. React draws the screens, Kotlin does everything the alarm depends on.

**Status:** version 0.7.1, Phase 7. Alarms, ten missions, the sleep assistant, the wake-up check and the statistics work on an Android 16 emulator. Alarms and the six basic missions were also tested on one real phone, but **not all real phone tests are done**, so do not rely on the alarms yet. See [docs/IMPLEMENTATION_STATUS.md](docs/IMPLEMENTATION_STATUS.md).

## Requirements

- Node.js 22.22.2 or newer (24.15 or newer on the 24 line) and npm
- For Android builds: Android Studio with its bundled JDK, and Android SDK Platform 36

## Commands

| Command | What it does |
|---|---|
| `npm install` | Install packages |
| `npm run dev` | Run in a browser (screens only) |
| `npm run lint` | Check code style and common mistakes |
| `npm run test` | Run JavaScript tests |
| `npm run build` | Build the web files into `dist/` |
| `npm run sync` | Build, then copy the files into `android/` |
| `npx cap open android` | Open the project in Android Studio |

Android build on Windows, after `npm run sync`:

```bat
rem JAVA_HOME must point to a JDK 21
cd android
gradlew.bat assembleDebug
gradlew.bat test
gradlew.bat lint
```

The debug build makes one APK per processor type. Most phones need `app-arm64-v8a-debug.apk`.

Always sync before an Android build. Without it, the APK holds old screens.

## Documents

[Product](docs/PRODUCT_SPEC.md) · [Architecture](docs/ARCHITECTURE.md) · [Frontend](docs/FRONTEND_STRUCTURE.md) · [Native](docs/NATIVE_ARCHITECTURE.md) · [Database](docs/DATABASE_SCHEMA.md) · [Alarm engine](docs/ALARM_ENGINE.md) · [Missions](docs/MISSION_ENGINE.md) · [Sleep](docs/SLEEP_ASSISTANT.md) · [AdMob](docs/ADMOB_IMPLEMENTATION.md) · [Permissions](docs/PERMISSIONS.md) · [Storage](docs/OFFLINE_STORAGE.md) · [Backup](docs/BACKUP_RESTORE.md) · [Tests](docs/TEST_PLAN.md) · [Phone tests](docs/PHONE_TEST_CHECKLIST.md) · [Status](docs/IMPLEMENTATION_STATUS.md)
