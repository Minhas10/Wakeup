# Native architecture

**State:** the Android project is the Capacitor 8 template with `minSdk` 24, `compileSdk` 36 and `targetSdk` 36. Custom code is Kotlin.

| Built | Work |
|---|---|
| `StoragePlugin` (`WakeUpStorage`) | Alarms, missions and alarm history in Room |
| `AlarmPlugin` (`WakeUpAlarm`) | Active alarm, snooze, stop, emergency stop, mission progress, test alarm, permission checks, event `activeAlarmChanged` |
| `SoundPlugin` (`WakeUpSound`) | List, import, delete and preview sounds |
| `SensorPlugin` (`WakeUpSensor`) | Counts shakes, steps and walking time |
| `CameraPlugin` (`WakeUpCamera`) | Camera picture under the page, codes, photos, squats, item recognition (CameraX) |
| `SleepPlugin` (`WakeUpSleep`) | Start and end a night, microphone question, sleep sounds, bedtime reminder, events `sleepChanged` and `openSleep` |
| `AppearancePlugin` (`WakeUpAppearance`) | Passes the app theme and language to Android |
| `AlarmRepository` | All rules for changing alarms |
| `AlarmCalculator` | Next ringing time |
| `alarm` package | Scheduling, sound, notifications, recovery. See [ALARM_ENGINE.md](ALARM_ENGINE.md) |

Error codes sent to JavaScript: `INVALID_INPUT`, `NOT_FOUND`, `STORAGE_FAILED`, `NO_FILE_PICKER`, `SOUND_TOO_BIG`, `SOUND_UNUSABLE`, `CAMERA_DENIED`, `CAMERA_MISSING`, `CAMERA_FAILED`, `PHOTO_GONE`, `NO_SENSOR`, `NO_STEPS`.

`MainActivity` may show over the lock screen only while an alarm rings. When the alarm ends on a locked phone, the app hides its page and goes behind the lock screen, so private data is not shown.

Build versions belong together: Android Gradle Plugin 8.13.2, Kotlin 2.3.21, KSP 2.3.16, Gradle 8.14.3. Kotlin 2.3 needs Android Gradle Plugin 8.13.2 or newer.

## Planned plugins

| Plugin | Phase | Work |
|---|---|---|
| `WakeUpStorage` (more methods) | 9 | Backup |
| `WakeUpAds` | 8 | Consent, banner, interstitial |

The body lines of the squat mission have their own hardware layer. Drawn straight into the window, they made the page around the camera disappear on the emulator.

The build makes one APK per processor type, about 60 MB each instead of 150 MB for all. Real phones need `app-arm64-v8a-debug.apk`, the emulator `app-x86_64-debug.apk`. App bundles for Google Play are not split this way.

Custom plugins are registered in `MainActivity` before `super.onCreate()`.
