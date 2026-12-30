# Test plan

## Automated now

| Area | File |
|---|---|
| Settings: restart, bad data, failed save, fast changes | `tests/unit/settings.test.js` |
| Greeting and clock format | `tests/unit/timeUtils.test.js` |
| English and Bangla keys match | `tests/unit/translations.test.js` |
| Next alarm time, same cases in Kotlin and JavaScript | `tests/fixtures/next-alarm-cases.json` |
| Alarm rules and text | `tests/unit/alarmService.test.js`, `alarmText.test.js` |
| Alarm screens | `tests/integration/alarms.test.jsx` |
| Ringing screen, snoozed card, wake-up check, warnings, statistics page | `tests/integration/ringing.test.jsx` |
| Mission rules and screens | `tests/unit/missions.test.js`, `items.test.js`, `tests/integration/missions.test.jsx` |
| Shake, step and squat counting, photo files | `android/app/src/test/.../mission` (Robolectric) |
| Photo model, on a phone or emulator | `android/app/src/androidTest/.../PhotoMatcherDeviceTest.kt` |
| Item and body models, on a phone or emulator | `android/app/src/androidTest/.../ItemAndBodyDeviceTest.kt` |
| Sleep pages, report chart | `tests/unit/sleepReport.test.js`, `tests/integration/sleep.test.jsx` |
| Sleep estimate, movement, snoring rules, sounds, records | `android/app/src/test/.../sleep` (Robolectric) |
| Snoring model, on a phone or emulator | `android/app/src/androidTest/.../SnoreDeviceTest.kt` |
| Room, migration, repository, bridge input checks | `android/app/src/test/.../data` (Robolectric) |
| Statistics numbers | `tests/unit/statistics.test.js` |
| Ringing, snooze, wake-up check, missed, restart, clock change, crash recovery | `android/app/src/test/.../alarm` (Robolectric) |
| Onboarding, tabs, unknown address, theme and language | `tests/integration/app.test.jsx` |

## Added with each phase

- **8-9:** ad limits, damaged backup files.

## Real phone tests

Required before Phase 4 is complete: each mission once with a ringing alarm, camera in morning light, shaking while the phone vibrates.

Required before Phase 5 is complete: steps and walking with the step sensor allowed and refused, squats with front and back camera, each chosen thing once in morning light.

Required before Phase 6 is complete: one whole night with the screen off and the charger, one night with snoring on, each sound by ear, the timer, the bedtime reminder.

Required before Phase 7 is complete: the wake-up check answered once and not answered once with the screen off, and the numbers in Statistics compared with real alarms.

Required before Phase 3 is complete: app open, app in background, app swiped away, screen off, screen locked, Doze, restart, restart without unlock, time and time-zone change, permission removed, notifications off, no internet, battery saver, and manufacturer battery limits.

An emulator is useful but does not replace these tests.
