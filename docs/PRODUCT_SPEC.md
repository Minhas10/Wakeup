# Product specification

WakeUp (`com.wakeup.app`) is an Android alarm clock and sleep assistant in English and Bangla.

## Fixed rules

- Every feature is free. No billing, premium tier, locked feature or rewarded unlock.
- Core features work with no internet connection.
- Alarm reliability and privacy come before ad income.
- User data stays on the device. There is no account and no server.
- Sleep results are always labelled as estimates, never medical measurements.
- Branding is original. Nothing is copied from other alarm apps.

## Modules and phases

| Phase | Scope |
|---|---|
| 1 | Foundation: screens shell, theme, language, onboarding, Android project |
| 2 | Room database, alarm create/edit/delete |
| 3 | Native alarm engine, ringing, snooze, recovery |
| 4 | Math, memory, typing, photo, barcode, shake missions |
| 5 | Steps, walking, squat, AI item hunt, mission sequences |
| 6 | Sleep sounds, timer, tracking, optional snore detection, reports |
| 7 | Statistics and history, wake-up check (moved here from Phase 3) |
| 8 | AdMob and consent |
| 9 | Backup, restore, remaining settings |
| 10 | Device testing and release |

A phase starts only after the one before it is built and tested.
